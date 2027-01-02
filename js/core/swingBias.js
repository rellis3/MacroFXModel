// js/core/swingBias.js: CORE BRAIN, layer 4 (decision rules). Dataset: SWING BIAS, the layered currency-strength ranking for swing trades.
//
// WHY THIS FILE EXISTS (owner, 2026-12-06: "a bias engine which is strong ... enter trades from London midnight, hold, then exit when the bias flips";
// "slower moving data to faster moving data, each layer adding weight to the overall bias"). The design and the evidence behind it are on the owner's
// Shown part by part on swing-explained.html (the old reference-shelf page desk-reference/swing-bias-chain.html was retired 2027-01-02); the plan is the session write-up of 2026-12-06.
//
// HOW INSTITUTIONS DO IT, AND SO THIS ENGINE: rank the eight currencies AGAINST EACH OTHER (cross-sectional z-scores, so the dollar's own swing cancels),
// from slow inputs (macro pillars, value, external balance) through monetary (carry, the priced 12-month path) to the policy gap (a Taylor rule against
// what the market prices: the part not yet priced) and news (data surprises). A pair is base strength minus quote strength. Positioning, risk and price
// are SHOWN but carry no direction weight: on this desk's evidence they decide size, stops and timing, not direction.
//
// SHADOW ONLY. Weights are frozen PRIORS (LAYER_W), not fitted: no input has a forward record at a swing horizon yet, and the evidence label on every input
// says so. Nothing reads this to make a call. It is not a trade signal.
//
// Reads (all on the core, in process): fundamental-core (L2), cb-pricing (L1), taylor-board and fx-factors (L3 wrapped engines), cot, risk-state and
// vol-forecast (L1). Pure: no fetch, no clock (now is passed in). Tested in js/core/swingBias.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

// core-swing-2 (2026-12-29, owner's yes): the ECB row of the Taylor rule moved from Germany's natural unemployment rate (3.5) to the euro area's (6.5), so the
// euro's policy-gap input steps up from this date. Weights and rules are unchanged. Read the record split at the version.
export const DATASET = 'swing-bias', VERSION = 'core-swing-2';
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
/** The 28 crosses, market-convention order (the vol-forecast keys). */
export const PAIRS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURGBP', 'EURJPY', 'EURCHF', 'EURAUD', 'EURCAD', 'EURNZD',
  'GBPJPY', 'GBPCHF', 'GBPAUD', 'GBPCAD', 'GBPNZD', 'AUDJPY', 'AUDNZD', 'AUDCAD', 'AUDCHF', 'NZDJPY', 'NZDCAD', 'NZDCHF', 'CADJPY', 'CADCHF', 'CHFJPY'];

/** The layers, slow to fast. w = the direction weight PRIOR (frozen; replaced only by weights measured out of sample). */
export const LAYERS = [
  { id: 'S', name: 'Structural', clock: 'monthly / quarterly', role: 'sets the direction prior', w: 0.30 },
  { id: 'M', name: 'Monetary', clock: 'daily', role: 'adjusts the prior; carry is also the cost of holding', w: 0.25 },
  { id: 'P', name: 'Policy gap', clock: 'after each release', role: 'what the market has not priced yet', w: 0.20 },
  { id: 'N', name: 'News', clock: 'on events', role: 'updates layers 2-3; a reason to re-check', w: 0.15 },
  { id: 'C', name: 'Positioning', clock: 'weekly (COT, Friday)', role: 'size only: cut with an extreme crowd', w: 0 },
  { id: 'R', name: 'Risk', clock: 'daily', role: 'size and stops; no direction weight', w: 0 },
  { id: 'T', name: 'Price', clock: 'daily / intraday', role: 'entry timing and confirmation only', w: 0 },
];
/** Evidence labels (the research register): V validated, U unproven/underpowered, X tested with no direction edge, H held on the core but never tested
 *  as a predictor, N not tested yet. An input labelled X is never weighted. */
export const EVIDENCE = { V: 'validated', U: 'unproven / underpowered', X: 'tested: no direction edge', H: 'held on the core, not tested', N: 'not tested yet' };

/** The decision rules' frozen constants (priors, set before any outcome was seen; units = the composite's cross-sectional z). */
export const RULES = {
  enter: 0.50,          // |pair score| to open: base minus quote composite. Roughly the top fifth of the 28 pairs on a typical spread of scores
  exit: 0.20,           // |pair score| below which an open position is closed (hysteresis: the bias must fade well back, not wobble)
  rankTop: 2,           // trade only top-2 currencies against bottom-2 (the institutional long/short book)
  minCoverage: 0.7,     // the share of the direction weight that must be present on BOTH legs
  stopK: 2.5,           // stop = stopK x the forecast daily sigma (vol-forecast ladder), set at entry and never widened
  riskPct: 0.5,         // risk per position, % of equity
  crowdPct: [10, 90],   // COT percentile at or beyond which a crowd is extreme
  crowdSize: 0.7,       // size multiplier when the position sits WITH an extreme crowd (shocks against an extreme crowd run 1.18x: cot-crowd-tail-asymmetry)
  zClip: 2.5,
  strong: 1.0,          // |pair score| at or beyond which the read is STRONG (a label only: the call still needs every gate)
};

/** The read label for a pair score: words only, so every view says the same thing. STRONG >= strong, plain >= enter, LEAN >= exit, else NEUTRAL.
 *  BULLISH / BEARISH is the pair (base against quote). The trade call is separate: it also needs the rank and coverage gates. */
export function readLabel(s) {
  if (!fin(s)) return 'NO DATA';
  const a = Math.abs(s), side = s > 0 ? 'BULLISH' : 'BEARISH';
  return a >= RULES.strong ? `STRONG ${side}` : a >= RULES.enter ? side : a >= RULES.exit ? `LEAN ${side}` : 'NEUTRAL';
}

export const QUALITY = [
  { id: 'source', what: 'each input source updated on its own cadence', warn: 'lagging or stale', fail: 'dead (over 30 cadences)' },
  { id: 'future', what: 'no input dated after now', fail: 'dated in the future' },
  { id: 'coverage', what: 'the share of the direction weight present for the currency', warn: `under ${RULES.minCoverage}` },
  { id: 'z', what: 'every z inside the clip', fail: 'outside it (a units fault)' },
  { id: 'pair', what: 'each pair score equals base minus quote', fail: 'it does not' },
];

const fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null), r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const clip = v => Math.max(-RULES.zClip, Math.min(RULES.zClip, v));
const ms = v => (typeof v === 'number' ? v : Date.parse(String(v ?? '')));
const iso = t => (fin(t) ? new Date(t).toISOString() : null);
const mean = xs => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);

/** Cross-sectional z across the currencies that have a value (needs at least 5): (x - mean) / sd, clipped. */
export function xsZ(raw) {
  const ks = Object.keys(raw).filter(k => fin(raw[k]));
  const out = Object.fromEntries(Object.keys(raw).map(k => [k, null]));
  if (ks.length < 5) return out;
  const m = mean(ks.map(k => raw[k])), sd = Math.sqrt(mean(ks.map(k => (raw[k] - m) ** 2)));
  if (!(sd > 1e-12)) { for (const k of ks) out[k] = 0; return out; }
  for (const k of ks) out[k] = clip((raw[k] - m) / sd);
  return out;
}

const PILLARS_MACRO = ['growth', 'inflation', 'labour', 'demand'];
const factorZ = (factors, key) => Object.fromEntries(CCYS.map(c => { const z = num(factors?.rows?.find(r => r.ccy === c)?.factors?.[key]?.z); return [c, fin(z) ? clip(z) : null]; }));
const factorAt = (factors, key) => Object.fromEntries(CCYS.map(c => [c, factors?.rows?.find(r => r.ccy === c)?.factors?.[key]?.asOf ?? null]));

/**
 * The inputs. Each: key, layer, label, source (the core route), evidence, weighted (false = shown only), and read(inputs) -> { z: {CCY: z|null},
 * raw: {CCY: value|null}, at: {CCY: date|null}, unit }. Orientation: + always means SUPPORTS THE CURRENCY.
 */
export const INPUTS = [
  { key: 'macro', layer: 'S', label: 'Macro pillars', source: '/api/core/fundamental-core', evidence: 'H', weighted: true,
    what: 'Mean of the growth, inflation, labour and demand pillars (each scored against its own history by the macro scorecard), ranked across the eight. The level form; true macro momentum (6-12 month change against the others) is the next study.',
    read: ({ fundamental }) => { const cs = fundamental?.data?.currencies ?? {}, raw = {}, at = {};
      for (const c of CCYS) { const p = cs[c]?.pillars ?? {}, xs = PILLARS_MACRO.map(k => num(p[k]?.score)).filter(fin); raw[c] = xs.length >= 2 ? mean(xs) : null;
        at[c] = PILLARS_MACRO.map(k => p[k]?.asOf).filter(Boolean).sort().at(-1) ?? null; }
      return { raw, z: xsZ(raw), at, unit: 'pillar mean (-1..+1)' }; } },
  { key: 'value', layer: 'S', label: 'Value (real exchange rate)', source: '/api/fx-factors value', evidence: 'U', weighted: true,
    what: 'BIS real effective exchange rate against its 20-year average, z across the eight (+ = cheap). fx-factor-stack: underpowered on 8 currencies x 10 years.',
    read: ({ factors }) => ({ raw: factorZ(factors, 'value'), z: factorZ(factors, 'value'), at: factorAt(factors, 'value'), unit: 'z' }) },
  { key: 'external', layer: 'S', label: 'External balance', source: '/api/core/fundamental-core', evidence: 'H', weighted: true,
    what: 'The macro scorecard external pillar (trade balance; terms of trade for the commodity currencies), ranked across the eight.',
    read: ({ fundamental }) => { const cs = fundamental?.data?.currencies ?? {}, raw = {}, at = {};
      for (const c of CCYS) { const p = cs[c]?.pillars?.external; raw[c] = fin(num(p?.score)) ? num(p.score) : null; at[c] = p?.asOf ?? null; }
      return { raw, z: xsZ(raw), at, unit: 'pillar (-1..+1)' }; } },
  { key: 'carry', layer: 'M', label: 'Carry', source: '/api/fx-factors carry', evidence: 'U', weighted: true,
    what: 'Policy rate against the G10 average, z across the eight. Carry level rank IC +0.033 (g10-2y-gap-momentum, descriptive); Sharpe 0.54 in 1976-2014.',
    read: ({ factors }) => ({ raw: factorZ(factors, 'carry'), z: factorZ(factors, 'carry'), at: factorAt(factors, 'carry'), unit: 'z' }) },
  { key: 'path', layer: 'M', label: 'Priced 12-month path', source: '/api/core/cb-pricing m12', evidence: 'H', weighted: true,
    what: 'Basis points of hikes (+) or cuts (-) the market prices over about 12 months, ranked across the banks. Already in the price: forward carry, not news.',
    read: ({ cbPricing }) => { const b = cbPricing?.data?.banks ?? {}, raw = {}, at = {};
      // the score keeps the figure it has read since its record began (m12.scoredBp, js/core/cbPricing.js); what is shown is the site's figure
      const scored = {};
      for (const c of CCYS) { raw[c] = fin(num(b[c]?.m12?.bp)) ? num(b[c].m12.bp) : null; scored[c] = fin(num(b[c]?.m12?.scoredBp)) ? num(b[c].m12.scoredBp) : raw[c]; at[c] = b[c]?.source?.asOf ?? null; }
      return { raw, z: xsZ(scored), at, unit: 'bp over ~12m' }; } },
  { key: 'policyGap', layer: 'P', label: 'Policy gap (rule vs priced)', source: '/api/taylor-board', evidence: 'N', weighted: true,
    what: 'Taylor-rule rate minus the rate the market prices ~12 months out (pp), ranked across the banks. + = the rule says the market prices too little tightening: room for a hawkish repricing nobody has priced. A crude rule (CPI, unemployment, fixed r*): the gap ranks, its level means little.',
    read: ({ taylor, cbPricing }) => { const raw = {}, scored = {}, at = {};
      for (const c of CCYS) { const r = (taylor?.rows ?? []).find(x => x.ccy === c), g = r?.ok ? num(r.rule) - num(r.market) : NaN; raw[c] = fin(g) ? g : null;
        // as for the path input: the score keeps the pricing base its record began on
        const m = cbPricing?.data?.banks?.[c], shift = fin(num(m?.m12?.scoredBp)) && fin(num(m?.m12?.bp)) ? (num(m.m12.scoredBp) - num(m.m12.bp)) / 100 : 0; scored[c] = fin(g) ? g - shift : null; at[c] = r?.inputs?.market?.asOf ?? taylor?.marketAsOf ?? null; }
      return { raw, z: xsZ(scored), at, unit: 'pp (rule - priced)' }; } },
  { key: 'surprise', layer: 'N', label: 'Data surprises', source: '/api/core/surprise-z via /api/fx-factors', evidence: 'U', weighted: true,
    what: 'Surprise index (actual vs consensus, 60-day half-life), z across the eight. surprise-size: 0 of 54 cells pass; mainly a reason to re-check layer 3.',
    read: ({ factors }) => ({ raw: factorZ(factors, 'surprise'), z: factorZ(factors, 'surprise'), at: factorAt(factors, 'surprise'), unit: 'z' }) },
  // shown, not weighted
  { key: 'repricing', layer: 'N', label: 'Repricing this week', source: '/api/core/cb-pricing m12 w1Bp', evidence: 'X', weighted: false,
    what: 'Change in the priced 12-month path over the week. FX moves WITH repricing (same-window IC +0.36), not after (+0.006): an update, never a lead.',
    read: ({ cbPricing }) => { const b = cbPricing?.data?.banks ?? {}, raw = {}, at = {};
      for (const c of CCYS) { raw[c] = fin(num(b[c]?.m12?.w1Bp)) ? num(b[c].m12.w1Bp) : null; at[c] = b[c]?.source?.asOf ?? null; }
      return { raw, z: xsZ(raw), at, unit: 'bp in a week' }; } },
  { key: 'crowd', layer: 'C', label: 'COT crowding', source: '/api/core/cot', evidence: 'V', weighted: false,
    what: 'Leveraged-fund percentile against its own history (long the currency). Size only: a position WITH an extreme crowd is cut (shocks against an extreme crowd run 1.18x).',
    read: ({ cot }) => { const m = cot?.data?.markets ?? {}, raw = {}, at = {};
      for (const c of CCYS) { raw[c] = fin(num(m[c]?.pct)) ? num(m[c].pct) : null; at[c] = m[c]?.release ?? m[c]?.reportDate ?? null; }
      const z = Object.fromEntries(CCYS.map(c => [c, fin(raw[c]) ? clip((raw[c] - 50) / 25) : null]));
      return { raw, z, at, unit: 'percentile' }; } },
  { key: 'riskRole', layer: 'R', label: 'Risk role x risk state', source: '/api/core/risk-state + /api/fx-factors risk', evidence: 'X', weighted: false,
    what: 'Each currency\'s beta to risk appetite times today\'s risk state (R, -2..+2). No direction edge as a predictor; used for size and context.',
    read: ({ factors, riskState }) => { const R = num(riskState?.data?.score), beta = factorZ(factors, 'risk'), raw = {}, at = {};
      for (const c of CCYS) { raw[c] = fin(R) && fin(beta[c]) ? beta[c] * R / 2 : null; at[c] = riskState?.asOf ?? null; }
      return { raw, z: Object.fromEntries(CCYS.map(c => [c, fin(raw[c]) ? clip(raw[c]) : null])), at, unit: 'beta x R/2' }; } },
  { key: 'priceMom', layer: 'T', label: 'Price trend (1-12m)', source: '/api/fx-factors priceMom', evidence: 'X', weighted: false,
    what: 'Return against the basket over 1, 3 and 12 months. Momentum is closed on FX at 1-60 sessions here; shown as confirmation, never as a veto (a momentum guard cut the residual book\'s Sharpe by 0.30).',
    read: ({ factors }) => ({ raw: factorZ(factors, 'priceMom'), z: factorZ(factors, 'priceMom'), at: factorAt(factors, 'priceMom'), unit: 'z' }) },
];

/** Per-currency composite: layer means of the weighted inputs present, combined with the layer priors, renormalised over the layers present. */
function composite(readings) {
  const out = {};
  for (const c of CCYS) {
    let wSum = 0, sc = 0, cov = 0;
    const contrib = {}, missing = [];
    for (const L of LAYERS.filter(l => l.w > 0)) {
      const ins = INPUTS.filter(i => i.layer === L.id && i.weighted), have = ins.filter(i => fin(readings[i.key].z[c]));
      for (const i of ins) if (!fin(readings[i.key].z[c])) missing.push(i.key);
      cov += L.w * (ins.length ? have.length / ins.length : 0);
      if (!have.length) continue;
      wSum += L.w;
      for (const i of have) { contrib[i.key] = L.w / have.length * readings[i.key].z[c]; sc += contrib[i.key]; }
    }
    const norm = wSum > 0 ? 1 / wSum : 0;
    for (const k of Object.keys(contrib)) contrib[k] = contrib[k] * norm;
    out[c] = { score: wSum > 0 ? sc * norm : null, coverage: cov / LAYERS.reduce((s, l) => s + l.w, 0), contrib, weightOf: Object.fromEntries(Object.keys(contrib).map(k => [k, readings[k].z[c] ? contrib[k] / readings[k].z[c] : null])), missing };
  }
  return out;
}

/** The decision for one pair (shadow): the gates in order, with every reason kept. */
export function decide(p, ranks, crowdPct, sigmaPct) {
  const reasons = [], b = p.base, q = p.quote, s = p.score;
  if (!fin(s)) return { call: 'NO VIEW', reasons: ['no score: a leg has no inputs'], gates: {} };
  const side = s >= RULES.enter ? 'LONG' : s <= -RULES.enter ? 'SHORT' : null;
  const n = Object.values(ranks).filter(fin).length, R = c => (fin(ranks[c]) ? ranks[c] : NaN);
  const topB = R(b) <= RULES.rankTop, botB = R(b) > n - RULES.rankTop, topQ = R(q) <= RULES.rankTop, botQ = R(q) > n - RULES.rankTop;
  const rankOk = side === 'LONG' ? topB && botQ : side === 'SHORT' ? botB && topQ : (topB && botQ) || (botB && topQ);
  const covOk = p.coverage >= RULES.minCoverage;
  const gates = { band: !!side, rank: rankOk, coverage: covOk };
  if (!side) reasons.push(`score ${r2(s)} inside the entry band (±${RULES.enter})`);
  const rk = c => (ranks[c] ? `${c} ranks ${ranks[c]} of ${n}` : `${c} is unranked (thin data)`);
  if (!rankOk) reasons.push(`${rk(b)}, ${rk(q)}: not a top-${RULES.rankTop} vs bottom-${RULES.rankTop} pair`);
  if (!covOk) reasons.push(`coverage ${r2(p.coverage)} under ${RULES.minCoverage}`);
  const call = side && rankOk && covOk ? side : 'NO VIEW';
  let crowd = null, sizeMult = 1;
  if (call !== 'NO VIEW') {
    const [lo, hi] = RULES.crowdPct, longC = call === 'LONG' ? b : q, shortC = call === 'LONG' ? q : b;
    if (fin(crowdPct[longC]) && crowdPct[longC] >= hi) crowd = `speculators extremely long ${longC} (${crowdPct[longC]}th pct): with the crowd`;
    else if (fin(crowdPct[shortC]) && crowdPct[shortC] <= lo) crowd = `speculators extremely short ${shortC} (${crowdPct[shortC]}th pct): with the crowd`;
    if (crowd) sizeMult = RULES.crowdSize;
  }
  const stopPct = fin(sigmaPct) ? RULES.stopK * sigmaPct : null;
  return { call, reasons, gates, crowd, sizeMult: call === 'NO VIEW' ? null : sizeMult,
    sigmaDailyPct: r3(sigmaPct), stopPct: r3(stopPct), notionalPctOfEquity: call !== 'NO VIEW' && stopPct ? r2(RULES.riskPct / stopPct * 100 * sizeMult) : null,
    exit: `close when the bias flips: |score| falls inside ${RULES.exit} or the rank gate fails (re-checked through the day); or price moves ${RULES.stopK} x the day's sigma against. No time stop: held while the bias holds` };
}

/** The core store. inputs = { fundamental, cbPricing, taylor, factors, cot, riskState, vol } (envelopes / payloads as their routes serve them). */
export function coreStore(inputs = {}, now = Date.now()) {
  const readings = Object.fromEntries(INPUTS.map(i => { try { return [i.key, i.read(inputs)]; } catch { return [i.key, { raw: {}, z: Object.fromEntries(CCYS.map(c => [c, null])), at: {}, unit: '' }]; } }));
  const comp = composite(readings);
  // ranked: only currencies with enough of the direction weight present (a thin read must not push another currency out of the top or bottom group)
  const order = CCYS.filter(c => fin(comp[c].score) && comp[c].coverage >= RULES.minCoverage).sort((a, b) => comp[b].score - comp[a].score);
  const ranks = Object.fromEntries(CCYS.map(c => [c, order.indexOf(c) >= 0 ? order.indexOf(c) + 1 : null]));
  const crowdPct = readings.crowd.raw, instr = inputs.vol?.data?.instruments ?? {};
  const qItems = {};

  const currencies = {};
  for (const c of CCYS) {
    const x = comp[c];
    currencies[c] = { ccy: c, score: r3(x.score), rank: ranks[c], coverage: r3(x.coverage), missing: x.missing,
      inputs: Object.fromEntries(INPUTS.map(i => [i.key, { raw: fin(readings[i.key].raw[c]) ? r3(readings[i.key].raw[c]) : null, z: r3(readings[i.key].z[c]),
        contrib: i.weighted && fin(x.contrib[i.key]) ? r3(x.contrib[i.key]) : (i.weighted ? null : 0), asOf: readings[i.key].at[c] ?? null }])) };
    const zs = INPUTS.map(i => readings[i.key].z[c]).filter(fin);
    qItems[`ccy:${c}`] = Q.item([
      Q.rule('coverage', x.coverage >= RULES.minCoverage, 'warn', `coverage ${r2(x.coverage)} (missing: ${x.missing.join(', ') || 'none'})`),
      Q.rule('z', zs.every(z => Math.abs(z) <= RULES.zClip + 1e-9), 'fail', 'a z outside the clip'),
    ]);
  }

  const pairs = {};
  for (const k of PAIRS) {
    const base = k.slice(0, 3), quote = k.slice(3), sb = comp[base].score, sq = comp[quote].score;
    const score = fin(sb) && fin(sq) ? sb - sq : null;
    const contribs = Object.fromEntries(INPUTS.filter(i => i.weighted).map(i => { const a = comp[base].contrib[i.key], b = comp[quote].contrib[i.key];
      return [i.key, fin(a) || fin(b) ? r3((fin(a) ? a : 0) - (fin(b) ? b : 0)) : null]; }));
    const p = { pair: k, base, quote, score: r3(score), coverage: r3(Math.min(comp[base].coverage, comp[quote].coverage)), contribs };
    const sig = num(instr[k]?.ladder?.sigma_daily_pct);
    p.read = readLabel(score);
    p.decision = decide({ ...p, score }, ranks, crowdPct, fin(sig) ? sig : null);
    const sumC = Object.values(contribs).filter(fin).reduce((s, v) => s + v, 0);
    qItems[`pair:${k}`] = Q.item([fin(score) ? Q.arithmetic('pair', r3(sumC), r3(score), { tol: 0.01, what: 'sum of input pushes vs base minus quote' }) : null]);
    pairs[k] = p;
  }

  // sources and their schedules
  const src = [
    ['fundamental-core', 'Macro scorecard pillars (core L2)', inputs.fundamental?.asOf, 45, false],
    ['cb-pricing', 'Central-bank pricing (core L1)', inputs.cbPricing?.asOf, 1, true],
    ['taylor-board', 'Taylor rule board (L3)', inputs.taylor?.fetchedAt, 2, false],
    ['fx-factors', 'Factor scorecard (L3)', inputs.factors?.at, 2, false],
    ['cot', 'COT positioning (core L1)', inputs.cot?.data?.release ?? inputs.cot?.asOf, 7, false],
    ['risk-state', 'Risk state (core L1)', inputs.riskState?.asOf, 1, true],
    ['vol-forecast', 'Vol forecast ladder (core L1)', inputs.vol?.data?.computedAt ?? inputs.vol?.asOf, 1, true],
  ];
  const sources = [], stale = [];
  for (const [id, label, at, cadenceDays, market] of src) {
    const t = ms(at);
    sources.push({ id, label, asOf: iso(t), ageH: fin(t) ? Math.round((now - t) / 36e5) : null });
    const it = Q.item([at ? Q.onSchedule('source', { last: at, cadenceDays, market, label }, now) : Q.res('source', 'warn', 'not held'), Q.notFuture('future', at, now)]);
    qItems[`src:${id}`] = it;
    if (it.status !== 'pass') stale.push(`${label}: ${it.issues.map(x => x.why).join('; ')}`);
  }
  const book = PAIRS.map(k => pairs[k]).filter(p => p.decision.call !== 'NO VIEW').sort((a, b) => Math.abs(b.score) - Math.abs(a.score))
    .map(p => ({ pair: p.pair, call: p.decision.call, score: p.score, sizeMult: p.decision.sizeMult, stopPct: p.decision.stopPct }));
  const times = sources.map(s => ms(s.asOf)).filter(fin);
  const ok = order.length >= 5;
  const unranked = CCYS.filter(c => !order.includes(c));

  return envelope(DATASET, {
    ok, version: VERSION, builtAt: new Date(now).toISOString(), asOf: times.length ? iso(Math.max(...times)) : null,
    stale: stale.length > 0, staleWhy: stale.length ? stale.join(' | ') : null, sources, quality: Q.summarise(qItems, { now }),
    notes: [
      'SHADOW. Weights are frozen priors (structural 0.30, monetary 0.25, policy gap 0.20, news 0.15), not fitted: no input has a forward record at a swing horizon. Not a trade signal.',
      'Cross-sectional: every input is ranked across the eight currencies, so a pair is base strength minus quote strength and the dollar\'s own swing cancels.',
      'Positioning, risk and price carry no direction weight (tested with no direction edge, or size-only); they are shown and set size and stops.',
      'No forward record is kept yet: the midnight issue and its ledger are the next step.',
    ],
    data: {
      layers: LAYERS, rules: RULES, evidence: EVIDENCE,
      inputs: INPUTS.map(({ key, layer, label, source, evidence, weighted, what }) => ({ key, layer, label, source, evidence, weighted, what, unit: readings[key].unit })),
      ranking: order, unranked, currencies, pairs, book,
      riskState: { direction: inputs.riskState?.data?.direction ?? null, score: fin(num(inputs.riskState?.data?.score)) ? num(inputs.riskState.data.score) : null },
    },
  });
}
