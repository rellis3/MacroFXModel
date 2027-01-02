// js/terminal/releasePlain.js: WHAT A RELEASE MEANS, in one line: which way a higher number usually pushes its currency, and why.
// Owner, 2026-12-30: "to the point, teaching me how to trade macro"; 31 Dec: "do Chain, Options, Calendar and River next".
// This is the textbook link between a number and its currency, worded as that. What each release has really done (its usual size, and the count each way) is the line under it
// (js/terminal/homeMoveView.js). It says nothing about how a release will come in. A release it has no rule for gets no line, never a guess.
// Pure: no DOM, no fetch. Tested in releasePlain.test.mjs.
const AREA = { EU: 'EUR', EA: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', US: 'USD', GB: 'GBP', UK: 'GBP', JP: 'JPY', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF', CN: 'CNY' };
/** From three up a whole number: the row prints both figures rounded, so 4.0 there and 3.6 here was the same ratio told twice (31 Dec 2026). */
const timesSay = x => (x >= 3 ? `about ${Math.round(x)}` : x.toFixed(1));
const PLACE = { EU: 'euro-area', EA: 'euro-area', DE: 'German', FR: 'French', IT: 'Italian', ES: 'Spanish', US: 'US', GB: 'UK', UK: 'UK', JP: 'Japanese', AU: 'Australian', NZ: 'New Zealand', CA: 'Canadian', CH: 'Swiss', CN: 'Chinese' };
const NAME = { USD: 'the dollar', EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar', CAD: 'the Canadian dollar', CHF: 'the franc' };
const BANK = { USD: 'the Fed', EUR: 'the ECB', GBP: 'the Bank of England', JPY: 'the Bank of Japan', AUD: 'the RBA', NZD: 'the RBNZ', CAD: 'the Bank of Canada', CHF: 'the SNB' };
const RULES = [
  ['minutes', /minutes|meeting accounts|summary of monetary policy|summary of opinions/i], ['speech', /speaks|speech|testif|press conference/i],
  ['decision', /rate decision|interest rate|bank rate|cash rate|overnight rate|policy rate|federal funds|refinancing rate|deposit facility|fomc statement|monetary policy statement/i],
  ['claims', /jobless claims|initial claims|continuing claims|claimant count|unemployment claims/i], ['unemp', /unemployment/i],
  ['wages', /earnings|wage|employment cost/i], ['jobs', /payroll|employment change|adp|jolts|job openings/i],
  ['infl', /\bcpi\b|\bhicp\b|\bppi\b|\bpce\b|inflation|consumer price|producer price/i], ['stocks', /crude oil (inventor|stock)|crude.*inventor/i],
  ['growth', /\bgdp\b|retail sales|\bpmi\b|\bism\b|industrial production|manufacturing production|durable goods|confidence|sentiment|ifo|zew|tankan|household spending|factory orders|empire state|philly|chicago/i],
  ['trade', /trade balance|current account|goods trade/i], ['homes', /home sales|housing starts|building permits|house price|\bhpi\b/i],
];
/** The kind of release, or null. */
export const kindOf = r => (r?.kind === 'auction' || r?.kind === 'fiscal' || r?.kind === 'holiday' ? null : (RULES.find(([, re]) => re.test(`${r?.label ?? ''} ${r?.event ?? ''}`)) ?? [null])[0]);
const HOME = { USD: 'US', EUR: 'EU', GBP: 'GB', JPY: 'JP', AUD: 'AU', NZD: 'NZ', CAD: 'CA', CHF: 'CH' };
const SHORT = [[/\badp\b/i, 'private jobs count (ADP)'], [/\bcpi\b/i, 'inflation (CPI)'], [/\bpce\b/i, 'inflation (PCE)'], [/\bppi\b/i, 'factory-gate prices (PPI)'], [/unemployment rate/i, 'unemployment rate'], [/non-?farm/i, 'jobs report'], [/unemployment claims|jobless claims/i, 'weekly jobless claims'], [/\bgdp\b/i, 'economic growth (GDP)'], [/^employment change/i, 'employment change'], [/^retail sales/i, 'retail sales']];
/** A release in plain words for a sentence: "Swiss inflation (CPI)". r: { country | ccy, event, label }. A kind it has no plain word for keeps its own name. */
export function plainName(r) {
  // a member state's own figure is filed under the euro area: "German Prelim CPI" is German inflation, not the euro area's
  const e = String(r?.label ?? r?.event ?? ''), p = /^(German|French|Italian|Spanish)\b/.exec(e)?.[1] ?? PLACE[r?.country] ?? PLACE[HOME[r?.ccy]] ?? r?.ccy ?? '', t = SHORT.find(([rx]) => rx.test(e))?.[1];
  return (t || !e.startsWith(p) ? `${p} ${t ? `${/\bcore\b/i.test(e) ? 'core ' : ''}${t}` : e}` : e).trim();
}
const IS = [[/\bism\b.*(services|non-manufacturing)|services pmi/i, 'A survey of service firms; above 50 means growing.'], [/\bism\b|manufacturing pmi/i, 'A survey of factories; above 50 means growing.'], [/\bpmi\b/i, 'A survey of firms; above 50 means growing.'],
  [/\bcore\b.*\bcpi\b/i, 'How fast shop prices are rising, leaving out food and energy.'], [/\bcpi\b|\bhicp\b/i, 'How fast shop prices are rising.'], [/\bpce\b/i, 'How fast prices are rising, on the measure the Fed prefers.'], [/\bppi\b/i, 'How fast prices are rising for firms.'],
  [/jobless claims|unemployment claims/i, 'How many people asked for unemployment pay last week.'], [/non-?farm/i, 'How many jobs were added in the month.'], [/jolts|job openings/i, 'How many jobs firms are trying to fill.'], [/\badp\b/i, 'A payroll firm\u2019s own count of new jobs, before the official one.'],
  [/unemployment rate/i, 'The share of people looking for work who have none.'], [/earnings|wage/i, 'How fast pay is rising.'], [/\bgdp\b/i, 'How much the whole economy grew.'], [/retail sales/i, 'How much people spent in shops.'], [/minutes/i, 'The notes of the bank\u2019s last meeting.']];
/** What the release is, in a few words, for a reader who has not met it. '' when there is no plain line for it. */
export const whatIs = r => IS.find(([rx]) => rx.test(`${r?.label ?? ''} ${r?.event ?? ''}`))?.[1] ?? '';
/** The one line, or ''. r: a calendar row ({ country, event, label, kind }). */
export function releaseSay(r) {
  const cc = AREA[r?.country], k = kindOf(r); if (!cc || !k) return '';
  if (cc === 'CNY') return k === 'growth' || k === 'trade' ? 'China buys much of Australia\u2019s metals, so a stronger number usually helps the Australian dollar.' : '';
  const c = NAME[cc], b = BANK[cc], B = b[0].toUpperCase() + b.slice(1);
  return { decision: `Higher rates, or a hint of them, usually lift ${c}. If the decision is expected, the words matter more than the number.`,
    minutes: `Shows how ${b} is thinking. More worry about inflation usually helps ${c}.`, speech: `A hint of higher rates usually helps ${c}; a hint of cuts usually hurts it.`,
    infl: `Higher than expected usually helps ${c}: it pushes ${b} towards higher rates.`, wages: `Faster pay growth usually helps ${c}: it feeds inflation, which pushes ${b} towards higher rates.`,
    jobs: `More jobs than expected usually helps ${c}: a strong economy lets ${b} keep rates high.`, unemp: `Works in reverse: a higher rate means a weaker economy, which usually hurts ${c}.`,
    claims: `Works in reverse: more claims mean a weaker jobs market, which usually hurts ${c}.`, growth: `Stronger than expected usually helps ${c}: a growing economy lets ${b} keep rates high.`,
    trade: `Selling more abroad helps ${c} slowly; on the day it rarely moves much.`, homes: `Shows how much high rates are hurting. ${B} watches it, but it rarely moves ${c} much.`,
    stocks: 'More oil in storage than expected usually pushes oil down, and the Canadian dollar with it.' }[k];
}
/** key -> line, said once a day: three inflation figures at 13:30 share one reason, so it is printed under the first. day(ms): the London day. */
/** What forecasters already expect, when a forecast and the last figure are both held and differ: the news is the gap to the forecast, not to last time. */
export function expectSay(r) {
  const n = v => { const m = /^([+\-−]?[\d.]+)([%KMB]?)$/.exec(String(v ?? '').replace(/,/g, '')); return m ? { v: parseFloat(m[1].replace('−', '-')), u: m[2] } : null; }, e = n(r?.estimate), p = n(r?.prev); if (!e || !p || e.u !== p.u || e.v === p.v) return '';
  return `Forecasters already expect ${e.v < p.v ? 'a fall' : 'a rise'} from ${r.prev}, so only a number away from ${r.estimate} is news.`;
}
export function sayOnce(rows, day) {
  const out = new Map(), seen = new Set();
  for (const r of rows ?? []) { const t = releaseSay(r), k = `${day(r.ms)}|${t}`; if (!t || seen.has(k)) continue; seen.add(k); out.set(r.key, t); }
  return out;
}
/** The tab's answer: the next release that matters. rows: calendar rows in any order; when(ms): the time in words. */
export function nextSay(rows, now, when) {
  const up = (rows ?? []).filter(r => r.ms > now && r.impact === 'high' && r.status !== 'released').sort((a, b) => a.ms - b.ms);
  // a date only worked out never leads over a confirmed one (panel review, 1 Jan 2027: an estimated Swiss date led the page a day early); it is named after it, as not confirmed
  const r = up.find(x => x.certainty !== 'expected') ?? up[0]; if (!r) return null;
  const early = up[0] !== r ? up[0] : null, maybe = early ? `Before it, probably: ${PLACE[early.country] ?? early.country} ${early.label ?? early.event}, around ${when(early.ms)} (day not confirmed).` : '';
  const also = up.filter(x => x !== r && x.ms === r.ms && x.country === r.country).length, name = `${PLACE[r.country] ?? r.country} ${r.label ?? r.event}`;
  // the first big release is often not the one that moves markets most: when a later one inside eight days usually moves its pair twice as much, it is named too (31 Dec 2026)
  const mv = x => (x?.home?.all?.n >= 10 && x.home.all.m30 ? x.home.all.m30[0] : null), big = up.filter(x => x.ms < now + 8 * 864e5 && mv(x) != null).sort((a, b) => mv(b) - mv(a) || a.ms - b.ms)[0], b2 = big && big.ms !== r.ms && mv(big) >= 1.5 * (mv(r) ?? 0) ? big : null;
  // figures out at one minute share one move, so the most watched of them is named (31 Dec 2026: Canada's jobs figure was called the big one, at the same minute as the US jobs report)
  const at = b2 ? up.filter(x => x.ms === b2.ms) : [], us = at.filter(x => x.country === 'US'), top = us.find(x => /payroll/i.test(x.label ?? x.event)) ?? us[0], mu = us.filter(x => mv(x) != null).sort((a, b) => mv(b) - mv(a))[0];
  if (b2 && top && mu && (at.length > 1 || top !== b2)) {
    const oth = [...new Set(at.filter(x => x.country !== 'US').map(x => x.country))], o = at.find(x => x.country === oth[0] && x.home?.pair) ?? at.find(x => x.country === oth[0]), h = mu.home;
    return { big: `The big one: ${/payroll/i.test(top.label ?? top.event) ? 'the US jobs report' : plainName(top)}, ${when(b2.ms)}. It usually moves ${h.pair.slice(0, 3)}/${h.pair.slice(3)} about ${(mv(mu) / 100).toFixed(2)}% in half an hour${h.ord30 > 0 ? `, ${timesSay(mv(mu) / h.ord30)} times an ordinary half hour` : ''}.${o ? ` ${plainName(o).replace(/ (employment change|unemployment rate)$/, ' jobs figures')} come out at the same minute${o.home?.pair ? `, so ${o.home.pair.slice(0, 3)}/${o.home.pair.slice(3)} gets both` : ''}.` : ''}`, ...next() };
  }
  const bigSay = b2 ? `The big one: ${plainName(b2)}, ${when(b2.ms)}, which usually moves ${b2.home.pair.slice(0, 3)}/${b2.home.pair.slice(3)} about ${(mv(b2) / 100).toFixed(2)}% in half an hour${b2.home.ord30 > 0 ? `, ${timesSay((+(mv(b2) / 100).toFixed(2) || mv(b2) / 100) / (+(b2.home.ord30 / 100).toFixed(2) || b2.home.ord30 / 100))} times an ordinary half hour` : ''}.` : '';
  return { big: bigSay, ...next() };
  function next() { return { head: `Next to matter: ${name}, ${r.certainty === 'expected' ? 'expected around ' : ''}${when(r.ms)}${also ? `, with ${also} more at the same time` : ''}.`, why: releaseSay(r), maybe, days: (r.ms - now) / 864e5 }; }
}
