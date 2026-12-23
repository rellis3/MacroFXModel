// js/core/fundamentalCore.js: CORE BRAIN, layer 2 (the core fundamental engine). Dataset: FUNDAMENTAL-CORE, per-currency fundamental pillars.
//
// WHY THIS FILE EXISTS (owner, 2026-12-02: "one central brain"; fundamentals at the base, analysis layered on top; the fundamental engine's maths
// is NOT changed during the migration). Today several per-currency "composites" each play the role of "the fundamental read", and products read
// different ones:
//   A  /api/macro-scorecard   six pillars per currency (rates, inflation, growth, labour, demand, external), equal-weight composite
//                             (js/macroScorecardEngine.js buildScorecard, server.js _buildMacroScorecard)                      -> THE CORE (this file wraps it)
//   B  /api/bias-engine       Bias engine V1: a weighted driver checklist (policy, rate diff, data momentum, real yield, risk, trend ...) per
//                             currency (js/biasEngine.js, server.js _beGather/_beCompute). Its "data momentum" driver IS A's growth/inflation/
//                             labour/demand pillars averaged, and its policy driver reads A's cbSentiment.
//   C  /api/bias-engine-v2    Bias engine V2 (shadow; js/biasEngineV2.js): V1's drivers plus carry and repricing; its F1 switch RECOMPUTES A's
//                             data momentum from A's raw dimensions with its own per-currency cadence budgets (dataF1).
//   D  /api/fx-factors        Factor scorecard (js/terminal/factorScorecardCore.js, server.js _fxFactorsBuild): carry, rates momentum, value,
//                             price momentum, positioning, surprise, terms of trade as z-scores; equal-weight composite z. Reads nothing of A.
// The units differ (A: -1..+1 pillar mean; B/C: weighted driver score with BULLISH/NEUTRAL/BEARISH; D: a z), so the comparison is DIRECTION
// and RANK per currency, plus an exact check of the one place B and C read A's numbers (data momentum).
// SHADOW ONLY. Nothing reads this file's output to make a call yet. A's maths and file are untouched: this file only gives A one fixed shape.
//
// THE ONE SHAPE, per currency: composite (A's factor-weighted one; the flat dimension mean kept beside it), rank, every pillar's score with the
// dimensions behind it, its coverage and the date of the newest input behind it; the central-bank text sentiment (descriptive, never in the
// composite); the dimensions excluded as stale. Board: ranking, the top-bottom pair, the driver pillar (widest spread), discontinued sources.
// THERE IS NO RISK PILLAR: risk appetite is not one of A's six pillars (it lives in the bias engine's risk score; layer 1 'risk-state').
//
// The answer is the standard core envelope (js/core/registry.js ENVELOPE); the currencies sit in data.currencies, the board in data.board.
// INPUT-SOURCE CHANGE, 2026-12-23: the scorecard's inputs for several currencies moved from FRED's late or stopped copies to the statistics offices
// (js/core/nationalStats.js; the note at the top of js/macroScorecardEngine.js). The maths here and there is unchanged, so VERSION stays; readers that
// keep a record (swing-bias, swing-book) should treat this date as a change in the DATA behind the pillars. dimRelease and behind show each input's age.
//
// Pure: no fetch, no clock (now is passed in). Tested in js/core/fundamentalCore.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

/** The quant check on every currency's pillars (js/core/quality.js). The scorecard's maths is untouched: a currency that fails is withheld here
 *  (composite, direction and rank null, reason in quality), never recomputed. */
export const QUALITY = [
  { id: 'range', what: 'pillar scores and the composite are inside -1..+1', fail: 'outside it' },
  { id: 'composite', what: 'the composite equals the mean of the pillars that have data (0.011 rounding)', fail: 'it does not' },
  { id: 'schedule', what: 'the newest input period is as recent as monthly data allows: a month plus the usual publication lag (45 days a cadence, calendar days)', warn: 'two or more months behind', fail: 'over 30 months behind (discontinued)' },
  { id: 'future', what: 'no input period is after this month', fail: 'an input dated in a future month' },
  { id: 'thin', what: 'at least 3 of the 6 pillars scored', warn: 'fewer: a thin read' },
  { id: 'discontinued', what: 'no input source discontinued', warn: 'a source the scorecard marks discontinued' },
];

export const DATASET = 'fundamental-core', VERSION = 'core-fund-1';
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
export const PILLARS = ['rates', 'inflation', 'growth', 'labour', 'demand', 'external'];   // js/macroScorecardEngine.js FACTORS, in its order
/** A currency whose NEWEST pillar input (an observation/period date, not a fetch time) is older than this has had no new print in over two
 *  monthly cycles: the engines' daily refresh has most likely stopped. The scorecard itself already drops a single stale dimension. */
export const STALE_DAYS = 75;
/** Direction deadband on A's composite: |composite| below it reads as no lean. 0.15 = the bias engine's own data-momentum band (js/biasEngine.js
 *  TH.data[0]) and the scorecard's own pair floor (topBottomPair gap 0.15). Descriptive, not tuned. */
export const CORE_DEADBAND = 0.15;
/** KV key behind each dimension (server.js constants), for sources[]. cbSentiment: the latest analysed meeting per bank. */
export const DIM_KV = { cpi: 'cpi_v1', ppi: 'ppi_v1', gdp: 'gdp_v1', ism: 'ism_v1', laborMarket: 'labor_market_v1', retailSales: 'retail_sales_v1',
  consumerConfidence: 'consumer_confidence_v1', tradeBalance: 'trade_balance_v1', realYield: 'real_yield_v1', yieldCurve: 'yield_curve_v1', rateDiff: 'rate_diff_v1',
  cbSentiment: '<bank>_analysis_statement_<meeting date>' };

const DAY = 86400000, fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const isoDay = s => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);
const maxDay = xs => xs.map(isoDay).filter(Boolean).sort().at(-1) ?? null;
const toIso = d => (d ? new Date(`${d}T00:00:00Z`).toISOString() : null);
export const dirOf = (x, band = CORE_DEADBAND) => (fin(x) ? (Math.abs(x) < band ? 0 : x > 0 ? 1 : -1) : null);

/** Tie-averaged ranks (1 = strongest) of { ccy: value } over the finite values. */
export function ranks(byCcy) {
  const xs = Object.entries(byCcy ?? {}).filter(([, v]) => fin(v)).sort((a, b) => b[1] - a[1]), out = {};
  for (let i = 0; i < xs.length;) {
    let j = i; while (j + 1 < xs.length && xs[j + 1][1] === xs[i][1]) j++;
    for (let k = i; k <= j; k++) out[xs[k][0]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return out;
}

/** /api/macro-scorecard body (or _buildMacroScorecard() output) -> the core store. */
export function coreStore(sc, now = Date.now()) {
  const rows = Object.fromEntries((sc?.ranked ?? []).map(r => [r.ccy, r]));
  const rk = ranks(Object.fromEntries((sc?.ranked ?? []).map(r => [r.ccy, num(r.composite)])));
  const currencies = {}, srcDates = {};
  for (const ccy of CCYS) {
    const r = rows[ccy], cb = sc?.cbSentiment?.[ccy] ?? null;
    if (!r) { currencies[ccy] = { ccy, composite: null, dimMeanComposite: null, rank: null, dir: null, uncovered: true, factorsScored: 0, factorsTotal: PILLARS.length, dominant: null,
      pillars: Object.fromEntries(PILLARS.map(p => [p, null])), dataMomentum: null, cbSentiment: cb ? { score: cb.score, meetingDate: cb.meetingDate, regime: cb.regime ?? null, inComposite: false } : null, dims: {}, dimAsOf: {}, dimRelease: {}, behind: [], stale: [], asOf: null, ageDays: null }; continue; }
    const pillars = {};
    for (const p of PILLARS) {
      const f = r.factors?.[p];
      if (!f) { pillars[p] = null; continue; }
      const asOf = maxDay((f.dims ?? []).map(d => r.asOf?.[d]));
      pillars[p] = { label: f.label, score: r2(num(f.score)), dims: f.dims ?? [], coverage: f.coverage ?? 0, of: f.of ?? null, excludedStale: f.excludedStale ?? [], asOf };
    }
    for (const [d, a] of Object.entries(r.asOf ?? {})) if (isoDay(a) && fin(num(r.dims?.[d]))) { const k = DIM_KV[d] ?? d; if (!srcDates[k] || a > srcDates[k]) srcDates[k] = isoDay(a); }
    const asOf = maxDay(PILLARS.map(p => pillars[p]?.asOf));
    currencies[ccy] = {
      ccy, composite: r2(num(r.composite)), dimMeanComposite: r2(num(r.dimMeanComposite)), rank: rk[ccy] ?? null, dir: dirOf(num(r.composite)),
      factorsScored: r.factorsScored ?? null, factorsTotal: r.factorsTotal ?? PILLARS.length,
      dominant: r.dominant ? { key: r.dominant.key, label: r.dominant.label, score: r2(num(r.dominant.score)) } : null,
      pillars,
      // the bias engine's "data momentum" read: the mean of the growth, inflation, labour and demand pillars (rates and external left out), null below 2
      dataMomentum: (() => { const xs = ['growth', 'inflation', 'labour', 'demand'].map(p => pillars[p]?.score).filter(fin); return xs.length >= 2 ? r2(xs.reduce((s, x) => s + x, 0) / xs.length) : null; })(),
      cbSentiment: cb ? { score: cb.score, meetingDate: cb.meetingDate, regime: cb.regime ?? null, inComposite: false } : null,
      dims: r.dims ?? {}, dimAsOf: r.asOf ?? {}, dimRelease: r.release ?? {}, behind: r.behind ?? [], stale: r.stale ?? [],
      asOf, ageDays: asOf ? Math.floor((now - Date.parse(`${asOf}T00:00:00Z`)) / DAY) : null,
    };
  }
  for (const v of Object.values(sc?.cbSentiment ?? {})) if (isoDay(v?.meetingDate)) { const k = DIM_KV.cbSentiment; if (!srcDates[k] || v.meetingDate > srcDates[k]) srcDates[k] = isoDay(v.meetingDate); }
  const qItems = {};
  for (const ccy of CCYS) {
    const c = currencies[ccy]; if (c.composite == null) continue;
    const ps = PILLARS.map(p => c.pillars[p]?.score).filter(fin), mean = ps.length ? ps.reduce((a, x) => a + x, 0) / ps.length : NaN;
    const month = new Date(now).toISOString().slice(0, 7), future = Object.entries(c.dimAsOf ?? {}).filter(([, d]) => isoDay(d) && isoDay(d).slice(0, 7) > month).map(([k, d]) => `${k} ${d}`);
    const disc = Object.entries(sc?.discontinued ?? {}).filter(([, byC]) => byC?.[ccy]).map(([dim, byC]) => `${dim} since ${byC[ccy].since}`);
    qItems[ccy] = Q.item([
      Q.inRange('range', Math.max(...ps.map(Math.abs), Math.abs(c.composite)), { hard: [0, 1] }),
      Q.arithmetic('composite', c.composite, mean, { tol: 0.011, what: 'composite against the mean of its pillars' }),
      c.asOf ? Q.onSchedule('schedule', { last: `${c.asOf}T00:00:00Z`, cadenceDays: 45, market: false, label: `${ccy} inputs` }, now) : null,   // 45 = a month plus the publication lag (asOf is the PERIOD date)
      Q.rule('future', !future.length, 'fail', `inputs dated after this month: ${future.join(', ')}`),
      fin(c.factorsScored) ? Q.rule('thin', c.factorsScored >= 3, 'warn', `${c.factorsScored} of 6 pillars scored`) : null,
      Q.rule('discontinued', !disc.length, 'warn', `discontinued: ${disc.join(', ')}`),
    ]);
    if (qItems[ccy].status === 'fail') currencies[ccy] = { ...c, composite: null, dir: null, rank: null, withheld: qItems[ccy].issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') };
  }
  const sources = Object.entries(srcDates).map(([id, d]) => ({ id, label: Object.entries(DIM_KV).find(([, k]) => k === id)?.[0] ?? id, asOf: toIso(d), ageH: Math.round((now - Date.parse(`${d}T00:00:00Z`)) / 3600000) }));
  sources.unshift({ id: '/api/macro-scorecard', label: 'macro scorecard (js/macroScorecardEngine.js, maths unchanged)', asOf: sc?.generatedAt ?? null, ageH: sc?.generatedAt ? Math.round((now - Date.parse(sc.generatedAt)) / 3600000) : null });
  const old = Object.values(currencies).filter(c => fin(c.ageDays) && c.ageDays > STALE_DAYS).map(c => `${c.ccy} newest input ${c.asOf} (${c.ageDays}d)`);
  const uncovered = CCYS.filter(c => currencies[c].composite == null);
  const newest = maxDay(Object.values(currencies).map(c => c.asOf));
  const d = sc?.driver;
  const board = {
    ranking: [...(sc?.ranked ?? [])].map(r => r.ccy),
    pair: sc?.pair ?? null,
    driver: d ? { key: d.key, label: d.label, spread: d.spread, high: d.high, low: d.low } : null,
    pillarSpread: Object.fromEntries(PILLARS.map(p => [p, sc?.factors?.[p]?.spread ?? null])),
    uncovered, staleCount: sc?.staleCount ?? 0, staleDims: sc?.staleDims ?? {}, behindCount: sc?.behindCount ?? 0, behindDims: sc?.behindDims ?? {}, discontinued: sc?.discontinued ?? {},
    generatedAt: sc?.generatedAt ?? null,
  };
  const thin = Object.values(currencies).filter(c => fin(c.factorsScored) && c.factorsScored < 3).map(c => `${c.ccy} ${c.factorsScored}/6`);
  return envelope(DATASET, {
    quality: Q.summarise(qItems, { now }),
    ok: !!sc?.ok && (sc?.ranked?.length ?? 0) > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf: toIso(newest),
    stale: old.length > 0 || uncovered.length > 0, staleWhy: [old.length ? `no new input for over ${STALE_DAYS} days: ${old.join(', ')}` : null, uncovered.length ? `no composite: ${uncovered.join(', ')}` : null].filter(Boolean).join('; ') || null,
    sources, data: { currencies, board },
    notes: [
      'Built on /api/macro-scorecard (js/macroScorecardEngine.js, server.js _buildMacroScorecard); maths unchanged. Pillar scores are -1..+1; the composite is the equal-weight mean of the pillars that have data.',
      'No risk pillar: risk appetite is not one of the scorecard\'s six pillars (rates, inflation, growth, labour, demand, external). The risk read lives in the bias engine\'s risk score (layer 1 risk-state, planned).',
      'Central-bank text sentiment (cbSentiment) is shown but never enters the composite (banked null, MD files/CB_SENTIMENT_PRICE_TEST.md).',
      'Pillar asOf = the newest observation date behind it (a period date, e.g. 2026-10-01 for an October print), not when it was fetched.',
      'DESCRIPTIVE, NOT A FORECAST: the repo has banked macro-as-signal null several times; the composite explains, it does not predict.',
      ...(Object.keys(sc?.behindDims ?? {}).length ? [`Behind (more than two releases late, still counted until the staleness budget drops it): ${Object.entries(sc.behindDims).flatMap(([d, xs]) => xs.map(x => `${x.ccy} ${d} ${x.period}`)).join(', ')}.`] : []),
      ...(thin.length ? [`Thin reads (fewer than 3 of 6 pillars): ${thin.join(', ')}.`] : []),
      ...Object.entries(sc?.discontinued ?? {}).flatMap(([dim, byC]) => Object.entries(byC).map(([c, v]) => `${c} ${dim}: source discontinued since ${v.since} (${v.reason ?? ''}).`)),
    ],
  });
}
