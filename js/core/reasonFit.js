// js/core/reasonFit.js: CORE BRAIN, layer 4. DOES A REASON FIT THE MOVE? Something that moved on the same day is not a reason by itself.
// Owner, 31 Dec 2026: "Fix all 4 ideas ... across all currencies and countries". That day the site said the franc was weak because US yields were up, while the franc had fallen against
// every currency in the last hour, and the Aussie was up because of copper, which had made its move twelve hours earlier.
//
// THE RULE, the same for all eight currencies. A thing that moved today counts as a reason for a currency's move only when
//   breadth  the currency moved that way against at least five of the other seven, so it is the currency's own move and not one partner's
//   timing   the thing moved the helpful way while the currency was making its move: at least a quarter of its own day's move falls inside the currency's stretch, with an hour's grace either side
//   together the two went step by step through the day: the correlation of their 15-minute moves, the helpful way round, is 0.2 or more
// Checked on 197 past days, Feb to Dec 2026, four times a day (31 Dec 2026). Timing alone was not enough: a market's path from the day BEFORE passed it more than half the time. Asking the
// two to move together as well cuts those chance passes to about one in ten of what is left (4% metals, 10% oil, 11% shares), while copper and the Aussie, oil and the Canadian dollar, and
// shares with the yen, franc, Aussie and kiwi still pass 83% to 97% of the time. Oil and the yen pass no more often than chance, so that reason now has to earn its place each day.
// The stretch is the shortest run from the latest start to now that holds 60% of the currency's move today, cut at the point where 80% of that was done.
// It still does not prove a cause. It removes the reasons the clock and the other currencies rule out. No path held, or too short a day: null, "cannot test", and the page says what it said before.
// For display: js/core/macroBias.js, whose rule is frozen, does not read it. Pure: no fetch, no clock. Tested in reasonFit.test.mjs.
const fin = v => typeof v === 'number' && Number.isFinite(v), H = 36e5;
export const EIGHT = Object.freeze(['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD']), MIN_STEPS = 8, BROAD = 5, SHARE = 0.6, DONE = 0.8, PART = 0.25, GRACE = H, TOGETHER = 0.2;

/** A market's path as [[ms, value]], clean, or null when it is too short to test. */
export function series(m) {
  const p = m?.path, t = m?.pathT; if (!Array.isArray(p) || !Array.isArray(t) || p.length !== t.length) return null;
  const out = t.map((x, i) => [+x, p[i]]).filter(x => fin(x[0]) && fin(x[1])); return out.length >= MIN_STEPS ? out : null;
}
/** The value held at a time: the last one at or before it, else the first. */
export function at(s, t) { let v = s[0][1]; for (const [k, x] of s) { if (k > t) break; v = x; } return v; }
/** One currency's own path today: its average log move against each of the other seven, and where each stands now. null when fewer than five partners have a path. */
export function ccyPath(ccy, markets) {
  const P = []; for (const o of EIGHT) { if (o === ccy) continue; const a = series(markets?.[ccy + o]), b = a ? null : series(markets?.[o + ccy]), s = a ?? b; if (s && s.every(x => x[1] > 0)) P.push({ o, s, k: a ? 1 : -1 }); }
  if (P.length < BROAD) return null; const base = P.reduce((x, y) => (y.s.length > x.s.length ? y : x)).s, end = base.at(-1)[0];
  const mv = (p, t) => p.k * Math.log(at(p.s, t) / p.s[0][1]) * 100;
  return { s: base.map(([t]) => [t, P.reduce((n, p) => n + mv(p, t), 0) / P.length]), vs: Object.fromEntries(P.map(p => [p.o, mv(p, end)])) };
}
/** The shape of a currency's day. dir = the way the page says it moved (+1, -1). null when it cannot be tested or the path does not agree that it moved that way. */
export function shapeOf(ccy, markets, dir) {
  if (!dir) return null; const c = ccyPath(ccy, markets); if (!c) return null;
  const s = c.s, net = s.at(-1)[1]; if (Math.sign(net) !== dir || Math.abs(net) < 0.02) return null;
  let i = s.length - 2; while (i > 0 && (net - s[i][1]) * dir < SHARE * Math.abs(net)) i--;
  const run = (net - s[i][1]) * dir; let j = i + 1; while (j < s.length - 1 && (s[j][1] - s[i][1]) * dir < DONE * run) j++;
  const V = Object.entries(c.vs), same = V.filter(([, v]) => v * dir > 0.01).map(([k]) => k), end = s.at(-1)[0], us = c.vs.USD;
  return { dir, net, s, since: s[i][0], till: s[j][0], end, same, n: V.length, broad: same.length >= BROAD, late: end - s[i][0] <= 1.6 * H && end - s[0][0] >= 5 * H, againstUsd: ccy !== 'USD' && fin(us) && us * dir <= -0.05, levelUsd: ccy !== 'USD' && fin(us) && Math.abs(us) < 0.1 && us * dir > -0.05 };
}
/** Did a driver move while the currency did? s = its series, side = the way it moved over the day (+1, -1). true / false / null (cannot test). */
export function timed(shape, s, side) {
  if (!shape || !s || !side) return null; const net = s.at(-1)[1] - s[0][1]; if (Math.sign(net) !== side) return null;
  return (at(s, shape.till + GRACE) - at(s, shape.since - GRACE)) * side >= PART * Math.abs(net);
}
/** How closely the two went together step by step, the helpful way round: the correlation of their moves between the currency's own time points. null when either stood still. */
export function together(shape, s, side) {
  if (!shape?.s || !s || !side) return null; const xs = [], ys = [];
  for (let i = 1; i < shape.s.length; i++) { const [t, v] = shape.s[i], [u, w] = shape.s[i - 1]; xs.push((v - w) * shape.dir); ys.push((at(s, t) - at(s, u)) * side); }
  const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n; let a = 0, b = 0, d = 0;
  for (let i = 0; i < n; i++) { a += (xs[i] - mx) * (ys[i] - my); b += (xs[i] - mx) ** 2; d += (ys[i] - my) ** 2; }
  return b > 0 && d > 0 ? a / Math.sqrt(b * d) : null;
}
/** Why fits() is false, so a page can say it truly: 'breadth' (one partner's move), 'hours' (the two moved at different times) or 'steps' (over the same hours, but not step by step). Until
 *  31 Dec 2026 the last two were both told as "moved at different hours", on an evening when 46% of the day's rise in US yields fell inside the dollar's own stretch. null when it fits or cannot be tested. */
export function whyNot(shape, m, side) { return fits(shape, m, side) !== false ? null : !shape.broad ? 'breadth' : timed(shape, series(m), side) === false ? 'hours' : 'steps'; }
/** The verdict on one reason: false when breadth, timing or step-by-step movement rules it out, true when all three hold, null when there is nothing to test it with. */
export function fits(shape, m, side) {
  if (!shape) return null; if (!shape.broad) return false; const s = series(m), t = timed(shape, s, side); if (t !== true) return t;
  const r = together(shape, s, side); return r == null ? null : r >= TOGETHER;
}
