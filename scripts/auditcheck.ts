/**
 * Regression checks for the defects found by the commercial readiness audit: rival news lost
 * when the log rolls over, recurring trade moving half a deal, the goods ledger going stale
 * inside a turn, a continued game ending again at once, and two peoples holding one goal.
 */
import { capitalOf, diplomacyTurn, ledgerOf } from '../src/engine/diplomacy.ts';
import {
  checkVictory,
  deserialize,
  endTurn,
  foundCity,
  keepPlaying,
  log,
  newGame,
  player,
  serialize,
  techCost,
  turnLimitOf,
} from '../src/engine/game.ts';
import { AGE_GATE } from '../src/data/techs.ts';
import { ITEM_LIST } from '../src/data/items.ts';
import type { GameState } from '../src/engine/types.ts';
import {
  cultureShare,
  gdpShare,
  HOLD,
  holdOf,
  progress,
  VICTORY,
  victoryTurn,
} from '../src/engine/victory.ts';
import { buildCost } from '../src/engine/economy.ts';

let failures = 0;
const check = (cond: unknown, what: string) => {
  if (!cond) {
    failures++;
    console.log('FAIL', what);
  } else console.log('ok  ', what);
};

const fresh = (civCount = 3): GameState => {
  const s = newGame({
    map: {
      type: 'pangaea',
      size: 'small',
      seaLevel: 'normal',
      climate: 'normal',
      rainfall: 'normal',
      resources: 'normal',
      mountains: 'normal',
      seed: 11,
    },
    civCount,
    playerName: 'Audit',
  });
  foundCity(s, s.formations.find(f => f.civId === 0 && f.kind === 'settlers')!.id);
  return s;
};

// ---- recurring trade is delivered whole or not at all
{
  const s = fresh(),
    a = player(s),
    b = s.civs[1];
  a.gold = 100;
  b.gold = 0;
  s.treaties.push({
    a: a.id,
    b: b.id,
    kind: 'trade',
    since: s.turn,
    until: s.turn + 10,
    aGives: { goldPerTurn: 10 },
    bGives: { goodsPerTurn: { wood: 99999 } },
  });
  const news = diplomacyTurn(s);
  check(a.gold === 100 && b.gold === 0, 'a deal the second side cannot deliver moves no gold');
  check(
    news.some(n => /collapsed/.test(n)),
    'the player is told the deal collapsed',
  );
  check(!s.treaties.some(t => t.kind === 'trade'), 'the failed deal is gone');
}
{
  // gold and goods in one bundle: goods short, so the gold stays too
  const s = fresh(),
    a = player(s),
    b = s.civs[1];
  a.gold = 100;
  b.gold = 50;
  s.treaties.push({
    a: a.id,
    b: b.id,
    kind: 'trade',
    since: s.turn,
    until: s.turn + 10,
    aGives: { goldPerTurn: 10, goodsPerTurn: { wood: 99999 } },
    bGives: { goldPerTurn: 5 },
  });
  diplomacyTurn(s);
  check(a.gold === 100 && b.gold === 50, 'a bundle short of goods pays no gold either');
}
{
  // a deal both can pay still flows, and conserves gold and goods
  const s = fresh(),
    a = player(s),
    b = s.civs[1];
  const bc = s.formations.find(f => f.civId === b.id && f.kind === 'settlers');
  if (bc) foundCity(s, bc.id);
  const ca = capitalOf(s, a.id)!,
    cb = capitalOf(s, b.id);
  if (cb) {
    a.gold = 100;
    b.gold = 0;
    cb.stockpile.wood = 40;
    const before = (ca.stockpile.wood ?? 0) + cb.stockpile.wood;
    s.treaties.push({
      a: a.id,
      b: b.id,
      kind: 'trade',
      since: s.turn,
      until: s.turn + 10,
      aGives: { goldPerTurn: 10 },
      bGives: { goodsPerTurn: { wood: 5 } },
    });
    diplomacyTurn(s);
    check(a.gold === 90 && b.gold === 10, 'a deal both can pay moves the gold');
    check(
      Math.abs((ca.stockpile.wood ?? 0) + (cb.stockpile.wood ?? 0) - before) < 1e-6 &&
        cb.stockpile.wood === 35,
      'and the goods, none made or lost',
    );
    check(
      s.treaties.some(t => t.kind === 'trade'),
      'the deal stands',
    );
  } else check(false, 'second people could not found a capital for the trade check');
}

// ---- rival news survives the log rolling over
{
  const s = fresh();
  for (let i = 0; i < 320; i++) log(s, 0, 'routine');
  check(s.log.length === 300, 'the log stays bounded at 300');
  const mark = s.log[s.log.length - 1];
  for (let i = 0; i < 5; i++) log(s, 0, 'more routine');
  log(s, 1, 'rival news involving Audit');
  const fresh2 = s.log.slice(s.log.lastIndexOf(mark) + 1);
  check(
    fresh2.length === 6 && fresh2.at(-1)?.text === 'rival news involving Audit',
    'entries after a mark are found after rollover',
  );
}
{
  // through endTurn itself: a full log, then rivals act; whatever names the player arrives once
  const s = fresh();
  const me = player(s);
  for (let i = 0; i < 300; i++) log(s, me.id, 'routine');
  let seen = 0,
    logged = 0;
  for (let i = 0; i < 40 && !s.ended; i++) {
    const before = new Set(s.log);
    const events = endTurn(s);
    const news = s.log.filter(
      e =>
        !before.has(e) &&
        e.turn === s.turn - 1 &&
        e.civId !== me.id &&
        e.text.includes(me.name) &&
        !e.text.startsWith('Battle:'),
    );
    for (const n of news) {
      logged++;
      if (events.filter(x => x === n.text).length >= 1) seen++;
    }
  }
  check(
    seen === logged,
    `with a full log every rival line about the player arrives (${seen}/${logged})`,
  );
}

// ---- keep playing: the result stands and nothing ends the game again
{
  const s = fresh();
  for (const c of s.civs) if (c.id !== 0) c.alive = false;
  checkVictory(s);
  check(s.ended?.reason === 'conquest', 'conquest ends the game');
  check(keepPlaying(s), 'the winner may play on');
  check(!s.ended && s.sandbox?.reason === 'conquest', 'the result is kept as a sandbox');
  s.turn++;
  checkVictory(s);
  check(!s.ended, 'a goal already met does not end the game again');
  const back = deserialize(serialize(s));
  back.turn += 500;
  checkVictory(back);
  check(
    !back.ended && back.sandbox?.reason === 'conquest',
    'nor after a reload, nor past the turn limit',
  );
}
{
  const s = fresh();
  s.turn = (s.settings.turnLimit ?? 400) + 1;
  checkVictory(s);
  check(s.ended?.reason === 'score', 'the turn limit ends the game on score');
  keepPlaying(s);
  for (let i = 0; i < 3; i++) endTurn(s);
  check(!s.ended, 'a score ending played on runs through real turns');
}

// ---- the goods ledger follows changes inside a turn
{
  const s = fresh(),
    c = capitalOf(s, 0)!;
  c.stockpile.wood = 30;
  check(ledgerOf(s, 0).wood?.stock === 30, 'ledger reads the stock');
  c.stockpile.wood = 99;
  check(ledgerOf(s, 0).wood?.stock === 99, 'and a change in the same turn');
  check(ledgerOf(s, 0) === ledgerOf(s, 0), 'unchanged state reuses the worked-out ledger');
}

// ---- two peoples meeting one goal each count their own turns
{
  const s = fresh(4);
  const [a, b] = s.civs.filter(c => !c.independent && !c.raiders);
  for (const c of [a, b])
    for (let age = 2; age <= 4; age++)
      if (!c.techs.includes(AGE_GATE[age])) c.techs.push(AGE_GATE[age]);
  // the cultural goal also asks for a late wonder: each holds one
  const sb = s.formations.find(f => f.civId === b.id && f.kind === 'settlers');
  if (sb) foundCity(s, sb.id);
  s.wonders = [
    { id: 'house-of-printing', cityId: capitalOf(s, a.id)!.id, civId: a.id, turn: s.turn },
    { id: 'admiralty', cityId: capitalOf(s, b.id)!.id, civId: b.id, turn: s.turn },
  ];
  const set = (x: number, y: number) => {
    for (const c of s.civs) c.stats = { ...(c.stats ?? ({} as never)), culture: 0, gdp: 0 };
    a.stats!.culture = x;
    b.stats!.culture = y;
  };
  set(45, 10);
  victoryTurn(s);
  s.turn += 4;
  set(45, 44); // b reaches 40% four turns after a
  const news = victoryTurn(s).news;
  check(
    s.holds?.cultural?.[a.id] === s.turn - 4 && s.holds?.cultural?.[b.id] === s.turn,
    'each holder has its own count',
  );
  check(
    news.some(n => n.includes('hold the Cultural')),
    'the second holder is announced',
  );
  check(s.holding?.cultural?.civId === a.id, 'the longest holder leads');
  set(10, 50); // a falls away: b keeps the turns it already held
  s.turn += 2;
  victoryTurn(s);
  check(
    s.holding?.cultural?.civId === b.id && s.holding.cultural.since === s.turn - 2,
    'the other keeps its count when the leader falls away',
  );
  s.turn += HOLD - 2;
  check(victoryTurn(s).winner?.civId === b.id, `and wins after its own ${HOLD} turns`);
}

// ---- dominance asks for more than a share, and for more of it in a small field
{
  const s = fresh();
  const me = player(s);
  for (let age = 2; age <= 4; age++)
    if (!me.techs.includes(AGE_GATE[age])) me.techs.push(AGE_GATE[age]);
  for (const c of s.civs) c.stats = { ...(c.stats ?? ({} as never)), culture: 1, gdp: 1 };
  me.stats!.culture = 1000;
  me.stats!.gdp = 1000;
  check(
    cultureShare(s) === 0.5 && gdpShare(s) === 0.6,
    'three great peoples: half the culture, 60% of GDP',
  );
  check(
    !progress(s, me, 'cultural').met,
    'all the culture in the world is not enough without a late wonder',
  );
  check(!progress(s, me, 'economic').met, 'nor all the wealth without a Stock Exchange');
  s.wonders = [
    { id: 'house-of-printing', cityId: capitalOf(s, me.id)!.id, civId: me.id, turn: s.turn },
  ];
  check(progress(s, me, 'cultural').met, 'with a Renaissance wonder held the cultural goal is met');
  const d = s.districts.find(x => x.cityId === capitalOf(s, me.id)!.id)!;
  const at = d.slots.findIndex(x => !x.type || x.type === 'houses');
  d.slots[at] = { type: 'stock-exchange', built: true, progress: 0, paid: true };
  check(progress(s, me, 'economic').met, 'with a Stock Exchange built the economic goal is met');
}

// ---- game speed: costs scale together, old saves keep their pace
{
  const mk = (speed?: 'quick' | 'standard' | 'epic') => {
    const s = fresh();
    s.settings.speed = speed;
    if (speed) delete s.settings.turnLimit;
    return s;
  };
  const q = mk('quick'),
    e = mk('epic'),
    old = mk();
  const cost = (s: GameState) => techCost(s, player(s), 'pottery');
  check(
    cost(q) < cost(e) * 0.5 && cost(old) === cost(e),
    'quick research costs under half of epic; no speed = epic',
  );
  check(
    buildCost(q, 'workshop') < buildCost(e, 'workshop'),
    'buildings are cheaper in a quick game',
  );
  check(
    turnLimitOf(q) === 150 && turnLimitOf(e) === 400 && turnLimitOf(old) === 400,
    'each speed has its own length',
  );
  check(
    holdOf(q, VICTORY.cultural) < holdOf(e, VICTORY.cultural) && holdOf(q, VICTORY.conquest) === 0,
    'holds are shorter in a quick game',
  );
}

// ---- an empty treasury is felt by the army, and the player is told
{
  const s = fresh();
  const me = player(s);
  me.gold = 0;
  const army = s.formations.find(f => f.civId === me.id && f.kind === 'army');
  // heavy kit on every cohort, far more than a first village earns
  const dear = ITEM_LIST.filter(i => i.upkeep > 0).sort((a, b) => b.upkeep - a.upkeep)[0];
  if (army && dear) {
    for (const co of army.cohorts) (co.loadout as Record<string, string>)[dear.slot] = dear.id;
    const news = endTurn(s);
    check(
      me.gold === 0 && me.shortOf?.includes('pay'),
      'pay that cannot be met marks the troops unpaid',
    );
    check(
      news.some(n => /unpaid/i.test(n)),
      'and the player is told why and what to do',
    );
    me.gold = 100000;
    const after = endTurn(s);
    check(
      !me.shortOf?.includes('pay') && after.some(n => /paid again/.test(n)),
      'with gold again the troops are paid',
    );
  } else check(false, 'no army or priced equipment for the unpaid check');
}

console.log(failures ? `${failures} FAILED` : 'audit checks passed');
process.exit(failures ? 1 : 0);
