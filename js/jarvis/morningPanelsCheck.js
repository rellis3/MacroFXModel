/**
 * The January morning panels against their sources, for the site's own check (_pcRun in server.js): the rate gap chart, and the panels that copy a figure another page prints.
 * Pure: the inputs are the routes' own payloads, the output is groups for checkSame (js/jarvis/publishedCheck.js). A route that did not answer is skipped, and two figures are only
 * held against each other when they carry the same date.
 */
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
