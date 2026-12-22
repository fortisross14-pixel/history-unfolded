/**
 * Equipping troops: what the Goods window shows is what an army can use. A design's price holds
 * anywhere on your land, stores not joined by road still arm troops, and a refusal says why.
 */
import { DEFAULT_LOADOUT } from '../src/data/items.ts';
import {
  createGroup,
  groupRefitPreview,
  refitGroup,
  setGroupDesign,
} from '../src/engine/armyGroups.ts';
import { ledgerOf } from '../src/engine/diplomacy.ts';
import { invalidateMarkets, marketCities, marketStock } from '../src/engine/economy.ts';
import {
  assignDesign,
  foundCity,
  levy,
  newGame,
  refitPreview,
  saveDesign,
  territoryRadius,
} from '../src/engine/game.ts';
import { distance, within } from '../src/engine/hex.ts';

let failed = 0;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};

const s = newGame({
  map: {
    type: 'pangaea',
    size: 'standard',
    seaLevel: 'normal',
    climate: 'normal',
    rainfall: 'normal',
    resources: 'normal',
    mountains: 'normal',
    seed: 7,
  },
  civCount: 3,
  playerName: '',
  turnLimit: 250,
});
const me = s.civs.find(c => c.isPlayer)!;
me.techs.push('tanning');
foundCity(s, s.formations.find(f => f.civId === me.id && f.kind === 'settlers')!.id);
const home = s.cities.find(c => c.civId === me.id)!;
home.pop = 4000;
s.map.river = s.map.river.map(() => 0) as typeof s.map.river;
const g = { w: s.map.w, h: s.map.h };
const away = {
  ...structuredClone(home),
  id: s.nextId++,
  name: 'Tannery town',
  hex: within(g, home.hex, 6).find(h => distance(g, home.hex, h) >= 5)!,
};
s.cities.push(away);
invalidateMarkets();
levy(s, home.id);
const f = s.formations.filter(x => x.civId === me.id && x.kind === 'army').pop()!;
const id = saveDesign(s, me.id, 'Skins', {
  ...DEFAULT_LOADOUT,
  armour: 'leather',
  helmet: 'leather-cap',
}).id!;
const design = me.designs.find(d => d.id === id)!;
const ids = f.cohorts.map(c => c.id);
const see = (n: number) => {
  const p = refitPreview(s, f.id, ids.slice(0, n), design.loadout);
  if (p.problem !== null) throw new Error(p.problem);
  return p;
};
const set = (here: number, there: number) => {
  home.stockpile = { leatherwork: here };
  away.stockpile = { leatherwork: there };
};

set(0, 7);
check(marketCities(s, home).length === 1, 'the two towns are not joined');
check(ledgerOf(s, me.id).leatherwork.stock === 7, 'the Goods window shows 7 leather');
check(see(2).cost.leatherwork === 6 && !see(2).missing.length, '7 leather equip 200 at 3 each');
check(see(3).missing[0]?.have === 7, 'but not 300, and the shortage counts all 7');
check(!marketStock(s, home).leatherwork, 'buildings still see only their own market');

f.hex = within(g, home.hex, territoryRadius(s, me.id)).find(h => distance(g, home.hex, h) === 2)!;
check(see(2).cost.leatherwork === 6, 'the price is the same two hexes from the city');
f.hex = home.hex;

set(2, 4 - 1e-8);
check(!see(2).missing.length, 'a hair under 6 counts as 6');
check(assignDesign(s, f.id, ids.slice(0, 2), id).ok, 'and pays for 200');
check(
  f.cohorts.filter(c => c.designId === id).length === 2 &&
    [home, away].every(c => Math.abs(c.stockpile.leatherwork) < 1e-6),
  'both stores paid, nothing below zero',
);
const no = assignDesign(s, f.id, ids.slice(2, 3), id);
check(!no.ok && /leather 0 of 3/.test(no.msg), `a refusal names the good: ${no.msg}`);

set(0, 7);
away.siege = { by: s.civs.find(c => c.id !== me.id)!.id, since: s.turn };
check(
  refitPreview(s, f.id, ids.slice(3, 4), design.loadout).problem === null &&
    !assignDesign(s, f.id, ids.slice(3, 4), id).ok,
  'a besieged town sends nothing',
);
away.siege = undefined;

// a standing army group equips as many as the goods allow, not all or nobody
for (const c of f.cohorts) Object.assign(c, { designId: null, loadout: { ...DEFAULT_LOADOUT } });
levy(s, home.id);
const f2 = s.formations.filter(x => x.civId === me.id && x.kind === 'army' && x.id !== f.id).pop()!;
const grp = createGroup(s, me.id, [f.id, f2.id], 'Guard');
check(grp.ok, 'two armies make a group');
const gid = me.armyGroups![0].id;
setGroupDesign(s, me.id, gid, id);
set(0, 7);
const gp = groupRefitPreview(s, me.id, gid);
check(
  gp.cohorts === 2 && gp.cost.leatherwork === 6,
  'the group preview promises 200 for 7 leather',
);
const n = refitGroup(s, me.id, me.armyGroups![0]);
check(n === 2, `and 200 are equipped (${n * 100})`);

console.log(failed ? `${failed} failed` : 'all equip checks passed');
if (failed) process.exitCode = 1;
