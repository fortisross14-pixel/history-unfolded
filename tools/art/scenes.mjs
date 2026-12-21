// Node 24. Run from the repo root against a production preview. No fixture enters a real save.
import { chromium } from 'playwright';
import { mkdir, readFile, realpath } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { foundCity, updateExplored, canFoundCity } from '../../src/engine/game.ts';
import { within, neighbors, distance } from '../../src/engine/hex.ts';
import { isPassableLand } from '../../src/engine/mapgen.ts';
import { DEFAULT_LOADOUT, DEFAULT_SHIP } from '../../src/data/items.ts';
import { TECH_LIST, ageOf } from '../../src/data/techs.ts';

function populate(g, late) {
  const m = g.map,
    me = g.civs[0],
    settler = g.formations.find(f => f.kind === 'settlers' && f.civId === 0);
  const land = h => isPassableLand(m, h);
  const free = h =>
    !g.formations.some(f => f.civId !== 0 && f.hex === h) && !g.districts.some(d => d.hex === h);
  const ports = m.terrain
    .flatMap((_, h) => {
      if (!land(h) || !free(h) || canFoundCity(g, { ...settler, hex: h })) return [];
      const ring = neighbors(m, h),
        bay = ring.find(i => m.terrain[i] === 'coast' && free(i));
      if (!bay || ring.filter(i => land(i) && free(i)).length < 5) return [];
      const area = within(m, h, 3);
      if (
        !area.some(i => m.relief[i] === 'mountains') ||
        !area.some(i => m.river[i]) ||
        !area.some(i => m.vegetation[i] === 'forest')
      )
        return [];
      const spots = area.filter(i => distance(m, h, i) === 2 && land(i) && free(i));
      if (spots.length < 5) return [];
      return [
        {
          h,
          bay,
          spots,
          score: area.filter(
            i => m.terrain[i] === 'coast' || m.vegetation[i] === 'forest' || m.river[i],
          ).length,
        },
      ];
    })
    .sort((a, b) => b.score - a.score);
  assert(ports.length, 'No matching coast on this seed');
  const { h, bay, spots } = ports[0];
  settler.hex = h;
  assert(foundCity(g, settler.id).ok);
  const city = g.cities.find(c => c.hex === h);
  g.turn = late ? 281 : 86;
  g.guide = { off: true, seen: [] };
  me.gold = 620;
  me.techs = TECH_LIST.filter(t =>
    late ? !t.project : t.era === 1 || (t.era === 2 && !t.gate),
  ).map(t => t.id);
  assert.equal(ageOf(me.techs), late ? 5 : 2);
  me.researching = null;
  me.researchGoal = null;
  Object.assign(city, {
    tier: late ? 'metropolis' : 'city',
    pop: late ? 18500 : 9200,
    food: 120,
    stockpile: { wood: 64, stone: 48, hides: 23, iron: 32 },
  });
  const ring = neighbors(m, h).filter(i => land(i) && free(i));
  const slots = types => types.map(type => ({ type, built: true, paid: true, progress: 0 }));
  const centre = g.districts.find(d => d.hex === h);
  centre.slots = slots([
    'shipyard',
    'houses',
    'houses',
    'shrine',
    'town-hall',
    'workshop',
    'houses',
    'houses',
    'school',
    'market',
    'walls',
    'monument',
    ...(late ? ['railway-station'] : []),
  ]);
  const plots = [
    ['Agora', 'bank', 'guild-hall', 'mint'],
    ['Acropolis', 'temple', 'amphitheatre', 'shrine'],
    ['Lyceum', 'school', 'university', 'library'],
    ['Ironworks', 'factory', 'foundry', 'power-plant'],
    ['Royal Society', 'laboratory', 'observatory', 'university'],
  ];
  for (const [i, [name, a, b, c]] of plots.slice(0, late ? 5 : 3).entries()) {
    const hex = ring[i];
    m.vegetation[hex] = 'none';
    g.districts.push({
      hex,
      name,
      cityId: city.id,
      id: g.nextId++,
      slots: slots(['houses', a, 'houses', 'houses', b, c, 'houses', a, 'houses']),
    });
    g.roads[hex] = late ? 2 : 1;
  }
  g.wonders = [
    { id: late ? 'crystal-palace' : 'great-pyramid', cityId: city.id, civId: 0, turn: g.turn - 10 },
  ];
  const base = g.formations.find(f => f.civId === 0 && f.kind === 'army');
  g.formations = g.formations.filter(f => f.civId !== 0);
  function unit(name, hex, loadout, naval = false) {
    const design = { name, loadout, naval, id: g.nextId++ };
    me.designs.push(design);
    const cohorts = Array.from({ length: naval ? 1 : 5 }, () => ({
      id: g.nextId++,
      strength: 100,
      xp: 0,
      designId: design.id,
      loadout: { ...loadout },
    }));
    g.formations.push({
      ...base,
      id: g.nextId++,
      name,
      hex,
      kind: naval ? 'fleet' : 'army',
      cohorts,
      moves: 2,
    });
  }
  const pick = () => spots.sort((a, b) => distance(m, b, bay) - distance(m, a, bay)).shift();
  const infantry = pick();
  unit('City Guard', infantry, {
    ...DEFAULT_LOADOUT,
    helmet: 'bronze-helmet',
    weapon: late ? 'rifle' : 'spear',
    shield: late ? 'no-shield' : 'bronze-shield',
    armour: late ? 'cuirass' : 'bronze-scale',
  });
  unit('Archers', spots[Math.floor(spots.length / 2)], { ...DEFAULT_LOADOUT, weapon: 'bow' });
  unit('Horse Guard', spots.at(-1), { ...DEFAULT_LOADOUT, weapon: 'bronze-sword', mount: 'horse' });
  unit(
    'Sea Guard',
    bay,
    {
      ...DEFAULT_SHIP,
      armour: late ? 'galleon' : 'galley-hull',
      mount: late ? 'full-rig' : 'square-sail',
      weapon: late ? 'broadside' : 'deck-archers',
    },
    true,
  );
  updateExplored(g, 0);
  for (const i of within(m, h, 6)) me.explored[i] = 1;
  return city;
}

const [out, url = 'http://localhost:4173/', reference] = process.argv.slice(2);
assert(out, 'Pass an output directory, optionally a preview URL and reference directory');
if (process.env.PLAY) assert(['industrial', 'classical'].includes(process.env.PLAY));
await mkdir(out, { recursive: true });
if (reference)
  assert.notEqual(
    await realpath(out),
    await realpath(reference),
    'Choose a separate output directory to preserve the reference',
  );
const browser = await chromium.launch({
  headless: !process.env.PLAY,
  executablePath: process.env.CHROMIUM || undefined,
});
const errors = [];
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  p.on('pageerror', e => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.setDefaultTimeout(12000);
  const shot = async name => {
    await p.mouse.move(0, 0);
    await p.waitForTimeout(400);
    assert.equal(await p.locator('vite-error-overlay').count(), 0, 'Vite overlay in ' + name);
    await p.evaluate(() => document.fonts.ready.then(() => true));
    const image = await p.screenshot({ path: out + '/' + name + '.png', animations: 'disabled' });
    console.log(name);
    if (reference) {
      const old = await readFile(reference + '/' + name + '.png');
      const changed = await p.evaluate(
        async images => {
          const data = await Promise.all(
            images.map(async src => {
              const img = new Image();
              img.src = 'data:image/png;base64,' + src;
              await img.decode();
              const ctx = new OffscreenCanvas(360, 225).getContext('2d');
              ctx.drawImage(img, 0, 0, 360, 225);
              return ctx.getImageData(0, 0, 360, 225).data;
            }),
          );
          let count = 0;
          for (let i = 0; i < data[0].length; i += 4)
            if ([0, 1, 2].some(j => Math.abs(data[0][i + j] - data[1][i + j]) > 35)) count++;
          return count / (360 * 225);
        },
        [old, image].map(x => x.toString('base64')),
      );
      if (changed > 0.035) errors.push(name + ' changed ' + (changed * 100).toFixed(2) + '%');
    }
  };
  await p.goto(url);
  await shot('menu');
  await p.click('button:has-text("New game")');
  await p.click('text=Pangaea');
  await p.fill('input[type=number]', '3');
  await p.click('button:has-text("Begin")');
  await p.waitForFunction(() => window.__hu && window.__map);
  assert(await p.evaluate(() => !!window.__map.renderer), '3D renderer required');
  const initial = await p.evaluate(() => window.__hu.game);
  await shot('ancient');
  for (const late of [false, true]) {
    const game = structuredClone(initial);
    const city = populate(game, late);
    console.log('city', city.hex);
    await p.evaluate(
      ({ game, hex }) => {
        const hu = window.__hu;
        Object.assign(hu.game, game);
        window.__map.cam.zoom = 91;
        hu.select(game.formations.find(f => f.civId === 0).id);
        hu.focus(hex);
        hu.bump();
      },
      { game, hex: city.hex },
    );
    await p.waitForFunction(() => window.__map.cam.zoom === 91);
    await p.waitForTimeout(800);
    await shot(late ? 'industrial' : 'classical');
    if (process.env.PLAY === (late ? 'industrial' : 'classical')) {
      console.log('Play this scenario until the browser window closes.');
      await new Promise(resolve => browser.once('disconnected', resolve));
      process.exit(0);
    }
    if (late) break;
    await p.evaluate(cityId => {
      const h = window.__hu,
        g = h.game;
      g.events.push({ id: g.nextId++, civId: 0, cityId, eventId: 'harvest', turn: g.turn });
      h.bump();
    }, city.id);
    await p.waitForSelector('.modal.event');
    await shot('event');
    await p.click('.modal.event button:has-text("Fill the granaries")');
    await p.evaluate(() => window.__hu.news(['Research complete: Archery. Bows for the army.']));
    await p.waitForSelector('.turn-summary');
    await shot('discovery');
    await p.click('.turn-summary .x');
    await p.locator('.toasts .toast').first().waitFor({ state: 'hidden' });
  }
  for (const [hub, tab] of [
    ['Nation', 'Faith'],
    ['Nation', 'Dynasties'],
    ['Nation', 'Chronicle'],
    ['Cities', 'Wonders'],
    ['Diplomacy', 'Rankings'],
  ]) {
    await p.click('.rail-btn[aria-label="' + hub + '"]');
    await p.click('.hub-tabs button:has-text("' + tab + '")');
    await shot(tab.toLowerCase());
    await p.keyboard.press('Escape');
  }
  await p
    .locator('button[title^="Victory:"]')
    .first()
    .evaluate(el => el.click());
  await p.waitForSelector('.modal');
  await shot('victory');
  // Additional interaction probes are outside the fixed plate set. Older builds
  // can still produce the reference sequence without the new controls.
  await p.keyboard.press('Escape');
  const layer = p.locator('.minimap-bar button[title^="Cycle terrain"]');
  if (await layer.count()) {
    for (const mode of ['Realms', 'Routes', 'Terrain']) {
      await layer.click();
      await p.waitForSelector('.minimap-bar button:has-text("' + mode + '")');
      await p.mouse.move(0, 0);
      await p.screenshot({ path: out + '/chart-' + mode + '.png' });
    }
    await p.evaluate(() =>
      window.__hu.news(['A new age: the Industrial. 12 new techs to research.']),
    );
    await p.waitForSelector('.milestone:has-text("Industrial")');
    await p.screenshot({ path: out + '/age.png' });
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
