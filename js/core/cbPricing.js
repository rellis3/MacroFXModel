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
//
// THE ONE SHAPE, per bank: policy rate; source (label, as-of, age, laptop or not); next meeting (step, chance of 25bp, cumulative); priced by about 3, 6 and
// 12 months (the cumulative bp at the last meeting inside the horizon: the rate cannot move without a meeting, so a horizon with no meeting in it is 0bp);
// the week's change at each horizon; and the meeting rows themselves. PRICED, NOT FORECAST.
//
// The answer is the standard core envelope (js/core/registry.js ENVELOPE); the banks sit in data.banks.
// Pure: no fetch, no clock (now is passed in). Tested in js/core/cbPricing.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

/** The quant check on every bank's priced path (js/core/quality.js). fail = withheld (status 'withheld', next / m3 / m6 / m12 null, meetings []). */
export const QUALITY = [
  { id: 'schedule', what: 'the pricing source updated as often as it should (the futures pull and the BoE curve: daily, business days)', warn: '2-30 cadences behind', fail: 'over 30 (discontinued)' },
  { id: 'future', what: 'the source time is not after now', fail: 'dated in the future' },
  { id: 'order', what: 'meetings run strictly forward and none has already happened', fail: 'out of order, repeated, or a past meeting still priced' },
  { id: 'path', what: 'the cumulative path adds up: each meeting\'s cumulative bp = the previous one + its step (0.5bp rounding)', fail: 'it does not add up' },
  { id: 'step', what: 'each meeting step is a size a central bank moves by', warn: 'over 75bp', fail: 'over 500bp (units fault)' },
  { id: 'cum', what: 'the cumulative path stays inside what is priced in practice', warn: 'over 300bp', fail: 'over 1000bp (units fault)' },
  { id: 'week', what: 'the 12-month week change', warn: 'over 75bp in a week (possible in a shock: check)' },
];

export const DATASET = 'cb-pricing', VERSION = 'core-cbp-1';
export const FUTURES_KV = 'cb_rate_futures_v1';
/** Layer 0 -> core: the one read of the laptop's short-rate futures pull (KV cb_rate_futures_v1), parsed and unwrapped exactly as every
 *  reader did it before (2026-12-04, plans/core_duplicate_reads.md family 1). A failed read is null, as before. */
export async function readFutures(kv) {
  const raw = await kv.get(FUTURES_KV).catch(() => null), p = raw ? JSON.parse(raw) : null;
  return p?.data ?? p;
}
/** Layer 0 -> core: the Atlanta Fed market probability tracker capture (KV mpt_store_v1, fedwatch/run_daily.bat each business day: { key, data,
 *  timestamp }), unwrapped exactly as its three readers did (data, else a flat blob). null when absent; a KV error throws unless kvSafe; bad JSON throws. */
export const MPT_KV = 'mpt_store_v1';
export async function readMpt(kv, { kvSafe = false } = {}) {
  const raw = await (kvSafe ? kv.get(MPT_KV).catch(() => null) : kv.get(MPT_KV)), p = raw ? JSON.parse(raw) : null;
  return p?.data ?? p;
}
export const STALE_H = 50;   // the laptop futures pull runs once a day: older than this it has missed one (weekends excepted; the age is always shown)
export const HORIZONS = { m3: 92, m6: 183, m12: 366 };   // days
export const TOL_BP = 5, TOL_STEP_BP = 5;                 // agreement bands for the comparison (a 25bp step is the unit, so 5bp = a 20% chance)
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
export const LANE_CAL = { USD: 'fomc', EUR: 'ecb', GBP: 'boe', JPY: 'boj', CHF: 'snb', CAD: 'boc', AUD: 'rba', NZD: 'rbnz' };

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

/** /api/cb-pricing body -> the core store. */
export function coreStore(pricing, now = Date.now()) {
  const banks = {}, qItems = {};
  for (const b of pricing?.banks ?? []) {
    const meetings = (b.meetings ?? []).map(m => ({ date: m.date, rate: m.rate ?? null, stepBp: r1(num(m.stepBp)), cumBp: r1(num(m.cumBp)), prob: fin(num(m.prob)) ? num(m.prob) : null, w1Bp: r1(num(m.w1Bp)), sinceBp: r1(num(m.sinceBp)) }));
    const priced = b.status === 'priced' && meetings.length > 0, n0 = meetings[0];
    const bank = {
      ccy: b.ccy, bank: b.bank, policy: b.policy ?? null, status: priced ? 'priced' : 'calendar-only',
      source: b.source ? { label: b.source.label ?? null, asOf: b.source.asOf ?? null, ageH: fin(num(b.source.ageH)) ? num(b.source.ageH) : null, laptop: !!b.source.laptop } : null,
      next: priced ? { date: n0.date, stepBp: n0.stepBp, prob: n0.prob, cumBp: n0.cumBp } : (b.calendar?.[0] ? { date: b.calendar[0].date, stepBp: null, prob: null, cumBp: null } : null),
      m3: priced ? priceBy(meetings, HORIZONS.m3, now) : null,
      m6: priced ? priceBy(meetings, HORIZONS.m6, now) : null,
      m12: priced ? priceBy(meetings, HORIZONS.m12, now) : null,
      meetings, notes: b.notes ?? [],
    };
    const qi = priced ? qualityOf(bank, now) : null;
    if (qi) qItems[b.ccy] = qi;
    banks[b.ccy] = qi?.status === 'fail'
      ? { ...bank, status: 'withheld', next: null, m3: null, m6: null, m12: null, meetings: [], withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') }
      : bank;
  }
  // sources: one per distinct feed behind the banks; asOf: the newest of them; stale: any priced bank's source past STALE_H
  const srcMap = new Map();
  for (const b of Object.values(banks)) if (b.source?.label) srcMap.set(b.source.label, { id: b.source.laptop ? 'cb_rate_futures_v1' : 'boe_ois_path_v1', label: b.source.label, asOf: b.source.asOf ?? null, ageH: b.source.ageH });
  const sources = [...srcMap.values()], times = sources.map(x => Date.parse(String(x.asOf ?? ''))).filter(fin);
  const old = Object.values(banks).filter(b => b.status === 'priced' && fin(b.source?.ageH) && b.source.ageH > STALE_H).map(b => `${b.bank} ${Math.round(b.source.ageH)}h`);
  const asOfIso = times.length ? new Date(Math.max(...times)).toISOString() : null;
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: !!pricing?.ok, version: VERSION, builtAt: new Date(now).toISOString(), asOf: asOfIso, stale: old.length > 0,
    staleWhy: old.length ? `pricing older than ${STALE_H}h: ${old.join(', ')}` : null, sources, data: { banks },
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
  ]);
}

// ── the comparison: every other way the terminal computes the same numbers, against the core ──────────────────────────────────────────────────────────
/** Who reads each old way today: the products that switch when the core is adopted. Kept by hand; checked against the code on 2026-12-02.
 *  2026-12-03: the switched readers moved out (they read the core now); what is left still reads the old way. */
export const WAYS = {
  'cbx-rung': { label: 'Futures rung nearest the horizon (/api/cb-expectations m3 / m12)', file: 'js/cbExpectations.js',
    readers: [] },   // switched 2026-12-03: Taylor board market column, Desk Pack cb-expectations, Helix podcast path/m12 facts + weekly look-back, statements board ~6m column, futures card, Overview map priced layer (m3 / m6 / m12, mapCbx)
  'cbx-week6': { label: 'Week change of the 6-month rung (/api/cb-expectations m6.weekBp)', file: 'js/cbExpectations.js',
    readers: ['Bias engine V1 and V2 policy driver (server.js inputs.policy): FROZEN, a forward-scored record, not switched'] },
  'cbx-path': { label: 'ECB / BoE / BoJ meeting solve (/api/cb-expectations path)', file: 'js/cbMeetingPath.js',
    readers: [] },   // switched 2026-12-03: Jarvis lanes (lanesFromCore), futures card meeting rows (cbPathHtml), Helix podcast path facts
  'fed-zq': { label: 'Fed per FOMC meeting, second fed funds pull (/api/fed-path zq, KV zq_path_v1)', file: 'js/fedPathZq.js',
    readers: ['Fed path to yields join: the 1D and 20D windows only (the core keeps a week change, no 1- or 28-day strip)'] },   // switched 2026-12-03: Rates and policy board Fed rows (ratesBoardHtml via fpWithCore), Jarvis USD lane, fed-path.html per-meeting panel + week curve, Desk Pack fed-path zq, the join's path / 5D / horizons / proxy
  'boe-ois': { label: 'Bank of England OIS path (/api/cb-path/boe)', file: 'js/boePath.js',
    readers: [] },   // not a duplicate: /api/cb-path/boe is the Bank's own OIS curve, the core's BoE source; its page is that source's view (2026-12-03)   // switched 2026-12-03: Jarvis GBP lane
  'jarvis-lanes': { label: 'Jarvis rate paths lanes (ratePathsCore buildLanes)', file: 'js/terminal/ratePathsCore.js',
    readers: [] },   // switched 2026-12-03: the RATE PATHS hologram, script and Helix cue draw ratePathsCore.lanesFromCore
};

/** One check: the core's number against another way's. */
export function check(ccy, measure, way, core, other, { tol = TOL_BP, note = null } = {}) {
  const c = num(core), o = num(other);
  if (!fin(c) && !fin(o)) return null;
  const diff = fin(c) && fin(o) ? r1(o - c) : null;
  const verdict = diff == null ? (fin(c) ? 'old-missing' : 'core-missing') : Math.abs(diff) <= tol ? 'agree' : 'differ';
  return { ccy, measure, way, core: r1(c), other: r1(o), diff, verdict, note };
}

/** The meeting nearest to (and not before) the core's next meeting in a list of {date, stepBp}. */
const sameMeeting = (rows, date) => (rows ?? []).find(r => String(r.date).slice(0, 10) === String(date).slice(0, 10)) ?? null;

/**
 * Every check for every bank.
 *   core   coreStore(...)        cbx  /api/cb-expectations body      fed  /api/fed-path body      boe  /api/cb-path/boe body
 *   lanes  ratePathsCore.buildLanes(...) output
 * -> { rows: [check], byWay: { way: { agree, differ, missing } }, summary }
 */
export function compare({ core, cbx = null, fed = null, boe = null, lanes = null, now = Date.now() } = {}) {
  const rows = [], push = r => { if (r) rows.push(r); };
  const asOfNote = (a, b) => (a && b && String(a).slice(0, 10) !== String(b).slice(0, 10) ? `different as-of: core ${String(a).slice(0, 10)}, old ${String(b).slice(0, 10)}` : null);
  for (const ccy of CCYS) {
    const k = core?.data?.banks?.[ccy]; if (!k) continue;
    const cAsOf = k.source?.asOf ?? null;
    // B: the rung nearest 3 and 12 months (cbExpectations.at: nearest contract month, within two months)
    const xb = cbx?.banks?.[ccy];
    if (xb) {
      const n = xb.kind === 'bill' ? 'bill strip: read against the front contract, not the policy rate' : 'one contract month, not the meetings inside the horizon';
      push(check(ccy, 'priced by ~3 months', 'cbx-rung', k.m3?.bp, xb.m3?.bp, { note: n }));
      push(check(ccy, 'priced by ~12 months', 'cbx-rung', k.m12?.bp, xb.m12?.bp, { note: n }));
      push(check(ccy, 'week change, ~6 months', 'cbx-week6', k.m6?.w1Bp, xb.m6?.weekBp, { note: 'the bias engine reads this one' }));
      // C: the meeting solve, next meeting step
      const pm = sameMeeting((xb.path?.meetings ?? []).map(m => ({ date: m.date, stepBp: m.stepBp })), k.next?.date);
      if (xb.path) push(check(ccy, 'next meeting step', 'cbx-path', k.next?.stepBp, pm?.stepBp, { tol: TOL_STEP_BP, note: pm ? null : 'the solve has no row for the core\'s next meeting' }));
    }
    // D: the Fed from the second fed funds pull
    if (ccy === 'USD' && Array.isArray(fed?.zq?.meetings)) {
      const zr = fed.zq.meetings.map(r => ({ date: r.meeting, stepBp: num(r.moveBp), cumBp: fin(num(r.rAfter)) && fin(num(fed.zq.meetings[0]?.rBefore)) ? (num(r.rAfter) - num(fed.zq.meetings[0].rBefore)) * 100 : NaN }));
      const nx = sameMeeting(zr, k.next?.date), m12d = k.m12?.date ? sameMeeting(zr, k.m12.date) : null, note = asOfNote(cAsOf, fed.zq.asOf) ?? 'a second fed funds futures pull (zq_path_v1), not the IBKR strip the core reads';
      push(check(ccy, 'next meeting step', 'fed-zq', k.next?.stepBp, nx?.stepBp, { tol: TOL_STEP_BP, note }));
      push(check(ccy, 'priced by ~12 months', 'fed-zq', k.m12?.bp, m12d?.cumBp, { note }));
    }
    // E: the BoE path (the core uses it for the BoE, so these should agree exactly)
    if (ccy === 'GBP' && boe?.ok && Array.isArray(boe.meetings)) {
      const nx = sameMeeting(boe.meetings, k.next?.date), m12d = k.m12?.date ? sameMeeting(boe.meetings, k.m12.date) : null;
      push(check(ccy, 'next meeting step', 'boe-ois', k.next?.stepBp, nx?.stepBp, { tol: TOL_STEP_BP }));
      push(check(ccy, 'priced by ~12 months', 'boe-ois', k.m12?.bp, m12d?.cumBp, { note: 'the BoE path measures against its own Bank Rate series; the core against /api/policy-rates' }));
    }
    // F: Jarvis lanes
    const ln = (lanes?.lanes ?? []).find(l => l?.ccy === ccy);
    if (ln) {
      const nx = sameMeeting(ln.meetings, k.next?.date), m12d = k.m12?.date ? sameMeeting(ln.meetings, k.m12.date) : null, note = ln.src ? `Jarvis reads: ${ln.src}` : null;
      push(check(ccy, 'next meeting step', 'jarvis-lanes', k.next?.stepBp, nx?.stepBp, { tol: TOL_STEP_BP, note }));
      push(check(ccy, 'priced by ~12 months', 'jarvis-lanes', k.m12?.bp, m12d?.cumBp, { note }));
    }
  }
  const byWay = {};
  for (const r of rows) { const w = (byWay[r.way] ??= { agree: 0, differ: 0, missing: 0 }); if (r.verdict === 'agree') w.agree++; else if (r.verdict === 'differ') w.differ++; else w.missing++; }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), tolBp: TOL_BP, rows, byWay, ways: WAYS,
    summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}
