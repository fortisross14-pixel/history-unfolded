/**
 * One whole campaign with the player's people played by the AI (a proxy, not a human): when each
 * age arrives, how the game ends, how large realms grow and how long turns take. For pacing and
 * turn-time work. Usage:
 *   node --no-warnings scripts/campaign.ts [seed] [turns] [speed] [size] [civs] [mapType] [difficulty]
 */
import { aiTurn } from '../src/engine/ai.ts';
import { answerProposal } from '../src/engine/diplomacy.ts';
import { aiHuntRaiders } from '../src/engine/raiders.ts';
import { aiWonderTurn } from '../src/engine/wonders.ts';
import { cityEconomy } from '../src/engine/economy.ts';
import { availableTechs, endTurn, newGame, player, score } from '../src/engine/game.ts';
import { ageOf } from '../src/data/techs.ts';
import { worldAge } from '../src/engine/culture.ts';
import type { GameSettings, GameState } from '../src/engine/types.ts';

export interface CampaignResult {
  seed: number;
  speed: string;
  ended: string;
  winner: string;
  endTurn: number;
  /** turn the world entered each age (index 2..5) */
  ageAt: Record<number, number>;
  playerRank: number;
  topAge: number;
  cities: number;
  formations: number;
  msAvg: number;
  msLate: number;
  msWorst: number;
}

export function runCampaign(
  opts: {
    seed: number;
    turns?: number;
    speed?: GameSettings['speed'];
    size?: string;
    civs?: number;
    type?: string;
    difficulty?: GameSettings['difficulty'];
  },
  each?: (s: GameState) => void,
): CampaignResult {
  const s = newGame({
    map: {
      type: (opts.type ?? 'pangaea') as never,
      size: (opts.size ?? 'small') as never,
      seaLevel: 'normal',
      climate: 'normal',
      rainfall: 'normal',
      resources: 'normal',
      mountains: 'normal',
      seed: opts.seed,
    },
    civCount: opts.civs ?? 3,
    playerName: 'Proxy',
    difficulty: opts.difficulty ?? 'normal',
    turnLimit: opts.turns,
    speed: opts.speed,
  });
  const lim = s.settings.turnLimit ?? 400;
  const me = player(s);
  const times: number[] = [];
  const ageAt: Record<number, number> = {};
  let world = 1;
  while (!s.ended && s.turn <= lim) {
    if (me.alive) {
      me.isPlayer = false;
      aiTurn(s, me);
      aiHuntRaiders(s, me);
      aiWonderTurn(s, me, c => cityEconomy(s, c).total.prod);
      me.isPlayer = true;
      if (!me.researching) me.researching = availableTechs(me)[0]?.id ?? null;
      for (const p of s.proposals.filter(x => x.to === me.id))
        answerProposal(s, p.id, p.kind === 'peace');
    }
    const t0 = performance.now();
    endTurn(s);
    times.push(performance.now() - t0);
    const w = worldAge(s);
    while (world < w) ageAt[++world] = s.turn;
    each?.(s);
    if (!me.alive && !s.ended) break;
  }
  const great = s.civs.filter(c => !c.independent && !c.raiders);
  const ranked = great.filter(c => c.alive).sort((a, b) => score(s, b.id) - score(s, a.id));
  const avg = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) / Math.max(1, a.length));
  return {
    seed: opts.seed,
    speed: s.settings.speed ?? 'epic',
    ended: s.ended?.reason ?? (me.alive ? 'limit' : 'player-gone'),
    winner: s.ended ? (s.civs[s.ended.winner]?.name ?? '-') : '-',
    endTurn: s.turn,
    ageAt,
    playerRank: me.alive ? ranked.indexOf(me) + 1 : 0,
    topAge: Math.max(...great.map(c => ageOf(c.techs))),
    cities: s.cities.length,
    formations: s.formations.length,
    msAvg: avg(times),
    msLate: avg(times.slice(-Math.ceil(times.length / 5))),
    msWorst: Math.round(Math.max(0, ...times)),
  };
}

if (process.argv[1]?.endsWith('campaign.ts')) {
  const [seed, turns, speed, size, civs, type, difficulty] = process.argv.slice(2);
  console.log(
    JSON.stringify(
      runCampaign({
        seed: Number(seed ?? 11),
        turns: turns ? Number(turns) : undefined,
        speed: speed as never,
        size,
        civs: civs ? Number(civs) : undefined,
        type,
        difficulty: difficulty as never,
      }),
    ),
  );
}
