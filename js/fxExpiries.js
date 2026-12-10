// js/fxExpiries.js: FX option expiries (owner 2026-12-10: "Yes" to the daily option-expiry feed). Pure; tested in js/fxExpiries.test.mjs.
//
// DATA: the laptop's daily book (scripts/fx_expiries/fx_expiries.py -> KV fx_expiries_v1): open vanilla FX options from DTCC's public swap data (CFTC),
// summed by pair, expiry date and strike for the next 10 weekdays. Sizes are in the pair's base currency; capped public sizes ("150,000,000+") count at the cap.
// A SHARE OF THE MARKET: only trades reported to the US repository. The cut (most expire 10:00 New York) is not in the public record.
// DESCRIPTION, NOT A FORECAST: whether an expiry pins price is untested here (research board card fx-expiry-pin; the CME-book pin tests were null).

export const PAIR_SAY = {
  EURUSD: 'euro dollar', USDJPY: 'dollar yen', GBPUSD: 'sterling dollar', AUDUSD: 'Aussie dollar', NZDUSD: 'Kiwi dollar', USDCAD: 'dollar Canada',
  USDCHF: 'dollar Swiss', EURGBP: 'euro sterling', EURJPY: 'euro yen', GBPJPY: 'sterling yen', AUDJPY: 'Aussie yen', EURCHF: 'euro Swiss', AUDNZD: 'Aussie Kiwi',
};
const CCY_SAY = { EUR: 'euros', USD: 'dollars', GBP: 'pounds', AUD: 'Australian dollars', NZD: 'New Zealand dollars', CAD: 'Canadian dollars', CHF: 'Swiss francs', JPY: 'yen' };
const CCY_SYM = { EUR: '€', USD: '$', GBP: '£', AUD: 'A$', NZD: 'NZ$', CAD: 'C$', CHF: 'CHF ', JPY: '¥' };
const fin = Number.isFinite;

export const instOf = p => (/^[A-Z]{6}$/.test(p) ? `${p.slice(0, 3)}_${p.slice(3)}` : null);
export const pipOf = p => (/JPY$/.test(p) ? 0.01 : 0.0001);
export const dpOf = p => (/JPY$/.test(p) ? 2 : 4);

/** Size in words: 1.4 billion / 650 million (base-currency amount). */
export function sizeWords(n) {
  if (!fin(n) || n <= 0) return '';
  return n >= 1e9 ? `${(Math.round(n / 1e8) / 10).toString()} billion` : `${Math.round(n / 1e6)} million`;
}
/** Short size for a chart: €1.4bn / €650m. */
export function sizeShort(n, ccy) {
  const s = CCY_SYM[ccy] ?? '';
  return n >= 1e9 ? `${s}${(Math.round(n / 1e8) / 10).toString()}bn` : `${s}${Math.round(n / 1e6)}m`;
}

/**
 * The expiries that matter on one date: strikes within `pct` percent of spot and at least `minN` in size, per pair, biggest first.
 * day = { date, pairs: { EURUSD: { strikes: [{ k, n, c, cap }] } } }, spot = { EURUSD: 1.0912 }. Returns [{ pair, k, n, cap, c, spot, pips, side }].
 */
export function nearSpot(day, spot, { pct = 0.8, minN = 250e6 } = {}) {
  const out = [];
  for (const [pair, v] of Object.entries(day?.pairs ?? {})) {
    const s = spot?.[pair]; if (!fin(s) || s <= 0) continue;
    for (const x of v.strikes ?? []) {
      if (!fin(x.k) || !fin(x.n) || x.n < minN || Math.abs(x.k / s - 1) * 100 > pct) continue;
      out.push({ pair, k: x.k, n: x.n, cap: !!x.cap, c: x.c, spot: s, pips: Math.round((x.k - s) / pipOf(pair)), side: x.k >= s ? 'above' : 'below' });
    }
  }
  return out.sort((a, b) => b.n - a.n);
}

/** The day's list for a picture or the voice: the biggest near-spot expiry per pair, biggest pairs first, at most `max` pairs. */
export function headlineExpiries(day, spot, opts = {}, max = 4) {
  const seen = new Set(), out = [];
  for (const x of nearSpot(day, spot, opts)) { if (seen.has(x.pair)) continue; seen.add(x.pair); out.push(x); if (out.length >= max) break; }
  return out;
}

const pipsWords = n => (Math.abs(n) <= 3 ? 'right at the price' : `${Math.abs(n)} pips ${n > 0 ? 'above' : 'below'} the price`);
const kText = (p, k) => k.toFixed(dpOf(p));

/** Helix's line (morning). null when nothing sizeable sits near the price. No direction: where the expiries sit and how big they are. */
export function expiriesScript(list) {
  if (!list?.length) return null;
  const one = x => `${sizeWords(x.n)}${x.cap ? ' or more' : ''} ${CCY_SAY[x.pair.slice(0, 3)] ?? ''} at ${kText(x.pair, x.k)} in ${PAIR_SAY[x.pair] ?? x.pair}, ${pipsWords(x.pips)}`;
  const parts = list.slice(0, 3).map(one);
  const body = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join('; ')}; and ${parts.at(-1)}`;
  return `Option expiries today, from trades reported to the US data repository: ${body}. Most expire at ten o'clock New York time. Where they sit, not which way the market goes.`;
}

/** The desk run's one line per pair. */
export function expiriesDeskText(list) {
  if (!list?.length) return 'No sizeable FX option expiries near the price today (DTCC public data).';
  return list.map(x => `${x.pair} ${kText(x.pair, x.k)} ${sizeShort(x.n, x.pair.slice(0, 3))}${x.cap ? '+' : ''} (${x.pips > 0 ? '+' : ''}${x.pips} pips from spot ${kText(x.pair, x.spot)})`).join('; ');
}

/** The day block for a London date (YYYY-MM-DD), or null. */
export const dayOf = (payload, date) => (payload?.days ?? []).find(d => d.date === date) ?? null;
