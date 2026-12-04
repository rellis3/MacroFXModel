// js/core/intradayLevels.js: CORE BRAIN, layer 1. Dataset: INTRADAY STRUCTURAL LEVELS (per instrument, today's level prices and the family each
// came from: prior high/low, pivots, swings, swing fibs, round numbers, volume profile, VWAP, the 15-minute fib grid, naked highs/lows).
//
// WHY THIS FILE EXISTS (2026-12-04, kanban "Intraday levels dataset": the home for the level engine). The structural levels are computed once a day
// by js/rangeLineConfluenceProducer.js (js/rangeLineAnalyser.js over js/levelSources.js) into KV range_line_confluence, which the level-scenario
// shadow, the level-scenarios page (via /api/range-line-bot/confluence) and the range-line zones each parse themselves. This file is the data
// layer's one read of it, one shape, with the quant check in front. The producer is not touched; values copied unchanged. The forecast ladder lines
// live in the vol-forecast dataset and the OI walls in the oi dataset; session references (London open, Asia/London range) are a later step.
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/intradayLevels.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { LEVEL_SOURCES } from '../levelSources.js';

export const DATASET = 'intraday-levels', VERSION = 'core-il-1';
export const STORE_KV = 'range_line_confluence';
export const STALE_H = 4 * 24;   // built each morning (06:00 London, market days): past 4 calendar days (a long weekend) a build has been missed
// the families: js/levelSources.js plus the analyser's own (fib15, naked_hilo)
export const SOURCES = new Set([...(Array.isArray(LEVEL_SOURCES) ? LEVEL_SOURCES.map(s => s.id) : Object.keys(LEVEL_SOURCES)), 'fib15', 'naked_hilo']);

export const QUALITY = [
  { id: 'schedule', what: 'a new build each market morning', warn: '2-30 days behind', fail: 'over 30' },
  { id: 'prices', what: 'every level price finite and above 0', fail: 'one is not (withheld)' },
  { id: 'spread', what: 'every level within 30% of the instrument’s median level', warn: 'one outside (a units or symbol fault)' },
  { id: 'sources', what: 'every level tagged with a known family', warn: 'an unknown family' },
  { id: 'date', what: 'the session date not in the future', fail: 'it is' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };

/** Layer 0 -> core: the artifact as stored ({ data, timestamp }), parsed and NOT unwrapped (the route serves the timestamp). null when absent;
 *  a KV or JSON error throws; kvSafe: a failed KV read is null. */
export async function readArtifact(kv, { kvSafe = false } = {}) {
  const raw = await (kvSafe ? kv.get(STORE_KV).catch(() => null) : kv.get(STORE_KV));
  return raw ? JSON.parse(raw) : null;
}
/** The levels themselves, unwrapped exactly as the readers do (p?.data ?? p). */
export async function readConfluence(kv, opts) { const p = await readArtifact(kv, opts); return p?.data ?? p; }

export function qualityOf(key, v, now = Date.now()) {
  const lv = Array.isArray(v?.levels) ? v.levels : [], prices = lv.map(l => l?.price);
  const good = prices.filter(p => fin(p) && p > 0), med = median(good);
  const far = good.filter(p => med > 0 && Math.abs(p / med - 1) > 0.3);
  const unknown = [...new Set(lv.map(l => l?.source).filter(s => !SOURCES.has(s)))];
  return Q.item([
    Q.rule('prices', good.length === prices.length && prices.length > 0, 'fail', prices.length ? `${prices.length - good.length} of ${prices.length} prices not finite and positive` : 'no levels'),
    good.length ? Q.rule('spread', far.length === 0, 'warn', `${far.length} level(s) more than 30% from the median ${+med.toFixed(6)}`) : null,
    Q.rule('sources', unknown.length === 0, 'warn', `unknown famil${unknown.length > 1 ? 'ies' : 'y'}: ${unknown.join(', ')}`),
    v?.date ? Q.notFuture('date', Date.parse(`${v.date}T00:00:00Z`), now, 864e5) : Q.res('date', 'fail', 'no session date'),
  ]);
}

/** The core store from the parsed artifact (readArtifact). */
export function coreStore(art, now = Date.now()) {
  const d = art?.data ?? art, out = {}, qItems = {};
  for (const [key, v] of Object.entries(d?.instruments ?? {})) {
    const qi = qualityOf(key, v, now); qItems[key] = qi;
    const bySource = {}; for (const l of v?.levels ?? []) bySource[l?.source] = (bySource[l?.source] ?? 0) + 1;
    out[key] = { key, date: v?.date ?? null, pip: v?.pip ?? null, n: (v?.levels ?? []).length, bySource,
      levels: qi.status === 'fail' ? null : (v?.levels ?? []).map(l => ({ price: l.price, source: l.source })),
      ...(qi.status === 'fail' ? { withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') } : {}) };
  }
  const built = d?.generatedAt ?? null;
  const sched = built ? Q.onSchedule('schedule', { last: built, cadenceDays: 1, market: true, label: 'confluence build' }, now) : Q.res('schedule', 'warn', 'no build time held');
  qItems._build = Q.item([sched, Q.rule('instruments', Object.keys(out).length > 0, 'fail', 'no instruments in the artifact')]);
  const ageH = built ? Math.round((now - Date.parse(built)) / 36e5) : null;
  const stale = ageH == null || ageH > STALE_H;
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: Object.keys(out).length > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf: built, stale,
    staleWhy: stale ? (ageH == null ? 'no confluence artifact' : `built ${Math.round(ageH / 24)} days ago`) : null,
    sources: [{ id: STORE_KV, label: 'Structural levels (js/rangeLineConfluenceProducer.js over js/levelSources.js), each market morning', asOf: built, ageH, timestamp: art?.timestamp ?? null }],
    data: { generatedAt: built, strategy: d?.strategy ?? null, tolFrac: d?.tolFrac ?? null, confLookback: d?.confLookback ?? null, instruments: out },
    notes: ['Values copied unchanged from range_line_confluence; this dataset adds one shape and the quality check. Ladder lines: the vol-forecast dataset; OI walls: the oi dataset.'] });
}

/** Compare against /api/range-line-bot/confluence (the old route, same KV), in the standard compare shape. Exact by construction. */
export function compare(core, oldBody, now = Date.now()) {
  const old = oldBody?.confluence?.instruments ?? {}, rows = [];
  for (const [key, r] of Object.entries(core?.data?.instruments ?? {})) {
    if (r.withheld) continue;
    const o = old[key], a = JSON.stringify(r.levels), b = o ? JSON.stringify((o.levels ?? []).map(l => ({ price: l.price, source: l.source }))) : undefined;
    rows.push({ ccy: key, measure: `levels (${r.n})`, way: 'range-line-bot/confluence', core: r.n, other: o ? (o.levels ?? []).length : null, diff: null,
      verdict: b === undefined ? 'missing' : a === b && r.date === o.date ? 'agree' : 'differ' });
  }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), rows, byWay: { 'range-line-bot/confluence': { agree, differ, missing: rows.length - agree - differ } },
    ways: { 'range-line-bot/confluence': '/api/range-line-bot/confluence (the old route, same KV)' }, summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}
