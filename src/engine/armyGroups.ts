/**
 * Army groups: several armies under one standing order, so a large realm is moved without
 * clicking every formation. A group can gather at a place (each army takes its own post around
 * it, so they do not merge), defend a place (they return to their posts and dig in whenever they
 * are pulled away), and keep to a unit design (every few turns, inside your lands, cohorts not
 * yet equipped as that design are refitted, as far as the stores can pay). Orders are the
 * player's own and can be changed or dropped at any time; a direct order to one army takes it
 * out of its group.
 */
import { distance, neighbors } from './hex.ts';
import {
  advance,
  assignDesign,
  formation,
  gridOf,
  isWaterHex,
  log,
  planPath,
  refitPreview,
  shortOf,
  shortText,
} from './game.ts';
import type { Result } from './game.ts';
import type { ArmyGroup, Civ, Design, Formation, GameState } from './types.ts';

/** turns between a group's refits to its design */
export const REFIT_EVERY = 5;
/** how far from its place a group's posts may lie */
const POST_RANGE = 2;

const ok = (msg?: string): Result => ({ ok: true, msg });
const fail = (msg: string): Result => ({ ok: false, msg });

export const groupsOf = (civ: Civ) => civ.armyGroups ?? [];
export const groupOf = (s: GameState, f: Formation) =>
  groupsOf(s.civs[f.civId]).find(g => g.members.includes(f.id));
const members = (s: GameState, g: ArmyGroup) =>
  g.members.map(id => formation(s, id)).filter((f): f is Formation => !!f);

/** Form a group of armies (taking them out of any group they were in). */
export function createGroup(
  s: GameState,
  civId: number,
  fids: number[],
  name?: string,
): Result & { id?: number } {
  const civ = s.civs[civId];
  const fs = fids.map(id => formation(s, id)).filter((f): f is Formation => !!f);
  const armies = fs.filter(f => f.civId === civId && f.kind === 'army');
  if (armies.length < 2) return fail('Pick at least two armies.');
  civ.armyGroups ??= [];
  for (const g of civ.armyGroups) g.members = g.members.filter(id => !fids.includes(id));
  civ.armyGroups = civ.armyGroups.filter(g => g.members.length);
  const id = Math.max(0, ...civ.armyGroups.map(g => g.id)) + 1;
  const n = (name ?? '').trim().slice(0, 24) || `Army group ${id}`;
  civ.armyGroups.push({ id, name: n, members: armies.map(f => f.id) });
  return { ...ok(`${n}: ${armies.length} armies.`), id };
}

export function disbandGroup(s: GameState, civId: number, gid: number): Result {
  const civ = s.civs[civId];
  const g = groupsOf(civ).find(x => x.id === gid);
  if (!g) return fail('No such group.');
  civ.armyGroups = groupsOf(civ).filter(x => x !== g);
  return ok(`${g.name} disbanded; its armies await orders.`);
}

/** Take one army out of its group (a direct order does this). */
export function leaveGroup(s: GameState, f: Formation) {
  const g = groupOf(s, f);
  if (!g) return;
  g.members = g.members.filter(id => id !== f.id);
  const civ = s.civs[f.civId];
  if (g.members.length < 2) civ.armyGroups = groupsOf(civ).filter(x => x !== g);
}

/** Why a group cannot take this place as its order, or null. */
function placeProblem(s: GameState, civId: number, hex: number): string | null {
  if (hex < 0 || hex >= s.map.w * s.map.h) return 'Pick a place on the map.';
  if (!s.civs[civId].explored[hex]) return 'Pick a place you have seen.';
  if (isWaterHex(s, hex)) return 'Armies gather on land.';
  return null;
}

/** Give a group a standing order (or drop it with kind null). Members set out at once. */
export function setGroupOrder(
  s: GameState,
  civId: number,
  gid: number,
  kind: 'gather' | 'defend' | null,
  hex?: number,
): Result {
  const g = groupsOf(s.civs[civId]).find(x => x.id === gid);
  if (!g) return fail('No such group.');
  if (!kind) {
    delete g.order;
    for (const f of members(s, g)) f.sentry = undefined;
    return ok(`${g.name} awaits orders.`);
  }
  const why = placeProblem(s, civId, hex ?? -1);
  if (why) return fail(why);
  g.order = { kind, hex: hex! };
  for (const f of members(s, g)) {
    f.auto = undefined;
    f.sentry = undefined;
    f.fortified = false;
    f.path = [];
  }
  runGroup(s, g);
  return ok(kind === 'gather' ? `${g.name} march to gather.` : `${g.name} take up the defence.`);
}

/** Keep the group's cohorts equipped as one design (null: stop). */
export function setGroupDesign(
  s: GameState,
  civId: number,
  gid: number,
  designId: number | null,
): Result {
  const civ = s.civs[civId];
  const g = groupsOf(civ).find(x => x.id === gid);
  if (!g) return fail('No such group.');
  if (designId === null) {
    delete g.designId;
    return ok(`${g.name} keep the gear they carry.`);
  }
  const d = civ.designs.find(x => x.id === designId);
  if (!d) return fail('No such design.');
  g.designId = d.id;
  g.refitAt = s.turn;
  return ok(`${g.name} will be kept equipped as ${d.name} when inside your lands.`);
}

/** Posts around a place, one per member, nearest first: land, seen, free of other formations. */
export function postsFor(s: GameState, g: ArmyGroup, civId: number): Map<number, number> {
  const grid = gridOf(s);
  const ours = new Set(g.members);
  const taken = new Set(s.formations.filter(f => !ours.has(f.id)).map(f => f.hex));
  const seen = s.civs[civId].explored;
  const free: number[] = [];
  const frontier = [g.order!.hex];
  const visited = new Set(frontier);
  while (frontier.length) {
    const h = frontier.shift()!;
    if (distance(grid, h, g.order!.hex) > POST_RANGE) continue;
    const city = s.cities.find(c => c.hex === h);
    if (seen[h] && !isWaterHex(s, h) && !taken.has(h) && (!city || city.civId === civId))
      free.push(h);
    for (const n of neighbors(grid, h))
      if (!visited.has(n)) {
        visited.add(n);
        frontier.push(n);
      }
  }
  const out = new Map<number, number>();
  const fs = members(s, g).sort(
    (a, b) => distance(grid, a.hex, g.order!.hex) - distance(grid, b.hex, g.order!.hex),
  );
  for (const f of fs) {
    // keep a post already held; otherwise take the free one nearest the army
    const at = free.indexOf(f.hex);
    const pick =
      at >= 0
        ? at
        : free.reduce(
            (best, h, i) =>
              best < 0 || distance(grid, f.hex, h) < distance(grid, f.hex, free[best]) ? i : best,
            -1,
          );
    if (pick < 0) continue;
    out.set(f.id, free[pick]);
    free.splice(pick, 1);
  }
  return out;
}

/** Carry out one group's order: those away go to their posts; those there stand (and dig in). */
function runGroup(s: GameState, g: ArmyGroup): string[] {
  const msgs: string[] = [];
  if (!g.order) return msgs;
  const civId = s.civs.findIndex(c => c.armyGroups?.includes(g));
  const posts = postsFor(s, g, civId);
  let away = 0;
  for (const f of members(s, g)) {
    if (f.aboard !== undefined) continue;
    const post = posts.get(f.id);
    if (post === undefined) continue;
    if (f.hex === post) {
      f.path = [];
      f.sentry = true;
      if (g.order.kind === 'defend') f.fortified = true;
      continue;
    }
    away++;
    f.sentry = undefined;
    f.fortified = false;
    if (!f.path.length || f.path[f.path.length - 1] !== post) f.path = planPath(s, f, post) ?? [];
    if (f.moves > 0 && f.path.length) advance(s, f);
  }
  if (!away && g.order.kind === 'gather' && !g.order.reached) {
    g.order.reached = true;
    const text = `${g.name} have gathered.`;
    log(s, civId, text);
    if (s.civs[civId].isPlayer) msgs.push(text);
  }
  return msgs;
}

/**
 * As many of an army's cohorts as the stores can pay to refit, after what others already took
 * (`spent`): some of an army is better than none of it.
 */
function affordable(
  s: GameState,
  f: Formation,
  d: Design,
  spent: Record<string, number>,
): { ids: number[]; cost: Record<string, number>; why?: string } {
  const all = f.cohorts.filter(c => c.designId !== d.id).map(c => c.id);
  if (!all.length) return { ids: [], cost: {} };
  // an army on the march keeps marching; it is refitted once it stands
  if (f.path.length) return { ids: [], cost: {}, why: 'on the march' };
  let why = '';
  for (let n = all.length; n > 0; n--) {
    const p = refitPreview(s, f.id, all.slice(0, n), d.loadout);
    if (p.problem !== null) return { ids: [], cost: {}, why: p.problem };
    const left = Object.fromEntries(
      Object.entries(p.stock).map(([k, x]) => [k, x - (spent[k] ?? 0)]),
    );
    const short = shortOf(left, p.cost);
    if (!short.length) return { ids: all.slice(0, n), cost: p.cost };
    why = `not enough goods: ${shortText(short)}`;
  }
  return { ids: [], cost: {}, why };
}

/** What refitting the group to its design would cost now, and which armies cannot be refitted. */
export function groupRefitPreview(
  s: GameState,
  civId: number,
  gid: number,
): {
  cost: Record<string, number>;
  /** armies refitted in full or in part, and their cohorts */
  ready: number;
  cohorts: number;
  excluded: { name: string; why: string }[];
} {
  const civ = s.civs[civId];
  const g = groupsOf(civ).find(x => x.id === gid);
  const d = civ.designs.find(x => x.id === g?.designId);
  const cost: Record<string, number> = {};
  const excluded: { name: string; why: string }[] = [];
  let ready = 0,
    cohorts = 0;
  if (!g || !d) return { cost, ready, cohorts, excluded };
  for (const f of members(s, g)) {
    const p = affordable(s, f, d, cost);
    if (p.why) excluded.push({ name: f.name, why: p.why });
    if (!p.ids.length) continue;
    ready++;
    cohorts += p.ids.length;
    for (const [k, n] of Object.entries(p.cost)) cost[k] = (cost[k] ?? 0) + n;
  }
  return { cost, ready, cohorts, excluded };
}

/** Refit the members that can be, now. */
export function refitGroup(s: GameState, civId: number, g: ArmyGroup): number {
  const d = s.civs[civId].designs.find(x => x.id === g.designId);
  if (!d) {
    delete g.designId;
    return 0;
  }
  let n = 0;
  for (const f of members(s, g)) {
    const { ids } = affordable(s, f, d, {});
    if (ids.length && assignDesign(s, f.id, ids, d.id).ok) n += ids.length;
  }
  return n;
}

/** Once a turn for a people: drop the fallen, carry out orders, refit on schedule. */
export function armyGroupTurn(s: GameState, civ: Civ): string[] {
  const out: string[] = [];
  if (!civ.armyGroups?.length) return out;
  for (const g of civ.armyGroups)
    g.members = g.members.filter(id => {
      const f = formation(s, id);
      return f && f.civId === civ.id && f.kind === 'army';
    });
  civ.armyGroups = civ.armyGroups.filter(g => g.members.length >= 2);
  for (const g of civ.armyGroups) {
    out.push(...runGroup(s, g));
    if (g.designId !== undefined && s.turn - (g.refitAt ?? 0) >= REFIT_EVERY) {
      g.refitAt = s.turn;
      const n = refitGroup(s, civ.id, g);
      if (n && civ.isPlayer)
        out.push(`${g.name}: ${n * 100} people re-equipped to the group's design.`);
    }
  }
  return out;
}
