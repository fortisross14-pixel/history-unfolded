import { useState } from 'react';
import { STARTER_SEED } from '../engine/starter.ts';
import { MAP_SIZES, MAP_TYPES } from '../engine/mapgen.ts';
import { randomSeed } from '../engine/rng.ts';
import type { GameSettings, GameState, Level3, MapSize, MapType } from '../engine/types.ts';
import { deleteGame, importSave, listGames } from './save.ts';
import { SettingsDialog } from './SettingsDialog.tsx';
import { InstallButton } from './InstallButton.tsx';
import { MapPlate } from './Atlas.tsx';
import { HomeScene } from './HomeScene.tsx';
import { DIFFICULTIES, DIFFICULTY_ORDER, type Difficulty } from '../engine/difficulty.ts';
import { VICTORY } from '../engine/victory.ts';
import { SPEED_ORDER, SPEEDS, type Speed } from '../engine/speed.ts';
import { Emblem, InfoButton } from './bits.tsx';
import { RulerPicker } from './RulerPicker.tsx';
import { RULERS } from '../data/rulers.ts';
import type { RulerSetup } from '../engine/types.ts';
import './declutter-world.css';

const L3 = (labels: [string, string, string]) =>
  (['low', 'normal', 'high'] as Level3[]).map((v, i) => ({ v, label: labels[i] }));

export function Menu({
  onStart,
  onContinue,
  onImport,
}: {
  onStart: (s: GameSettings) => void;
  onContinue: (id?: string) => void;
  /** a game read from a save file */
  onImport?: (s: GameState) => void;
}) {
  const [showSettings, setShowSettings] = useState(false);
  const [importError, setImportError] = useState('');
  const [type, setType] = useState<MapType>('random');
  // a phone starts on the recommended quick game: a small map with close rivals, short sittings
  const phone =
    typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 600;
  const [size, setSize] = useState<MapSize>(phone ? 'small' : 'standard');
  const [civs, setCivs] = useState<number>(MAP_SIZES[phone ? 'small' : 'standard'].civs);
  const [seaLevel, setSea] = useState<Level3>('normal');
  const [climate, setClimate] = useState<Level3>('normal');
  const [rainfall, setRain] = useState<Level3>('normal');
  const [resources, setRes] = useState<Level3>('normal');
  const [mountains, setMtn] = useState<Level3>('normal');
  const [seed, setSeed] = useState<number>(randomSeed());
  const [step, setStep] = useState<'title' | 'map' | 'ruler'>('title');
  const [showSaves, setShowSaves] = useState(false);
  const [rivals, setRivals] = useState<'historical' | 'fictional'>('historical');
  const [ruler, setRuler] = useState<RulerSetup | null>(null);
  const [games, setGames] = useState(listGames);
  const begin = (r: RulerSetup) =>
    onStart({
      map: { type, size, seaLevel, climate, rainfall, resources, mountains, seed },
      civCount: civs,
      playerName: '',
      turnLimit: SPEEDS[speed].turns,
      speed,
      difficulty,
      noVictory: noVictory.length ? noVictory : undefined,
      ruler: r,
      rivals,
    });
  // short sittings suit a phone: Quick there, Standard on larger screens
  const [speed, setSpeed] = useState<Speed>(phone ? 'quick' : 'standard');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [noVictory, setNoVictory] = useState<NonNullable<GameSettings['noVictory']>>([]);

  const select = <T extends string>(
    label: string,
    value: T,
    set: (v: T) => void,
    opts: { v: T; label: string }[],
  ) => (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={e => set(e.target.value as T)}>
        {opts.map(o => (
          <option key={o.v} value={o.v}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );

  const startGuided = () => {
    const r = RULERS[0];
    onStart({
      map: {
        type: 'pangaea',
        size: 'small',
        seaLevel: 'normal',
        climate: 'normal',
        rainfall: 'normal',
        resources: 'normal',
        mountains: 'normal',
        seed: STARTER_SEED,
      },
      civCount: 3,
      playerName: '',
      turnLimit: SPEEDS.quick.turns,
      speed: 'quick',
      difficulty: 'casual',
      ruler: { id: r.id, name: r.name, face: r.face, major: r.major, minor: r.minor },
      rivals: 'historical',
      starter: true,
    });
  };

  if (step === 'title')
    return (
      <div className="menu home home-title">
        <HomeScene />
        <header className="home-name">
          <h1>
            History <span>Unfolded</span>
          </h1>
          <p>From the first fire to the age of steam</p>
        </header>
        <nav
          className="home-menu"
          aria-label="Main menu"
          onKeyDown={e => {
            const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
            if (!step) return;
            const all = [...e.currentTarget.querySelectorAll('button')];
            const at = all.indexOf(document.activeElement as HTMLButtonElement);
            all[(at + step + all.length) % all.length]?.focus();
            e.preventDefault();
          }}
        >
          {showSaves && games.length > 0 ? (
            <>
              <div className="home-saves">
                {games.map(g => (
                  <span key={g.id} className="save-row">
                    <button onClick={() => onContinue(g.id)}>
                      {g.civ} · turn {g.turn}
                    </button>
                    <button
                      className="x"
                      title="Delete this game"
                      aria-label={`Delete ${g.civ}, turn ${g.turn}`}
                      onClick={() => {
                        deleteGame(g.id);
                        setGames(listGames());
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <button onClick={() => setShowSaves(false)}>← Back</button>
            </>
          ) : (
            <>
              {games.length > 0 && (
                <button className="lead" onClick={() => onContinue(games[0].id)}>
                  Continue
                  <small>
                    {games[0].civ}, turn {games[0].turn}
                  </small>
                </button>
              )}
              <button className={games.length ? '' : 'lead'} onClick={() => setStep('map')}>
                New game
              </button>
              <button
                title="A short guided game on a small fixed world: eight chapters that show what each choice changes"
                onClick={startGuided}
              >
                <Emblem k="icon/starter" size={28} /> Starter campaign
              </button>
              {games.length > 0 && <button onClick={() => setShowSaves(true)}>Saved games</button>}
            </>
          )}
          {importError && <p className="bad small">{importError}</p>}
          <div className="home-more">
            <label className="button-like" title="Load a game saved to a file with Export">
              Import save
              <input
                type="file"
                accept=".json,application/json"
                hidden
                onChange={async e => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const st = importSave(await file.text());
                    setImportError('');
                    onImport?.(st);
                  } catch (err) {
                    setImportError(
                      err instanceof Error ? err.message : 'Could not read that file.',
                    );
                  }
                }}
              />
            </label>
            <button onClick={() => setShowSettings(true)}>Settings</button>
            <InstallButton className="" />
          </div>
        </nav>
        {showSettings && <SettingsDialog onClose={() => setShowSettings(false)} />}
      </div>
    );

  return (
    <div className={step === 'map' ? 'menu home home-setup atlas-menu' : 'menu home home-setup'}>
      <HomeScene dim />
      {step === 'ruler' ? (
        <div className="menu-card">
          <RulerPicker
            initial={
              ruler ?? {
                id: RULERS[Math.abs(seed) % RULERS.length].id,
                name: '',
                face: '',
                major: 'scholar',
                minor: 'merchant',
              }
            }
            rivals={rivals}
            onRivals={setRivals}
            onBack={() => setStep('map')}
            onBegin={r => {
              setRuler(r);
              begin(r);
            }}
          />
        </div>
      ) : (
        <div className="menu-card">
          <div className="atlas-title">
            <h2>New game</h2>
            <button className="secondary back" onClick={() => setStep('title')}>
              ← Back
            </button>
          </div>
          <h2>
            Difficulty{' '}
            <InfoButton label={`About ${DIFFICULTIES[difficulty].name}`}>
              <b>{DIFFICULTIES[difficulty].promise}</b>
              {DIFFICULTIES[difficulty].notes.map(n => (
                <span key={n}>· {n}</span>
              ))}
            </InfoButton>
          </h2>
          <div className="map-types difficulty" role="radiogroup" aria-label="Difficulty">
            {DIFFICULTY_ORDER.map(d => (
              <button
                key={d}
                role="radio"
                aria-checked={difficulty === d}
                className={`map-type ${difficulty === d ? 'on' : ''}`}
                onClick={() => setDifficulty(d)}
                title={DIFFICULTIES[d].promise}
              >
                <b>{DIFFICULTIES[d].name}</b>
              </button>
            ))}
          </div>
          <fieldset className="victory-toggles">
            <legend>Victories</legend>
            <label title="Always on">
              <input type="checkbox" checked disabled /> Conquest
            </label>
            {(['cultural', 'economic', 'diplomatic', 'scientific'] as const).map(k => (
              <label key={k} title={VICTORY[k].goal}>
                <input
                  type="checkbox"
                  checked={!noVictory.includes(k)}
                  onChange={e =>
                    setNoVictory(v => (e.target.checked ? v.filter(x => x !== k) : [...v, k]))
                  }
                />{' '}
                {VICTORY[k].name}
              </label>
            ))}
            <InfoButton label="About victories">
              {(['cultural', 'economic', 'diplomatic', 'scientific'] as const).map(k => (
                <span key={k}>
                  <b>{VICTORY[k].name}:</b> {VICTORY[k].goal}
                </span>
              ))}
              <span>Last turn: best score wins.</span>
            </InfoButton>
          </fieldset>
          <h2>Geography</h2>
          <div className="map-types">
            {MAP_TYPES.map(t => (
              <button
                key={t.id}
                className={`map-type ${type === t.id ? 'on' : ''}`}
                onClick={() => setType(t.id)}
                aria-pressed={type === t.id}
                title={t.note}
              >
                <MapPlate type={t.id} />
                <b>{t.name}</b>
              </button>
            ))}
          </div>
          <div className="fields">
            {select(
              'Map size',
              size,
              v => {
                setSize(v);
                setCivs(MAP_SIZES[v].civs);
              },
              (Object.keys(MAP_SIZES) as MapSize[]).map(k => ({
                v: k,
                label: `${k[0].toUpperCase() + k.slice(1)} (${MAP_SIZES[k].w}×${MAP_SIZES[k].h})`,
              })),
            )}
            <label className="field">
              <span>Peoples</span>
              <select value={civs} onChange={e => setCivs(Number(e.target.value))}>
                {Array.from({ length: MAP_SIZES[size].civs - 1 }, (_, i) => i + 2).map(n => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            {select('Sea level', seaLevel, setSea, L3(['Low', 'Normal', 'High']))}
            {select('Climate', climate, setClimate, L3(['Cold', 'Temperate', 'Hot']))}
            {select('Rainfall', rainfall, setRain, L3(['Dry', 'Normal', 'Wet']))}
            {select('Resources', resources, setRes, L3(['Sparse', 'Normal', 'Abundant']))}
            {select('Mountains', mountains, setMtn, L3(['Few', 'Normal', 'Many']))}
            <label className="field">
              <span>Seed</span>
              <span className="row">
                <input
                  type="number"
                  value={seed}
                  onChange={e => setSeed(Number(e.target.value) || 0)}
                />
                <button onClick={() => setSeed(randomSeed())} title="New random seed">
                  ↻
                </button>
              </span>
            </label>
            <label className="field">
              <span>Game speed</span>
              <select
                value={speed}
                onChange={e => setSpeed(e.target.value as Speed)}
                title={SPEEDS[speed].note}
              >
                {SPEED_ORDER.map(k => (
                  <option key={k} value={k}>
                    {SPEEDS[k].name} · {SPEEDS[k].turns} turns
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="menu-next">
            <button className="primary wide" onClick={() => setStep('ruler')}>
              Choose ruler →
            </button>
            <button
              className="wide"
              title="Begin now, led by a ruler chosen for you"
              onClick={() => {
                const r = RULERS[Math.abs(seed) % RULERS.length];
                begin({ id: r.id, name: r.name, face: r.face, major: r.major, minor: r.minor });
              }}
            >
              Begin
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
