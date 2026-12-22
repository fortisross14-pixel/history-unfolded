/**
 * Settlement economy: districts and their slots, workers, housing, construction, and markets.
 *
 * A settlement is one hex. It works its land: its own hex and the six around it (a hex next to
 * two settlements belongs to the older one). Towns hold 2 districts, cities 4, a metropolis 6;
 * only towns keep farms, woodlots and mines. Slots that rely on a deposit run at full rate for
 * richness × 2 slots of that type, then at half rate; slots that rely on land run at full rate
 * for two slots per matching hex. Settlements join into a market when a road, river or port
 * links them; a market pays for things from one shared store, and towns feed its cities.
 */
import {
  COMFORT_PCT,
  COMFORT_PEOPLE,
  DEPOSITS,
  GOODS,
  isComfort,
  SPECIAL_MIN,
  STORE_PER_CELL,
} from '../data/goods.ts';
import {
  isHousing,
  isRural,
  LINES,
  MIN_HOUSING,
  ROLE_MUL,
  SLOT_TYPES,
  type SlotGroup,
  WALL_STEPS,
  type SlotType,
  type Yield,
} from '../data/slots.ts';
import { isWater, RELIEF, VEGETATION } from '../data/terrain.ts';
import { distance, neighbors, within, type Grid } from './hex.ts';
import { hexFood } from './mapgen.ts';
import { colonyBuildProblem } from './colonies.ts';
import type { BuildOrder, City, District, GameState, SlotState, Tier } from './types.ts';
import { civMods, pct } from './mods.ts';
import { paced } from './speed.ts';
import { ITEMS } from '../data/items.ts';
import { TECHS } from '../data/techs.ts';
import { lineBonus, warPenalty } from './dynasty.ts';

export const WORKER_SHARE = 0.5;
/** What a support building puts on each base of its line in the district. */
export const SUPPORT_ADD = 0.5;

/**
 * Sizes, smallest first. A settlement is its centre hex; each step up opens one more district,
 * laid out on one of the six hexes around the centre (a metropolis uses all of them).
 */
export const TIERS: Tier[] = [
  'settlement',
  'town',
  'large-town',
  'city',
  'large-city',
  'metropolis',
];
/** Districts each size of settlement can hold (the centre counts). */
export const DISTRICT_CAP: Record<Tier, number> = {
  settlement: 1,
  town: 2,
  'large-town': 3,
  city: 4,
  'large-city': 5,
  metropolis: 7,
};
export const TIER_NAME: Record<Tier, string> = {
  settlement: 'Settlement',
  town: 'Town',
  'large-town': 'Large town',
  city: 'City',
  'large-city': 'Large city',
  metropolis: 'Metropolis',
};
/** Output bonus for every building, and the extra for research and industry. */
export const TIER_BONUS: Record<Tier, { all: number; focus: number }> = {
  settlement: { all: 0, focus: 0 },
  town: { all: 0, focus: 0 },
  'large-town': { all: 5, focus: 10 },
  city: { all: 15, focus: 35 },
  'large-city': { all: 22, focus: 50 },
  metropolis: { all: 30, focus: 70 },
};
export const rankOf = (t: Tier | undefined) => Math.max(0, TIERS.indexOf(t ?? 'town'));
/** A city or larger: its centre is built over (no fields there), and it burns fuel. */
export const isUrban = (c: { tier?: Tier }) => rankOf(c.tier) >= rankOf('city');
const FOCUS: SlotGroup[] = ['services', 'craft'];

const gridOf = (s: GameState): Grid => ({ w: s.map.w, h: s.map.h });

export const cityDistricts = (s: GameState, c: City) =>
  s.districts
    .filter(d => d.cityId === c.id)
    .sort((a, b) => (isCentre(a) ? -1 : isCentre(b) ? 1 : a.id - b.id));
/** The centre district holds the town hall. */
export const isCentre = (d: District) => d.slots.some(x => x.type === 'town-hall');
export const cityAtHex = (s: GameState, hex: number) => s.cities.find(c => c.hex === hex);

export const emptySlot = (type: string | null = null): SlotState => ({
  type,
  built: false,
  progress: 0,
  paid: false,
});

/**
 * The land a settlement works: its hex and the six around it, less any hex that is nearer
 * another settlement or equally near an older one.
 */
const landCache = new WeakMap<GameState, { key: string; byCity: Map<number, number[]> }>();
export function landOf(s: GameState, c: City): number[] {
  const key = s.cities.map(x => `${x.id}@${x.hex}`).join(',');
  let cache = landCache.get(s);
  if (!cache || cache.key !== key) {
    cache = { key, byCity: new Map() };
    landCache.set(s, cache);
  }
  let land = cache.byCity.get(c.id);
  if (!land) {
    const g = gridOf(s);
    land = within(g, c.hex, 1).filter(k => {
      if (k === c.hex) return true;
      for (const o of s.cities) {
        if (o === c) continue;
        const d = distance(g, o.hex, k);
        if (d === 0 || (d === 1 && o.id < c.id)) return false;
      }
      return true;
    });
    cache.byCity.set(c.id, land);
  }
  return land;
}

/** The settlement whose land holds this hex (its centre or one of the six around it). */
export function ownerOfHex(s: GameState, hex: number): City | undefined {
  const here = cityAtHex(s, hex);
  if (here) return here;
  const g = gridOf(s);
  return s.cities.find(c => distance(g, c.hex, hex) === 1 && landOf(s, c).includes(hex));
}

/**
 * What a district on this hex can reach: its own hex and the hexes next to it on its
 * settlement's land (for the centre, the whole ring). Before a settlement exists, the plain ring.
 */
function landAt(s: GameState, hex: number): number[] {
  const c = ownerOfHex(s, hex);
  if (!c) return within(gridOf(s), hex, 1);
  if (c.hex === hex) return landOf(s, c);
  const land = new Set(landOf(s, c));
  return within(gridOf(s), hex, 1).filter(k => land.has(k));
}

/**
 * Deposits a district can work, visible to the civ: special ones (ores, plantation crops,
 * furs…) only on the district's own hex, plain ones (animals, grain, fish) on the hexes next to
 * it too. Where a district stands decides what it can gather. Whales and pearls lie on the
 * water, where no district can stand: boats go out to them from a district on the shore next to
 * them (before, they could never be worked).
 */
function reachDeposits(s: GameState, civId: number, hex: number) {
  const out: { kind: string; richness: number; hex: number }[] = [];
  for (const k of landAt(s, hex)) {
    const d = s.map.deposit[k];
    if (!d) continue;
    if (DEPOSITS[d.kind].special && k !== hex && !isWater(s.map.terrain[k])) continue;
    const by = DEPOSITS[d.kind].revealedBy;
    if (by && !s.civs[civId].techs.includes(by)) continue;
    out.push({ kind: d.kind, richness: d.richness, hex: k });
  }
  return out;
}

function landMatches(
  s: GameState,
  hex: number,
  need: NonNullable<NonNullable<SlotType['needs']>['land']>,
): number {
  let n = 0;
  for (const k of landAt(s, hex)) {
    const m = s.map;
    if (isWater(m.terrain[k])) continue;
    if (need.terrain && !need.terrain.includes(m.terrain[k])) continue;
    if (need.relief && !need.relief.includes(m.relief[k])) continue;
    if (need.vegetation && !need.vegetation.includes(m.vegetation[k])) continue;
    n++;
  }
  return n;
}

/** Why a slot type cannot go in this district (or null if it can). */
export function slotProblem(
  s: GameState,
  civId: number,
  hex: number,
  centre: boolean,
  typeId: string,
  districtId = Infinity,
  /** judging a building already standing or in the centre row (not a new plan for a plot) */
  existing = false,
): string | null {
  const t = SLOT_TYPES[typeId];
  if (!t) return 'Unknown building.';
  if (t.fixed) return 'Built with the city.';
  if (t.centreRow && !existing) return 'A centre improvement: add it from the centre row.';
  if (t.tech && !s.civs[civId].techs.includes(t.tech))
    return `Needs research: ${TECHS[t.tech]?.name ?? t.tech}`;
  const d = s.districts.find(x => x.id === districtId);
  const here = d ? s.cities.find(x => x.id === d.cityId) : ownerOfHex(s, hex);
  const colonyWhy = here ? colonyBuildProblem(s, here, typeId) : null;
  if (colonyWhy) return colonyWhy;
  if (here && centre && isUrban(here) && isRural(typeId))
    return 'A city has built over its centre: farms, woodlots and mines go in its outer districts.';
  if (t.role === 'multiplier' && d) {
    const other = d.slots.find(
      x => x.type && x.type !== typeId && SLOT_TYPES[x.type]?.role === 'multiplier',
    );
    if (other)
      return `One multiplier per district: this one has a ${SLOT_TYPES[other.type!].name.toLowerCase()}.`;
  }
  if (t.role === 'great') {
    const mine = new Set(s.cities.filter(c => c.civId === civId).map(c => c.id));
    const there = s.districts.find(
      x => x.id !== districtId && mine.has(x.cityId) && x.slots.some(y => y.type === typeId),
    );
    if (there) return `Only one in the realm: there is one in ${there.name}.`;
  }
  const n = t.needs;
  if (!n) return null;
  if (n.centre && !centre) return 'Only in the centre district.';
  if (n.notCentre && centre) return 'Not in the centre district.';
  if (
    n.water &&
    !within(gridOf(s), hex, 1).some(
      k => s.map.terrain[k] === 'coast' || s.map.terrain[k] === 'lake',
    )
  )
    return 'Needs a coast or lake next to the district: lay it out on a hex by the water.';
  if (n.deposit && !reachDeposits(s, civId, hex).some(d => n.deposit!.includes(d.kind))) {
    const names = n.deposit.map(k => DEPOSITS[k]?.name ?? k);
    const near = within(gridOf(s), hex, 1).some(
      k => s.map.deposit[k] && n.deposit!.includes(s.map.deposit[k]!.kind),
    );
    return near
      ? `The ${names.join('/')} lies on a hex next door: lay out a district on that hex to gather it.`
      : `Needs ${names.join(' or ')} on the district's hex.`;
  }
  if (n.land && !landMatches(s, hex, n.land)) {
    const parts = [
      n.land.relief?.join('/'),
      n.land.vegetation?.join('/'),
      n.land.terrain?.join('/'),
    ].filter(Boolean);
    return `Needs ${parts.join(' ')} land on or next to the district.`;
  }
  void districtId;
  return null;
}

/** How many slots of this type the district runs at full rate. */
function capacity(s: GameState, civId: number, hex: number, t: SlotType): number {
  const n = t.needs;
  if (!n) return Infinity;
  if (n.deposit)
    return reachDeposits(s, civId, hex)
      .filter(d => n.deposit!.includes(d.kind))
      .reduce((a, d) => a + d.richness * 2, 0);
  if (n.land) return landMatches(s, hex, n.land) * 2;
  return Infinity;
}

function addYield(
  into: Required<Omit<Yield, 'goods'>> & { goods: Record<string, number> },
  y: Yield,
  k = 1,
) {
  into.food += (y.food ?? 0) * k;
  into.prod += (y.prod ?? 0) * k;
  into.science += (y.science ?? 0) * k;
  into.gold += (y.gold ?? 0) * k;
  into.culture += (y.culture ?? 0) * k;
  into.housing += (y.housing ?? 0) * k;
  for (const [g, n] of Object.entries(y.goods ?? {})) into.goods[g] = (into.goods[g] ?? 0) + n * k;
}
const zero = () => ({
  food: 0,
  prod: 0,
  science: 0,
  gold: 0,
  culture: 0,
  housing: 0,
  goods: {} as Record<string, number>,
});
export type Totals = ReturnType<typeof zero>;

export interface SlotReport {
  problem: string | null;
  staffed: boolean;
  /** 1 full rate, 0.5 beyond what the land or deposit supports, 0 idle */
  rate: number;
  out: Totals;
  idle?: string;
  /** what the land could add here, and what it takes (e.g. coal needs 3 mines in the district) */
  note?: string;
  /** the goods it took from the store this turn (report only) */
  uses?: Record<string, number>;
  /** the deposit it works (a DEPOSITS key), and what that deposit added to it this turn */
  works?: string;
  worksOut?: { food: number; gold: number; goods: Record<string, number> };
}

/** A settlement-wide change after the buildings are summed: what it added to each yield. */
export interface EconomyStep {
  label: string;
  d: Totals;
}

export interface CityEconomy {
  total: Totals;
  eat: number;
  surplus: number;
  workers: number;
  workersUsed: number;
  inputs: Record<string, number>;
  slots: Map<number, SlotReport[]>;
  subsistence: Totals;
  /** cities burn fuel: coal if the market has it, else wood; null good = none to burn */
  fuel: { need: number; good: string | null };
  /** luxuries wanted and received this turn, and the gold and culture change they make */
  comfort: { want: number; got: Record<string, number>; pct: number };
  /**
   * What came on top of the buildings and the open land, in order (fuel, comforts, the people,
   * the coast, a railway, rounding): total = subsistence + every staffed slot's out + these.
   */
  steps: EconomyStep[];
}

/** total − before, for the "why?" lines (report only). */
function diffTotals(now: Totals, before: Totals): Totals {
  const d = zero();
  for (const k of ['food', 'prod', 'science', 'gold', 'culture', 'housing'] as const)
    d[k] = now[k] - before[k];
  for (const [g, n] of Object.entries(now.goods)) {
    const v = n - (before.goods[g] ?? 0);
    if (Math.abs(v) > 1e-9) d.goods[g] = v;
  }
  return d;
}
const copyTotals = (t: Totals): Totals => ({ ...t, goods: { ...t.goods } });
const isNil = (d: Totals) =>
  (['food', 'prod', 'science', 'gold', 'culture'] as const).every(k => Math.abs(d[k]) < 1e-9) &&
  !Object.keys(d.goods).length;

/**
 * The deposits a building type works on this land, for a district holding `count` of them.
 * Special goods (minerals, crops, furs, whales…) open only at SPECIAL_MIN; animals, grain and
 * fish work for any number.
 */
export function workable(
  s: GameState,
  civId: number,
  hex: number,
  typeId: string,
  count: number,
): { open: string[]; waiting: string[] } {
  const civ = s.civs[civId];
  const kinds: string[] = [];
  for (const d of reachDeposits(s, civId, hex)) {
    const info = DEPOSITS[d.kind];
    if (info.by !== typeId || kinds.includes(d.kind)) continue;
    if (info.tech && !civ.techs.includes(info.tech)) continue;
    kinds.push(d.kind);
  }
  const special = kinds.filter(k => DEPOSITS[k].special);
  const plain = kinds.filter(k => !DEPOSITS[k].special);
  return count >= SPECIAL_MIN
    ? { open: [...special, ...plain], waiting: [] }
    : { open: plain, waiting: special };
}

/** Everything a city makes this turn, slot by slot. */
/** goods held back for troops' gear when the realm puts the army first */
export const ARMY_GOODS = ['iron', 'steel', 'powder', 'horses', 'leatherwork'];

export function cityEconomy(s: GameState, c: City): CityEconomy {
  const g = gridOf(s);
  const total = zero();
  const mods = civMods(s, c.civId);
  const workers = Math.floor((c.pop * (WORKER_SHARE + mods.workers / 100)) / 50) * 50;
  let free = workers;
  const inputs: Record<string, number> = {};
  const marketHas = marketStock(s, c);
  // when goods run short, who comes first (the realm's choice): factories, homes, or the army
  const supply = s.civs[c.civId].supply ?? 'industry';
  // the army first: buildings may not burn what the troops' gear needs
  const stock: Record<string, number> =
    supply === 'army'
      ? Object.fromEntries(
          Object.entries(marketHas).map(([k, n]) => [k, ARMY_GOODS.includes(k) ? 0 : n]),
        )
      : marketHas;
  // homes first: the hearths take their fuel before any building does
  const hearthFirst = supply === 'homes' && isUrban(c);
  const early: CityEconomy['fuel'] = { need: 0, good: null };
  if (hearthFirst) {
    early.need = Math.ceil(c.pop / 4000);
    early.good =
      (stock.coal ?? 0) >= early.need ? 'coal' : (stock.wood ?? 0) >= early.need ? 'wood' : null;
    if (early.good) inputs[early.good] = (inputs[early.good] ?? 0) + early.need;
  }
  const slots = new Map<number, SlotReport[]>();
  const districts = cityDistricts(s, c);

  // subsistence: a town's open land feeds a few people (a city has built over its fields)
  const subsistence = zero();
  if (!isUrban(c)) {
    const builtOn = new Set(districts.map(d => d.hex));
    for (const k of landOf(s, c)) {
      if (builtOn.has(k) || isWater(s.map.terrain[k]) || s.map.relief[k] === 'mountains') continue;
      subsistence.food += hexFood(s.map, k) * 0.6;
      subsistence.prod +=
        (RELIEF[s.map.relief[k]].prod + VEGETATION[s.map.vegetation[k]].prod) * 0.3;
      const wood = VEGETATION[s.map.vegetation[k]].wood;
      if (wood) subsistence.goods.wood = (subsistence.goods.wood ?? 0) + wood * 0.3;
    }
  }
  addYield(total, subsistence);
  const bonus = TIER_BONUS[c.tier ?? 'town'];
  // the governing house (and the throne) favour their lines
  const houses = lineBonus(s, c);
  // the land and deposits are shared by all the settlement's districts
  const used: Record<string, number> = {};
  const forest = landOf(s, c).some(
    k => s.map.vegetation[k] === 'forest' || s.map.vegetation[k] === 'jungle',
  );
  void g;

  for (const d of districts) {
    const centre = isCentre(d);
    const reports: SlotReport[] = [];
    // how many of each building the district holds, and which one of them this is
    const typeCount: Record<string, number> = {};
    const nth: Record<string, number> = {};
    let housing = 0;
    for (const x of d.slots)
      if (x.built && x.type) {
        typeCount[x.type] = (typeCount[x.type] ?? 0) + 1;
        if (isHousing(x.type)) housing++;
      }
    const lived = housing >= MIN_HOUSING;
    // each plot's output before supports and bonuses, where it works a deposit (report only)
    const rawOut: (Totals | undefined)[] = [];
    // 1. producers: staffing, inputs, base yield, what the land adds
    for (let i = 0; i < d.slots.length; i++) {
      const st = d.slots[i];
      const out = zero();
      if (!st.type) {
        reports.push({ problem: null, staffed: false, rate: 0, out });
        continue;
      }
      const t = SLOT_TYPES[st.type];
      const problem = t.fixed ? null : slotProblem(s, c.civId, d.hex, centre, st.type, d.id, true);
      if (problem || !st.built) {
        reports.push({
          problem,
          staffed: false,
          rate: 0,
          out,
          idle: problem ? undefined : 'Not built yet',
        });
        continue;
      }
      // nobody lives here: only the houses themselves (and the town hall) work
      if (!lived && !t.fixed && !isHousing(t.id)) {
        reports.push({
          problem: null,
          staffed: false,
          rate: 0,
          out,
          idle: `Needs ${MIN_HOUSING} housing cells in this district (${housing} built)`,
        });
        continue;
      }
      if (t.labour > free) {
        reports.push({ problem: null, staffed: false, rate: 0, out, idle: 'No workers' });
        continue;
      }
      // a better fuel first (oil in a power plant), else what it usually burns
      const has = (want: Record<string, number>) =>
        Object.entries(want).every(([gd, n]) => (stock[gd] ?? 0) - (inputs[gd] ?? 0) >= n);
      const useAlt = !!t.alt && has(t.alt.inputs);
      const need = useAlt ? t.alt!.inputs : (t.inputs ?? {});
      // short of what it burns: it limps along at a third, using nothing
      const short = Object.entries(need).filter(
        ([gd, n]) => (stock[gd] ?? 0) - (inputs[gd] ?? 0) < n,
      );
      free -= t.labour;
      if (!short.length)
        for (const [gd, n] of Object.entries(need)) inputs[gd] = (inputs[gd] ?? 0) + n;
      const uses = short.length || !Object.keys(need).length ? undefined : { ...need };
      used[t.id] = (used[t.id] ?? 0) + 1;
      let rate = used[t.id] <= capacity(s, c.civId, d.hex, t) ? 1 : 0.5;
      if (short.length) rate /= 3;
      addYield(out, useAlt ? t.alt!.out : t.out, rate);
      // what lies on the land: one deposit per building, in turn
      let note: string | undefined;
      let works: string | undefined;
      let worksOut: SlotReport['worksOut'];
      const w = workable(s, c.civId, d.hex, t.id, typeCount[t.id] ?? 0);
      if (w.open.length) {
        const k = nth[t.id] ?? 0;
        nth[t.id] = k + 1;
        works = w.open[k % w.open.length];
        const dep = DEPOSITS[works];
        addYield(out, { food: dep.gives.food, gold: dep.gives.gold, goods: dep.gives.goods }, rate);
        worksOut = {
          food: (dep.gives.food ?? 0) * rate,
          gold: (dep.gives.gold ?? 0) * rate,
          goods: Object.fromEntries(
            Object.entries(dep.gives.goods ?? {}).map(([gd, n]) => [gd, n * rate]),
          ),
        };
        note = `Works the ${dep.name.toLowerCase()}`;
      }
      if (w.waiting.length)
        note = `${w.waiting.map(k => DEPOSITS[k].name).join(', ')} need ${SPECIAL_MIN} ${t.name.toLowerCase()}s in this district (${typeCount[t.id] ?? 0} now)`;
      if (t.id === 'woodlot' && forest) out.goods.wood = (out.goods.wood ?? 0) + 0.5 * rate;
      if (short.length)
        note = `Short of ${short.map(([gd]) => gd).join(', ')}: a third of its output`;
      if (worksOut) rawOut[i] = copyTotals(out);
      reports.push({ problem: null, staffed: true, rate, out, note, uses, works, worksOut });
    }
    // 2. supports add ½ to every yield of each base of their line (and the market to each house);
    // 3. the district's multiplier doubles its line, a great building triples it
    const staffedOf = (pred: (t: SlotType) => boolean) =>
      d.slots
        .map((x, k) => ({ t: x.type ? SLOT_TYPES[x.type] : undefined, r: reports[k] }))
        .filter(b => b.t && b.r.staffed && pred(b.t));
    for (let i = 0; i < d.slots.length; i++) {
      const r = reports[i];
      const t = d.slots[i].type ? SLOT_TYPES[d.slots[i].type!] : undefined;
      if (!r.staffed || !t) continue;
      let add = 0;
      if (t.role === 'base' && t.line)
        add += staffedOf(b => b.role === 'support' && b.line === t.line).reduce(
          (a, b) => a + SUPPORT_ADD * b.r.rate,
          0,
        );
      add += staffedOf(b => !!b.boost?.of.includes(t.id)).reduce(
        (a, b) => a + b.t!.boost!.add * b.r.rate,
        0,
      );
      if (add) {
        for (const k of ['food', 'prod', 'science', 'gold', 'culture'] as const)
          if (r.out[k] > 0) r.out[k] += add;
        for (const gd of Object.keys(r.out.goods)) if (r.out.goods[gd] > 0) r.out.goods[gd] += add;
        // a house with a market: its shops bring gold
        if (t.group === 'residential') r.out.gold += add;
      }
      if (t.line && (t.role === 'base' || t.role === 'support'))
        for (const role of ['multiplier', 'great'] as const) {
          const m = staffedOf(b => b.role === role && b.line === t.line)[0];
          if (m) scaleTotals(r.out, 1 + (ROLE_MUL[role] - 1) * m.r.rate, true);
        }
    }
    for (const b of staffedOf(
      t => t.role === 'support' || t.role === 'multiplier' || t.role === 'great' || !!t.boost,
    )) {
      const t = b.t!;
      const n = d.slots.filter(
        (x, k) =>
          x.type &&
          reports[k].staffed &&
          (t.boost
            ? t.boost.of.includes(x.type)
            : SLOT_TYPES[x.type].line === t.line && SLOT_TYPES[x.type].role === 'base'),
      ).length;
      const what =
        t.role === 'multiplier'
          ? '×2'
          : t.role === 'great'
            ? '+200%'
            : `+${t.boost?.add ?? SUPPORT_ADD}`;
      b.r.note = n
        ? `${what} to ${n} here`
        : `Boosts nothing here yet: needs ${t.boost ? 'housing' : `${LINES[t.line!].name.toLowerCase()} buildings`}`;
    }
    // 4. the settlement's rank and the people's research and culture, then into the totals
    for (let i = 0; i < d.slots.length; i++) {
      const r = reports[i];
      const type = d.slots[i].type;
      if (!r.staffed || !type) continue;
      const t = SLOT_TYPES[type];
      let up = 0;
      if (!t.fixed) up += FOCUS.includes(t.group) ? bonus.focus : bonus.all;
      if (t.line) up += houses[t.line] ?? 0;
      up += mods.groupPct[t.group] ?? 0;
      if (up) scaleTotals(r.out, pct(up), true);
      addYield(total, r.out);
      // the deposit's share of the plot's final output, in proportion to what it added (report)
      const w = r.worksOut;
      if (w) {
        const raw = rawOut[i]!;
        const share = (now: number, was: number, part: number) =>
          was > 0 ? (now * part) / was : 0;
        w.food = share(r.out.food, raw.food, w.food);
        w.gold = share(r.out.gold, raw.gold, w.gold);
        for (const gd of Object.keys(w.goods))
          w.goods[gd] = share(r.out.goods[gd] ?? 0, raw.goods[gd] ?? 0, w.goods[gd]);
      }
    }
    slots.set(d.id, reports);
  }
  // cities burn fuel as they grow: coal when the market has it (a little extra industry), else
  // wood; with neither, everything slows
  const steps: EconomyStep[] = [];
  let before = copyTotals(total);
  const step = (label: string) => {
    const d = diffTotals(total, before);
    if (!isNil(d)) steps.push({ label, d });
    before = copyTotals(total);
  };
  const fuel: CityEconomy['fuel'] = hearthFirst ? early : { need: 0, good: null };
  if (hearthFirst) {
    if (fuel.good === 'coal') total.prod *= 1.05;
    if (!fuel.good) scaleTotals(total, 0.85, false);
  } else if (isUrban(c)) {
    fuel.need = Math.ceil(c.pop / 4000);
    const left = (gd: string) => (stock[gd] ?? 0) - (inputs[gd] ?? 0);
    fuel.good = left('coal') >= fuel.need ? 'coal' : left('wood') >= fuel.need ? 'wood' : null;
    if (fuel.good) inputs[fuel.good] = (inputs[fuel.good] ?? 0) + fuel.need;
    if (fuel.good === 'coal') total.prod *= 1.05;
    if (!fuel.good) scaleTotals(total, 0.85, false);
  }
  step(fuel.good === 'coal' ? 'Coal in the hearths' : 'Nothing to burn');
  // comforts: a luxury a turn for every few thousand people, varied if possible
  const comfort: CityEconomy['comfort'] = {
    want: Math.floor(c.pop / COMFORT_PEOPLE),
    got: {},
    pct: 0,
  };
  if (comfort.want) {
    const left = (gd: string) => (stock[gd] ?? 0) - (inputs[gd] ?? 0);
    const kinds = Object.keys(GOODS)
      .filter(gd => isComfort(gd) && left(gd) >= 1)
      .sort((a, b) => left(b) - left(a));
    let n = 0;
    for (let round = 0; n < comfort.want && kinds.some(gd => left(gd) >= 1); round++)
      for (const gd of kinds) {
        if (n >= comfort.want || left(gd) < 1) continue;
        inputs[gd] = (inputs[gd] ?? 0) + 1;
        comfort.got[gd] = (comfort.got[gd] ?? 0) + 1;
        n++;
      }
    comfort.pct = COMFORT_PCT * Object.keys(comfort.got).length - COMFORT_PCT * (comfort.want - n);
    total.gold *= pct(comfort.pct);
    total.culture *= pct(comfort.pct);
  }
  step(comfort.pct >= 0 ? 'Comforts' : 'Comforts lacking');
  // a house at war with the throne
  const war = warPenalty(s, c);
  if (war < 1) scaleTotals(total, war, true);
  step('House at war with the throne');
  total.science += Math.floor(c.pop / 2000);
  total.gold += Math.floor(c.pop / 2500);
  total.culture += 1 + Math.floor(c.pop / 4000);
  step('Population');
  // people-wide bonuses, coastal cities, upheavals
  const coast = isCoastal(s, c) ? mods.coastalPct : 0;
  total.food *= pct(mods.foodPct + coast * 0.5);
  // a settlement on a railway linked by rail to another of its realm's settlements
  const rail = railLinked(s, c) ? RAIL_PROD_PCT : 0;
  total.prod *= pct(mods.prodPct + coast * 0.5 + rail);
  total.science *= pct(mods.sciencePct);
  total.gold *= pct(mods.goldPct + coast);
  total.culture *= pct(mods.culturePct);
  total.housing *= pct(mods.housingPct);
  {
    // one multiplication, shared out by its parts: the people's bonuses, the coast, the railway
    const d = diffTotals(total, before);
    const parts: Record<
      string,
      Partial<Record<'food' | 'prod' | 'science' | 'gold' | 'culture', number>>
    > = {
      'Realm bonuses': {
        food: mods.foodPct,
        prod: mods.prodPct,
        science: mods.sciencePct,
        gold: mods.goldPct,
        culture: mods.culturePct,
      },
      'By the sea': { food: coast * 0.5, prod: coast * 0.5, gold: coast },
      Railway: { prod: rail },
    };
    for (const [label, by] of Object.entries(parts)) {
      const p = zero();
      for (const k of ['food', 'prod', 'science', 'gold', 'culture'] as const) {
        const sum = Object.values(parts).reduce((a, x) => a + (x[k] ?? 0), 0);
        if (sum && by[k]) p[k] = (d[k] * by[k]!) / sum;
      }
      if (!isNil(p)) steps.push({ label, d: p });
    }
    before = copyTotals(total);
  }
  for (const k of ['food', 'prod', 'science', 'gold', 'culture'] as const)
    total[k] = Math.round(total[k] * 10) / 10;
  total.housing = Math.round(total.housing / 50) * 50;
  step('Rounding');
  // a thousand people eat a unit of food a turn (two farms' worth)
  const eat = Math.ceil(c.pop / 1000);
  return {
    total,
    eat,
    surplus: total.food - eat,
    workers,
    workersUsed: workers - free,
    inputs,
    slots,
    subsistence,
    fuel,
    comfort,
    steps,
  };
}

// ---------------------------------------------------------------- construction

/**
 * Builders. A settlement keeps a crew of 100 builders for every size step it has reached (a
 * settlement 100, a town 200, a large town 300 … a metropolis 600): each step up needs more
 * housing cells, so the crews follow the housing. They are not the workers who staff buildings.
 * Each queued building that is going (not paused, its goods paid) takes a share of the builders,
 * evenly, one crew of 100 at least: 300 builders on two buildings is 150 each, and never more
 * buildings going at once than there are crews. A building rises by builders/100 × the
 * productivity of a crew, which is the settlement's production split over its crews: so a lone
 * building gets the whole production, and everything that raises production (workshops, research,
 * culture, the age, a railway) builds faster. Nothing queued is fine: the builders rest.
 */
export const CREW_SIZE = 100;
export const builderCrews = (c: City) => Math.max(1, TIERS.indexOf(c.tier ?? 'town') + 1);
export const builderCount = (c: City) => builderCrews(c) * CREW_SIZE;

/** A district's planned plots in the old build order: housing first where a district lacks it. */
function plannedPlots(s: GameState, c: City): { d: District; i: number }[] {
  const out: { d: District; i: number }[] = [];
  for (const d of cityDistricts(s, c)) {
    const centre = isCentre(d);
    // a district without its housing cannot work: its houses go first
    const housed = d.slots.filter(x => x.built && isHousing(x.type)).length >= MIN_HOUSING;
    const todo: { d: District; i: number }[] = [];
    d.slots.forEach((st, i) => {
      if (st.type && !st.built && !slotProblem(s, c.civId, d.hex, centre, st.type, d.id, i >= 9))
        todo.push({ d, i });
    });
    if (!housed)
      todo.sort((a, b) => +isHousing(b.d.slots[b.i].type) - +isHousing(a.d.slots[a.i].type));
    out.push(...todo);
  }
  return out;
}

/** Everything of one kind in the settlement, built or planned, plots and centre row alike. */
const allOf = (s: GameState, c: City, typeId: string) =>
  cityDistricts(s, c).flatMap(d =>
    d.slots.map((x, i) => ({ d, i, x })).filter(e => e.x.type === typeId),
  );

/** The strongest defence step built (or, with `planned`, built or queued): -1 for none. */
function wallStep(s: GameState, c: City, planned: boolean): number {
  let k = -1;
  WALL_STEPS.forEach((id, n) => {
    if (allOf(s, c, id).some(e => planned || e.x.built)) k = n;
  });
  return k;
}

/** Take a centre-row cell out, keeping the queue's places right. */
function dropCentreCell(c: City, d: District, i: number) {
  d.slots.splice(i, 1);
  if (!c.queue) return;
  c.queue = c.queue.filter(o => !(o.districtId === d.id && o.slot === i));
  for (const o of c.queue) if (o.districtId === d.id && o.slot > i) o.slot--;
}

/** Give back the goods paid for a building not yet finished. */
function refund(c: City, st: SlotState) {
  if (!st.type || st.built || !st.paid) return;
  for (const [k, n] of Object.entries(SLOT_TYPES[st.type].build.goods ?? {}))
    c.stockpile[k] = (c.stockpile[k] ?? 0) + n;
}

/**
 * Centre improvements planned on a plot (an old save, a blueprint, a governor) move to the
 * centre row: one of each per settlement. A second one still planned is cleared (its goods back);
 * a second one already standing keeps working where it is.
 */
function gatherCentreRow(s: GameState, c: City, centre: District) {
  for (const d of cityDistricts(s, c))
    for (let i = 0; i < Math.min(9, d.slots.length); i++) {
      const st = d.slots[i];
      if (!st.type || !SLOT_TYPES[st.type]?.centreRow) continue;
      const row = centre.slots.slice(9).filter(x => x.type === st.type);
      const step = WALL_STEPS.indexOf(st.type);
      const beaten = step >= 0 && wallStep(s, c, true) > step;
      if (!row.length && !beaten) {
        centre.slots.push({ ...st });
        d.slots[i] = emptySlot();
        const o = c.queue?.find(q => q.districtId === d.id && q.slot === i);
        if (o) Object.assign(o, { districtId: centre.id, slot: centre.slots.length - 1 });
      } else if (!st.built) {
        refund(c, st);
        d.slots[i] = emptySlot();
      }
    }
}

/**
 * The settlement's build queue, in the player's order. Newly planned plots join at the end;
 * orders whose plot was changed, cleared or finished drop out. An older save's planned plots
 * are queued in the order they used to be built.
 */
export function cityQueue(s: GameState, c: City): BuildOrder[] {
  c.queue ??= [];
  const ds = cityDistricts(s, c);
  const centre = ds.find(isCentre);
  if (centre) gatherCentreRow(s, c, centre);
  const byId = new Map(ds.map(d => [d.id, d]));
  const seen = new Set<string>();
  const key = (d: number, i: number) => `${d}:${i}`;
  c.queue = c.queue.filter(o => {
    const st = byId.get(o.districtId)?.slots[o.slot];
    const k = key(o.districtId, o.slot);
    if (!st || st.built || st.type !== o.type || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  for (const { d, i } of plannedPlots(s, c)) {
    if (seen.has(key(d.id, i))) continue;
    seen.add(key(d.id, i));
    c.queue.push({ districtId: d.id, slot: i, type: d.slots[i].type! });
  }
  return c.queue;
}

/** Why an order cannot be worked now (research lost, a colony's limits…), or null. */
function orderProblem(s: GameState, c: City, d: District, i: number): string | null {
  const st = d.slots[i];
  if (!st?.type) return 'Nothing planned.';
  return slotProblem(s, c.civId, d.hex, isCentre(d), st.type, d.id, i >= 9);
}

/** The orders the builders would take on, in queue order (not paused, nothing in the way). */
export function constructionQueue(s: GameState, c: City): { d: District; i: number }[] {
  const out: { d: District; i: number }[] = [];
  for (const o of cityQueue(s, c)) {
    if (o.paused) continue;
    const d = s.districts.find(x => x.id === o.districtId);
    if (d && !orderProblem(s, c, d, o.slot)) out.push({ d, i: o.slot });
  }
  return out;
}

export interface QueueLine {
  order: BuildOrder;
  /** its place in the queue */
  at: number;
  d: District;
  t: SlotType;
  progress: number;
  cost: number;
  builders: number;
  /** production a turn going into it */
  perTurn: number;
  turns: number | null;
  /** building: builders on it; waiting: every crew busy; goods: the market lacks its goods */
  state: 'building' | 'paused' | 'waiting' | 'goods' | 'blocked';
  why?: string;
}

const affordable = (s: GameState, c: City, cost: Record<string, number>) => {
  const st = marketStock(s, c);
  return Object.entries(cost).every(([k, n]) => (st[k] ?? 0) >= n - 1e-9);
};

/**
 * Who builds what this turn, for `prod` production a turn: the crews, builders busy, what one
 * crew of 100 adds a turn, and each order with its builders and turns left.
 */
export function builderPlan(s: GameState, c: City, prod: number) {
  const crews = builderCrews(c);
  const q = cityQueue(s, c);
  const lines: QueueLine[] = [];
  for (const [at, order] of q.entries()) {
    const d = s.districts.find(x => x.id === order.districtId)!;
    const st = d.slots[order.slot];
    const t = SLOT_TYPES[order.type];
    const why = orderProblem(s, c, d, order.slot);
    const going = lines.filter(l => l.state === 'building').length;
    const state: QueueLine['state'] = why
      ? 'blocked'
      : order.paused
        ? 'paused'
        : !st.paid && !affordable(s, c, t.build.goods ?? {})
          ? 'goods'
          : going < crews
            ? 'building'
            : 'waiting';
    lines.push({
      order,
      at,
      d,
      t,
      progress: st.progress,
      cost: buildCost(s, t.id),
      builders: 0,
      perTurn: 0,
      turns: null,
      state,
      why: why ?? undefined,
    });
  }
  const active = lines.filter(l => l.state === 'building');
  const perCrew = prod / crews;
  for (const l of active) {
    l.builders = (crews * CREW_SIZE) / active.length;
    l.perTurn = (l.builders / CREW_SIZE) * perCrew;
    l.turns =
      l.perTurn > 0 ? Math.max(1, Math.ceil((l.cost - l.progress - 1e-9) / l.perTurn)) : null;
  }
  return {
    crews,
    builders: crews * CREW_SIZE,
    busy: active.length ? crews * CREW_SIZE : 0,
    perCrew,
    lines,
  };
}

/** Production a building takes at this game's speed. */
export const buildCost = (s: GameState, typeId: string): number =>
  paced(s, SLOT_TYPES[typeId]?.build.prod ?? 0);

/** Turns a new building would take if queued now, beside what is already going. */
export function turnsToBuild(s: GameState, c: City, typeId: string, prod: number): number | null {
  const p = builderPlan(s, c, prod);
  const going = p.lines.filter(l => l.state === 'building').length;
  const n = Math.min(p.crews, going + 1);
  const per = prod / n;
  return per > 0 ? Math.max(1, Math.ceil(buildCost(s, typeId) / per)) : null;
}

/** Spend a turn's production through the builders; returns the buildings finished. */
export function build(s: GameState, c: City, prod: number): { text: string; type: string }[] {
  const done: { text: string; type: string }[] = [];
  const crews = builderCrews(c);
  const q = [...cityQueue(s, c)];
  type Job = { o: BuildOrder; d: District; st: SlotState; t: SlotType };
  const open: Job[] = [];
  let next = 0;
  // the next order a free crew takes on: not paused, nothing in the way, its goods paid at start
  const take = () => {
    while (next < q.length && open.length < crews) {
      const o = q[next++];
      if (o.paused) continue;
      const d = s.districts.find(x => x.id === o.districtId);
      if (!d || orderProblem(s, c, d, o.slot)) continue;
      const st = d.slots[o.slot];
      const t = SLOT_TYPES[st.type!];
      if (!st.paid) {
        if (!marketSpend(s, c, t.build.goods ?? {})) continue; // waits until the goods are there
        st.paid = true;
      }
      open.push({ o, d, st, t });
    }
  };
  take();
  let left = prod;
  // the crews share the work evenly; a crew that finishes moves on to the next order
  for (let round = 0; left > 1e-9 && open.length && round < 50; round++) {
    const share = left / open.length;
    left = 0;
    for (const j of [...open]) {
      const cost = buildCost(s, j.t.id);
      const put = Math.min(share, cost - j.st.progress);
      j.st.progress += put;
      left += share - put;
      if (j.st.progress >= cost - 1e-9) {
        j.st.built = true;
        open.splice(open.indexOf(j), 1);
        if (j.t.id === 'harbour' || j.t.id === 'shipyard') invalidateMarkets();
        done.push({ text: `${j.t.name} in ${j.d.name}`, type: j.t.id });
        finished(s, c, j.d, j.t.id);
      }
    }
    take();
  }
  cityQueue(s, c);
  return done;
}

/** A stronger defence takes the place of the one before it. */
function finished(s: GameState, c: City, d: District, typeId: string) {
  const step = WALL_STEPS.indexOf(typeId);
  if (step <= 0) return;
  for (const id of WALL_STEPS.slice(0, step))
    for (const e of allOf(s, c, id).reverse())
      if (e.i >= 9) dropCentreCell(c, e.d, e.i);
      else if (e.x.built) e.d.slots[e.i] = emptySlot();
  void d;
}

type Done = { ok: true; msg?: string } | { ok: false; msg: string };

/** Why a centre improvement cannot be added to the queue now, or null. */
export function centreProblem(s: GameState, c: City, typeId: string): string | null {
  const t = SLOT_TYPES[typeId];
  if (!t?.centreRow) return 'Not a centre improvement.';
  const centre = cityDistricts(s, c).find(isCentre);
  if (!centre) return 'No centre district.';
  const why = slotProblem(s, c.civId, centre.hex, true, typeId, centre.id, true);
  if (why) return why;
  const have = allOf(s, c, typeId);
  if (have.some(e => e.x.built)) return 'Already built.';
  if (have.length) return 'Already in the queue.';
  const step = WALL_STEPS.indexOf(typeId);
  if (step >= 0 && wallStep(s, c, true) > step) return 'Stronger defences are built or queued.';
  return null;
}

/** Add a centre improvement to the end of the queue. */
export function planCentre(s: GameState, c: City, typeId: string): Done {
  const why = centreProblem(s, c, typeId);
  if (why) return { ok: false, msg: why };
  const centre = cityDistricts(s, c).find(isCentre)!;
  centre.slots.push(emptySlot(typeId));
  cityQueue(s, c);
  return { ok: true, msg: `${SLOT_TYPES[typeId].name} queued.` };
}

/** Centre improvements standing or queued: the centre row. */
export function centreRow(s: GameState, c: City): { d: District; i: number; st: SlotState }[] {
  const centre = cityDistricts(s, c).find(isCentre);
  if (!centre) return [];
  return centre.slots.map((st, i) => ({ d: centre, i, st })).filter(e => e.i >= 9);
}

/** Move an order up (-1) or down (+1) the queue. */
export function queueMove(s: GameState, c: City, at: number, by: -1 | 1): Done {
  const q = cityQueue(s, c);
  const to = at + by;
  if (!q[at] || !q[to]) return { ok: false, msg: 'Cannot move it further.' };
  [q[at], q[to]] = [q[to], q[at]];
  return { ok: true };
}

/** Pause an order (its builders go to the others) or set it going again. */
export function queuePause(s: GameState, c: City, at: number, paused?: boolean): Done {
  const o = cityQueue(s, c)[at];
  if (!o) return { ok: false, msg: 'No such order.' };
  o.paused = paused ?? !o.paused;
  if (!o.paused) delete o.paused;
  return { ok: true };
}

/** Cancel an order: the plot is left empty (a centre cell goes); goods already paid come back. */
export function queueRemove(s: GameState, c: City, at: number): Done {
  const o = cityQueue(s, c)[at];
  if (!o) return { ok: false, msg: 'No such order.' };
  const d = s.districts.find(x => x.id === o.districtId)!;
  const st = d.slots[o.slot];
  refund(c, st);
  if (o.slot >= 9) dropCentreCell(c, d, o.slot);
  else d.slots[o.slot] = emptySlot();
  cityQueue(s, c);
  return { ok: true, msg: `${SLOT_TYPES[o.type]?.name ?? 'Building'} taken off the queue.` };
}

/**
 * The settlement's yields before and after a building stands: on a plot (`d`, `i`) or in the
 * centre row (no plot).
 */
export function buildPreview(
  s: GameState,
  c: City,
  typeId: string,
  at?: { d: District; i: number },
): { before: Totals; after: Totals; why?: string } {
  const before = cityEconomy(s, c).total;
  const centre = cityDistricts(s, c).find(isCentre);
  const d = at?.d ?? centre;
  if (!d) return { before, after: before };
  const i = at ? at.i : d.slots.length;
  const keep = d.slots[i];
  let after = before;
  let why: string | undefined;
  try {
    d.slots[i] = { type: typeId, built: true, progress: 0, paid: true };
    invalidateMarkets();
    const e = cityEconomy(s, c);
    after = e.total;
    const rep = e.slots.get(d.id)?.[i];
    why = rep?.problem ?? rep?.idle ?? undefined;
  } finally {
    if (at) d.slots[i] = keep;
    else d.slots.splice(i, 1);
    invalidateMarkets();
  }
  return { before, after, why };
}

/**
 * A governor's (or AI's) pick for the centre row: a market, a monument, a railway station once
 * there is coal to burn, and defences while at war. One at a time, and only when the queue is
 * short.
 */
export function aiCentre(s: GameState, c: City) {
  if (constructionQueue(s, c).length > 3) return;
  const centre = cityDistricts(s, c).find(isCentre);
  if (!centre || centre.slots.filter(x => x.built && isHousing(x.type)).length < MIN_HOUSING)
    return;
  const civ = s.civs[c.civId];
  const stock = marketStock(s, c);
  const atWar = s.wars.some(w => w.a === civ.id || w.b === civ.id);
  const want = ['market', 'monument'];
  if ((stock.coal ?? 0) >= 10) want.push('railway-station');
  if (atWar) want.push(...WALL_STEPS);
  for (const id of want)
    if (!centreProblem(s, c, id) && affordable(s, c, SLOT_TYPES[id].build.goods ?? {})) {
      planCentre(s, c, id);
      return;
    }
}

// ---------------------------------------------------------------- markets

/** Hexes that carry trade: roads, rivers and cities. Enemy troops at war cut the link. */
function connectorSet(s: GameState, civId: number): Uint8Array {
  const N = s.map.w * s.map.h;
  const ok = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (s.roads[i] || s.map.river[i]) ok[i] = 1;
  for (const c of s.cities) if (c.civId === civId) ok[c.hex] = 1;
  for (const f of s.formations) {
    if (f.civId === civId || f.kind !== 'army') continue;
    if (s.wars.some(w => (w.a === civId && w.b === f.civId) || (w.b === civId && w.a === f.civId)))
      ok[f.hex] = 0;
  }
  return ok;
}

/** Cities with a harbour or shipyard trade by sea with each other's ports. */
const hasPort = (s: GameState, c: City) =>
  cityDistricts(s, c).some(d =>
    d.slots.some(x => x.built && (x.type === 'harbour' || x.type === 'shipyard')),
  );

/**
 * Cities of the same civ joined by roads or rivers, including `c` itself. Ports also join over
 * water (coast; open ocean once the Compass is known). Enemy armies or fleets cut the links.
 */
const marketCache = new WeakMap<GameState, { key: string; groups: Map<number, City[]> }>();
let marketVersion = 0;
/** Production bonus (%) for a settlement joined by rail to another of the realm's settlements. */
export const RAIL_PROD_PCT = 15;
const railCache = new WeakMap<GameState, { key: string; comp: Int32Array }>();

/** Rail networks: each rail hex gets a component id; recomputed when the rails change. */
function railComponents(s: GameState): Int32Array {
  const key = `${s.turn}|${marketVersion}`;
  const hit = railCache.get(s);
  if (hit && hit.key === key) return hit.comp;
  const g = gridOf(s);
  const comp = new Int32Array(s.roads.length).fill(-1);
  let id = 0;
  for (let i = 0; i < s.roads.length; i++) {
    if (s.roads[i] !== 2 || comp[i] >= 0) continue;
    const stack = [i];
    comp[i] = id;
    while (stack.length) {
      const h = stack.pop()!;
      for (const n of neighbors(g, h))
        if (s.roads[n] === 2 && comp[n] < 0) {
          comp[n] = id;
          stack.push(n);
        }
    }
    id++;
  }
  railCache.set(s, { key, comp });
  return comp;
}

/** Is this settlement on a railway that reaches another settlement of its realm? */
export function railLinked(s: GameState, c: City): boolean {
  const comp = railComponents(s);
  const k = comp[c.hex];
  if (k < 0) return false;
  return s.cities.some(o => o.id !== c.id && o.civId === c.civId && comp[o.hex] === k);
}

/** Call when roads, cities, ports or wars change: market links are recomputed on next use. */
export function invalidateMarkets() {
  marketVersion++;
}

/** Market links are worked out once per turn, or again after something changes them. */
export function marketCities(s: GameState, c: City): City[] {
  const key = `${s.turn}|${marketVersion}`;
  let cache = marketCache.get(s);
  if (!cache || cache.key !== key) {
    cache = { key, groups: new Map() };
    marketCache.set(s, cache);
  }
  let group = cache.groups.get(c.id);
  if (!group) {
    group = marketCitiesUncached(s, c);
    for (const x of group) cache.groups.set(x.id, group);
  }
  if (group[0] === c) return group;
  return [c, ...group.filter(x => x !== c)];
}

function marketCitiesUncached(s: GameState, c: City): City[] {
  const g = gridOf(s);
  const ok = connectorSet(s, c.civId);
  const N = g.w * g.h;
  // a colony on the coast ships from its own shore to the realm's harbours
  const ports = new Set(
    s.cities
      .filter(x => x.civId === c.civId && (hasPort(s, x) || (x.colony && isCoastal(s, x))))
      .map(x => x.hex),
  );
  const ocean = s.civs[c.civId].techs.includes('compass');
  const sea = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const t = s.map.terrain[i];
    if (t === 'coast' || t === 'lake' || (ocean && t === 'ocean')) sea[i] = 1;
  }
  for (const f of s.formations)
    if (
      f.civId !== c.civId &&
      s.wars.some(w => (w.a === c.civId && w.b === f.civId) || (w.b === c.civId && w.a === f.civId))
    )
      sea[f.hex] = 0;
  const seen = new Uint8Array(N);
  const stack = [c.hex];
  seen[c.hex] = 1;
  while (stack.length) {
    const h = stack.pop()!;
    const fromSea = sea[h] === 1 && !ok[h];
    for (const n of neighbors(g, h)) {
      if (seen[n]) continue;
      const land = ok[n] && !fromSea;
      const toSea = sea[n] && (fromSea || ports.has(h));
      const intoPort = fromSea && ports.has(n);
      if (land || toSea || intoPort) {
        seen[n] = 1;
        stack.push(n);
      }
    }
  }
  return s.cities
    .filter(x => x.civId === c.civId && seen[x.hex])
    .sort((a, b) => (a.id === c.id ? -1 : b.id === c.id ? 1 : 0));
}

export function marketStock(s: GameState, c: City): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of marketCities(s, c))
    for (const [k, n] of Object.entries(m.stockpile)) out[k] = (out[k] ?? 0) + n;
  return out;
}

/** Stores are sums of fractions: a hair under a whole number still counts as that number. */
export const STORE_EPS = 1e-6;

/** Pay goods from the city first, then the rest of its market. False (and nothing taken) if short. */
export const marketSpend = (s: GameState, c: City, cost: Record<string, number>) =>
  spendFrom(marketCities(s, c), cost);

/**
 * The stores that arm troops and ships at a settlement: its own market first, then every other
 * settlement of the realm. Gear is carried to the army, road or no road, so the Goods window's
 * total is what an army can use. A besieged settlement can neither send nor be sent any, and a
 * colony needs its road or harbour as for everything else.
 */
export function armsCities(s: GameState, c: City): City[] {
  const near = marketCities(s, c);
  if (c.siege) return near;
  const rest = s.cities.filter(
    x => x.civId === c.civId && !x.siege && !x.colony && !near.includes(x),
  );
  return [...near, ...rest];
}

export function armsStock(s: GameState, c: City): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of armsCities(s, c))
    for (const [k, n] of Object.entries(m.stockpile)) out[k] = (out[k] ?? 0) + n;
  return out;
}

export const armsSpend = (s: GameState, c: City, cost: Record<string, number>) =>
  spendFrom(armsCities(s, c), cost);

function spendFrom(cities: City[], cost: Record<string, number>): boolean {
  for (const [k, n] of Object.entries(cost)) {
    if (cities.reduce((a, m) => a + (m.stockpile[k] ?? 0), 0) < n - STORE_EPS) return false;
  }
  for (const [k, n] of Object.entries(cost)) {
    let left = n;
    for (const m of cities) {
      const take = Math.min(left, m.stockpile[k] ?? 0);
      m.stockpile[k] = (m.stockpile[k] ?? 0) - take;
      left -= take;
      if (left <= 1e-9) break;
    }
  }
  return true;
}

export const isCoastal = (s: GameState, c: City) =>
  neighbors(gridOf(s), c.hex).some(
    k => s.map.terrain[k] === 'coast' || s.map.terrain[k] === 'lake',
  );

function scaleTotals(t: Totals, k: number, goodsToo: boolean) {
  t.food *= k;
  t.prod *= k;
  t.science *= k;
  t.gold *= k;
  t.culture *= k;
  if (goodsToo) for (const g of Object.keys(t.goods)) t.goods[g] *= k;
}

/** Housing cells built in a settlement, and those beyond each district's two. */
export function housingCells(s: GameState, c: City): { built: number; spare: number } {
  const ds = s.districts.filter(d => d.cityId === c.id);
  const built = ds.reduce(
    (a, d) => a + d.slots.filter(x => x.built && isHousing(x.type)).length,
    0,
  );
  return { built, spare: Math.max(0, built - MIN_HOUSING * ds.length) };
}

/** A district's character, from what is built (or planned) in it. */
export function districtKind(d: District): string {
  const n: Record<string, number> = {};
  for (const x of d.slots)
    if (x.type && !SLOT_TYPES[x.type].fixed) {
      const gr = SLOT_TYPES[x.type].group;
      n[gr] = (n[gr] ?? 0) + 1;
    }
  const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  if (!top) return 'Empty';
  const names: Record<string, string> = {
    farming: 'Farmland',
    forestry: 'Woodland',
    extraction: 'Mining quarter',
    craft: 'Industrial quarter',
    services: 'Research quarter',
    commerce: 'Market quarter',
    residential: 'Residential quarter',
    civic: 'Civic quarter',
  };
  return names[top[0]] ?? 'Quarter';
}

/**
 * Towns feed their market: settlements short of food draw on the surplus of others joined to
 * them by road, river or sea. Returns each settlement's food balance after sharing.
 */
export function shareFood(s: GameState, surplus: Map<number, number>): Map<number, number> {
  const out = new Map(surplus);
  const done = new Set<number>();
  for (const c of s.cities) {
    if (done.has(c.id)) continue;
    const group = marketCities(s, c);
    for (const x of group) done.add(x.id);
    const need = group.reduce((a, x) => a + Math.max(0, -(out.get(x.id) ?? 0)), 0);
    const spare = group.reduce((a, x) => a + Math.max(0, out.get(x.id) ?? 0), 0);
    if (!need || !spare) continue;
    const moved = Math.min(need, spare);
    for (const x of group) {
      const v = out.get(x.id) ?? 0;
      if (v > 0) out.set(x.id, v - (v / spare) * moved);
      else if (v < 0) out.set(x.id, v + (-v / need) * moved);
    }
  }
  return out;
}

/** Take as much as there is of each good, from the city first, then its market. */
export function marketTake(s: GameState, c: City, want: Record<string, number>) {
  const cities = marketCities(s, c);
  for (const [k, n] of Object.entries(want)) {
    let left = n;
    for (const m of cities) {
      const take = Math.min(left, m.stockpile[k] ?? 0);
      m.stockpile[k] = (m.stockpile[k] ?? 0) - take;
      left -= take;
      if (left <= 1e-9) break;
    }
  }
}

export interface GoodLine {
  /** per turn */
  made: number;
  used: number;
  /** per turn, + bought, − sold */
  traded: number;
  net: number;
  stock: number;
  /** most the stores can hold */
  cap: number;
}

/** A people's goods, per turn: what its settlements make and burn, its trade deals, its stores. */
export function civGoods(s: GameState, civId: number): Record<string, GoodLine> {
  const out: Record<string, GoodLine> = {};
  const line = (g: string) =>
    (out[g] ??= { made: 0, used: 0, traded: 0, net: 0, stock: 0, cap: 0 });
  for (const c of s.cities) {
    if (c.civId !== civId) continue;
    const e = cityEconomy(s, c);
    for (const [g, n] of Object.entries(e.total.goods)) line(g).made += n;
    for (const [g, n] of Object.entries(e.inputs)) line(g).used += n;
    for (const [g, n] of Object.entries(c.stockpile)) if (n > 0) line(g).stock += n;
  }
  const powder = powderNeed(s, civId);
  if (powder) line('saltpeter').used += powder;
  for (const t of s.treaties) {
    if (t.kind !== 'trade' || (t.a !== civId && t.b !== civId)) continue;
    const give = t.a === civId ? t.aGives : t.bGives;
    const get = t.a === civId ? t.bGives : t.aGives;
    for (const [g, n] of Object.entries(give?.goodsPerTurn ?? {})) line(g).traded -= n;
    for (const [g, n] of Object.entries(get?.goodsPerTurn ?? {})) line(g).traded += n;
  }
  const { cap } = storeCaps(s, civId);
  for (const [g, l] of Object.entries(out)) {
    l.cap = cap(g);
    l.made = Math.round(l.made * 10) / 10;
    l.used = Math.round(l.used * 10) / 10;
    l.net = Math.round((l.made - l.used + l.traded) * 10) / 10;
    l.stock = Math.floor(l.stock + STORE_EPS);
  }
  return out;
}

/**
 * How much of each good a people can keep: STORE_PER_CELL for every working cell that makes it,
 * and as much again per settlement for anything (bought goods need somewhere to go).
 */
export function storeCaps(s: GameState, civId: number, econ?: Map<number, CityEconomy>) {
  const cells: Record<string, number> = {};
  let settlements = 0;
  for (const c of s.cities) {
    if (c.civId !== civId) continue;
    settlements++;
    const e = econ?.get(c.id) ?? cityEconomy(s, c);
    for (const reps of e.slots.values())
      for (const r of reps)
        if (r.staffed)
          for (const [g, n] of Object.entries(r.out.goods))
            if (n > 0) cells[g] = (cells[g] ?? 0) + 1;
  }
  return {
    cap: (g: string) => STORE_PER_CELL * ((cells[g] ?? 0) + settlements),
    cells,
  };
}

/** Goods past the store limit are lost: each settlement gives up its share. */
export function capStores(
  s: GameState,
  civId: number,
  econ?: Map<number, CityEconomy>,
): Record<string, number> {
  const lost: Record<string, number> = {};
  const { cap } = storeCaps(s, civId, econ);
  const mine = s.cities.filter(c => c.civId === civId);
  const total: Record<string, number> = {};
  for (const c of mine)
    for (const [g, n] of Object.entries(c.stockpile)) total[g] = (total[g] ?? 0) + n;
  for (const [g, n] of Object.entries(total)) {
    const lim = cap(g);
    if (n <= lim) continue;
    const k = lim / n;
    lost[g] = n - lim;
    for (const c of mine) if (c.stockpile[g]) c.stockpile[g] *= k;
  }
  return lost;
}

/** Saltpeter a realm's firearms burn as powder each turn. */
export function powderNeed(s: GameState, civId: number): number {
  let n = 0;
  for (const f of s.formations) {
    if (f.civId !== civId) continue;
    for (const c of f.cohorts)
      for (const k of Object.keys(c.loadout) as (keyof typeof c.loadout)[])
        n += (ITEMS[c.loadout[k]]?.powder ?? 0) * (c.strength / 100);
  }
  return Math.round(n * 10) / 10;
}

/**
 * What a building would make on one plot, as it would run there now: its own output (land,
 * deposits, boosters and workers all counted), or why it would stand idle.
 */
export function slotPreview(
  s: GameState,
  c: City,
  d: District,
  i: number,
  typeId: string,
): { yields: Record<string, number>; goods: Record<string, number>; why?: string } {
  const keep = d.slots[i];
  let rep: SlotReport | undefined;
  try {
    d.slots[i] = { type: typeId, built: true, progress: 0, paid: true };
    invalidateMarkets();
    rep = cityEconomy(s, c).slots.get(d.id)?.[i];
  } finally {
    d.slots[i] = keep;
    invalidateMarkets();
  }
  const r = (n: number) => Math.round(n * 10) / 10;
  const yields: Record<string, number> = {};
  const goods: Record<string, number> = {};
  if (rep?.staffed)
    for (const k of ['food', 'prod', 'science', 'gold', 'culture', 'housing'] as const) {
      const v = r(rep.out[k]);
      if (v) yields[k] = v;
    }
  if (rep?.staffed) for (const [k, n] of Object.entries(rep.out.goods)) if (r(n)) goods[k] = r(n);
  return { yields, goods, why: rep?.problem ?? rep?.idle ?? undefined };
}

/** What a settlement's industry lacks: railway, fuel, and the goods its buildings run short of. */
export function industryStatus(s: GameState, c: City) {
  const e = cityEconomy(s, c);
  const short = new Set<string>();
  for (const reps of e.slots.values())
    for (const r of reps) {
      const m = r.note?.match(/^Short of ([^:]+):/);
      if (m) for (const g of m[1].split(', ')) short.add(g);
    }
  return {
    rail: railLinked(s, c),
    fuel: e.fuel.need ? e.fuel.good : 'none needed',
    short: [...short],
    power: e.inputs.electricity ?? 0,
    makesPower: e.total.goods.electricity ?? 0,
  };
}

// ---------------------------------------------------------------- deposits (report only)

/** A deposit's facts for its info card: what it gives, what gathers it, the techs it takes. */
export interface DepositCard {
  kind: string;
  name: string;
  /** the good it stands for (icon, Codex entry) */
  good: string;
  emoji?: string;
  /** what each building working it gains */
  gives: { food: number; gold: number; goods: Record<string, number> };
  /** the building that works it */
  by: string;
  byName: string;
  /** a special good: it takes `need` of the building in the district on (or by) the deposit */
  special: boolean;
  need: number;
  /** see: shows it on the map; work: the deposit's own tech; build: the building's */
  techs: { id: string; name: string; known: boolean; for: 'see' | 'work' | 'build' }[];
  codex: string;
}

export function depositCard(s: GameState, civId: number, kind: string): DepositCard {
  const info = DEPOSITS[kind];
  const civ = s.civs[civId];
  const bt = SLOT_TYPES[info.by];
  const techs: DepositCard['techs'] = [];
  const addTech = (id: string | undefined, why: 'see' | 'work' | 'build') => {
    if (id && !techs.some(t => t.id === id))
      techs.push({ id, name: TECHS[id]?.name ?? id, known: civ.techs.includes(id), for: why });
  };
  addTech(info.revealedBy, 'see');
  addTech(bt?.tech, 'build');
  addTech(info.tech, 'work');
  const good = Object.keys(info.yields)[0];
  return {
    kind,
    name: info.name,
    good,
    emoji: info.emoji,
    gives: {
      food: info.gives.food ?? 0,
      gold: info.gives.gold ?? 0,
      goods: { ...(info.gives.goods ?? {}) },
    },
    by: info.by,
    byName: bt?.name ?? info.by,
    special: !!info.special,
    need: info.special ? SPECIAL_MIN : 1,
    techs,
    codex: `good-${good}`,
  };
}

export type DepositState = 'worked' | 'workable' | 'not-yet';

/** A deposit as one district sees it: worked, workable now, or not yet (and why). */
export interface DepositStatus {
  kind: string;
  /** where the deposit lies */
  hex: number;
  /** on the district's own hex (else next to it) */
  onHex: boolean;
  state: DepositState;
  /** short: "3 mines", "Build a mine", "Needs Mining", "Needs 3 mines (1 now)" */
  why: string;
  /** techs still missing to work it (names) */
  needTech: string[];
  /** the building that works it: built in the district, planned, and how many it takes */
  by: string;
  count: number;
  planned: number;
  need: number;
  /** the plots working it now, and what it adds there this turn */
  slots: number[];
  out: { food: number; gold: number; goods: Record<string, number> };
}

const plural = (n: number, w: string) =>
  `${n} ${w.toLowerCase()}${n === 1 || w.endsWith('s') ? '' : 's'}`;

function depositStatus(
  s: GameState,
  c: City,
  d: District | null,
  hex: number,
  kind: string,
  at: number,
  reports?: SlotReport[],
): DepositStatus {
  const card = depositCard(s, c.civId, kind);
  const info = DEPOSITS[kind];
  const centre = d ? isCentre(d) : hex === c.hex;
  const missing = card.techs.filter(t => !t.known && t.for !== 'see').map(t => t.name);
  const count = d ? d.slots.filter(x => x.built && x.type === info.by).length : 0;
  const planned = d ? d.slots.filter(x => !x.built && x.type === info.by).length : 0;
  const out = { food: 0, gold: 0, goods: {} as Record<string, number> };
  const slots: number[] = [];
  (reports ?? []).forEach((r, i) => {
    if (r.works !== kind || !r.worksOut) return;
    slots.push(i);
    out.food += r.worksOut.food;
    out.gold += r.worksOut.gold;
    for (const [g, n] of Object.entries(r.worksOut.goods)) out.goods[g] = (out.goods[g] ?? 0) + n;
  });
  const base = {
    kind,
    hex: at,
    onHex: at === hex,
    needTech: missing,
    by: info.by,
    count,
    planned,
    need: card.need,
    slots,
    out,
  };
  if (slots.length) return { ...base, state: 'worked', why: plural(slots.length, card.byName) };
  if (missing.length) return { ...base, state: 'not-yet', why: `Needs ${missing.join(', ')}` };
  // the building cannot go here at all (a city's centre, no water, a colony's limits…)
  const problem = slotProblem(s, c.civId, hex, centre, info.by, d?.id ?? Infinity);
  if (problem) return { ...base, state: 'not-yet', why: problem };
  if (!d)
    return {
      ...base,
      state: 'workable',
      why: `Lay out a district, then ${card.need > 1 ? plural(card.need, card.byName) : `build ${card.byName.endsWith('s') ? '' : 'a '}${card.byName.toLowerCase()}`}`,
    };
  if (count + planned < card.need)
    return {
      ...base,
      state: 'workable',
      why:
        card.need > 1
          ? `Needs ${plural(card.need, card.byName)} (${count + planned} now)`
          : `Build ${card.byName.endsWith('s') ? '' : 'a '}${card.byName.toLowerCase()}`,
    };
  if (count < card.need) return { ...base, state: 'workable', why: `${card.byName} being built` };
  // the buildings stand but do not work it: idle, or busy with another deposit
  const idle = d
    ? reports?.find((r, i) => d.slots[i].type === info.by && d.slots[i].built && !r.staffed)
    : undefined;
  return {
    ...base,
    state: 'workable',
    why: idle?.idle ?? idle?.problem ?? `One more ${card.byName.toLowerCase()} to work it too`,
  };
}

/**
 * The deposits a district can reach (visible to its people), each with its state: worked (by
 * which plots, adding what), workable now (what to build), or not yet (the tech or rule missing).
 */
export function districtDeposits(
  s: GameState,
  c: City,
  d: District,
  e: CityEconomy = cityEconomy(s, c),
): DepositStatus[] {
  const reports = e.slots.get(d.id);
  const seen = new Set<string>();
  const out: DepositStatus[] = [];
  for (const r of reachDeposits(s, c.civId, d.hex)) {
    if (seen.has(r.kind)) continue;
    seen.add(r.kind);
    out.push(depositStatus(s, c, d, d.hex, r.kind, r.hex, reports));
  }
  const rank = { worked: 0, workable: 1, 'not-yet': 2 };
  return out.sort((a, b) => rank[a.state] - rank[b.state] || Number(b.onHex) - Number(a.onHex));
}

/**
 * A deposit on the settlement's land as the land map shows it: the districts that reach it and
 * its state in each, or (none reaching it) what a district on the hex would make of it.
 */
export function hexDeposit(
  s: GameState,
  c: City,
  hex: number,
  e: CityEconomy = cityEconomy(s, c),
): { kind: string; card: DepositCard; by: { d: District | null; st: DepositStatus }[] } | null {
  const dep = s.map.deposit[hex];
  if (!dep) return null;
  const by = DEPOSITS[dep.kind].revealedBy;
  if (by && !s.civs[c.civId].techs.includes(by)) return null;
  const card = depositCard(s, c.civId, dep.kind);
  const list: { d: District | null; st: DepositStatus }[] = [];
  for (const d of cityDistricts(s, c))
    if (reachDeposits(s, c.civId, d.hex).some(r => r.hex === hex))
      list.push({ d, st: depositStatus(s, c, d, d.hex, dep.kind, hex, e.slots.get(d.id)) });
  const rank = { worked: 0, workable: 1, 'not-yet': 2 };
  list.sort((a, b) => rank[a.st.state] - rank[b.st.state]);
  if (!list.length && landOf(s, c).includes(hex) && !isWater(s.map.terrain[hex]))
    list.push({ d: null, st: depositStatus(s, c, null, hex, dep.kind, hex) });
  return { kind: dep.kind, card, by: list };
}

/** What a building would gain from the deposits of this district if put on one more plot. */
export function depositGain(
  s: GameState,
  c: City,
  d: District,
  typeId: string,
): { kind: string; gives: DepositCard['gives']; count: number; need: number }[] {
  const out: { kind: string; gives: DepositCard['gives']; count: number; need: number }[] = [];
  const civ = s.civs[c.civId];
  const n = d.slots.filter(x => x.type === typeId).length + 1;
  const seen = new Set<string>();
  for (const r of reachDeposits(s, c.civId, d.hex)) {
    const info = DEPOSITS[r.kind];
    if (info.by !== typeId || seen.has(r.kind)) continue;
    if (info.tech && !civ.techs.includes(info.tech)) continue;
    seen.add(r.kind);
    const card = depositCard(s, c.civId, r.kind);
    out.push({ kind: r.kind, gives: card.gives, count: n, need: card.need });
  }
  return out;
}
