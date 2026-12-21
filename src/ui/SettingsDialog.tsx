import { Emblem } from './bits.tsx';
import { useState } from 'react';
import { InstallButton } from './InstallButton.tsx';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type Settings } from './settings.ts';

/** Interface and text size, motion, sound and autosave, applied as they change. */
export function SettingsDialog({
  onClose,
  map3d,
  onMap3d,
  muted,
  onMuted,
}: {
  onClose: () => void;
  /** the map mode and sound switch, when opened from a game */
  map3d?: boolean;
  onMap3d?: (on: boolean) => void;
  muted?: boolean;
  onMuted?: (muted: boolean) => void;
}) {
  const [s, setS] = useState<Settings>(loadSettings);
  const set = (p: Partial<Settings>) => {
    const next = { ...s, ...p };
    setS(next);
    saveSettings(next);
  };
  const choice = <T extends number | boolean>(
    label: string,
    value: T,
    opts: [T, string][],
    on: (v: T) => void,
  ) => (
    <div className="setting">
      <span>
        {label === 'Sound' && <Emblem k="icon/volume" size={22} />} {label}
      </span>
      <div className="setting-opts" role="radiogroup" aria-label={label}>
        {opts.map(([v, name]) => (
          <button
            key={String(v)}
            role="radio"
            aria-checked={value === v}
            className={value === v ? 'on' : ''}
            onClick={() => on(v)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <div className="modal-back" onClick={onClose}>
      <div
        className="modal settings"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onClick={e => e.stopPropagation()}
      >
        <header>
          <h2>Settings</h2>
          <button className="x" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>
        {choice(
          'Interface size',
          s.uiScale,
          [
            [0.9, '90%'],
            [1, '100%'],
            [1.15, '115%'],
            [1.3, '130%'],
            [1.5, '150%'],
          ],
          v => set({ uiScale: v }),
        )}
        {choice(
          'Text size',
          s.textScale,
          [
            [1, 'Normal'],
            [1.1, 'Large'],
            [1.2, 'Larger'],
          ],
          v => set({ textScale: v }),
        )}
        {choice(
          'Animation speed',
          s.animSpeed,
          [
            [0.5, 'Slow'],
            [1, 'Normal'],
            [2, 'Fast'],
          ],
          v => set({ animSpeed: v }),
        )}
        {choice(
          'Reduced motion',
          s.reducedMotion,
          [
            [false, 'Off'],
            [true, 'On'],
          ],
          v => set({ reducedMotion: v }),
        )}
        {onMap3d &&
          map3d !== undefined &&
          choice(
            'Map',
            map3d,
            [
              [true, '3D'],
              [false, '2D'],
            ],
            onMap3d,
          )}
        {onMuted &&
          muted !== undefined &&
          choice(
            'Sound',
            muted,
            [
              [false, 'On'],
              [true, 'Off'],
            ],
            onMuted,
          )}
        <div className="setting">
          <span>
            <Emblem k="icon/effects" size={22} /> Effects volume
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.1}
            value={s.effects}
            onChange={e => set({ effects: Number(e.target.value) })}
            aria-label="Effects volume"
          />
          <span className="muted small">{Math.round(s.effects * 100)}%</span>
        </div>
        {(
          [
            ['music', 'Music'],
            ['ambience', 'Ambience'],
          ] as const
        ).map(([k, label]) => (
          <div className="setting" key={k}>
            <span>
              <Emblem k={`icon/${k}`} size={22} /> {label}
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={s[k]}
              onChange={e => set({ [k]: Number(e.target.value) })}
              aria-label={`${label} volume`}
            />
            <span className="muted small">{Math.round(s[k] * 100)}%</span>
          </div>
        ))}
        {choice(
          'Autosave',
          s.autosave,
          [
            [1, 'Every turn'],
            [2, 'Every 2'],
            [5, 'Every 5'],
            [0, 'Never'],
          ],
          v => set({ autosave: v }),
        )}
        <div className="setting">
          <span>Play as an app</span>
          <InstallButton />
        </div>
        <p className="muted small">
          <button
            className="link"
            onClick={() => set(DEFAULT_SETTINGS)}
            title="Settings are kept in this browser"
          >
            Reset to defaults
          </button>
        </p>
      </div>
    </div>
  );
}
