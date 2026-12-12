// js/terminal/jarvisNames.js: one source of truth for how Jarvis says a market. Pure apart from the saved NAMES/CODES preference.
// DISPLAY ONLY: keys stay the internal ids; only the text a person reads or hears changes.
const CCY = { EUR: 'Euro', USD: 'Dollar', GBP: 'Pound', JPY: 'Yen', AUD: 'Aussie', NZD: 'Kiwi', CAD: 'Loonie', CHF: 'Franc', NOK: 'Krone', SEK: 'Krona', CNH: 'Yuan', ZAR: 'Rand' };
const LONG = { CHF: 'Swiss franc' };
/** Plain words for the non-pair markets: [long, short, spoken]. */
const FIXED = {
  NQ: ['Nasdaq', 'Nasdaq', 'Nasdaq'], SPX500: ['S&P 500', 'S&P', 'the S and P'], US30: ['Dow', 'Dow', 'the Dow'], US2000: ['Russell 2000', 'Russell', 'the Russell'], DE30: ['DAX', 'DAX', 'the DAX'], UK100: ['FTSE 100', 'FTSE', 'the FTSE'],
  GOLD: ['Gold', 'Gold', 'gold'], SILVER: ['Silver', 'Silver', 'silver'], COPPER: ['Copper', 'Copper', 'copper'], PLATINUM: ['Platinum', 'Platinum', 'platinum'], PALLADIUM: ['Palladium', 'Palladium', 'palladium'],
  WTI: ['Crude (WTI)', 'Crude', 'W T I crude'], BRENT: ['Brent', 'Brent', 'Brent'], NATGAS: ['Nat gas', 'Gas', 'natural gas'], SOYBEAN: ['Soybeans', 'Soy', 'soybeans'], WHEAT: ['Wheat', 'Wheat', 'wheat'], CORN: ['Corn', 'Corn', 'corn'], SUGAR: ['Sugar', 'Sugar', 'sugar'], BTCUSD: ['Bitcoin', 'Bitcoin', 'Bitcoin'],
};
const KEY = 'jarvis.nameStyle';
let style = null;
/** 'names' (default) or 'codes'. */
export function getNameStyle() {
  if (style) return style;
  try { const v = globalThis.localStorage?.getItem(KEY); style = v === 'codes' ? 'codes' : 'names'; } catch { style = 'names'; }
  return style;
}
export function setNameStyle(s) { style = s === 'codes' ? 'codes' : 'names'; try { globalThis.localStorage?.setItem(KEY, style); } catch { /* storage blocked */ } return style; }
/** A lone currency in words: EUR -> Euro. Unknown codes pass through. Honours the CODES switch. */
export function currencyName(code, { short } = {}) {
  if (getNameStyle() === 'codes') return code;
  return (!short && LONG[code]) || CCY[code] || code;
}
const isPair = k => typeof k === 'string' && /^[A-Z]{6}$/.test(k) && CCY[k.slice(0, 3)] && CCY[k.slice(3)] && k !== 'BTCUSD';
/** A market for display. names: "Euro / Dollar", "Nasdaq". codes: "EUR/USD", "NQ". short: tighter (no spaces round the slash, shorter index words). Unknown keys pass through. */
export function marketName(key, { short } = {}) {
  if (typeof key !== 'string') return key;
  const codes = getNameStyle() === 'codes';
  if (isPair(key)) {
    const a = key.slice(0, 3), b = key.slice(3);
    if (codes) return `${a}/${b}`;
    return short ? `${CCY[a]}/${CCY[b]}` : `${CCY[a]} / ${CCY[b]}`;
  }
  if (codes) return key;
  const f = FIXED[key];
  return f ? (short ? f[1] : f[0]) : key;
}
// PLAIN ENGLISH for the voice (owner 2026-12-12: the programmes are for friends who are not traders; "Dollar Loonie" and "Euro Kiwi" are trader slang).
// "the dollar against the Canadian dollar": the first currency is the one that rose or fell, so "jumped" keeps its meaning. A pair of two dollars says "US dollar".
const PLAIN = { EUR: 'euro', USD: 'dollar', GBP: 'pound', JPY: 'yen', AUD: 'Australian dollar', NZD: 'New Zealand dollar', CAD: 'Canadian dollar', CHF: 'Swiss franc', NOK: 'Norwegian krone', SEK: 'Swedish krona', CNH: 'Chinese yuan', ZAR: 'South African rand' };
const DOLLARS = new Set(['AUD', 'NZD', 'CAD']);
/** A lone currency for the voice and for readers: AUD -> "Australian dollar"; USD beside another dollar -> "US dollar". */
export function plainCurrency(code, other = null) { return code === 'USD' && DOLLARS.has(other) ? 'US dollar' : PLAIN[code] ?? code; }
/** Words for the voice: "the euro against the dollar", "Nasdaq". Always plain names, whatever the display switch says. */
export function spokenName(key) {
  if (isPair(key)) { const a = key.slice(0, 3), b = key.slice(3); return `the ${plainCurrency(a, b)} against the ${plainCurrency(b, a)}`; }
  return FIXED[key]?.[2] ?? (PLAIN[key] ? `the ${PLAIN[key]}` : key);
}
const WRIT = { AUD: 'Aus dollar', NZD: 'NZ dollar', CAD: 'Can dollar' };      // written, to fit a tile: "NZ dollar / Can dollar"
/** A market for readers of the published pieces (the Letter, the digest): "Euro / Dollar", "Pound / Australian dollar", "Nasdaq". Never the trader nicknames. */
export function plainMarket(key) {
  if (isPair(key)) { const a = key.slice(0, 3), b = key.slice(3), w = c => WRIT[c] ?? plainCurrency(c), A = a === 'USD' && DOLLARS.has(b) ? 'US dollar' : w(a), B = b === 'USD' && DOLLARS.has(a) ? 'US dollar' : w(b); return `${A[0].toUpperCase()}${A.slice(1)} / ${B[0].toUpperCase()}${B.slice(1)}`; }
  return FIXED[key]?.[0] ?? key;
}
/** Sentence starts after a plain spoken name ("... percent. the euro against ..."): capitalised, for the captions. */
export const capStarts = t => (typeof t === 'string' ? t.replace(/(^|[.!?]\s+)the (?=[a-z])/g, '$1The ') : t);
/** Trader nicknames in a written label or line ("Dollar/Loonie", "Euro / Kiwi", "Dollar Loonie") as plain names, for the published pieces (the programme's own cards keep theirs). */
const NICK = Object.fromEntries(Object.entries(CCY).map(([c, n]) => [n, c]));
const NICK_RX = new RegExp(`\\b(${Object.values(CCY).join('|')})( ?/ ?| )(${Object.values(CCY).join('|')})\\b`, 'g');
export const plainNicknames = t => (typeof t === 'string' ? t.replace(NICK_RX, (m, a, sep, b) => { const k = NICK[a] + NICK[b]; return isPair(k) ? (sep.trim() === '/' ? plainMarket(k) : spokenName(k).replace(/^the /, '')) : m; }) : t);
