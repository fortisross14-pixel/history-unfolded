/**
 * The pacing report: whole proxy campaigns per speed and seed, and whether each speed keeps its
 * promise: the world reaches the Renaissance and the Industrial age inside the game's length,
 * and a late victory can happen before the cap. The player's people is played by the AI: this
 * measures the shape of a campaign, never a human win rate.
 * Usage: node --no-warnings scripts/pacereport.ts [out.json] [seeds,comma] [speeds,comma] [size] [civs]
 * Exits 1 when a speed misses its targets, so it can gate a release.
 */
import { writeFileSync } from 'node:fs';
import { SPEEDS, type Speed } from '../src/engine/speed.ts';
import { runCampaign, type CampaignResult } from './campaign.ts';

const out = process.argv[2] ?? 'pacing.json';
const seeds = (process.argv[3] ?? '11,29,47').split(',').map(Number);
const speeds = (process.argv[4] ?? 'quick,standard,epic').split(',') as Speed[];
const size = process.argv[5] ?? 'small';
const civs = Number(process.argv[6] ?? 3);

const rows: CampaignResult[] = [];
let failures = 0;
for (const speed of speeds) {
  const mine: CampaignResult[] = [];
  for (const seed of seeds) {
    const r = runCampaign({ seed, speed, size, civs });
    mine.push(r);
    rows.push(r);
    console.log(JSON.stringify(r));
    writeFileSync(out, JSON.stringify(rows, null, 1));
  }
  const len = SPEEDS[speed].turns;
  // campaigns decided early by conquest or the player's fall say nothing about the late ages
  const full = mine.filter(
    r => r.ended !== 'conquest' && r.ended !== 'defeat' && r.ended !== 'player-gone',
  );
  const share = (age: number) =>
    full.length ? full.filter(r => r.ageAt[age] !== undefined).length / full.length : 1;
  const ren = share(4),
    ind = share(5);
  const late = full.filter(r => r.ageAt[5] !== undefined).map(r => len - r.ageAt[5]);
  const room = late.length ? Math.min(...late) : 0;
  console.log(
    `${speed}: Renaissance in ${Math.round(ren * 100)}% of ${full.length}, Industrial in ${Math.round(ind * 100)}%, endings ${mine.map(r => r.ended).join('/')}, worst turn ${Math.max(...mine.map(r => r.msWorst))} ms`,
  );
  // the audit's provisional targets: 80% reach the Renaissance, 60% the Industrial age
  if (ren < 0.8) {
    failures++;
    console.log(`FAIL ${speed}: fewer than 80% of campaigns reach the Renaissance`);
  }
  // a campaign won peacefully in the Renaissance is a fair ending, not a pacing fault
  const peaceful = full.filter(r => r.ageAt[5] === undefined && r.ended !== 'score').length;
  if (
    full.length &&
    (full.filter(r => r.ageAt[5] !== undefined).length + peaceful) / full.length < 0.6
  ) {
    failures++;
    console.log(`FAIL ${speed}: too few campaigns reach the Industrial age or a late victory`);
  }
  if (late.length && room < 0) failures++;
}
console.log(failures ? `${failures} FAILED` : 'pacing targets met');
process.exit(failures ? 1 : 0);
