// js/core/volForecast.js: CORE BRAIN, layer 1. Dataset: THE DAILY VOL FORECAST (per instrument: annual vol, percentile, the HL/OC/OH/OL range lines,
// the news multiplier, the σ ladder's sigma and event tag, drift).
//
// WHY THIS FILE EXISTS (2026-12-04, plans/core_duplicate_reads.md family 5). The forecast (KV vol_forecast_latest, written by js/volForecastScheduler.js
// each session) is parsed by 15 separate pieces of code (daily read, trade plan, vol state, the HAR / stress / drawdown shadows, desk vol check, Helix
// and the newsletter via their own routes ...). This file is the data layer's ONE read of it: the headline fields, values copied unchanged (no maths:
// the forecaster is untouched), one shape, with the quant check in front. Readers move onto it one at a time, proven identical first.
// The full per-instrument record (ladders, HAR variants, cones) stays on /api/vol-forecast; this dataset carries the fields readers share.
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/volForecast.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'vol-forecast', VERSION = 'core-vf-1';
export const LATEST_KV = 'vol_forecast_latest';
export const STALE_H = 4 * 24;   // a forecast each London session day; past 4 calendar days (a long weekend) a session has been missed

export const QUALITY = [
  { id: 'schedule', what: 'a forecast each session day (session_date)', warn: '2-30 business days behind', fail: 'over 30 (discontinued)' },
  { id: 'future', what: 'computed_at is not after now', fail: 'it is (a clock or parse fault)' },
  { id: 'vol', what: 'annual vol 1-150%', warn: 'outside it', fail: 'not above 0 or over 300% (a units fault)' },
  { id: 'pct', what: 'the vol percentile is 0-100', fail: 'outside it' },
  { id: 'lines', what: 'the range lines are positive and ordered (median <= 75th; OH and OL medians <= HL median)', fail: 'they are not (a field from another instrument or a parse fault)' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);
const n = v => (fin(v) ? v : null);
// the readers' own rule, kept exactly (js/dailyReadRoutes.js and the shadows): JSON, then .data when present; no catch
const parse = raw => { if (!raw) return null; const p = typeof raw === 'string' ? JSON.parse(raw) : raw; return p?.data ?? p; };

/** Layer 0 -> core: the one read of the latest forecast, parsed exactly as the readers did (a KV or JSON error throws, as theirs did). */
export async function readLatest(kv) { return parse(await kv.get(LATEST_KV)); }
/** The dated forecast (KV vol_forecast_<date>) and the session audit (KV vol_session_<date>), the same parse rule; kvSafe: a failed KV read is null
 *  (the readers' own .catch(() => null)), bad JSON still throws. */
export const dayKey = date => `vol_forecast_${date}`, sessionKey = date => `vol_session_${date}`;
const getK = (kv, k, kvSafe) => (kvSafe ? kv.get(k).catch(() => null) : kv.get(k));
export async function readDay(kv, date, { kvSafe = false } = {}) { return parse(await getK(kv, dayKey(date), kvSafe)); }
export async function readSession(kv, date, { kvSafe = false } = {}) { return parse(await getK(kv, sessionKey(date), kvSafe)); }
/** The forecast archive index (KV vol_forecast_index: [{ date, label, computed_at, SYM: {...} }], newest first, 120 kept) and C.OG's saved reference
 *  exports (KV vol_reference_index [{ date }] and vol_reference_<date> { date, text, saved_at }). Plain JSON, NOT unwrapped (the readers never did):
 *  null when absent; kvSafe: a failed KV read is null; jsonSafe: bad JSON is null (for readers that skip a malformed day), otherwise it throws. */
export const INDEX_KV = 'vol_forecast_index', REF_INDEX_KV = 'vol_reference_index', refKey = date => `vol_reference_${date}`;
const plain = (raw, jsonSafe) => { if (!raw) return null; if (!jsonSafe) return JSON.parse(raw); try { return JSON.parse(raw); } catch { return null; } };
export async function readIndex(kv, { kvSafe = false, jsonSafe = false } = {}) { return plain(await getK(kv, INDEX_KV, kvSafe), jsonSafe); }
export async function readReferenceIndex(kv, { kvSafe = false, jsonSafe = false } = {}) { return plain(await getK(kv, REF_INDEX_KV, kvSafe), jsonSafe); }
export async function readReference(kv, date, { kvSafe = false, jsonSafe = false } = {}) { return plain(await getK(kv, refKey(date), kvSafe), jsonSafe); }
/** The same three stores read PLAIN (JSON only, no .data unwrap), for the readers that never unwrapped them (server.js archive routes, the
 *  scheduler's warm-up, the forecast card, the event study ...); same kvSafe / jsonSafe options. */
export async function readLatestPlain(kv, { kvSafe = false, jsonSafe = false } = {}) { return plain(await getK(kv, LATEST_KV, kvSafe), jsonSafe); }
export async function readDayPlain(kv, date, { kvSafe = false, jsonSafe = false } = {}) { return plain(await getK(kv, dayKey(date), kvSafe), jsonSafe); }
export async function readSessionPlain(kv, date, { kvSafe = false, jsonSafe = false } = {}) { return plain(await getK(kv, sessionKey(date), kvSafe), jsonSafe); }
/** The level hit-rate study (KV vol_hit_rates, server.js computeHitRates, daily), plain JSON. */
export const HIT_RATES_KV = 'vol_hit_rates';
export async function readHitRates(kv, { kvSafe = false, jsonSafe = false } = {}) { return plain(await getK(kv, HIT_RATES_KV, kvSafe), jsonSafe); }

export const FIELDS = ['vol_annual', 'vol_pct', 'vol_vov', 'hl_median', 'hl_75', 'oc_median', 'oc_75', 'oh_median', 'oh_75', 'ol_median', 'ol_75',
  'hl_5d', 'hl_5d_75', 'hl_20d', 'hl_20d_75', 'news_mult', 'drift_d'];

/** One instrument's shared fields, copied unchanged. */
export function instrumentOf(key, v) {
  const out = { key };
  for (const f of FIELDS) out[f] = n(v?.[f]);
  out.ladder = v?.ladder ? { sigma_daily_pct: n(v.ladder.sigma_daily_pct), sigma_used_pct: n(v.ladder.sigma_used_pct), event_tag: v.ladder.event_tag ?? null,
    event_mult: n(v.ladder.event_mult), params_source: v.ladder.params_source ?? null } : null;
  out.drift = v?.drift_read?.text ?? null;
  out.data_source = v?.data_source ?? null;
  return out;
}

export function qualityOf(m, sessionDate, now = Date.now()) {
  const ordered = [['hl_median', 'hl_75'], ['oc_median', 'oc_75'], ['oh_median', 'oh_75'], ['ol_median', 'ol_75']]
    .every(([a, b]) => m[a] == null || m[b] == null || m[a] <= m[b] + 1e-9)
    && ['oh_median', 'ol_median'].every(f => m[f] == null || m.hl_median == null || m[f] <= m.hl_median + 1e-9)
    && ['hl_median', 'oc_median', 'oh_median', 'ol_median'].every(f => m[f] == null || m[f] > 0);
  return Q.item([
    sessionDate ? Q.onSchedule('schedule', { last: `${sessionDate}T06:00:00Z`, cadenceDays: 1, market: true, label: `${m.key} vol forecast` }, now) : Q.res('schedule', 'warn', 'no session date held'),
    Q.inRange('vol', m.vol_annual, { soft: [1, 150], hard: [1e-9, 300], unit: '%' }),
    Q.inRange('pct', m.vol_pct, { hard: [0, 100] }),
    Q.rule('lines', ordered, 'fail', 'range lines out of order or not positive'),
  ]);
}

const LEVELS = ['vol_annual', 'vol_pct', 'hl_median', 'hl_75', 'oc_median', 'oc_75', 'oh_median', 'oh_75', 'ol_median', 'ol_75', 'hl_5d', 'hl_5d_75', 'hl_20d', 'hl_20d_75'];

/** The core store from the parsed latest forecast. */
export function coreStore(fc, now = Date.now()) {
  const sessionDate = typeof fc?.session_date === 'string' ? fc.session_date : null, computedAt = fc?.computed_at ?? null;
  const instruments = {}, qItems = {};
  for (const [k, v] of Object.entries(fc?.instruments ?? {})) {
    if (!v || typeof v !== 'object') continue;
    const m = instrumentOf(k, v), qi = qualityOf(m, sessionDate, now);
    qItems[k] = qi;
    instruments[k] = qi.status === 'fail' ? { ...m, ...Object.fromEntries(LEVELS.map(f => [f, null])), withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') } : m;
  }
  const fut = computedAt ? Q.notFuture('future', computedAt, now) : null;
  if (fut && fut.status !== 'pass') qItems._run = Q.item([fut]);
  const asOf = computedAt ? new Date(typeof computedAt === 'number' ? computedAt : Date.parse(computedAt)).toISOString() : (sessionDate ? `${sessionDate}T06:00:00.000Z` : null);
  const ageH = sessionDate ? Math.round((now - Date.parse(`${sessionDate}T00:00:00Z`)) / 36e5) : null;
  const stale = ageH == null || ageH > STALE_H;
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: Object.keys(instruments).length > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf, stale,
    staleWhy: stale ? (ageH == null ? 'no forecast held' : `session ${sessionDate} is ${Math.round(ageH / 24)} days old`) : null,
    sources: [{ id: LATEST_KV, label: 'Daily vol forecast (js/volForecastScheduler.js, KV vol_forecast_latest)', asOf, ageH }],
    data: { sessionDate, sessionLabel: fc?.session_label ?? null, computedAt, instruments },
    notes: ['Values copied unchanged from the forecaster; this dataset adds one shape and the quality check. Range lines in % of price.',
      'The full record per instrument (ladders, HAR variants, cones) stays on /api/vol-forecast.'] });
}

/** Compare against what /api/vol-forecast serves (the old way), in the standard compare shape. Exact by construction. */
export function compare(core, oldBody, now = Date.now()) {
  const old = oldBody?.instruments ?? {}, rows = [];
  for (const [k, m] of Object.entries(core?.data?.instruments ?? {})) {
    if (m.withheld) continue;
    const ref = old[k] ? instrumentOf(k, old[k]) : null;
    for (const f of ['vol_annual', 'vol_pct', 'hl_median', 'hl_75', 'oc_median', 'oh_median', 'ol_median', 'news_mult']) {
      const a = m[f], b = ref ? ref[f] : undefined;
      rows.push({ ccy: k, measure: f, way: 'vol-forecast', core: a, other: b ?? null, diff: fin(a) && fin(b) ? a - b : null,
        verdict: b === undefined ? 'missing' : a === b ? 'agree' : 'differ' });
    }
  }
  if (core?.data?.sessionDate !== (oldBody?.session_date ?? null)) rows.push({ ccy: 'ALL', measure: 'session_date', way: 'vol-forecast', core: core?.data?.sessionDate ?? null, other: oldBody?.session_date ?? null, diff: null, verdict: 'differ' });
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), rows, byWay: { 'vol-forecast': { agree, differ, missing: rows.length - agree - differ } },
    ways: { 'vol-forecast': '/api/vol-forecast (the old route, same KV)' }, summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}
