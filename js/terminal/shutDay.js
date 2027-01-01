// js/terminal/shutDay.js: WHICH DAY THE PRICES ARE FROM while the markets are shut, in one place. The live layer keeps the last session (server.js _mlRestore), so on the evening it
// closes the words still say "today", and from the next day on they name the day it was ("on Thursday"). Until 31 Dec 2026 every page treated "shut" as "no prices": at 22:13 Today lost
// copper up 9.5% and oil up 5.2%, and Pair called a 0.5% day "barely moved". Pure: no DOM, no fetch. Tested in shutDay.test.mjs.
const london = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
/** The weekday the prices are from when that is not today, else null. live = /api/market-live. */
export function lastDay(live, now = Date.now()) {
  if (!live || live.open !== false || !/^\d{4}-\d{2}-\d{2}$/.test(live.date ?? '') || live.date === london(now)) return null;
  return new Date(`${live.date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
}
/** THE STORY'S CLOCK: now while the prices are today's, else late on the day they are from, so the headlines and yields set beside a Thursday move are Thursday's. Without it every reason was
 *  dropped at midnight while the move it explained was still on the page (1 Jan 2027: the dollar went from "one headline puts it down to rate bets" to "no clear trigger"). */
export const sessionNow = (live, now = Date.now()) => (lastDay(live, now) ? Date.parse(`${live.date}T22:30:00Z`) : now);
/** True when the prices held are today's own, open or shut. */
export const pricesToday = (live, now = Date.now()) => !!live?.markets && Object.keys(live.markets).length > 0 && !lastDay(live, now) && !(live.open === false && !live.date);
/** Plain text or HTML with "today" said as the day the prices are from. Tags, quoted headlines and a release that really is due today are left alone. */
export function dayWords(html, live, now = Date.now()) {
  const d = lastDay(live, now); if (!d || !html) return html;
  const say = t => t.replace(/\bToday in short\b/g, `${d} in short: the last session`).replace(/\btoday, since 00:00 London\b/g, `${d}, the last session`).replace(/\b([Tt])oday(?:['\u2019]|&#39;)s\b/g, `${d}\u2019s`)
    .replace(/\bToday\b(?! at \d| \d\d:\d\d)/g, `On ${d}`).replace(/(?<!release is )\btoday\b(?! at \d| \d\d:\d\d)/g, `on ${d}`)
    .replace(new RegExp(`\\b(is|are) ((?:strong|weak|firm|soft|flat|up|down|winning|rising|falling)\\b(?:[^.,;]|\\.\\d){0,40}? on ${d}\\b)`, 'g'), (_, v, r) => `${v === 'is' ? 'was' : 'were'} ${r}`)
    .replace(new RegExp(`\\bOn ${d}\\b(?:[^.]|\\.\\d)*`, 'g'), s => s.replace(/\b(is|are) (?=(?:strong|weak|firm|soft|flat|up|down|winning|rising|falling|pulling|moving)\b)/g, v => (v === 'is ' ? 'was ' : 'were ')).replace(/\b(?:has|have) hardly moved\b/g, 'hardly moved'));
  return String(html).split(/(<[^>]+>|\u201C[^\u201D]*\u201D)/).map((p, n) => (n % 2 ? p : say(p))).join('');
}
