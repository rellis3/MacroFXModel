// js/core/cbPricing.js: CORE BRAIN, layer 1 (one store per dataset). Dataset: CENTRAL-BANK PRICING.
//
// WHY THIS FILE EXISTS (owner, 2026-12-02: "one central brain", built alongside, compared, then switched, then the old ways deleted).
// The terminal computes what the market prices for each central bank in five or six different ways, and different products read different ones:
//   A  /api/cb-pricing        meeting by meeting, all eight banks, BoE from its own OIS curve (js/terminal/cbPricingCore.js)   -> THE CORE (this file wraps it)
//   B  /api/cb-expectations   the futures rung nearest 3, 6 and 12 months against the policy rate (js/cbExpectations.js)
//   C  /api/cb-expectations   path: the ECB / BoE / BoJ meeting solve (js/cbMeetingPath.js)
//   D  /api/fed-path  zq      the Fed per FOMC meeting from a SECOND fed funds futures pull (KV zq_path_v1, js/fedPathZq.js)
//   E  /api/cb-path/boe       the Bank of England OIS path (js/boePath.js; A already uses it for the BoE)
//   F  Jarvis rate paths      js/terminal/ratePathsCore.js buildLanes: picks D for the Fed, E for the BoE, B's strips for the rest
// SHADOW ONLY. Nothing reads this file's output to make a call yet: products switch to it one at a time once the comparison (compare()) says it agrees or
// explains why it does not. The maths of A is not changed here; this file only gives it one fixed shape and adds the horizon reads every product asks for.
// (2027-01-02: an end-of-month rule changed in A, see its header; source.asOf became the day of the prices. The scored records read m12.scoredBp / scoredW1Bp, which did not move.)
//
// THE ONE SHAPE, per bank: policy rate; source (label, as-of, age, laptop or not); next meeting (step, chance of 25bp, cumulative); priced by about 3, 6 and
// 12 months (the cumulative bp at the last meeting inside the horizon: the rate cannot move without a meeting, so a horizon with no meeting in it is 0bp);
// the week's change at each horizon; and the meeting rows themselves. PRICED, NOT FORECAST.
//
// The answer is the standard core envelope (js/core/registry.js ENVELOPE); the banks sit in data.banks.
// Pure: no fetch, no clock (now is passed in). Tested in js/core/cbPricing.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';
import { curveAge } from '../terminal/boeCurveNote.js';

/** The quant check on every bank's priced path (js/core/quality.js). fail = withheld (status 'withheld', next / m3 / m6 / m12 null, meetings []). */
export const QUALITY = [
  { id: 'schedule', what: 'the pricing source updated as often as it should (the futures pull and the BoE curve: daily, business days)', warn: '2-30 cadences behind', fail: 'over 30 (discontinued)' },
  { id: 'future', what: 'the source time is not after now', fail: 'dated in the future' },
  { id: 'order', what: 'meetings run strictly forward and none has already happened', fail: 'out of order, repeated, or a past meeting still priced' },
  { id: 'path', what: 'the cumulative path adds up: each meeting\'s cumulative bp = the previous one + its step (0.5bp rounding)', fail: 'it does not add up' },
  { id: 'step', what: 'each meeting step is a size a central bank moves by', warn: 'over 75bp', fail: 'over 500bp (units fault)' },
  { id: 'cum', what: 'the cumulative path stays inside what is priced in practice', warn: 'over 300bp', fail: 'over 1000bp (units fault)' },
  { id: 'week', what: 'the 12-month week change', warn: 'over 75bp in a week (possible in a shock: check)' },
  { id: 'policy-base', what: 'the policy rate the path is measured against is at least as new as the bank\'s latest decision date (checked when the first meeting\'s step is over 35bp)',
    fail: 'a first-meeting step over 35bp against a policy rate dated before the latest decision (or one a decision print disagrees with): the "priced" figure includes a move already made, or one being decided today' },
];
export const STALE_BASE_STEP_BP = 35;   // 2026-12-22: the ECB read +58.9bp "priced for the next meeting" five days after it moved 25bp, against a 2.50 the publisher had not changed; the 75bp step warn let it pass

export const DATASET = 'cb-pricing', VERSION = 'core-cbp-2';   // 2 (2027-01-02): source.asOf is the day of the prices, and a late-month meeting is read from the clean contract after it
/** source.asOf of a bank is the day of the PRICES (YYYY-MM-DD); source.pulledAt is when the laptop pulled them; source.ageH is hours since the pull (for the Bank of England's curve, since
 *  its date); source.behind is finished trading days since the prices; source.carried = the last pull got nothing for this bank. */
export const FUTURES_KV = 'cb_rate_futures_v1';
/** Layer 0 -> core: the one read of the laptop's short-rate futures pull (KV cb_rate_futures_v1), parsed and unwrapped exactly as every
 *  reader did it before (2026-12-04, plans/archive/core_duplicate_reads.md family 1). A failed read is null, as before. */
export async function readFutures(kv) {
  const raw = await kv.get(FUTURES_KV).catch(() => null), p = raw ? JSON.parse(raw) : null;
  return p?.data ?? p;
}
/** Layer 0 -> core: the Atlanta Fed market probability tracker capture (KV mpt_store_v1, fedwatch/run_daily.bat each business day: { key, data,
 *  timestamp }), unwrapped exactly as its three readers did (data, else a flat blob). null when absent; a KV error throws unless kvSafe; bad JSON throws. */
/** Layer 0 -> core: the second fed funds futures pull (KV zq_path_v1, js/fedPathZq.js), parsed and unwrapped exactly as /api/fed-path did
 *  (JSON, then .data when wrapped). null when absent; a KV or JSON error throws (the route's own try decides). */
export const ZQ_KV = 'zq_path_v1';
export async function readZq(kv) { const raw = await kv.get(ZQ_KV), p = raw ? JSON.parse(raw) : null; return p?.data ?? p; }
export const MPT_KV = 'mpt_store_v1';
export async function readMpt(kv, { kvSafe = false } = {}) {
  const raw = await (kvSafe ? kv.get(MPT_KV).catch(() => null) : kv.get(MPT_KV)), p = raw ? JSON.parse(raw) : null;
  return p?.data ?? p;
}
export const STALE_BEHIND = 3;   // finished trading days behind: prices this old are stale however recent the pull that carried them
export const STALE_H = 50;   // the laptop futures pull runs once a day: older than this it has missed one (weekends excepted; the age is always shown)
export const HORIZONS = { m3: 92, m6: 183, m12: 366 };   // days

const DAY = 86400000, fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const iso = t => new Date(t).toISOString().slice(0, 10);
const r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null);

/** The cumulative bp priced by `days` from now: the last meeting on or before the horizon. No meeting inside it: 0 (with the horizon's end date). */
export function priceBy(meetings, days, now) {
  const lim = iso(now + days * DAY), rows = (meetings ?? []).filter(m => fin(num(m?.cumBp)));
  if (!rows.length) return null;
  const r = rows.filter(m => String(m.date) <= lim).at(-1);
  return r ? { bp: r1(num(r.cumBp)), date: r.date, w1Bp: r1(num(r.w1Bp)) } : { bp: 0, date: null, w1Bp: 0, noMeeting: true };
}
const bpBy = (rows, h, now) => priceBy(rows, HORIZONS[h], now)?.bp ?? null;
/**
 * TWO BANKS ON ONE DAY. Each bank's { m3, m6, m12 } on the newest day BOTH hold a price for: the newest prices when they are from the same day, else the later bank steps back to its
 * close before. { on, a, b } or null when no common day is held. 1 Jan 2027: the Fed's 31 Dec prices were set against the ECB's 30 Dec ones, across a day when US yields rose 0.15.
 */
export function onSameDay(a, b) {
  const reads = x => [x?.source?.asOf && x.m3 ? { on: String(x.source.asOf).slice(0, 10), m3: x.m3?.bp ?? null, m6: x.m6?.bp ?? null, m12: x.m12?.bp ?? null } : null, x?.dayAgo ? { on: x.dayAgo.asOf, m3: x.dayAgo.m3, m6: x.dayAgo.m6, m12: x.dayAgo.m12 } : null].filter(Boolean);
  for (const p of reads(a)) for (const q of reads(b)) if (p.on === q.on) return { on: p.on, a: p, b: q };
  return null;
}
/**
 * HOW MUCH MORE OR LESS each bank is priced to move over about a year than the Fed, both on one day: { CCY: { bp, on } }. The dollar's own row is the average of the others turned round
 * ({ bp, n }). A subtraction of two stored figures; a pair with no common day is left out.
 */
export function yearAgainstUs(banks) {
  const us = banks?.USD, out = {}; if (us?.status !== 'priced') return out;
  for (const [c, b] of Object.entries(banks)) { if (c === 'USD' || b?.status !== 'priced') continue; const s = onSameDay(b, us); if (s && fin(s.a.m12) && fin(s.b.m12)) out[c] = { bp: r1(s.a.m12 - s.b.m12), on: s.on }; }
  const v = Object.values(out).map(x => x.bp); if (v.length) out.USD = { bp: r1(-v.reduce((t, x) => t + x, 0) / v.length), n: v.length };
  return out;
}

/** /api/cb-pricing body -> the core store. */
export function coreStore(pricing, now = Date.now()) {
  const banks = {}, qItems = {};
  for (const b of pricing?.banks ?? []) {
    const meetings = (b.meetings ?? []).map(m => ({ date: m.date, rate: m.rate ?? null, stepBp: r1(num(m.stepBp)), cumBp: r1(num(m.cumBp)), prob: fin(num(m.prob)) ? num(m.prob) : null, w1Bp: r1(num(m.w1Bp)), sinceBp: r1(num(m.sinceBp)) }));
    const priced = b.status === 'priced' && meetings.length > 0, n0 = meetings[0];
    const bank = {
      ccy: b.ccy, bank: b.bank, policy: b.policy ?? null, policyAsOf: b.policyAsOf ?? null, lastDecision: b.lastMeeting ?? null,
      ...(pricing?.policyWarnings?.[b.ccy] ? { policyWarning: pricing.policyWarnings[b.ccy] } : {}), status: priced ? 'priced' : 'calendar-only',
      source: b.source ? { label: b.source.label ?? null, asOf: b.source.asOf ?? null, ageH: fin(num(b.source.ageH)) ? num(b.source.ageH) : null, laptop: !!b.source.laptop,
        pulledAt: b.source.pulledAt ?? null, carried: !!b.source.carried, ...(b.source.oldest ? { oldest: b.source.oldest } : {}), behind: curveAge(String(b.source.asOf ?? '').slice(0, 10), now).behind ?? null } : null,
      next: priced ? { date: n0.date, stepBp: n0.stepBp, prob: n0.prob, cumBp: n0.cumBp } : (b.calendar?.[0] ? { date: b.calendar[0].date, stepBp: null, prob: null, cumBp: null } : null),
      m3: priced ? priceBy(meetings, HORIZONS.m3, now) : null,
      m6: priced ? priceBy(meetings, HORIZONS.m6, now) : null,
      // scoredBp: the figure on the assumed overnight spread of before 2026-12-30, read ONLY by the scored records (js/core/swingBias.js, js/core/macroRegime.js score); never printed
      m12: priced ? (x => (x && fin(num(b.m12ScoredBp)) ? { ...x, scoredBp: r1(num(b.m12ScoredBp)), ...(fin(num(b.m12ScoredW1Bp)) ? { scoredW1Bp: r1(num(b.m12ScoredW1Bp)) } : {}) } : x))(priceBy(meetings, HORIZONS.m12, now)) : null,
      // the same path on the close before these prices: what onSameDay() sets a later bank back to
      ...(priced && b.dayAgo?.rows?.length ? { dayAgo: { asOf: b.dayAgo.asOf, m3: bpBy(b.dayAgo.rows, 'm3', now), m6: bpBy(b.dayAgo.rows, 'm6', now), m12: bpBy(b.dayAgo.rows, 'm12', now) } } : {}),
      // the UK's other source (the Bank's own curve beside the futures, or the other way round): pages print the range
      ...(priced && b.alt ? { alt: b.alt } : {}),
      meetings, ...(b.base ? { base: b.base } : {}), ...(b.history?.w1?.asOf ? { w1AsOf: b.history.w1.asOf } : {}), notes: b.notes ?? [],
    };
    const qi = priced ? qualityOf(bank, now) : null;
    if (qi) qItems[b.ccy] = qi;
    banks[b.ccy] = qi?.status === 'fail'
      ? { ...bank, status: 'withheld', next: null, m3: null, m6: null, m12: null, dayAgo: null, meetings: [], withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') }
      : bank;
  }
  // sources: one per distinct feed behind the banks; asOf: the newest of them; stale: any priced bank's source past STALE_H
  const srcMap = new Map();
  for (const b of Object.values(banks)) if (b.source?.label) srcMap.set(b.source.label, { id: b.source.laptop ? 'cb_rate_futures_v1' : 'boe_ois_path_v1', label: b.source.label, asOf: b.source.asOf ?? null, ageH: b.source.ageH, pulledAt: b.source.pulledAt ?? null, carried: !!b.source.carried });
  const sources = [...srcMap.values()], times = sources.map(x => Date.parse(String(x.asOf ?? ''))).filter(fin);
  const old = Object.values(banks).filter(b => b.status === 'priced' && ((fin(b.source?.ageH) && b.source.ageH > STALE_H) || b.source?.behind >= STALE_BEHIND)).map(b => (b.source.ageH > STALE_H ? `${b.bank} ${Math.round(b.source.ageH)}h` : `${b.bank} prices of ${b.source.asOf}`));
  const asOfIso = times.length ? new Date(Math.max(...times)).toISOString() : null;
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: !!pricing?.ok, version: VERSION, builtAt: new Date(now).toISOString(), asOf: asOfIso, stale: old.length > 0,
    staleWhy: old.length ? `pricing older than ${STALE_H}h or ${STALE_BEHIND} trading days: ${old.join(', ')}` : null, sources, data: { banks },
    notes: ['Built on /api/cb-pricing (js/terminal/cbPricingCore.js). PRICED, NOT FORECAST.', ...(banks.NZD?.status !== 'priced' ? ['RBNZ: no market pricing source held.'] : [])] });
}

/** One priced bank's checks (rules: QUALITY). */
export function qualityOf(bank, now) {
  const ms = bank.meetings ?? [], today = iso(now);
  let pathBad = null;
  for (let i = 1; i < ms.length; i++) {
    const a = ms[i - 1], b = ms[i];
    if (fin(a.cumBp) && fin(b.cumBp) && fin(b.stepBp) && Math.abs(b.cumBp - a.cumBp - b.stepBp) > 0.5) { pathBad = `${b.date}: ${a.cumBp} + ${b.stepBp} != ${b.cumBp}`; break; }
  }
  const steps = ms.map(m => Math.abs(m.stepBp)).filter(fin), cums = ms.map(m => Math.abs(m.cumBp)).filter(fin);
  return Q.item([
    Q.onSchedule('schedule', { last: bank.source?.asOf ?? null, cadenceDays: 1, market: true, label: `${bank.bank} pricing` }, now),
    Q.notFuture('future', bank.source?.asOf, now),
    Q.ascending('order', ms.map(m => m.date)),
    ms[0]?.date && ms[0].date < today ? Q.res('order', 'fail', `the first priced meeting ${ms[0].date} has already happened`) : null,
    pathBad ? Q.res('path', 'fail', `the cumulative path does not add up (${pathBad})`) : Q.res('path', 'pass'),
    steps.length ? Q.inRange('step', Math.max(...steps), { soft: [0, 75], hard: [0, 500], unit: 'bp' }) : null,
    cums.length ? Q.inRange('cum', Math.max(...cums), { soft: [0, 300], hard: [0, 1000], unit: 'bp' }) : null,
    fin(bank.m12?.w1Bp) ? Q.inRange('week', Math.abs(bank.m12.w1Bp), { soft: [0, 75], unit: 'bp' }) : null,
    policyBase(bank),
  ]);
}

/**
 * `policy-base`: the fault of 2026-12-22. The path is "bp against today's policy rate", so a policy rate from before the bank's latest decision turns
 * a move already made into a move "priced for the next meeting". Judged only when the first meeting's step is over STALE_BASE_STEP_BP (a hold decision
 * leaves an old date harmless). Fails when the policy rate's date is before the latest decision date (js/terminal/cbPricingCore.js lastMeeting: the
 * calendar's last decision day up to today, so on a decision day before the announcement it fails too: the first step then holds today's decision),
 * or when a decision print disagrees with the publisher rate the path was measured against (js/policyRates.js overlayDecisions warnings).
 */
export function policyBase(bank) {
  const step = Math.abs(num(bank?.meetings?.[0]?.stepBp));
  if (!fin(step) || step <= STALE_BASE_STEP_BP) return Q.res('policy-base', 'pass');
  const a = bank.policyAsOf ? String(bank.policyAsOf).slice(0, 10) : null, d = bank.lastDecision ? String(bank.lastDecision).slice(0, 10) : null;
  if (bank.policyWarning) return Q.res('policy-base', 'fail', `${r1(num(bank.meetings[0].stepBp))}bp priced for ${bank.meetings[0].date} against a policy rate of ${bank.policy}% that a decision print disagrees with (${bank.policyWarning})`);
  if (a && d && a < d) return Q.res('policy-base', 'fail', `${r1(num(bank.meetings[0].stepBp))}bp priced for ${bank.meetings[0].date} against a policy rate of ${bank.policy}% dated ${a}, before the ${bank.bank} decision of ${d}: the figure includes that decision's move, not only what is priced for the next meeting`);
  return Q.res('policy-base', 'pass');
}
