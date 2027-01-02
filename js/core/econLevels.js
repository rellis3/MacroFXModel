// js/core/econLevels.js: CORE BRAIN, layer 1. Dataset: ECONOMIC LEVEL SERIES (per currency, the latest print of each release level the desk reads:
// CPI headline and core y/y, GDP growth, unemployment, wage growth, participation, retail sales y/y, consumer confidence, PPI y/y).
//
// WHY THIS FILE EXISTS (2026-12-04, kanban "Economic level series dataset"). The release engines (js/cpiEngine.js, gdpEngine, ismEngine,
// laborMarketEngine, retailSalesEngine, consumerConfidenceEngine, ppiEngine; server.js _build*Scores) each write their own KV store
// { byCcy, availability, generatedAt } with the levels kept beside their scores. Those stores are parsed separately by the scorecard (11 reads),
// the Taylor board, the state page, the world-economies board and each engine's routes. This file is the data layer's one read of them (readEngine,
// plain JSON exactly as the readers parse it) and one level shape with the quant check in front. The engines are not touched; values copied unchanged.
//
// 2026-12-23: many of the engines' inputs now come from the statistics offices (js/core/nationalStats.js). Each level carries `release` (the period in words,
// its age, and `behind` when more than two later releases should be out: js/releaseAge.js) and, for those inputs, `source` and what `differs`.
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/econLevels.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { releaseAge } from '../releaseAge.js';

export const DATASET = 'econ-levels', VERSION = 'core-el-1';
// every per-engine store the scorecard reads (the last four are not release levels but share the one read)
export const ENGINE_KV = {
  cpi: 'cpi_v1', gdp: 'gdp_v1', ism: 'ism_v1', labor: 'labor_market_v1', retail: 'retail_sales_v1', confidence: 'consumer_confidence_v1', ppi: 'ppi_v1',
  trade: 'trade_balance_v1', realYield: 'real_yield_v1', yieldCurve: 'yield_curve_v1', rateDiff: 'rate_diff_v1',
};
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD'];
export const STALE_H = 120 * 24;   // quarterly series published ~2 months after the quarter: past ~4 months the newest print has been missed

// the levels: engine, where the value and its date sit in byCcy[ccy], units, and the ranges (soft warns, hard is a units fault and is withheld)
export const LEVELS = [
  { id: 'cpiHeadline', eng: 'cpi', node: c => c?.dims?.headlineLevel, val: 'latestYoy', unit: '% y/y', soft: [-3, 15], hard: [-30, 200] },
  { id: 'cpiCore', eng: 'cpi', node: c => c?.dims?.coreLevel, val: 'latestYoy', unit: '% y/y', soft: [-3, 15], hard: [-30, 200] },
  { id: 'gdpGrowth', eng: 'gdp', node: c => c, val: 'latestGrowth', unit: '% q/q', cadence: 'quarterly', soft: [-4, 4], hard: [-30, 30] },
  { id: 'unemployment', eng: 'labor', node: c => c?.dims?.unemploymentTrend, val: 'latestLevel', unit: '%', soft: [1, 15], hard: [0, 40] },
  { id: 'wageGrowth', eng: 'labor', node: c => c?.dims?.wageGrowth, val: 'latestYoyPct', unit: '% y/y', cadence: 'quarterly', soft: [-5, 15], hard: [-20, 40] },
  { id: 'participation', eng: 'labor', node: c => c?.dims?.participationTrend, val: 'latestLevel', unit: '%', soft: [40, 90], hard: [20, 95] },   // EUR / NZD hold the 15-64 activity rate (~81%)
  { id: 'retailYoy', eng: 'retail', node: c => c?.dims?.headline, val: 'latestYoy', unit: '% y/y', soft: [-15, 20], hard: [-50, 80] },
  { id: 'confidence', eng: 'confidence', node: c => c, val: 'latestValue', unit: 'index (own units per country)', soft: null, hard: null },
  { id: 'ppiHeadline', eng: 'ppi', node: c => c?.dims?.headline, val: 'latestYoy', unit: '% y/y', soft: [-15, 25], hard: [-50, 100] },
  { id: 'ppiCore', eng: 'ppi', node: c => c?.dims?.core, val: 'latestYoy', unit: '% y/y', soft: [-15, 25], hard: [-50, 100] },
];

export const QUALITY = [
  { id: 'schedule', what: 'a new print on the series’ own cadence (monthly 31 days, quarterly 92, from the period’s end)', warn: '2-30 cadences behind', fail: 'over 30 (discontinued)' },
  { id: 'range', what: 'the level inside its plausible band (CPI -3..15%, GDP -4..4% q/q, unemployment 1..15% ...)', warn: 'outside it', fail: 'outside the hard band (a units fault)' },
  { id: 'date', what: 'the print is dated and not in the future', fail: 'it is not' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);
const isoDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d);
// a period labelled by its first day (YYYY-MM-01) is complete at its last day; a calendar print date (any other day) is its own day
const periodEnd = (d, cadence) => {
  if (!/-01$/.test(String(d).slice(0, 10))) return `${String(d).slice(0, 10)}T23:59:59.000Z`;
  const t = new Date(`${String(d).slice(0, 7)}-01T00:00:00Z`); t.setUTCMonth(t.getUTCMonth() + (cadence === 'quarterly' ? 3 : 1)); return new Date(t.getTime() - 1).toISOString();
};

/** Layer 0 -> core: one engine store, read exactly as its readers parse it (raw ? JSON.parse(raw) : null, no unwrap); a KV or JSON error throws,
 *  kvSafe: a failed KV read is null (the readers' own .catch(() => null)). */
export async function readEngine(kv, name, { kvSafe = false } = {}) {
  const key = ENGINE_KV[name]; if (!key) throw new Error(`core econ-levels: ${name} is not an engine store`);
  const raw = await (kvSafe ? kv.get(key).catch(() => null) : kv.get(key));
  return raw ? JSON.parse(raw) : null;
}
/** The seven release-level stores; a store that fails to read is null and named. */
export async function readAll(kv) {
  const stores = {}, errors = {};
  await Promise.all([...new Set(LEVELS.map(l => l.eng))].map(async e => { try { stores[e] = await readEngine(kv, e); } catch (err) { stores[e] = null; errors[e] = err.message; } }));
  return { stores, errors };
}

/** One level for one currency, copied unchanged from the engine store (null when the engine has no such node). */
export function levelOf(L, ccyNode, cadence) {
  const n = L.node(ccyNode); if (!n || !(L.val in n)) return null;
  return { value: fin(n[L.val]) ? n[L.val] : null, date: n.latestDate ?? null, unit: L.unit, cadence: cadence ?? n.cadence ?? L.cadence ?? ccyNode?.cadence ?? 'monthly',   // the series' own cadence first; GDP and wages: quarterly in most countries
    ...(fin(n.prev) ? { prev: n.prev } : {}),   // the print before on the same series (from 1 Jan 2027; absent until the engine's next rebuild)
    ...(n.source ? { source: n.source } : {}), ...(n.differs ? { differs: n.differs } : {}) };
}

// the ONS rates are three-month averages stamped with their MIDDLE month (September = August to October, printed mid-December), so the period ends a month
// after its label: judged by the label they read "3.0 months behind" two weeks after a print (2026-12-29)
const CENTRED = { GBP: new Set(['unemployment', 'participation']) };
const labelEnd = (ccy, id, lv) => { if (!CENTRED[ccy]?.has(id) || !/-01$/.test(String(lv.date).slice(0, 10))) return periodEnd(lv.date, lv.cadence); const t = new Date(`${String(lv.date).slice(0, 10)}T00:00:00Z`); t.setUTCMonth(t.getUTCMonth() + 1); return periodEnd(t.toISOString().slice(0, 10), lv.cadence); };
export function qualityOf(L, ccy, lv, now = Date.now()) {
  return Q.item([
    isoDay(lv.date) ? Q.onSchedule('schedule', { last: labelEnd(ccy, L.id, lv), cadenceDays: lv.cadence === 'quarterly' ? 92 : 31, market: false, label: `${ccy} ${L.id}` }, now) : Q.res('date', 'fail', 'no print date'),
    isoDay(lv.date) ? Q.notFuture('date', Date.parse(`${String(lv.date).slice(0, 10)}T00:00:00Z`), now, 864e5) : null,
    L.soft && fin(lv.value) ? Q.inRange('range', lv.value, { soft: L.soft, hard: L.hard, unit: '%' }) : null,
  ]);
}

/** The core store from readAll's { stores, errors }. */
export function coreStore({ stores = {}, errors = {} } = {}, now = Date.now()) {
  const ccys = {}, qItems = {}, built = {};
  for (const [e, st] of Object.entries(stores)) built[e] = st?.generatedAt ?? null;
  for (const ccy of CCYS) {
    const row = {};
    for (const L of LEVELS) {
      const node = stores[L.eng]?.byCcy?.[ccy]; if (!node) continue;
      const lv = levelOf(L, node); if (!lv) continue;
      lv.release = releaseAge(lv.date, lv.cadence, now);
      const qi = qualityOf(L, ccy, lv, now); qItems[`${ccy}.${L.id}`] = qi;
      row[L.id] = qi.status === 'fail' ? { ...lv, value: null, withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') } : lv;
    }
    if (Object.keys(row).length) ccys[ccy] = row;
  }
  const dates = Object.values(ccys).flatMap(r => Object.values(r)).map(l => l.date).filter(isoDay).sort();
  const newest = dates.at(-1) ?? null, asOf = newest ? `${String(newest).slice(0, 10)}T00:00:00.000Z` : null;
  const ageH = asOf ? Math.round((now - Date.parse(asOf)) / 36e5) : null;
  const stale = ageH == null || ageH > STALE_H;
  const missing = Object.entries(errors).map(([e, m]) => `${e} (${m})`).concat(Object.entries(stores).filter(([, v]) => v == null && !errors[v]).map(([e]) => e)).filter((x, i, a) => a.indexOf(x) === i);
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: Object.keys(ccys).length > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf, stale,
    staleWhy: stale ? (ageH == null ? 'no level held' : `newest print ${newest} is ${Math.round(ageH / 24)} days old`) : null,
    sources: Object.entries(built).map(([e, b]) => ({ id: ENGINE_KV[e], label: `${e} engine store (server.js _build*Scores)`, builtAt: b })),
    data: { newest, behind: Object.entries(ccys).flatMap(([c, r]) => Object.entries(r).filter(([, l]) => l.release?.behind).map(([id, l]) => ({ ccy: c, level: id, period: l.release.period, missed: l.release.missed }))), ccys, levels: LEVELS.map(l => ({ id: l.id, engine: l.eng, unit: l.unit })) },
    notes: ['Values copied unchanged from the release engines’ stores; this dataset adds one level shape and the quality check. date = the print’s period (YYYY-MM-01) or its calendar release day.',
      ...(missing.length ? [`Not read: ${missing.join(', ')}.`] : [])] });
}

/**
 * The DATA date of a { byCcy: { CCY: { latestDate } } } engine payload (rate-diff, real-yield, yield-curve), for the route to send at the top level:
 * asOf = the OLDEST currency's latest observation (what the whole table is as of), newestDataDate beside it. Until 2026-12-12 these routes carried only
 * generatedAt, so the desk pack aged monthly data from October by today's build time and called it fresh. { asOf, newestDataDate } (nulls without dates).
 */
export function byCcyDataAsOf(p) {
  const d = Object.values(p?.byCcy ?? {}).map(r => r?.latestDate).filter(x => /^\d{4}-\d{2}(-\d{2})?/.test(String(x ?? ''))).map(x => String(x).slice(0, 10)).sort();
  return { asOf: d[0] ?? null, newestDataDate: d.at(-1) ?? null };
}
