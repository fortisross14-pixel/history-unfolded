/**
 * The starter campaign's own rules: two founding sites marked for the first choice, and the
 * raider camp that the threat chapter puts near the player's lands once a neighbour has been
 * met. Everything else is the ordinary game; the chapters themselves are read in ui/guide.ts.
 */
import { DEPOSITS } from '../data/goods.ts';
import { canFoundCity, gridOf } from './game.ts';
import { distance, within } from './hex.ts';
import { hexFood, isPassableLand } from './mapgen.ts';
import { raiderCiv } from './raiders.ts';
import type { GameState } from './types.ts';

/** The starter campaign's map and table: always the same small world. */
export const STARTER_SEED = 4242;

const ring = (s: GameState, h: number) => within(gridOf(s), h, 1);

/** Food of a site's ring of land. */
export const siteFood = (s: GameState, h: number) =>
  ring(s, h).reduce((a, n) => a + hexFood(s.map, n), 0);
/** Hills, mountains and visible deposits of a site's ring: stone, ore and quarries. */
export const siteWorks = (s: GameState, h: number) =>
  ring(s, h).reduce(
    (a, n) =>
      a +
      (s.map.relief[n] === 'hills' ? 1 : s.map.relief[n] === 'mountains' ? 1.5 : 0) +
      (s.map.deposit[n] && !DEPOSITS[s.map.deposit[n]!.kind].revealedBy ? 1 : 0),
    0,
  );

/** Mark the two founding sites near the player's settlers: the most food, the most works. */
export function setupStarter(s: GameState, civId: number) {
  const f = s.formations.find(x => x.civId === civId && x.kind === 'settlers');
  if (!f || !s.guide) return;
  const g = gridOf(s);
  const seen = s.civs[civId].explored;
  const options = within(g, f.hex, 3).filter(
    h => seen[h] && isPassableLand(s.map, h) && !canFoundCity(s, { ...f, hex: h }),
  );
  if (!options.length) return;
  const food = options.slice().sort((a, b) => siteFood(s, b) - siteFood(s, a))[0];
  const works =
    options
      .filter(h => distance(g, h, food) >= 2)
      .sort((a, b) => siteWorks(s, b) - siteWorks(s, a) || siteFood(s, b) - siteFood(s, a))[0] ??
    food;
  s.guide.starter = { sites: [food, works] };
}

/** Which marked site a settlement stands on or nearest to: 0 food, 1 works. */
export function chosenSite(s: GameState, hex: number): 0 | 1 {
  const st = s.guide?.starter;
  if (!st) return 0;
  const g = gridOf(s);
  return distance(g, hex, st.sites[1]) < distance(g, hex, st.sites[0]) ? 1 : 0;
}

/**
 * Once a turn in a starter game: when the player has met a great people (the threat chapter),
 * a raider camp is made a few hexes from the player's first settlement, once.
 */
export function starterTurn(s: GameState): string[] {
  const st = s.guide?.starter;
  const me = s.civs.find(c => c.isPlayer);
  if (!st || !me || st.camp !== undefined || s.guide?.off) return [];
  if (!me.met.some(o => !s.civs[o].independent && !s.civs[o].raiders)) return [];
  const home = s.cities.filter(c => c.civId === me.id).sort((a, b) => a.id - b.id)[0];
  if (!home) return [];
  const g = gridOf(s);
  const hex = within(g, home.hex, 5).find(
    h =>
      distance(g, h, home.hex) >= 4 &&
      isPassableLand(s.map, h) &&
      !s.cities.some(c => distance(g, c.hex, h) < 3) &&
      !s.formations.some(f => f.hex === h),
  );
  if (hex === undefined) return [];
  raiderCiv(s);
  s.raiders!.camps.push({ hex, since: s.turn, next: s.turn + 3 });
  st.camp = hex;
  me.explored[hex] = 1;
  return [
    'Smoke in the hills: raiders have made camp near your lands. Their bands ride in three turns.',
  ];
}

/** Has the starter campaign's raider camp been burned? */
export const campBurned = (s: GameState) => {
  const st = s.guide?.starter;
  return st?.camp !== undefined && !s.raiders?.camps.some(c => c.hex === st.camp);
};
