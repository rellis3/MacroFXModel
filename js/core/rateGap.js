// js/core/rateGap.js: CORE BRAIN, layer 4 read. RATE GAP AGAINST PRICE: one currency pair, its 2-year (or 10-year) yield gap and its price on one dated chart (owner, 2026-12-29).
//
// IT WORKS NO GAP OUT A SECOND WAY.
//   2-year reading   core rates-read data.pairs[PAIR], copied (the figure the Rates card prints): bp, date, the 20-observation move
//   2-year line      the same points through the same functions (js/core/ratesRead.js legSeries, gapSeries), with older days only from the same issuer (js/yield2y.js y2Series)
//   10-year          the global yields board's own daily 10-year series, only on days BOTH sides published (gapOf). The board's gap10ToUs follows the same rule
//   price            OANDA daily closes at 17:00 New York, dated by the day they end (the closes core state-horizon reads)
//   why a line stops js/terminal/boeCurveNote.js waitReason (a paused, weekly or monthly publisher, a holiday): the line ends at its last print, nothing is carried forward
//   how much of the pair went with its gap: core state-horizon, copied
//
// WHAT IT IS NOT: a signal. The Evidence Book's entries are named in EVIDENCE and their verdicts are read from the book when the route answers, so a changed verdict shows.
// Pure: no fetch, no DOM, now is passed in. Served by /api/core/rate-gap (server.js), drawn by js/terminal/rateGapView.js. Tested in js/core/rateGap.test.mjs.
import { legSeries, gapSeries, gapOf, PAIRS } from './ratesRead.js';
import { waitReason, dayMon } from '../terminal/boeCurveNote.js';

export const VERSION = 'core-rgap-1';
/** How many dated days the chart draws at most (about six months of sessions). */
export const DRAW = 130;
export const CCYS2 = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD'], CCYS10 = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD'];
/** The Evidence Book entries behind the sentence under the chart. */
export const EVIDENCE = ['g10-2y-gap-l20h5', 'g10-2y-gap-l20h20', 'nonus-yield-gap-direction', 'yields-to-fx-direction', 'yield-spread-sleeve', 'yield-gap-shock-bidask'];
export const VERDICT = 'What we found when we tested it: a pair moves with its rate gap on the day, not after it. The 20-day move in the 2-year gap did not rank currencies over the next 5 or 20 days (about 5,400 days, 2005 to 2026), and betting that price comes back to the gap did not hold up on a re-test. One narrower rule, only the extreme 5-day moves, is still unproven either way. So this describes; it does not point anywhere.';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const isoD = t => new Date(t).toISOString().slice(0, 10);
export const signed = (v, dp = 1) => (Number(Math.abs(v).toFixed(dp)) === 0 ? (0).toFixed(dp) : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(dp)}`);
const nice = m => `${m.slice(0, 3)}/${m.slice(3)}`;
/** "EURUSD" -> ['EUR', 'USD']; null for a market that is not a pair of two currencies this read could hold. */
export const legsOf = m => (/^[A-Z]{6}$/.test(m) && (PAIRS.includes(m) || PAIRS.includes(m.slice(3) + m.slice(0, 3))) ? [m.slice(0, 3), m.slice(3)] : null);

/** The close on `date`, or the last one before it when that day has none (at most 4 days back). closes: [{ date, value }] oldest first. */
export function closeOn(closes, date) {
  let c = null; for (const p of closes ?? []) { if (p.date > date) break; c = p; }
  return c && (Date.parse(date) - Date.parse(c.date)) / 864e5 <= 4 ? c : null;
}
/** The gap's reading beside the price over the same days, and the sentence. g: a rates-read pair (or gapOf). */
export function readingOf(market, tenor, g, closes, now) {
  if (!g?.ok || !fin(g.bp)) return { ok: false, tenor, why: g?.why ?? g?.staleWhy ?? 'no gap is held' };
  const d = g.chg?.d20 ?? null, a = d?.fromDate ? closeOn(closes, d.fromDate) : null, b = closeOn(closes, g.date), last = (closes ?? []).at(-1) ?? null;
  const pct = fin(d?.bp) && a && b ? r2((b.value / a.value - 1) * 100) : null, base = market.slice(0, 3), quote = market.slice(3);
  const sinceClose = last && b && last.date > g.date ? { pct: r2((last.value / b.value - 1) * 100), to: last.date } : null;
  const out = { ok: true, tenor, bp: g.bp, date: g.date, estimated: !!g.estimated, legs: g.legs ?? null, chg20: d && fin(d.bp) ? { bp: d.bp, from: d.fromDate, to: d.toDate } : null, pricePct: pct, since: sinceClose };
  const small = fin(d?.bp) && Math.abs(d.bp) < 1, flat = fin(pct) && Math.abs(pct) < 0.1;
  out.same = fin(d?.bp) && fin(pct) && !small && !flat ? Math.sign(d.bp) === Math.sign(pct) : null;
  const y = t => dayMon(t);
  out.words = !out.chg20 ? `The ${tenor}-year gap is ${signed(g.bp)} bp on ${y(g.date)}${d?.why ? `; no 20-session move: ${d.why}` : ''}.`
    : `Over the 20 sessions from ${y(d.fromDate)} to ${y(d.toDate)} the ${tenor}-year gap ${small ? `barely moved (${signed(d.bp)} bp)` : `moved ${signed(d.bp)} bp, in ${d.bp > 0 ? base : quote}'s favour,`}${fin(pct) ? ` while ${nice(market)} ${flat ? `barely moved (${signed(pct, 2)}%)` : `${pct > 0 ? 'rose' : 'fell'} ${Math.abs(pct).toFixed(2)}%`}` : ''}${out.same == null ? '' : out.same ? ': they went the same way' : ': they went opposite ways'}.`;
  if (sinceClose && (now - Date.parse(`${g.date}T12:00:00Z`)) / 864e5 > 4) out.words += ` No newer gap has printed; ${nice(market)} has moved ${signed(sinceClose.pct, 2)}% since then (to the ${y(sinceClose.to)} close).`;
  return out;
}

/** Which side stopped the line, in words: the leg whose last print is the older one, with its publisher's reason. null when the newest day both hold is current. */
export function waitOf(legs, series, now) {
  const L = legs.map((c, i) => [c, series[i]?.at(-1)?.date ?? null]).filter(([, d]) => d).sort((a, b) => (a[1] < b[1] ? -1 : 1));
  for (const [c, d] of L) { const w = waitReason(c, d, now); if (w) return { ccy: c, date: d, word: w.word, why: w.why }; }
  return null;
}

/**
 * The route's answer for one pair. inp: { rr (the rates-read envelope), y2 { CCY: [{date, value}] }, est { CCY: points }, y10 { CCY: [{date, value}] }, closes [{date, value}],
 * horizon (the state-horizon envelope), book (id -> { verdict, date }) }, today = the London date.
 */
export function answer(market, inp, now, today = isoD(now)) {
  const legs = legsOf(market), base = { ok: false, version: VERSION, layer: 4, market, at: new Date(now).toISOString() };
  if (!legs) return { ...base, error: `${market} is not a pair with a yield on each side` };
  const [a, b] = legs, cut = s => s.filter(p => p.date <= today).slice(-DRAW), closes = (inp.closes ?? []).filter(p => fin(p.value) && ![0, 6].includes(new Date(`${p.date}T12:00:00Z`).getUTCDay()));
  const pts = (m, c) => legSeries(m?.[c], null, today), l2 = legs.map(c => legSeries(inp.y2?.[c], inp.est?.[c] ?? null, today)), l10 = legs.map(c => pts(inp.y10, c));
  const s2 = cut(gapSeries(l2[0], l2[1])), s10 = cut(gapSeries(l10[0], l10[1]));
  const direct = inp.rr?.data?.pairs?.[market] ?? null, g2 = direct?.ok ? direct : gapOf(l2[0], l2[1], today, [a, b]), g10raw = gapOf(l10[0], l10[1], today, [a, b]);
  const miss = (l, t) => { const m = legs.filter((_, i) => !l[i].length); return m.length ? `no daily ${t}-year yield is held for ${m.join(' or ')}` : null; };
  const read = { y2: readingOf(market, 2, miss(l2, 2) ? { ok: false, why: miss(l2, 2) } : g2, closes, now), y10: readingOf(market, 10, miss(l10, 10) ? { ok: false, why: miss(l10, 10) } : g10raw, closes, now) };
  const from = [s2[0]?.date, s10[0]?.date].filter(Boolean).sort()[0] ?? null, it = (inp.horizon?.data?.items ?? []).find(x => x.id === market), yc = (it?.components ?? []).find(c => c.id === 'yield');
  const row = p => (p.estimated ? [p.date, Math.round(p.bp * 10) / 10, 1] : [p.date, Math.round(p.bp * 10) / 10]);
  return { ...base, ok: s2.length > 1 || s10.length > 1, asOf: closes.at(-1) ? `${closes.at(-1).date}T00:00:00.000Z` : null, today, base: a, quote: b,
    series: { y2: s2.map(row), y10: s10.map(row), price: from ? closes.filter(p => p.date >= from).map(p => [p.date, p.value]) : [],
      // each side's own yield, to its own newest day, so a reader sees which side moved the gap (panel review, 1 Jan 2027)
      legs2: Object.fromEntries(legs.map((c, i) => [c, cut(l2[i]).map(p => [p.date, Math.round(p.value * 1000) / 1000])])), legs10: Object.fromEntries(legs.map((c, i) => [c, cut(l10[i]).map(p => [p.date, Math.round(p.value * 1000) / 1000])])) },
    read, wait: { y2: waitOf(legs, l2, now), y10: waitOf(legs, l10, now) },
    link: yc?.held && fin(yc.value) ? { pct: Math.round(yc.value), words: yc.link, window: yc.window, sessions: it.n ?? 63, asOf: it.asOf } : null,
    notes: legs.includes('EUR') ? ['The euro 2-year is the ECB\'s curve of AAA euro-area bonds; the 10-year is the German Bund.'] : [],
    verdict: VERDICT, evidence: EVIDENCE.map(id => ({ id, verdict: inp.book?.[id]?.verdict ?? null, date: inp.book?.[id]?.date ?? null })),
    ...(s2.length > 1 || s10.length > 1 ? {} : { error: read.y2.why ?? read.y10.why ?? 'no gap is held for this pair' }) };
}
