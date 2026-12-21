/**
 * The ways to win. Conquest is open from the start; Cultural and Economic open for a people when
 * it enters the Renaissance, Diplomatic and Scientific in the Industrial age. The dominance
 * victories must be held for HOLD turns, so rivals see them coming and can answer. At the turn
 * limit the best score wins.
 */
import { ageOf, ERAS, TECH_LIST, TECHS } from '../data/techs.ts';
import { WONDERS } from '../data/wonders.ts';
import { alliesOf } from './diplomacy.ts';
import { ALL_STAGES, doneProjects, stagesDone } from './projects.ts';
import { speedOf } from './speed.ts';
import type { Civ, GameState } from './types.ts';

export type VictoryKind = 'conquest' | 'cultural' | 'economic' | 'diplomatic' | 'scientific';

export interface VictoryInfo {
  id: VictoryKind;
  name: string;
  /** the age (1 Ancient … 5 Industrial) in which it opens for a people */
  opensAt: number;
  goal: string;
  /** turns the goal must be held; 0 = wins at once */
  hold: number;
}

export const HOLD = 10;
export const CULTURE_SHARE = 0.4;
export const GDP_SHARE = 0.5;
export const LEAGUE_SHARE = 0.5;

/** Great peoples the game began with: the dominance goals are measured against the field. */
const field = (s: GameState) => s.civs.filter(c => !c.independent && !c.raiders).length;
/**
 * The share of the world's culture that wins: 40% in a full field. With few rivals an even split
 * is already close to that, so the goal rises (half the world with three peoples, three quarters
 * with two): dominance must mean standing well above the others.
 */
export const cultureShare = (s: GameState) =>
  Math.max(CULTURE_SHARE, Math.min(0.75, Math.round(150 / field(s)) / 100));
/** The share of world GDP that wins: 50% in a full field, more with few rivals. */
export const gdpShare = (s: GameState) =>
  Math.max(GDP_SHARE, Math.min(0.8, Math.round(180 / field(s)) / 100));
/**
 * A dominance victory is more than a share: each asks for one late work of the people's own, so
 * the goal cannot be met the turn the Renaissance opens, rivals see what is still missing and
 * can race for it or take it.
 * Cultural: a wonder of the Renaissance or the Industrial age, held (built or captured).
 */
export function holdsLateWonder(s: GameState, civId: number): boolean {
  return (s.wonders ?? []).some(
    w =>
      (TECHS[WONDERS[w.id]?.tech]?.era ?? 0) >= 4 &&
      s.cities.find(c => c.id === w.cityId)?.civId === civId,
  );
}
/** Economic: a Stock Exchange standing in one of its settlements. */
export function hasBuilt(s: GameState, civId: number, type: string): boolean {
  const mine = new Set<number>();
  for (const c of s.cities) if (c.civId === civId) mine.add(c.id);
  return s.districts.some(d => mine.has(d.cityId) && d.slots.some(x => x.built && x.type === type));
}
/** Turns a dominance goal must be held in this game (shorter in quicker games). */
export const holdOf = (s: GameState, v: VictoryInfo) => (v.hold ? speedOf(s).hold : 0);
/** A victory's goal in this game's own numbers. */
export function goalText(s: GameState, kind: VictoryKind): string {
  const v = VICTORY[kind];
  const pc = (x: number) => `${Math.round(x * 100)}%`;
  if (kind === 'cultural')
    return `Hold a wonder of the Renaissance or later, and make ${pc(cultureShare(s))} of the world's culture each turn, for ${holdOf(s, v)} turns.`;
  if (kind === 'economic')
    return `Build a Stock Exchange, and make ${pc(gdpShare(s))} of the world's wealth (GDP) each turn, for ${holdOf(s, v)} turns.`;
  if (kind === 'diplomatic')
    return `Lead a league of allies holding over ${pc(LEAGUE_SHARE)} of the world's people, as its largest member, for ${holdOf(s, v)} turns.`;
  return v.goal;
}

export const VICTORIES: VictoryInfo[] = [
  {
    id: 'conquest',
    name: 'Conquest',
    opensAt: 1,
    goal: 'Be the last great people standing.',
    hold: 0,
  },
  {
    id: 'cultural',
    name: 'Cultural domination',
    opensAt: 4,
    goal: `Hold a wonder of the Renaissance or later, and make ${CULTURE_SHARE * 100}% of the world's culture each turn (more with few rivals), for ${HOLD} turns.`,
    hold: HOLD,
  },
  {
    id: 'economic',
    name: 'Economic dominance',
    opensAt: 4,
    goal: `Build a Stock Exchange, and make ${GDP_SHARE * 100}% of the world's wealth (GDP) each turn (more with few rivals), for ${HOLD} turns.`,
    hold: HOLD,
  },
  {
    id: 'diplomatic',
    name: 'Diplomatic federation',
    opensAt: 5,
    goal: `Lead a league of allies holding over ${LEAGUE_SHARE * 100}% of the world's people, as its largest member, for ${HOLD} turns.`,
    hold: HOLD,
  },
  {
    id: 'scientific',
    name: 'Scientific',
    opensAt: 5,
    goal: 'Research and build three national projects, each in three stages across your settlements: Great Observatory, Transcontinental Telegraph, First Powered Flight.',
    hold: 0,
  },
];

export const VICTORY: Record<VictoryKind, VictoryInfo> = Object.fromEntries(
  VICTORIES.map(v => [v.id, v]),
) as Record<VictoryKind, VictoryInfo>;

export const PROJECTS = TECH_LIST.filter(t => t.project).sort((a, b) => a.project! - b.project!);

const great = (s: GameState) => s.civs.filter(c => c.alive && !c.independent);
const popOf = (s: GameState, civId: number) =>
  s.cities.filter(c => c.civId === civId).reduce((a, c) => a + c.pop, 0);

export const isOpen = (civ: Civ, v: VictoryInfo) => ageOf(civ.techs) >= v.opensAt;
/** Is this victory played in this game (peaceful ones can be turned off at setup)? */
export const victoryOn = (s: GameState, kind: VictoryKind) =>
  kind === 'conquest' || !(s.settings.noVictory ?? []).includes(kind as never);
export const opensText = (v: VictoryInfo) =>
  v.opensAt <= 1 ? 'Open from the start' : `Opens in the ${ERAS[v.opensAt]} age`;

/** How close a people is to a victory: 0..1, whether the goal is met now, and a line to read. */
export function progress(
  s: GameState,
  civ: Civ,
  kind: VictoryKind,
): { value: number; met: boolean; text: string } {
  switch (kind) {
    case 'conquest': {
      const start = s.civs.filter(c => !c.independent).length - 1;
      // a protectorate has yielded: it is out of the race until it rises again
      const left = great(s).filter(c => c.id !== civ.id && c.overlord === undefined).length;
      const held = great(s).filter(c => c.overlord === civ.id).length;
      return {
        value: start ? 1 - left / start : 1,
        met: left === 0,
        text: `${left} rival ${left === 1 ? 'people remains' : 'peoples remain'}${held ? ` (${held} yielded to you)` : ''}`,
      };
    }
    case 'cultural': {
      const world = great(s).reduce((a, c) => a + (c.stats?.culture ?? 0), 0);
      const share = world ? (civ.stats?.culture ?? 0) / world : 0;
      const goal = cultureShare(s);
      const legacy = holdsLateWonder(s, civ.id);
      return {
        value: Math.min(1, share / goal) * (legacy ? 1 : 0.85),
        met: share >= goal && legacy,
        text: `${Math.round(share * 100)}% of the world's culture (goal ${Math.round(goal * 100)}%)${legacy ? '' : ', no late wonder yet'}`,
      };
    }
    case 'economic': {
      // the world economy counts free peoples too
      const world = s.civs.filter(c => c.alive).reduce((a, c) => a + (c.stats?.gdp ?? 0), 0);
      const share = world ? (civ.stats?.gdp ?? 0) / world : 0;
      const goal = gdpShare(s);
      const bourse = hasBuilt(s, civ.id, 'stock-exchange');
      return {
        value: Math.min(1, share / goal) * (bourse ? 1 : 0.85),
        met: share >= goal && bourse,
        text: `${Math.round(share * 100)}% of world GDP (goal ${Math.round(goal * 100)}%)${bourse ? '' : ', no Stock Exchange yet'}`,
      };
    }
    case 'diplomatic': {
      const league = [civ.id, ...alliesOf(s, civ.id)];
      const world = s.civs.filter(c => c.alive).reduce((a, c) => a + popOf(s, c.id), 0);
      const pops = league.map(id => popOf(s, id));
      const share = world ? pops.reduce((a, b) => a + b, 0) / world : 0;
      const leads = pops[0] >= Math.max(...pops);
      return {
        value: Math.min(1, share / LEAGUE_SHARE) * (leads ? 1 : 0.9),
        met: share > LEAGUE_SHARE && leads && league.length > 1,
        text: `League of ${league.length} holds ${Math.round(share * 100)}% of the world's people${leads ? '' : ', but you are not its largest member'}`,
      };
    }
    case 'scientific': {
      const done = doneProjects(civ).length;
      const ind = TECH_LIST.filter(t => t.era === 5 && !t.project);
      const known = ind.filter(t => civ.techs.includes(t.id)).length;
      const stages = Math.floor(stagesDone(s, civ));
      return {
        value: (known / ind.length) * 0.3 + (stagesDone(s, civ) / ALL_STAGES) * 0.7,
        met: done === PROJECTS.length,
        text: `${known}/${ind.length} Industrial techs, ${done}/${PROJECTS.length} national projects (${stages}/${ALL_STAGES} stages)`,
      };
    }
  }
}

/**
 * Called each turn: track who holds which goal; returns the winner once a goal has been held
 * long enough, and lines for the player when a rival starts or loses a hold. Every people that
 * meets a goal counts its own turns (two can hold 40% of the world's culture at once): the one
 * holding longest leads, and a tie goes to the one further past the goal.
 */
export function victoryTurn(s: GameState): {
  winner?: { civId: number; kind: VictoryKind };
  news: string[];
} {
  s.holding ??= {};
  s.holds ??= {};
  const news: string[] = [];
  const me = s.civs.find(c => c.isPlayer);
  let winner: { civId: number; kind: VictoryKind } | undefined;
  for (const v of VICTORIES) {
    if (v.id === 'conquest' || !victoryOn(s, v.id)) continue;
    const meeting = great(s).filter(c => isOpen(c, v) && progress(s, c, v.id).met);
    const since = (s.holds[v.id] ??= {});
    // older saves knew one holder only: its count carries over
    const old = s.holding[v.id];
    if (old && since[old.civId] === undefined && meeting.some(c => c.id === old.civId))
      since[old.civId] = old.since;
    for (const id of Object.keys(since).map(Number)) {
      if (meeting.some(c => c.id === id)) continue;
      delete since[id];
      if (me && id !== me.id && v.hold)
        news.push(`The ${s.civs[id].name} no longer hold the ${v.name} goal.`);
    }
    for (const c of meeting) {
      if (since[c.id] !== undefined) continue;
      since[c.id] = s.turn;
      if (v.hold && me)
        news.push(
          c.id === me.id
            ? `You hold the ${v.name} goal: keep it ${holdOf(s, v)} turns to win.`
            : `Warning: the ${c.name} hold the ${v.name} goal. In ${holdOf(s, v)} turns they win.`,
        );
    }
    if (!meeting.length) {
      delete s.holding[v.id];
      continue;
    }
    const lead = meeting
      .map(c => ({ c, since: since[c.id], share: victoryShare(s, c, v.id) }))
      .sort((a, b) => a.since - b.since || b.share - a.share || a.c.id - b.c.id)[0];
    s.holding[v.id] = { civId: lead.c.id, since: lead.since };
    if (!winner && s.turn - lead.since >= holdOf(s, v)) winner = { civId: lead.c.id, kind: v.id };
  }
  return { winner, news };
}

/** How far a people stands on a victory's own measure, to break ties between equal holds. */
function victoryShare(s: GameState, civ: Civ, kind: VictoryKind): number {
  if (kind === 'cultural') return civ.stats?.culture ?? 0;
  if (kind === 'economic') return civ.stats?.gdp ?? 0;
  if (kind === 'diplomatic') return popOf(s, civ.id);
  return progress(s, civ, kind).value;
}

/**
 * Why the game went the way it did, for the player who did not win: the deciding fact first,
 * then one thing to do differently. Null when the player won or the game is not over.
 */
export function lessonOf(s: GameState): { fact: string; advice: string } | null {
  const e = s.ended ?? s.sandbox;
  const me = s.civs.find(c => c.isPlayer);
  if (!e || !me || e.winner === me.id) return null;
  const w = s.civs[e.winner];
  const pc = (x: number) => `${Math.round(x * 100)}%`;
  const all = great(s);
  const shareOf = (c: Civ | undefined, k: 'culture' | 'gdp') => {
    const world = all.reduce((a, x) => a + (x.stats?.[k] ?? 0), 0);
    return world ? (c?.stats?.[k] ?? 0) / world : 0;
  };
  switch (e.reason) {
    case 'cultural':
      return {
        fact: `The ${w.name} made ${pc(shareOf(w, 'culture'))} of the world's culture; you made ${pc(shareOf(me, 'culture'))}.`,
        advice: holdsLateWonder(s, me.id)
          ? 'Next time raise culture earlier: temples, theatres and Tome missions.'
          : 'Next time race them for the late wonders, or take the city that holds theirs.',
      };
    case 'economic':
      return {
        fact: `The ${w.name} made ${pc(shareOf(w, 'gdp'))} of the world's wealth; you made ${pc(shareOf(me, 'gdp'))}.`,
        advice:
          'Next time cut their trade with an embargo or a war, and build up made goods of your own.',
      };
    case 'diplomatic':
      return {
        fact: `The ${w.name} led a league of ${alliesOf(s, w.id).length + 1} peoples holding most of the world.`,
        advice: 'Next time win one of their allies over, or form a league of your own first.',
      };
    case 'scientific': {
      const ind = TECH_LIST.filter(t => t.era === 5 && !t.project);
      const known = ind.filter(t => me.techs.includes(t.id)).length;
      return {
        fact: `The ${w.name} finished the three national projects; you knew ${known} of ${ind.length} Industrial techs.`,
        advice:
          'Next time build schools and universities earlier, and strike at the settlement building their next stage: a siege halts it, a capture loses it.',
      };
    }
    case 'conquest':
    case 'defeat':
      return {
        fact: me.alive
          ? `The ${w?.name ?? 'last rival'} outlasted everyone.`
          : 'Your last settlement fell.',
        advice: 'Next time keep a garrison at home and make peace before a war on two fronts.',
      };
    case 'score': {
      const gaps = (['science', 'culture', 'gdp'] as const)
        .map(k => ({ k, r: (w.stats?.[k] ?? 0) / Math.max(1, me.stats?.[k] ?? 0) }))
        .sort((a, b) => b.r - a.r)[0];
      const what = { science: 'research', culture: 'culture', gdp: 'wealth' }[gaps.k];
      return {
        fact: `The ${w.name} led on score when time ran out; their ${what} was ${gaps.r >= 10 ? 'far' : `${gaps.r.toFixed(1)}×`} ahead of yours.`,
        advice: `Next time put more into ${what}, or aim for one victory instead of the score.`,
      };
    }
  }
  return null;
}

/** how close (0..1) a rival must be to a victory before the player is told */
export const NEAR = 0.7;

/**
 * Intelligence on rivals close to winning: once a rival passes NEAR on an open victory the
 * player is told what it has and what it still lacks, so there is time to answer. Told once
 * per rival and victory, and again if it comes back after falling away for a while.
 */
export function nearVictoryNews(s: GameState): string[] {
  const me = s.civs.find(c => c.isPlayer);
  if (!me?.alive || s.sandbox) return [];
  s.nearTold ??= {};
  const out: string[] = [];
  for (const v of VICTORIES) {
    if (v.id === 'conquest' || !victoryOn(s, v.id)) continue;
    for (const c of great(s)) {
      if (c.id === me.id || !isOpen(c, v)) continue;
      const key = `${v.id}:${c.id}`;
      const p = progress(s, c, v.id);
      if (p.value < NEAR) {
        if (p.value < NEAR - 0.15) delete s.nearTold[key];
        continue;
      }
      // a goal already held has its own warning
      if (p.met || s.nearTold[key] !== undefined) continue;
      s.nearTold[key] = s.turn;
      out.push(`The ${c.name} are close to the ${v.name} victory: ${p.text}.`);
    }
  }
  return out;
}

/** Turns left before the holder of a goal wins it, or null when nobody holds it. */
export function holdLeft(s: GameState, kind: VictoryKind): { civId: number; left: number } | null {
  const h = s.holding?.[kind];
  if (!h) return null;
  return { civId: h.civId, left: Math.max(0, holdOf(s, VICTORY[kind]) - (s.turn - h.since)) };
}
