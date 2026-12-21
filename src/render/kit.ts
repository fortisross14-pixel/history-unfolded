/**
 * Sculpting helpers for the small figures on the map. A `tube` runs through rings of any size, so
 * a chest, a neck, a leg or a muzzle tapers like the real thing instead of being a box on sticks.
 * Everything stays flat-shaded triangles, so the callers can bake it into one mesh.
 */
import * as THREE from 'three';
import { add, box, cone } from './city3d.ts';

export type Vec = [number, number, number];
/** a ring on the path: x, y, z, half-width across (z), half-height along the bend */
export type Ring = [number, number, number, number, number?];

/** A closed tapered tube through rings, `seg` sides. */
export function tubeGeometry(rings: Ring[], seg = 6): THREE.BufferGeometry {
  const at = rings.map(r => new THREE.Vector3(r[0], r[1], r[2]));
  const run = at[at.length - 1].clone().sub(at[0]).normalize();
  // one reference for the whole path, so the sides never twist
  const ref = Math.abs(run.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
  const loops = rings.map((r, i) => {
    const t = at[Math.min(i + 1, at.length - 1)]
      .clone()
      .sub(at[Math.max(i - 1, 0)])
      .normalize();
    const u = ref.clone().addScaledVector(t, -ref.dot(t)).normalize();
    const v = new THREE.Vector3().crossVectors(t, u);
    return Array.from({ length: seg }, (_, k) => {
      const a = ((k + 0.5) / seg) * Math.PI * 2;
      return at[i]
        .clone()
        .addScaledVector(u, Math.cos(a) * r[3])
        .addScaledVector(v, Math.sin(a) * (r[4] ?? r[3]));
    });
  });
  const out: number[] = [];
  const tri = (...p: THREE.Vector3[]) => p.forEach(q => out.push(q.x, q.y, q.z));
  for (let i = 1; i < loops.length; i++)
    for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg;
      tri(loops[i - 1][k], loops[i - 1][n], loops[i][k]);
      tri(loops[i][k], loops[i - 1][n], loops[i][n]);
    }
  const last = loops[loops.length - 1];
  for (let k = 1; k < seg - 1; k++) {
    tri(loops[0][0], loops[0][k + 1], loops[0][k]);
    tri(last[0], last[k], last[k + 1]);
  }
  return soup(out);
}

/** Unindexed triangles to a geometry the map's bake step accepts. */
export function soup(points: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}

export const tube = (g: THREE.Object3D, c: string, rings: Ring[], seg = 6) =>
  add(g, tubeGeometry(rings, seg), c);

/** A straight rod between two points: spears, arrows, spars. */
export const rod = (g: THREE.Object3D, c: string, a: Vec, b: Vec, r = 0.005, r2 = r, seg = 4) =>
  tube(g, c, [[...a, r] as Ring, [...b, r2] as Ring], seg);

/** A sail filled by the wind: bulges toward +x, hangs from y0 to y0 + h, `w` across z. */
export function sailGeometry(w: number, h: number, belly: number, taper = 1) {
  const out: number[] = [];
  const at = (i: number, j: number): Vec => {
    const u = i / 4 - 0.5,
      v = j / 3;
    return [
      belly * Math.cos(u * Math.PI) * Math.sin(Math.PI * (0.18 + v * 0.72)),
      v * h,
      u * w * (1 - (1 - taper) * v),
    ];
  };
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++)
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [0, 1],
        [1, 0],
        [1, 1],
      ])
        out.push(...at(i + a, j + b));
  return soup(out);
}

// ---------------------------------------------------------------- animals

interface Beast {
  coat: string;
  /** legs and muzzle when they differ from the coat */
  points?: string;
  /** body length, girth (half-height) and leg height */
  len: number;
  girth: number;
  leg: number;
  /** half-width of the legs at the top */
  limb: number;
  /** neck: how far forward and up the head is carried, and its thickness */
  neck: [number, number, number];
  /** head: length, thickness, how far it droops */
  head: [number, number, number];
  ears?: 'up' | 'side' | 'flap' | 'round';
  tail?: 'horse' | 'bushy' | 'thin';
  mane?: string;
  horns?: 'ox' | 'antlers' | 'tusks';
  trunk?: boolean;
  fleece?: string;
  hump?: number;
}

/** Sizes in map units before the troop scale; a horse stands about 0.2 at the ears' foot. */
export const BEASTS: Record<string, Beast> = {
  horse: {
    coat: '#94602f',
    points: '#4c3421',
    len: 0.2,
    girth: 0.04,
    leg: 0.09,
    limb: 0.016,
    neck: [0.05, 0.075, 0.025],
    head: [0.07, 0.019, 0.032],
    ears: 'up',
    tail: 'horse',
    mane: '#33241a',
  },
  cattle: {
    coat: '#8a5a38',
    points: '#efe2cc',
    len: 0.19,
    girth: 0.047,
    leg: 0.058,
    limb: 0.014,
    neck: [0.04, 0.018, 0.03],
    head: [0.055, 0.022, 0.018],
    ears: 'side',
    horns: 'ox',
    tail: 'thin',
  },
  pig: {
    coat: '#e2a197',
    points: '#c9867d',
    len: 0.15,
    girth: 0.042,
    leg: 0.032,
    limb: 0.012,
    neck: [0.022, 0.0, 0.032],
    head: [0.045, 0.022, 0.012],
    ears: 'flap',
    tail: 'thin',
  },
  sheep: {
    coat: '#3f3833',
    len: 0.12,
    girth: 0.03,
    leg: 0.045,
    limb: 0.009,
    neck: [0.025, 0.02, 0.018],
    head: [0.035, 0.015, 0.012],
    ears: 'side',
    fleece: '#f3eee2',
  },
  deer: {
    coat: '#b0763f',
    points: '#7a512f',
    len: 0.15,
    girth: 0.03,
    leg: 0.085,
    limb: 0.01,
    neck: [0.03, 0.06, 0.015],
    head: [0.045, 0.014, 0.012],
    ears: 'side',
    horns: 'antlers',
    tail: 'thin',
  },
  elephant: {
    coat: '#9c9791',
    len: 0.21,
    girth: 0.072,
    leg: 0.075,
    limb: 0.024,
    neck: [0.03, 0.02, 0.05],
    head: [0.035, 0.045, 0.02],
    ears: 'flap',
    trunk: true,
    horns: 'tusks',
    tail: 'thin',
  },
  fox: {
    coat: '#cd6c2f',
    points: '#4a3024',
    len: 0.13,
    girth: 0.024,
    leg: 0.042,
    limb: 0.008,
    neck: [0.02, 0.022, 0.018],
    head: [0.045, 0.015, 0.01],
    ears: 'up',
    tail: 'bushy',
  },
  wolves: {
    coat: '#8f8c87',
    points: '#5f5b57',
    len: 0.18,
    girth: 0.036,
    leg: 0.075,
    limb: 0.013,
    neck: [0.032, 0.03, 0.028],
    head: [0.07, 0.022, 0.018],
    ears: 'up',
    tail: 'bushy',
  },
  bears: {
    coat: '#6b4529',
    points: '#46301f',
    len: 0.22,
    girth: 0.07,
    leg: 0.06,
    limb: 0.026,
    neck: [0.035, 0.0, 0.048],
    head: [0.07, 0.034, 0.02],
    ears: 'round',
    hump: 0.028,
  },
  boars: {
    coat: '#5b4131',
    points: '#8a6b58',
    len: 0.18,
    girth: 0.052,
    leg: 0.044,
    limb: 0.014,
    neck: [0.03, -0.012, 0.042],
    head: [0.075, 0.03, 0.022],
    ears: 'up',
    horns: 'tusks',
    mane: '#2e231c',
    tail: 'thin',
    hump: 0.016,
  },
};

/**
 * A four-legged animal facing +x: a chest and rump with a drawn-in belly, legs with knees caught
 * mid-step, a neck that carries the head. Returns the height of its back, for a rider or a load.
 */
export function quadruped(
  parent: THREE.Object3D,
  kind: string,
  x = 0,
  z = 0,
  turn = 0,
  scale = 1,
  coat?: string,
): { group: THREE.Group; back: number } {
  const b = BEASTS[kind] ?? BEASTS.cattle;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = turn;
  g.scale.setScalar(scale);
  parent.add(g);
  const main = coat ?? b.coat,
    ends = b.points ?? main;
  const L = b.len / 2,
    G = b.girth,
    y = b.leg + G * 0.85,
    hump = b.hump ?? 0;
  tube(g, b.fleece ?? main, [
    [-L, y + G * 0.1, 0, G * 0.45, G * 0.5],
    [-L * 0.72, y, 0, G * 0.86, G],
    [0, y + G * 0.02, 0, G * 0.8, G * 0.86],
    [L * 0.6, y + hump * 0.5, 0, G * 0.86, G * 1.04 + hump * 0.5],
    [L, y + G * 0.12, 0, G * 0.5, G * 0.62],
  ]);
  const w = G * 0.52;
  // mid-step: opposite legs forward
  for (const [lx, lz, step] of [
    [L * 0.66, w, 0.3],
    [L * 0.66, -w, -0.28],
    [-L * 0.7, w, -0.3],
    [-L * 0.7, -w, 0.28],
  ]) {
    const s = step * b.leg;
    tube(
      g,
      main,
      [
        [lx, y - G * 0.2, lz, b.limb * 1.25, b.limb * 1.5],
        [lx + s * 0.75, b.leg * 0.5, lz, b.limb * 0.72],
        [lx + s * 0.55, b.leg * 0.16, lz, b.limb * 0.6],
      ],
      4,
    );
    tube(
      g,
      ends,
      [
        [lx + s * 0.55, b.leg * 0.2, lz, b.limb * 0.66],
        [lx + s * 0.6, 0, lz, b.limb * 0.95],
      ],
      4,
    );
  }
  const [nx, ny, nr] = b.neck,
    [hl, hr, droop] = b.head;
  const hx = L * 0.86 + nx,
    hy = y + G * 0.42 + ny;
  tube(
    g,
    main,
    [
      [L * 0.55, y + G * 0.18, 0, nr * 1.15, nr * 1.5],
      [L * 0.86 + nx * 0.45, y + G * 0.4 + ny * 0.55, 0, nr * 0.85, nr * 1.05],
      [hx, hy, 0, hr * 0.95, hr * 1.05],
    ],
    6,
  );
  tube(
    g,
    main,
    [
      [hx - hr * 0.6, hy + hr * 0.25, 0, hr * 0.8, hr * 0.85],
      [hx + hl * 0.3, hy, 0, hr, hr * 1.05],
      [hx + hl * 0.72, hy - droop * 0.7, 0, hr * 0.66, hr * 0.7],
    ],
    6,
  );
  tube(
    g,
    ends,
    [
      [hx + hl * 0.68, hy - droop * 0.65, 0, hr * 0.68, hr * 0.72],
      [hx + hl, hy - droop, 0, hr * 0.5, hr * 0.5],
    ],
    5,
  );
  for (const s of [-1, 1]) {
    if (b.ears === 'up') cone(g, hr * 0.42, hr * 1.5, main, hx, hy + hr * 0.8, s * hr * 0.55, 4);
    else if (b.ears === 'side')
      rod(
        g,
        main,
        [hx, hy + hr * 0.5, s * hr * 0.7],
        [hx - hr * 0.4, hy + hr * 0.8, s * hr * 2.1],
        hr * 0.4,
        hr * 0.12,
      );
    else if (b.ears === 'round')
      box(g, hr * 0.4, hr * 0.7, hr * 0.6, main, hx, hy + hr * 0.7, s * hr * 0.75);
    else if (b.ears === 'flap') {
      const e = box(
        g,
        hr * 0.9,
        hr * 1.5,
        hr * 0.18,
        ends,
        hx - hr * 0.1,
        hy - hr * 0.8,
        s * hr * 1.12,
      );
      e.rotation.x = s * -0.35;
    }
    if (b.horns === 'ox') {
      rod(
        g,
        '#eadfc6',
        [hx, hy + hr * 0.7, s * hr * 0.5],
        [hx, hy + hr * 0.9, s * hr * 1.7],
        hr * 0.3,
        hr * 0.25,
      );
      rod(
        g,
        '#eadfc6',
        [hx, hy + hr * 0.9, s * hr * 1.7],
        [hx + hr * 0.7, hy + hr * 2, s * hr * 1.8],
        hr * 0.25,
        0.001,
      );
    } else if (b.horns === 'antlers') {
      const base: Vec = [hx, hy + hr * 0.8, s * hr * 0.5],
        mid: Vec = [hx - hr * 0.6, hy + hr * 3, s * hr * 2.2];
      rod(g, '#eadfc6', base, mid, 0.0045, 0.004);
      rod(g, '#eadfc6', mid, [hx + hr * 0.6, hy + hr * 5, s * hr * 2.4], 0.004, 0.001);
      rod(g, '#eadfc6', mid, [hx + hr * 1.6, hy + hr * 3.4, s * hr * 2.4], 0.004, 0.001);
    } else if (b.horns === 'tusks') {
      const f = b.trunk ? 1 : 0.42;
      rod(
        g,
        '#f6f0e0',
        [hx + hl * 0.8, hy - droop - hr * 0.3, s * hr * 0.55],
        [hx + hl * 0.8 + 0.055 * f, hy - droop - hr * 0.3 + 0.012 / f, s * hr * 0.8],
        0.0085 * (b.trunk ? 1 : 0.8),
        0.002,
      );
    }
  }
  if (b.trunk)
    tube(
      g,
      main,
      [
        [hx + hl * 0.7, hy - droop * 0.6, 0, hr * 0.5],
        [hx + hl * 1.5, hy - 0.06, 0, hr * 0.34],
        [hx + hl * 1.4, hy - 0.115, 0, hr * 0.24],
        [hx + hl * 2, hy - 0.13, 0, hr * 0.2],
      ],
      5,
    );
  if (b.mane) {
    if (b.tail === 'horse')
      tube(
        g,
        b.mane,
        [
          [L * 0.5, y + G * 1.05, 0, 0.006, 0.012],
          [L * 0.72 + nx * 0.2, y + G * 0.95 + ny * 0.7, 0, 0.008, 0.02],
          [hx + hr * 0.4, hy + hr * 1.35, 0, 0.007, 0.008],
        ],
        4,
      );
    else box(g, b.len * 0.75, G * 0.3, G * 0.24, b.mane, L * 0.15, y + G * 0.86 + hump * 0.5, 0);
  }
  if (b.tail === 'horse')
    tube(
      g,
      b.mane ?? ends,
      [
        [-L * 0.95, y + G * 0.5, 0, 0.008],
        [-L - 0.022, y + G * 0.1, 0, 0.015],
        [-L - 0.03, y - G * 1.2, 0, 0.004],
      ],
      4,
    );
  else if (b.tail === 'bushy')
    tube(
      g,
      main,
      [
        [-L * 0.95, y + G * 0.3, 0, G * 0.25],
        [-L - b.len * 0.22, y, 0, G * 0.48],
        [-L - b.len * 0.42, y - G * 0.35, 0, G * 0.1],
      ],
      5,
    );
  else if (b.tail === 'thin')
    rod(g, ends, [-L * 0.97, y + G * 0.4, 0], [-L - G * 0.45, y - G * 0.7, 0], 0.0045, 0.006);
  return { group: g, back: y + G * 0.92 };
}

/** A people's colour as cloth in daylight: near-black and near-white flags still show folds. */
export function cloth(colour: string): string {
  const c = new THREE.Color(colour);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl, THREE.SRGBColorSpace);
  return c
    .setHSL(hsl.h, hsl.s, Math.min(0.84, Math.max(0.38, hsl.l)), THREE.SRGBColorSpace)
    .getStyle();
}
