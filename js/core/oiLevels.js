// js/core/oiLevels.js: the ONE list of a market's option levels (layer 1, served inside the open-interest dataset as data.markets[KEY].levels).
//
// 2026-12-29: Option lines, the Pair card, the live gamma chart and the Chart tab each picked and named their own levels from the same book. This picks them once: the
// headline four (the whole-book gamma sign change, the main expiry's call wall, put wall and max pain), then the list every option export already reads
// (js/oiConfluence.js oiStoreToLevels), each with the book it came from. The names are js/optionLevels.js. Nothing stored changes. Tested in js/core/oiLevels.test.mjs.
import { oiStoreToLevels } from '../oiConfluence.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const sig = v => (fin(v) ? +v.toPrecision(9) : null);
/**
 * The market's option levels, from its stored book with each expiry already on its own future (js/oi.js oiPlacedByFuture).
 * gamma = the one gamma state (its switchPrice is the whole-book sign change). futOf(price, book) = the exchange price of a level read from that book, or null.
 * -> [{ kind, book, code, dte, price, strike, tier, oi, headline }], the headline four first. The dates (settlement day, price time) are the market's own oiAsOf / basisAt.
 */
export function levelListOf(inst, { gamma = null, futOf = null } = {}) {
  if (!inst || typeof inst !== 'object') return [];
  const mainDte = fin(inst.dte) ? inst.dte : null, code = inst.primaryExpiry?.code ?? null, day = inst.dayExpiry && typeof inst.dayExpiry === 'object' ? inst.dayExpiry : null;
  const out = [], seen = new Set(), oiAt = (list, p) => (Array.isArray(list) ? list : []).find(w => w?.strike === p);
  const add = (kind, book, price, x = {}) => {
    if (!(fin(price) && price > 0)) return; const k = `${kind}|${book}|${(+price).toPrecision(9)}`; if (seen.has(k)) return; seen.add(k);
    // the exchange's own strike: a listed strike is a round number, so what the shift leaves in the seventh digit is dropped
    const f = kind === 'gamma_switch' || /flip$|cluster/.test(kind) ? null : futOf?.(price, book);
    out.push({ kind, book, code: book === 'main' ? code : null, dte: book === 'main' ? mainDte : book === 'day' ? (fin(day?.dte) ? day.dte : null) : null, price: sig(price), strike: fin(f) ? +f.toPrecision(5) : null, tier: x.tier ?? null, oi: x.oi ?? null, headline: !!x.headline });
  };
  const wall = (kind, book, price, list, headline) => { const w = oiAt(list, price); add(kind, book, price, { tier: w?.tier ?? null, oi: w?.oi ?? null, headline }); };
  if (gamma?.state) add('gamma_switch', 'whole', gamma.switchPrice, { headline: true });
  wall('call_wall', 'main', inst.callWall, inst.callWalls, true); wall('put_wall', 'main', inst.putWall, inst.putWalls, true);
  add('max_pain', 'main', inst.maxPain, { headline: true });
  // the rest is the list every option panel and export already reads (js/oiConfluence.js), so there is one selection rule. It tags a level with days only when there is a
  // second, nearer book; a level tagged with that book's own list is the day book's (both can carry one day count, so the day book is told by what it holds)
  const n0 = day ? oiStoreToLevels({ ...inst, dayExpiry: null }).length : Infinity;
  // the largest gamma strike: the shared list looks for a per-strike gamma the profile rows do not carry, and so returned the first strike 10% under the price on every market
  // (gold 3200, EUR/USD 0.9868, NQ 25064, S&P 6672, found 2026-12-30). Read here from the rows' own net gamma; the shared list feeds recorded engines and is left as it is.
  const big = (inst.gexProfile ?? []).filter(g => fin(g?.netGex) && fin(g?.strike) && fin(inst.spot) && Math.abs(g.strike / inst.spot - 1) <= 0.10).reduce((a, g) => (!a || Math.abs(g.netGex) > Math.abs(a.netGex) ? g : a), null);
  oiStoreToLevels(inst).forEach((l, i) => {
    if (l.type === 'hvl') { if (i < n0 && big?.netGex) add('hvl', 'main', big.strike); return; }
     const book = i < n0 ? (l.type === 'oi_volume' ? 'all' : 'main') : 'day';
    if (/_wall$/.test(l.type)) { const w = oiAt(book === 'day' ? day?.[l.type === 'call_wall' ? 'callWalls' : 'putWalls'] : inst[l.type === 'call_wall' ? 'callWalls' : 'putWalls'], l.price); add(l.type, book, l.price, { tier: l.tier ?? null, oi: w?.oi ?? null }); }
    else add(l.type, book, l.price); });
  return out;
}
