// Downsample the reviewed plates with the same canvas filter as scenes.mjs.
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const [source, destination] = process.argv.slice(2);
assert(source && destination, 'Specify a reviewed capture directory and a NEW output directory');
await mkdir(destination);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage();
  for (const name of 'menu ancient classical event discovery industrial faith dynasties chronicle wonders rankings victory'.split(
    ' ',
  )) {
    const file = name + '.png';
    const input = await readFile(source + '/' + file);
    const png = await page.evaluate(async data => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + data;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 225;
      canvas.getContext('2d').drawImage(img, 0, 0, 360, 225);
      return canvas.toDataURL().split(',')[1];
    }, input.toString('base64'));
    await writeFile(destination + '/' + file, Buffer.from(png, 'base64'));
  }
} finally {
  await browser.close();
}
