/**
 * Troops on the map: small low-poly figures put together from the formation's main design, so a
 * levy with a club, a bronze-shielded spearman, a knight on a barded horse and a musketeer each
 * look like themselves. Tunics (and a horse's barding) carry the people's colour; armour, helmet,
 * shield and weapon follow the design's gear. Built from the same few shapes as the rest of the
 * map and baked into one mesh per formation by the caller.
 *
 * A figure stands about 0.27 tall at the origin, facing +x (right on the map).
 */
import * as THREE from 'three';
import type { Loadout } from '../data/items.ts';
import { groupCohorts } from '../engine/units.ts';
import type { Formation } from '../engine/types.ts';
import { add, ball, box, C, cone, cyl } from './city3d.ts';
import { cloth, quadruped, rod, soup, tube, type Ring, type Vec } from './kit.ts';

const SKIN = ['#e6c9a8', '#c99a72', '#a77650', '#e9cfb0'];
const ARMOUR: Record<string, string | null> = {
  'no-armour': null,
  padded: '#cdb98f',
  leather: '#8a6440',
  'bronze-scale': '#b08a3e',
  'ivory-lamellar': '#d8cdb0',
  'chain-mail': '#8f9296',
  'plate-armour': '#c5c9ce',
  cuirass: '#aeb3b8',
};
const BRONZE = '#b38a3a',
  IRON = '#8c9196',
  STEEL = '#c3c8cd',
  LEATHER = '#7a5233',
  WOOD = C.timber,
  DARK = '#3a3530';

/** One soldier on foot, or astride a horse. `tunic` is the people's colour. */
function soldier(
  g: THREE.Object3D,
  l: Loadout,
  tunic: string,
  x: number,
  z: number,
  skin: string,
  mounted = false,
) {
  // the map looks down steeply: lean the figure back and turn it three-quarters to the viewer, so
  // the face, shield and weapon show instead of the top of a hat
  const stand = new THREE.Group();
  stand.position.set(x, 0, z);
  stand.rotation.x = mounted ? -0.12 : -0.24;
  g.add(stand);
  const f = new THREE.Group();
  f.rotation.y = mounted ? -0.35 : -0.72;
  stand.add(f);
  const armour = ARMOUR[l.armour] ?? null;
  const heavy = l.armour === 'plate-armour' || l.armour === 'cuirass';
  const boot = l.boots === 'barefoot' ? skin : l.boots === 'sandals' ? '#9a7448' : DARK;
  const hose = heavy && l.armour === 'plate-armour' ? STEEL : '#77654c';
  for (const s of [-1, 1]) {
    const step = mounted ? 0.03 : s * 0.02,
      wide = mounted ? 0.05 : 0.021;
    const foot = mounted ? 0.035 : 0.012;
    tube(
      f,
      hose,
      [
        [0, 0.112, s * 0.02, 0.018],
        [step * 1.2, 0.062, s * wide, 0.0145],
        [step, foot, s * wide, 0.0105],
      ],
      4,
    );
    box(f, 0.04, 0.02, 0.025, boot, step + 0.008, foot - 0.012, s * wide);
  }
  // the skirt of the tunic, a belt, then the chest: broad shoulders over a narrow waist
  if (!mounted)
    tube(f, tunic, [
      [0, 0.075, 0, 0.047, 0.04],
      [0, 0.13, 0, 0.033, 0.027],
    ]);
  tube(f, armour ?? tunic, [
    [0, 0.12, 0, 0.034, 0.028],
    [0, 0.17, 0, 0.045, 0.033],
    [0, 0.203, 0, 0.036, 0.024],
  ]);
  cyl(f, 0.036, 0.037, 0.011, LEATHER, 0, 0.121, 0, 6).scale.x = 0.85;
  if (armour)
    // the people's colour stays on show over the armour
    box(f, 0.064, 0.05, 0.019, tunic, 0.003, 0.142, 0.012).rotation.x = -0.12;
  if (heavy) for (const s of [-1, 1]) ball(f, 0.02, armour!, 0, 0.197, s * 0.045);
  // head
  tube(f, skin, [
    [0.004, 0.2, 0, 0.018],
    [0.007, 0.218, 0, 0.027, 0.028],
    [0.003, 0.246, 0, 0.031, 0.031],
    [0, 0.268, 0, 0.018],
  ]);
  box(f, 0.012, 0.013, 0.009, skin, 0.036, 0.222, 0);
  for (const s of [-1, 1]) box(f, 0.004, 0.006, 0.006, DARK, 0.0325, 0.234, s * 0.012);
  helmet(f, l.helmet, l.weapon, tunic, skin);
  const [main, off] = weapon(f, l);
  const sleeve = armour && l.armour !== 'leather' ? armour : tunic;
  for (const [s, hand] of [
    [-1, main],
    [1, l.shield === 'no-shield' ? off : ([0.026, 0.15, 0.064] as Vec)],
  ] as [number, Vec][]) {
    const from: Vec = [0, 0.19, s * 0.042];
    const elbow: Ring = [
      (from[0] + hand[0]) / 2 - 0.008,
      (from[1] + hand[1]) / 2 - 0.018,
      (from[2] + hand[2]) / 2 + s * 0.014,
      0.0125,
    ];
    tube(f, sleeve, [[...from, 0.0165] as Ring, elbow, [...hand, 0.0095] as Ring], 4);
    box(f, 0.022, 0.022, 0.022, skin, hand[0], hand[1] - 0.011, hand[2]);
  }
  shield(f, l.shield, tunic);
  if (l.kit === 'field-medics' || l.kit === 'scouting-gear') {
    box(f, 0.033, 0.056, 0.061, l.kit === 'field-medics' ? '#eddbbd' : LEATHER, -0.046, 0.128);
    cyl(f, 0.012, 0.012, 0.072, WOOD, -0.046, 0.171, 0, 5).rotation.x = Math.PI / 2;
  }
  if (l.kit === 'war-banner') {
    rod(f, WOOD, [-0.04, 0.05, -0.04], [-0.04, 0.42, -0.04], 0.0045);
    box(f, 0.09, 0.075, 0.004, tunic, 0.007, 0.335, -0.04);
    cone(f, 0.009, 0.03, BRONZE, -0.04, 0.42, -0.04, 4);
  }
}

/** Half a ball sitting on the brow: caps and helmets. */
const dome = (f: THREE.Object3D, r: number, c: string, y: number, tall = 1) => {
  const m = add(
    f,
    new THREE.SphereGeometry(r, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2),
    c,
    -0.001,
    y,
    0,
  );
  m.scale.y = tall;
  m.rotation.z = 0.32; // worn back off the brow
  return m;
};

function helmet(f: THREE.Object3D, h: string, gear: string, plume: string, skin: string) {
  if (h === 'leather-cap') {
    dome(f, 0.034, LEATHER, 0.24);
    cyl(f, 0.036, 0.036, 0.007, '#5d3d26', 0, 0.239, 0, 7).rotation.z = 0.32;
  } else if (h === 'bronze-helmet') {
    dome(f, 0.036, BRONZE, 0.236, 1.1);
    for (const s of [-1, 1]) box(f, 0.022, 0.032, 0.006, BRONZE, 0.016, 0.208, s * 0.029); // cheeks
    box(f, 0.006, 0.026, 0.007, BRONZE, 0.034, 0.216, 0);
    // a horsehair crest, brow to nape
    tube(
      f,
      plume,
      [
        [0.032, 0.268, 0, 0.005, 0.012],
        [0.002, 0.29, 0, 0.007, 0.016],
        [-0.036, 0.262, 0, 0.006, 0.014],
        [-0.046, 0.215, 0, 0.004, 0.006],
      ],
      4,
    );
  } else if (h === 'iron-helmet') {
    tube(f, IRON, [
      [0, 0.24, 0, 0.034],
      [-0.002, 0.262, 0, 0.028],
      [-0.002, 0.298, 0, 0.003],
    ]);
    cyl(f, 0.037, 0.037, 0.008, STEEL, 0, 0.236, 0, 7);
    box(f, 0.007, 0.03, 0.008, STEEL, 0.035, 0.208, 0); // nasal
    tube(
      f,
      IRON,
      [
        [-0.02, 0.236, 0, 0.032, 0.012],
        [-0.024, 0.198, 0, 0.036, 0.014],
      ],
      4,
    ); // mail at the neck
  } else if (h === 'great-helm') {
    cyl(f, 0.034, 0.037, 0.062, STEEL, 0, 0.205, 0, 7);
    cone(f, 0.034, 0.018, STEEL, 0, 0.267, 0, 7);
    box(f, 0.012, 0.007, 0.046, DARK, 0.031, 0.239, 0); // the sight
    box(f, 0.01, 0.044, 0.006, BRONZE, 0.034, 0.208, 0);
    tube(
      f,
      plume,
      [
        [0, 0.28, 0, 0.007],
        [-0.022, 0.318, 0, 0.012],
        [-0.055, 0.296, 0, 0.003],
      ],
      4,
    );
  } else if (['musket', 'arquebus', 'rifle', 'field-gun'].includes(gear)) {
    // a brimmed hat with a cockade for the gun ages
    cyl(f, 0.05, 0.052, 0.007, DARK, -0.004, 0.252, 0, 8).rotation.z = 0.32;
    cyl(f, 0.024, 0.031, 0.034, DARK, -0.009, 0.256, 0, 7).rotation.z = 0.32;
    cyl(f, 0.033, 0.033, 0.009, plume, -0.006, 0.257, 0, 7).rotation.z = 0.32;
  } else {
    // bare-headed: hair, by the same chance as the skin
    const hair = ['#5b3a22', '#2f231d', '#231c19', '#8a5a2c'][Math.max(0, SKIN.indexOf(skin))];
    // a cap of hair clear of the skin all round, its front edge above the brow
    tube(f, hair, [
      [-0.014, 0.236, 0, 0.037, 0.026],
      [-0.006, 0.256, 0, 0.0385, 0.036],
      [-0.006, 0.279, 0, 0.022, 0.022],
    ]);
    box(f, 0.016, 0.036, 0.05, hair, -0.026, 0.206, 0);
  }
}

/** The shield on the arm toward the viewer, its face turned to them, in the people's colour. */
function shield(f: THREE.Object3D, s: string, face: string) {
  if (s === 'no-shield') return;
  const g = new THREE.Group();
  g.position.set(0.026, 0.152, 0.078);
  g.rotation.y = 0.35;
  f.add(g);
  /** a flat-backed plate cut to an outline, a rim behind and the painted face before it */
  const plate = (pts: [number, number][], rim: string) => {
    for (const [k, c, dz] of [
      [1, rim, 0],
      [0.84, face, 0.006],
    ] as const) {
      const out: number[] = [];
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length];
        out.push(0, 0, 0.012 + dz, p[0] * k, p[1] * k, dz, q[0] * k, q[1] * k, dz);
      });
      add(g, soup(out), c);
    }
  };
  if (s === 'kite-shield')
    plate(
      [
        [0, -0.108],
        [0.045, -0.01],
        [0.047, 0.036],
        [0.025, 0.062],
        [-0.025, 0.062],
        [-0.047, 0.036],
        [-0.045, -0.01],
      ],
      STEEL,
    );
  else if (s === 'pavise') {
    g.position.set(0.045, 0.105, 0.085);
    plate(
      [
        [0.056, -0.1],
        [0.056, 0.082],
        [0.03, 0.102],
        [-0.03, 0.102],
        [-0.056, 0.082],
        [-0.056, -0.1],
      ],
      WOOD,
    );
  } else {
    const r = s === 'bronze-shield' ? 0.066 : 0.055;
    const rim = s === 'bronze-shield' ? BRONZE : s === 'wicker-shield' ? '#b89a5c' : LEATHER;
    plate(
      Array.from({ length: 10 }, (_, k) => {
        const a = (k / 10) * Math.PI * 2;
        return [Math.cos(a) * r, Math.sin(a) * r] as [number, number];
      }),
      rim,
    );
    ball(g, 0.013, rim, 0, 0, 0.016); // boss
  }
}

/** Draws the weapon and returns where the two hands hold it (the right, away from the viewer). */
function weapon(f: THREE.Object3D, l: Loadout): [Vec, Vec] {
  const side = -0.062;
  const rest: Vec = [0.022, 0.112, 0.056];
  /** a pole through the hand, with a leaf-shaped head */
  const pole = (foot: Vec, tip: Vec, head: string, r = 0.0055, size = 0.013) => {
    rod(f, WOOD, foot, tip, r);
    const d = new THREE.Vector3(tip[0] - foot[0], tip[1] - foot[1], tip[2] - foot[2]).normalize();
    const p = (k: number): Vec => [tip[0] + d.x * k, tip[1] + d.y * k, tip[2] + d.z * k];
    tube(
      f,
      head,
      [
        [...p(-0.004), r] as Ring,
        [...p(0.016), size, size * 0.45] as Ring,
        [...p(0.052), 0.001] as Ring,
      ],
      4,
    );
  };
  switch (l.weapon) {
    case 'spear':
      pole([0.036, 0.004, side], [0.056, 0.37, side], IRON);
      return [[0.043, 0.15, side], rest];
    case 'lance':
      pole([-0.03, 0.1, side], [0.19, 0.34, side], STEEL, 0.0065);
      cone(f, 0.016, 0.03, STEEL, 0.034, 0.158, side, 6).rotation.z = -0.74;
      return [[0.022, 0.156, side], rest];
    case 'pike':
      pole([-0.05, 0.05, -0.05], [0.16, 0.5, -0.03], STEEL, 0.005);
      return [
        [-0.004, 0.148, -0.046],
        [0.034, 0.23 - 0.03, 0.0],
      ];
    case 'axe': {
      rod(f, WOOD, [0.03, 0.08, side], [0.075, 0.255, side], 0.006);
      const out: number[] = [];
      // a bearded blade, both faces
      for (const s of [-1, 1])
        out.push(
          0,
          0,
          s * 0.004,
          0.045,
          0.026,
          0,
          0.05,
          -0.036,
          0,
          0,
          0,
          s * 0.004,
          0.05,
          -0.036,
          0,
          -0.004,
          -0.02,
          s * 0.004,
        );
      add(f, soup(out), STEEL, 0.074, 0.245, side);
      return [[0.045, 0.142, side], rest];
    }
    case 'bronze-sword':
    case 'iron-sword': {
      const c = l.weapon === 'bronze-sword' ? BRONZE : STEEL;
      tube(
        f,
        c,
        [
          [0.056, 0.166, side, 0.0045, 0.01],
          [0.098, 0.262, side, 0.0035, 0.0095],
          [0.111, 0.292, side, 0.0005, 0.001],
        ],
        4,
      );
      const guard = box(f, 0.042, 0.007, 0.012, DARK, 0.055, 0.16, side);
      guard.rotation.z = -0.4;
      return [[0.048, 0.148, side], rest];
    }
    case 'improvised':
      tube(
        f,
        WOOD,
        [
          [0.03, 0.1, side, 0.007],
          [0.066, 0.2, side, 0.012],
          [0.076, 0.226, side, 0.009],
        ],
        5,
      );
      return [[0.043, 0.135, side], rest];
    case 'sling':
      rod(f, LEATHER, [0.03, 0.245, side], [0.075, 0.325, side], 0.0035);
      ball(f, 0.014, C.stone, 0.078, 0.33, side);
      return [[0.026, 0.235, side], rest];
    case 'javelins':
      pole([-0.09, 0.225, side], [0.12, 0.29, side], IRON, 0.0045, 0.01);
      for (const d of [0, 0.014])
        pole([-0.05 + d, 0.09, 0.03], [-0.075 + d, 0.3, 0.02], IRON, 0.0035, 0.008);
      return [[0.012, 0.258, side], rest];
    case 'bow':
    case 'composite-bow':
    case 'longbow': {
      // drawn: the bow arm out ahead, the string hand at the cheek
      const r = l.weapon === 'longbow' ? 0.125 : 0.092,
        arc = l.weapon === 'longbow' ? 2 : 2.3;
      const cx = 0.095 - r,
        y = 0.196,
        zed = 0.022;
      const c = l.weapon === 'composite-bow' ? '#4c2c1a' : '#9a6a38';
      const n = 5;
      const at = (k: number): Ring => {
        const a = (k / n - 0.5) * arc;
        const curl = l.weapon === 'composite-bow' && (k === 0 || k === n) ? 0.02 : 0;
        return [
          cx + Math.cos(a) * r + curl,
          y + Math.sin(a) * r,
          zed,
          k === 0 || k === n ? 0.003 : 0.0065,
        ];
      };
      const pts = Array.from({ length: n + 1 }, (_, k) => at(k));
      tube(f, c, pts, 4);
      const hand: Vec = [0.008, y, -0.026];
      for (const e of [pts[0], pts[n]]) rod(f, '#f0e8d4', [e[0], e[1], e[2]], hand, 0.0018);
      rod(f, '#d8c79d', hand, [0.13, y, zed + 0.006], 0.0028, 0.002);
      cone(f, 0.006, 0.02, IRON, 0.137, y - 0.01, zed + 0.006, 4).rotation.z = -Math.PI / 2;
      // a full quiver
      tube(
        f,
        LEATHER,
        [
          [-0.036, 0.115, 0.012, 0.012],
          [-0.052, 0.205, -0.014, 0.016],
        ],
        5,
      );
      box(f, 0.018, 0.02, 0.018, '#efe6d6', -0.054, 0.205, -0.016);
      return [hand, [0.092, y, zed]];
    }
    case 'crossbow':
      rod(f, WOOD, [0, 0.178, -0.026], [0.118, 0.182, -0.008], 0.0085, 0.0075);
      for (const s of [-1, 1])
        rod(f, IRON, [0.112, 0.186, -0.008], [0.088, 0.186, -0.008 + s * 0.066], 0.0055, 0.003);
      rod(f, '#f0e8d4', [0.088, 0.187, -0.074], [0.088, 0.187, 0.058], 0.0018);
      return [
        [0.022, 0.165, -0.032],
        [0.07, 0.168, 0.0],
      ];
    case 'arquebus':
    case 'musket':
    case 'rifle': {
      // at the port across the chest, so the barrel stands clear of the hat
      const butt: Vec = [0.018, 0.098, -0.05],
        lock: Vec = [0.052, 0.176, -0.012],
        muzzle: Vec = [0.112, 0.33, 0.044];
      rod(f, '#6d4526', butt, lock, 0.0125, 0.0085);
      rod(f, WOOD, lock, [0.09, 0.274, 0.024], 0.008, 0.006);
      rod(f, l.weapon === 'rifle' ? '#59616a' : IRON, lock, muzzle, 0.0058, 0.005);
      if (l.kit === 'bayonet') rod(f, STEEL, muzzle, [0.13, 0.386, 0.064], 0.0045, 0.0008);
      return [
        [0.044, 0.152, -0.026],
        [0.073, 0.226, 0.01],
      ];
    }
    case 'unarmed':
      return [[0.024, 0.112, -0.056], rest];
    default:
      rod(f, WOOD, [0.045, 0, side], [0.045, 0.3, side], 0.0055);
      return [[0.043, 0.15, side], rest];
  }
}

/** The warhorse a design rides; barding in the people's colour when it has it. */
function horse(g: THREE.Object3D, mount: string, colour: string, x: number, z: number) {
  const coat =
    mount === 'heavy-horse' ? '#6b4527' : mount === 'barded-horse' ? '#7d6248' : '#a0673a';
  const { group, back } = quadruped(g, 'horse', x, z, -0.18, mount === 'horse' ? 1.05 : 1.16, coat);
  if (mount === 'barded-horse') {
    // a caparison: cloth to the knees, steel at the brow
    tube(group, colour, [
      [-0.107, 0.105, 0, 0.034, 0.036],
      [-0.07, 0.108, 0, 0.047, 0.058],
      [0.04, 0.11, 0, 0.044, 0.056],
      [0.098, 0.125, 0, 0.032, 0.04],
    ]);
    tube(
      group,
      STEEL,
      [
        [0.14, 0.234, 0, 0.02, 0.012],
        [0.2, 0.195, 0, 0.012, 0.01],
      ],
      4,
    );
  } else {
    box(group, 0.066, 0.034, 0.078, colour, -0.004, back - 0.028, 0);
    box(group, 0.042, 0.014, 0.05, LEATHER, -0.004, back, 0);
  }
  return back * (mount === 'horse' ? 1.05 : 1.16);
}

/** A rider on a horse: the soldier lifted onto its back. */
function rider(g: THREE.Object3D, l: Loadout, tunic: string, x: number, z: number, skin: string) {
  const back = horse(g, l.mount, tunic, x, z);
  const r = new THREE.Group();
  r.position.set(x - 0.006, back - 0.088, z);
  r.scale.setScalar(0.92);
  g.add(r);
  soldier(
    r,
    { ...l, shield: l.shield === 'pavise' ? 'no-shield' : l.shield },
    tunic,
    0,
    0,
    skin,
    true,
  );
}

/** A spoked wheel standing in the plane of travel. */
function wheel(g: THREE.Object3D, x: number, z: number, r: number) {
  const rim = add(g, new THREE.TorusGeometry(r * 0.88, r * 0.13, 4, 10), '#5d4028', x, r, z);
  rim.scale.z = 1.2;
  for (const a of [0.2, 0.2 + Math.PI / 3, 0.2 + (2 * Math.PI) / 3])
    rod(
      g,
      WOOD,
      [x - Math.cos(a) * r * 0.85, r - Math.sin(a) * r * 0.85, z],
      [x + Math.cos(a) * r * 0.85, r + Math.sin(a) * r * 0.85, z],
      r * 0.075,
    );
  ball(g, r * 0.2, IRON, x, r, z);
}

/** A small field gun with its gunner. */
function fieldGun(g: THREE.Object3D, tunic: string, x: number, z: number, skin: string) {
  for (const dz of [-0.052, 0.052]) wheel(g, x + 0.02, z + dz, 0.056);
  rod(g, WOOD, [x + 0.02, 0.056, z - 0.055], [x + 0.02, 0.056, z + 0.055], 0.008);
  // the barrel: a swelling breech, a slim chase and a lipped muzzle
  tube(
    g,
    BRONZE,
    [
      [x - 0.052, 0.072, z, 0.014],
      [x - 0.04, 0.076, z, 0.026],
      [x + 0.03, 0.094, z, 0.021],
      [x + 0.118, 0.116, z, 0.0165],
      [x + 0.136, 0.121, z, 0.023],
    ],
    7,
  );
  for (const dz of [-0.018, 0.018])
    rod(g, '#6d4526', [x + 0.03, 0.06, z + dz], [x - 0.13, 0.012, z + dz * 0.6], 0.012, 0.01);
  for (const [dx, dz, y] of [
    [0.07, 0.09, 0.013],
    [0.096, 0.086, 0.013],
    [0.083, 0.09, 0.034],
  ])
    ball(g, 0.014, DARK, x + dx, y, z + dz);
  soldier(
    g,
    {
      weapon: 'unarmed',
      shield: 'no-shield',
      helmet: 'no-helmet',
      armour: 'no-armour',
      boots: 'marching-boots',
      mount: 'foot',
      kit: 'no-kit',
    },
    tunic,
    x - 0.12,
    z + 0.075,
    skin,
  );
}

/** Settlers: an ox cart and a family walking beside it. */
function settlers(g: THREE.Object3D, colour: string) {
  // the wagon: a plank bed on spoked wheels under a hooped canvas
  box(g, 0.19, 0.045, 0.1, C.wood, -0.05, 0.055, 0);
  box(g, 0.2, 0.012, 0.11, '#6d4a2c', -0.05, 0.096, 0);
  for (const dx of [-0.105, 0.005]) for (const dz of [-0.06, 0.06]) wheel(g, dx, dz, 0.042);
  tube(
    g,
    '#f1e6cc',
    [
      [-0.155, 0.108, 0, 0.052, 0.062],
      [-0.1, 0.112, 0, 0.056, 0.073],
      [0, 0.112, 0, 0.056, 0.073],
      [0.05, 0.108, 0, 0.052, 0.06],
    ],
    8,
  );
  for (const x of [-0.1, 0]) box(g, 0.022, 0.02, 0.08, colour, x, 0.168, 0);
  rod(g, C.timber, [0.04, 0.07, 0], [0.18, 0.085, 0], 0.007);
  quadruped(g, 'cattle', 0.17, 0, 0, 1.0, '#a8794f');
  const plain = {
    weapon: 'unarmed',
    shield: 'no-shield',
    helmet: 'no-helmet',
    armour: 'no-armour',
    boots: 'sandals',
    mount: 'foot',
    kit: 'no-kit',
  };
  soldier(g, plain, colour, -0.03, 0.135, SKIN[0]);
  soldier(g, plain, '#c9a36a', 0.075, 0.13, SKIN[1]);
}

/** Workers and engineers: two figures with tools. */
function labourers(g: THREE.Object3D, colour: string, engineers: boolean) {
  const plain = {
    weapon: 'unarmed',
    shield: 'no-shield',
    helmet: engineers ? 'leather-cap' : 'no-helmet',
    armour: 'no-armour',
    boots: 'marching-boots',
    mount: 'foot',
    kit: 'no-kit',
  };
  for (const [i, [x, z]] of (
    [
      [-0.06, -0.05],
      [0.06, 0.05],
    ] as const
  ).entries()) {
    soldier(g, plain, i ? '#c9b48a' : colour, x, z, SKIN[i + 1]);
    // a pick over the shoulder
    rod(g, WOOD, [x + 0.05, 0.12, z + 0.03], [x - 0.045, 0.27, z + 0.035], 0.006);
    for (const d of [-1, 1])
      rod(
        g,
        IRON,
        [x - 0.045, 0.27, z + 0.035],
        [x - 0.045 + d * 0.04, 0.262 + d * 0.022, z + 0.035],
        0.008,
        0.002,
      );
  }
}

/** Where up to four figures stand in a formation (x, z). */
const RANKS: [number, number][][] = [
  [[0, 0]],
  [
    [0.05, -0.06],
    [-0.05, 0.06],
  ],
  [
    [0.08, 0],
    [-0.06, -0.09],
    [-0.06, 0.09],
  ],
  [
    [0.07, -0.07],
    [0.07, 0.07],
    [-0.07, -0.07],
    [-0.07, 0.07],
  ],
];

/**
 * Figures for a land formation: one to four, by its size, all in its main design's gear.
 * Returns a key for what was drawn, so the caller rebuilds only when the look changes.
 */
export function buildTroops(g: THREE.Object3D, f: Formation, banner: string): void {
  const colour = cloth(banner);
  if (f.kind === 'settlers') return settlers(g, colour);
  if (f.kind === 'workers' || f.kind === 'engineers')
    return labourers(g, colour, f.kind === 'engineers');
  const ranks = figureGear(f);
  for (const [i, l] of ranks.entries()) {
    const [x, z] = RANKS[ranks.length - 1][i];
    const mounted = l.mount !== 'foot';
    const spread = mounted ? 1.5 : l.weapon === 'field-gun' ? 1.2 : 1;
    const skin = SKIN[(f.id + i) % SKIN.length];
    if (l.weapon === 'field-gun') fieldGun(g, colour, x * spread, z * spread, skin);
    else if (mounted) rider(g, l, colour, x * spread, z * spread, skin);
    else soldier(g, l, colour, x * spread, z * spread, skin);
  }
}

/** What a formation looks like, for knowing when to rebuild its figures. */
export function troopLook(f: Formation): string {
  return figureGear(f)
    .map(l => `${l.weapon}|${l.shield}|${l.helmet}|${l.armour}|${l.mount}|${l.boots}|${l.kit}`)
    .join(':');
}

// Give each visible design a rank before repeating the dominant equipment.
// Keep room for the longest silhouette in a mixed army.
function figureGear(f: Formation) {
  const groups = groupCohorts(f);
  if (!groups.length) return [];
  if (f.kind === 'fleet') return [groups[0].loadout];
  const limit = groups.some(g => g.loadout.weapon === 'field-gun')
    ? 2
    : groups.some(g => g.loadout.mount !== 'foot')
      ? 3
      : 4;
  const count = Math.min(limit, Math.max(groups.length, Math.ceil(f.cohorts.length / 3)));
  return Array.from({ length: count }, (_, i) => (groups[i] ?? groups[0]).loadout);
}

/** A pack of wild beasts (wildlife.ts): two to four animals by its size, milling about. */
export function buildBeasts(g: THREE.Object3D, kind: string, cohorts: number): void {
  const n = Math.min(4, Math.max(2, Math.ceil(cohorts / 2)));
  const spots: [number, number, number][] = [
    [0.05, 0.02, 0.2],
    [-0.12, -0.14, -0.5],
    [-0.1, 0.16, 0.6],
    [0.16, -0.16, -0.2],
  ];
  for (const [x, z, t] of spots.slice(0, n)) quadruped(g, kind, x * 1.3, z * 1.3, t, 1.05);
}
