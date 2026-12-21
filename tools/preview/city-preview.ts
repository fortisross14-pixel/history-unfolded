/** Dev only: homes in every local tradition, then the trades with models of their own. */
import * as THREE from 'three';
import { add, builderFor, rng, street, yard, type Builder } from '../../src/render/city3d.ts';

const families = ['portico', 'spire', 'pavilion', 'court', 'cupola', 'earth', 'terrace'];
const trades = [
  'smithy',
  'tannery',
  'weaver',
  'sawmill',
  'mint',
  'laboratory',
  'power-plant',
  'paper-mill',
  'cannery',
  'pumping-station',
  'war-college',
  'counting-house',
];
const style = (family: string, age: number) =>
  ({ family, age, accent: 'garden', tier: 'city' }) as Parameters<typeof yard>[0];
const all: Builder[] = [
  ...families.map(f => street(style(f, 1))),
  ...families.map(f => street(style(f, 3))),
  ...families.map(f => yard(style(f, 5))),
  ...trades.map(t => builderFor(t)!),
];
const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe6cf');
all.forEach((make, i) => {
  const g = new THREE.Group();
  g.position.set((i % 7) * 1.12, 0, Math.floor(i / 7) * 1.25);
  const ground = make(g, rng(i * 97 + 3)) || '#a7b86f';
  add(g, new THREE.BoxGeometry(1, 0.05, 1), ground, 0, -0.026, 0);
  scene.add(g);
});
scene.add(new THREE.HemisphereLight('#fff8ea', '#8a7a5a', 1.2));
const sun = new THREE.DirectionalLight('#fff3dc', 1.6);
sun.position.set(-3, 6, 4);
scene.add(sun);
const w = innerWidth,
  h = innerHeight,
  Z = 120;
const cam = new THREE.OrthographicCamera(-w / 2 / Z, w / 2 / Z, h / 2 / Z, -h / 2 / Z, -50, 50);
cam.position.set(3.4, 5, 2.4 + 4);
cam.lookAt(3.4, 0, 2.4);
const r = new THREE.WebGLRenderer({ antialias: true });
r.setPixelRatio(2);
r.setSize(w, h);
document.body.appendChild(r.domElement);
r.render(scene, cam);
Object.assign(window, { done: true, tris: r.info.render.triangles });
