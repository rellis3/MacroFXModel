// js/core/hourReason.js: CORE BRAIN, layer 4. THE HOUR A CURRENCY MOVED, AND WHAT ELSE HAPPENED IN IT.
// Owner, 1 Jan 2027: "How can we make the bad and shit better". A reason that only says two things moved on the same day is weak. This finds the hour a currency made its biggest move and
// looks at what else happened in that same hour: a release that beat or missed, or something the currency usually follows making a jump of its own.
//
// THE LABELS. known  a scheduled figure for that currency came out in the hour, beat or missed the way the currency went, and at least 40% of the hour's move came in the 30 minutes after it
//             likely something the currency usually follows jumped in that hour, the usual way round
//             none   nothing we follow stood out in that hour
// CHECKED on 197 past days, Feb to Dec 2026 (1 Jan 2027): of 667 biggest hours, a driver jumped the usual way in the same hour on 34% of tests, against 6% when the driver's path was taken
// from the day before (copper and the Aussie 48 v 7, shares and the Aussie 49 v 5, shares and the kiwi 40 v 5, oil and the Canadian dollar 47 v 4, shares and the yen 19 v 4, shares and the franc 17 v 9).
// Oil and the yen was 11 v 7, no better than chance, so it is left out. Yields are held to the same rule but have no past paths to check it on. Releases: 10 the same way, 3 the other (Sep to Dec).
// It still does not prove a cause. Pure: no fetch, no clock. Tested in hourReason.test.mjs.
import { EIGHT, BROAD, at, series, ccyPath } from './reasonFit.js';
export const HOUR = 36e5, JUMP = 3, BIG = 2, PART_OF_DAY = 0.4;
/** What each currency usually follows: [fact name, market, the way round]. */
export const FOLLOWS = Object.freeze({ CAD: [['oil', 'BRENT', 1]], AUD: [['metals', 'COPPER', 1], ['shares', 'SPX500', 1]], NZD: [['shares', 'SPX500', 1]], JPY: [['shares', 'SPX500', -1]], CHF: [['shares', 'SPX500', -1]] });
const fin = v => typeof v === 'number' && Number.isFinite(v), median = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
/** Every one-hour change along a path, one starting at each point. */
const hourly = s => { const out = []; for (const [t, v] of s) { if (t + HOUR > s.at(-1)[0]) break; out.push([t, at(s, t + HOUR) - v]); } return out; };
/** The hour holding the currency's biggest move the way it went today: at least twice its usual hour, 40% of the day's move, and against most of the others. null when no hour stands out. */
export function biggestHour(ccy, markets, dir) {
  const s = dir ? ccyPath(ccy, markets)?.s : null, net = s?.at(-1)[1]; if (!s || Math.sign(net) !== dir) return null;
  const h = hourly(s); if (h.length < 12) return null; const usual = median(h.map(x => Math.abs(x[1])));
  const b = h.filter(x => x[1] * dir > 0).reduce((a, x) => (!a || Math.abs(x[1]) > Math.abs(a[1]) ? x : a), null); if (!b || Math.abs(b[1]) < BIG * usual || Math.abs(b[1]) < PART_OF_DAY * Math.abs(net)) return null;
  let n = 0; for (const o of EIGHT) { if (o === ccy) continue; const a = series(markets[ccy + o]), q = a ?? series(markets[o + ccy]); if (q && (at(q, b[0] + HOUR) / at(q, b[0]) - 1) * (a ? 1 : -1) * dir > 0) n++; }
  return n >= BROAD ? { from: b[0], to: b[0] + HOUR, move: b[1], share: b[1] / net, s } : null;
}
/** Did this market (or yield) jump in that hour, `side` up (+1) or down (-1)? The size of the jump (% for a price, its own unit when raw), or null. A jump is three times its usual hour that day. */
export function jumpIn(hour, m, side, { raw = false } = {}) {
  const s0 = hour && side ? series(m) : null; if (!s0 || (!raw && !s0.every(x => x[1] > 0))) return null;
  const s = raw ? s0 : s0.map(([t, v]) => [t, Math.log(v) * 100]); if (s[0][0] > hour.from || s.at(-1)[0] < hour.to) return null;
  const usual = median(hourly(s).map(x => Math.abs(x[1]))), v = at(s, hour.to) - at(s, hour.from); if (!(usual > 0) || v * side < JUMP * usual) return null;
  return raw ? v : (Math.exp(v / 100) - 1) * 100;
}
/** The currency's own scheduled figure that came out in the hour and went the way it did. releases = [{ ccy, ms, z, event }], z positive = good for the currency. */
export function printIn(hour, ccy, releases, dir) {
  if (!hour) return null; const half = t => (at(hour.s, t + HOUR / 2) - at(hour.s, t)) * dir >= 0.4 * Math.abs(hour.move);
  return (releases ?? []).filter(r => r.ccy === ccy && fin(r.z) && Math.abs(r.z) >= 0.5 && Math.sign(r.z) === dir && r.ms >= hour.from - 6e5 && r.ms <= hour.to - 9e5 && half(r.ms)).sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0] ?? null;
}
/** The whole answer for one currency: { from, to, move, by: [{ k, move }], print, label } or null when no hour stands out. yields = its own bond futures with a path, in bp. */
export function hourReason(ccy, markets, dir, { releases = [], yields = [] } = {}) {
  const h = biggestHour(ccy, markets, dir); if (!h) return null;
  const by = (FOLLOWS[ccy] ?? []).map(([k, id, way]) => ({ k, move: jumpIn(h, markets[id], dir * way) })).filter(x => x.move != null);
  const y = yields.map(m => jumpIn(h, m, dir, { raw: true })).filter(v => v != null); if (y.length) by.unshift({ k: 'bonds', move: y[0] });
  const print = printIn(h, ccy, releases, dir), { s, ...rest } = h;
  return { ...rest, by, print, label: print ? 'known' : by.length ? 'likely' : 'none' };
}
