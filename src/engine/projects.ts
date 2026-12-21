/**
 * The national projects of the Scientific victory. Research gives the design; the project is
 * then built in three stages, each in a settlement (a town or bigger), and no two stages running
 * in a row in the same one, so the work spreads over the realm. A stage pays its goods when it
 * starts (each stage takes one of two sets of goods, so a missing good is never a hard lock) and
 * then takes half the settlement's production (all of it with nothing queued). An enemy at the
 * gates halts the work; losing the settlement loses the stage. Everyone who knows the builder
 * hears of each finished stage.
 */
import { TECH_LIST } from '../data/techs.ts';
import { cityEconomy, marketSpend, marketStock, rankOf } from './economy.ts';
import { distance } from './hex.ts';
import { log } from './game.ts';
import { paced } from './speed.ts';
import type { City, Civ, GameState } from './types.ts';

export interface ProjectStage {
  name: string;
  /** production at Epic pace */
  prod: number;
  /** two sets of goods: the first the market can pay is taken */
  goods: Record<string, number>[];
}

/** share of the host's production that goes to a stage while other work is queued */
export const PROJECT_SHARE = 0.5;

export const PROJECT_STAGES: Record<string, ProjectStage[]> = {
  'great-observatory': [
    {
      name: 'Foundations and dome',
      prod: 240,
      goods: [
        { stone: 20, iron: 8 },
        { stone: 30, wood: 16 },
      ],
    },
    {
      name: 'The great lens',
      prod: 260,
      goods: [
        { steel: 8, tools: 6 },
        { iron: 16, tools: 8 },
      ],
    },
    {
      name: 'Instruments and star charts',
      prod: 220,
      goods: [
        { paper: 12, tools: 6 },
        { paper: 16, cloth: 8 },
      ],
    },
  ],
  'transcontinental-telegraph': [
    {
      name: 'The copper line',
      prod: 260,
      goods: [
        { copper: 20, wood: 12 },
        { iron: 20, wood: 16 },
      ],
    },
    {
      name: 'Relay stations',
      prod: 260,
      goods: [
        { stone: 16, tools: 8 },
        { wood: 24, tools: 8 },
      ],
    },
    {
      name: 'Powered exchanges',
      prod: 280,
      goods: [
        { electricity: 10, copper: 8 },
        { coal: 20, copper: 10 },
      ],
    },
  ],
  'powered-flight': [
    {
      name: 'Engine works',
      prod: 300,
      goods: [
        { steel: 12, oil: 8 },
        { steel: 10, coal: 20 },
      ],
    },
    {
      name: 'The airframe',
      prod: 280,
      goods: [
        { wood: 20, cloth: 14 },
        { steel: 8, cloth: 16 },
      ],
    },
    {
      name: 'The first flight',
      prod: 260,
      goods: [
        { oil: 10, tools: 8 },
        { coal: 24, tools: 10 },
      ],
    },
  ],
};

export const PROJECT_LIST = TECH_LIST.filter(t => t.project).sort(
  (a, b) => a.project! - b.project!,
);
export const STAGES_PER = 3;
export const ALL_STAGES = PROJECT_LIST.length * STAGES_PER;

/** Projects a people has finished. Saves from before stages count a researched project as built. */
export const doneProjects = (civ: Civ): string[] =>
  civ.projectsDone ?? PROJECT_LIST.filter(p => civ.techs.includes(p.id)).map(p => p.id);

/** The next project to build, whether or not it is researched yet. */
export const nextProject = (civ: Civ) => PROJECT_LIST.find(p => !doneProjects(civ).includes(p.id));

/** Production a stage takes at this game's speed. */
export const stageCost = (s: GameState, id: string, stage: number) =>
  paced(s, PROJECT_STAGES[id]?.[stage]?.prod ?? 0);

/** Stages finished, plus the share of the one under way: 0..ALL_STAGES. */
export function stagesDone(s: GameState, civ: Civ): number {
  const p = civ.project;
  const part = p ? Math.min(0.99, p.progress / Math.max(1, stageCost(s, p.id, p.stage))) : 0;
  return doneProjects(civ).length * STAGES_PER + (p ? p.stage + part : (civ.projectStage ?? 0));
}

/** The settlement to which the next stage cannot go (it built the last one). */
const lastHost = (civ: Civ) => civ.projectLastCity;

/** Is an enemy at war standing at or next to this settlement? */
export function besieged(s: GameState, c: City): boolean {
  return s.formations.some(
    f =>
      f.civId !== c.civId &&
      distance(s.map, f.hex, c.hex) <= 1 &&
      s.wars.some(
        w => (w.a === f.civId && w.b === c.civId) || (w.b === f.civId && w.a === c.civId),
      ),
  );
}

/** The goods a stage would take from this settlement's market now, or null. */
export function stageGoods(s: GameState, c: City, id: string, stage: number) {
  const stock = marketStock(s, c);
  return (
    PROJECT_STAGES[id]?.[stage]?.goods.find(g =>
      Object.entries(g).every(([k, n]) => (stock[k] ?? 0) >= n),
    ) ?? null
  );
}

/** Why a settlement cannot start the next stage, or null. */
export function stageProblem(s: GameState, cityId: number): string | null {
  const c = s.cities.find(x => x.id === cityId);
  if (!c) return 'No such settlement.';
  const civ = s.civs[c.civId];
  if (civ.independent) return 'Free peoples build no national projects.';
  const next = nextProject(civ);
  if (!next) return 'Every national project is built.';
  if (!civ.techs.includes(next.id)) return `Research the ${next.name} first.`;
  if (civ.project) {
    const at = s.cities.find(x => x.id === civ.project!.cityId);
    return `A stage is under way in ${at?.name ?? 'another settlement'}.`;
  }
  if (rankOf(c.tier) < rankOf('town')) return 'Needs a town or bigger.';
  if (c.wonder) return 'This settlement is building a wonder.';
  if (lastHost(civ) === c.id) return 'The next stage must be built in another settlement.';
  if (besieged(s, c)) return 'An enemy is at the gates.';
  const stage = civ.projectStage ?? 0;
  if (!stageGoods(s, c, next.id, stage)) {
    const [a, b] = PROJECT_STAGES[next.id][stage].goods;
    const list = (g: Record<string, number>) =>
      Object.entries(g)
        .map(([k, n]) => `${n} ${k}`)
        .join(' and ');
    return `Needs ${list(a)}, or ${list(b)}, in its market.`;
  }
  return null;
}

/** Start the next stage of the next project in a settlement (pays its goods). */
export function startStage(s: GameState, cityId: number): { ok: boolean; msg: string } {
  const why = stageProblem(s, cityId);
  if (why) return { ok: false, msg: why };
  const c = s.cities.find(x => x.id === cityId)!;
  const civ = s.civs[c.civId];
  const next = nextProject(civ)!;
  const stage = civ.projectStage ?? 0;
  const goods = stageGoods(s, c, next.id, stage)!;
  if (!marketSpend(s, c, goods)) return { ok: false, msg: 'The goods are not there.' };
  civ.projectsDone ??= doneProjects(civ);
  civ.project = { id: next.id, stage, cityId: c.id, progress: 0 };
  const msg = `${c.name} begins ${PROJECT_STAGES[next.id][stage].name}, stage ${stage + 1} of the ${next.name}.`;
  log(s, c.civId, msg);
  return { ok: true, msg };
}

/** News of a project for whoever should hear it: the builder and those who know it. */
function tell(s: GameState, civ: Civ, mine: string, theirs: string, msgs: string[]) {
  const me = s.civs.find(x => x.isPlayer);
  if (civ.isPlayer) msgs.push(mine);
  else if (me?.met.includes(civ.id)) msgs.push(theirs);
}

/**
 * Called with a settlement's production each turn (after its wonder): a stage under way here
 * takes its share. Returns the production left and messages for the player.
 */
export function workOnProject(
  s: GameState,
  c: City,
  prod: number,
  queueEmpty: boolean,
): { left: number; msgs: string[] } {
  const msgs: string[] = [];
  const civ = s.civs[c.civId];
  const p = civ.project;
  if (!p || p.cityId !== c.id || prod <= 0) return { left: prod, msgs };
  const def = PROJECT_LIST.find(x => x.id === p.id)!;
  if (besieged(s, c)) {
    if (!p.halted)
      tell(
        s,
        civ,
        `Work on the ${def.name} in ${c.name} has stopped: an enemy is at the gates.`,
        `The ${civ.name}'s ${def.name} in ${c.name} has stopped under siege.`,
        msgs,
      );
    p.halted = true;
    return { left: prod, msgs };
  }
  p.halted = undefined;
  const put = queueEmpty ? prod : prod * PROJECT_SHARE;
  p.progress += put;
  if (p.progress >= stageCost(s, p.id, p.stage)) {
    civ.projectsDone ??= doneProjects(civ);
    civ.projectLastCity = c.id;
    delete civ.project;
    const stage = PROJECT_STAGES[p.id][p.stage];
    if (p.stage + 1 >= STAGES_PER) {
      civ.projectsDone.push(p.id);
      civ.projectStage = 0;
      log(s, civ.id, `The ${civ.name} complete the ${def.name} in ${c.name}.`);
      tell(
        s,
        civ,
        `The ${def.name} is complete! (${civ.projectsDone.length} of ${PROJECT_LIST.length} national projects)`,
        `The ${civ.name} completed the ${def.name}: ${civ.projectsDone.length} of ${PROJECT_LIST.length} national projects.`,
        msgs,
      );
    } else {
      civ.projectStage = p.stage + 1;
      tell(
        s,
        civ,
        `${c.name} finished ${stage.name} (stage ${p.stage + 1} of 3, ${def.name}). Start the next stage in another settlement.`,
        `The ${civ.name} finished stage ${p.stage + 1} of 3 of the ${def.name}.`,
        msgs,
      );
    }
  }
  return { left: queueEmpty ? 0 : prod - put, msgs };
}

/** Once a turn per people: a stage whose settlement was lost is lost with it. */
export function projectTurn(s: GameState, civ: Civ): string[] {
  const p = civ.project;
  if (!p) return [];
  const host = s.cities.find(x => x.id === p.cityId);
  if (host?.civId === civ.id) return [];
  delete civ.project;
  const def = PROJECT_LIST.find(x => x.id === p.id)!;
  const msgs: string[] = [];
  tell(
    s,
    civ,
    `${host?.name ?? 'A settlement'} was lost, and stage ${p.stage + 1} of the ${def.name} with it.`,
    `The ${civ.name} lost a stage of the ${def.name} with ${host?.name ?? 'a settlement'}.`,
    msgs,
  );
  return msgs;
}

/** Turns until a people's next project is finished, from the work under way; null if not under way. */
export function projectEta(s: GameState, civ: Civ): number | null {
  const p = civ.project;
  if (!p) return null;
  const host = s.cities.find(x => x.id === p.cityId);
  if (!host) return null;
  const per = cityEconomy(s, host).total.prod * PROJECT_SHARE;
  if (per <= 0) return null;
  let left = stageCost(s, p.id, p.stage) - p.progress;
  for (let k = p.stage + 1; k < STAGES_PER; k++) left += stageCost(s, p.id, k);
  return Math.ceil(left / per);
}

/** A short line on where a people stands with its projects. */
export function projectLine(s: GameState, civ: Civ): string {
  const done = doneProjects(civ).length;
  const next = nextProject(civ);
  if (!next) return 'All three national projects built.';
  const p = civ.project;
  if (p) {
    const host = s.cities.find(x => x.id === p.cityId);
    const eta = projectEta(s, civ);
    return `${next.name}: stage ${p.stage + 1} of 3 in ${host?.name ?? '?'}${p.halted ? ' (halted)' : eta ? `, about ${eta} turns to finish` : ''}`;
  }
  if (!civ.techs.includes(next.id)) return `${done} of 3 built; ${next.name} not yet researched`;
  return `${next.name}: stage ${(civ.projectStage ?? 0) + 1} of 3 waiting to start`;
}

/** AI peoples start the next stage in their most productive settlement that can take it. */
export function aiProjectTurn(s: GameState, civ: Civ, prodOf: (c: City) => number) {
  if (civ.independent || civ.isPlayer || civ.project) return;
  const next = nextProject(civ);
  if (!next || !civ.techs.includes(next.id)) return;
  const at = s.cities
    .filter(c => c.civId === civ.id && !stageProblem(s, c.id))
    .sort((a, b) => prodOf(b) - prodOf(a))[0];
  if (at) startStage(s, at.id);
}
