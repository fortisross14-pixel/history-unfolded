import { useState } from 'react';
import { GOODS } from '../data/goods.ts';
import { addOrder, MAX_ORDERS, ordersOf, orderText, removeOrder } from '../engine/tradeOrders.ts';
import type { GameState } from '../engine/types.ts';
import { Emblem, GoodIcon, InfoButton } from './bits.tsx';

/**
 * Standing trade orders on the Goods screen: what each does and when it stops, why nothing was
 * struck last turn, a cancel button, and a short form to add one.
 */
export function TradeOrders({
  game,
  civId,
  goods,
  onAct,
}: {
  game: GameState;
  civId: number;
  goods: string[];
  onAct: (r: { ok: boolean; msg: string }) => void;
}) {
  const orders = ordersOf(game.civs[civId]);
  const [good, setGood] = useState(goods[0] ?? 'wood');
  const [kind, setKind] = useState<'keep' | 'sell'>('sell');
  const [level, setLevel] = useState(30);
  const [maxGold, setMaxGold] = useState(10);
  return (
    <section className="trade-orders">
      <h3 className="dc-h">
        <Emblem k="icon/trade-order" size={24} /> Standing orders{' '}
        <InfoButton label="About standing orders">
          As each turn ends, a 10-turn deal is struck for an order whenever none for that good is
          running: buying from the cheapest seller up to your limit, or selling to the best bidder.
          Deals already made run on when you cancel an order.
        </InfoButton>
      </h3>
      {orders.map(o => (
        <div key={o.id} className="order-row">
          <GoodIcon id={o.good} />
          <span className="small">
            {orderText(o)}
            {o.note && <span className="muted"> {o.note}</span>}
          </span>
          <button className="small" onClick={() => onAct(removeOrder(game, civId, o.id))}>
            Cancel
          </button>
        </div>
      ))}
      {orders.length < MAX_ORDERS && (
        <div className="row order-form">
          <select
            value={kind}
            aria-label="Order"
            onChange={e => setKind(e.target.value as 'keep' | 'sell')}
          >
            <option value="sell">Sell above</option>
            <option value="keep">Keep at least</option>
          </select>
          <input
            type="number"
            min={0}
            value={level}
            aria-label="Level"
            onChange={e => setLevel(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
          />
          <select value={good} aria-label="Good" onChange={e => setGood(e.target.value)}>
            {goods.map(g => (
              <option key={g} value={g}>
                {GOODS[g]?.name ?? g}
              </option>
            ))}
          </select>
          {kind === 'keep' && (
            <label className="small">
              up to{' '}
              <input
                type="number"
                min={0}
                value={maxGold}
                aria-label="Most gold a turn"
                onChange={e => setMaxGold(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              />{' '}
              gold a turn
            </label>
          )}
          <button onClick={() => onAct(addOrder(game, civId, { good, kind, level, maxGold }))}>
            Add order
          </button>
        </div>
      )}
    </section>
  );
}
