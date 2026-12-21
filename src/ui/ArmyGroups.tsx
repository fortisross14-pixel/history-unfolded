import {
  disbandGroup,
  groupRefitPreview,
  groupsOf,
  setGroupDesign,
  setGroupOrder,
} from '../engine/armyGroups.ts';
import type { Result } from '../engine/game.ts';
import type { GameState } from '../engine/types.ts';

/**
 * The player's army groups, on the Military list: each with its standing order (gather at or
 * defend one of your settlements), the design it is kept equipped as, what that refit costs now
 * and which armies it cannot reach, and a button to disband it.
 */
export function ArmyGroups({
  game,
  civId,
  onAct,
}: {
  game: GameState;
  civId: number;
  onAct: (r: Result) => void;
}) {
  const civ = game.civs[civId];
  const groups = groupsOf(civ);
  if (!groups.length) return null;
  const towns = game.cities.filter(c => c.civId === civId).sort((a, b) => b.pop - a.pop);
  const placeName = (hex: number) =>
    game.cities.find(c => c.hex === hex)?.name ?? 'a place in the field';
  return (
    <div className="army-groups">
      {groups.map(g => {
        const order = g.order ? `${g.order.kind}:${g.order.hex}` : '';
        const pre = g.designId !== undefined ? groupRefitPreview(game, civId, g.id) : null;
        const cost = pre
          ? Object.entries(pre.cost)
              .map(([k, n]) => `${n} ${k}`)
              .join(', ')
          : '';
        return (
          <section key={g.id} className="army-group">
            <header>
              <b>{g.name}</b>{' '}
              <span className="muted small">
                {g.members.length} armies
                {g.order &&
                  ` · ${g.order.kind === 'gather' ? (g.order.reached ? 'gathered at' : 'gathering at') : 'defending'} ${placeName(g.order.hex)}`}
              </span>
              <button
                className="small"
                onClick={() => onAct(disbandGroup(game, civId, g.id))}
                aria-label={`Disband ${g.name}`}
              >
                Disband
              </button>
            </header>
            <div className="row">
              <label className="field">
                <span>Order</span>
                <select
                  value={order}
                  onChange={e => {
                    const v = e.target.value;
                    if (!v) return onAct(setGroupOrder(game, civId, g.id, null));
                    const [kind, hex] = v.split(':');
                    onAct(
                      setGroupOrder(game, civId, g.id, kind as 'gather' | 'defend', Number(hex)),
                    );
                  }}
                >
                  <option value="">No order</option>
                  {g.order && !towns.some(c => c.hex === g.order!.hex) && (
                    <option value={order}>Keep: {placeName(g.order.hex)}</option>
                  )}
                  {towns.map(c => (
                    <option key={`d${c.id}`} value={`defend:${c.hex}`}>
                      Defend {c.name}
                    </option>
                  ))}
                  {towns.map(c => (
                    <option key={`g${c.id}`} value={`gather:${c.hex}`}>
                      Gather at {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Keep equipped as</span>
                <select
                  value={g.designId ?? ''}
                  onChange={e =>
                    onAct(
                      setGroupDesign(
                        game,
                        civId,
                        g.id,
                        e.target.value === '' ? null : Number(e.target.value),
                      ),
                    )
                  }
                >
                  <option value="">Their own gear</option>
                  {civ.designs
                    .filter(d => !d.naval)
                    .map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            {pre && (pre.ready > 0 || pre.excluded.length > 0) && (
              <p className="small muted">
                Next refit: {pre.ready} {pre.ready === 1 ? 'army' : 'armies'}
                {cost ? `, ${cost}` : ''}
                {pre.excluded.length > 0 &&
                  ` · not now: ${pre.excluded.map(x => `${x.name} (${x.why})`).join('; ')}`}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
