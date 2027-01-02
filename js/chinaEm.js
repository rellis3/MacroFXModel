/**
 * CHINA AND EMERGING MARKETS board (owner yes, 2026-12-28; the site review: "no China or emerging markets"). The desk read four EM currencies (js/emGauges.js)
 * and nothing of the economies behind them. This adds the macro side, from sources that answer without a key:
 *   China      policy rate (BIS, already held by /api/world-rates), 10-year yield, exports y/y and business confidence (OECD key indicators, monthly),
 *              inflation y/y (OECD prices), the yuan (the EM gauges' USD/CNH)
 *   EM         policy rates and where each bank is in its cycle (BIS), inflation where the OECD holds it, and the two ICE BofA emerging-market credit
 *              spreads on FRED (corporate, and high yield)
 * WHAT IT IS NOT. Not the NBS or Caixin PMI: those are licensed and no free feed carries them; the OECD's business-confidence balance for China is shown under its
 * own name. China's yields are the central depository's daily figures (ChinaBond, 2027-01-02); the OECD's monthly average stands in when that page does not answer. No release-against-consensus: the calendars hold no Chinese
 * releases. It describes. Nothing here is tested for direction, and nothing enters a score.
 *
 * Pure: no fetch, no clock (now passed in). Tested in js/chinaEm.test.mjs.
 */
import { oecdSeries } from './core/nationalStats.js';

export const OECD_FILES = {
  // REF_AREA.FREQ.MEASURE.UNIT_MEASURE.ACTIVITY.ADJUSTMENT.TRANSFORMATION
  kei: 'OECD.SDD.STES,DSD_KEI@DF_KEI,/CHN.M.IRLT+EX+BCICP....',
  cpi: 'OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL,/CHN+IND+BRA+MEX+ZAF+TUR.M.N.CPI.PA._T.N.GY',
};
/** BIS consumer prices, the bulk file (one row an observation, 18 MB unzipped): the y/y series for the economies whose OECD series ended (Mexico 2024, South Africa and Turkey 2025). */
export const BIS_CPI_BULK_URL = 'https://data.bis.org/static/bulk/WS_LONG_CPI_csv_flat.zip';
/** The file's text -> { ISO2: [{ date: 'YYYY-MM-01', value }] ascending } for the monthly year-on-year rows of `areas`, from `from` on. */
export function bisCpiSeries(csv, areas = EM_BANKS.map(b => b[0]), from = '2015-01') {
  const want = new Set(areas), out = Object.fromEntries(areas.map(a => [a, []])), rx = /^[^,]*,[^,]*,[^,]*,M: Monthly,([A-Z0-9]{2}): [^,]*,"771:[^"]*",(\d{4}-\d{2}),(-?[\d.]+),/;
  let i = 0; const s = String(csv ?? '');
  while (i < s.length) { let j = s.indexOf('\n', i); if (j < 0) j = s.length; if (s.startsWith('dataflow', i) && s.indexOf(',M: Monthly,', i) > 0) { const m = rx.exec(s.slice(i, j)); if (m && want.has(m[1]) && m[2] >= from && Number.isFinite(+m[3])) out[m[1]].push({ date: `${m[2]}-01`, value: +m[3] }); } i = j + 1; }
  for (const a of areas) out[a].sort((x, y) => (x.date < y.date ? -1 : 1));
  return out;
}
/** China's government bond yields, every weekday: the China Central Depository's (ChinaBond) own English page, one table of nine maturities. */
export const CHINABOND_URL = 'https://yield.chinabond.com.cn/cbweb-czb-web/czb/moreInfo?locale=en_US&nameType=1';
/** The page's text -> { date, y2, y10 }, each { value (%), bp (on the day), bp1y }, or null when the table is not as expected. A yield outside 0 to 10% is not believed. */
export function chinaBondYields(html) {
  const s = String(html ?? ''), i = s.indexOf('id="gjqxData"'); if (i < 0) return null;
  const cells = [...s.slice(i).matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map(m => m[1].trim()), date = cells.find(x => /^\d{4}-\d{2}-\d{2}$/.test(x)); if (!date || cells[2] !== 'Yield(%)' || !/^Daily Change/.test(cells[3])) return null;
  const of = t => { const k = cells.indexOf(t), v = k < 0 ? [] : [1, 2, 4].map(j => parseFloat(cells[k + j])); return Number.isFinite(v[0]) && v[0] > 0 && v[0] < 10 ? { value: v[0], bp: Number.isFinite(v[1]) ? v[1] : null, bp1y: Number.isFinite(v[2]) ? v[2] : null } : null; };
  const y10 = of('10Yr'); return y10 ? { date, y2: of('2Yr'), y10 } : null;
}
export const FRED_SPREADS = { corp: { id: 'BAMLEMCBPIOAS', label: 'EM corporate spread' }, hy: { id: 'BAMLEMHBHYCRPIOAS', label: 'EM high-yield spread' } };
export const EM_BANKS = [['CN', 'China'], ['IN', 'India'], ['BR', 'Brazil'], ['MX', 'Mexico'], ['ZA', 'South Africa'], ['TR', 'Turkey']];
const CPI_AREA = { CN: 'CHN', IN: 'IND', BR: 'BRA', MX: 'MEX', ZA: 'ZAF', TR: 'TUR' };

const fin = Number.isFinite, r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const DAY = 864e5;
/** The newest point of a monthly series with its age: { value, date, ageDays, behind } (behind = more than `maxDays` old, counted from the month's end). */
function latest(points, now, maxDays = 100) {
  const p = (points ?? []).at(-1); if (!p) return null;
  const end = new Date(`${p.date.slice(0, 7)}-01T00:00:00Z`); end.setUTCMonth(end.getUTCMonth() + 1);
  const ageDays = Math.max(0, Math.floor((now - end.getTime()) / DAY));
  return { value: r2(p.value), date: p.date.slice(0, 7), ageDays, behind: ageDays > maxDays, prev: r2(points.at(-2)?.value ?? null), yearAgo: r2(points.find(q => q.date.slice(0, 7) === `${+p.date.slice(0, 4) - 1}${p.date.slice(4, 7)}`)?.value ?? null), spark: points.slice(-36).map(q => r2(q.value)) };
}
const safe = fn => { try { return fn(); } catch { return []; } };

/** A daily spread series in percent -> basis points now, its change over 20 sessions, where it sits in the last year, and a weekly line. */
export function spreadRead(points, now) {
  const p = (points ?? []).filter(x => fin(x?.value)); if (p.length < 30) return null;
  const last = p.at(-1), bp = v => Math.round(v * 100), yr = p.slice(-252).map(x => x.value);
  return { bp: bp(last.value), date: last.date, ageDays: Math.max(0, Math.floor((now - Date.parse(`${last.date}T00:00:00Z`)) / DAY)), chg20d: p.length > 20 ? bp(last.value) - bp(p.at(-21).value) : null,
    pct1y: Math.round((yr.filter(v => v <= last.value).length / yr.length) * 100), lo1y: bp(Math.min(...yr)), hi1y: bp(Math.max(...yr)), spark: p.slice(-252).filter((_, i) => i % 5 === 0).map(x => bp(x.value)) };
}

/**
 * keiCsv / cpiCsv: the OECD files' text. corp / hy: [{ date, value }] daily, percent. wr: /api/world-rates. em: /api/em-gauges. errors: { source: message }.
 * A source that did not answer leaves its figures null and its name in `errors`; nothing is filled in.
 */
export function buildChinaEm({ keiCsv = null, cpiCsv = null, bisCpi = null, corp = null, hy = null, wr = null, em = null, cgb = null, errors = {}, now = Date.now() } = {}) {
  const kei = (m, extra = {}) => (keiCsv ? safe(() => oecdSeries(keiCsv, { REF_AREA: 'CHN', FREQ: 'M', MEASURE: m, ...extra })) : []);
  const cpi = a => (cpiCsv ? safe(() => oecdSeries(cpiCsv, { REF_AREA: a, FREQ: 'M' })) : []);
  const bank = id => { const b = wr?.banks?.[id]; return b && fin(b.rate) ? { rate: b.rate, date: b.asOfDay ?? b.asOf ?? null, change3m: b.change3m ?? null, change12m: b.change12m ?? null, cycle: b.cycle ?? null, stale: !!b.stale } : null; };
  const cnh = em?.pairs?.USDCNH?.ok ? { last: em.pairs.USDCNH.last, date: em.pairs.USDCNH.date, chg5d: em.pairs.USDCNH.chg5d, chg20d: em.pairs.USDCNH.chg20d } : null;
  const china = {
    policy: bank('CN'),
    y10: latest(kei('IRLT'), now),
    cpi: latest(cpi('CHN'), now),
    exports: latest(kei('EX', { TRANSFORMATION: 'GY' }), now),
    confidence: latest(kei('BCICP'), now),
    cnh, cgb: cgb?.y10 ? cgb : null,
  };
  const emRows = EM_BANKS.filter(([id]) => id !== 'CN').map(([id, name]) => ({ id, name, policy: bank(id), cpi: latest(cpi(CPI_AREA[id]), now) }))
    // an inflation print the OECD stopped updating (Mexico 2024, South Africa and Turkey 2025) is not today's inflation: it is left out and named, and no real rate is drawn from it
    // ... unless the BIS holds a current one for it (2026-12-28): the same y/y measure, from each country's own statistics office
    .map(r => { if (r.cpi && !r.cpi.behind) return r; const b = latest(bisCpi?.[r.id], now); return b && !b.behind ? { ...r, cpi: { ...b, source: 'BIS' } } : r; })
    .map(r => (r.cpi?.behind ? { ...r, cpi: null, cpiEnded: r.cpi.date } : r)).map(r => ({ ...r, real: r.policy && r.cpi ? r2(r.policy.rate - r.cpi.value) : null }));
  const credit = { corp: spreadRead(corp, now), hy: spreadRead(hy, now) };
  const held = [china.policy, china.cgb ?? china.y10, china.cpi, china.exports, china.confidence, china.cnh, credit.corp, credit.hy, ...emRows.map(r => r.policy)].filter(Boolean).length;
  const dates = [credit.corp?.date, credit.hy?.date, cnh?.date].filter(Boolean).sort();
  return { ok: held > 0, asOf: dates.at(-1) ?? null, china, em: { rows: emRows, credit }, held, errors,
    sources: { policy: 'BIS central bank policy rates', chinaMonthly: 'OECD key economic indicators (monthly)', chinaYields: 'ChinaBond, daily', cpi: 'OECD consumer prices, y/y; BIS consumer prices where the OECD series has ended', credit: 'ICE BofA emerging-market option-adjusted spreads (FRED)', fx: 'OANDA daily closes' },
    note: `Described, not tested. China has no licensed PMI feed here: the figure shown is the OECD business-confidence balance. ${china.cgb ? 'The 10-year yield is the day\u2019s figure from China\u2019s central bond depository.' : 'The 10-year yield is a monthly average.'} A real rate is the policy rate less the latest inflation print.` };
}
