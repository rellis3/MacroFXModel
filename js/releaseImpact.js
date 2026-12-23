// js/releaseImpact.js: THE NEXT TIER-1 RELEASE THAT MATTERS FOR A MARKET, with what releases like it have done to that market. PURE: no fetch, no clock.
//
// WHY (2026-12-23): the site holds a tested study of what each release has done to each market (the release book, js/core/releaseBook.js: Evidence Book
// release-book, 329 releases x 34 markets, 2016 to 2025), and no market card said any of it. The core event calendar now carries one entry per desk market
// (data.impact, js/core/eventCalendar.js), drawn on the asset cards, the Pair page and "Releases ahead", so the three say the same thing.
//
// WHAT IT SAYS. Size first: the usual first 30 minutes against an ordinary 30 minutes for the same market, and the number of releases behind it. Under
// MIN_N releases it says there is too little history and gives no figure. A direction is quoted only where the book itself states one for that market
// (n >= 8 each side, false-discovery corrected, both halves), in the book's own approved words (bookLines). Reaction, never an entry.
//
// WHICH RELEASE MATTERS: tier 1 (high impact, or a rate decision), a confirmed date, within HOURS; from one of the market's own currencies, or for an index,
// a metal or energy from the country it answers to (HOME). The earliest one; a tie goes to the calendar's own order (js/core/eventCalendar.js byImportance).
import { bookLines, nameOf, HOME as HOME_OF } from './core/releaseBook.js';

export const HOURS = 48, MIN_N = 10;
const OF = { US: 'USD', EU: 'EUR', GB: 'GBP', JP: 'JPY', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF' };
const HOME = { DE30: ['EU', 'US'], UK100: ['GB', 'US'] };
/** The countries whose tier-1 releases matter for a desk market. */
export function countriesFor(market) {
  const m = String(market ?? '').toUpperCase(), legs = /^[A-Z]{6}$/.test(m) ? [m.slice(0, 3), m.slice(3)] : [], c = Object.keys(OF).filter(k => legs.includes(OF[k]));
  return c.length ? c : HOME[m] ?? ['US'];
}
const bookKey = (country, event) => country + '|' + String(event ?? '').trim().toLowerCase().replace(/\s*\((?:[a-z]{3,9}|q[1-4])\)\s*$/i, '');
const CCY = new Set(['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF', 'NOK', 'SEK', 'BTC']), OTHER = { WTI: 'WTI crude', BRENT: 'Brent crude', NATGAS: 'natural gas', BTCUSD: 'Bitcoin', SOYBEAN: 'soybeans' };
/** The market in words (the book's own names; its fallback split any six letters into a pair: "SIL/VER"). */
export const marketName = m => OTHER[m] ?? (/^[A-Z]{6}$/.test(m) && !(CCY.has(m.slice(0, 3)) && CCY.has(m.slice(3))) ? m.toLowerCase() : /^[A-Z]{6}$/.test(m) || /^(GOLD|NQ|SPX500|US30|US2000|DE30|UK100)$/.test(m) ? nameOf(m) : m.toLowerCase());
const cap = s => s.replace(/^[a-z]/, c => c.toUpperCase());
const pct = bp => (bp / 100).toFixed(bp >= 100 ? 1 : 2) + '%';

/** The study's cell for one calendar row on one market: { cell, series } or null (a Nasdaq row is looked up by the name it was rated as). */
export function cellFor(B, row, market) {
  for (const name of [row.ratedAs, row.event].filter(Boolean)) { const k = bookKey(row.country, name), cell = B?.cells?.get(k)?.find(c => c.instrument === market); if (cell) return { cell, series: B.series.get(k) ?? null }; }
  return null;
}
/** One market's entry for one release: { key, event, country, ms, london, estimate, market, n, usual30Pct, ordinary30Pct, times, size, direction, caveat }. */
export function impactOf(B, row, market) {
  const hit = cellFor(B, row, market), n = hit?.cell.n ?? 0, s = hit?.cell.size ?? {}, enough = n >= MIN_N && s.x30 > 0 && s.usual30 > 0;
  const out = { key: row.key, event: row.event, country: row.country, ms: row.ms, london: row.london, estimate: row.estimate ?? null, prev: row.prev ?? null, market, n };
  if (!enough) return { ...out, times: null, size: 'too little history to say how ' + marketName(market) + ' usually moves on it (' + (n ? n + ' past release' + (n === 1 ? '' : 's') : 'none measured') + ')', direction: [] };
  const since = String(hit.series?.first ?? '').slice(0, 4), to = String(B.window?.to ?? '').slice(0, 4);
  const lines = hit.cell.direction === 'stated' ? bookLines({ pick: hit.cell, series: hit.series, stated: [] }).cases.map(c => c.text) : [];
  return { ...out, times: s.x30, usual30Pct: +(s.abs30 / 100).toFixed(3), ordinary30Pct: +(s.usual30 / 100).toFixed(3),
    size: cap(marketName(market)) + ' has usually moved ' + pct(s.abs30) + ' in the first 30 minutes, against ' + pct(s.usual30) + ' in an ordinary 30 minutes: ' + s.x30 + ' times (' + n + ' releases' + (since ? ', ' + since + (to ? ' to ' + to : '') : '') + ')',
    direction: lines, caveat: lines.length ? 'Measured from just before the print: how the news was priced, not a move anyone could have joined.' : null };
}
/** rows = data.rows; markets = desk names. { MARKET: entry with \`also\` (other tier-1 releases at the same minute) } for each market with one due. */
export function impactByMarket(B, rows, markets, now, { hours = HOURS } = {}) {
  const due = (rows ?? []).filter(r => r.tier === 1 && r.certainty === 'confirmed' && (r.kind === 'release' || r.kind === 'decision') && !r.numberless && r.ms > now && r.ms <= now + hours * 36e5), out = {};
  for (const m of markets) {
    const cs = countriesFor(m), mine = due.filter(r => cs.includes(r.country)); if (!mine.length) continue;
    const first = mine[0], same = mine.filter(r => r.ms === first.ms), lead = same.find(r => (cellFor(B, r, m)?.cell.n ?? 0) >= MIN_N) ?? first;
    out[m] = { ...impactOf(B, lead, m), also: same.filter(r => r !== lead).map(r => r.country + ' ' + r.event) };
  }
  return out;
}
/** { rowKey: entry } for each tier-1 release of the next `hours`, on the country's own market that has moved most on it: the "Releases ahead" list. */
export function impactByRelease(B, rows, now, { hours = 96 } = {}) {
  const out = {};
  for (const r of rows ?? []) {
    if (r.tier !== 1 || r.certainty !== 'confirmed' || (r.kind !== 'release' && r.kind !== 'decision') || r.numberless || !(r.ms > now && r.ms <= now + hours * 36e5)) continue;
    const home = HOME_OF[OF[r.country]] ?? ['EURUSD'], best = home.map(m => [m, cellFor(B, r, m)?.cell]).filter(([, c]) => c?.n >= MIN_N).sort((a, b) => (b[1].size?.x30 ?? 0) - (a[1].size?.x30 ?? 0))[0]?.[0] ?? home[0];
    out[r.key] = impactOf(B, r, best);
  }
  return out;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** The one line on a card. x = data.impact[MARKET]; full = the direction the study states, too. '' when nothing tier 1 is due. */
export function impactLineHtml(x, { full = false } = {}) {
  if (!x) return '';
  return '<div class="rel-impact" data-release-impact="' + esc(x.key) + '" style="margin:6px 0 2px;font-size:12.5px;line-height:1.5"><span class="lbl" title="The next tier-1 release within 48 hours that matters for this market, and what past ones did to it (the release study). History with its count, not a forecast.">Next release</span> <b>'
    + esc(x.country + ' ' + x.event) + '</b> ' + esc(x.london) + ' London' + (x.estimate ? ', consensus ' + esc(x.estimate) : ', no consensus yet') + (x.also?.length ? ' <span class="muted">(same time: ' + esc(x.also.slice(0, 2).join(', ')) + (x.also.length > 2 ? ' and ' + (x.also.length - 2) + ' more' : '') + ')</span>' : '')
    + '<div class="muted">' + esc(x.size) + '.' + (full && x.direction?.length ? ' ' + esc(x.direction.join(' ')) + ' ' + esc(x.caveat) : '') + '</div></div>';
}
