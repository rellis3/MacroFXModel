/**
 * Curve board (Desk Terminal, Macro tab): the pure shaping. No fetch, no DOM; `now` is passed in.
 *
 *   buildCurveBoard({ S, coupling, episodes, now })   what /api/curve-board serves
 *   describeCurve(cb)                                 the rule-built sentence
 *   shapeMove(d2, d10)                                bull / bear steepener or flattener from two changes
 *
 * S = { effr, us2y, us5y, us10y, us30y }: ascending [{ date, value }] in percent (FRED H.15 and the NY Fed EFFR, daily), the same series the
 * Rates & policy board holds. What this adds to that board: the curve drawn THROUGH TIME (36 month-end curves plus today's), five slopes with
 * where each sits against 1, 3 and 5 years, how many of the last 156 weeks the 2s10s was inverted / flat / upward, and the two coupling reads
 * that were only in the analysts' pack (yield spread vs EURUSD; the SOFR-Euribor spread turn log). No 2y-vs-model, no forecast.
 */
import { onOrBefore, changeBp, changeBpSess, changeFromSess, changeObs, OBS_CAL_DAYS, spreadSeries, pctile } from './terminal/ratesBoardCore.js';

const fin = v => v != null && Number.isFinite(+v);
const DAY = 864e5, ts = d => Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`), iso = t => new Date(t).toISOString().slice(0, 10);
const last = a => (Array.isArray(a) && a.length ? a[a.length - 1] : null);
const every = (a, k) => a.filter((_, i) => (a.length - 1 - i) % k === 0);

export const TENORS = [['FF', 'effr'], ['2y', 'us2y'], ['5y', 'us5y'], ['10y', 'us10y'], ['30y', 'us30y']];
// [key, label, long, short]: the slope is long minus short, in bp
export const SLOPES = [
  ['2s10s', '2y–10y', 'us10y', 'us2y'], ['2s30s', '2y–30y', 'us30y', 'us2y'], ['10s30s', '10y–30y', 'us30y', 'us10y'],
  ['5s30s', '5y–30y', 'us30y', 'us5y'], ['2s5s', '2y–5y', 'us5y', 'us2y'], ['ff2y', 'fed funds–2y', 'us2y', 'effr'],
];

/** How the curve moved over a window, from the front (2y) and long (10y) changes in bp. Words follow the market's own: bull = yields fell. */
export function shapeMove(d2, d10, eps = 3) {
  if (!fin(d2) || !fin(d10)) return null;
  const ds = d10 - d2, avg = (d2 + d10) / 2;
  if (Math.abs(ds) < eps) return Math.abs(avg) < eps ? { key: 'still', word: 'little changed' } : { key: avg > 0 ? 'up' : 'down', word: avg > 0 ? 'a parallel rise' : 'a parallel fall' };
  if (ds > 0) return avg < 0 ? { key: 'bullsteep', word: 'a bull steepener' } : { key: 'bearsteep', word: 'a bear steepener' };
  return avg < 0 ? { key: 'bullflat', word: 'a bull flattener' } : { key: 'bearflat', word: 'a bear flattener' };
}
/**
 * THE 20-DAY CURVE-SHAPE WORD, one rule for every panel that prints one (2026-12-29: the Seven lenses card read "Bear flattener" where the curve card read
 * "a parallel rise"). d2, d10 = the 2y and 10y changes in bp over 20 sessions (the core rates read's d20).
 *   quiet     the slope moved under 5bp AND the level under 8bp (the lens card's "Quiet curve" band)   -> key 'still'
 *   parallel  otherwise, the slope moved under 3bp                                                      -> 'up' / 'down'
 *   else      bull / bear (the level fell / rose) x steepener / flattener (10y minus 2y rose / fell)
 */
export function curveShape20(d2, d10) {
  if (!fin(d2) || !fin(d10)) return null;
  const ds = d10 - d2, avg = (+d2 + +d10) / 2;
  if (Math.abs(ds) < 5 && Math.abs(avg) < 8) return { key: 'still', word: 'little changed' };
  return shapeMove(d2, d10, 3);
}
/**
 * ONE DAY THAT IS MOST OF A WINDOW'S MOVE (2026-12-30: "a bear steepener, 10y +14bp over 20 sessions" on one panel and "barely moved, +1bp over 28 days" on another were the
 * same yields; the whole gap was 1 December, inside one window and outside the other). recent = [[date, value %], ...] ascending; from = the window's first date.
 * -> { date, bp, window } when the largest single day in the window is at least 6bp and at least 60% of the window's change in the same direction, else null.
 */
export function bigDayOf(recent, from) {
  const r = (recent ?? []).filter(p => p && fin(p[1])), i0 = r.findLastIndex(p => p[0] <= from), rows = i0 < 0 ? [] : r.slice(i0);
  if (rows.length < 3) return null;
  const window = (rows.at(-1)[1] - rows[0][1]) * 100; let best = null;
  for (let i = 1; i < rows.length; i++) { const bp = (rows[i][1] - rows[i - 1][1]) * 100; if (bp * window > 0 && (!best || Math.abs(bp) > Math.abs(best.bp))) best = { date: rows[i][0], bp }; }
  return best && Math.abs(best.bp) >= 5.95 && Math.abs(best.bp) >= 0.6 * Math.abs(window) ? { date: best.date, bp: +best.bp.toFixed(1), window: +window.toFixed(1) } : null;
}
const SHAPE_WHY = { bullsteep: 'yields fell, the front end most', bearsteep: 'yields rose, the long end most', bullflat: 'yields fell, the long end most', bearflat: 'yields rose, the front end most' };

function monthEnds(a, months) {
  const out = []; let cur = null;
  for (const p of a) { const m = p.date.slice(0, 7); if (cur && cur.m !== m) out.push(cur.p.date); cur = { m, p }; }
  return out.slice(-months);
}

export function buildCurveBoard({ S, coupling = null, episodes = null, now = Date.now() } = {}) {
  const l10 = last(S?.us10y), l2 = last(S?.us2y), l30 = last(S?.us30y);
  if (!l10 || !l2 || !l30) return { ok: false, error: 'the Treasury series are not loaded yet' };
  const asOf = [l2.date, l10.date, l30.date].sort().at(-1);
  // the curve through time: 36 month-end curves, oldest first, then the latest
  const tenorKeys = TENORS.map(t => t[0]);
  const curveAt = date => { const pts = []; for (const [k, key] of TENORS) { const o = onOrBefore(S[key], date); if (!o || !fin(o.value) || (ts(date) - ts(o.date)) / DAY > 6) return null; pts.push({ k, v: o.value }); } return { date, pts }; };
  const dates = [...monthEnds(S.us10y.filter(p => p.date >= iso(ts(asOf) - 3.2 * 365.25 * DAY) && p.date < asOf), 36), asOf];
  const curves = dates.map(curveAt).filter(Boolean);
  // slopes
  const from3 = iso(ts(asOf) - 3 * 365.25 * DAY);
  const slopes = SLOPES.map(([k, label, long, short]) => {
    if (!S[long]?.length || !S[short]?.length) return null;
    const sr = spreadSeries(S[long], S[short]), l = last(sr); if (!l) return null;
    const chg = n => { const ref = onOrBefore(sr, iso(ts(l.date) - n * DAY)); return ref && ref.date !== l.date ? Math.round(l.value - ref.value) : null; };
    const p1 = pctile(sr, 1), p3 = pctile(sr, 3, 120), p5 = pctile(sr, 5, 250), w3 = sr.filter(p => p.date >= from3);
    const weekly = every(w3, 5);
    // 2026-12-29: 5D and 20D are 5 and 20 trading sessions (the core rates read's d5 / d20, ratesBoardCore changeObs), no longer 7 and 28 calendar days
    const sess = n => { const o = changeObs(sr, n, 1); return o ? Math.round(o.bp) : chg(OBS_CAL_DAYS[n]); };
    return { k, label, bp: Math.round(l.value), asOf: l.date, chg1d: chg(1), chg5d: sess(5), chg20d: sess(20), from5d: changeFromSess(sr, 5), from20d: changeFromSess(sr, 20), pct1y: p1.pct, pct3y: p3.pct, pct5y: p5.pct,
      lo3y: w3.length ? Math.round(Math.min(...w3.map(p => p.value))) : null, hi3y: w3.length ? Math.round(Math.max(...w3.map(p => p.value))) : null,
      weeks: weekly.map(p => Math.round(p.value)), weeksFrom: weekly[0]?.date ?? null, weeksTo: weekly.at(-1)?.date ?? null, inverted: l.value < 0 };
  }).filter(Boolean);
  const s2s10 = slopes.find(s => s.k === '2s10s');
  // curve memory: weekly 2s10s over three years as inverted / flat / upward
  const memory = s2s10 ? s2s10.weeks.map(v => (v < 0 ? 'inverted' : v < 50 ? 'flat' : 'upward')) : [];
  const tally = ['inverted', 'flat', 'upward'].map(w => ({ w, n: memory.filter(x => x === w).length }));
  const tenor = k => { const key = TENORS.find(t => t[0] === k)[1], a = S[key]; const l = last(a); return l ? { k, level: l.value, chg1d: changeBp(a, 1), chg5d: changeBpSess(a, 5), chg20d: changeBpSess(a, 20), from5d: changeFromSess(a, 5), from20d: changeFromSess(a, 20) } : null; };
  const t2 = tenor('2y'), t10 = tenor('10y');
  const move = {};
  for (const [w, key] of [['5D', 'chg5d'], ['20D', 'chg20d']]) { const m = w === '20D' ? curveShape20(t2?.[key], t10?.[key]) : shapeMove(t2?.[key], t10?.[key]); move[w] = m ? { ...m, why: SHAPE_WHY[m.key] ?? null, d2: Math.round(t2[key]), d10: Math.round(t10[key]), from: t2[w === '5D' ? 'from5d' : 'from20d'] ?? null } : null; }
  const cp = coupling?.spreads?.find(s => s.tenor === '10Y' && s.available) ?? null;
  const cp2 = coupling?.spreads?.find(s => s.tenor === '2Y' && s.available) ?? null;
  const evs = episodes?.events ?? [];
  const tally4 = { revert: 0, follow: 0, other: 0 };
  for (const e of evs) { const o = e.outcome?.['4h']; if (o === 'revert') tally4.revert++; else if (o === 'follow') tally4.follow++; else if (o) tally4.other++; }
  const coup = c => (c ? { label: c.label, coincident: fin(c.coincident) ? Math.round(c.coincident * 100) / 100 : null, regimeCorr: fin(c.state?.regimeCorr) ? Math.round(c.state.regimeCorr * 100) / 100 : null, state: c.state?.state ?? null, note: c.state?.note ?? null, bars: c.bars } : null);
  return { ok: true, builtAt: new Date(now).toISOString(), asOf, tenors: tenorKeys, curves, slopes, memory: { weeks: memory, tally, from: s2s10?.weeksFrom ?? null, to: s2s10?.weeksTo ?? null }, move, t2, t10,
    coupling: cp || cp2 ? { fx: coupling.symbol ?? 'EUR/USD', asOf: coupling.availability?.[0]?.last ?? null, ten: coup(cp), two: coup(cp2) } : null,
    episodes: episodes?.ok ? { spread: fin(episodes.now?.spread) ? Math.round(episodes.now.spread * 10) / 10 : null, link20: fin(episodes.now?.link20) ? Math.round(episodes.now.link20 * 100) / 100 : null, stale: !!episodes.stale, n: evs.length, tally4,
      pending: episodes.now?.pending ? { dir: episodes.now.pending.legDir, retraced: episodes.now.pending.retraced ?? null } : null, asOfT: episodes.asOfT ?? null,
      // the contracts the spread is on NOW (the engine rolls them; the view names them instead of a fixed pair of months)
      legs: (L => (L?.usd?.length && L?.eur?.length ? { usd: L.usd.at(-1), eur: L.eur.at(-1) } : null))(episodes.legs ?? episodes.case1?.legs) } : null };
}

const sg = (v, d = 0) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(+v).toFixed(d);
/** One paragraph by rule: the three headline slopes with where they sit, and how the curve moved over 20 days. */
export function describeCurve(cb) {
  if (!cb?.ok) return null;
  const g = k => cb.slopes.find(s => s.k === k), p = [];
  const a = g('2s10s'), b = g('2s30s'), c = g('10s30s');
  if (a) p.push(`2s10s is ${sg(a.bp)}bp${a.pct3y != null ? `, the ${a.pct3y}th percentile of three years` : ''}${a.inverted ? ' (inverted)' : ''}`);
  if (b) p.push(`2s30s ${sg(b.bp)}bp`);
  if (c) p.push(`10s30s ${sg(c.bp)}bp`);
  let out = p.join('; ');
  const m = cb.move?.['20D'];
  const span = m?.from ? `20 sessions (from ${m.from})` : '20 sessions';
  if (m && m.key !== 'still') out += `. Over ${span} the curve made ${m.word}${m.why ? ` (${m.why}: 2y ${sg(m.d2)}bp, 10y ${sg(m.d10)}bp)` : ` (2y ${sg(m.d2)}bp, 10y ${sg(m.d10)}bp)`}`;
  else if (m) out += `. Over ${span} the curve was little changed (2y ${sg(m.d2)}bp, 10y ${sg(m.d10)}bp)`;
  const inv = cb.memory?.tally?.find(t => t.w === 'inverted');
  if (inv && cb.memory.weeks.length) out += `. The 2s10s was inverted in ${inv.n} of the last ${cb.memory.weeks.length} weeks`;
  return out ? `${out}.` : null;
}

/** The same reading in plain words, for the top of Curve & yields (owner's plain-words rule, 30 Dec 2026): what the curve looks like, what moved in a month, and what that
 *  usually says. The figures are describeCurve's own. Null without the 2-year and the 10-year. */
export function plainCurve(cb, rb = null) {
  const a = cb?.ok ? cb.slopes.find(s => s.k === '2s10s') : null, t2 = cb?.t2?.level, t10 = cb?.t10?.level; if (!a || !fin(t2) || !fin(t10)) return null;
  const gap = Math.abs(a.bp / 100).toFixed(2), flat = Math.abs(a.bp) < 50;
  const shape = a.bp < 0 ? `The US pays more to borrow for two years (${t2.toFixed(2)}%) than for ten (${t10.toFixed(2)}%). That is upside down, and usually means markets expect rates to be cut later`
    : `The US pays ${t10.toFixed(2)}% to borrow for ten years and ${t2.toFixed(2)}% for two, a gap of ${gap} points${flat ? '. That is a fairly flat curve: lenders are paid little extra for waiting' : '. Lenders are paid clearly more for waiting, which is the ordinary shape'}`;
  const m = cb.move?.['20D'], WHY = { bullsteep: 'Yields fell over the month, short ones most: markets came to expect lower Fed rates, which usually weighs on the dollar', bearsteep: 'Yields rose over the month, long ones most: that is more about borrowing and inflation worries than about the Fed',
    bullflat: 'Yields fell over the month, long ones most: usually a sign of worry about growth, or of demand for safety', bearflat: 'Yields rose over the month, short ones most: markets came to expect higher Fed rates, which usually helps the dollar' };
  const n2 = (rb?.tenors ?? []).find(t => t.k === '2y'), nd = n2?.asOf ?? (rb?.curve?.now?.pts ?? []).find(p => p.k === '2y')?.asOf, D = s => new Date(`${s}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  // the two-year is published before the rest some days: the newest one leads, and the shape is said for the last day that has them all (1 Jan 2027: a 0.15 jump was missing, over a card that showed it)
  const fresh = fin(n2?.level) && nd > (cb.asOf ?? '') && fin(n2.chg1d) && Math.abs(n2.chg1d) >= 2 ? `US two-year yields ${n2.chg1d > 0 ? 'rose' : 'fell'} ${(Math.abs(n2.chg1d) / 100).toFixed(2)} points to ${n2.level.toFixed(2)}% on ${D(nd)}${Math.abs(n2.chg1d) >= 8 ? ', a big move for one day' : ''}. ${n2.chg1d > 0 ? 'Higher' : 'Lower'} short yields usually ${n2.chg1d > 0 ? 'help' : 'hurt'} the dollar. The other figures for that day are not out yet, so the rest here is to ${D(cb.asOf)}. ` : '';
  // the whole curve is in and it jumped: that is the news, so it is said before the shape (1 Jan 2027: a 0.15 jump sat in small type under "the shape has not changed")
  const n10 = (rb?.tenors ?? []).find(t => t.k === '10y'), j2 = n2?.chg1d, j10 = n10?.chg1d, jump = !fresh && fin(j2) && fin(j10) && j2 * j10 > 0 && Math.abs(j2) >= 8 && Math.abs(j10) >= 5 && nd ? `US yields ${j2 > 0 ? 'jumped' : 'fell sharply'} on ${D(nd)}: the two-year by ${(Math.abs(j2) / 100).toFixed(2)} points to ${n2.level.toFixed(2)}%, the ten-year by ${(Math.abs(j10) / 100).toFixed(2)} to ${n10.level.toFixed(2)}%. ${j2 > 0 ? 'Higher' : 'Lower'} US yields usually ${j2 > 0 ? 'help the dollar and weigh on shares and gold' : 'hurt the dollar and help shares and gold'}. ` : '';
  return `${fresh}${jump}${shape}. ${m ? WHY[m.key] ?? (Math.max(Math.abs(m.d2), Math.abs(m.d10)) < 5 ? `${fresh ? 'Over the month to that day neither had moved much' : 'Over the past month neither has moved much'}. What matters for the dollar is the gap to other countries\u2019 yields, in the table below` : `Over the month both have ${m.d2 > 0 ? 'risen' : 'fallen'} by about the same (${(Math.abs(m.d2) / 100).toFixed(2)} and ${(Math.abs(m.d10) / 100).toFixed(2)} points), so the gap between them has barely changed`) : ''}${m ? '.' : ''}`.trim();
}
