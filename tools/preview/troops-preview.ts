/** Dev only: every troop look in a row, to judge the figures. Open /tools/preview/troops.html. */
import * as THREE from 'three';
import { buildBeasts, buildTroops } from '../../src/render/troops.ts';
import { fleetModel } from '../../src/render/city3d.ts';
import { BEASTS, quadruped } from '../../src/render/kit.ts';
import { DEFAULT_SHIP } from '../../src/data/items.ts';
import type { Formation } from '../../src/engine/types.ts';

const L = (o: Record<string, string>) => ({
  weapon: 'improvised',
  shield: 'no-shield',
  helmet: 'no-helmet',
  armour: 'no-armour',
  boots: 'barefoot',
  mount: 'foot',
  kit: 'no-kit',
  ...o,
});
const looks: [string, Record<string, string>][] = [
  ['army', L({})],
  [
    'army',
    L({
      weapon: 'spear',
      shield: 'bronze-shield',
      helmet: 'bronze-helmet',
      armour: 'bronze-scale',
      boots: 'sandals',
    }),
  ],
  ['army', L({ weapon: 'pike', helmet: 'iron-helmet', armour: 'padded', boots: 'marching-boots' })],
  [
    'army',
    L({
      weapon: 'iron-sword',
      shield: 'kite-shield',
      helmet: 'iron-helmet',
      armour: 'chain-mail',
      boots: 'marching-boots',
    }),
  ],
  [
    'army',
    L({
      weapon: 'axe',
      helmet: 'leather-cap',
      armour: 'leather',
      boots: 'sandals',
      kit: 'war-banner',
    }),
  ],
  [
    'army',
    L({ weapon: 'longbow', helmet: 'leather-cap', armour: 'leather', boots: 'marching-boots' }),
  ],
  [
    'army',
    L({
      weapon: 'crossbow',
      shield: 'pavise',
      helmet: 'iron-helmet',
      armour: 'padded',
      boots: 'marching-boots',
    }),
  ],
  ['army', L({ weapon: 'musket', boots: 'hobnailed-boots', kit: 'bayonet' })],
  [
    'army',
    L({
      weapon: 'lance',
      shield: 'kite-shield',
      helmet: 'great-helm',
      armour: 'plate-armour',
      mount: 'barded-horse',
      boots: 'marching-boots',
    }),
  ],
  [
    'army',
    L({ weapon: 'composite-bow', armour: 'leather', mount: 'horse', helmet: 'leather-cap' }),
  ],
  ['army', L({ weapon: 'field-gun', boots: 'marching-boots' })],
  ['settlers', L({})],
  ['workers', L({})],
];
const params = new URLSearchParams(location.search);
const n = Number(params.get('n') ?? 12);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe6cf');
const cols = 5;
const set = params.get('set') ?? 'troops';
const place = (g: THREE.Group, i: number) => {
  g.position.set((i % 5) * 0.7, 0, Math.floor(i / 5) * 0.7);
  scene.add(g);
};
if (set === 'beasts') {
  Object.keys(BEASTS).forEach((k, i) => {
    const g = new THREE.Group();
    quadruped(g, k, 0, 0, -0.3, 1.8);
    place(g, i);
  });
  ['wolves', 'bears', 'boars'].forEach((k, i) => {
    const g = new THREE.Group();
    buildBeasts(g, k, 6);
    place(g, 10 + i);
  });
}
if (set === 'ships')
  (
    [
      ['dugout', 'oars', 'deck-archers'],
      ['galley-hull', 'square-sail', 'ram'],
      ['longship', 'square-sail', 'deck-archers'],
      ['cog', 'square-sail', 'deck-archers'],
      ['galley-hull', 'lateen-sail', 'deck-guns'],
      ['carrack', 'lateen-sail', 'deck-guns'],
      ['galleon', 'full-rig', 'broadside'],
    ] as const
  ).forEach(([armour, mount, weapon], i) => {
    const g = new THREE.Group();
    fleetModel(g, { ...DEFAULT_SHIP, armour, mount, weapon }, params.get('c') ?? '#2a5fb0');
    place(g, i);
  });
let tris = 0;
(set === 'troops' ? looks : []).forEach(([kind, lo], i) => {
  const g = new THREE.Group();
  const f = {
    id: i,
    kind,
    cohorts: Array.from({ length: n }, () => ({ loadout: lo, people: 100 })),
  } as unknown as Formation;
  buildTroops(g, f, params.get('c') ?? '#2a5fb0');
  g.position.set((i % cols) * 0.7, 0, Math.floor(i / cols) * 0.7);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.02, 6),
    new THREE.MeshStandardMaterial({ color: '#a7b86f', flatShading: true }),
  );
  base.position.set(g.position.x, -0.01, g.position.z);
  scene.add(base, g);
});
scene.add(new THREE.HemisphereLight('#fff8ea', '#8a7a5a', 1.2));
const sun = new THREE.DirectionalLight('#fff3dc', 1.6);
sun.position.set(-3, 6, 4);
scene.add(sun);
const Z = Number(params.get('z') ?? 260);
const w = innerWidth,
  h = innerHeight;
const cam = new THREE.OrthographicCamera(-w / 2 / Z, w / 2 / Z, h / 2 / Z, -h / 2 / Z, -50, 50);
// as the map camera: from the south and above
const cx = Number(params.get('x') ?? 1.4),
  cz = Number(params.get('y') ?? 0.7);
cam.position.set(cx, 5, cz + 3.5);
cam.lookAt(cx, 0.1, cz);
const r = new THREE.WebGLRenderer({ antialias: true });
r.setPixelRatio(2);
r.setSize(w, h);
document.body.appendChild(r.domElement);
r.render(scene, cam);
tris = r.info.render.triangles;
(window as unknown as { tris: number }).tris = tris;
(window as unknown as { done: boolean }).done = true;
