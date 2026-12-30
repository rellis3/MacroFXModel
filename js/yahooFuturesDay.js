// Yahoo's daily bars for CME futures (NQ=F and the like) after the evening reopen.
//
// CME closes at 17:00 New York and reopens at 18:00 for the NEXT trading day. Until midnight New York, Yahoo files that new
// session under the calendar date that has just finished and overwrites the finished day with it. Seen live 2026-12-29 at 23:46
// London: the Nasdaq's 29 December was 27,977-28,022 (0.16%, two overnight hours) where the day had really run 27,963-28,262
// (1.07%). A server restart in that window read it as "yesterday was dead quiet" and cut the Nasdaq forecast by half.
//
// Pure: the caller fetches the hourly bars.
const NY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' });
export function nyParts(ms) {
  const p = Object.fromEntries(NY.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, weekday: p.weekday };
}
const REOPENS = new Set(['Mon', 'Tue', 'Wed', 'Thu', 'Sun']);

/** True when the newest daily bar is the new evening session filed under the day that has just finished. */
export function newestBarIsNextSession(bars, nowMs) {
  const n = nyParts(nowMs), last = bars?.at(-1)?.date;
  return !!last && last === n.date && n.hour >= 18 && REOPENS.has(n.weekday);
}

/** The trading day `date` rebuilt from hourly bars [{ t (ms), open, high, low, close }]: 18:00 New York the evening before to 17:00. Null under 15 hours. */
export function dayFromHours(hours, date) {
  const prev = new Date(Date.parse(`${date}T12:00:00Z`) - 86400e3).toISOString().slice(0, 10);
  const day = (hours ?? []).filter(b => {
    if (![b.open, b.high, b.low, b.close].every(v => Number.isFinite(v) && v > 0)) return false;
    const n = nyParts(b.t);
    return (n.date === prev && n.hour >= 18) || (n.date === date && n.hour < 17);
  }).sort((a, b) => a.t - b.t);
  if (day.length < 15) return null;
  return { open: day[0].open, high: Math.max(...day.map(b => b.high)), low: Math.min(...day.map(b => b.low)), close: day.at(-1).close, date };
}

/** Daily bars with the finished day put back. With no hourly bars the false day is left out: one day missing, never a wrong one. */
export function restoreFinishedDay(bars, nowMs, hours) {
  if (!newestBarIsNextSession(bars, nowMs)) return bars;
  const date = bars.at(-1).date, wd = new Date(`${date}T12:00:00Z`).getUTCDay();
  const day = wd === 0 || wd === 6 ? null : dayFromHours(hours, date);
  return day ? [...bars.slice(0, -1), day] : bars.slice(0, -1);
}
