// js/core/releaseOutcomes.js: CORE BRAIN, layer 3. Dataset: RELEASE OUTCOMES (each high-impact print: actual vs estimate, the surprise, and the
// price move after it), the two stores that measure it held side by side.
//
// WHY THIS FILE EXISTS (2026-12-04, kanban "News outcomes dataset"). Two pieces of code measure the move after a release, each with its own bars:
//   - release reactions (server.js _rrxTick, js/releaseReaction.js moveFromBars): OANDA M1 mid, close at the print -> close at +30 / +240 minutes,
//     in %, for several markets per release; KV release_reaction_log_v1 { log, lastRun }.
//   - news outcomes (server.js _computeNewsOutcomes, js/releaseScorecard.js measureReaction): OANDA M5 mid, the close of the bar ending at the
//     print -> the close of the bar ending at +30, in pips / $ / points, on one headline instrument per country; kept on each day's row of
//     KV daily_snapshot_v1 (days[].newsOutcomes).
// Same window, same mid price, different bars and units: they should agree on every release both measured, and this dataset's compare checks it.
// Read only: this file never writes either store and never calls the routes that compute (no OANDA pull, no backfill). Values copied unchanged.
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/releaseOutcomes.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'release-outcomes', VERSION = 'core-ro-1';
export const LOG_KV = 'release_reaction_log_v1', SNAP_KV = 'daily_snapshot_v1';
export const DAYS = 30;            // the last 30 days of releases
export const STALE_H = 4 * 24;     // a market week always has high-impact prints: past 4 days with none measured the measuring has stopped
const HARD_PCT = 10;               // a 30-minute move over 10% on a G10 market is a units or bar fault (withheld)

export const QUALITY = [
  { id: 'schedule', what: 'a release measured within the last 4 days (market weeks always have high-impact prints)', warn: 'none for longer' },
  { id: 'moves', what: 'every +30 / +240 move finite and under 10%', fail: 'one is not (a units or bar fault: withheld)' },
  { id: 'agree', what: 'the two measures of the same +30 minute move point the same way', warn: 'they point opposite ways' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);
const sign = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
const day = ms => new Date(ms).toISOString().slice(0, 10);
const pipOf = name => (/JPY$/.test(name) ? 0.01 : 0.0001);

/** Layer 0 -> core: the reaction log, parsed as its owner parses it (raw ? JSON.parse(raw) : {}). kvSafe: a failed KV read is {}. */
export async function readLog(kv, { kvSafe = false } = {}) {
  const raw = await (kvSafe ? kv.get(LOG_KV).catch(() => null) : kv.get(LOG_KV));
  return raw ? JSON.parse(raw) : {};
}
/** The daily snapshot's days, parsed as its owner parses it ({ days: [] } when absent). kvSafe: a failed KV read is { days: [] }. */
export async function readSnapDays(kv, { kvSafe = false } = {}) {
  const raw = await (kvSafe ? kv.get(SNAP_KV).catch(() => null) : kv.get(SNAP_KV));
  if (!raw) return [];
  const p = JSON.parse(raw); return Array.isArray(p?.days) ? p.days : [];
}

const keyOf = (country, event, ms) => `${String(country).toUpperCase()}|${String(event).trim().toLowerCase()}|${ms}`;

/** One row per release (country, event, minute), from both stores; values copied unchanged. */
export function rowsOf(log, days, now = Date.now()) {
  const from = now - DAYS * 864e5, rows = new Map();
  const row = (country, event, ms) => { const k = keyOf(country, event, ms); if (!rows.has(k)) rows.set(k, { key: k, country, event, ms, at: new Date(ms).toISOString(), reaction: null, outcome: null }); return rows.get(k); };
  for (const r of log?.log ?? []) {
    if (!fin(r?.ms) || r.ms < from || r.ms > now) continue;
    row(r.country, r.event, r.ms).reaction = { source: r.source ?? null, family: r.family ?? null, ccy: r.ccy ?? null, surprise: r.surprise ?? null,
      markets: (r.markets ?? []).map(m => ({ id: m.id, inst: m.inst ?? null, unit: m.unit ?? '%', m30: fin(m.m30) ? m.m30 : null, m240: fin(m.m240) ? m.m240 : null, label30: m.label30 ?? null })) };
  }
  for (const d of days ?? []) for (const o of d?.newsOutcomes ?? []) {
    if (!fin(o?.ms) || o.ms < from || o.ms > now) continue;
    row(o.country, o.event, o.ms).outcome = { kind: o.kind ?? null, actual: o.actual ?? null, estimate: o.estimate ?? null, instrument: o.instrument ?? null,
      side: o.side ?? null, moved: o.moved ?? null, claimHeld: o.claimHeld ?? null, sizeWord: o.sizeWord ?? null };
  }
  return [...rows.values()].sort((a, b) => a.ms - b.ms || a.key.localeCompare(b.key));
}

/** The pair of +30 minute moves on the headline instrument, when both stores measured it: { instrument, pct, move, unit, impliedPrice }. */
export function pairOf(r) {
  const o = r.outcome, inst = o?.instrument; if (!inst || !fin(o?.moved?.move)) return null;
  const m = (r.reaction?.markets ?? []).find(x => String(x.inst ?? '').replace('_', '') === inst || String(x.id).toUpperCase() === inst);
  if (!m || !fin(m.m30)) return null;
  // the spot level the two imply (pips -> price / % move): a sanity figure, it should sit at the instrument's price
  const impliedPrice = o.moved.unit === 'pips' && m.m30 !== 0 ? +Math.abs(o.moved.move * pipOf(inst) / (m.m30 / 100)).toFixed(4) : null;
  return { instrument: inst, pct: m.m30, move: o.moved.move, unit: o.moved.unit, impliedPrice };
}

export function qualityOf(r) {
  const ms = (r.reaction?.markets ?? []).flatMap(m => [m.m30, m.m240]).filter(v => v != null);
  const bad = ms.filter(v => !fin(v) || Math.abs(v) > HARD_PCT).length;
  const p = pairOf(r);
  return Q.item([
    ms.length ? Q.rule('moves', bad === 0, 'fail', `${bad} move(s) not finite or over ${HARD_PCT}%`) : null,
    p ? Q.rule('agree', sign(p.pct) === sign(p.move) || p.move === 0 || p.pct === 0, 'warn', `${p.instrument}: reactions ${p.pct}% vs outcomes ${p.move} ${p.unit}`) : null,
  ]);
}

/** The core store from the two parsed stores. */
export function coreStore({ log = {}, days = [] } = {}, now = Date.now()) {
  const all = rowsOf(log, days, now), qItems = {}, rows = [];
  for (const r of all) {
    const qi = qualityOf(r); qItems[r.key] = qi;
    if (qi.status === 'fail') rows.push({ ...r, reaction: r.reaction ? { ...r.reaction, markets: null } : null, withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') });
    else rows.push({ ...r, pair: pairOf(r) });
  }
  const newest = all.length ? all.at(-1).ms : null, ageH = newest != null ? Math.round((now - newest) / 36e5) : null;
  qItems._schedule = Q.item([newest != null ? Q.rule('schedule', ageH <= STALE_H, 'warn', `newest measured release ${day(newest)}`) : Q.res('schedule', 'warn', 'no release measured in 30 days')]);
  const stale = newest == null || ageH > STALE_H;
  const both = rows.filter(r => r.pair).length;
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: rows.length > 0, version: VERSION, builtAt: new Date(now).toISOString(),
    asOf: newest != null ? new Date(newest).toISOString() : null, stale, staleWhy: stale ? (newest == null ? 'no release measured in 30 days' : `newest measured release ${day(newest)}`) : null,
    sources: [{ id: LOG_KV, label: 'Release reactions (server.js _rrxTick, OANDA M1 mid, % at +30 / +240 min)', lastRun: log?.lastRun ?? null },
      { id: `${SNAP_KV} days[].newsOutcomes`, label: 'News outcomes (server.js _computeNewsOutcomes, OANDA M5 mid, pips at +30 min, headline instrument)' }],
    data: { days: DAYS, n: rows.length, both, reactionsOnly: rows.filter(r => r.reaction && !r.outcome).length, outcomesOnly: rows.filter(r => r.outcome && !r.reaction).length, rows },
    notes: ['Values copied unchanged from the two stores; read only (never measures, never writes). pair = the headline instrument\'s +30 minute move in both: % (reactions) and pips (outcomes); impliedPrice = the spot level the two imply.'] });
}

/**
 * The compare: on every release both stores measured, the two +30 minute moves on the headline instrument. agree = same direction and the
 * implied spot level within 5% of the median implied level for that instrument (the two sizes agree); differ = opposite directions, or a size
 * that implies a different price (a window or bar gap). A zero move on either side counts as agree on direction.
 */
export function compare(core, now = Date.now()) {
  const pairs = (core?.data?.rows ?? []).filter(r => r.pair);
  const byInst = {};
  for (const r of pairs) if (fin(r.pair.impliedPrice)) (byInst[r.pair.instrument] ??= []).push(r.pair.impliedPrice);
  const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const rows = pairs.map(r => {
    const p = r.pair, dirOk = sign(p.pct) === sign(p.move) || p.pct === 0 || p.move === 0;
    const m = byInst[p.instrument]?.length >= 3 ? med(byInst[p.instrument]) : null;
    const sizeOk = !fin(p.impliedPrice) || m == null || Math.abs(p.impliedPrice / m - 1) <= 0.05;
    return { ccy: r.country, measure: `${r.event} ${r.at.slice(0, 16)} ${p.instrument} +30m`, way: 'reactions-vs-outcomes', core: p.pct, other: p.move, diff: null,
      verdict: dirOk && sizeOk ? 'agree' : 'differ', ...(dirOk && sizeOk ? {} : { note: !dirOk ? 'opposite directions' : `implied price ${p.impliedPrice} vs median ${m}: the sizes disagree` }) };
  });
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), rows, byWay: { 'reactions-vs-outcomes': { agree, differ, missing: 0 } },
    ways: { 'reactions-vs-outcomes': 'release_reaction_log_v1 (M1 mid, %) against daily_snapshot_v1 newsOutcomes (M5 mid, pips), the same release and instrument' },
    summary: { checks: rows.length, agree, differ, missing: 0 } };
}
