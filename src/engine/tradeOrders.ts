/**
 * Standing trade orders: the player says what to keep and what to let go, and short deals are
 * struck for them as the turn ends. "Keep at least 40 coal" buys from whoever will sell, within
 * a gold-a-turn limit, whenever the store is below 40 and no purchase of coal is running. "Sell
 * leather above 30" sells the surplus to the best bidder whenever the store is above 30 and no
 * sale of leather is running. Each deal runs ORDER_TURNS turns under the usual rules (an
 * undelivered turn breaks it); an order never changes a deal already made, and nothing is struck
 * with a people at war with you.
 */
import { GOODS } from '../data/goods.ts';
import { bestPrice, capitalOf, evaluateOffer, executeOffer, ledgerOf } from './diplomacy.ts';
import { marketStock } from './economy.ts';
import { atWar } from './game.ts';
import type { Civ, GameState, Offer, TradeOrder } from './types.ts';

/** turns each deal struck by an order runs */
export const ORDER_TURNS = 10;
/** at most this many orders at once */
export const MAX_ORDERS = 8;

export const ordersOf = (civ: Civ) => civ.tradeOrders ?? [];

/** What an order does and when it stops, in a line. */
export function orderText(o: TradeOrder): string {
  const g = GOODS[o.good]?.name ?? o.good;
  return o.kind === 'keep'
    ? `Keep at least ${o.level} ${g}: buys when below, up to ${o.maxGold} gold a turn. Stops buying once the store is back to ${o.level}.`
    : `Sell ${g} above ${o.level}: sells the surplus to the best bidder. Stops selling once the store is down to ${o.level}.`;
}

export function addOrder(
  s: GameState,
  civId: number,
  o: Omit<TradeOrder, 'id'>,
): { ok: boolean; msg: string } {
  const civ = s.civs[civId];
  if (!GOODS[o.good]) return { ok: false, msg: 'No such good.' };
  if (!(o.level >= 0)) return { ok: false, msg: 'Give a level.' };
  if (ordersOf(civ).length >= MAX_ORDERS)
    return { ok: false, msg: `At most ${MAX_ORDERS} orders.` };
  if (ordersOf(civ).some(x => x.good === o.good && x.kind === o.kind))
    return { ok: false, msg: 'There is already such an order for that good.' };
  const clash = ordersOf(civ).find(x => x.good === o.good && x.kind !== o.kind);
  if (clash && (o.kind === 'keep' ? o.level > clash.level : o.level < clash.level))
    return { ok: false, msg: 'It would buy and sell the same goods: sell above what you keep.' };
  civ.tradeOrders ??= [];
  const id = Math.max(0, ...civ.tradeOrders.map(x => x.id)) + 1;
  civ.tradeOrders.push({ ...o, id, maxGold: Math.max(0, Math.floor(o.maxGold ?? 0)) });
  return { ok: true, msg: orderText({ ...o, id }) };
}

export function removeOrder(s: GameState, civId: number, id: number): { ok: boolean; msg: string } {
  const civ = s.civs[civId];
  const o = ordersOf(civ).find(x => x.id === id);
  if (!o) return { ok: false, msg: 'No such order.' };
  civ.tradeOrders = ordersOf(civ).filter(x => x !== o);
  return { ok: true, msg: 'Order cancelled. Deals already made run on.' };
}

/** Is a deal of this good, this way, running for the people? */
function running(s: GameState, civId: number, good: string, buying: boolean): boolean {
  return s.treaties.some(t => {
    if (t.kind !== 'trade' || (t.until !== -1 && t.until < s.turn)) return false;
    const mine = t.a === civId ? t.aGives : t.b === civId ? t.bGives : undefined;
    const theirs = t.a === civId ? t.bGives : t.b === civId ? t.aGives : undefined;
    if (!mine && !theirs) return false;
    return buying ? !!theirs?.goodsPerTurn?.[good] : !!mine?.goodsPerTurn?.[good];
  });
}

/** The least gold a turn `seller` takes for `n` of a good a turn, or null above `cap`. */
export function askPrice(
  s: GameState,
  buyer: number,
  seller: number,
  good: string,
  n: number,
  cap: number,
): number | null {
  const offer = (gold: number): Offer => ({
    give: { goldPerTurn: gold },
    get: { goodsPerTurn: { [good]: n } },
    turns: ORDER_TURNS,
  });
  if (!evaluateOffer(s, buyer, seller, offer(cap)).accept) return null;
  let lo = -1,
    hi = cap;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (evaluateOffer(s, buyer, seller, offer(mid)).accept) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** As the player's turn ends: strike the deals the orders call for. */
export function tradeOrderTurn(s: GameState, civ: Civ): string[] {
  const out: string[] = [];
  const orders = ordersOf(civ);
  if (!orders.length) return out;
  const cap = capitalOf(s, civ.id);
  if (!cap) return out;
  const ledger = ledgerOf(s, civ.id);
  const partners = s.civs.filter(
    c => c.alive && c.id !== civ.id && civ.met.includes(c.id) && !atWar(s, civ.id, c.id),
  );
  for (const o of orders) {
    const line = ledger[o.good];
    const stock = line?.stock ?? 0;
    const name = GOODS[o.good]?.name ?? o.good;
    o.note = undefined;
    if (o.kind === 'sell') {
      if (stock <= o.level || running(s, civ.id, o.good, false)) continue;
      // what can go a turn without dropping below the level over the deal
      const spare = Math.floor((stock - o.level) / ORDER_TURNS + Math.max(0, line?.net ?? 0));
      const n = Math.min(spare, Math.floor(marketStock(s, cap)[o.good] ?? 0));
      if (n < 1) continue;
      const bid = partners
        .map(p => ({ p, gold: bestPrice(s, civ.id, p.id, o.good, n) }))
        .sort((a, b) => b.gold - a.gold)[0];
      if (!bid || bid.gold <= 0) {
        o.note = 'No buyer pays anything for it now.';
        continue;
      }
      const deal: Offer = {
        give: { goodsPerTurn: { [o.good]: n } },
        get: { goldPerTurn: bid.gold },
        turns: ORDER_TURNS,
      };
      if (!evaluateOffer(s, civ.id, bid.p.id, deal).accept) continue;
      executeOffer(s, civ.id, bid.p.id, deal);
      out.push(
        `Standing order: ${n} ${name} a turn sold to the ${bid.p.name} for ${bid.gold} gold a turn (${ORDER_TURNS} turns).`,
      );
    } else {
      if (stock >= o.level || running(s, civ.id, o.good, true)) continue;
      const n = Math.max(
        1,
        Math.ceil((o.level - stock) / ORDER_TURNS + Math.max(0, -(line?.net ?? 0))),
      );
      const asks = partners
        .map(p => ({
          p,
          gold: askPrice(s, civ.id, p.id, o.good, n, Math.min(o.maxGold, civ.gold)),
        }))
        .filter((x): x is { p: Civ; gold: number } => x.gold !== null)
        .sort((a, b) => a.gold - b.gold);
      const ask = asks[0];
      if (!ask) {
        o.note = `Nobody sells ${n} a turn within ${o.maxGold} gold a turn.`;
        continue;
      }
      const deal: Offer = {
        give: { goldPerTurn: ask.gold },
        get: { goodsPerTurn: { [o.good]: n } },
        turns: ORDER_TURNS,
      };
      executeOffer(s, civ.id, ask.p.id, deal);
      out.push(
        `Standing order: ${n} ${name} a turn bought from the ${ask.p.name} for ${ask.gold} gold a turn (${ORDER_TURNS} turns).`,
      );
    }
  }
  return out;
}
