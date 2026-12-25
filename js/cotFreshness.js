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

/** The Tuesday (YYYY-MM-DD) of the newest report that should have been published by `nowMs`. */
export function expectedReportDate(nowMs) {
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
/** Does the report we hold already cover the week that was due? A Monday report counts as that week's report. */
export const reportCovers = (held, expected) => reportWeekTuesday(held) >= expected;

/**
 * When a report dated `reportDate` came out, ISO. releasedAt = when the CFTC's own record was written, used when it is believable (up to ten days after the date); else the rule:
 * the Friday after, 20:30 UTC. Null without a date.
 */
export function releaseAt(reportDate, releasedAt = null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(reportDate ?? ''))) return null;
  const d = Date.parse(`${reportDate}T00:00:00Z`), r = Date.parse(releasedAt ?? '');
  if (r > d && r - d <= 10 * DAY) return new Date(r).toISOString();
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
