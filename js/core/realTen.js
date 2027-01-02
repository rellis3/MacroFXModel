// js/core/realTen.js: THE 10-YEAR YIELD AFTER INFLATION, one measure for every country (panel review, 1 Jan 2027). The bank table set the US inflation-protected yield (+3.01%)
// beside "10-year less inflation" for the others, so Australia read -0.08% against the US: 3.1 points apart, where the like-for-like gap is 1.6.
//   value    the 10-year yield less the latest consumer-price inflation, the SAME sum for all eight. Daily yield where one is held; else the last monthly average, and it says so.
//   indexed  the yield on an inflation-protected bond where the site holds one (US, Australia). A different measure: what buyers accept over the inflation they EXPECT, not the last
//            print. Its own column, never mixed with the first.
// Arithmetic on stored figures, nothing fitted. Pure: no fetch, no clock. Tested in realTen.test.mjs.
const fin = v => v != null && v !== '' && Number.isFinite(+v), r2 = v => Math.round(v * 100) / 100;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const INDEXED_ID = { USD: 'US_REAL_10Y', AUD: 'AU_REAL_10Y' };
const ymd = d => /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? ''));
const dayW = d => { const m = ymd(d); return m ? `${+m[3]} ${MON[+m[2] - 1]}` : ''; }, monW = d => { const m = ymd(d); return m ? `${MON[+m[2] - 1]} ${m[1]}` : ''; };
/**
 * When an inflation figure is from, in words that are true of what the store holds. Some rows are dated by the month measured (always the 1st), some by the day the figure came out
 * ("2026-12-13"), and the two were printed alike. { kind: 'month' | 'out', text: "Nov 2026" | "out 16 Dec" }.
 */
export function inflationWhen(row) {
  const m = ymd(row?.date); if (!m) return null;
  if (row?.cadence === 'quarterly') return { kind: 'month', text: row.release?.period ?? monW(row.date) };
  return m[3] === '01' ? { kind: 'month', text: monW(row.date) } : { kind: 'out', text: `out ${dayW(row.date)}` };
}
/** yields = /api/global-yields rows; levels = econ-levels data.ccys; monthly = /api/real-yield byCcy; indexed = /api/real-yields rows. -> { CCY: { value, y10, y10On, cpi, cpiWhen, monthly, indexed } } */
export function realTen({ yields = [], levels = {}, monthly = {}, indexed = [] } = {}, ccys = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD']) {
  const Y = Object.fromEntries((yields ?? []).map(r => [r.ccy, r])), I = Object.fromEntries((indexed ?? []).filter(r => !r?.missing && fin(r?.value)).map(r => [r.id, r])), out = {};
  for (const c of ccys) {
    const y = Y[c], cp = levels?.[c]?.cpiHeadline, m = monthly?.[c], ix = I[INDEXED_ID[c]] ?? null, side = ix ? { indexed: { value: r2(+ix.value), date: ix.date } } : {};
    if (fin(y?.y10) && fin(cp?.value)) out[c] = { value: r2(y.y10 - cp.value), y10: r2(+y.y10), y10On: y.y10AsOf ?? y.asOf ?? null, cpi: +cp.value, cpiWhen: inflationWhen(cp)?.text ?? null, monthly: false, ...side };
    else if (fin(m?.latestY10) && fin(m?.latestCpiYoy)) out[c] = { value: r2(m.latestY10 - m.latestCpiYoy), y10: +m.latestY10, y10On: m.latestDate ?? null, cpi: +m.latestCpiYoy, cpiWhen: monW(m.latestDate), monthly: true, ...side };
    else if (ix) out[c] = { value: null, ...side };
  }
  return out;
}
const pc = v => `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(2)}%`;
/** The two cells of the bank table: { text, sub, title, indexed: { text, sub } | null } per currency. */
export function realCells(R) {
  return Object.fromEntries(Object.entries(R ?? {}).map(([c, x]) => [c, { text: fin(x.value) ? pc(x.value) : null, sub: fin(x.value) ? (x.monthly ? `${monW(x.y10On)} average` : dayW(x.y10On)) : null,
    title: fin(x.value) ? `10-year yield ${x.y10.toFixed(2)}% (${x.monthly ? `monthly average, ${monW(x.y10On)}` : dayW(x.y10On)}) less inflation ${x.cpi}% (${x.cpiWhen ?? 'undated'}). The same sum for every country.` : '',
    indexed: x.indexed ? { text: pc(x.indexed.value), sub: dayW(x.indexed.date) } : null }]));
}
