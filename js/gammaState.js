// js/gammaState.js: THE gamma state of a market now. One definition for the whole site; js/core/oi.js puts it on every market of the core oi dataset.
//
// WHY (2026-12-23): four definitions disagreed on one screen (on 2026-12-22 the Nasdaq read PIN, PIN, "speeds" and BREAKOUT): the primary expiry alone
// (/api/oi-today), the stored full book (/api/core/oi), a cash-index book SPX+SPY / NDX+QQQ re-priced (/api/hedging-summary) and the OI Profile's strongest
// expiry (/api/sr-zones).
//
// THE DEFINITION: net dealer gamma (dealers long calls, short puts) summed over EVERY CME-listed expiry still trading in the last capture, each contract at
// its own expiry's implied vol, evaluated at the last price the store holds. Above zero = long gamma, below = short.
// WHY THIS ONE: the only validated result about the sign (gex-range-es, S&P 500, range size only) was measured on the CME-listed book summed across its
// expiries (45 days and under), not on one expiry and not on the cash-index chains. It covers every market we show from one source on one clock, and it can be
// re-evaluated at a new price. Difference from the test, said on screen: the test had quarterly options only; the capture adds the weeklies.
//
// WHY IT IS COMPUTED HERE and not copied from the stored fullBook.regime: (1) that is the sign at the CAPTURE price, undated; the price moves; (2) for the
// inverted futures (USD/JPY, USD/CAD, USD/CHF) js/oi.js builds fullBook without turning calls and puts into pair terms, so its sign is reversed
// (checked 2026-12-23: same switch prices, opposite signs). oiBookLegs turns them. The stored fields are not touched: their other readers keep them.
import { oiBookLegs } from './oi.js';
import { fullBookGex } from './fullBookGex.js';
import { bookAt } from './hedgingScenario.js';
import { bookExpiry, isExpired, dteOf, londonDate } from './optionExpiry.js';
import { gammaEvidenceOf } from './gammaWords.js';

export const GAMMA_ID = 'cme-listed-book-1';
export const BASIS_JUMP = 0.03;   // a switch price that moved more than 3% of price since the capture means the futures leg changed contract
const fin = Number.isFinite;

const none = (why, extra = {}) => ({ definition: GAMMA_ID, state: null, why, price: null, priceAt: null, bookDay: null, capturedAt: null, switchPrice: null, ...extra });

/** e = one stored OI entry; key = its store key. price / priceAt: evaluate at another price than the store's (the same definition). Never throws. */
export function gammaStateOf(key, e, { now = Date.now(), price = null, priceAt = null } = {}) {
  const at = { price: fin(price) ? price : fin(e?.spot) ? e.spot : null, priceAt: fin(price) ? priceAt : [e?.basisAt, e?.basisAtMs, e?.savedAtMs].find(fin) ?? null,
    bookDay: e?.oiAsOf ?? null, capturedAt: fin(e?.savedAtMs) ? e.savedAtMs : null };
  try {
    if (!e?.rawOI) return none('no strike-by-expiry book was captured', at);
    if (!(at.price > 0)) return none('no price held', at);
    const b = oiBookLegs({ ...e, pair: e.pair || key }), cap = at.capturedAt ? londonDate(at.capturedAt) : null, today = londonDate(now);
    const all = b?.legs ?? [];
    const legs = all.flatMap(l => { const x = cap && fin(l.dte) ? bookExpiry(cap, l.dte, l.code) : null; return !x ? [l] : isExpired(x, key, now, l.code) ? [] : [{ ...l, dte: Math.max(0, dteOf(today, x)) }]; });
    at.bookOI = legs.reduce((a, l) => ({ calls: a.calls + l.calls.reduce((s, x) => s + (x > 0 ? x : 0), 0), puts: a.puts + l.puts.reduce((s, x) => s + (x > 0 ? x : 0), 0), expiries: a.expiries + 1 }), { calls: 0, puts: 0, expiries: 0 });   // the whole book, both sides
    if (legs.length < 2) return none(all.length < 2 ? 'the captured book has fewer than two expiries' : 'the captured expiries have stopped trading', at);
    const f = fullBookGex(legs, at.price, { mult: b.mult, flatSigma: b.flat });
    if (!f || !f.gex) return none('the book holds no gamma at this price', at);
    const state = f.gex > 0 ? 'long' : 'short', sg = e.fullBook?.gex;
    const atCapture = fin(sg) && sg !== 0 ? ((e.cpSwapped ? -sg : sg) > 0 ? 'long' : 'short') : null;
    const moved = fin(f.flip) && fin(e.fullBook?.flip) ? Math.abs(f.flip - e.fullBook.flip) / at.price : 0;
    if (atCapture && atCapture !== state && moved > BASIS_JUMP) return none('the futures price behind the strikes has changed contract since the capture, so the strikes cannot be placed against the price', at);
    const contracts = [];
    for (const l of legs) { const T = Math.max(1, l.dte ?? 14) / 365, iv = l.sigma > 0 ? l.sigma : b.flat;
      l.strikes.forEach((K, i) => { if (!(K > 0)) return; if (l.calls[i] > 0) contracts.push({ K, T, cp: 'C', oi: l.calls[i], iv }); if (l.puts[i] > 0) contracts.push({ K, T, cp: 'P', oi: l.puts[i], iv }); }); }
    const d0 = bookAt(contracts, at.price).delta, hedge = k => Math.round(-(bookAt(contracts, at.price * k).delta - d0));
    const ev = gammaEvidenceOf(key);
    return { definition: GAMMA_ID, state, why: null, ...at, switchPrice: f.flip, atCapture, changedSinceCapture: !!atCapture && atCapture !== state,
      hedge1pct: { up: hedge(1.01), down: hedge(0.99), unit: 'futures contracts' },   // + = dealers buy, − = dealers sell, to stay hedged after a 1% move (the assumption's upper limit)
      book: { source: 'CME-listed options', expiries: legs.length, contracts: f.nContracts, longestDte: Math.max(...legs.map(l => l.dte ?? 0)), volSource: b.pts?.length ? 'implied vol per expiry' : 'flat vol' },
      assumption: 'dealers long calls, short puts', evidence: { id: ev.id, verdict: ev.verdict, word: ev.word, line: ev.line, quote: ev.quote } };
  } catch (err) { return none(`the book could not be read (${String(err?.message ?? err).slice(0, 80)})`, at); }
}
