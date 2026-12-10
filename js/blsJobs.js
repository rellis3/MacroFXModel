// The US jobs report straight from the Bureau of Labor Statistics (api.bls.gov), for the live surprise reader.
//
// The free calendar feed (Nasdaq) posts the payrolls actual 40-55 minutes after 08:30 New York; the BLS API has it within a minute.
// Three series give the three headline numbers the calendar carries, in the calendar's own units:
//   CES0000000001  total nonfarm employment, thousands (seasonally adjusted) -> payrolls change = this month - last month, "K"
//   LNS14000000    unemployment rate, % (seasonally adjusted)                 -> as printed, one decimal
//   CES0500000003  average hourly earnings, all private, $ (SA)               -> m/m % change, one decimal
// "previous" for payrolls is last month's change as revised today (the calendar's "previous"), which the jobs read uses for the revision.
// A month is used only when it is the one the release reports on: the month before the release month (a delayed release falls back to Nasdaq).
// No key: v1 allows 25 queries a day per IP, so the server asks only in the first hour after a US jobs release (BLS_KEY uses v2, 500 a day).

export const BLS_SERIES = { level: 'CES0000000001', unemployment: 'LNS14000000', ahe: 'CES0500000003' };
// The rest of the report, asked in the same query (v1 takes up to 25 series): context against last month, no consensus, never in the score.
export const BLS_CONTEXT_SERIES = { private: 'CES0500000001', hours: 'CES0500000002', u6: 'LNS13327709', participation: 'LNS11300000', household: 'LNS12000000', partTimeEcon: 'LNS12032194' };
export const BLS_EVENTS = [
  { key: 'jobs', re: /^non-?farm (employment change|payrolls)$/i, report: 'jobs' },
  { key: 'unemployment', re: /^unemployment rate$/i, report: 'jobs' },
  { key: 'ahe', re: /^average hourly earnings m\/m$/i, report: 'jobs' },
  // US CPI (2026-12-10): the 10 Dec CPI was still missing from Nasdaq 25 minutes after 08:30 New York, so the special, the desk and the tracker had no print.
  { key: 'cpi', re: /^cpi m\/m$/i, report: 'cpi' },
  { key: 'cpiYoy', re: /^cpi y\/y$/i, report: 'cpi' },
  { key: 'core', re: /^core cpi m\/m$/i, report: 'cpi' },
  { key: 'coreYoy', re: /^core cpi y\/y$/i, report: 'cpi' },
];
/** CPI-U indexes: m/m from the seasonally adjusted index, y/y from the unadjusted one (as BLS publishes them), headline and core (less food and energy). */
export const BLS_CPI_SERIES = { sa: 'CUSR0000SA0', nsa: 'CUUR0000SA0', coreSa: 'CUSR0000SA0L1E', coreNsa: 'CUUR0000SA0L1E' };
/** Which BLS report a calendar event belongs to ('jobs' | 'cpi'), or null. */
export function blsReportOf(ev) {
  if (String(ev?.country ?? '').toUpperCase() !== 'US') return null;
  return BLS_EVENTS.find(x => x.re.test(String(ev.event ?? '').trim()))?.report ?? null;
}
/**
 * The CPI release's four headline numbers from a BLS answer over BLS_CPI_SERIES, in the calendar's units (one decimal %), with last month's as previous.
 * Percent changes from the published (3-decimal) indexes, the way BLS computes them. null unless the month the release reports on is posted.
 */
export function blsCpiReport(json, releaseMs) {
  if (json?.status !== 'REQUEST_SUCCEEDED') return null;
  const d = new Date(releaseMs), want = d.getUTCFullYear() * 12 + d.getUTCMonth() - 1;
  const ser = Object.fromEntries((json.Results?.series ?? []).map(s => [s.seriesID, new Map((s.data ?? []).filter(x => /^M(0[1-9]|1[0-2])$/.test(x.period))
    .map(x => [monthIdx(x.year, x.period), Number(x.value)]).filter(([, v]) => Number.isFinite(v)))]));
  const at = (id, m) => ser[id]?.get(m), C = BLS_CPI_SERIES;
  const ch = (id, m, lag) => (at(id, m) != null && at(id, m - lag) != null ? fmtPct((at(id, m) / at(id, m - lag) - 1) * 100) : null);
  if (at(C.sa, want) == null || at(C.nsa, want) == null) return null;
  const two = (id, lag) => ({ actual: ch(id, want, lag), previous: ch(id, want - 1, lag) });
  const out = { month: `${Math.floor(want / 12)}-${String((want % 12) + 1).padStart(2, '0')}`, cpi: two(C.sa, 1), cpiYoy: two(C.nsa, 12), core: two(C.coreSa, 1), coreYoy: two(C.coreNsa, 12) };
  for (const k of ['cpi', 'cpiYoy', 'core', 'coreYoy']) if (out[k].actual == null) delete out[k];
  return out;
}

const monthIdx = (y, p) => Number(y) * 12 + (Number(String(p).replace(/^M/, '')) - 1);
const fmtK = v => `${Math.round(v)}K`, fmtPct = v => `${(Math.abs(v) < 0.05 ? 0 : v).toFixed(1)}%`;   // never '-0.0%'

/**
 * The release's numbers from a BLS v1/v2 timeseries answer. releaseMs = the release instant; returns null unless every series carries
 * the month the release reports on (the month before the release month, in New York; 08:30 ET is the same calendar day in UTC).
 */
export function blsReport(json, releaseMs) {
  if (json?.status !== 'REQUEST_SUCCEEDED') return null;
  const d = new Date(releaseMs), want = d.getUTCFullYear() * 12 + d.getUTCMonth() - 1;
  const ser = Object.fromEntries((json.Results?.series ?? []).map(s => [s.seriesID, (s.data ?? []).filter(x => /^M(0[1-9]|1[0-2])$/.test(x.period))
    .map(x => ({ m: monthIdx(x.year, x.period), v: Number(x.value) })).filter(x => Number.isFinite(x.v)).sort((a, b) => b.m - a.m)]));
  const at = (id, m) => ser[id]?.find(x => x.m === m)?.v;
  const L0 = at(BLS_SERIES.level, want), L1 = at(BLS_SERIES.level, want - 1), L2 = at(BLS_SERIES.level, want - 2);
  const U0 = at(BLS_SERIES.unemployment, want), U1 = at(BLS_SERIES.unemployment, want - 1);
  const A0 = at(BLS_SERIES.ahe, want), A1 = at(BLS_SERIES.ahe, want - 1), A2 = at(BLS_SERIES.ahe, want - 2);
  if (L0 == null || L1 == null || U0 == null || A0 == null || A1 == null) return null;
  const month = `${Math.floor(want / 12)}-${String((want % 12) + 1).padStart(2, '0')}`;
  return {
    month,
    jobs: { actual: fmtK(L0 - L1), previous: L2 != null ? fmtK(L1 - L2) : null },
    unemployment: { actual: fmtPct(U0), previous: U1 != null ? fmtPct(U1) : null },
    ahe: { actual: fmtPct((A0 / A1 - 1) * 100), previous: A2 != null ? fmtPct((A1 / A2 - 1) * 100) : null },
  };
}

/** Which of the report's numbers a calendar event is (US only), or null. */
export function blsKeyOf(ev) {
  if (String(ev?.country ?? '').toUpperCase() !== 'US') return null;
  return BLS_EVENTS.find(x => x.re.test(String(ev.event ?? '').trim()))?.key ?? null;
}

/** A row shaped like the Nasdaq match readRelease takes ({ raw: { actual, previous } }), or null. */
export function blsRowFor(ev, report) {
  const k = blsKeyOf(ev); if (!k || !report?.[k]) return null;
  if (report[k].actual == null) return null;
  return { raw: { actual: report[k].actual, previous: report[k].previous }, source: 'bls', month: report.month };
}

/**
 * The rest of the report against last month (no consensus exists for these, so they are context and never scored).
 * dir: +1 a stronger labour market than last month, -1 weaker, 0 unchanged. prevVintage (optional): payroll levels as
 * published BEFORE this release (FRED's vintage from the day before: [{date:'YYYY-MM-01', value}]), for the two-month
 * net revision BLS reports (the change to the two previous months' payroll gains).
 */
export function blsContext(json, releaseMs, prevVintage = null) {
  if (json?.status !== 'REQUEST_SUCCEEDED') return null;
  const d = new Date(releaseMs), want = d.getUTCFullYear() * 12 + d.getUTCMonth() - 1;
  const ser = Object.fromEntries((json.Results?.series ?? []).map(s => [s.seriesID, new Map((s.data ?? []).filter(x => /^M(0[1-9]|1[0-2])$/.test(x.period))
    .map(x => [monthIdx(x.year, x.period), Number(x.value)]).filter(([, v]) => Number.isFinite(v)))]));
  const at = (id, m) => ser[id]?.get(m);
  if (at(BLS_SERIES.level, want) == null) return null;
  const C = BLS_CONTEXT_SERIES, out = [];
  const sgn = (x, eps = 1e-9) => (x > eps ? 1 : x < -eps ? -1 : 0);
  const add = (key, label, value, prev, unit, dp, better, note) => {
    if (value == null || prev == null) return;
    const ch = +(value - prev).toFixed(dp + 1);
    out.push({ key, label, value: +value.toFixed(dp), prev: +prev.toFixed(dp), unit, change: ch, dir: better * sgn(ch, 0.5 * Math.pow(10, -dp)), note: note ?? null });
  };
  const chg = (id, m) => (at(id, m) != null && at(id, m - 1) != null ? at(id, m) - at(id, m - 1) : null);
  add('private', 'Private payrolls', chg(C.private, want), chg(C.private, want - 1), 'K', 0, 1, 'change in the month vs last month\'s change');
  add('household', 'Household survey employment', chg(C.household, want), chg(C.household, want - 1), 'K', 0, 1, 'the second survey; noisier, often disagrees with payrolls');
  const yoy = m => (at(BLS_SERIES.ahe, m) != null && at(BLS_SERIES.ahe, m - 12) != null ? (at(BLS_SERIES.ahe, m) / at(BLS_SERIES.ahe, m - 12) - 1) * 100 : null);
  add('aheYoy', 'Hourly earnings y/y', yoy(want), yoy(want - 1), '%', 1, 1, null);
  add('hours', 'Average weekly hours', at(C.hours, want), at(C.hours, want - 1), 'h', 1, 1, 'hours move before headcount');
  add('u6', 'U6 (broad unemployment)', at(C.u6, want), at(C.u6, want - 1), '%', 1, -1, 'includes part-timers who want full-time work');
  add('participation', 'Participation rate', at(C.participation, want), at(C.participation, want - 1), '%', 1, 1, 'a falling rate can flatter unemployment');
  const pt = m => (at(C.partTimeEcon, m) != null ? at(C.partTimeEcon, m) / 1000 : null);
  add('partTimeEcon', 'Part-time for economic reasons', pt(want), pt(want - 1), 'M', 2, -1, null);
  if (Array.isArray(prevVintage) && prevVintage.length) {
    const was = new Map(prevVintage.map(o => { const [y, mo] = String(o.date).split('-').map(Number); return [y * 12 + mo - 1, Number(o.value)]; }));
    const gain = (src, m) => (src(m) != null && src(m - 1) != null ? src(m) - src(m - 1) : null);
    const nowG = m => gain(x => at(BLS_SERIES.level, x), m), wasG = m => gain(x => was.get(x), m);
    const r1 = nowG(want - 1) != null && wasG(want - 1) != null ? nowG(want - 1) - wasG(want - 1) : null;
    const r2 = nowG(want - 2) != null && wasG(want - 2) != null ? nowG(want - 2) - wasG(want - 2) : null;
    if (r1 != null && r2 != null) out.unshift({ key: 'netRevision', label: 'Two-month net revision', value: Math.round(r1 + r2), prev: null, unit: 'K', change: null, dir: Math.sign(Math.round(r1 + r2)),
      note: `the two previous months' payroll gains as revised today against as published before: ${Math.round(r1) > 0 ? '+' : ''}${Math.round(r1)}K and ${Math.round(r2) > 0 ? '+' : ''}${Math.round(r2)}K` });
  }
  return { month: `${Math.floor(want / 12)}-${String((want % 12) + 1).padStart(2, '0')}`, items: out };
}
