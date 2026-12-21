// Exercise the flat atlas on a narrow screen independently of GPU availability.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const [out, url = 'http://localhost:4173/'] = process.argv.slice(2);
assert(out, 'Pass an output directory');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => errors.push(request.url()));
  await page.addInitScript(() => {
    localStorage.setItem('hu-map-mode', '2d');
    localStorage.setItem(
      'hu-settings',
      JSON.stringify({ textScale: 1.2, effects: 0, reducedMotion: true }),
    );
  });
  await page.goto(url);
  await page.tap('button:has-text("New game")');
  await page.tap('text=Pangaea');
  await page.fill('input[type=number]', '3');
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.screenshot({ path: out + '/menu.png' });
  await page.tap('button:has-text("Begin")');
  await page.waitForFunction(() => window.__hu && window.__map && !window.__map.renderer);
  await page.waitForSelector('.topbar');
  await page.screenshot({ path: out + '/map.png' });
  await page.evaluate(() => {
    const { game, bump } = window.__hu;
    game.events.push({ id: game.nextId++, civId: 0, eventId: 'comet', turn: game.turn });
    bump();
  });
  const dialog = page.locator('.modal.event');
  await dialog.waitFor();
  const box = await dialog.boundingBox();
  assert(
    box.x >= 0 && box.x + box.width <= 391 && box.y >= 0 && box.y + box.height <= 845,
    'Dialog extends beyond phone',
  );
  await page.screenshot({ path: out + '/decision.png' });
  await dialog.locator('button.primary').first().tap();
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  console.log('Touch, flat atlas, enlarged text and event decision passed');
} finally {
  await browser.close();
}
