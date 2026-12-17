// Build a local, self-contained review file. No server or external assets.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const [before, after, target] = process.argv.slice(2);
assert(
  before && after && target?.endsWith('.html'),
  'Give baseline directory, candidate directory and new .html path',
);
const names = [
  'Menu',
  'Ancient',
  'Classical',
  'Industrial',
  'Event',
  'Discovery',
  'Chronicle',
  'Dynasties',
  'Faith',
  'Wonders',
  'Rankings',
  'Victory',
];
const plates = [];
for (const name of names) {
  const images = [];
  for (const dir of [before, after]) {
    const bytes = await readFile(join(dir, name.toLowerCase() + '.png'));
    assert.equal(bytes.readUInt32BE(0), 0x89504e47);
    images.push('data:image/png;base64,' + bytes.toString('base64'));
  }
  plates.push({ name, images });
}
await writeFile(
  target,
  `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>History Unfolded · Art review</title>
<style>
body{background:#102f36;color:#fff2db;font:1rem Georgia,serif;max-width:1440px;margin:0 auto;padding:2vw}
header,footer,nav{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;justify-content:space-between}
h1{font:normal clamp(20px,3vw,36px) Georgia,serif;letter-spacing:.05em;margin:.6em 0}
nav{justify-content:flex-start;margin-bottom:1em}
button{color:inherit;background:none;border:1px solid #bd9d62;padding:.55em .8em;font:inherit;cursor:pointer}
button[aria-pressed=true]{color:#192e32;background:#efcf90}
figure{margin:0;position:relative;aspect-ratio:8/5;outline:1px solid #e7c17b}
img{width:100%;display:block}#old{position:absolute;inset:0;clip-path:inset(0 50% 0 0)}
i{height:100%;position:absolute;top:0;left:50%;width:2px;background:#fff3c8;box-shadow:0 0 5px #000}
footer{padding:1em 0}input{flex:1;accent-color:#efd399;min-width:60px}
</style>
<header><h1>History Unfolded</h1><span>Coastal capital · Pangaea · Seed 3</span></header>
<nav aria-label="Scenes"></nav>
<figure><img id="current" alt="Updated"><img id="old" alt="Original"><i></i></figure>
<footer><button id="allOld">Original</button><input type="range" aria-label="Width of original image" value="50"><button id="allNew">Updated</button></footer>
<script>
const plates=${JSON.stringify(plates)},range=document.querySelector('input'),nav=document.querySelector('nav');
function split(n){range.value=n;document.querySelector('i').style.left=n+'%';document.querySelector('#old').style.clipPath='inset(0 '+(100-n)+'% 0 0)'}
range.oninput=()=>split(range.value);
document.querySelector('#allOld').onclick=()=>split(100);
document.querySelector('#allNew').onclick=()=>split(0);
for(const {name,images} of plates){
 const b=document.createElement('button'); b.textContent=name;nav.append(b);
 b.onclick=()=>{
 for(const child of nav.children)child.setAttribute('aria-pressed',String(child===b));
 document.querySelector('#old').src=images[0];document.querySelector('#current').src=images[1];
 };
}
nav.children[2].click();
</script></html>`,
  { flag: 'wx' },
);
