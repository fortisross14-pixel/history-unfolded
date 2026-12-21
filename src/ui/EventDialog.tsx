import { EVENTS, eventCtx } from '../engine/events.ts';
import type { GameState, PendingEvent } from '../engine/types.ts';
import { Folio } from './Folio.tsx';
import { sound } from './sound.ts';
import { TextChips } from './NationDialog.tsx';

/** A history event waiting for the player's choice. */
export function EventDialog({
  game,
  p,
  onChoose,
}: {
  game: GameState;
  p: PendingEvent;
  onChoose: (choice: number) => void;
}) {
  const e = EVENTS[p.eventId];
  const civ = game.civs[p.civId];
  const ctx = eventCtx(game, p);
  return (
    <div className="modal-back">
      <div className="modal confirm event" role="dialog" aria-modal="true" aria-label={e.title}>
        <Folio techs={civ.techs} subject={e.id} event={e.id} caption={civ.name} />
        <p className="muted small">
          Turn {p.turn}
          {ctx.city ? ` · ${ctx.city.name}` : ''}
          {ctx.other ? ` · the ${ctx.other.name}` : ''}
        </p>
        <h2>{e.title}</h2>
        <p className="event-text">{e.text(game, civ, ctx)}</p>
        <div className="col" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {e.choices.map((c, i) => {
            const why = c.blocked?.(game, civ, ctx);
            return (
              <button
                key={i}
                className={i === 0 ? 'primary' : ''}
                disabled={!!why}
                title={why ?? ''}
                onClick={() => {
                  sound.decide();
                  onChoose(i);
                }}
                style={{ textAlign: 'left' }}
              >
                <b>{c.label}</b>
                <br />
                {why ? (
                  <span className="small">{why}</span>
                ) : (
                  <TextChips text={c.effect(game, civ, ctx)} />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
