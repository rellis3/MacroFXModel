// js/feedWatch.js: WHEN A FEED GOES OLD, DO SOMETHING ABOUT IT. Owner, 2027-01-01: "Do we not have data feeds that check for the new data? Feels like certain data is only fed in when we realise it's old".
// Every feed already fetches on its own timer and js/dataHealth.js grades its age, but an old grade led to nothing. This reads the same grades every 20 minutes and, for a feed
// that is behind, asks again sooner than its timer would (30 minutes, then 1, 3 and 6 hours apart, so a publisher on holiday is not hammered), and writes what happened into the
// feed's own line on the data status list. It fetches nothing itself and never changes a figure: server.js hands it the jobs that already exist.
// Pure: no fetch, no clock of its own. Tested in feedWatch.test.mjs.
const MIN = 60_000, WAITS = [30 * MIN, 60 * MIN, 180 * MIN, 360 * MIN];
export const BEHIND = new Set(['lagging', 'stale', 'dead']);
/** Which of the rows that are behind should be asked for again now. tries = { [id]: { n, at, last } }, kept between ticks; able = the ids that have a job. */
export function dueNow(rows, tries, able, now) {
  return (rows ?? []).filter(r => BEHIND.has(r.state) && able.has(r.id)).filter(r => { const t = tries[r.id]; return !t || now - t.at >= WAITS[Math.min(t.n - 1, WAITS.length - 1)]; }).map(r => r.id);
}
/** Caches a restart emptied that nobody has asked for yet: filled once the server has settled, so their age is known without waiting for a visitor. warm = the ids that have a job. */
export function emptyNow(rows, tries, warm, now, afterMin = 10) { return (rows ?? []).filter(r => r.state === 'unknown' && r.waiting && (r.bootMin ?? 0) >= afterMin && warm.has(r.id)).filter(r => { const t = tries[r.id]; return !t || now - t.at >= WAITS[Math.min(t.n - 1, WAITS.length - 1)]; }).map(r => r.id); }
/** After a try: counted against the date the feed held then, so a feed that moved on starts afresh. */
export function tried(tries, id, last, now, error = null) { const t = tries[id]; return { ...tries, [id]: { n: t && t.last === last ? t.n + 1 : 1, at: now, last, error } }; }
/** Feeds that are current again are forgotten. */
export function settled(tries, rows) { const bad = new Set((rows ?? []).filter(r => BEHIND.has(r.state) || r.state === 'unknown').map(r => r.id)); return Object.fromEntries(Object.entries(tries).filter(([id]) => bad.has(id))); }
const hm = t => new Date(t).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
/** The rows with what was done added to each old one's reason. instead = { [id]: 'what the pages use meanwhile' }. */
export function withNotes(rows, tries, instead = {}) {
  return (rows ?? []).map(r => { if (!BEHIND.has(r.state)) return r; const t = tries[r.id], use = instead[r.id];
    const note = [t ? `Asked again at ${hm(t.at)} London (${t.n} ${t.n === 1 ? 'try' : 'tries'})${t.error ? `: ${String(t.error).slice(0, 120)}` : ': the publisher has nothing newer'}.` : '', use ? `Meanwhile the pages use ${use}.` : ''].filter(Boolean).join(' ');
    return note ? { ...r, why: `${r.why} ${note}` } : r; });
}
