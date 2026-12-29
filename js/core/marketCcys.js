// js/core/marketCcys.js: CORE BRAIN, shared. Which currencies a market answers to, and which currency a calendar row belongs to. One rule for the live layer, the Pair page and the
// morning sheet (moved here unchanged from js/terminal/liveLayer.js, 2026-12-29, so the server can use it too). Pure. Tested in js/core/morningSheet.test.mjs.
const IDX_CCY = { NQ: 'USD', SPX500: 'USD', US30: 'USD', US2000: 'USD', DE30: 'EUR', UK100: 'GBP' };
/** The currencies a market answers to, for its events: an FX pair's two legs, an index's home currency, the dollar for commodities. */
export function ccysOf(n) {
  const m = /^([A-Z]{3})([A-Z]{3})$/.exec(String(n ?? ''));
  if (m && ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'].includes(m[1])) return [m[1], m[2]];
  return [IDX_CCY[n] ?? 'USD'];
}
/** The currency a calendar row belongs to. The rows carry a country ("US"), the markets a currency ("USD"): matched on the country alone, the FOMC minutes
 *  33 hours away read "none in 48h" on the Silver row (2026-12-29) while the Releases card and the Silver card both named them. */
export const evCcy = e => e?.ccy ?? ({ US: 'USD', EU: 'EUR', EZ: 'EUR', DE: 'EUR', FR: 'EUR', UK: 'GBP', GB: 'GBP', JP: 'JPY', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF', CN: 'CNY' })[e?.country] ?? e?.country ?? null;
