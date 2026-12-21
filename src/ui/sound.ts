/**
 * The game's sound, all made in code (no files to load, nothing to license): interface clicks,
 * battle cues by kind, a quiet generative score whose instruments and mode change with the age,
 * and a landscape bed (sea, open country, town) that follows what the player looks at.
 *
 * Four buses under one master: interface, battle, ambience and music, each with its own volume.
 * Nothing sounds until the player first touches the game (browsers require it, and the game
 * starts quiet), muting silences everything at once and is remembered, and the whole context is
 * suspended while the game is hidden, to spare the battery. A battle or a fanfare ducks the
 * music and the bed for a moment so it is heard. Reduced motion does not change the sound.
 */

const KEY = 'hu-muted';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const bus: Partial<Record<'ui' | 'battle' | 'ambience' | 'music', GainNode>> = {};
let duckGain: GainNode | null = null;
let muted = (() => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
})();

/** volumes from the settings, 0..1 */
const level = { effects: 1, music: 0.4, ambience: 0.4 };
/** bus gains at full volume: effects sit near -14 dB, the score and the bed well under them */
const FULL = { ui: 0.2, battle: 0.22, ambience: 0.07, music: 0.05 };

function applyLevels() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const set = (g: GainNode | undefined, v: number) => g?.gain.setTargetAtTime(v, t, 0.08);
  set(master ?? undefined, muted ? 0 : 1);
  set(bus.ui, FULL.ui * level.effects);
  set(bus.battle, FULL.battle * level.effects);
  set(bus.ambience, FULL.ambience * level.ambience);
  set(bus.music, FULL.music * level.music);
}

export function setVolume(v: number) {
  level.effects = clamp(v);
  applyLevels();
}
export function setMusicVolume(v: number) {
  level.music = clamp(v);
  applyLevels();
  if (level.music > 0) startLoops();
}
export function setAmbienceVolume(v: number) {
  level.ambience = clamp(v);
  applyLevels();
  if (level.ambience > 0) startLoops();
}
const clamp = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  applyLevels();
  if (!m) startLoops();
  try {
    localStorage.setItem(KEY, m ? '1' : '0');
  } catch {
    /* private mode: muting lasts for this visit */
  }
}

/** The audio graph, made on first use (a user gesture), or null while muted or unsupported. */
function audio(): AudioContext | null {
  if (muted || typeof AudioContext === 'undefined') return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    // the score and the bed pass through one ducking gain
    duckGain = ctx.createGain();
    duckGain.connect(master);
    for (const k of ['ui', 'battle'] as const) {
      bus[k] = ctx.createGain();
      bus[k]!.connect(master);
    }
    for (const k of ['ambience', 'music'] as const) {
      bus[k] = ctx.createGain();
      bus[k]!.connect(duckGain);
    }
    applyLevels();
    if (typeof document !== 'undefined')
      document.addEventListener('visibilitychange', () => {
        if (!ctx) return;
        if (document.hidden) void ctx.suspend();
        else if (!muted) void ctx.resume();
      });
    startLoops();
  }
  if (ctx.state === 'suspended' && !(typeof document !== 'undefined' && document.hidden))
    void ctx.resume();
  return ctx;
}

/** Lower the score and the bed under a cue that matters, then bring them back. */
function duck(seconds = 1.6, depth = 0.35) {
  if (!ctx || !duckGain) return;
  const t = ctx.currentTime;
  duckGain.gain.cancelScheduledValues(t);
  duckGain.gain.setTargetAtTime(depth, t, 0.05);
  duckGain.gain.setTargetAtTime(1, t + seconds, 0.4);
}

/** A pitched blip with a quick attack and exponential release. */
function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  vol: number,
  at = 0,
  slide = 0,
  out: 'ui' | 'battle' | 'music' | 'ambience' = 'ui',
  absolute?: number,
) {
  const a = audio();
  const dest = bus[out];
  if (!a || !dest) return;
  const t = absolute ?? a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + (out === 'music' ? 0.03 : 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Filtered noise: footsteps, clashes, surf. */
function noise(
  dur: number,
  vol: number,
  at = 0,
  freq = 1200,
  q = 1,
  out: 'ui' | 'battle' | 'ambience' = 'ui',
  type: BiquadFilterType = 'bandpass',
) {
  const a = audio();
  const dest = bus[out];
  if (!a || !dest) return;
  const t = a.currentTime + at;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(dest);
  src.start(t);
}

// a little pitch variation so repeats do not sound mechanical
const vary = (x: number, pct = 0.06) => x * (1 + (Math.random() * 2 - 1) * pct);

// ---------------------------------------------------------------- the score

/**
 * Each age has its own colour: a mode (semitones from the root), a root, an instrument and a
 * pace. Ancient: a drone and plucked pentatonic; Classical: a lyre in Dorian; Medieval: a soft
 * reed organ in Mixolydian; Renaissance: a lute in major; Industrial: a piano with a bass line.
 */
interface AgeVoice {
  root: number;
  mode: number[];
  wave: OscillatorType;
  /** seconds a beat */
  beat: number;
  /** note length in beats */
  len: number;
  /** a sustained drone on the root */
  drone?: boolean;
  /** a walking bass an octave and a fifth down */
  bass?: boolean;
  /** chance a beat sounds a note */
  density: number;
}
const AGES: Record<number, AgeVoice> = {
  1: {
    root: 196,
    mode: [0, 2, 4, 7, 9],
    wave: 'triangle',
    beat: 0.9,
    len: 1.4,
    drone: true,
    density: 0.4,
  },
  2: {
    root: 220,
    mode: [0, 2, 3, 5, 7, 9, 10],
    wave: 'triangle',
    beat: 0.75,
    len: 1.6,
    density: 0.45,
  },
  3: {
    root: 196,
    mode: [0, 2, 4, 5, 7, 9, 10],
    wave: 'square',
    beat: 1,
    len: 2.2,
    drone: true,
    density: 0.35,
  },
  4: {
    root: 247,
    mode: [0, 2, 4, 5, 7, 9, 11],
    wave: 'triangle',
    beat: 0.55,
    len: 1.1,
    density: 0.55,
  },
  5: {
    root: 220,
    mode: [0, 2, 3, 5, 7, 8, 11],
    wave: 'sine',
    beat: 0.6,
    len: 1.8,
    bass: true,
    density: 0.5,
  },
};
let age = 1;
/** Set the age the score plays in (1 Ancient … 5 Industrial). */
export function setAge(n: number) {
  age = Math.max(1, Math.min(5, Math.round(n) || 1));
}

let scoreTimer: ReturnType<typeof setInterval> | null = null;
let nextBeat = 0;
let step = 0;
/** the melody walks by steps through the mode, rests often, and turns at the phrase end */
let degree = 0;

function scoreTick() {
  const a = ctx;
  if (!a || muted || level.music <= 0 || a.state !== 'running') return;
  const v = AGES[age];
  if (nextBeat < a.currentTime) nextBeat = a.currentTime + 0.1;
  // schedule a second ahead
  while (nextBeat < a.currentTime + 1) {
    const phrase = step % 16;
    // two bars of four beats sound, then two rest: room to breathe
    const resting = phrase >= 12;
    if (!resting && Math.random() < v.density) {
      degree += Math.random() < 0.5 ? 1 : -1;
      if (Math.random() < 0.15) degree += Math.random() < 0.5 ? 2 : -2;
      degree = Math.max(-2, Math.min(v.mode.length + 2, degree));
      // phrases end on the root or the fifth
      if (phrase === 11) degree = Math.random() < 0.6 ? 0 : v.mode.indexOf(7);
      const oct = Math.floor(degree / v.mode.length);
      const semi = v.mode[((degree % v.mode.length) + v.mode.length) % v.mode.length] + 12 * oct;
      const f = v.root * 2 ** (semi / 12);
      tone(f, v.beat * v.len, v.wave, v.wave === 'square' ? 0.25 : 0.6, 0, 0, 'music', nextBeat);
      // a soft octave above, for the lute and the piano
      if (age >= 4) tone(f * 2, v.beat * 0.6, 'sine', 0.15, 0, 0, 'music', nextBeat);
    }
    if (v.drone && phrase % 8 === 0)
      tone(v.root / 2, v.beat * 8.5, 'sine', 0.45, 0, 0, 'music', nextBeat);
    if (v.bass && step % 2 === 0 && !resting) {
      const b = [0, 7, 5, 7][(step / 2) % 4];
      tone((v.root / 2) * 2 ** (b / 12), v.beat * 1.8, 'triangle', 0.5, 0, 0, 'music', nextBeat);
    }
    nextBeat += v.beat;
    step++;
  }
}

// ---------------------------------------------------------------- the landscape bed

export type Scene = 'sea' | 'land' | 'town' | 'quiet';
let scene: Scene = 'land';
/** What the player is looking at: the bed follows it. */
export function setScene(s: Scene) {
  scene = s;
}

let bedTimer: ReturnType<typeof setInterval> | null = null;
function bedTick() {
  const a = ctx;
  if (!a || muted || level.ambience <= 0 || a.state !== 'running' || scene === 'quiet') return;
  const r = Math.random();
  if (scene === 'sea') {
    // a swell: low surf rising and falling, now and then a gull
    noise(vary(2.6, 0.2), 0.5, 0, vary(380, 0.2), 0.6, 'ambience', 'lowpass');
    if (r < 0.12) tone(vary(1500), 0.25, 'sine', 0.12, 0.4, -500, 'ambience');
  } else if (scene === 'town') {
    // the murmur of a market, and a smith's hammer from time to time
    noise(vary(2.2, 0.2), 0.35, 0, vary(700, 0.2), 0.5, 'ambience');
    if (r < 0.3)
      for (const at of [0.2, 0.55])
        tone(vary(1250, 0.03), 0.08, 'triangle', 0.18, at, -200, 'ambience');
  } else {
    // wind over open country, a bird call now and then
    noise(vary(2.8, 0.2), 0.3, 0, vary(900, 0.3), 0.4, 'ambience', 'lowpass');
    if (r < 0.18) {
      const f = vary(2400, 0.15);
      tone(f, 0.09, 'sine', 0.12, 0.3, 600, 'ambience');
      tone(f * 1.1, 0.09, 'sine', 0.1, 0.45, 500, 'ambience');
    }
  }
}

/** Start the score and the bed (after the first gesture; idempotent). */
function startLoops() {
  if (!ctx || muted) return;
  if (!scoreTimer && level.music > 0) scoreTimer = setInterval(scoreTick, 250);
  if (!bedTimer && level.ambience > 0) bedTimer = setInterval(bedTick, 2400);
}

// ---------------------------------------------------------------- cues

export type BattleKind = 'melee' | 'ranged' | 'siege' | 'naval';

export const sound = {
  click() {
    tone(vary(880), 0.05, 'triangle', 0.25);
  },
  landscape(kind: 'surf' | 'leaves') {
    // two short gusts on deliberate selection, over the bed
    const freq = kind === 'surf' ? 470 : 2300;
    noise(0.45, 0.12, 0, vary(freq), 0.85);
    noise(0.32, 0.07, 0.17, vary(freq * 1.4), 0.7);
  },
  march() {
    for (let i = 0; i < 3; i++) noise(0.07, 0.5, i * 0.11, vary(500, 0.15), 2);
  },
  sail() {
    noise(0.5, 0.35, 0, 600, 0.6);
  },
  /** a battle, by what kind of fight it was */
  battle(kind: BattleKind = 'melee') {
    duck();
    if (kind === 'ranged') {
      // a volley: arrows hiss, then land
      for (let i = 0; i < 4; i++) noise(0.18, 0.5, i * 0.05, vary(4200, 0.1), 2, 'battle');
      noise(0.15, 0.6, 0.35, vary(1800), 2, 'battle');
    } else if (kind === 'siege') {
      // a ram or a gun on a wall: a deep blow, stone falling
      tone(vary(70), 0.6, 'sine', 0.5, 0, -30, 'battle');
      noise(0.5, 0.7, 0.05, 300, 0.8, 'battle', 'lowpass');
      noise(0.3, 0.4, 0.3, vary(1500), 1.5, 'battle');
    } else if (kind === 'naval') {
      // a broadside over water
      tone(vary(60), 0.5, 'sine', 0.45, 0, -25, 'battle');
      noise(0.9, 0.45, 0.1, 500, 0.5, 'battle', 'lowpass');
    } else {
      noise(0.22, 0.9, 0, vary(2600), 3, 'battle');
      tone(vary(180), 0.25, 'sawtooth', 0.18, 0, -90, 'battle');
      noise(0.18, 0.6, 0.14, vary(3400), 4, 'battle');
    }
  },
  clash() {
    sound.battle('melee');
  },
  capture() {
    duck(1.2);
    [392, 523, 659].forEach((f, i) => tone(f, 0.35, 'triangle', 0.22, i * 0.12));
  },
  decide() {
    noise(0.16, 0.21, 0, vary(1900), 1);
    tone(330, 0.35, 'triangle', 0.14, 0.04);
    tone(494, 0.45, 'sine', 0.11, 0.12);
  },
  build() {
    for (const at of [0, 0.11]) {
      noise(0.06, 0.32, at, 970, 2);
      tone(vary(240), 0.14, 'triangle', 0.15, at, -65);
    }
    tone(660, 0.48, 'sine', 0.12, 0.21);
  },
  fanfare(discovery: boolean) {
    duck(2.2);
    const notes = discovery ? [392, 587, 784] : [196, 294, 392, 494, 587];
    notes.forEach((pitch, i) => {
      tone(pitch, 0.8, 'triangle', 0.15, i * 0.12);
      tone(pitch * 2.005, 0.42, 'sine', 0.055, i * 0.12);
    });
  },
  turn() {
    tone(587, 0.5, 'sine', 0.18);
    tone(880, 0.6, 'sine', 0.12, 0.09);
  },
  deny() {
    tone(150, 0.14, 'square', 0.12, 0, -40);
  },
  /** the first touch of a visit: wakes the audio so the score and the bed can begin */
  wake() {
    audio();
  },
};
