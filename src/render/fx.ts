/**
 * Short-lived map effects (battle flashes, floating numbers, shake) and unit movement tweens.
 * The game pushes effects here; the renderer reads them each frame and keeps asking for frames
 * while anything is still playing.
 */

export interface FloatFx {
  hex: number;
  text: string;
  color: string;
  /** seconds since the page loaded, from performance.now() / 1000 */
  t0: number;
  /** offset in hex radii, so two numbers on one hex do not overlap */
  dx: number;
}

export interface FlashFx {
  hex: number;
  t0: number;
  color: string;
}

/** A spray of particles over one hex: a clash of arms, or gold for a gain. */
export interface BurstFx {
  hex: number;
  t0: number;
  kind: 'clash' | 'gold';
  /** 0..1: how large the moment was */
  power: number;
}

const BURST_LIFE = 1.1;
const FLOAT_LIFE = 1.4;
const FLASH_LIFE = 0.45;
const SHAKE_DECAY = 1.6; // trauma lost per second

/** set by the player's settings: animation speed and reduced motion */
let motion = { speed: 1, reduced: false };
export const setMotion = (m: { speed: number; reduced: boolean }) => (motion = m);
export const reducedMotion = () =>
  motion.reduced ||
  (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);

const now = () => performance.now() / 1000;

class Fx {
  floats: FloatFx[] = [];
  flashes: FlashFx[] = [];
  bursts: BurstFx[] = [];
  /** 0..1; shake offset grows with its square, so small hits barely move the view */
  trauma = 0;
  private traumaAt = 0;
  private listeners = new Set<() => void>();

  onChange(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private poke() {
    for (const fn of this.listeners) fn();
  }

  float(hex: number, text: string, color: string, dx = 0) {
    this.floats.push({ hex, text, color, t0: now(), dx });
    this.poke();
  }
  flash(hex: number, color = '#fff3c4') {
    this.flashes.push({ hex, t0: now(), color });
    this.poke();
  }
  burst(hex: number, kind: BurstFx['kind'], power = 0.5) {
    if (reducedMotion()) return;
    // a few at once is plenty: the oldest gives way
    this.bursts = [...this.bursts.slice(-5), { hex, t0: now(), kind, power }];
    this.poke();
  }
  shake(amount: number) {
    if (reducedMotion()) return;
    this.trauma = Math.min(1, this.currentTrauma() + amount);
    this.traumaAt = now();
    this.poke();
  }
  currentTrauma() {
    return Math.max(0, this.trauma - (now() - this.traumaAt) * SHAKE_DECAY);
  }

  /** Drop finished effects; true while something still plays. */
  tick(): boolean {
    const t = now();
    this.floats = this.floats.filter(f => t - f.t0 < FLOAT_LIFE);
    this.flashes = this.flashes.filter(f => t - f.t0 < FLASH_LIFE);
    this.bursts = this.bursts.filter(b => t - b.t0 < BURST_LIFE);
    return (
      this.bursts.length > 0 ||
      this.floats.length > 0 ||
      this.flashes.length > 0 ||
      this.currentTrauma() > 0
    );
  }

  /** 0..1 progress of a float, and of a flash. */
  floatAge = (f: FloatFx) => (now() - f.t0) / FLOAT_LIFE;
  flashAge = (f: FlashFx) => (now() - f.t0) / FLASH_LIFE;
  burstAge = (b: BurstFx) => (now() - b.t0) / BURST_LIFE;
}

export const fx = new Fx();

/**
 * Draw one burst centred on (x, y), `r` the hex radius on screen and `tilt` how far the ground
 * leans away (1 from straight above). Both maps share it. Each particle's path follows from its
 * index, so nothing is stored per particle and no random numbers are drawn.
 */
export function drawBurst(
  ctx: CanvasRenderingContext2D,
  b: BurstFx,
  x: number,
  y: number,
  r: number,
  tilt: number,
) {
  const k = Math.min(1, fx.burstAge(b));
  const out = 1 - (1 - k) ** 3;
  const gold = b.kind === 'gold';
  ctx.save();
  // the ring on the ground
  ctx.globalAlpha = (1 - k) ** 1.5 * 0.9;
  ctx.strokeStyle = gold ? '#ffd15c' : '#fff0d0';
  ctx.lineWidth = Math.max(1, r * 0.1 * (1 - k));
  const ring = r * (0.35 + out * (gold ? 1.15 : 0.95));
  ctx.beginPath();
  ctx.ellipse(x, y, ring, ring * tilt, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (!gold) {
    // dust kicked up by the fight, low and slow
    ctx.fillStyle = '#d9c4a0';
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.4;
      const d = r * (0.25 + out * 0.6);
      ctx.globalAlpha = 0.32 * (1 - k);
      ctx.beginPath();
      ctx.arc(
        x + Math.cos(a) * d,
        y + Math.sin(a) * d * tilt - out * r * 0.3,
        r * (0.12 + out * 0.2),
        0,
        7,
      );
      ctx.fill();
    }
  }
  // a dark rim keeps the sparks readable on bright grass and on snow alike
  ctx.lineJoin = 'round';
  ctx.strokeStyle = gold ? 'rgba(110,62,4,0.75)' : 'rgba(120,40,8,0.6)';
  ctx.lineWidth = Math.max(1, r * 0.03);
  const n = Math.round((gold ? 14 : 12) + b.power * 12);
  for (let i = 0; i < n; i++) {
    // golden-angle spread, with lengths that vary by index
    const a = i * 2.39996;
    const far = 0.55 + ((i * 7) % 10) / 14;
    const px = x + Math.cos(a) * r * far * out * (gold ? 0.9 : 1.3);
    const lift = gold ? out * (0.6 + far) : Math.sin(Math.min(1, k * 1.25) * Math.PI) * far * 0.9;
    const py = y + Math.sin(a) * r * far * out * tilt - lift * r;
    const size = r * (gold ? 0.11 : 0.07) * (1 - k * 0.6);
    ctx.globalAlpha = gold ? (1 - k) * (0.6 + 0.4 * Math.sin(k * 18 + i)) : (1 - k) ** 1.2;
    ctx.fillStyle = gold ? (i % 3 ? '#ffc93c' : '#fff3c4') : i % 2 ? '#ff9a2e' : '#ffe9b0';
    ctx.beginPath();
    if (gold) {
      // a four-pointed glint
      const s = size * 2.1;
      ctx.moveTo(px, py - s);
      ctx.lineTo(px + size * 0.5, py);
      ctx.lineTo(px, py + s);
      ctx.lineTo(px - size * 0.5, py);
      ctx.closePath();
    } else ctx.arc(px, py, size, 0, 7);
    ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- movement tweens

interface Tween {
  fromX: number;
  fromY: number;
  t0: number;
  dur: number;
}

/** Remembers where each formation was drawn so a change of hex slides instead of jumping. */
export class Motion {
  private last = new Map<number, { hex: number; x: number; y: number }>();
  private tweens = new Map<number, Tween>();

  /**
   * Where to draw formation `id` that now stands at (x, y) on `hex`. Starts a tween when the hex
   * changed since the last frame; long jumps (a loaded game, a far teleport) just snap.
   */
  place(id: number, hex: number, x: number, y: number, hexDist: number): [number, number] {
    const t = now();
    const prev = this.last.get(id);
    if (prev && prev.hex !== hex && hexDist <= 8 && !reducedMotion()) {
      const cur = this.at(id, prev.x, prev.y, t);
      this.tweens.set(id, {
        fromX: cur[0],
        fromY: cur[1],
        t0: t,
        dur: Math.min(0.75, 0.16 + 0.12 * hexDist) / Math.max(0.25, motion.speed),
      });
    }
    this.last.set(id, { hex, x, y });
    return this.at(id, x, y, t);
  }

  private at(id: number, x: number, y: number, t: number): [number, number] {
    const tw = this.tweens.get(id);
    if (!tw) return [x, y];
    const k = (t - tw.t0) / tw.dur;
    if (k >= 1 || reducedMotion()) {
      this.tweens.delete(id);
      return [x, y];
    }
    // ease out: quick start, gentle arrival
    const e = 1 - (1 - k) ** 3;
    return [tw.fromX + (x - tw.fromX) * e, tw.fromY + (y - tw.fromY) * e];
  }

  /** The renderer can animate a stride without creating a second clock. */
  progress(id: number) {
    const tween = this.tweens.get(id);
    return tween ? Math.min(1, (now() - tween.t0) / tween.dur) : 1;
  }

  lastHex(id: number): number | undefined {
    return this.last.get(id)?.hex;
  }

  get active() {
    return this.tweens.size > 0;
  }

  /** Forget formations that are gone, so their ids do not tween if reused. */
  prune(alive: Set<number>) {
    for (const id of this.last.keys())
      if (!alive.has(id)) {
        this.last.delete(id);
        this.tweens.delete(id);
      }
  }

  reset() {
    this.last.clear();
    this.tweens.clear();
  }
}
