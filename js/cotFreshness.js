/**
 * When is a cached CFTC Commitments of Traders payload out of date?
 *
 * The CFTC measures positions on Tuesday and publishes them the following Friday at 15:30 US Eastern. /api/cot-extremes cached its payload for a flat
 * seven days from whenever it was computed, so a payload computed on, say, Wednesday kept being served through the next Friday release and the
 * weekend: the weekly newsletter then described a report that was a week old. This says which report date SHOULD be available, so the cache can be
 * refreshed the moment a newer one exists, and no sooner.
 *
 * Pure: the caller passes the clock. Tested in js/cotFreshness.test.mjs.
 */
const DAY = 864e5;
// Friday 15:30 Eastern is 19:30 UTC in summer time and 20:30 UTC in winter time. 21:00 UTC is after both, so a report is only expected once it is surely out.
const RELEASE_UTC_HOUR = 21;

/**
 * TWICE A WEEK (2026-12-27, checked against the CFTC's own data and release schedule): from the report of Monday 14 December 2026 the CFTC publishes positions of MONDAY on
 * the Wednesday and positions of WEDNESDAY on the Friday, both at 15:30 Eastern. Before that: positions of Tuesday on the Friday. A federal holiday can move a release a
 * day or two, so the CFTC's own newest date (the source probe) decides whenever it is known; these rules are the stand-in.
 */
export const TWICE_WEEKLY_FROM = '2026-12-14';
const ymd = t => new Date(t).toISOString().slice(0, 10);
/** The report date (YYYY-MM-DD) of the newest report that should have been published by `nowMs`: a Tuesday before the change, a Monday or a Wednesday after it. */
const fixedHoliday = d => { const md = d.slice(5), wd = new Date(`${d}T12:00:00Z`).getUTCDay(), F = ['01-01', '06-19', '07-04', '11-11', '12-25'];
  return F.includes(md) || (wd === 5 && F.includes(ymd(Date.parse(`${d}T12:00:00Z`) + DAY).slice(5))) || (wd === 1 && F.includes(ymd(Date.parse(`${d}T12:00:00Z`) - DAY).slice(5))); };   // the date itself, or its Friday / Monday observance
export function expectedReportDate(nowMs) {
  const day0 = Date.UTC(new Date(nowMs).getUTCFullYear(), new Date(nowMs).getUTCMonth(), new Date(nowMs).getUTCDate());
  for (let k = 0; k < 8; k++) {   // the newest Wednesday or Friday release that has happened; its report is two days before it
    const day = day0 - k * DAY, wd = new Date(day).getUTCDay();
    if ((wd === 3 || wd === 5) && !fixedHoliday(ymd(day)) && day + RELEASE_UTC_HOUR * 3.6e6 <= nowMs) {   /* nothing is published on a federal holiday: 25 Dec 2026 was a Friday */ const rep = ymd(day - 2 * DAY); if (rep >= TWICE_WEEKLY_FROM) return rep; break; }
  }
  return expectedWeekly(nowMs);
}
function expectedWeekly(nowMs) {
  const d = new Date(nowMs);
  // Walk back to the most recent Friday release that has already happened, then take the Tuesday three days before it.
  const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  let fri = dayStart - ((d.getUTCDay() - 5 + 7) % 7) * DAY;
  if (fri + RELEASE_UTC_HOUR * 3.6e6 > nowMs) fri -= 7 * DAY;     // it is Friday but before the release, or a weekday earlier in the week
  return new Date(fri - 3 * DAY).toISOString().slice(0, 10);
}

/** The Tuesday of the week a report belongs to. The CFTC moves the date in holiday weeks: Dec 2026 had reports for Mon 14, Wed 16 and Mon 21. */
export function reportWeekTuesday(date) {
  const t = Date.parse(`${date}T00:00:00Z`), wd = new Date(t).getUTCDay();
  return new Date(t + (2 - (wd || 7)) * DAY).toISOString().slice(0, 10);
}
/** Does the report we hold cover the one that was due? Since the change to two a week: the same report or a newer one. Before it: the report of that week. */
export const reportCovers = (held, expected) => (expected >= TWICE_WEEKLY_FROM ? held >= expected : reportWeekTuesday(held) >= expected);

/**
 * When a report dated `reportDate` came out, ISO. releasedAt = when the CFTC's own record was written, used when it is believable (up to ten days after the date); else the rule:
 * the Friday after, 20:30 UTC. Null without a date.
 */
export function releaseAt(reportDate, releasedAt = null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(reportDate ?? ''))) return null;
  const d = Date.parse(`${reportDate}T00:00:00Z`), r = Date.parse(releasedAt ?? '');
  if (r > d && r - d <= 10 * DAY) return new Date(r).toISOString();
  if (reportDate >= TWICE_WEEKLY_FROM) { for (let k = 2; k < 9; k++) { const wd = new Date(d + k * DAY).getUTCDay(); if (wd === 3 || wd === 5) return new Date(d + k * DAY + 20.5 * 3.6e6).toISOString(); } }   // Monday -> Wednesday, Wednesday -> Friday
  return new Date(d + (((5 - new Date(d).getUTCDay() + 7) % 7) || 7) * DAY + 20.5 * 3.6e6).toISOString();
}

/**
 * Should the cached payload be recomputed? `sourceReportDate` is the newest report date the CFTC's own API lists: when we have it, it decides, whatever
 * weekday it falls on. Without it (the probe failed) the Tuesday / Friday rule stands in, at most once per `minGapMs`. A market whose own fetch failed last
 * time (`carried`) is retried after `carriedGapMs`, so one timeout does not leave it a report behind for a week.
 */
export function cotCacheIsStale({ cachedReportDate, cachedAtMs, nowMs, sourceReportDate = null, carried = false, minGapMs = 6 * 3.6e6, carriedGapMs = 3 * 3.6e6 }) {
  if (!cachedReportDate) return false;                             // no date to compare: leave the old seven-day rule alone
  const age = nowMs - cachedAtMs;
  if (carried && age >= carriedGapMs) return true;
  if (sourceReportDate) return sourceReportDate > cachedReportDate && age >= 15 * 6e4;   // 15 min: the two CFTC datasets can land minutes apart
  if (age < minGapMs) return false;
  return !reportCovers(cachedReportDate, expectedReportDate(nowMs));
}

/**
 * ONE REPORT A WEEK FOR THE HISTORY (2026-12-27). From 14 December 2026 the CFTC publishes two reports a week (positions of Monday, out Wednesday; positions of Wednesday,
 * out Friday) where it published one (Tuesday, out Friday). Every window on the site was counted in reports: 156 of them was three years, the report before was a week ago.
 * With two a week those quietly became eighteen months and two days. This keeps each meaning as it was: the newest report always stands, and behind it one report is kept
 * per week (each kept report at least `minGapDays` older than the one kept before it), so the row before the newest is five to seven days back and 156 rows are three years.
 * The mid-week report is not lost: it is the newest row until the next one lands. rows: newest first; dateOf(row) -> 'YYYY-MM-DD'. A row with no readable date is kept.
 */
export function weeklyRows(rows, dateOf, { minGapDays = 5, keep = Infinity } = {}) {
  const out = []; let lastT = null;
  for (const r of rows ?? []) {
    const t = Date.parse(`${String(dateOf(r) ?? '').slice(0, 10)}T00:00:00Z`);
    if (Number.isFinite(t) && lastT != null && lastT - t < minGapDays * DAY) continue;
    out.push(r); if (Number.isFinite(t)) lastT = t;
    if (out.length >= keep) break;
  }
  return out;
}

/** One small query per dataset for its newest report date, remembered for `everyMs`. Returns the OLDER of the two (both must be out), or null when it cannot say. */
export function makeSourceProbe(fetchNewest, { everyMs = 3.6e6, retryMs = 10 * 6e4 } = {}) {
  let at = 0, value = null, busy = null;
  return async nowMs => {
    if (at && nowMs - at < (value ? everyMs : retryMs)) return value;
    busy ??= fetchNewest().then(ds => { const ok = (ds ?? []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ''))); value = ok.length && ok.length === ds.length ? ok.sort()[0] : null; })
      .catch(() => { value = null; }).finally(() => { at = nowMs; busy = null; });
    await busy; return value;
  };
}
