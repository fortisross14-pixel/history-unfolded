/**
 * Checks for the second half of the commercial readiness audit: armies plan only over land they
 * have seen, staged national projects, capitulation, army groups and trade standing orders.
 */
import {
  checkVictory,
  declareWar,
  endTurn,
  foundCity,
  militaryPower,
  levy,
  newGame,
  orderMove,
  planPath,
  saveDesign,
} from '../src/engine/game.ts';
import {
  armyGroupTurn,
  createGroup,
  groupRefitPreview,
  setGroupDesign,
  setGroupOrder,
} from '../src/engine/armyGroups.ts';
import { distance } from '../src/engine/hex.ts';
import { addOrder, tradeOrderTurn } from '../src/engine/tradeOrders.ts';
import { capitalOf } from '../src/engine/diplomacy.ts';
import { campBurned, STARTER_SEED, starterTurn } from '../src/engine/starter.ts';
import { guideNews, guideStep, startStarter } from '../src/ui/guide.ts';
import { capitulationProblem, evaluateOffer, executeOffer } from '../src/engine/diplomacy.ts';
import { protectorateTurn } from '../src/engine/capitulation.ts';
import { invalidateMarkets } from '../src/engine/economy.ts';
import {
  PROJECT_LIST,
  projectTurn,
  stageCost,
  stageProblem,
  startStage,
  workOnProject,
} from '../src/engine/projects.ts';
import { progress } from '../src/engine/victory.ts';
import { AGE_GATE } from '../src/data/techs.ts';
import type { GameState } from '../src/engine/types.ts';

let failures = 0;
export const check = (cond: unknown, what: string) => {
  if (!cond) {
    failures++;
    console.log('FAIL', what);
  } else console.log('ok  ', what);
};

export const fresh = (civCount = 3, seed = 11): GameState => {
  const s = newGame({
    map: {
      type: 'pangaea',
      size: 'small',
      seaLevel: 'normal',
      climate: 'normal',
      rainfall: 'normal',
      resources: 'normal',
      mountains: 'normal',
      seed,
    },
    civCount,
    playerName: 'Audit',
  });
  foundCity(s, s.formations.find(f => f.civId === 0 && f.kind === 'settlers')!.id);
  return s;
};

// ---------------------------------------------------------------- planning over unseen land
{
  const s = fresh();
  const f = s.formations.find(o => o.civId === 0 && o.kind !== 'settlers' && o.kind !== 'fleet')!;
  const seen = s.civs[0].explored;
  const N = s.map.w * s.map.h;
  // a far target the player has not seen
  let target = -1;
  for (let h = 0; h < N && target < 0; h++)
    if (!seen[h] && Math.abs(h - f.hex) > s.map.w * 4) target = h;
  const before = JSON.stringify(planPath(s, f, target));
  const saved = s.map.terrain.slice();
  const relief = s.map.relief.slice();
  for (let h = 0; h < N; h++)
    if (!seen[h]) {
      s.map.terrain[h] = h % 2 ? 'ocean' : 'grassland';
      s.map.relief[h] = 'mountains';
    }
  const after = JSON.stringify(planPath(s, f, target));
  s.map.terrain = saved;
  s.map.relief = relief;
  check(target >= 0 && before !== 'null', 'a route can be planned into unseen land');
  check(before === after, 'what lies unseen does not change the planned route');
}

// ---------------------------------------------------------------- staged national projects
{
  const s = fresh();
  const me = s.civs[0];
  const a = s.cities.find(c => c.civId === 0)!;
  a.tier = 'town';
  const b = { ...structuredClone(a), id: 9001, name: 'Second', hex: a.hex + 6 * s.map.w };
  s.cities.push(b);
  invalidateMarkets();
  const rich = Object.fromEntries(
    [
      'stone',
      'iron',
      'wood',
      'steel',
      'tools',
      'paper',
      'cloth',
      'copper',
      'coal',
      'oil',
      'electricity',
    ].map(k => [k, 999]),
  );
  a.stockpile = { ...rich };
  b.stockpile = { ...rich };
  check(/Research/.test(stageProblem(s, a.id) ?? ''), 'a project needs its research first');
  for (const p of PROJECT_LIST) me.techs.push(p.id);
  check(!progress(s, me, 'scientific').met, 'research alone does not win');
  const st = startStage(s, a.id);
  check(st.ok && me.project?.cityId === a.id, 'a stage starts in a town and pays its goods');
  check(a.stockpile.stone === 999 - 20 || a.stockpile.stone < 999, 'the goods were taken');
  check(/under way/.test(stageProblem(s, b.id) ?? ''), 'one stage at a time');
  const cost = stageCost(s, me.project!.id, 0);
  workOnProject(s, a, cost * 2, false);
  check(!me.project && me.projectStage === 1, 'half the production goes in; the stage finishes');
  check(/another settlement/.test(stageProblem(s, a.id) ?? ''), 'the next stage must go elsewhere');
  check(startStage(s, b.id).ok, 'and starts in the other town');
  // a siege halts it
  const foe = s.civs.find(c => c.id !== 0 && !c.independent)!;
  declareWar(s, foe.id, 0);
  const f = s.formations.find(x => x.civId === foe.id)!;
  const fh = f.hex;
  f.hex = b.hex + 1;
  const before = me.project!.progress;
  const halt = workOnProject(s, b, 1000, true);
  check(
    me.project!.progress === before && me.project!.halted,
    'an enemy at the gates halts the work',
  );
  check(
    halt.msgs.some(m => /stopped/.test(m)),
    'and the player is told',
  );
  f.hex = fh;
  // losing the town loses the stage
  b.civId = foe.id;
  const lost = projectTurn(s, me);
  check(
    !me.project && me.projectStage === 1 && lost.length > 0,
    'a captured host loses its stage, not the project',
  );
  b.civId = 0;
  // build the rest, alternating towns
  let host = b;
  for (let i = 0; i < 9 && !progress(s, me, 'scientific').met; i++) {
    const ok = startStage(s, host.id);
    if (!ok.ok) break;
    workOnProject(s, host, 1e6, true);
    host = host === a ? b : a;
  }
  check(me.projectsDone?.length === 3, 'nine stages build the three projects');
  for (let e = 2; e <= 5; e++) me.techs.push(AGE_GATE[e]);
  checkVictory(s);
  check(s.ended?.reason === 'scientific', 'and win the Scientific victory');
}

// old saves: a researched project counted as built
{
  const s = fresh();
  const me = s.civs[0];
  delete me.projectsDone;
  for (const p of PROJECT_LIST) me.techs.push(p.id);
  check(progress(s, me, 'scientific').met, 'a save from before stages keeps its projects');
}

// ---------------------------------------------------------------- capitulation
{
  const s = fresh(3);
  const [me, b, c] = [s.civs[0], s.civs[1], s.civs[2]];
  const yieldTo = (from: number, to: number) => {
    const o = { give: {}, get: {}, peace: true, capitulate: true };
    const e = evaluateOffer(s, from, to, o);
    if (e.accept) executeOffer(s, from, to, o);
    return e;
  };
  check(/not at war/.test(capitulationProblem(s, 0, b.id) ?? ''), 'no capitulation without a war');
  declareWar(s, 0, b.id);
  check(!yieldTo(0, b.id).accept && b.overlord === undefined, 'not in the first turns of a war');
  s.wars.find(w => w.b === b.id || w.a === b.id)!.since -= 12;
  check(
    /two of their settlements/.test(yieldTo(0, b.id).reason),
    'not before settlements are taken',
  );
  const w = s.wars.find(x => (x.a === 0 && x.b === b.id) || (x.b === 0 && x.a === b.id))!;
  w.taken = { 0: 2 };
  // their army still stands: give them a strong one
  const bf = s.formations.filter(f => f.civId === b.id);
  const mf = s.formations.filter(f => f.civId === 0 && f.kind === 'army');
  if (militaryPower(s, b.id) > militaryPower(s, 0) * 0.35)
    check(/army is still standing/.test(yieldTo(0, b.id).reason), 'not while their army stands');
  // break their army
  s.formations = s.formations.filter(f => f.civId !== b.id || f.kind !== 'army');
  // give the victor more towns than them
  const mine = s.cities.find(x => x.civId === 0)!;
  for (let i = 0; i < 4; i++)
    s.cities.push({ ...structuredClone(mine), id: 9100 + i, hex: mine.hex + (i + 2) * s.map.w });
  const e = yieldTo(0, b.id);
  check(e.accept && b.overlord === 0, `a broken people yields as a protectorate (${e.reason})`);
  check(
    !s.wars.some(x => (x.a === 0 && x.b === b.id) || (x.b === 0 && x.a === b.id)),
    'and the war ends',
  );
  check(!declareWar(s, b.id, 0).ok, 'a protectorate cannot simply declare war on its protector');
  check(
    /fight on/.test(capitulationProblem(s, b.id, 0) ?? ''),
    'the player is never made to yield',
  );
  // protectorates leave the conquest race
  c.alive = false;
  checkVictory(s);
  check(
    s.ended?.reason === 'conquest' && s.ended.winner === 0,
    'with the last rival yielded, Conquest is won',
  );
  delete s.ended;
  c.alive = true;
  // tribute and rising
  b.stats = { ...(b.stats ?? {}), income: 50 } as never;
  b.gold = 100;
  const g0 = me.gold;
  protectorateTurn(s);
  check(me.gold - g0 === 10 && b.overlord === 0, 'a protectorate pays a fifth of its income');
  s.formations.push(...bf.map(f => ({ ...f, hex: f.hex })));
  for (let i = 0; i < 5; i++)
    s.formations.push(
      ...bf
        .filter(f => f.kind === 'army')
        .map((f, k) => ({ ...structuredClone(f), id: 50000 + i * 10 + k })),
    );
  b.overlordSince = s.turn - 20;
  s.formations = s.formations.filter(f => !mf.includes(f) || f.civId !== 0);
  const rise = protectorateTurn(s);
  check(
    b.overlord === undefined && rise.some(m => /throw off/.test(m)),
    'a protectorate that regrows its army rises',
  );
  check(
    s.wars.some(x => (x.a === b.id && x.b === 0) || (x.b === b.id && x.a === 0)),
    'and takes up arms again',
  );
  void endTurn;
}

// ---------------------------------------------------------------- army groups
{
  const s = fresh();
  const me = s.civs[0];
  const home = s.cities.find(c => c.civId === 0)!;
  home.pop = 20000;
  levy(s, home.id);
  levy(s, home.id);
  const armies = s.formations.filter(f => f.civId === 0 && f.kind === 'army');
  check(armies.length >= 2, `two armies to group (${armies.length})`);
  check(!createGroup(s, 0, [armies[0].id]).ok, 'a group needs two armies');
  const g = createGroup(
    s,
    0,
    armies.map(f => f.id),
    'Northern host',
  );
  check(g.ok && me.armyGroups?.length === 1, 'armies form a group');
  // a place three hexes off, seen
  const grid = { w: s.map.w, h: s.map.h };
  let place = -1;
  for (let h = 0; h < s.map.w * s.map.h && place < 0; h++)
    if (me.explored[h] && distance(grid, h, home.hex) === 3 && planPath(s, armies[0], h)) place = h;
  check(place >= 0, 'a place to gather');
  check(setGroupOrder(s, 0, g.id!, 'gather', place).ok, 'the group is ordered to gather');
  for (let t = 0; t < 6; t++) {
    for (const f of armies) f.moves = 2;
    armyGroupTurn(s, me);
  }
  const live = armies.filter(f => s.formations.includes(f));
  check(live.length === armies.length, 'no army merged into another');
  check(new Set(live.map(f => f.hex)).size === live.length, 'each army holds its own post');
  check(
    live.every(f => distance(grid, f.hex, place) <= 2),
    'all gathered near the place',
  );
  check(
    me.armyGroups![0].order?.reached && live.every(f => f.sentry),
    'gathered armies stand sentry',
  );
  check(setGroupOrder(s, 0, g.id!, 'defend', place).ok, 'a defend order');
  armyGroupTurn(s, me);
  check(
    live.every(f => f.fortified),
    'defenders dig in at their posts',
  );
  // design refits
  const d = saveDesign(s, 0, 'Spears', live[0].cohorts[0].loadout);
  check(d.ok && setGroupDesign(s, 0, g.id!, d.id!).ok, 'the group keeps a design');
  const pre = groupRefitPreview(s, 0, g.id!);
  check(pre.ready + pre.excluded.length >= 1, 'its refit is previewed with cost and exclusions');
  // a direct order to one army takes it out; a group of one is dissolved
  orderMove(s, live[0].id, home.hex);
  check(
    !me.armyGroups?.some(x => x.members.includes(live[0].id)),
    'a direct order takes an army out of its group',
  );
}

// ---------------------------------------------------------------- trade standing orders
{
  const s = fresh(3);
  const me = s.civs[0];
  const other = s.civs.find(c => c.id !== 0 && !c.independent)!;
  me.met = s.civs.filter(c => c.id !== 0).map(c => c.id);
  other.met = [...new Set([...(other.met ?? []), 0])];
  const home = capitalOf(s, 0)!;
  const theirs = capitalOf(s, other.id)!;
  home.stockpile.wood = 400;
  theirs.stockpile.stone = 600;
  me.gold = 2000;
  other.gold = 2000;
  invalidateMarkets();
  check(addOrder(s, 0, { good: 'wood', kind: 'sell', level: 50, maxGold: 0 }).ok, 'a sell order');
  check(
    !addOrder(s, 0, { good: 'wood', kind: 'keep', level: 80, maxGold: 5 }).ok,
    'keeping above a sell level is refused',
  );
  check(addOrder(s, 0, { good: 'stone', kind: 'keep', level: 60, maxGold: 40 }).ok, 'a keep order');
  const msgs = tradeOrderTurn(s, me);
  const sold = s.treaties.some(
    x => x.kind === 'trade' && x.a === 0 && x.aGives?.goodsPerTurn?.wood,
  );
  const bought = s.treaties.some(
    x => x.kind === 'trade' && x.a === 0 && x.bGives?.goodsPerTurn?.stone,
  );
  check(
    sold || /No buyer/.test(me.tradeOrders![0].note ?? ''),
    `the surplus is sold, or why not is said (${msgs.join(' | ') || me.tradeOrders![0].note})`,
  );
  check(
    bought || /Nobody sells/.test(me.tradeOrders![1].note ?? ''),
    `the reserve is bought, or why not is said (${me.tradeOrders![1].note ?? 'bought'})`,
  );
  check(sold || bought, 'at least one order struck a deal');
  const n = s.treaties.length;
  tradeOrderTurn(s, me);
  check(s.treaties.length === n, 'a running deal is not struck twice');
}

// ---------------------------------------------------------------- starter campaign
{
  const s = newGame({
    map: {
      type: 'pangaea',
      size: 'small',
      seaLevel: 'normal',
      climate: 'normal',
      rainfall: 'normal',
      resources: 'normal',
      mountains: 'normal',
      seed: STARTER_SEED,
    },
    civCount: 3,
    playerName: 'Starter',
    speed: 'quick',
    difficulty: 'casual',
    starter: true,
  });
  const me = s.civs[0];
  startStarter(s, 0);
  const sites = s.guide?.starter?.sites ?? [];
  check(sites.length === 2 && sites[0] !== sites[1], 'two different founding sites are marked');
  check(guideStep(s, 0)?.step.id === 'site', 'the first chapter is the choice of site');
  const settlers = s.formations.find(f => f.civId === 0 && f.kind === 'settlers')!;
  settlers.hex = sites[1];
  foundCity(s, settlers.id);
  const told = guideNews(s, 0);
  check(
    told.length === 1 && /Hills/.test(told[0]),
    `founding tells what the site changes (${told[0]})`,
  );
  check(guideNews(s, 0).length === 0, 'and tells it once');
  check(starterTurn(s).length === 0, 'no raiders before a neighbour is met');
  me.met.push(s.civs.find(c => c.id !== 0 && !c.independent)!.id);
  const smoke = starterTurn(s);
  check(
    smoke.length === 1 && s.guide!.starter!.camp !== undefined,
    'meeting a neighbour brings the raider camp',
  );
  check(!campBurned(s), 'the camp stands');
  s.raiders!.camps = s.raiders!.camps.filter(c => c.hex !== s.guide!.starter!.camp);
  check(campBurned(s), 'and the chapter ends when it burns');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(failures ? `${failures} FAILED` : 'audit (part two) checks passed');
  process.exit(failures ? 1 : 0);
}
