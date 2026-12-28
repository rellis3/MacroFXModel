// js/core/riskState.js: CORE BRAIN, layer 1 (one store per dataset). Dataset: RISK STATE (one market risk state, not per currency).
//
// WHY THIS FILE EXISTS (owner, 2026-12-02: "one central brain", built alongside, compared, then switched, then the old ways deleted).
// The terminal reads "is the market risk-on or risk-off" in six or seven different ways, and different products read different ones:
//   A  /api/risk-flags          six one-sided stress alarms (VIX >= 25, VIX/VIX3M >= 1, HY +25bp in 5 prints, USD/JPY -1.5% in 5, FX IV pctile, SPY/TLT corr)
//                               -> CALM / CAUTION / RISK_OFF by count (server.js computeRiskFlags)                                -> THE CORE'S ALARM TIER
//   B  /api/world-stress        green/amber/red tiles: A + credit board + funding + basis + EM carry + Fed liquidity + term premium + rate cycle
//                               -> calm / watch / stress (js/marketBoards.js worldStress)
//   C  /api/regime-board        the playbook's "Risk-on / risk-off" frame: 7 barometers (SPX, HY, VIX, AUDUSD, USDJPY, copper, gold) vote on their
//                               20-day direction, >= 70% on = risk-on, <= 30% = risk-off (js/statePlaybook.js riskBarometer via js/regimeBoardCore.js).
//                               Its risk.level panel is A again (the market state document's global.risk, js/stateLayers.js summariseGlobal).
//   D  /api/global-read         the "risk" axis, -1..+1: cross-asset risk-on share, VIX term, HY 20d, stock-bond corr; > +0.25 risk-on, < -0.25 risk-off
//                               (js/globalReadCore.js)
//   E  /api/bias-engine         riskScore R, -2..+2: VIX 1y percentile, VIX/VIX3M, HY OAS 20-day change, S&P 500 20-day return, 25% each (js/biasEngine.js
//                               riskScore). Issued once a weekday 05:30-06:00 London and stored.                               -> THE CORE (this file wraps it)
//   F  /api/bias-engine-v2      V2's R (the same riskScore on V2's snapshot; variant v1r is V1 on that snapshot; F4 swaps in a risk factor when its gate passes)
//   G  Through the day          /api/bias-engine-v2/intraday: hourly re-runs (07:00-21:00) of v1r and v2; R shows in each market's "Risk role x R" driver
//   H  HMM regimes              /api/hmm/regimes, /api/hmm-daily-history: per-pair quiet/active (RANGE/TREND) states. VARIANCE, NOT DIRECTION (Evidence Book:
//                               hmm-variance-not-direction), so it is carried as context, never compared as a risk direction.
// WHY E IS THE CORE: it is the only signed read built from the components every product asks for (VIX level, VIX curve, credit, equities), with documented
// weights and thresholds, a coverage measure, per-driver as-of dates, and it is already the one that MAKES CALLS (every currency and market in the bias
// engine has a "Risk role x R" driver; Through the day re-runs it hourly). A is the most-read, but it is a one-sided alarm: CALM cannot say risk-on, so it
// is kept beside R as the alarm tier, unchanged. No maths is changed or added: the direction word is the bias engine's own labelOf() on R.
// SHADOW ONLY. Nothing reads this file's output to make a call yet.
//
// THE ONE SHAPE: direction (risk-on | neutral | risk-off), score R (-2..+2), strength, coverage, the four components (d, contribution, the numbers behind
// them, as-of), the issue it came from, and the alarm tier (A: level, flags on of available, each flag, MOVE).
// The answer is the standard core envelope (js/core/registry.js ENVELOPE). Pure: no fetch, no clock (now is passed in). Tested in js/core/riskState.test.mjs.

import { envelope } from './registry.js';
import { sessionsBehind } from '../marketCalendars.js';
import { labelOf, riskScore, closedBars, unusable, MAX_AGE_DAYS } from '../biasEngine.js';
import { weekdayBars } from '../ccyStrengthCore.js';
import * as Q from './quality.js';

/** The quant check on every driver behind R and on R itself (js/core/quality.js). A fail withholds the direction and score (null, reason in quality):
 *  R is the bias engine's own number (frozen), so the core does not recompute it, it refuses to pass on one it cannot trust. */
export const QUALITY = [
  { id: 'schedule', what: 'each driver\'s close is as recent as a daily market series (business days)', warn: '2-30 sessions behind', fail: 'over 30 (discontinued)' },
  { id: 'future', what: 'no driver is dated after now', fail: 'dated in the future' },
  { id: 'range', what: 'each reading inside what it can be: VIX 5-150 (usual 9-45), VIX/VIX3M 0.4-2 (0.75-1.15), HY OAS 1-25% (2.5-9%), its 20-day change +-1500bp (+-150), S&P 20-day +-60% (+-12%), percentile 0-100', warn: 'outside the usual range', fail: 'outside what is possible' },
  { id: 'cross-vix', what: 'the VIX behind R agrees with the risk flags\' VIX on the same date', warn: 'more than 0.3 apart' },
  { id: 'score', what: 'R is inside -2..+2 and equals the sum of its drivers\' contributions', fail: 'it does not' },
];

export const DATASET = 'risk-state', VERSION = 'core-risk-2';
/** Owner 2026-12-03: the neutral band is |R| < 0.3, the level at which R starts to move a risk-role currency in the bias engine (TH.roleR), so the word matches
 *  the action. core-risk-1 used labelOf's 0.5 (strength <= 2). Coverage and the opposed-drivers rule still come from labelOf. */
export const NEUTRAL_R = 0.3;
export const STALE_ISSUE_H = 74;   // the bias engine issues once a weekday 05:30 London: Friday's issue is 72h old at Monday's; older than this = an issue missed
export const MISSED_CLOSES = 1;     // past 96 hours, the closes are stale only when more than one trading session's close is missing (weekends and holidays are not sessions)
export const STALE_DATA_H = 96;    // the market closes behind R and the alarms are US daily closes: a Monday read is ~3 days old by construction (Desk Pack allows 4 days)
export const DIR_WORD = { BULLISH: 'risk-on', BEARISH: 'risk-off', NEUTRAL: 'neutral' };

const fin = Number.isFinite, H = 3600000;
const num = v => (v == null || v === '' ? NaN : Number(String(v).replace(/−/g, '-')));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null), r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null);
const ms = v => { const t = Date.parse(String(v ?? '')); return fin(t) ? t : NaN; };
const isoOrNull = t => (fin(t) ? new Date(t).toISOString() : null);
const ageH = (t, now) => (fin(t) ? r1((now - t) / H) : null);
const m1 = (s, re) => { const m = String(s ?? '').replace(/−/g, '-').match(re); return m ? m.slice(1).map(Number) : null; };

// ── the core's own R (2026-12-06, step 1 of retiring Bias V1: the owner's "retire V1, keep the desk bias, break nothing") ─────────────────────
// Until now this dataset only wrapped the bias engine's stored R. These two functions compute R in the core from the same raw series, with the
// bias engine's own riskScore (imported, unchanged), exactly as its gather (server.js _beGather 'risk' step) and buildBiasRecord do. The server
// stores one write-once record a weekday at the same 05:30 London issue (KV core_risk_r_<date>), so it can be proved equal to the bias engine's
// stored R day by day before any reader moves to it. When V1 is retired, riskScore moves into this file unchanged.
// core-risk-r-2 (2026-12-12): the same R except that S&P 500 daily bars dated Saturday or Sunday (the Sunday-evening stub of OANDA's London-aligned
// D bars) are dropped first, so "20 sessions" is 20 trading days (r-1 spans about 17). SHADOW: stored beside r-1 in the same daily record (field r2);
// r-1 stays the version that must equal the bias engine's stored R, and nothing reads r-2 until the owner switches a reader.
export const R_VERSIONS = ['core-risk-r-1', 'core-risk-r-2'];
export const R_RECORD = { version: 'core-risk-r-1', prefix: 'core_risk_r_', index: 'core_risk_r_index', hour: 5, minute: 30, untilHour: 6 };
export const rRecordKey = date => `${R_RECORD.prefix}${date}`;
const DAY_MS = 864e5;
const dayEnd = d => `${d}T23:59:00.000Z`;
/** The risk inputs from raw daily series ([{ date, value }]), closes dated before the issue's London date only. vixSource 'CBOE' or the
 *  fallback text. Same fields, filters and arithmetic as the bias engine's gather. */
export function riskInputs({ vix = [], vix3m = [], hy = [], vixSource = 'CBOE' } = {}, issueDate) {
  const risk = {}, before = xs => (xs ?? []).filter(p => p.date < issueDate && Number.isFinite(p.value));
  const vx = before(vix), v3 = before(vix3m), cboe = vixSource === 'CBOE';
  if (vx.length) {
    const yr = vx.slice(-252), last = vx.at(-1);
    risk.vix = { level: last.value, pct1y: 100 * yr.filter(p => p.value <= last.value).length / yr.length, asOf: dayEnd(last.date), source: cboe ? 'CBOE VIX daily' : 'FRED VIXCLS' };
    const m = v3.find(p => p.date === last.date);
    if (m?.value > 0) risk.vixTerm = { ratio: last.value / m.value, asOf: dayEnd(last.date), source: cboe ? 'CBOE VIX / VIX3M daily' : 'FRED VIXCLS / VXVCLS' };
  }
  const h = before(hy);
  if (h.length >= 21) risk.hy = { level: h.at(-1).value, chg20bp: Math.round((h.at(-1).value - h.at(-21).value) * 100), asOf: dayEnd(h.at(-1).date), source: 'FRED BAMLH0A0HYM2 (fredhistory cache)' };
  return risk;
}
/** R at an issue time: the S&P 500 20-day return from closed, fresh OANDA D1 bars ([{ t, c, complete }]) and riskScore, as buildBiasRecord. */
export function computeR({ risk = {}, spxD1 = [] } = {}, issueMs, { version = R_RECORD.version } = {}) {
  if (!R_VERSIONS.includes(version)) throw new Error(`core R: unknown version ${version}`);
  const closed = closedBars(spxD1, issueMs, DAY_MS), d1 = version === 'core-risk-r-1' ? closed : weekdayBars(closed), lastAsOf = d1.length ? new Date(d1.at(-1).t + DAY_MS).toISOString() : null;
  const bars = d1.length && !unusable(lastAsOf, issueMs, MAX_AGE_DAYS.prices) ? d1 : [];
  const spx = bars.length > 20 ? { ret20: (bars.at(-1).c / bars.at(-21).c - 1) * 100, asOf: lastAsOf } : null;
  return { ...riskScore({ risk }, issueMs, spx), asOf: new Date(issueMs).toISOString() };
}

/** V1 counts the short Sunday-evening bar as a day, so its "20 sessions" is about 17 trading days (25 Dec 2026: +0.5% where 20 trading days gave +2.8%). The engine is frozen, so the
 *  words say what was counted; the number, the band and R are untouched. */
export const shownReading = (key, reading, version) => (key === 'spxTrend' && reading && !/-wd$/.test(String(version ?? '')) ? String(reading).replace(/ in 20 sessions$/, ' over 20 daily bars, Sunday evenings counted (about 17 trading days)') : reading ?? null);
/** The numbers behind each driver, read from the bias engine's own reading strings (the record keeps d and the reading, not the raw inputs). */
export function parseComponent(key, reading) {
  if (!reading) return {};
  if (key === 'vixLevel') { const m = m1(reading, /VIX\s+([\d.]+),\s*(\d+)\w*\s+percentile/); return m ? { level: m[0], pct1y: m[1] } : {}; }
  if (key === 'vixTerm') { const m = m1(reading, /^\s*([\d.]+)/); return m ? { ratio: m[0] } : {}; }
  if (key === 'credit') { const m = m1(reading, /HY OAS\s+([\d.]+)%\s*([+-]?[\d.]+)bp/); return m ? { hyOasPct: m[0], chg20bp: m[1] } : {}; }
  if (key === 'spxTrend') { const m = m1(reading, /([+-]?[\d.]+)%/); return m ? { ret20Pct: m[0] } : {}; }
  return {};
}

/** R's direction word: neutral when |R| < NEUTRAL_R (0.3), or by the bias engine's own rule when coverage < 0.5 or the two largest drivers pull opposite ways. */
export function directionOf(risk) {
  if (!risk || !fin(num(risk.score))) return { direction: null, strength: null, neutralWhy: 'no risk score' };
  const R = num(risk.score), lab = labelOf(R, num(risk.coverage ?? 0), (risk.drivers ?? []).map(d => num(d.contrib)));
  const why = /coverage|opposite/.test(lab.neutral ?? '') ? lab.neutral : Math.abs(R) < NEUTRAL_R ? `|R| ${Math.abs(R).toFixed(2)} < ${NEUTRAL_R}` : null;
  return { direction: why ? 'neutral' : R > 0 ? 'risk-on' : 'risk-off', strength: lab.strength, neutralWhy: why };
}

/**
 * inputs: { bias: the /api/bias-engine body (stored issue, or the live read), flags: the /api/risk-flags body } -> the core store.
 */
export function coreStore({ bias = null, flags = null } = {}, now = Date.now()) {
  const R = bias?.risk ?? null, notes = [];
  const comps = {};
  for (const d of R?.drivers ?? []) comps[d.key] = { label: d.label ?? d.key, d: fin(num(d.d)) ? num(d.d) : null, contrib: fin(num(d.contrib)) ? num(d.contrib) : null,
    w: fin(num(d.w)) ? num(d.w) : null, asOf: d.asOf ?? null, source: d.source ?? null, reading: shownReading(d.key, d.reading, bias?.version), ...parseComponent(d.key, d.reading) };
  for (const m of R?.missing ?? []) comps[m.key] = { label: m.label ?? m.key, d: null, contrib: null, w: fin(num(m.w)) ? num(m.w) : null, asOf: null, source: null, reading: null, missing: m.why ?? 'no data' };
  let dir = directionOf(R);
  const qItems = qualityItems(R, comps, flags, now);
  const qFail = Object.values(qItems).flatMap(x => x?.issues ?? []).filter(x => x.status === 'fail');
  if (qFail.length) dir = { direction: null, strength: null, neutralWhy: `withheld: ${qFail.map(x => x.why).join('; ')}` };
  const issueT = ms(bias?.issuedAt ?? bias?.asOf), dataT = Math.max(...Object.values(comps).map(c => ms(c.asOf)).filter(fin), -Infinity);

  const fl = flags && flags.ok !== false && Array.isArray(flags.flags) ? flags : null;
  const flagT = fl ? Math.max(...[...fl.flags.map(f => ms(f.asOf)), ms(fl.move?.asOf)].filter(fin), -Infinity) : -Infinity;
  const alarm = fl ? { level: fl.level ?? null, active: fin(num(fl.active)) ? num(fl.active) : null, available: fin(num(fl.available)) ? num(fl.available) : null,
    computedAt: fl.computed_at ?? null, note: fl.note ?? null,
    flags: fl.flags.map(f => ({ key: f.key, label: f.label, on: f.on ?? null, value: fin(num(f.value)) ? num(f.value) : null, asOf: f.asOf ?? null })),
    move: fl.move ? { level: r2(num(fl.move.level)), pct1y: fin(num(fl.move.pct1y)) ? num(fl.move.pct1y) : null, chg5: r1(num(fl.move.chg5)), chg20: r1(num(fl.move.chg20)), asOf: fl.move.asOf ?? null } : null } : null;

  const sources = [];
  if (bias) sources.push({ id: bias.date ? `bias_engine_${bias.date}` : '/api/bias-engine', label: `Bias engine risk score R (${bias.live ? 'live read, not stored' : 'stored issue'})`, asOf: isoOrNull(issueT), ageH: ageH(issueT, now) });
  if (fin(dataT)) sources.push({ id: 'bias-engine risk drivers', label: 'Newest market close behind R (VIX, VIX3M, HY OAS, S&P 500)', asOf: isoOrNull(dataT), ageH: ageH(dataT, now) });
  if (fl) sources.push({ id: '/api/risk-flags', label: 'Risk flags (stress alarms)', asOf: isoOrNull(fin(flagT) ? flagT : ms(fl.computed_at)), ageH: ageH(fin(flagT) ? flagT : ms(fl.computed_at), now) });

  const why = [];
  if (!R) why.push('no bias-engine risk score');
  if (fin(issueT) && now - issueT > STALE_ISSUE_H * H) why.push(`bias-engine issue ${Math.round((now - issueT) / H)}h old (max ${STALE_ISSUE_H}h)`);
  // Daily closes are old by TRADING sessions, not hours (2026-12-28: the 24 December close read "107h old, stale" on Monday the 28th with no session missed:
  // Christmas Day and a weekend lay between). The 96 hours stood for "one missed close is tolerated": that is the rule, counted in sessions.
  const today = new Date(now).toISOString().slice(0, 10), missed = t => (now - t > STALE_DATA_H * H ? sessionsBehind(new Date(t).toISOString().slice(0, 10), today) : 0);
  if (fin(dataT) && missed(dataT) > MISSED_CLOSES) why.push(`newest close behind R is ${missed(dataT)} trading sessions old (max ${MISSED_CLOSES} missed)`);
  if (R && num(R.coverage) < 0.5) why.push(`R coverage ${R.coverage} < 0.5`);
  if (!fl) why.push('no risk flags');
  else if (fin(flagT) && missed(flagT) > MISSED_CLOSES) why.push(`risk flags' newest close is ${missed(flagT)} trading sessions old (max ${MISSED_CLOSES} missed)`);
  if (bias?.live) notes.push('The bias engine had no stored issue for today: this is its live read (computed now, not stored).');
  notes.push('Built on the bias engine risk score R (js/biasEngine.js riskScore): VIX 1y percentile, VIX/VIX3M, HY OAS 20-day change, S&P 500 20-day return, 25% each. A DESCRIPTION OF RISK APPETITE, NOT A FORECAST.');
  notes.push('Direction: neutral when |R| < 0.3 (owner 2026-12-03), the level at which R starts to move a full risk-role currency (AUD, NZD, JPY, CHF; TH.roleR); coverage and opposed-drivers rules from labelOf. core-risk-1 (to 2026-12-02) used labelOf’s 0.5.');
  notes.push('The alarm tier is /api/risk-flags unchanged: one-sided, so CALM means no alarm, not risk-on.');

  const asOfT = Math.max(fin(dataT) ? dataT : -Infinity, fin(flagT) ? flagT : -Infinity);
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: !!R, version: VERSION, builtAt: new Date(now).toISOString(), asOf: isoOrNull(asOfT), stale: why.length > 0, staleWhy: why.length ? why.join('; ') : null,
    sources, notes,
    data: {
      direction: dir.direction, score: qFail.length ? null : fin(num(R?.score)) ? num(R.score) : null, ...(qFail.length ? { withheld: dir.neutralWhy } : {}), scale: '-2..+2 (bias engine R; + = risk-on)', strength: dir.strength, neutralWhy: dir.neutralWhy,
      coverage: fin(num(R?.coverage)) ? num(R.coverage) : null,
      issue: bias ? { date: bias.date ?? null, issuedAt: bias.issuedAt ?? bias.asOf ?? null, live: !!bias.live, version: bias.version ?? null } : null,
      components: comps, alarm,
    } });
}

const RANGES = {
  level: { soft: [9, 45], hard: [5, 150], unit: '' }, pct1y: { hard: [0, 100] }, ratio: { soft: [0.75, 1.15], hard: [0.4, 2] },
  hyOasPct: { soft: [2.5, 9], hard: [1, 25], unit: '%' }, chg20bp: { soft: [-150, 150], hard: [-1500, 1500], unit: 'bp' }, ret20Pct: { soft: [-12, 12], hard: [-60, 60], unit: '%' },
};
/** The checks per driver and on R (rules: QUALITY). */
export function qualityItems(R, comps, flags, now) {
  const items = {};
  for (const [key, c] of Object.entries(comps ?? {})) {
    if (c.missing) continue;
    const list = [Q.onSchedule('schedule', { last: c.asOf, cadenceDays: 1, market: true, label: c.label }, now), Q.notFuture('future', c.asOf, now)];
    for (const [f, r] of Object.entries(RANGES)) if (fin(c[f])) list.push(Q.inRange('range', c[f], r));
    if (key === 'vixLevel' && fin(c.level)) {
      const fv = (flags?.flags ?? []).find(x => x.key === 'vix_level');
      if (fv && fin(num(fv.value)) && String(fv.asOf ?? '').slice(0, 10) === String(c.asOf ?? '').slice(0, 10)) list.push(Q.agree('cross-vix', c.level, num(fv.value), { tol: 0.3, what: 'the risk flags' }));
    }
    items[key] = Q.item(list);
  }
  if (R && fin(num(R.score))) {
    const sum = (R.drivers ?? []).reduce((s, d) => s + (fin(num(d.contrib)) ? num(d.contrib) : 0), 0);
    items.R = Q.item([Q.inRange('score', num(R.score), { hard: [-2, 2] }), Q.arithmetic('score', num(R.score), sum, { tol: 0.002, what: 'R against the sum of its contributions' })]);
  }
  return items;
}
