import type { City, GameState } from '../engine/types.ts';
import { ageOf } from '../data/techs.ts';

/** A local craft tradition across the ages. Never tie architecture to player nationality. */
export function cityStyle(s: GameState, c: City) {
  const civ = s.civs[c.civId];
  const age = ageOf(civ.techs);
  const paths = civ.paths ?? [];
  const t = s.map.terrain[c.hex];
  const family =
    age >= 2 && c.faith != null && t === 'plains'
      ? 'cupola'
      : paths.includes('bureaucracy')
        ? 'pavilion'
        : paths.includes('monarchy')
          ? 'spire'
          : paths.includes('republic')
            ? 'portico'
            : t === 'desert'
              ? 'court'
              : t === 'tundra' || t === 'snow'
                ? 'spire'
                : s.map.vegetation[c.hex] === 'jungle'
                  ? 'terrace'
                  : s.map.relief[c.hex] === 'hills'
                    ? 'spire'
                    : t === 'plains'
                      ? 'earth'
                      : 'portico';
  const accent = paths.includes('age-of-conquest')
    ? 'keep'
    : paths.some(p => ['companies', 'commercial-renaissance', 'colonial'].includes(p))
      ? 'bazaar'
      : c.faith != null
        ? 'shrine'
        : 'garden';
  return { age, family, accent, tier: c.tier };
}
