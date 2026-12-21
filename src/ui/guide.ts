/**
 * The guided first game: ten steps through the first hours, each shown only when it is the next
 * thing to learn, and checked against the game itself (no step is ticked by reading it). The
 * player can hide the guide at any time; it is on for new games on Discovery and Standard.
 */
import { territory } from '../engine/game.ts';
import { ledgerOf } from '../engine/diplomacy.ts';
import { GOODS } from '../data/goods.ts';
import { campBurned, chosenSite, setupStarter, siteFood, siteWorks } from '../engine/starter.ts';
import type { GameState } from '../engine/types.ts';

export interface GuideStep {
  id: string;
  title: string;
  hint: string;
  /** what "Show me" does */
  show:
    | 'settlers'
    | 'research'
    | 'city-dialog'
    | 'scouts'
    | 'city'
    | 'peoples'
    | 'culture'
    | 'victory'
    | 'sites'
    | 'goods'
    | 'designs'
    | 'camp';
  done: (s: GameState, civId: number) => boolean;
  /** what the choice changed, told once when the step is done (starter campaign) */
  after?: (s: GameState, civId: number) => string;
}

const mine = (s: GameState, civId: number) => s.cities.filter(c => c.civId === civId);
const explored = (s: GameState, civId: number) => s.civs[civId].explored.reduce((a, x) => a + x, 0);
const seen = (s: GameState, what: string) => !!s.guide?.seen.includes(what);

export const GUIDE: GuideStep[] = [
  {
    id: 'found',
    title: 'Found a settlement',
    hint: 'Settlers → Found city. Food, river, coast.',
    show: 'settlers',
    done: (s, id) => mine(s, id).length >= 1,
  },
  {
    id: 'research',
    title: 'Pick research',
    hint: 'Choose a tech. Change it any time.',
    show: 'research',
    done: (s, id) => !!s.civs[id].researching || s.civs[id].techs.length > 0,
  },
  {
    id: 'district',
    title: 'Plan a building',
    hint: 'Farm for food, houses for people.',
    show: 'city-dialog',
    done: (s, id) => {
      const cities = new Set(mine(s, id).map(c => c.id));
      return s.districts.some(
        d => cities.has(d.cityId) && d.slots.some(x => x.type && x.type !== 'town-hall'),
      );
    },
  },
  {
    id: 'explore',
    title: 'Explore',
    hint: 'Scouts → Explore, or send them far.',
    show: 'scouts',
    done: (s, id) => explored(s, id) >= (s.guide?.explored0 ?? 60) * 2.5,
  },
  {
    id: 'road',
    title: 'Build a road',
    hint: 'Send workers → Build road toward towns.',
    show: 'city',
    done: (s, id) => {
      const own = territory(s);
      return s.roads.some((r, h) => r && own[h] === id);
    },
  },
  {
    id: 'second',
    title: 'Second settlement',
    hint: '2,000+ people: settlers. Two hexes away.',
    show: 'city',
    done: (s, id) => mine(s, id).length >= 2,
  },
  {
    id: 'meet',
    title: 'Meet neighbours',
    hint: 'Met a people? Open Peoples.',
    show: 'peoples',
    done: (s, id) => s.civs[id].met.some(o => !s.civs[o].independent) && seen(s, 'peoples'),
  },
  {
    id: 'army',
    title: 'Raise a levy',
    hint: 'Levy in a settlement; garrison your towns.',
    show: 'city',
    done: (s, id) =>
      s.formations
        .filter(f => f.civId === id && f.kind === 'army')
        .reduce((a, f) => a + f.cohorts.length, 0) >= 8,
  },
  {
    id: 'culture',
    title: 'Culture Tome',
    hint: 'Open Culture, choose a Tome, buy a mission.',
    show: 'culture',
    done: (s, id) =>
      (s.civs[id].culture.tome?.taken.length ?? 0) > 0 || s.civs[id].culture.taken.length > 0,
  },
  {
    id: 'victory',
    title: 'Ways to win',
    hint: 'Open Victory. Codex explains the rest.',
    show: 'victory',
    done: s => seen(s, 'victory'),
  },
];

/**
 * The starter campaign: eight chapters that teach by consequence. Each is checked against the
 * game, and once done it says what the choice changed.
 */
export const STARTER: GuideStep[] = [
  {
    id: 'site',
    title: 'Choose where to settle',
    hint: 'Two sites: rich fields, or hills with stone and ore.',
    show: 'sites',
    done: (s, id) => mine(s, id).length >= 1,
    after: (s, id) => {
      const c = mine(s, id)[0];
      if (!c) return '';
      const f = siteFood(s, c.hex),
        w = siteWorks(s, c.hex);
      return chosenSite(s, c.hex) === 0
        ? `Fields: food ${f.toFixed(1)} around ${c.name}, so it grows fast. Stone and ore will have to come by road or trade.`
        : `Hills: ${w.toFixed(1)} in stone, ore and quarries around ${c.name}. It grows slower: build farms early.`;
    },
  },
  {
    id: 'research',
    title: 'Pick research',
    hint: 'Bronze Working (tools) or Tanning (leather) feed the next step.',
    show: 'research',
    done: (s, id) => !!s.civs[id].researching || s.civs[id].techs.length > 0,
  },
  {
    id: 'chain',
    title: 'Make a crafted good',
    hint: 'Tannery: hides → leather. Smithy: copper + tin → tools.',
    show: 'city-dialog',
    done: (s, id) =>
      Object.entries(ledgerOf(s, id)).some(([g, l]) => GOODS[g]?.kind === 'made' && l.made > 0),
    after: (s, id) => {
      const made = Object.entries(ledgerOf(s, id)).find(
        ([g, l]) => GOODS[g]?.kind === 'made' && l.made > 0,
      );
      return made
        ? `${GOODS[made[0]].name} is made each turn now. Its workshop burns its inputs: when one runs short, it stops (Goods shows where).`
        : '';
    },
  },
  {
    id: 'loadout',
    title: 'Equip your own design',
    hint: 'Designs: spears hold the line, slings strike first. Equip a cohort.',
    show: 'designs',
    done: (s, id) => {
      const civ = s.civs[id];
      const own = civ.designs.slice(s.guide?.designs0 ?? 0).map(d => d.id);
      return s.formations.some(
        f => f.civId === id && f.cohorts.some(c => own.includes(c.designId ?? -1)),
      );
    },
    after: () =>
      'Gear costs goods from the market, once. A design you edit later is refitted only when you say so.',
  },
  {
    id: 'culture',
    title: 'Take a culture mission',
    hint: 'Culture: choose a Tome, then buy a mission.',
    show: 'culture',
    done: (s, id) =>
      (s.civs[id].culture.tome?.taken.length ?? 0) > 0 || s.civs[id].culture.taken.length > 0,
    after: () =>
      'Missions shape your people for good. A Tome closes a few turns after the world enters a new age.',
  },
  {
    id: 'meet',
    title: 'Meet a rival',
    hint: 'Explore with scouts until you meet a great people.',
    show: 'scouts',
    done: (s, id) => s.civs[id].met.some(o => !s.civs[o].independent && !s.civs[o].raiders),
    after: (s, id) => {
      const o = s.civs[id].met.map(x => s.civs[x]).find(c => !c.independent && !c.raiders);
      return o ? `You met the ${o.name}. Peoples shows what they think of you, and why.` : '';
    },
  },
  {
    id: 'threat',
    title: 'Burn the raider camp',
    hint: 'Raise a levy, garrison your town, march on the camp.',
    show: 'camp',
    done: s => campBurned(s),
    after: () => 'The camp is gone and its hoard is yours. Fewer raiders come for a while.',
  },
  {
    id: 'victory',
    title: 'Ways to win',
    hint: 'Open Victory: five ways, and what rivals aim for.',
    show: 'victory',
    done: s => seen(s, 'victory'),
    after: () => 'That is the starter campaign. Play on: this world is yours to finish.',
  },
];

/** The steps of this game's guide. */
export const guideOf = (s: GameState) => (s.guide?.starter ? STARTER : GUIDE);

/** The step to show now, with its number; null when the guide is done or off. */
export function guideStep(s: GameState, civId: number): { step: GuideStep; n: number } | null {
  if (!s.guide || s.guide.off) return null;
  const list = guideOf(s);
  const i = list.findIndex(g => !g.done(s, civId));
  return i < 0 ? null : { step: list[i], n: i + 1 };
}

/** Outcomes of finished steps not yet told (each told once, remembered in the save). */
export function guideNews(s: GameState, civId: number): string[] {
  if (!s.guide || s.guide.off) return [];
  const out: string[] = [];
  s.guide.told ??= [];
  for (const g of guideOf(s)) {
    if (!g.after || s.guide.told.includes(g.id) || !g.done(s, civId)) continue;
    s.guide.told.push(g.id);
    const text = g.after(s, civId);
    if (text) out.push(text);
  }
  return out;
}

/** Start the starter campaign's guide (always on; Skip hides it). */
export function startStarter(s: GameState, civId: number) {
  s.guide = {
    seen: [],
    explored0: Math.max(30, explored(s, civId)),
    designs0: s.civs[civId].designs.length,
  };
  setupStarter(s, civId);
}

/** Start the guide for a new game (on for Discovery and Standard). */
export function startGuide(s: GameState, civId: number) {
  if (s.guide) return;
  s.guide = {
    off: s.settings.difficulty === 'hard',
    seen: [],
    explored0: Math.max(30, explored(s, civId)),
  };
}

export function guideSeen(s: GameState, what: string) {
  if (s.guide && !s.guide.seen.includes(what)) s.guide.seen.push(what);
}
