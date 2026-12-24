/**
 * The credit cycle by economy, from two BIS datasets (bulk files on data.bis.org, keyless):
 *   credit gap   (WS_CREDIT_GAP): private non-financial credit to GDP minus its own long-run trend, in points of GDP
 *   debt service (WS_DSR): the share of private non-financial income going on interest and repayments
 * Quarterly and about two quarters late: the slow backdrop for where high rates bite. NOT tested as a direction signal.
 * The BIS publishes no debt service ratio for the euro area or New Zealand: those stay null.
 *
 * Pure. Tested in js/creditCycle.test.mjs.
 */
import { csvRows } from './globalBoards.js';

export const CREDIT_GAP_URL = 'https://data.bis.org/static/bulk/WS_CREDIT_GAP_csv_col.zip';
export const DSR_URL = 'https://data.bis.org/static/bulk/WS_DSR_csv_col.zip';
export const ECONOMIES = { US: ['USD', 'United States'], XM: ['EUR', 'Euro area'], GB: ['GBP', 'United Kingdom'], JP: ['JPY', 'Japan'], AU: ['AUD', 'Australia'], NZ: ['NZD', 'New Zealand'], CA: ['CAD', 'Canada'], CH: ['CHF', 'Switzerland'], CN: ['CNY', 'China'] };
/** The Basel guide's own lines for the gap (points of GDP): the countercyclical buffer starts at 2 and is full at 10. */
export const GAP_BANDS = { raised: 2, high: 10 };

/** Bulk CSV (one row per series, one column per quarter) -> { area: [{ period: 'YYYY-Qn', value }] }, rows picked by `keep(row)`. */
export function parseQuarterly(text, keep) {
  const rows = csvRows(text), head = rows[0] ?? [];
  const quarters = head.map((h, i) => [h, i]).filter(([h]) => /^\d{4}-Q[1-4]$/.test(h));
  if (head.indexOf('BORROWERS_CTY') < 0 || !quarters.length) throw new Error('BIS bulk CSV: unexpected header');
  const out = {};
  for (const r of rows.slice(1)) {
    const row = Object.fromEntries(head.map((h, i) => [h, r[i]]));
    if (!row.BORROWERS_CTY || !keep(row)) continue;
    const s = quarters.map(([period, i]) => ({ period, value: parseFloat(r[i]) })).filter(x => Number.isFinite(x.value)).sort((a, b) => a.period.localeCompare(b.period));
    if (s.length) out[row.BORROWERS_CTY] = s;
  }
  return out;
}
export const parseGap = text => parseQuarterly(text, r => r.CG_DTYPE === 'C' && r.TC_BORROWERS === 'P' && r.TC_LENDERS === 'A');
export const parseDsr = text => parseQuarterly(text, r => r.DSR_BORROWERS === 'P');

const r1 = v => (Number.isFinite(v) ? +v.toFixed(1) : null);
const yearBefore = p => `${Number(p.slice(0, 4)) - 1}${p.slice(4)}`;
const quarterEnd = p => `${p.slice(0, 4)}-${['03-31', '06-30', '09-30', '12-31'][Number(p.at(-1)) - 1]}`;
function read(s) {
  const last = s?.at(-1); if (!last) return null;
  const was = s.find(x => x.period === yearBefore(last.period));
  return { value: r1(last.value), chg1y: was ? r1(last.value - was.value) : null, period: last.period,
    pctile: Math.round(100 * s.filter(x => x.value <= last.value).length / s.length), since: s[0].period };
}
export const gapBand = g => (g == null ? null : g >= GAP_BANDS.high ? 'far above trend' : g >= GAP_BANDS.raised ? 'above trend' : g > -GAP_BANDS.raised ? 'near trend' : 'below trend');

/** { gap, dsr } (parsed) -> { asOf, period, rows: [{ area, ccy, name, gap, band, dsr }] }. */
export function creditCycle({ gap = {}, dsr = {} }) {
  const rows = Object.entries(ECONOMIES).map(([area, [ccy, name]]) => {
    const g = read(gap[area]), d = read(dsr[area]);
    return { area, ccy, name, gap: g, band: gapBand(g?.value), dsr: d };
  }).filter(r => r.gap || r.dsr);
  const period = rows.flatMap(r => [r.gap?.period, r.dsr?.period]).filter(Boolean).sort().at(-1) ?? null;
  return { period, asOf: period ? quarterEnd(period) : null, rows };
}
