// js/terminal/shutDay.js: WHICH DAY THE PRICES ARE FROM while the markets are shut, in one place. The live layer keeps the last session (server.js _mlRestore), so on the evening it
// closes the words still say "today", and from the next day on they name the day it was ("on Thursday"). Until 31 Dec 2026 every page treated "shut" as "no prices": at 22:13 Today lost
// copper up 9.5% and oil up 5.2%, and Pair called a 0.5% day "barely moved". Pure: no DOM, no fetch. Tested in shutDay.test.mjs.
const london = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
/** The weekday the prices are from when that is not today, else null. live = /api/market-live. */
export function lastDay(live, now = Date.now()) {
  if (!live || live.open !== false || !/^\d{4}-\d{2}-\d{2}$/.test(live.date ?? '') || live.date === london(now)) return null;
  return new Date(`${live.date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
}
/** One line for the top of every page while the prices are an earlier day's: which day they are from, and when trading starts again. '' while the markets are open or the prices are today's. */
export function shutLine(live, now = Date.now()) {
  const d = lastDay(live, now); if (!d) return ''; const wd = new Date(now).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Europe/London' }), dt = new Date(`${live.date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  return `The markets are shut. The prices and reasons here are from ${d} ${dt}, the last session.${/^(Friday|Saturday|Sunday)$/.test(wd) ? ` Trading starts again late ${wd === 'Sunday' ? 'this evening' : 'on Sunday'}.` : ''}`;
}
/** THE STORY'S CLOCK: now while the prices are today's, else late on the day they are from, so the headlines and yields set beside a Thursday move are Thursday's. Without it every reason was
 *  dropped at midnight while the move it explained was still on the page (1 Jan 2027: the dollar went from "one headline puts it down to rate bets" to "no clear trigger"). */
export const sessionNow = (live, now = Date.now()) => (lastDay(live, now) ? Date.parse(`${live.date}T22:30:00Z`) : now);
/** True when the prices held are today's own, open or shut. */
export const pricesToday = (live, now = Date.now()) => !!live?.markets && Object.keys(live.markets).length > 0 && !lastDay(live, now) && !(live.open === false && !live.date);
/** Plain text or HTML with "today" said as the day the prices are from. Tags, quoted headlines and a release that really is due today are left alone. */
export function dayWords(html, live, now = Date.now()) {
  const d = lastDay(live, now); if (!d || !html) return html;
  // the trading day before the one the prices are from: "Wednesday's high", not "the previous day's", on a page read on Friday about Thursday
  const pd = new Date(`${live.date}T12:00:00Z`); do { pd.setUTCDate(pd.getUTCDate() - 1); } while (pd.getUTCDay() % 6 === 0); const before = pd.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
  const say = t => t.replace(/\bToday in short\b/g, `${d} in short: the last session`).replace(/\btoday, since 00:00 London\b/g, `${d}, the last session`).replace(/\b([Tt])oday(?:['\u2019]|&#39;)s\b/g, `${d}\u2019s`)
    .replace(/\bToday\b(?! at \d| \d\d:\d\d)/g, `On ${d}`).replace(/(?<!release is |holiday |Releases |impact )\btoday\b(?! at \d| \d\d:\d\d)/g, `on ${d}`)
    .replace(new RegExp(`\\b(is|are) ((?:strong|weak|firm|soft|flat|up|down|winning|rising|falling)\\b(?:[^.,;]|\\.\\d){0,40}? on ${d}\\b)`, 'g'), (_, v, r) => `${v === 'is' ? 'was' : 'were'} ${r}`)
    .replace(new RegExp(`\\bOn ${d}\\b(?:[^.]|\\.\\d)*`, 'g'), s => s.replace(/\b(is|are) (?=(?:strong|weak|firm|soft|flat|up|down|winning|rising|falling|pulling|moving)\b)/g, v => (v === 'is ' ? 'was ' : 'were ')).replace(/\b(?:has|have) hardly moved\b/g, 'hardly moved'));
  // the prices are one finished day's, so what they did is in the past everywhere, not only in a sentence that names the day ("are the firmest on Thursday", "Shares are down" beside "were down", 1 Jan 2027).
  // A lesson is not about that day and stays: "when the dollar is weak", "unless the economy is strong".
  const was = { is: 'was', are: 'were' }, past = t => t.replace(/\b(is|are) (?=(?:also |still )?(?:the (?:firm|soft|strong|weak)est|strong|weak|firm|soft|flat|up|down|winning|rising|falling|pulling|moving)\b)/g, (m, v, at, all) => (/\b(?:when|unless|if|economy|while)\b[^.,;:]{0,40}$/i.test(all.slice(0, at)) ? m : `${was[v]} `))
    .replace(/\b(?:has|have) already had\b/g, 'had').replace(/\b(?:has|have) not (lifted|hurt)\b/g, (_, v) => `did not ${v === 'lifted' ? 'lift' : 'hurt'}`).replace(/\b(?:has|have) (barely|hardly|moved more) ?(moved|than)\b/g, '$1 $2').replace(/\bhas gone (?=[\d.]+ times)/g, 'went ').replace(/\b(Neither|neither) has moved\b/g, '$1 moved')
    .replace(new RegExp(`\\bSo far on ${d}\\b`, 'g'), `On ${d}`).replace(/\byesterday(?:['\u2019]|&#39;)s (high|low|close)\b/g, `${before}\u2019s $1`).replace(/\b(fall|rise) has been broad\b/g, '$1 was broad').replace(/\bPrice now\b/g, 'Last price').replace(/\bprice now\b/g, 'last price').replace(new RegExp(`\\bsince the last New York close \\(22:00 London\\)`, 'g'), `on ${d}, the last session`);
  return String(html).split(/(<[^>]+>|\u201C[^\u201D]*\u201D)/).map((p, n) => (n % 2 ? p : p === 'NOW' ? d.slice(0, 3).toUpperCase() : past(say(p)))).join('');
}
