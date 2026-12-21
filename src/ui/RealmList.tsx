import { useState } from 'react';
import { constructionQueue } from '../engine/economy.ts';
import { formationStrength, strengthText } from '../engine/game.ts';
import { groupsOf } from '../engine/armyGroups.ts';
import { isCivilian } from '../engine/units.ts';
import type { GameState } from '../engine/types.ts';
import { Ico } from './bits.tsx';
import './realm-list.css';

/**
 * The tablet's master list: what needs doing, the settlements and the armies, always beside the
 * map in landscape (a pane that slides in, in portrait). A tap selects and shows the thing on the
 * map; the list keeps its place and scroll while the detail panel on the other side changes.
 * CSS shows it only on touch screens of tablet size.
 */
export function RealmList({
  game,
  civId,
  todos,
  selected,
  onCity,
  onFormation,
  paneRef,
}: {
  game: GameState;
  civId: number;
  todos: { key: string; label: string; go: () => void; blocking?: boolean }[];
  selected?: { kind: 'city' | 'formation' | 'hex'; id: number } | null;
  onCity: (id: number) => void;
  onFormation: (id: number) => void;
  paneRef?: React.Ref<HTMLElement>;
}) {
  const [open, setOpen] = useState(false);
  // waiting units are listed under Forces already; the list's To do keeps the decisions
  todos = todos.filter(t => !t.key.startsWith('unit:'));
  const civ = game.civs[civId];
  const cities = game.cities.filter(c => c.civId === civId).sort((a, b) => b.pop - a.pop);
  const troops = game.formations
    .filter(f => f.civId === civId)
    .sort((a, b) => Number(isCivilian(a)) - Number(isCivilian(b)) || a.name.localeCompare(b.name));
  const groups = groupsOf(civ);
  const status = (f: (typeof troops)[number]) => {
    const g = groups.find(x => x.members.includes(f.id));
    if (g) return g.name;
    if (f.auto) return 'On its own';
    if (f.aboard !== undefined) return 'Aboard';
    if (f.path.length) return `Moving · ${f.path.length}`;
    if (f.fortified) return 'Fortified';
    if (f.sentry) return 'Sentry';
    return f.moves > 0 ? 'Waiting' : 'Done';
  };
  const is = (kind: 'city' | 'formation', id: number) =>
    selected?.kind === kind && selected.id === id;
  const pick = (fn: () => void) => () => {
    fn();
    setOpen(false);
  };
  return (
    <>
      <button
        className="realm-list-toggle"
        aria-expanded={open}
        aria-controls="realm-list"
        onClick={() => setOpen(o => !o)}
      >
        <Ico name="cities" fallback="☰" size={18} /> Realm
        {todos.length > 0 && <b className="war-pill">{todos.length}</b>}
      </button>
      <nav
        id="realm-list"
        className={`realm-list ${open ? 'open' : ''}`}
        aria-label="Realm list"
        ref={paneRef}
      >
        {todos.length > 0 && (
          <section>
            <h3>To do</h3>
            {todos.slice(0, 6).map(t => (
              <button
                key={t.key}
                className={`rl-row ${t.blocking ? 'urgent' : ''}`}
                onClick={pick(t.go)}
              >
                <span className="rl-name">{t.label}</span>
              </button>
            ))}
          </section>
        )}
        <section>
          <h3>Settlements · {cities.length}</h3>
          {cities.map(c => {
            const idle = !c.auto && !constructionQueue(game, c).length;
            return (
              <button
                key={c.id}
                className={`rl-row ${is('city', c.id) ? 'on' : ''}`}
                aria-current={is('city', c.id) || undefined}
                onClick={pick(() => onCity(c.id))}
              >
                <span className="rl-name">{c.name}</span>
                <span className="rl-meta">
                  {(c.pop / 1000).toFixed(1)}k
                  {c.siege ? ' · besieged' : idle ? ' · idle' : c.auto ? ' · governed' : ''}
                </span>
              </button>
            );
          })}
        </section>
        <section>
          <h3>Forces · {troops.length}</h3>
          {troops.map(f => (
            <button
              key={f.id}
              className={`rl-row ${is('formation', f.id) ? 'on' : ''}`}
              aria-current={is('formation', f.id) || undefined}
              onClick={pick(() => onFormation(f.id))}
            >
              <span className="rl-name">{f.name}</span>
              <span className="rl-meta">
                {!isCivilian(f) && `${strengthText(formationStrength(game, f))} · `}
                {status(f)}
              </span>
            </button>
          ))}
        </section>
      </nav>
    </>
  );
}
