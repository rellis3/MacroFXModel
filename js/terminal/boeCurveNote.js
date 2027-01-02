// js/terminal/boeCurveNote.js: ONE age for the Bank of England curve, wherever its date shows (site review 2026-12-29). The same 17 December curve read "12 days old",
// "6 trading days old" and "12 days ago, very stale" on three boards. The unit is the site's own (js/marketCalendars.js ageWords: finished trading days), and while the
// Bank itself has paused publication the boards say so, because then nothing on this desk is broken. Pure: the caller passes the clock.
import { ageWords, sessionsBehind, closuresBetween } from '../marketCalendars.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayMon = d => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[2]} ${MON[+m[1] - 1]}` : ''; };
const londonDay = now => new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

/**
 * Publication pauses the Bank has announced on its yield-curves page (read 2026-12-29): last file `last`, the next on `resumes`. A row is quiet once a curve newer than
 * `last` is held, or two days past the resume date, so an old notice can never excuse a real fault. Add a row when the Bank announces one.
 */
export const BOE_PAUSES = [{ last: '2026-12-18', resumes: '2027-01-04', note: 'The Bank of England paused its yield curves over Christmas and New Year: the last file was published on 18 December and the next is due on 4 January 2027, with the missing days in it.' }];

/** The announced pause a curve of `asOf` falls in at `now`, or null. */
export function boePause(asOf, now = Date.now()) {
  const d = String(asOf ?? '').slice(0, 10), today = londonDay(now); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const grace = r => new Date(Date.parse(`${r}T12:00:00Z`) + 2 * 864e5).toISOString().slice(0, 10);
  return BOE_PAUSES.find(p => d <= p.last && Date.parse(p.last) - Date.parse(d) <= 5 * 864e5 && today > p.last && today <= grace(p.resumes)) ?? null;
}
/** { words: "6 trading days old", behind: 6, old, pause } for a curve date. `old` = two or more finished sessions behind (the Bank publishes the next business day). */
export function curveAge(asOf, now = Date.now()) {
  const today = londonDay(now), behind = sessionsBehind(asOf, today);
  return { words: ageWords(asOf, today) ?? 'age unknown', behind, old: behind != null && behind >= 2, pause: boePause(asOf, now) };
}
/**
 * WHY an official 2-year or 10-year print is not today's, in two or three words and one sentence (site review 2026-12-29: one "stale" chip covered a holiday, a monthly
 * publisher and a paused one). Read from each publisher on 29 December 2026; anything that does not fit its publisher's own rhythm stays "stale".
 * { word, why } or null when the print is current.
 */
export function waitReason(ccy, date, now = Date.now()) {
  const d = String(date ?? '').slice(0, 10), today = londonDay(now), n = sessionsBehind(d, today); if (n == null || n < 1) return null;
  if (ccy === 'GBP') { const p = boePause(d, now); if (p) return { word: 'publisher paused', why: p.note }; }
  if (ccy === 'CHF') {
    const [y, m] = d.split('-').map(Number), end = new Date(Date.UTC(y, m, 0)), due = new Date(Date.UTC(y, m + 1, 10)).toISOString().slice(0, 10);
    if (+d.slice(8) >= end.getUTCDate() - 3 && today <= due) return { word: 'monthly publisher', why: `The Swiss National Bank publishes its daily bond yields once a month, early in the next month: this file runs to ${dayMon(d)} and nothing newer is out.` };
  }
  // Japan's ministry publishes each day's yields the next working day and is shut from 29 December to 3 January (the government's year-end closure), so 25 December can be its newest row
  if (ccy === 'JPY') { const y = +today.slice(0, 4) - (today.slice(5) < '02-01' ? 1 : 0); if (d >= `${y}-12-24` && d <= `${y}-12-31` && (today >= `${y}-12-29`) && today <= `${y + 1}-01-06`) return { word: 'publisher closed', why: `Japan\u2019s Ministry of Finance is shut from 29 December to 3 January and prints each day\u2019s yields the next working day: its newest figures are ${dayMon(d)}.` }; }
  if (ccy === 'AUD' && n <= 6) return { word: 'weekly publisher', why: `The Reserve Bank of Australia updates its bond-yield table about once a week: the newest print in it is ${dayMon(d)}.` };
  // only the closures of the country that publishes the yield (2026-12-30: a missing yen yield was put down to Christmas Day and Boxing Day, which Japan does not keep); none are held here
  // for Japan, Canada, New Zealand, Switzerland, Norway or Sweden, so a short gap there is said without a reason
  const HOME = { USD: /^US\b/, GBP: /^UK\b/, EUR: /^Euro area/ }[ccy];
  const away = closuresBetween(d, today).filter(x => /closed|holiday/.test(x.kind)), shut = HOME ? away.filter(x => HOME.test(x.market)) : [];
  if (n === 2 && !HOME && away.length) return { word: 'late print', why: `The newest official print is ${ageWords(d, today)}. This site holds no holiday calendar for ${ccy}, so it cannot say whether a holiday explains it.` };
  if (n <= 2 && shut.length) return { word: 'holiday gap', why: `The last print before the holidays (${[...new Set(shut.map(x => x.name))].slice(0, 3).join(', ')}): ${n} finished trading day${n === 1 ? '' : 's'} behind.` };
  return n > 2 ? { word: 'stale', why: `The newest official print is ${ageWords(d, today)}.` } : null;
}

/** "curve of 17 Dec · 6 trading days old · the Bank's holiday pause, next 4 Jan" */
export function curveAgeText(asOf, now = Date.now(), { short = false } = {}) {
  const a = curveAge(asOf, now);
  return `curve of ${dayMon(asOf)} · ${a.words}${a.pause ? (short ? '' : ` · the Bank's holiday pause, next ${dayMon(a.pause.resumes)}`) : ''}`;
}
