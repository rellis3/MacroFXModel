// js/core/curve.js: CORE BRAIN, layer 1. Dataset: YIELD-CURVE SHAPE (per currency: the short and long government rates, the 2s10s slope, its z
// against the currency's own history, the score, inverted or not).
//
// WHY THIS FILE EXISTS (2026-12-04, plans/core_duplicate_reads.md batch E: new layer-1 datasets so the routes above have a slot to read from).
// The curve store (KV yield_curve_v1, written by server.js _buildYieldCurveScores from monthly FRED/OECD series) is served by /api/yield-curve and
// read by the yield-curve page, the atlas, world economies and the data map. This file is the data layer's read of it: values copied unchanged
// (no maths), one shape, with the quant check in front. The engine that writes the store is not touched.
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/curve.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'curve', VERSION = 'core-curve-1';
export const STORE_KV = 'yield_curve_v1';
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
export const STALE_H = 75 * 24;   // monthly series published with a lag: past ~2.5 months the newest month has been missed

export const QUALITY = [
  { id: 'schedule', what: 'a new monthly value (calendar months; the series publish a month or two late)', warn: '2-30 months behind', fail: 'over 30 (discontinued)' },
  { id: 'slope', what: 'the slope equals long minus short (0.01pp rounding)', fail: 'it does not (legs from different series or months)' },
  { id: 'months', what: 'the short and long legs are the same month', warn: 'they are not (one leg carried forward)' },
  { id: 'levels', what: 'rates between -2% and 25%', warn: 'outside it', fail: 'outside -5% to 40% (a units fault)' },
  { id: 'z', what: 'the slope z within 6', warn: 'beyond 6 (check the history)', fail: 'beyond 20 (impossible)' },
  { id: 'inverted', what: 'the inverted flag matches the slope sign', fail: 'it does not' },
];

// a monthly value labelled YYYY-MM-01 covers the whole month: it is as of the month's last day
const monthEnd = d => { const t = new Date(`${String(d).slice(0, 7)}-01T00:00:00Z`); t.setUTCMonth(t.getUTCMonth() + 1); return new Date(t.getTime() - 1).toISOString(); };
const fin = v => typeof v === 'number' && Number.isFinite(v);
const n = v => (fin(v) ? v : null);
const parse = raw => { if (!raw) return null; const p = typeof raw === 'string' ? JSON.parse(raw) : raw; return p?.data ?? p; };

/** Layer 0 -> core: the one read of the curve store (JSON, .data when wrapped). A KV or JSON error throws. */
export async function readStore(kv) { return parse(await kv.get(STORE_KV)); }

export function rowOf(ccy, v) {
  return { ccy, slope: n(v?.latestSlope), long: n(v?.latestLong), short: n(v?.latestShort), date: v?.latestDate ?? null, longDate: v?.longDate ?? null,
    shortDate: v?.shortDate ?? null, z: n(v?.z), score: n(v?.score), inverted: typeof v?.inverted === 'boolean' ? v.inverted : null };
}

export function qualityOf(r, now = Date.now()) {
  return Q.item([
    r.date ? Q.onSchedule('schedule', { last: monthEnd(r.date), cadenceDays: 31, market: false, label: `${r.ccy} curve` }, now) : Q.res('schedule', 'warn', 'no month held'),   // a month's value is complete at its last day
    fin(r.slope) && fin(r.long) && fin(r.short) ? Q.arithmetic('slope', r.slope, r.long - r.short, { tol: 0.011, what: 'long minus short' }) : null,
    r.longDate && r.shortDate ? Q.rule('months', r.longDate === r.shortDate, 'warn', `long ${r.longDate} vs short ${r.shortDate}`) : null,
    Q.inRange('levels', [r.long, r.short].filter(fin).sort((a, b) => Math.abs(b) - Math.abs(a))[0], { soft: [-2, 25], hard: [-5, 40], unit: '%' }),   // the leg furthest from zero
    fin(r.z) ? Q.inRange('z', Math.abs(r.z), { soft: [0, 6], hard: [0, 20] }) : null,
    fin(r.slope) && r.inverted != null && r.slope !== 0 ? Q.rule('inverted', r.inverted === (r.slope < 0), 'fail', `inverted ${r.inverted} with slope ${r.slope}`) : null,
  ]);
}

/** The core store from the parsed curve store. */
export function coreStore(st, now = Date.now()) {
  const ccys = {}, qItems = {};
  for (const [ccy, v] of Object.entries(st?.byCcy ?? {})) {
    const r = rowOf(ccy, v), qi = qualityOf(r, now);
    qItems[ccy] = qi;
    ccys[ccy] = qi.status === 'fail' ? { ...r, slope: null, z: null, score: null, withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') } : r;
  }
  const months = Object.values(ccys).map(r => r.date).filter(Boolean).sort();
  const newest = months.at(-1) ?? null, asOf = newest ? `${newest}T00:00:00.000Z` : null;
  const ageH = asOf ? Math.round((now - Date.parse(asOf)) / 36e5) : null;
  const stale = ageH == null || ageH > STALE_H;
  const missing = CCYS.filter(c => !ccys[c]);
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: Object.keys(ccys).length > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf, stale,
    staleWhy: stale ? (ageH == null ? 'no curve held' : `newest month ${newest} is ${Math.round(ageH / 24)} days old`) : null,
    sources: [{ id: STORE_KV, label: 'Monthly government rates (FRED / OECD), server.js _buildYieldCurveScores', asOf, ageH, builtAt: st?.generatedAt ?? null }],
    data: { newest, ccys, availability: st?.availability ?? null },
    notes: ['Values copied unchanged from the curve store; this dataset adds one shape and the quality check. Monthly: the slope is long minus short in percentage points.',
      ...(missing.length ? [`No curve: ${missing.join(', ')}.`] : [])] });
}

/** Compare against /api/yield-curve (the old way), in the standard compare shape. Exact by construction. */
export function compare(core, oldBody, now = Date.now()) {
  const old = oldBody?.byCcy ?? {}, rows = [];
  for (const [ccy, r] of Object.entries(core?.data?.ccys ?? {})) {
    if (r.withheld) continue;
    const ref = old[ccy] ? rowOf(ccy, old[ccy]) : null;
    for (const f of ['slope', 'long', 'short', 'date', 'z', 'score', 'inverted']) {
      const a = r[f], b = ref ? ref[f] : undefined;
      rows.push({ ccy, measure: f, way: 'yield-curve', core: a, other: b ?? null, diff: fin(a) && fin(b) ? a - b : null, verdict: b === undefined ? 'missing' : a === b ? 'agree' : 'differ' });
    }
  }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), rows, byWay: { 'yield-curve': { agree, differ, missing: rows.length - agree - differ } },
    ways: { 'yield-curve': '/api/yield-curve (the old route, same KV)' }, summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}
