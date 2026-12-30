/**
 * The January morning panels against their sources, for the site's own check (_pcRun in server.js): the rate gap chart, and the panels that copy a figure another page prints.
 * Pure: the inputs are the routes' own payloads, the output is groups for checkSame (js/jarvis/publishedCheck.js). A route that did not answer is skipped, and two figures are only
 * held against each other when they carry the same date.
 */
import { CCYS8, lastSurprise } from '../core/ccyLine.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), RG = '/api/core/rate-gap';
/** gaps: { PAIR: the rate-gap answer }, rr: core rates-read, gy: /api/global-yields (its 10-year gap is the currency minus the US). */
export function rateGapChecks({ gaps = {}, rr = null, gy = null } = {}) {
  const same = [];
  for (const [m, a] of Object.entries(gaps)) {
    if (!a?.ok) continue;
    const p = rr?.data?.pairs?.[m], y2 = a.read?.y2, y10 = a.read?.y10;
    if (y2?.ok && fin(p?.bp) && p.date === y2.date) { same.push({ key: `rg:${m}:2y`, label: `${m} 2-year gap on the chart`, tol: 0.11, items: [{ route: RG, value: y2.bp, date: y2.date }, { route: '/api/core/rates-read', value: p.bp, date: p.date }] });
      const last = a.series?.y2?.at(-1); if (last) same.push({ key: `rg:${m}:2yline`, label: `${m} 2-year gap, the last point drawn`, tol: 0.11, items: [{ route: RG, value: last[1], date: last[0] }, { route: '/api/core/rates-read', value: p.bp, date: p.date }] });
      if (fin(y2.chg20?.bp) && fin(p.chg?.d20?.bp)) same.push({ key: `rg:${m}:2y20`, label: `${m} 20-session move in the 2-year gap on the chart`, tol: 0.11, items: [{ route: RG, value: y2.chg20.bp }, { route: '/api/core/rates-read', value: p.chg.d20.bp }] }); }
    const usd = m.endsWith('USD') ? 1 : m.startsWith('USD') ? -1 : 0, r = usd ? (gy?.rows ?? []).find(x => x.ccy === (usd > 0 ? m.slice(0, 3) : m.slice(3))) : null;
    if (y10?.ok && fin(r?.gap10ToUs) && r.gap10AsOf === y10.date) same.push({ key: `rg:${m}:10y`, label: `${m} 10-year gap on the chart`, tol: 0.11, items: [{ route: RG, value: y10.bp, date: y10.date }, { route: '/api/global-yields', value: usd * r.gap10ToUs, date: r.gap10AsOf }] });
  }
  return { same };
}

/** The price at 00:00 London, the start of every "since 00:00 London" on the overnight strip and the dollar panel: the live layer's against the session ranges', on one date. */
export function openChecks({ ml = null, refs = null } = {}) {
  const same = [];
  for (const [m, r] of Object.entries(refs?.data?.instruments ?? {})) {
    const o = ml?.markets?.[m]?.open; if (!fin(o) || !fin(r?.dayOpen) || r.date !== ml.date) continue;
    same.push({ key: `on:${m}:open`, label: `${m} at 00:00 London`, pctTol: 0.02, items: [{ route: '/api/market-live', value: o, date: ml.date }, { route: '/api/core/session-refs', value: r.dayOpen, date: r.date }] });
  }
  return { same };
}

/**
 * The one line per currency against the pages it copies: the last surprise's z against the calendar's row for the same print (matched on currency, minute and the two figures, since
 * the lists name a release differently), and the policy rate in the rates read against the page's policy row (the Fed at its midpoint in one, its upper bound in an older feed: skipped).
 */
export function ccyLineChecks({ sz = null, cal = null, rr = null, pr = null } = {}) {
  const same = [], rows = cal?.data?.rows ?? [];
  for (const c of CCYS8) {
    const L = lastSurprise(sz?.data?.releases, c), m = !L ? [] : rows.filter(r => r.ccy === c && r.ms === L.ms && r.actual === L.actual && r.estimate === L.estimate);
    if (m.length === 1 && fin(L.z) && fin(m[0].z)) same.push({ key: `cl:${c}:z`, label: `${c}'s last surprise, z`, tol: 0.011, items: [{ route: '/api/core/surprise-z', value: L.z }, { route: '/api/core/event-calendar', value: m[0].z }] });
    const a = rr?.data?.ccys?.[c]?.policy, b = pr?.rates?.[c];
    if (c !== 'USD' && fin(a?.rate) && fin(b?.rate) && a.asOf === b.asOf) same.push({ key: `cl:${c}:policy`, label: `${c} policy rate`, tol: 0.001, items: [{ route: '/api/core/rates-read', value: a.rate, date: a.asOf }, { route: '/api/policy-rates', value: b.rate, date: b.asOf }] });
  }
  return { same };
}

/**
 * The macro grid (Economy, the currency pop-ups) against the one calendar: the z of each cell's newest print, and the day of its next release. On 2026-12-30 the grid carried its own
 * z scale and an old list of releases, so one print had two z values and next week's payrolls read "no release in the next 9 days".
 */
export function macroGridChecks({ mb = null, cal = null } = {}) {
  const same = [], rows = cal?.data?.rows ?? [], MB = '/api/macro-engines-board', CAL = '/api/core/event-calendar';
  for (const [c, fams] of Object.entries(mb?.cells ?? {})) for (const [f, x] of Object.entries(fams ?? {})) {
    const m = rows.filter(r => r.ccy === c && r.ms === x?.ms && r.actual === x?.actual && fin(r.z));
    if (m.length === 1 && fin(x?.z)) same.push({ key: `mg:${c}:${f}:z`, label: `${c} ${f}, surprise z of the newest print`, tol: 0.011, items: [{ route: MB, value: x.z }, { route: CAL, value: m[0].z }] });
    const n = x?.next, k = !fin(n?.ms) ? null : rows.filter(r => r.ccy === c && r.event === n.event && r.status === 'upcoming').sort((a, b) => a.ms - b.ms)[0];
    if (k) same.push({ key: `mg:${c}:${f}:next`, label: `${c} ${f}, days to the next release`, tol: 0.05, items: [{ route: MB, value: Math.round(n.ms / 864e3) / 100 }, { route: CAL, value: Math.round(k.ms / 864e3) / 100 }] });
  }
  return { same };
}

/** The history line on "Are these calls any good?" against the swing book it is copied from, when both hold the same last closed trade. */
export function callRecordChecks({ rec = null, book = null } = {}) {
  const h = rec?.history, to = (book?.trades ?? []).filter(t => t.status === 'closed').map(t => t.exitDate).filter(Boolean).sort().at(-1), s = book?.stats?.all;
  if (!h || !s || !to || h.to !== to) return { same: [] };
  const two = (k, label, a, b, tol) => ({ key: `cr:${k}`, label, tol, items: [{ route: '/api/core/bias-call/record', value: a, date: to }, { route: '/api/core/swing-book/book', value: b, date: to }] });
  return { same: [two('n', "The engine's closed trades", h.closed, s.n, 0), two('mean', "The engine's average closed trade, in usual days' moves", h.mean, s.meanSigma, 0.001)].filter(x => x.items.every(i => fin(i.value))) };
}

/** How much a release usually moves its home currency: the calendar's figure against the release study's own line for the same market, and the morning sheet's copy of it. */
export function homeMoveChecks({ cal = null, sheet = null } = {}) {
  const same = [], H = cal?.data?.homeMoves, RT = '/api/core/event-calendar', at = k => H?.series?.[H?.rows?.[k]];
  for (const [k, im] of Object.entries(cal?.data?.releaseImpact ?? {})) { const h = at(k); if (h && h.pair === im.market && fin(im.usual30Pct) && fin(h.all?.m30?.[0])) same.push({ key: `hm:${k}`, label: `${im.country} ${im.event}: usual first 30 minutes on ${h.pair} (%)`, tol: 0.0011, items: [{ route: `${RT} homeMoves`, value: h.all.m30[0] / 100 }, { route: `${RT} releaseImpact`, value: im.usual30Pct }] }); }
  const seen = new Set();
  for (const e of Object.values(sheet?.sheets ?? {}).flatMap(s => s?.events?.today ?? [])) { const h = at(e.key); if (seen.has(e.key)) continue; seen.add(e.key); if (h && fin(e.home?.all?.m30?.[0]) && fin(h.all?.m30?.[0])) same.push({ key: `hms:${e.key}`, label: `${e.ccy} ${e.name}: usual first 30 minutes on the morning sheet (bp)`, tol: 0.05, items: [{ route: '/api/core/morning-sheet', value: e.home.all.m30[0] }, { route: RT, value: h.all.m30[0] }] }); }
  return { same };
}
