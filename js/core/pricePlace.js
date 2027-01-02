// js/core/pricePlace.js: CORE BRAIN, layer 3 helper. WHERE THE PRICE STANDS against its own past closes, and the nearest real turning point on each side.
// Panel review, 1 Jan 2027: Pair said how far the euro fell and never that it was the lowest close for so long; the only level under the price was one option strike.
// bars = daily candles oldest first ({ time (seconds), low, high, close }). Facts about the past, not levels that hold: our tests of fading or following old levels found no edge after costs.
// Pure: no fetch, no clock. Tested in pricePlace.test.mjs.
const fin = v => typeof v === 'number' && Number.isFinite(v);
/** A daily candle opens at 17:00 New York the evening before: its trading day is the date twelve hours later. */
const dayOf = sec => new Date((sec + 43200) * 1000).toISOString().slice(0, 10);
export const MIN_SESSIONS = 20, WING = 5;
/** -> { last, day, kind: 'lowest'|'highest'|null, sessions, since (date or null = not in the bars held), from (first day held), pct1y, below, above } or null with too few bars. below / above = { price, day }. */
export function placeOf(bars) {
  const B = (bars ?? []).filter(b => fin(b?.close) && fin(b?.high) && fin(b?.low)); if (B.length < 60) return null; const n = B.length - 1, last = B[n].close, back = f => { let i = n - 1; while (i >= 0 && !f(B[i].close)) i--; return i; };
  const lo = back(c => c <= last), hi = back(c => c >= last), kind = n - lo > MIN_SESSIONS ? 'lowest' : n - hi > MIN_SESSIONS ? 'highest' : null, at = kind === 'lowest' ? lo : hi, Y = B.slice(-260), yl = Math.min(...Y.map(b => b.low)), yh = Math.max(...Y.map(b => b.high));
  const turn = (k, s) => { let best = null; for (let i = WING; i <= n - WING; i++) { const v = B[i][k]; if (s * (v - last) <= 0) continue; let ok = true; for (let j = i - WING; j <= i + WING && ok; j++) if (j !== i && s * (B[j][k] - v) > 0) ok = false; if (ok && (!best || Math.abs(v - last) < Math.abs(best.price - last) || (Math.abs(v - last) === Math.abs(best.price - last)))) best = { price: v, day: dayOf(B[i].time) }; } return best; };
  return { last, day: dayOf(B[n].time), kind, sessions: kind ? n - at : 0, since: kind && at >= 0 ? dayOf(B[at].time) : null, from: dayOf(B[0].time), pct1y: yh > yl ? Math.round((last - yl) / (yh - yl) * 100) : null, below: turn('low', -1), above: turn('high', 1) };
}
const dm = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
/** "The lowest close since 3 Mar 2026. The nearest earlier low under it is 1.0448, from 22 Nov 2024, 92 pips away." far(d) = a distance in the market's own unit; px(v) = a price as the page prints it. */
export function placeSay(p, { far, px }) {
  if (!p) return ''; const a = p.kind ? `The ${p.kind} close ${p.since ? `since ${dm(p.since)}` : `since at least ${dm(p.from)}`}.` : fin(p.pct1y) ? `${p.pct1y}% of the way up its range of the past year.` : '';
  const t = (x, w, s) => (x ? `The nearest earlier ${w} ${s} it is ${px(x.price)}, from ${dm(x.day)}, ${far(Math.abs(x.price - p.last))} away.` : `No earlier ${w} ${s} it in the prices we hold.`);
  return [a, p.kind === 'highest' ? t(p.above, 'high', 'above') : t(p.below, 'low', 'under')].filter(Boolean).join(' ');
}
