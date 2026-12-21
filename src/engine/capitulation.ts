/**
 * Protectorates: a great people beaten badly enough (diplomacy.ts `capitulationProblem`) can be
 * made to yield instead of being hunted to its last town. It keeps its settlements and its own
 * rule, pays its protector a fifth of its income, and is out of the conquest race while it
 * yields. It is never safe for good: once its army grows back to three quarters of its
 * protector's, or the protector falls, it throws off the yoke, and with its army back it fights.
 */
import { declareWar, log, militaryPower } from './game.ts';
import type { GameState } from './types.ts';

/** a protectorate rises once its army is this share of its protector's */
export const RISE_POWER = 0.75;
/** turns a protectorate yields before it may rise */
export const RISE_AFTER = 10;
/** share of a protectorate's income paid to its protector each turn */
export const TRIBUTE_SHARE = 0.2;

/** Is this people out of the conquest race (dead, free, or yielded to someone)? */
export const yielded = (s: GameState, civId: number) => s.civs[civId].overlord !== undefined;

/** The protectorates a people holds. */
export const protectoratesOf = (s: GameState, civId: number) =>
  s.civs.filter(c => c.alive && c.overlord === civId);

/** Once a turn: tribute flows, and a protectorate strong again (or orphaned) breaks free. */
export function protectorateTurn(s: GameState): string[] {
  const out: string[] = [];
  const me = s.civs.find(c => c.isPlayer);
  for (const c of s.civs) {
    if (c.overlord === undefined || !c.alive) continue;
    const lord = s.civs[c.overlord];
    const tell = (text: string) => {
      log(s, c.id, text);
      if (me && (lord.isPlayer || me.met.includes(c.id))) out.push(text);
    };
    if (!lord.alive) {
      delete c.overlord;
      tell(`With the ${lord.name} gone, the ${c.name} are free again.`);
      continue;
    }
    const tribute = Math.max(
      0,
      Math.min(c.gold, Math.round((c.stats?.income ?? 0) * TRIBUTE_SHARE)),
    );
    c.gold -= tribute;
    lord.gold += tribute;
    const since = c.overlordSince ?? s.turn;
    const strong = militaryPower(s, c.id) >= militaryPower(s, lord.id) * RISE_POWER;
    if (s.turn - since >= RISE_AFTER && strong) {
      delete c.overlord;
      delete c.overlordSince;
      declareWar(s, c.id, lord.id);
      tell(`The ${c.name} throw off the protection of the ${lord.name} and take up arms again!`);
    }
  }
  return out;
}
