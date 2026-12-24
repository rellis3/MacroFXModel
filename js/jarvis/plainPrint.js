// js/jarvis/plainPrint.js: the last pass over a printed text. The core's lines are notes ("NQ 2.57 percent", "USD policy rate 4.125% (2026-12-23), priced: plus 22.5 basis
// points at the 2027-01-27 meeting") and on 24 December 2026 the Letter's Editor copied them straight into print. Market codes become names and ISO dates become days; no figure
// is touched. Pure. Tested in js/jarvis/helixOneAnswer.test.mjs.
import { spokenName, plainMarket, plainCurrency } from '../terminal/jarvisNames.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CODES = ['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100', 'GOLD', 'SILVER', 'COPPER', 'PLATINUM', 'PALLADIUM', 'WTI', 'BRENT', 'NATGAS', 'SOYBEAN', 'WHEAT', 'CORN', 'SUGAR', 'BTCUSD'];
const PLACE = { USD: 'US', EUR: 'euro-area', GBP: 'UK', JPY: 'Japanese', CHF: 'Swiss', AUD: 'Australian', NZD: 'New Zealand', CAD: 'Canadian' }, C = Object.keys(PLACE).join('|');
const OWN = { WTI: 'WTI crude', US30: 'Dow', US2000: 'Russell 2000', NATGAS: 'natural gas' }, PROPER = /^(?:NQ|SPX500|US30|US2000|DE30|UK100|WTI|BRENT|BTCUSD)$/;
const codeName = k => OWN[k] ?? (PROPER.test(k) ? plainMarket(k) : plainMarket(k).toLowerCase());
const CODE_RX = new RegExp(`\\b(${CODES.join('|')})\\b(?! crude)`, 'g'), PAIR_RX = new RegExp(`\\b(${C})\\/?(${C})\\b`, 'g'), RATE_RX = new RegExp(`\\b(?:the )?(${C}) (policy rate|2-year|10-year)`, 'gi');
const pairName = (a, b) => (['AUD', 'NZD', 'CAD'].some(x => x === a || x === b) ? spokenName(a + b).replace(/^the /, '') : `${plainCurrency(a)}-${plainCurrency(b)}`);

/** One text for print. date = the edition's own day (YYYY-MM-DD): a date in another year keeps its year. */
export function plainPrint(t, date = null) {
  if (typeof t !== 'string' || !t) return t;
  const year = String(date ?? '').slice(0, 4);
  const out = t.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m, y, mo, d) => (MONTHS[+mo - 1] ? `${+d} ${MONTHS[+mo - 1]}${year && y !== year ? ` ${y}` : ''}` : m))
    .replace(RATE_RX, (m, c, w) => (c === c.toUpperCase() ? `the ${PLACE[c]} ${w}` : m)).replace(/(%|percent|\)), priced: /g, '$1, with markets pricing ')
    .replace(PAIR_RX, (m, a, b) => (a === b ? m : pairName(a, b))).replace(CODE_RX, (m, k) => codeName(k));
  return out === t ? t : out.replace(/(^|[.!?]\s+)([a-z])/g, (m, p, c) => p + c.toUpperCase());
}
