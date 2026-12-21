/**
 * Ambitions: the route to victory a rival people commits to. The AI's turn-by-turn rules stay as
 * they are (settle, build, fight, trade); an ambition sits above them and lasts: it is chosen
 * from where the people actually stands and what its leader is like, kept for a stretch of turns,
 * and it steers research and building toward that victory's requirements. The player can read
 * it ("Building a cultural legacy"), so a rival's plan can be seen coming and answered.
 */
import { personalityOf, type PersonalityId } from '../data/leaders.ts';
import { AGE_GATE, ageOf, TECHS } from '../data/techs.ts';
import { WONDERS, WONDER_LIST } from '../data/wonders.ts';
import { alliesOf } from './diplomacy.ts';
import { armyStrength } from './dynasty.ts';
import type { Civ, GameState } from './types.ts';
import {
  cultureShare,
  gdpShare,
  hasBuilt,
  holdsLateWonder,
  PROJECTS,
  victoryOn,
  type VictoryKind,
} from './victory.ts';

export type Ambition = VictoryKind;

export const AMBITION_TEXT: Record<Ambition, { name: string; note: string }> = {
  cultural: {
    name: 'Building a cultural legacy',
    note: 'Wants the great wonders and the most culture in the world.',
  },
  economic: {
    name: 'Chasing wealth',
    note: 'Wants a Stock Exchange and the largest economy in the world.',
  },
  scientific: {
    name: 'Racing for the great discoveries',
    note: 'Pushes research toward the Industrial age and its three national projects.',
  },
  diplomatic: {
    name: 'Gathering a league',
    note: 'Seeks allies until its league holds most of the world.',
  },
  conquest: {
    name: 'Preparing for conquest',
    note: 'Trusts its armies: expect it to test weak neighbours.',
  },
};

/** How much each kind of leader favours each route. */
const LEANING: Record<PersonalityId, Partial<Record<Ambition, number>>> = {
  conqueror: { conquest: 0.35 },
  builder: { cultural: 0.3, scientific: 0.2 },
  merchant: { economic: 0.45 },
  zealot: { cultural: 0.3, conquest: 0.1 },
  diplomat: { diplomatic: 0.45 },
  opportunist: { conquest: 0.2, economic: 0.15 },
};

/** turns an ambition is kept before the people looks again */
export const AMBITION_TURNS = 20;

const great = (s: GameState) => s.civs.filter(c => c.alive && !c.independent && !c.raiders);

/** Where a people stands on each route, 0..1 and beyond: its share against what the goal asks. */
export function standing(s: GameState, civ: Civ): Record<Ambition, number> {
  const all = great(s);
  const sum = (f: (c: Civ) => number) => all.reduce((a, c) => a + f(c), 0) || 1;
  const best = (f: (c: Civ) => number) => Math.max(1, ...all.map(f));
  const allies = alliesOf(s, civ.id).length;
  return {
    cultural: (civ.stats?.culture ?? 0) / sum(c => c.stats?.culture ?? 0) / cultureShare(s),
    economic: (civ.stats?.gdp ?? 0) / sum(c => c.stats?.gdp ?? 0) / gdpShare(s),
    scientific: ((civ.stats?.science ?? 0) / best(c => c.stats?.science ?? 0)) * 0.8,
    diplomatic: Math.min(1, allies / Math.max(1, all.length - 1)) * 0.9 + (allies ? 0.2 : 0),
    conquest: (armyStrength(s, civ.id) / sum(c => armyStrength(s, c.id))) * 1.2,
  };
}

/**
 * Choose (or keep) a rival's ambition. Looked at again every AMBITION_TURNS, and a new route must
 * beat the old one clearly: a people does not change its mind every turn.
 */
export function ambitionTurn(s: GameState, civ: Civ): string | null {
  if (civ.isPlayer || civ.independent || civ.raiders || !civ.alive) return null;
  const cur = civ.ambition;
  if (cur && s.turn - cur.since < AMBITION_TURNS && victoryOpenFor(s, cur.kind)) return null;
  // the first ages are for growing: a route is chosen once the Classical age is reached
  if (ageOf(civ.techs) < 2) return null;
  const st = standing(s, civ);
  const lean = LEANING[personalityOf(s.settings.map.seed, civ)?.id ?? 'opportunist'] ?? {};
  let pick: Ambition | null = null,
    pv = -Infinity;
  for (const k of Object.keys(st) as Ambition[]) {
    if (!victoryOpenFor(s, k)) continue;
    const v = st[k] + (lean[k] ?? 0) + (cur?.kind === k ? 0.2 : 0);
    if (v > pv) {
      pv = v;
      pick = k;
    }
  }
  if (!pick) return null;
  const changed = cur?.kind !== pick;
  civ.ambition = { kind: pick, since: s.turn };
  return changed ? pick : null;
}

const victoryOpenFor = (s: GameState, k: Ambition) => victoryOn(s, k);

/** A tech the people's ambition asks for next, if any: what its victory cannot be won without. */
export function ambitionTech(s: GameState, civ: Civ): string | null {
  const a = civ.ambition?.kind;
  if (!a) return null;
  const age = ageOf(civ.techs);
  const missing = (id: string) => (TECHS[id] && !civ.techs.includes(id) ? id : null);
  if (a === 'economic' && age >= 4 && !hasBuilt(s, civ.id, 'stock-exchange'))
    return missing('joint-stock');
  if (a === 'cultural' && age >= 4 && !holdsLateWonder(s, civ.id)) {
    // the late wonder still free whose research is nearest
    const open = WONDER_LIST.filter(
      w => (TECHS[w.tech]?.era ?? 0) >= 4 && !(s.wonders ?? []).some(x => x.id === w.id),
    ).filter(w => (TECHS[w.tech]?.era ?? 9) <= age);
    for (const w of open) if (civ.techs.includes(w.tech)) return null;
    return open[0] ? missing(open[0].tech) : null;
  }
  if (a === 'scientific' && age >= 4) {
    if (age < 5) return missing(AGE_GATE[5]);
    for (const p of PROJECTS) if (!civ.techs.includes(p.id)) return p.id;
  }
  return null;
}

/** The late wonder a people after a cultural victory should start now, if one is open to it. */
export function ambitionWonder(s: GameState, civ: Civ): string | null {
  if (civ.ambition?.kind !== 'cultural' || holdsLateWonder(s, civ.id)) return null;
  const w = WONDER_LIST.find(
    x =>
      (TECHS[x.tech]?.era ?? 0) >= 4 &&
      civ.techs.includes(x.tech) &&
      !(s.wonders ?? []).some(d => d.id === x.id),
  );
  return w && WONDERS[w.id] ? w.id : null;
}

/** What the player is told of a rival's ambition (null while it has none). */
export function ambitionOf(civ: Civ): { kind: Ambition; name: string; note: string } | null {
  const a = civ.ambition?.kind;
  return a ? { kind: a, ...AMBITION_TEXT[a] } : null;
}
