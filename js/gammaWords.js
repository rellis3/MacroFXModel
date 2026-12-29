// js/gammaWords.js: how the ONE gamma state (js/gammaState.js, served in /api/core/oi data.markets[KEY].gamma) is said on every screen.
//
// Positional words only: "dealers estimated long gamma at this price". Never an effect word (calms, speeds up, pin, breakout, fade, follow): trading the
// state tested NULL (gamma-regime-trades, gamma-regime-trades-fx, hedge-flow, wall-placebo in js/deskEvidence.js). The one exception is the S&P 500, where the
// tested range statement (gex-range-es) may be quoted: range size only, no direction. Pure, no imports: pages, the terminal and the server share it.
const fin = Number.isFinite;

/** Said once per page, beside the first gamma state on it. */
export const DEALER_ASSUMPTION = 'Who holds the options is not published: this assumes dealers own the calls and have sold the puts. If they do not, the sign is wrong.';
export const GAMMA_DEFINITION = 'Gamma state: the sign of net dealer gamma summed over every CME-listed expiry still trading in the last captured settlement, each contract weighted by its own gamma, evaluated at the price shown.';

/** What our tests say about the state, by market kind. `quote` is the only effect statement any screen may print. */
// 2026-12-28: `line` is printed to the reader, so it carries no Evidence Book id in its words ("(gex-range-gold)" reached the page); the id is the `id` field, for hovers and links.
export const GAMMA_EVIDENCE = {
  spx: { id: 'gex-range-es', verdict: 'validated', word: 'TESTED · range size only', quote: 'On the S&P 500, days after a short-gamma reading had a wider high-to-low range than days after a long-gamma one (not a direction).',
    line: 'Tested on the S&P 500: range size only, no direction, and options prices already carry most of it. The test used the CME quarterly options at a New York close; this is the CME-listed book with its weekly expiries added.' },
  nq: { id: 'gex-range', verdict: 'underpowered', word: 'TOO FEW DATA', quote: null, line: 'The same range test on the Nasdaq was too uncertain to call: positioning only.' },
  gold: { id: 'gex-range-gold', verdict: 'underpowered', word: 'TOO FEW DATA', quote: null, line: 'The range test on gold was too uncertain to call: positioning only.' },
  fx: { id: 'gamma-regime-trades-fx', verdict: 'null', word: 'NO EFFECT FOUND', quote: null, line: 'In FX no effect was found, and most currency hedging is over the counter, outside this book: positioning only.' },
  other: { id: null, verdict: 'untested', word: 'UNTESTED', quote: null, line: 'Not tested on this market: positioning only.' },
};
/** key: a store key ('SPX500_USD', 'EUR/USD') or a terminal id ('NQ', 'EURUSD'). */
export function gammaEvidenceOf(key) {
  const k = String(key ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^(SPX500|US500|ES$)/.test(k)) return GAMMA_EVIDENCE.spx;
  if (/^(NAS100|NQ$)/.test(k)) return GAMMA_EVIDENCE.nq;
  if (/^(XAUUSD|GOLD)/.test(k)) return GAMMA_EVIDENCE.gold;
  return /^(EUR|GBP|USD|AUD|NZD|JPY|CAD|CHF)(EUR|GBP|USD|AUD|NZD|JPY|CAD|CHF)$/.test(k) ? GAMMA_EVIDENCE.fx : GAMMA_EVIDENCE.other;
}

const dpOf = p => (Math.abs(p) >= 1000 ? 1 : Math.abs(p) >= 100 ? 2 : Math.abs(p) < 10 ? 4 : 2);
export const gammaPx = (p, ref = p) => (fin(p) ? (+p).toFixed(dpOf(fin(ref) ? ref : p)) : '–');
const FMT = { t: new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }), d: new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' }), day: new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }) };
export const londonTime = ms => (fin(ms) ? FMT.t.format(ms) : '–');
const stamp = ms => (fin(ms) ? `${FMT.d.format(ms)} ${FMT.t.format(ms)}` : 'an unknown time');

/** 'long gamma' | 'short gamma' | 'no read'. */
export const gammaShort = g => (g?.state === 'long' ? 'long gamma' : g?.state === 'short' ? 'short gamma' : 'no read');
/** "dealers estimated long gamma at 7,334.2" (or why there is no read). */
export function gammaLine(g) {
  if (g?.state !== 'long' && g?.state !== 'short') return `no gamma read${g?.why ? `: ${g.why}` : ''}`;
  return `dealers estimated ${g.state} gamma at ${gammaPx(g.price)}`;
}
/** Both times: which settlement the book is, and when the price it is evaluated at was read. */
export function gammaTimes(g) {
  if (!g) return '';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(g.bookDay ?? '')) ? FMT.day.format(Date.parse(`${g.bookDay}T12:00:00Z`)) : null;
  return `CME book: ${day ? `${day} settlement` : 'settlement day unknown'}, captured ${stamp(g.capturedAt)}; price read ${stamp(g.priceAt)} London`;
}
/** Where the sign changes, and whether it has since the capture. */
export function gammaSwitch(g) {
  if (!fin(g?.switchPrice) || !fin(g?.price) || !g.price) return '';
  const d = (g.switchPrice / g.price - 1) * 100;
  return `the sign changes at ${gammaPx(g.switchPrice, g.price)} (${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}%${Math.abs(d) < 0.1 ? ', so close that the sign can change on a small move' : ''})`;
}
export const gammaMoved = g => (g?.changedSinceCapture ? `It read ${g.atCapture} gamma at the capture price; the price has crossed the switch since.` : '');
export const gammaCode = g => (g?.state === 'long' ? 'PIN' : g?.state === 'short' ? 'BREAKOUT' : null);   // the old machine codes, for readers that still branch on them; never printed
