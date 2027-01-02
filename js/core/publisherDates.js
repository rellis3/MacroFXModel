// js/core/publisherDates.js: CORE BRAIN, layer 1 (shared maths). THE NEWEST DATE INSIDE EACH MAIN SERIES, GRADED ON ITS PUBLISHER'S OWN CALENDAR (panel review, 2 Jan 2027, Data status).
// Data status graded many feeds by when our copy was SAVED: on 1 Jan 2027 "International yields" was on time with the UK 10-year at 17 Dec, and Japan's bond curve was on time at 25 Dec while
// its 2-year, from the same file, was listed as waiting. Here one rule reads the date inside the data, and asks: has the publisher been open since, and should it have printed?
//
//   current   the newest day it should have printed by now is the day we hold
//   shut      it has missed nothing: its office has been closed. The figure is still old beside another country's, so the page says so and gives the next day one is due
//   late      one or two of its working days missed
//   silent    three or more missed: nothing newer has been published
// `lag` = how many of its working days after a day's trading the figure for it comes out (0 = the same evening). `week` = a weekly release.
// Calendars are rules, not lists (Easter, the observed days, Japan's government offices shut 29 Dec to 3 Jan), so they need no upkeep. Pure: no fetch; now is passed in.
// Read by server.js /api/data-health (`inside`) and drawn by js/terminal/dataStatusView.js. Tested in publisherDates.test.mjs.
import { easter, usMarketDays, ukBankHolidays, targetHolidays } from '../marketCalendars.js';
const pad = n => String(n).padStart(2, '0'), iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`, wd = s => new Date(`${s}T12:00:00Z`).getUTCDay();
const add = (s, n) => new Date(Date.parse(`${s}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10), nth = (y, m, day, n) => { let c = 0; for (let d = 1; d < 32; d++) if (wd(iso(y, m, d)) === day && ++c === n) return iso(y, m, d); return null; };
const monday = s => (wd(s) === 6 ? add(s, 2) : wd(s) === 0 ? add(s, 1) : s);   // a holiday on a weekend is taken on the Monday
/** Japan: the national holidays (Sunday moves to the next working day) and the days government offices are shut by law, 29 December to 3 January. */
function japan(y) {
  const sp = Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)), au = Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  const h = [iso(y, 1, 1), nth(y, 1, 1, 2), iso(y, 2, 11), iso(y, 2, 23), iso(y, 3, sp), iso(y, 4, 29), iso(y, 5, 3), iso(y, 5, 4), iso(y, 5, 5), nth(y, 7, 1, 3), iso(y, 8, 11), nth(y, 9, 1, 3), iso(y, 9, au), nth(y, 10, 1, 2), iso(y, 11, 3), iso(y, 11, 23)], S = new Set(h);
  for (const d of h) if (wd(d) === 0) { let n = add(d, 1); while (S.has(n)) n = add(n, 1); S.add(n); }
  for (const d of h) { const m = add(d, 1); if (S.has(add(d, 2)) && !S.has(m) && wd(m) % 6) S.add(m); }   // a working day between two holidays is one too
  return [...S, iso(y, 1, 2), iso(y, 1, 3), iso(y, 12, 29), iso(y, 12, 30), iso(y, 12, 31)];
}
const RULES = {
  US: y => [...usMarketDays(y).filter(d => d.kind === 'closed').map(d => d.date), nth(y, 10, 1, 2), monday(iso(y, 11, 11))],
  UK: y => ukBankHolidays(y).map(d => d.date), EU: y => targetHolidays(y).map(d => d.date), JP: japan,
  CA: y => { const e = easter(y); let v = iso(y, 5, 24); while (wd(v) !== 1) v = add(v, -1); return [monday(iso(y, 1, 1)), add(e, -2), v, monday(iso(y, 7, 1)), nth(y, 8, 1, 1), nth(y, 9, 1, 1), monday(iso(y, 9, 30)), nth(y, 10, 1, 2), monday(iso(y, 11, 11)), ...boxing(y)]; },
  AU: y => { const e = easter(y); return [monday(iso(y, 1, 1)), monday(iso(y, 1, 26)), add(e, -2), add(e, 1), iso(y, 4, 25), nth(y, 6, 1, 2), ...boxing(y)]; },
  CH: y => { const e = easter(y); return [iso(y, 1, 1), iso(y, 1, 2), add(e, -2), add(e, 1), add(e, 39), add(e, 50), iso(y, 8, 1), iso(y, 12, 25), iso(y, 12, 26)]; },
};
const boxing = y => { const a = monday(iso(y, 12, 25)); let b = iso(y, 12, 26); while (wd(b) % 6 === 0 || b <= a) b = add(b, 1); return [a, b]; };
const cache = new Map(), holidays = (cal, y) => { const k = `${cal}${y}`; if (!cache.has(k)) cache.set(k, new Set(RULES[cal]?.(y) ?? [])); return cache.get(k); };
/** Is this publisher's office open on the date? */
export const openOn = (cal, date) => wd(date) % 6 !== 0 && !holidays(cal, +date.slice(0, 4)).has(date);
const step = (cal, date, n) => { let d = date, k = Math.abs(n); while (k > 0) { d = add(d, Math.sign(n)); if (openOn(cal, d)) k--; } return d; };
const openDays = (cal, from, to) => { let n = 0; for (let d = add(from, 1); d <= to; d = add(d, 1)) if (openOn(cal, d)) n++; return n; };
const weekdays = (from, to) => { let n = 0; for (let d = add(from, 1); d <= to; d = add(d, 1)) if (wd(d) % 6) n++; return n; };
/** What a country's office is called on the page. */
export const WHO = { US: 'the US offices', UK: 'the Bank of England', EU: 'the euro area\u2019s offices', JP: 'Japan\u2019s finance ministry', CA: 'the Bank of Canada', AU: 'the Reserve Bank of Australia', CH: 'the Swiss National Bank' };
/**
 * r = { id, name, date, cal, lag, touches, week?, by? } -> the row graded at `now`: { ...r, state, behind (its working days missed), age (weekdays since), due (the next day it should print), expected }.
 * A day's figure counts as due only from the day after its publishing day begins, so a feed is not called late while its office is still at work on it.
 */
export function gradeSeries(r, now) {
  const today = new Date(now).toISOString().slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(r?.date ?? '') || !RULES[r.cal]) return { ...r, state: 'unknown', behind: null, age: null, due: null };
  const age = weekdays(r.date, today), lag = r.lag ?? 1;
  if (r.week) { const late = age - 5 - lag; return { ...r, age, behind: late > 0 ? Math.ceil(late / 5) : 0, due: null, state: late > 5 ? 'silent' : late > 0 ? 'late' : 'current' }; }
  // the last day whose figure should be out: `lag` working days before the last one finished
  const done = step(r.cal, today, -1), expected = step(r.cal, done, -lag), behind = Math.max(0, r.date >= expected ? 0 : openDays(r.cal, r.date, expected));
  const nextData = step(r.cal, r.date, 1), due = step(r.cal, nextData, lag), next = due > today ? due : openOn(r.cal, today) ? today : step(r.cal, today, 1);
  return { ...r, age, expected, behind, due: next, state: behind >= 3 ? 'silent' : behind ? 'late' : age - lag >= 3 ? 'shut' : 'current' };
}
/** The main series behind the pages, from the answers the server already holds: y2 = core yield-2y, iy = /api/intl-yields, jgb = /api/jgb-curve, boe = /api/cb-path/boe, credit = /api/credit-board,
 *  fund = /api/funding-read, mpt (a date), crack (a date), dollar (the Fed's broad index, a date). One that did not answer is left out, never guessed. */
export function seriesRows({ y2 = null, iy = null, jgb = null, boe = null, credit = null, fund = null, mpt = null, crack = null, dollar = null } = {}) {
  const out = [], put = (id, name, date, cal, lag, touches, x = {}) => { if (date) out.push({ id, name, date: String(date).slice(0, 10), cal, lag, touches, ...x }); }, C = y2?.data?.ccys ?? {}, last = k => iy?.series?.[k]?.at?.(-1)?.date ?? null;
  const GAP = 'the yield gaps on Rates, Currencies and Pair';
  put('us', 'US Treasury yields', C.USD?.date, 'US', 0, GAP); put('eu2', 'Euro-area 2-year yield', C.EUR?.date, 'EU', 1, GAP, { by: 'the European Central Bank' }); put('de10', 'German 10-year yield', last('de10y'), 'EU', 1, 'Curve and yields, the chain', { by: 'the Bundesbank' });
  const uk = [C.GBP?.date, last('gb10y')].filter(Boolean).sort()[0]; put('uk', 'UK yields, 2 and 10 years', uk, 'UK', 1, `${GAP}; what moved the pound`, { covers: ['intlYields'] }); put('ukpath', 'UK rate path priced by the market', boe?.asOf, 'UK', 1, 'the Bank of England path on Rates', { covers: ['boePath'] });
  const jp = [C.JPY?.date, last('jp10y'), jgb?.asOf].filter(Boolean).sort()[0]; put('jp', 'Japanese yields, 2 to 40 years', jp, 'JP', 1, `${GAP}; the Japan curve; the yen's link to yields`, { covers: ['jgbCurve'] });
  put('ca', 'Canadian 2-year yield', C.CAD?.date, 'CA', 1, GAP); put('au', 'Australian 2-year yield', C.AUD?.date, 'AU', 1, GAP); put('ch', 'Swiss 2-year yield', C.CHF?.date, 'CH', 1, GAP);
  put('hy', 'US company borrowing spreads', (credit?.rows ?? []).map(r => r.asOf).filter(Boolean).sort().at(-1), 'US', 1, 'Credit and liquidity; the risk score');
  put('sofr', 'Overnight dollar rates', (fund?.items ?? []).find(i => i.id === 'sofrIorb')?.stat?.date, 'US', 1, 'Credit and liquidity; world stress');
  put('mpt', 'Fed path odds, Atlanta Fed', mpt, 'US', 1, 'the Fed path on Rates', { by: 'the Atlanta Fed', covers: ['mpt'] }); put('dollar', 'The Fed\u2019s broad dollar index', dollar, 'US', 1, 'the dollar links on the Chain', { week: true, by: 'the Federal Reserve', covers: ['fredDash'] }); put('crack', 'Oil and fuel prices, official', crack, 'US', 3, 'the fuel margin on the Chain', { by: 'the US energy agency', covers: ['crack'] });
  return out;
}
const RANK = { silent: 0, shut: 1, late: 2, unknown: 3, current: 4 };
/** Every series graded, the ones to be careful with first. */
export const gradeAll = (rows, now) => (rows ?? []).map(r => gradeSeries(r, now)).sort((a, b) => RANK[a.state] - RANK[b.state] || (b.age ?? 0) - (a.age ?? 0));
