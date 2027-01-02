// js/terminal/cbPricingCore.js: meeting-by-meeting central-bank pricing for all eight banks, in the shape of Bloomberg's WIRP screen (Macro > Rates & central banks).
// Pure: no DOM, no fetch, no clock (now is passed in). Tested in js/terminal/cbPricing.test.mjs. Served by /api/cb-pricing (server.js), drawn by panelHtml() below.
//
// WHAT IT SAYS, per bank and per meeting for the next eight or so meetings: the decision date, the policy rate the market implies after it, the basis points
// priced against today's policy rate (cumulative), and the implied chance of a 25bp move AT THAT meeting. Plus the change in that pricing over a week and since
// the bank's last meeting, wherever a copy of the pricing that old is held. PRICED, NOT FORECAST: it reads futures and OIS, it never says what a bank will do.
//
// THE PROBABILITY (the standard step-change method, CME FedWatch style). For each meeting, in date order:
//     prob = (implied rate after the meeting - rate before the meeting) / 25bp
// The rate before a meeting chains from the one before it: it is the previous meeting's implied post-meeting rate (today's overnight rate for the first meeting),
// except where a whole contract month with no meeting sits just before the meeting's month, in which case that month's own implied rate IS the rate before the
// meeting (the "clean month" anchor FedWatch uses; it stops one noisy contract carrying forward). Signed: +72% is a 72% chance of a 25bp hike, -40% a 40% chance of
// a 25bp cut, +130% is one hike fully priced and a 30% chance of a second. A move is read as 25bp steps only; this is not a distribution over move sizes.
//
// HOW EACH SOURCE IS READ.
//   1-month average-rate futures (30-day fed funds ZQ, ASX 30-day interbank cash rate IB): a contract settles on the average overnight rate over its calendar
//   month. For a month of n days whose meeting takes effect on day e (decision day + the bank's lag), the first e-1 days run at the pre-meeting rate and the
//   remaining n-e+1 days at the post-meeting rate, so
//       average = ((e-1) * pre + (n-e+1) * post) / n   =>   post = (average * n - (e-1) * pre) / (n-e+1)          (postFromAverage, the mid-month weighting)
//   A meeting in the last 30% of its month leaves too few days to read it from that month (one bp of noise becomes four), so when the NEXT month has no meeting
//   its average is taken as the post-meeting rate instead (the FedWatch end-of-month rule).
//   2026-01-02 (panel review): that share is now HALF the month, not 30%, and inside the last 30%, when the next month holds a meeting too, the rate is solved from THAT month's contract, once its own
//   end is known from the clean month after it (readBack below). On 1 Jan 2027 the October, November and December contracts stood at 4.875, 4.855 and 4.83 and the old rule
//   read "-50%" for 17 November: four days of October multiplied one tick by eight. The scored records keep the old rule (m12ScoredBp, lateShare 0.3, no read-back).
//   3-month compounded overnight futures (ESTR, SONIA, TONA, SARON, CORRA): each settles on the compounded overnight rate over a quarter that a meeting usually
//   splits; each rung's average is the day-weighted sum of the moves in force over its period. Solved as the smallest set of meeting moves that reproduces every
//   rung (js/terminal/ratePathsCore.js stripSteps3m, the method of js/cbMeetingPath.js). The move by the end of each quarter is firm; how it splits between two
//   meetings inside one quarter is a reading, and the table says so.
//   The Bank of England's own OIS curve (/api/cb-path/boe, js/boePath.js): the average forward overnight rate between meetings, stepped meeting to meeting,
//   anchored to the official Bank Rate. Daily, official, no laptop: it is the BoE's source whenever it is held; SONIA futures are the fallback.
//   A bank-bill strip (a credit spread over policy) and the RBNZ (no rate futures in the laptop's IBKR pull, no free OIS feed held) get the meeting calendar and
//   the words "no market pricing source": nothing is filled in.
//
// WHOSE DAY. source.asOf is the day of the PRICES inside the path (each contract's own last close), never the time of the pull; the pull is source.pulledAt. When a pull got nothing for
// a bank the laptop keeps the last strip and marks it, and source.carried says so. dayAgo is the same path on the close before, so two banks can be set side by side on one day.
//
// AGE. The futures come from the laptop's IBKR pull (scripts/rates_line/refresh_cb_expectations.py -> KV cb_rate_futures_v1): when the laptop is off the pull
// stops and the pricing goes stale, so every bank carries its source's as-of and age, and the laptop ones say "laptop feed" in plain words.

import { stripSteps3m, saneRungs } from './ratePathsCore.js';
import { bpWhole, bpExact } from './bpRound.js';
import { curveAge, curveAgeText, dayMon } from './boeCurveNote.js';

export const STEP_BP = 25, MAX_MEETINGS = 8, HORIZON_DAYS = 400, LATE_SHARE = 0.5, OLD_LATE_SHARE = 0.3;
/** The eight banks in the page's order. lagDays: days from the decision to the day the new rate is in force (the Fed and the RBA move the next day, the ECB the
 *  Wednesday after its Thursday decision); spread: the overnight rate the futures settle on, minus the policy rate (ESTR sits about 6bp under the deposit rate). */
export const BANKS = [
  { ccy: 'USD', bank: 'Fed', name: 'Federal Reserve', lagDays: 1, spread: 0 },
  { ccy: 'EUR', bank: 'ECB', name: 'European Central Bank', lagDays: 6, spread: -0.063 },
  { ccy: 'GBP', bank: 'BoE', name: 'Bank of England', lagDays: 0, spread: -0.02 },
  { ccy: 'JPY', bank: 'BoJ', name: 'Bank of Japan', lagDays: 0, spread: -0.02 },
  { ccy: 'CHF', bank: 'SNB', name: 'Swiss National Bank', lagDays: 0, spread: 0 },
  { ccy: 'CAD', bank: 'BoC', name: 'Bank of Canada', lagDays: 0, spread: 0 },
  { ccy: 'AUD', bank: 'RBA', name: 'Reserve Bank of Australia', lagDays: 1, spread: 0 },
  { ccy: 'NZD', bank: 'RBNZ', name: 'Reserve Bank of New Zealand', lagDays: 0, spread: 0 },
];
/** The overnight rate minus the policy rate, for one bank (2026-12-30): measured from the overnight rate the site holds (js/policyRates.js overnightSpread: EFFR, ESTR, the call
 *  rate, SARON, the interbank cash rate), else the assumed figure in BANKS. The Fed was measured from its range midpoint (4.125) though fed funds futures settle on the
 *  effective rate (4.14), so its first step and every cumulative figure read 1.5bp high. */
export const MAX_SPREAD = 0.15;
export function spreadOf(meta, policy) { const v = num(policy?.overnightSpread); return fin(v) && Math.abs(v) <= MAX_SPREAD ? { spread: v, measured: true } : { spread: meta.spread, measured: false }; }
const ON_NAME = { USD: 'the effective fed funds rate', EUR: '€STR', GBP: 'SONIA', JPY: 'the overnight call rate', CHF: 'SARON', CAD: 'CORRA', AUD: 'the interbank cash rate' };
/** Where the first step is measured from, in words: "Measured from the effective fed funds rate, 4.14% (what these futures settle on), 1.5bp above the 4.125% range midpoint." '' for the BoE curve. */
export function baseText(b) {
  const o = b?.base; if (!o || !fin(o.overnight)) return '';
  const g = Math.round(o.spreadBp * 10) / 10, pol = `the ${b.policy}% ${b.ccy === 'USD' ? 'range midpoint' : 'policy rate'}`, at = g ? `${Math.abs(g)}bp ${g > 0 ? 'above' : 'below'} ${pol}` : `level with ${pol}`;
  return o.measured ? `Measured from ${ON_NAME[b.ccy] ?? 'the overnight rate'}, ${o.overnight.toFixed(3).replace(/0$/, '')}% (what these futures settle on), ${at}.`
    : `Measured from the policy rate${g ? ` less an assumed ${Math.abs(g)}bp` : ''}: ${ON_NAME[b.ccy] ?? 'the overnight rate'} is not held live here.`;
}
/** The laptop feed is pulled once a day at about 06:30 UTC: older than this it has missed a pull (weekends excepted, the chip says the age either way). */
export const LAPTOP_STALE_H = 50, LAPTOP_OLD_H = 98;

const DAY = 86400000, fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const isoMs = s => Date.parse(`${String(s).slice(0, 10)}T00:00:00Z`);
const iso = t => new Date(t).toISOString().slice(0, 10);
const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000;
const ymOf = d => String(d).slice(0, 7);
const ymAdd = (ym, k) => { const y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + k; return `${y + Math.floor(m / 12)}-${String(((m % 12) + 12) % 12 + 1).padStart(2, '0')}`; };
export const daysInMonth = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** A calendar list ([{date}] or ['YYYY-MM-DD'], any order, repeats allowed) -> sorted unique ISO dates. */
export function datesOf(list) {
  const out = new Set(); for (const m of list ?? []) { const d = typeof m === 'string' ? m : m?.date; if (/^\d{4}-\d{2}-\d{2}$/.test(String(d))) out.add(String(d)); }
  return [...out].sort();
}

// ── the maths ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The mid-month weighting: the post-meeting rate from a monthly average. effDay = the day of the month the new rate is first in force (1..n). */
export function postFromAverage({ avg, pre, effDay, n }) {
  const before = Math.max(0, effDay - 1), after = n - before;
  if (!(after > 0)) return NaN;
  return (avg * n - before * pre) / after;
}
/** The signed chance of one 25bp step: (post - pre) / 25bp. +1 is one hike fully priced. */
export const stepProb = (post, pre, stepBp = STEP_BP) => (fin(post) && fin(pre) ? ((post - pre) * 100) / stepBp : NaN);

/**
 * A 1-month average-rate strip -> the implied overnight rate after each meeting.
 *   rungs     [{ month:'YYYYMM', [field]: rate % }]
 *   meetings  upcoming decision dates (ascending)
 *   all       every decision date on the calendar (to know which months hold a meeting, past ones included)
 *   overnight today's overnight rate (policy + spread): the rate before the first meeting unless a clean month says otherwise
 * -> [{ date, pre, post, method, anchor }] in date order, stopping at the first meeting the strip does not reach.
 */
export function monthlyPath(rungs, meetings, { all = meetings, overnight, lagDays = 1, now = Date.now(), field = 'rate', lateShare = LATE_SHARE } = {}) {
  const avg = new Map();
  for (const r of rungs ?? []) { const m = String(r?.month ?? ''), v = num(r?.[field]); if (/^\d{6}$/.test(m) && fin(v)) avg.set(`${m.slice(0, 4)}-${m.slice(4, 6)}`, v); }
  const eff = d => iso(isoMs(d) + lagDays * DAY);
  const effAll = datesOf(all).map(eff), held = new Set(effAll.map(ymOf));
  const clean = ym => avg.has(ym) && !held.has(ym);
  const today = iso(Math.floor(now / DAY) * DAY), out = [];
  let chain = overnight, prevEffYm = null;
  for (const d of datesOf(meetings)) {
    const e = eff(d), ym = ymOf(e), n = daysInMonth(ym), effDay = +e.slice(8, 10);
    if (e <= today) continue;
    // the rate before: a whole clean contract month just before this one (and after the previous meeting) is the market's own price of it
    const before = ymAdd(ym, -1);
    let pre = chain, anchor = null;
    if (clean(before) && (prevEffYm == null || before > prevEffYm) && before >= ymOf(today)) { pre = avg.get(before); anchor = before; }
    if (!fin(pre)) break;
    const next = ymAdd(ym, 1), share = (n - effDay + 1) / n;
    let post = NaN, method = null;
    const back = share < OLD_LATE_SHARE && lateShare !== OLD_LATE_SHARE ? readBack(avg, clean, effAll, ym, next) : NaN;
    if (share < lateShare && clean(next)) { post = avg.get(next); method = 'next month'; }
    else if (fin(back) && effAll.filter(x => ymOf(x) === ym).length === 1) { post = back; method = 'read back'; }
    else if (avg.has(ym)) {
      if (effAll.filter(x => ymOf(x) === ym).length > 1) break;   // two meetings in one month cannot be separated from one contract
      post = postFromAverage({ avg: avg.get(ym), pre, effDay, n }); method = 'day-weighted';
    } else if (clean(next)) { post = avg.get(next); method = 'next month'; }
    if (!fin(post)) break;
    out.push({ date: d, pre, post, method, anchor });
    chain = post; prevEffYm = ym;
  }
  return out;
}

/**
 * THE READ-BACK (see the header). A meeting in the last 30% of its month, and a next month that holds the next meeting: that next month runs (e2 - 1) days at the rate
 * we want and the rest at the rate after the next meeting. When the month after THAT is clean, the second rate is known, so the first is solved over many days instead of a few.
 * avg(M+1) * n2 = (e2 - 1) * x + (n2 - e2 + 1) * avg(M+2). NaN when the contracts do not allow it.
 */
function readBack(avg, clean, effAll, ym, next) {
  const inNext = effAll.filter(x => ymOf(x) === next), after = ymAdd(next, 1);
  if (!avg.has(next) || inNext.length !== 1 || !clean(after)) return NaN;
  const n2 = daysInMonth(next), d2 = +inNext[0].slice(8, 10) - 1;   // days of the next month still at the rate wanted
  return d2 / n2 >= 0.5 ? (avg.get(next) * n2 - (n2 - d2) * avg.get(after)) / d2 : NaN;
}

/** A 3-month compounded strip -> the same rows, through the ridge solver (cumBp from today's overnight rate). */
export function quarterlyPath(rungs, meetings, { overnight, policy, spread = 0, lagDays = 0, now = Date.now(), field = 'rate' } = {}) {
  if (!fin(policy)) return [];
  const steps = stripSteps3m(rungs, datesOf(meetings), policy, { spread, lagDays, now, field }) ?? [];
  const L0 = fin(overnight) ? overnight : policy + spread;
  let pre = L0;
  return steps.map(s => { const post = L0 + s.cumBp / 100, row = { date: s.date, pre, post, method: 'quarterly fit', anchor: null }; pre = post; return row; });
}

/** Rows (pre/post overnight rates) -> the table rows in policy-rate terms. */
export function tableRows(path, { policy, spread = 0, now = Date.now(), stepBp = STEP_BP } = {}) {
  return (path ?? []).map(p => {
    const step = (p.post - p.pre) * 100, cum = fin(policy) ? (p.post - (policy + spread)) * 100 : NaN;
    return { date: p.date, daysAway: Math.round((isoMs(p.date) - Math.floor(now / DAY) * DAY) / DAY), rate: fin(policy) ? r3(p.post - spread) : null,
      stepBp: r1(step), cumBp: fin(cum) ? r1(cum) : null, prob: Math.round(stepProb(p.post, p.pre, stepBp) * 100) / 100,
      dir: Math.abs(step) < 1 ? 'hold' : step > 0 ? 'hike' : 'cut', method: p.method, anchor: p.anchor ?? null };
  });
}

/** Per meeting date, the move in the implied post-meeting rate between two readings, in bp: { date: bp }. */
export function diffBy(now, then) {
  const m = new Map((then ?? []).filter(r => fin(r?.rate)).map(r => [r.date, r.rate])), out = {};
  for (const r of now ?? []) if (fin(r?.rate) && m.has(r.date)) out[r.date] = r1((r.rate - m.get(r.date)) * 100);
  return out;
}

/** The 3-month rungs of a snapshot carry no expiry: take it from today's strip by contract symbol, else the month's third Wednesday (the IMM date). */
export function thirdWednesday(yyyymm) {
  const y = +String(yyyymm).slice(0, 4), m = +String(yyyymm).slice(4, 6) - 1, first = new Date(Date.UTC(y, m, 1)).getUTCDay();
  const d = 1 + ((3 - first + 7) % 7) + 14; return `${y}${String(m + 1).padStart(2, '0')}${String(d).padStart(2, '0')}`;
}
export function withExpiry(rungs, ref = []) {
  const by = new Map((ref ?? []).filter(r => r?.local && /^\d{8}$/.test(String(r.expiry))).map(r => [r.local, String(r.expiry)]));
  return (rungs ?? []).map(r => (/^\d{8}$/.test(String(r?.expiry)) ? r : { ...r, expiry: by.get(r?.local) ?? (/^\d{6}/.test(String(r?.month)) ? thirdWednesday(r.month) : null), expiryGuessed: !by.has(r?.local) }));
}

/**
 * /api/cb-expectations output -> a strip shaped like the raw KV pull ({ asOf, banks: { CCY: { source, kind, rungs: [{ local, month, expiry, rate, rateWeekAgo }] } } }).
 * The route serves rounded rates and a whole-bp week change without expiries: the expiry comes from the meeting path's period ends where it has one, else the third
 * Wednesday; rateWeekAgo = rate - weekBp. Used to rebuild a past snapshot's strip, and for a check against production where /api/cb-pricing is not deployed yet.
 */
export function stripFromExpectations(cbx) {
  const banks = {};
  for (const [c, b] of Object.entries(cbx?.banks ?? {})) {
    const ends = new Map((b?.path?.strip ?? []).map(s => [s.local, String(s.end ?? '').replace(/-/g, '')]));
    banks[c] = { source: b.source, kind: b.kind, rungs: (b.rungs ?? []).map(r => ({ local: r.local, month: r.month, rate: r.rate, ...(fin(num(r.weekBp)) ? { rateWeekAgo: r3(r.rate - r.weekBp / 100) } : {}),
      ...(b.kind === '3m' ? { expiry: ends.get(r.local) || thirdWednesday(r.month) } : {}) })) };
  }
  return { asOf: cbx?.asOf ?? null, banks, rebuilt: true };
}

// ── the day of the prices ──
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ''));
/** The day one contract's price is really from. Tokyo's evening session is booked to the NEXT trading day (on 1 Jan 2027 the newest Osaka bar was dated 4 January), so a bar dated after
 *  the pull is a price of the session before it: the day of the close stored beside it. null when the pull holds no date. */
export function rungDay(r, pulledAt) {
  const d = isDay(r?.date) ? r.date : null, p = String(pulledAt ?? '').slice(0, 10); if (!d) return null;
  return !isDay(p) || d <= p ? d : isDay(r.dateDayAgo) && r.dateDayAgo <= p ? r.dateDayAgo : p;
}
/** { asOf: the day most contracts are from, oldest: the oldest when one lags, carried, n } for a strip, or null when it holds no dates. */
export function priceDay(rungs, pulledAt) {
  const ds = (rungs ?? []).map(r => rungDay(r, pulledAt)).filter(Boolean).sort(); if (!ds.length) return null;
  const n = d => ds.filter(x => x === d).length, asOf = [...new Set(ds)].sort((a, b) => n(b) - n(a) || (a < b ? -1 : 1))[0], c = (rungs ?? []).filter(r => r?.carried).length;
  return { asOf, oldest: ds[0] < asOf ? ds[0] : null, carried: c * 2 > (rungs ?? []).length, carriedN: c };
}
/** A rung with its TRUE week-ago close in place, where the pull gives one (a bar dated after the pull: refresh_cb_expectations.py rateWeekReal). */
export const realWeek = r => (fin(num(r?.rateWeekReal)) && isDay(r.dateWeekReal) ? { ...r, rateWeekAgo: r.rateWeekReal, dateWeekAgo: r.dateWeekReal } : r);
/** The day the week-ago close is from, and whether it really is about a week back (5 to 10 days) from the day of the price. */
export function weekRef(rungs, day) {
  const at = (rungs ?? []).map(r => r?.dateWeekAgo).filter(isDay).sort().at(-1) ?? null, gap = at && isDay(day) ? Math.round((isoMs(day) - isoMs(at)) / DAY) : null;
  return { at, ok: gap == null || (gap >= 5 && gap <= 10), gap };
}
/** "31 Dec", or "31 Dec, carried over" when the last pull got no price for this bank. Used by every panel that prints a priced figure. */
export const priceDayText = s => { const d = dayMon(s?.asOf); return d ? `${d}${s.carried ? ', carried over' : ''}` : ''; };
export const carriedWhy = s => (s?.carried ? `The pull of ${dayMon(s.pulledAt)} got no price for this bank, so the last one held, from ${dayMon(s.asOf)}, is carried over.` : '');

// ── one bank ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const ageHours = (asOf, now) => { const t = Date.parse(String(asOf ?? '')); return fin(t) ? r1((now - t) / 3.6e6) : null; };
const upcoming = (dates, now, max = MAX_MEETINGS) => { const t0 = iso(Math.floor(now / DAY) * DAY), end = iso(now + HORIZON_DAYS * DAY); return datesOf(dates).filter(d => d > t0 && d <= end).slice(0, max); };
const lastBefore = (dates, now) => { const t0 = iso(Math.floor(now / DAY) * DAY); return datesOf(dates).filter(d => d <= t0).at(-1) ?? null; };

/** The futures path for one bank on one reading of the strip (field 'rate' today, 'rateWeekAgo' a week ago; `at` = the time of the reading). */
function futuresRows(meta, b, { policy, dates, all, at, field = 'rate', now = at, spread = meta.spread, lateShare = LATE_SHARE }) {
  const overnight = policy + spread;
  const path = b.kind === '1m' ? monthlyPath(b.rungs, dates, { all, overnight, lagDays: meta.lagDays, now: at, field, lateShare })
    : quarterlyPath(b.rungs, dates, { overnight, policy, spread, lagDays: meta.lagDays, now: at, field });
  return tableRows(path, { policy, spread, now });
}

/**
 * One bank. inputs: { futures (raw pull), boe (/api/cb-path/boe doc), boeSince ({ asOf, byMeeting: { date: levelPct } }), policy ({ rate, asOf, source }),
 * calendar (decision dates), hist ({ asOf, policy, kind, rungs }: the strip as it stood the day before the last meeting), now }.
 */
export function bankPricing(meta, { futures = null, boe = null, boeSince = null, policy = null, calendar = [], hist = null, now = Date.now(), lateShare = LATE_SHARE } = {}) {
  const c = meta.ccy, pr = num(policy?.rate), dates = upcoming(calendar, now), last = lastBefore(calendar, now);
  const base = { ccy: c, bank: meta.bank, name: meta.name, policy: fin(pr) ? pr : null, policyAsOf: policy?.asOf ?? null, lastMeeting: last,
    calendar: dates.map(d => ({ date: d, daysAway: Math.round((isoMs(d) - Math.floor(now / DAY) * DAY) / DAY) })), meetings: [], status: 'calendar-only', source: null,
    history: { w1: null, since: null }, notes: [] };
  // the Bank of England: its own OIS curve first
  // the Bank pauses its curve over holidays: past the site's four finished trading days a newer futures price is used instead, with its own name and date (1 Jan 2027: a 17 December curve stood beside 30 December futures)
  const oldCurve = c === 'GBP' && futures?.banks?.GBP?.rungs?.length && (curveAge(boe?.asOf, now).behind ?? 0) > 4 && String(priceDay(futures.banks.GBP.rungs, futures.asOf)?.asOf ?? futures?.asOf ?? '').slice(0, 10) > String(boe?.asOf ?? '').slice(0, 10);
  if (c === 'GBP' && !oldCurve && boe?.ok && Array.isArray(boe.meetings) && boe.meetings.length) {
    const br = num(boe.bankRate?.pct), t0 = iso(Math.floor(now / DAY) * DAY);
    const rows = boe.meetings.filter(m => String(m?.date) > t0 && fin(num(m?.levelPct)) && fin(num(m?.stepBp))).slice(0, MAX_MEETINGS).map(m => {
      const post = num(m.levelPct), row = { date: m.date, daysAway: Math.round((isoMs(m.date) - Math.floor(now / DAY) * DAY) / DAY), rate: r3(post), stepBp: r1(num(m.stepBp)),
        cumBp: fin(pr) ? r1((post - pr) * 100) : r1(num(m.cumBp)), prob: Math.round((num(m.stepBp) / STEP_BP) * 100) / 100, dir: Math.abs(num(m.stepBp)) < 1 ? 'hold' : num(m.stepBp) > 0 ? 'hike' : 'cut',
        method: 'OIS forward windows', anchor: null, w1Bp: fin(num(m.ticks?.w1)) ? r1((post - num(m.ticks.w1)) * 100) : null,
        sinceBp: fin(num(boeSince?.byMeeting?.[m.date])) ? r1((post - num(boeSince.byMeeting[m.date])) * 100) : null };
      return row;
    });
    if (rows.length && fin(br)) {
      const ageH = fin(num(boe.curveAgeDays)) ? num(boe.curveAgeDays) * 24 : ageHours(boe.asOf, now);
      return { ...base, policy: fin(pr) ? pr : br, status: 'priced', meetings: rows,
        source: { label: 'Bank of England OIS curve (SONIA swaps), daily', kind: 'official', asOf: boe.asOf ?? null, ageH, laptop: false },
        history: { w1: boe.ticks?.w1?.asOf ? { asOf: boe.ticks.w1.asOf } : null, since: boeSince?.asOf ? { asOf: boeSince.asOf } : null } };
    }
  }
  const raw0 = futures?.banks?.[c], raw = raw0?.rungs?.some(r => r?.rateWeekReal != null) ? { ...raw0, rungs: raw0.rungs.map(realWeek) } : raw0;
  if (!raw?.rungs?.length) { base.notes.push(c === 'NZD' ? 'no market pricing source: the laptop\'s IBKR account lists no New Zealand rate futures and no free OIS feed is held' : 'no market pricing source in the pull'); return base; }
  if (raw.kind === 'bill') { base.notes.push('no market pricing source: only a bank-bill strip, which carries a credit spread over the policy rate'); return base; }
  if (!fin(pr)) { base.notes.push('no policy rate to anchor the futures'); return base; }
  if (!dates.length) { base.notes.push('no upcoming meetings on the calendar'); return base; }
  const sane = saneRungs(raw, pr, now), b = sane.bank, { spread, measured } = spreadOf(meta, policy);
  for (const d of sane.dropped) base.notes.push(`${d.local} left out (${d.why})`);
  const at = Date.parse(String(futures?.asOf ?? '')) || now;
  const rows = futuresRows(meta, b, { policy: pr, dates, all: calendar, at: Math.min(at, now), now, spread, lateShare });
  const pd = priceDay(raw.rungs, futures?.asOf), asOf = pd?.asOf ?? futures?.asOf ?? null, wk = weekRef(raw.rungs, pd?.asOf);
  if (!rows.length) { base.notes.push('the futures strip does not reach a meeting'); return base; }
  // a week ago: the same arithmetic on each rung's price a week earlier
  const weekAgo = b.rungs.some(r => fin(num(r?.rateWeekAgo))) && wk.ok ? futuresRows(meta, b, { policy: pr, dates, all: calendar, at: Math.min(at, now), field: 'rateWeekAgo', now, spread, lateShare }) : [];
  if (!wk.ok) base.notes.push(`no week's change: the older close held is from ${dayMon(wk.at)}, ${wk.gap} day${wk.gap === 1 ? '' : 's'} before these prices`);
  // the same path on the close before, so a bank priced a day later can be set beside this one on one day (js/paperBoardsCore.js pathDifferential)
  const dayRows = b.rungs.some(r => fin(num(r?.rateDayAgo))) ? futuresRows(meta, b, { policy: pr, dates, all: calendar, at: Math.min(at, now), field: 'rateDayAgo', now, spread, lateShare }) : [];
  const dayAt = raw.rungs.map(r => r?.dateDayAgo).filter(isDay).sort().at(-1) ?? null;
  if (pd?.carried) base.notes.push(`the pull of ${dayMon(futures.asOf)} got no price for this bank: the prices of ${dayMon(pd.asOf)} are carried over`);
  else if (pd?.carriedN) base.notes.push(`${pd.carriedN} of ${raw.rungs.length} contracts carried over from an earlier pull`);
  if (pd?.oldest) base.notes.push(`the oldest contract price in it is from ${dayMon(pd.oldest)}`);
  if (last && (pd?.asOf ?? (fin(at) ? iso(at) : last)) < last) base.notes.push(`the futures prices (${pd?.asOf ?? iso(at)}) predate the ${meta.bank} meeting of ${last}: this is the pricing from before it`);
  const w1 = diffBy(rows, weekAgo);
  if (last && Math.round((now - isoMs(last)) / DAY) < 7 && weekAgo.length) base.notes.push(`the week's change spans the ${meta.bank} meeting of ${last}`);
  // since the last meeting: the strip as it stood the day before it, when a copy is held
  let since = {};
  if (hist?.rungs?.length && fin(num(hist.policy ?? pr))) {
    const hAt = Date.parse(String(hist.asOf ?? '')), hPol = num(hist.policy ?? pr);
    if (fin(hAt)) {
      const hb = { kind: hist.kind ?? b.kind, rungs: (hist.kind ?? b.kind) === '3m' ? withExpiry(hist.rungs, raw.rungs) : hist.rungs };
      // the old strip is solved with every meeting that was still ahead of it, the one just held included: without it a quarterly strip has nowhere to put
      // that meeting's move and hands it to the next one (25 Dec 2026: ECB 4 Feb read -32bp since the meeting, -8bp with 17 Dec in)
      const then = datesOf([...datesOf(calendar).filter(d => d > iso(hAt) && d <= iso(now)), ...dates]);
      since = diffBy(rows, futuresRows(meta, hb, { policy: hPol, dates: then, all: calendar, at: hAt, spread, lateShare }));
    }
  }
  const out = rows.map(r => ({ ...r, w1Bp: w1[r.date] ?? null, sinceBp: since[r.date] ?? null }));
  // two meetings inside the contract that covers the next one (Canada, 27 Jan and 3 Mar 2027): only their move together is firm, so that is the figure a page may lead on
  const endOf = r => (/^\d{8}$/.test(String(r?.expiry)) ? `${String(r.expiry).slice(0, 4)}-${String(r.expiry).slice(4, 6)}-${String(r.expiry).slice(6, 8)}` : null), end0 = b.kind === '3m' ? b.rungs.map(endOf).filter(e => e && e >= rows[0].date).sort()[0] : null, pairOf = end0 ? rows.filter(r => r.date <= end0) : [];
  const shared = pairOf.length > 1 ? { by: pairOf.at(-1).date, n: pairOf.length, cumBp: pairOf.at(-1).cumBp } : null;
  if (b.kind === '3m') base.notes.push('quarterly contracts: the move by each quarter-end is firm; how it splits between two meetings in one quarter is a reading');
  return { ...base, status: 'priced', meetings: out, ...(shared ? { nextShared: shared } : {}), base: { overnight: Math.round((pr + spread) * 1e4) / 1e4, spreadBp: Math.round(spread * 1e4) / 100, measured, asOf: measured ? policy.overnightAsOf ?? null : null },
    source: { label: `${raw.source ?? 'short-rate futures'}${futures?.rebuilt ? ' (rebuilt from /api/cb-expectations)' : ''}`, kind: b.kind, asOf, pulledAt: futures?.asOf ?? null, carried: !!pd?.carried, oldest: pd?.oldest ?? null, ageH: ageHours(futures?.asOf, now), laptop: true },
    ...(dayRows.length && dayAt && dayAt < String(asOf).slice(0, 10) ? { dayAgo: { asOf: dayAt, rows: dayRows.map(r => ({ date: r.date, cumBp: r.cumBp })) } } : {}),
    // the day of the week-ago close as the pull recorded it (it takes the first close at least six days back, so not always seven)
    history: { w1: weekAgo.length ? { asOf: wk.at } : null, since: Object.keys(since).length ? { asOf: hist.asOf } : null } };
}

/** The 12-month figure: bp priced by the last meeting within about a year. */
export function m12Of(bank, now = Date.now()) {
  const lim = iso(now + 366 * DAY), r = (bank?.meetings ?? []).filter(m => m.date <= lim && fin(m.cumBp)).at(-1);
  return r ? { bp: r.cumBp, date: r.date, ...(fin(r.w1Bp) ? { w1Bp: r.w1Bp } : {}) } : null;
}
/** The bank read from its OTHER source (the futures when the official curve is in use, the curve when the futures are): { label, asOf, laptop, next, m12 } or null. */
function otherSource(meta, args, policy, used) {
  const x = bankPricing(meta, used.source?.laptop ? { ...args, policy, futures: null } : { ...args, policy, boe: null }), n = x.meetings?.[0], m = m12Of(x, args.now);
  return x.status === 'priced' && n ? { label: x.source.label, asOf: x.source.asOf, laptop: !!x.source.laptop, carried: !!x.source.carried, next: { date: n.date, stepBp: n.stepBp, prob: n.prob }, m12: m ? { bp: m.bp, date: m.date } : null } : null;
}

/** Every bank. inputs: { futures, boe, boeSince, policy: { CCY: { rate, asOf } }, calendars: { CCY: dates }, hist: { CCY: strip }, now }. */
export function buildPricing({ futures = null, boe = null, boeSince = null, policy = {}, calendars = {}, hist = {}, now = Date.now() } = {}) {
  const banks = BANKS.map(meta => {
    try {
      const pol = policy?.[meta.ccy] ?? null, args = { futures, boe, boeSince, calendar: calendars?.[meta.ccy] ?? [], hist: hist?.[meta.ccy] ?? null, now }, b = bankPricing(meta, { ...args, policy: pol });
      // the 12-month figure as it was read before 2026-12-30 (the assumed spread) and before 2027-01-02 (the old end-of-month rule): the only thing the scored records (swing bias,
      // macro regime) keep reading, so their input does not jump mid-record
      const was = b.base ? bankPricing(meta, { ...args, policy: { ...pol, overnightSpread: null }, lateShare: OLD_LATE_SHARE }) : null, old = was ? m12Of(was, now) : null;
      // the UK has two market sources: the one not used is kept beside it, so a page can print the range and never one of them alone (1 Jan 2027: 54% on the Bank's curve, 106% in futures)
      const alt = meta.ccy === 'GBP' && b.status === 'priced' ? otherSource(meta, args, pol, b) : null;
      const out = { ...b, ...(alt ? { alt } : {}), m12: m12Of(b, now), ...(old ? { m12ScoredBp: old.bp, ...(fin(old.w1Bp) ? { m12ScoredW1Bp: old.w1Bp } : {}) } : {}) };
      return { ...out, headline: headline(out) };
    }
    catch (e) { return { ccy: meta.ccy, bank: meta.bank, name: meta.name, status: 'calendar-only', meetings: [], calendar: [], notes: ['the data could not be read'], m12: null, headline: null, source: null, history: {} }; }
  });
  return { ok: true, builtAt: new Date(now).toISOString(), futuresAsOf: futures?.asOf ?? null, banks, stepBp: STEP_BP,
    method: 'Per meeting: the implied rate after it, the bp priced against today\'s policy rate, and (implied rate after - rate before) / 25bp as the chance of a 25bp move, the rate before chaining from the previous meeting. The first step starts from the overnight rate the futures settle on (for the Fed the effective rate, not the range midpoint). Monthly futures are day-weighted around a mid-month meeting; quarterly futures are fitted as the smallest set of meeting moves. Priced, not forecast.' };
}

// ── words ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayMonth = (d, now = null) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? '')); if (!m) return ''; const y = now != null && +m[1] !== new Date(now).getUTCFullYear() ? ` ${m[1].slice(2)}` : ''; return `${+m[3]} ${MON[+m[2] - 1]}${y}`; };
/** One meeting's chance in words: "72% chance of a 25bp hike", "25bp hike fully priced, 30% chance of a second", "no move priced (4% of a cut)". */
export function probWords(prob) {
  if (!fin(prob)) return 'no reading';
  const a = Math.abs(prob), dir = prob > 0 ? 'hike' : 'cut', pc = Math.round(a * 100);
  if (pc < 10) return `no move priced${pc >= 1 ? ` (${pc}% of a 25bp ${dir})` : ''}`;
  if (a < 0.995) return `${pc}% chance of a 25bp ${dir}`;
  const full = Math.floor(a + 0.005), rest = Math.round((a - full) * 100);
  const lead = full === 1 ? `a 25bp ${dir} fully priced` : `${full * 25}bp of ${dir}s fully priced`;
  return rest >= 10 ? `${lead}, ${rest}% chance of ${full === 1 ? 'a second' : 'another'}` : lead;
}
/** Two sources for one meeting, ten points or more apart: { lo, hi } each { prob, label: 'the Bank\u2019s curve' | 'futures', asOf }, low first. null when there is one source or they agree. */
export const RANGE_MIN = 0.1;
export function nextRange(bank) {
  const m = bank?.meetings?.[0], a = bank?.alt; if (!m || !a?.next || a.next.date !== m.date || !fin(m.prob) || !fin(a.next.prob)) return null;
  const cap1 = v => Math.max(-1, Math.min(1, v)); if (Math.abs(cap1(m.prob) - cap1(a.next.prob)) < RANGE_MIN) return null;
  const one = (prob, s) => ({ prob, label: s?.laptop ? 'futures' : 'the Bank\u2019s own curve', asOf: String(s?.asOf ?? '').slice(0, 10) || null });
  return ((x, y) => (Math.abs(x.prob) <= Math.abs(y.prob) ? { lo: x, hi: y } : { lo: y, hi: x }))(one(m.prob, bank.source), one(a.next.prob, a));
}
const sideWords = x => { const a = Math.abs(x.prob); return `${a >= 0.995 ? 'fully priced' : `${Math.round(a * 100)}%`} ${x.label === 'futures' ? 'in futures' : `on ${x.label}`}${x.asOf ? ` of ${dayMon(x.asOf)}` : ''}`; };
/** "a 25bp hike: 54% on the Bank's own curve of 17 Dec, fully priced in futures of 31 Dec" */
export const rangeWords = r => (r ? `a 25bp ${r.hi.prob > 0 ? 'hike' : 'cut'}: ${sideWords(r.lo)}, ${sideWords(r.hi)}` : '');
/** The next meeting's chance in words: the range where two sources disagree, else the one figure. */
export const nextText = bank => rangeWords(nextRange(bank)) || sharedWords(bank) || probWords(bank?.meetings?.[0]?.prob);
/** "+17bp by 3 Mar over 2 meetings (one contract covers both)", when the split between them is only a reading and there is a move to split; '' otherwise. */
export const sharedWords = bank => { const s = bank?.nextShared; return s && fin(s.cumBp) && Math.abs(s.cumBp) >= 5 ? `${bpWhole(s.cumBp)} by ${dayMonth(s.by)} over ${s.n} meetings (one contract covers both)` : ''; };
/** The bank's one line (it also feeds the summary row): "next meeting 9 Dec: 72% chance of a 25bp hike". null when nothing is priced. */
export function headline(bank) {
  const m = bank?.meetings?.[0]; if (!m) return null;
  return `next meeting ${dayMonth(m.date)}: ${nextText(bank)}`;
}
// whole basis points in every column, by the site's one rule (js/terminal/bpRound.js); the tenth is in the cell's hover (site review 2026-12-29: "+22bp", "+9.1bp" and "+0.9bp" in one column)
const sgnBp = bpWhole;
const exactT = v => { const x = bpExact(v); return x ? ` title="${x}"` : ''; };
// a chance never prints past 100% (1 Jan 2027: "+106%"): past it the hover says how much of a second step is priced, and the basis points beside it are whole
const pct = p => { if (!fin(p)) return '–'; const n = Math.min(100, Math.round(Math.abs(p) * 100)); return `${n ? (p > 0 ? '+' : '−') : ''}${n}%`; };
const tone = v => (!fin(v) || Math.abs(v) < 0.5 ? '' : v > 0 ? 'up' : 'dn');
/** The age of the source, as a chip: "laptop feed · 40h old" (gold past LAPTOP_STALE_H, red past LAPTOP_OLD_H), "BoE curve · 3 days old". */
export function ageChip(src) {
  if (!src) return '';
  const h = num(src.ageH), age = !fin(h) ? 'age unknown' : h < 36 ? `${Math.max(0, Math.round(h))}h old` : `${Math.round(h / 24 * 10) / 10} days old`;
  // the day of the prices inside it, with the site's own count of finished trading days; the pull's clock is only in the hover
  if (src.laptop && isDay(src.asOf)) {
    const at = Date.parse(src.pulledAt), now = fin(at) && fin(h) ? at + h * 36e5 : Date.parse(src.asOf), a = curveAge(src.asOf, now), b = a.behind ?? 0;
    return `<span class="chip ${b >= 4 ? 'dn' : b >= 2 || src.carried ? 'gold' : ''}" title="${esc(`Futures closes of ${dayMon(src.asOf)}, pulled ${String(src.pulledAt ?? '').slice(0, 16).replace('T', ' ')} UTC by the laptop. ${carriedWhy(src)}`.trim())}">prices of ${esc(priceDayText(src))}${b >= 1 ? ` · ${esc(a.words)}` : ''}</span>`;
  }
  if (src.laptop) {
    const cls = !fin(h) || h > LAPTOP_OLD_H ? 'dn' : h > LAPTOP_STALE_H ? 'gold' : '';
    return `<span class="chip ${cls}" title="from the laptop's IBKR pull (scripts/rates_line/refresh_cb_expectations.py), as of ${esc(src.asOf ?? '?')}: it stops when the laptop is off">rate futures · ${esc(age)}</span>`;
  }
  // a dated curve: its age in trading days, the site's one unit, and the Bank's own pause when it has announced one (js/terminal/boeCurveNote.js)
  const at = Date.parse(src.asOf), now = Number.isFinite(at) && fin(h) ? at + h * 36e5 : null, a = now == null ? null : curveAge(src.asOf, now);
  return `<span class="chip${a?.old ? ' gold' : ''}" title="${esc(src.label)}, as of ${esc(src.asOf ?? '?')}${a?.pause ? `. ${esc(a.pause.note)}` : ''}">official · ${esc(a ? curveAgeText(src.asOf, now) : age)}</span>`;
}
/** The desk's currency bias beside the bank, for context only (callOfRecord.callOfCcy: { dir, bias }). */
export function deskChip(call) {
  if (!call || call.dir == null) return '<span class="chip" title="the morning book has no bias on this currency">desk: no call</span>';
  const b = num(call.bias), w = call.dir === 0 ? 'flat' : call.dir > 0 ? 'long' : 'short';
  return `<span class="chip ${call.dir > 0 ? 'up' : call.dir < 0 ? 'dn' : ''}" title="the desk's current currency bias (the morning book, -2 to +2): context beside the pricing, not a call made from it">desk: ${w}${fin(b) && b !== 0 ? ` ${b > 0 ? '+' : '−'}${Math.abs(b)}` : ''}</span>`;
}

const within = (b, days, now) => { const lim = iso(now + days * DAY), ms = (b.meetings ?? []).filter(m => fin(m.cumBp)); return ms.length ? ms.filter(m => m.date <= lim).at(-1)?.cumBp ?? 0 : null; };
/** The cross-bank strip: bp priced over about 12 months, all eight, with 3 and 6 months and the day of the prices under each (2027-01-02: the bars at three horizons said the same on a
 *  second board; the desk's long and short chips left it, since a long beside a description reads as advice: the bias has its own place on Currencies). */
export function stripHtml(p, { flag = {}, now = Date.parse(p?.builtAt ?? '') || 0 } = {}) {
  const B = p?.banks ?? []; if (!B.length) return '';
  const mx = Math.max(25, ...B.map(b => Math.abs(num(b.m12?.bp))).filter(fin));
  const cell = b => {
    const v = num(b.m12?.bp), w = fin(v) ? Math.round(Math.min(1, Math.abs(v) / mx) * 100) : 0;
    const bar = fin(v) ? `<div style="height:6px;background:var(--line,rgba(127,127,127,.25));border-radius:3px;position:relative;margin:4px 0"><div class="${tone(v)}" style="position:absolute;top:0;bottom:0;${v >= 0 ? 'left:50%' : 'right:50%'};width:${w / 2}%;background:currentColor;border-radius:3px"></div></div>` : '<div style="height:6px;margin:4px 0"></div>';
    return `<div class="cbp-cell" style="flex:1 1 92px;min-width:92px;padding:6px 8px;border:1px solid var(--line,rgba(127,127,127,.25));border-radius:6px" title="${esc(b.m12 ? `priced by the ${b.bank} meeting of ${b.m12.date}` : (b.notes?.[0] ?? 'no market pricing source'))}">
<div style="font-size:12px"><span aria-hidden="true">${flag[b.ccy] ?? ''}</span> <b>${esc(b.bank)}</b></div>
<div class="mono ${tone(v)}" style="font-size:16px">${fin(v) ? sgnBp(v) : '<span class="muted" style="font-size:12px">no pricing</span>'}</div>${bar}
${fin(v) ? `<div class="mono muted" style="font-size:11px">3m ${sgnBp(within(b, 92, now))} · 6m ${sgnBp(within(b, 183, now))}</div><div class="muted" style="font-size:11px">${esc(priceDayText(b.source))}</div>` : ''}</div>`;
  };
  return `<div class="cbp-strip" style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px">${B.map(cell).join('')}</div>`;
}

/** One bank's table (WIRP columns), folded under its one line. */
export function bankHtml(b, { flag = {}, now = null } = {}) {
  const head = b.headline ? esc(b.headline) : b.status === 'priced' ? 'no meeting priced' : 'no market pricing source';
  const m12 = b.m12 ? ` · ${sgnBp(b.m12.bp)} by ${esc(dayMonth(b.m12.date, now))}` : '';
  const sum = `<summary style="cursor:pointer;text-transform:none;letter-spacing:normal;display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span><span aria-hidden="true">${flag[b.ccy] ?? ''}</span> <b>${esc(b.bank)}</b></span><span class="mono muted">${fin(b.policy) ? `${b.policy.toFixed(3).replace(/0$/, '')}%` : '–'}</span><span>${head}</span><span class="muted">${m12}</span><span style="margin-left:auto;display:flex;gap:4px;flex-wrap:wrap">${ageChip(b.source)}</span></summary>`;
  let body;
  if (b.status === 'priced') {
    const hasW1 = b.meetings.some(m => m.w1Bp != null), hasS = b.meetings.some(m => m.sinceBp != null);
    // the last meeting rests on the furthest contract the pull holds, which trades least: a cut at the end of a hiking path is as likely to be its price as a view
    const last = b.meetings.at(-1), far = b.source?.laptop && b.meetings.length > 3 ? ' <span class="muted" style="font-size:10px" title="this row rests on the furthest contracts in the pull, which trade least: read it lightly">far end</span>' : '';
    const rows = b.meetings.map(m => `<tr><td class="mono" style="white-space:nowrap">${esc(dayMonth(m.date, now))}${m === last ? far : ''}</td><td class="n mono muted">${m.daysAway}d</td><td class="n mono">${fin(m.rate) ? m.rate.toFixed(3) : '–'}</td><td class="n mono ${tone(m.cumBp)}"${exactT(m.cumBp)}>${sgnBp(m.cumBp)}</td><td class="n mono ${tone(fin(m.prob) ? m.prob * 100 : null)}" title="${esc(probWords(m.prob))}">${pct(m.prob)}</td><td class="n mono ${tone(m.stepBp)}"${exactT(m.stepBp)}>${sgnBp(m.stepBp)}</td><td class="n mono ${tone(m.w1Bp)}"${exactT(m.w1Bp)}>${hasW1 ? sgnBp(m.w1Bp) : ''}</td><td class="n mono ${tone(m.sinceBp)}"${exactT(m.sinceBp)}>${hasS ? sgnBp(m.sinceBp) : ''}</td></tr>`).join('');
    const srcAt = Date.parse(b.source?.asOf), srcAge = !b.source?.laptop && Number.isFinite(srcAt) && fin(b.source?.ageH) ? curveAge(b.source.asOf, srcAt + b.source.ageH * 36e5) : null, oldTo = srcAge?.old ? dayMon(b.source.asOf) : '';
    const lastTxt = b.lastMeeting ? `since the ${esc(dayMonth(b.lastMeeting, now))} meeting` : 'since the last meeting';
    body = `<div class="scroll"><table><thead><tr><th>Meeting</th><th class="n">In</th><th class="n" title="the policy rate the market implies after the meeting">Implied rate</th><th class="n" title="cumulative bp priced against today's policy rate">Priced vs now</th><th class="n" title="(implied rate after - rate before) / 25bp: + a 25bp hike, − a 25bp cut">25bp move</th><th class="n" title="the move priced at this meeting alone">This meeting</th><th class="n" title="change in the implied rate after this meeting over a week${oldTo ? `, the week to ${esc(oldTo)}: this curve has not been published since` : ''}">1w chg${oldTo ? ` to ${esc(oldTo)}` : ''}</th><th class="n" title="change in the implied rate after this meeting since the day before the last meeting">${hasS ? 'Since last mtg' : ''}</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="muted" style="font-size:12px;margin:6px 0 0">${esc(b.source?.label ?? '')}${b.source?.asOf ? `, prices of ${esc(priceDayText(b.source) || String(b.source.asOf).slice(0, 16).replace('T', ' '))}` : ''}${b.source?.laptop ? ' (laptop feed: it goes stale when the laptop is off)' : ''}.${b.alt ? ` The other source held, ${esc(b.alt.label)} of ${esc(dayMon(b.alt.asOf))}, gives ${esc(probWords(b.alt.next.prob))} on ${esc(dayMonth(b.alt.next.date, now))}.` : ''} ${baseText(b) ? `${esc(baseText(b))} ` : ''}${hasW1 ? '' : 'No week-old copy held. '}${hasS ? '' : `Change ${lastTxt}: no copy of the pricing that old is held. `}${b.notes?.length ? esc(b.notes.join('; ').replace(/^./, c => c.toUpperCase())) + '.' : ''}</p>`;
  } else {
    const cal = (b.calendar ?? []).map(m => `<span class="chip mono">${esc(dayMonth(m.date, now))}</span>`).join(' ');
    body = `<p style="margin:6px 0"><b>No market pricing source.</b> ${esc((b.notes ?? []).join('; ').replace(/^no market pricing source:\s*/, '').replace(/^./, c => c.toUpperCase()))}.</p><p class="muted" style="font-size:12px;margin:0">Meetings: ${cal || 'none on the calendar'}</p>`;
  }
  return `<details class="cbp-bank" data-ccy="${esc(b.ccy)}" style="border-top:1px solid var(--line,rgba(127,127,127,.25));padding:6px 0">${sum}<div style="padding:6px 0 2px">${body}</div></details>`;
}

/** The whole panel. flag = ccy -> emoji. '' when there is no payload. */
export function panelHtml(p, { flag = {}, now = null } = {}) {
  if (!p?.ok || !p.banks?.length) return p && p.ok === false ? `<div class="card muted">Meeting-by-meeting pricing is not available: ${esc(p.error ?? 'no data')}.</div>` : '';
  return `<div class="card cbp-card"><div class="ch"><span class="lbl">Meeting-by-meeting pricing · all eight banks</span><span class="r muted">implied rate, bp priced and the chance of a 25bp move at each meeting · futures and OIS, not a forecast</span></div>
<div class="lbl" style="font-size:11px;margin-top:4px">Priced over 12 months, then 3 and 6, with the day of the prices</div>${stripHtml(p, { flag, ...(now ? { now } : {}) })}
<div class="cbp-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,600px),1fr));gap:0 22px;align-items:start">${p.banks.map(b => bankHtml(b, { flag, now })).join('')}</div>
<p class="muted" style="font-size:12px;margin:8px 0 0">${esc(p.method)}</p></div>`;
}

/** ccy -> the bank's one line, for the summary row (js/terminal/cbSummaryCore.js). */
export const headlines = p => Object.fromEntries((p?.banks ?? []).filter(b => b.headline).map(b => [b.ccy, b.headline]));
/** ccy -> { bp, date, source } priced by about 12 months: the one 12-month figure the summary row shows too (single voice, 2026-11-29). */
export const m12Priced = p => Object.fromEntries((p?.banks ?? []).filter(b => b.m12 && fin(b.m12.bp)).map(b => [b.ccy, { bp: b.m12.bp, date: b.m12.date, source: b.source?.label ?? null, laptop: !!b.source?.laptop }]));
/** ccy -> { date, text } for the next meeting ("72% chance of a 25bp hike"), for the summary row's next-meeting cell. */
export const nextPriced = p => Object.fromEntries((p?.banks ?? []).filter(b => b.meetings?.[0]).map(b => [b.ccy, { date: b.meetings[0].date, prob: b.meetings[0].prob ?? null, text: nextText(b), laptop: !!b.source?.laptop, ...(r => (r ? { range: r } : {}))(nextRange(b)), ...(sharedWords(b) ? { shared: b.nextShared } : {}) }]));
