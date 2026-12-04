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
export const BLS_EVENTS = [
  { key: 'jobs', re: /^non-?farm (employment change|payrolls)$/i },
  { key: 'unemployment', re: /^unemployment rate$/i },
  { key: 'ahe', re: /^average hourly earnings m\/m$/i },
];

const monthIdx = (y, p) => Number(y) * 12 + (Number(String(p).replace(/^M/, '')) - 1);
const fmtK = v => `${Math.round(v)}K`, fmtPct = v => `${v.toFixed(1)}%`;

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
  return { raw: { actual: report[k].actual, previous: report[k].previous }, source: 'bls', month: report.month };
}
