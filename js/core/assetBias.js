// js/core/assetBias.js: CORE BRAIN, layer 4 (decision rules). Dataset: ASSET-BIAS, one bias per market with the layers behind it, the state price is
// in, the economies it reads, and what changed.
//
// WHY THIS FILE EXISTS (owner, 2026-12-19: "build the best one from the parts of the others but every asset needs a bias"; "understanding of the
// regime of an asset and when that changes"). The desk had the parts on separate pages: the swing book's evidence-weighted score per market, the
// swing-bias currency layers behind every FX score, a US-only growth x inflation quadrant, and no read at all of the state price is in or of when
// a regime changes. This file joins them into one answer per market.
//
// ONE TRUE ANALYSIS: the direction score IS the swing book's score (js/core/swingBook.js, frozen, forward-recorded since 2026-12-06). Nothing is
// re-weighted or re-fitted here: every candidate direction input on this desk has been tested, and fitted weights lost to equal weights out of
// sample (swing-blend-test2-improves, NULL), so a new set of weights would be a new untested claim. What this file adds:
//   - A BIAS FOR EVERY MARKET: BULLISH / BEARISH / NEUTRAL with a strength (STRONG, FIRM, LEAN), read from the score by fixed bands. The swing
//     book's trade call (LONG / SHORT / FLAT, with its confidence) is carried beside it unchanged: a bias is a read, a call is a trade.
//   - THE AUDIT: every input's vote grouped into seven layers (macro and value, rates and policy, data surprises, dollar, risk and credit,
//     positioning, price action), each with its weight and its contribution. For FX the swing book's one "slow" vote is split back into the
//     swing-bias inputs that made it. The layer contributions add up to the score (checked).
//   - THE ECONOMIES: the growth x inflation state of the economies the market reads (country-regime, L3): base and quote for FX, home for an
//     index, the dollar for metals and energy. Context: it casts no vote (the quadrant tilt is UNDERPOWERED on this desk).
//   - THE PRICE STATE: trend (UP / DOWN / RANGE), volatility (QUIET / NORMAL / LOUD) and a break detector, from daily closes, each with the date
//     it started. Description: it casts no vote (FX trend is tested-null here; the swing book already holds price trend as a small vote where
//     it is unproven, not null).
//   - WHAT CHANGED: the bias flipping against the stored midnight snapshots, the trend or volatility state changing, a break alarm, a series
//     quadrant in its first month.
//
// SHADOW. Not a trade signal. The bias labels have no forward record of their own: the swing book's record is the record of the score.
// The price-state cut-offs and the break detector are textbook defaults frozen before any outcome was looked at; none is tested as a predictor.
//
// core-ab-2 (owner 2026-12-22: this chain, swing bias -> swing book -> asset bias, is kept as the site's ONE bias system). Additive: every core-ab-1
// field is unchanged, and no label, band or number moves.
//   - THE EVIDENCE GRADE ON THE LABEL: each market carries evidence { tag, text }. V = at least one validated input is firing on the side of the
//     bias (after the swing book's stale gate, core-swingbook-5: a vote not cast on old yield data does not count). U = the bias rests only on
//     unproven or held-untested inputs. '-' = NEUTRAL or NO DATA. text is one plain sentence; a validated rule's hit rate is quoted from its
//     Evidence Book entry (VALIDATED_RULES, checked against js/deskEvidence.js in the test), never from a number made here.
//   - data.summary counts the markets by grade (validated / untested / noView), and data.swingBookVersion names the swing book version read.
//   - A validated input the swing book suppressed for old data rides through the layers (suppressed, staleDays) and is named in the evidence text.
// Stored intraday reads (asset_bias_rev_*) keep the version that wrote them and, from core-ab-2, the swing book version of their midnight snapshot.
//
// Reads (in process): swing-book and swing-bias (L4), country-regime (L3), the swing book's daily bars, its stored midnight snapshots.
// Pure: no fetch, no clock (now and today are passed in). Tested in js/core/assetBias.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';
import { RULES as SB_RULES } from './swingBook.js';
import { LAYERS as SWB_LAYERS, INPUTS as SWB_INPUTS } from './swingBias.js';

export const DATASET = 'asset-bias', VERSION = 'core-ab-2';
/** Every version this module has issued (oldest first). core-ab-2 adds fields only: a core-ab-1 reader finds every field it read, unchanged. */
export const VERSIONS = ['core-ab-1', 'core-ab-2'];

/**
 * The validated direction rules, by swing-book input key, worded from their Evidence Book entry (js/deskEvidence.js; assetBias.test.mjs checks the
 * hit rate and the sample against the entry, and against js/core/macroOutlook.js RULE_EVIDENCE). The entry: hit 53.1% on 5,235 calls 2005-2015;
 * the same rule on 2023-26 failed the multiple-test correction and its 2016-22 fit period was about flat, so the later years are not a confirmation;
 * "never present it as a trade signal yet".
 */
export const VALIDATED_RULES = {
  gapShock5: { name: '2y yield-gap shock', hit: 0.531, hitText: '53.1%', sample: 'FX 2005-15', later: 'later years not confirmed', evidenceId: 'macro-input-horizon-map-confirm-F5-h3' },
};
const NOT_SIGNAL = 'Not a trade signal.';
const ruleText = i => { const k = String(i.key), r = VALIDATED_RULES[k]; return r ? `${r.name}, ${r.hitText} out of sample (${r.sample}; ${r.later})` : String(i.label ?? k); };
const ruleName = i => VALIDATED_RULES[String(i.key)]?.name ?? String(i.label ?? i.key);

/**
 * The evidence grade behind a market's bias, from its layers (layersFor) and its bias (biasOf). Returns { tag 'V'|'U'|'-', text, validated[],
 * against[], suppressed[] }: validated = the validated input keys firing on the bias's side; against = those firing the other way; suppressed = the
 * validated inputs the swing book did not cast on old data ([{ key, staleDays }]).
 */
export function evidenceOf(b, layers) {
  const ins = (layers ?? []).flatMap(l => l.inputs ?? []), dir = b?.bias === 'BULLISH' ? 1 : b?.bias === 'BEARISH' ? -1 : 0;
  const firing = ins.filter(i => i.evidence === 'V' && i.firing && num(i.push)), sup = ins.filter(i => i.suppressed);
  const withB = dir ? firing.filter(i => Math.sign(i.push) === dir) : [], against = dir ? firing.filter(i => Math.sign(i.push) === -dir) : [];
  const supText = sup.length ? ` ${sup.map(ruleName).join(' and ')} not counted: ${sup.some(i => /^gapShock/.test(String(i.key))) ? 'yield ' : ''}data ${Math.max(...sup.map(i => (fin(i.staleDays) ? i.staleDays : 0))) || 'several'} business days old.` : '';
  const extra = { validated: withB.map(i => i.key), against: against.map(i => i.key), suppressed: sup.map(i => ({ key: i.key, staleDays: i.staleDays ?? null })) };
  if (!dir) return { tag: '-', text: `${b?.bias === 'NO DATA' ? 'No view: no recent price data.' : 'No view.'}${supText}`, ...extra };
  if (withB.length) return { tag: 'V', text: `Validated rule firing: ${withB.map(ruleText).join(' and ')}. ${NOT_SIGNAL}`, ...extra };
  if (against.length) return { tag: 'U', text: `Lean from untested inputs only: no measured edge. A validated rule (${against.map(ruleName).join(', ')}) is firing the other way.${supText}`, ...extra };
  return { tag: 'U', text: `Lean from untested inputs only: no measured edge.${supText}`, ...extra };
}

/** The layers, slow to fast. A layer's weight on a market is the sum of the largest vote each of its inputs can cast there (by evidence grade). */
export const LAYERS = [
  { id: 'macro', name: 'Macro and value', clock: 'monthly', what: 'scorecard pillars, real exchange rate, external balance' },
  { id: 'rates', name: 'Rates and policy', clock: 'daily', what: 'carry, the priced path, the policy gap, 2y-gap shocks, US 2y, real yields, breakevens' },
  { id: 'news', name: 'Data surprises', clock: 'on releases', what: 'actual against consensus, decayed' },
  { id: 'dollar', name: 'Dollar', clock: 'daily', what: 'the dollar index change' },
  { id: 'risk', name: 'Risk and credit', clock: 'daily', what: 'VIX, its term structure, high-yield spreads, safe-haven demand' },
  { id: 'positioning', name: 'Positioning', clock: 'weekly', what: 'COT speculators (shown only: no out-of-sample gain)' },
  { id: 'price', name: 'Price action', clock: 'daily', what: 'price trend and currency strength (a small vote only where unproven, none where tested-null)' },
];
const SLOW_LAYER = { S: 'macro', M: 'rates', P: 'rates', N: 'news' };
/** The layer a swing-book input key belongs to (null = unmapped: a quality fail, so a new input cannot hide). */
export function layerOf(key) {
  const k = String(key);
  if (/^(gapShock|us2y|tips|bei)/.test(k)) return 'rates';
  if (k === 'usData') return 'news';
  if (/^dxy/.test(k)) return 'dollar';
  if (/^(vix|vxn|hy)/.test(k) || k === 'vixTerm' || k === 'riskOff') return 'risk';
  if (k === 'cot') return 'positioning';
  if (/^(mom|str)\d/.test(k)) return 'price';
  if (k.startsWith('slow:')) { const i = SWB_INPUTS.find(x => x.key === k.slice(5)); return i ? SLOW_LAYER[i.layer] ?? null : null; }
  return null;
}

/** Frozen cut-offs (descriptive; set before any outcome was looked at). */
export const RULES = {
  // the bias bands, in the swing book's score units
  lean: 0.15,      // one unproven input at full size (swing book wH)
  firm: SB_RULES.callLow,   // 0.35: where the swing book calls on small votes alone
  strong: 1.0,     // a validated input's full vote
  // price state
  trendWin: 63, trendEnter: 1.0, trendExit: 0.5,   // T = 63-day log return / (daily sd x sqrt(63)); UP at T >= 1, back to RANGE under 0.5
  volWin: 20, volLook: 250, volMin: 120, loud: [80, 70], quiet: [20, 30],   // 20-day sigma percentile in the last 250: [enter, leave]
  cusumK: 0.5, cusumH: 4,   // Page's CUSUM on daily moves in units of the prior day's 20-day sigma: allowance 0.5, alarm at 4
  recent: 3,       // sessions: a state change or alarm this recent is flagged as "changed"
  histMax: 60,     // stored midnight snapshots read for the bias history
  maxBarAgeDays: 5,
};

export const QUALITY = [
  { id: 'bars', what: `a daily bar within ${RULES.maxBarAgeDays} days of the snapshot`, warn: 'older or missing: no price state' },
  { id: 'sum', what: 'the layer contributions add up to the swing book score (0.02 rounding)', fail: 'they do not' },
  { id: 'mapped', what: 'every swing-book input sits in a layer', fail: 'an input has no layer (js/core/assetBias.js layerOf)' },
  { id: 'future', what: 'no bar dated on or after the snapshot date', fail: 'a bar dated on or after it' },
  { id: 'score', what: 'the market has a swing-book score', warn: 'none: the bias reads NO DATA' },
];

const fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null), r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const sd = xs => { if (xs.length < 2) return NaN; const m = xs.reduce((s, x) => s + x, 0) / xs.length; return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)); };

/** The bias for a score: { bias BULLISH|BEARISH|NEUTRAL|NO DATA, strength STRONG|FIRM|LEAN|null, label }. */
export function biasOf(s) {
  if (!fin(s)) return { bias: 'NO DATA', strength: null, label: 'NO DATA' };
  const a = Math.abs(s);
  if (a < RULES.lean) return { bias: 'NEUTRAL', strength: null, label: 'NEUTRAL' };
  const bias = s > 0 ? 'BULLISH' : 'BEARISH', strength = a >= RULES.strong ? 'STRONG' : a >= RULES.firm ? 'FIRM' : 'LEAN';
  return { bias, strength, label: strength === 'FIRM' ? bias : `${strength} ${bias}` };
}

/** The largest vote an input can cast (the swing book's rule): V a full vote past its threshold, U and H small votes, the rest none. */
const weightOf = i => (i.role && i.role !== 'direction' ? 0 : i.evidence === 'V' ? 1 : i.evidence === 'U' ? SB_RULES.wU : i.evidence === 'H' ? SB_RULES.wH : 0);

/**
 * The layers of one market from its swing-book row (and, for FX, the swing-bias pair that made the slow vote).
 * Returns { layers: [{ id, name, clock, contribution, weight, share, inputs[] }], total, unmapped[] }.
 */
export function layersFor(sbAsset, swbPair) {
  const rows = [], unmapped = [];
  for (const i of sbAsset?.inputs ?? []) {
    if (i.key === 'slow') {
      // split the one slow vote back into the swing-bias inputs behind it, pro rata to their push on the pair score
      const push = num(i.push) || 0, score = num(swbPair?.score), cs = swbPair?.contribs ?? {};
      const wLayers = SWB_LAYERS.filter(l => l.w > 0), wTot = wLayers.reduce((s, l) => s + l.w, 0);
      const parts = SWB_INPUTS.filter(x => x.weighted);
      const split = fin(score) && Math.abs(score) > 1e-9 && parts.some(x => fin(num(cs[x.key])));
      for (const x of parts) {
        const L = wLayers.find(l => l.id === x.layer), nIn = parts.filter(y => y.layer === x.layer).length;
        rows.push({ key: `slow:${x.key}`, label: x.label, evidence: x.evidence, clock: i.clock, z: null,
          push: split ? (fin(num(cs[x.key])) ? num(cs[x.key]) * push / score : 0) : 0,
          weight: L ? SB_RULES.wSlow * (L.w / wTot) / nIn : 0, asOf: i.asOf ?? null, firing: false, role: 'direction',
          note: fin(num(cs[x.key])) ? `pushes the pair score ${num(cs[x.key]) > 0 ? '+' : ''}${r2(num(cs[x.key]))} of ${r2(score)}` : 'not held for this pair' });
      }
      if (!split && push) rows.push({ key: 'slow:macro', label: `${i.label} (not split: swing-bias pair not held)`, evidence: i.evidence, clock: i.clock, z: null, push, weight: 0, asOf: i.asOf ?? null, firing: false, role: 'direction', note: i.note ?? null });
      continue;
    }
    rows.push({ key: i.key, label: i.label, evidence: i.evidence, clock: i.clock, z: i.z ?? null, push: num(i.push) || 0, weight: weightOf(i), asOf: i.asOf ?? null,
      firing: !!i.firing, shadowFiring: !!i.shadowFiring, threshold: i.threshold ?? null, role: i.role ?? null, note: i.note ?? null,
      ...(i.suppressed ? { suppressed: true } : {}), ...(i.staleDays !== undefined ? { staleDays: i.staleDays } : {}) });
  }
  const by = Object.fromEntries(LAYERS.map(l => [l.id, []]));
  for (const r of rows) { const id = layerOf(r.key); if (id && by[id]) by[id].push(r); else unmapped.push(r.key); }
  const wAll = rows.reduce((s, r) => s + r.weight, 0);
  const layers = LAYERS.map(l => { const ins = by[l.id], c = ins.reduce((s, r) => s + r.push, 0), w = ins.reduce((s, r) => s + r.weight, 0);
    return { id: l.id, name: l.name, clock: l.clock, contribution: r3(c), weight: r3(w), share: wAll > 0 ? r2(w / wAll) : 0,
      inputs: ins.map(r => ({ ...r, push: r3(r.push), weight: r3(r.weight) })) }; });
  return { layers, total: rows.reduce((s, r) => s + r.push, 0), unmapped };
}

/** Completed daily closes dated before `today`, ascending. */
function closesOf(bars, today) {
  return (bars ?? []).filter(b => b && fin(Number(b.c)) && Number(b.c) > 0 && b.complete !== false && String(b.date) < today)
    .map(b => ({ date: String(b.date).slice(0, 10), c: Number(b.c) })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
/** Walk a state series back to where the current state began: { state, since, days }. */
function runOf(states) {
  const last = states.at(-1); if (!last) return { state: null, since: null, days: null };
  let i = states.length - 1; while (i > 0 && states[i - 1].s === last.s) i--;
  return { state: last.s, since: states[i].date, days: states.length - i, previous: i > 0 ? states[i - 1].s : null, startsWithHistory: i === 0 };
}

/**
 * The state price is in, from daily closes (pure; exported for any market with bars, stocks included).
 *   trend  T = 63-day log return / (sd of those daily moves x sqrt(63)). UP when T >= 1, DOWN when T <= -1, back to RANGE inside +/-0.5.
 *   vol    the 20-day sigma's percentile in its last 250 values. LOUD at >= 80 (until < 70), QUIET at <= 20 (until > 30), else NORMAL.
 *   brk    Page's CUSUM on each day's move in units of the prior day's 20-day sigma (allowance 0.5, alarm at 4, reset after an alarm): a run of
 *          moves one way too large to be the usual noise. pressure = how close the larger side is to an alarm (0..1).
 */
export function priceState(bars, today) {
  const cl = closesOf(bars, today), n = cl.length;
  const out = { n, lastDate: cl.at(-1)?.date ?? null, lastClose: cl.at(-1)?.c ?? null, trend: null, vol: null, brk: null };
  if (n < RULES.trendWin + 2) return out;
  const r = [NaN]; for (let i = 1; i < n; i++) r.push(Math.log(cl[i].c / cl[i - 1].c));
  const sig = cl.map((_, i) => (i >= RULES.volWin ? sd(r.slice(i - RULES.volWin + 1, i + 1)) : NaN));
  // trend
  const tStates = []; let ts = 'RANGE', T = NaN;
  for (let i = RULES.trendWin; i < n; i++) {
    const s = sd(r.slice(i - RULES.trendWin + 1, i + 1)); T = s > 0 ? Math.log(cl[i].c / cl[i - RULES.trendWin].c) / (s * Math.sqrt(RULES.trendWin)) : NaN;
    if (fin(T)) { if (T >= RULES.trendEnter) ts = 'UP'; else if (T <= -RULES.trendEnter) ts = 'DOWN'; else if (Math.abs(T) < RULES.trendExit) ts = 'RANGE'; }
    tStates.push({ date: cl[i].date, s: ts });
  }
  const sma = k => (n >= k ? cl.slice(n - k).reduce((s, b) => s + b.c, 0) / k : NaN), s50 = sma(50);
  const ret = k => (n > k ? (cl[n - 1].c / cl[n - 1 - k].c - 1) * 100 : NaN);
  out.trend = { ...runOf(tStates), t: r2(T), ret21Pct: r2(ret(21)), ret63Pct: r2(ret(63)), vsSma50Pct: fin(s50) ? r2((cl[n - 1].c / s50 - 1) * 100) : null };
  // volatility
  const vStates = []; let vs = 'NORMAL', pct = NaN;
  for (let i = RULES.volWin; i < n; i++) {
    const h = sig.slice(Math.max(RULES.volWin, i - RULES.volLook + 1), i + 1).filter(fin);
    if (h.length < RULES.volMin) continue;
    pct = h.filter(x => x <= sig[i]).length / h.length * 100;
    if (pct >= RULES.loud[0]) vs = 'LOUD'; else if (pct <= RULES.quiet[0]) vs = 'QUIET';
    else if ((vs === 'LOUD' && pct < RULES.loud[1]) || (vs === 'QUIET' && pct > RULES.quiet[1])) vs = 'NORMAL';
    vStates.push({ date: cl[i].date, s: vs });
  }
  out.vol = vStates.length ? { ...runOf(vStates), pct: Math.round(pct), sigma20Pct: r3(sig[n - 1] * 100) } : { state: null, since: null, days: null, pct: null, sigma20Pct: r3(sig[n - 1] * 100) };
  // break detector
  let up = 0, dn = 0, lastAlarm = null;
  for (let i = RULES.volWin + 1; i < n; i++) {
    if (!(sig[i - 1] > 0)) continue;
    const x = r[i] / sig[i - 1]; up = Math.max(0, up + x - RULES.cusumK); dn = Math.max(0, dn - x - RULES.cusumK);
    if (up >= RULES.cusumH || dn >= RULES.cusumH) { lastAlarm = { date: cl[i].date, side: up >= RULES.cusumH ? 'UP' : 'DOWN', index: i }; up = 0; dn = 0; }
  }
  out.brk = { pressure: r2(Math.min(1, Math.max(up, dn) / RULES.cusumH)), side: up > dn ? 'UP' : dn > up ? 'DOWN' : null,
    lastAlarm: lastAlarm ? { date: lastAlarm.date, side: lastAlarm.side, sessionsAgo: n - 1 - lastAlarm.index } : null };
  return out;
}

/** The bias run from stored midnight scores ([{date, score}], ascending, before today) plus today's score. */
export function biasHistory(past, today, score) {
  const rows = [...(past ?? []).filter(p => p && p.date < today && fin(num(p.score))).map(p => ({ date: p.date, score: num(p.score) })), ...(fin(score) ? [{ date: today, score }] : [])]
    .sort((a, b) => (a.date < b.date ? -1 : 1)).map(p => ({ date: p.date, score: r3(p.score), bias: biasOf(p.score).bias }));
  if (!rows.length) return { since: null, snapshots: 0, previous: null, flips: 0, prevScore: null, change1: null, recordFrom: null, series: [] };
  const run = runOf(rows.map(x => ({ date: x.date, s: x.bias })));
  let flips = 0; for (let i = 1; i < rows.length; i++) if (rows[i].bias !== rows[i - 1].bias) flips++;
  const prev = rows.length > 1 ? rows.at(-2) : null;
  return { since: run.since, snapshots: run.days, previous: run.previous, startsWithHistory: run.startsWithHistory, flips, prevScore: prev?.score ?? null,
    change1: prev && fin(score) ? r3(score - prev.score) : null, recordFrom: rows[0].date, series: rows.slice(-20) };
}

const HOME = { US500: 'USD', NAS100: 'USD', US30: 'USD', US2000: 'USD', DE40: 'EUR', UK100: 'GBP', JP225: 'JPY' };
/** The economies a market reads: [{ ccy, role }]. */
export function economiesFor(a) {
  if (a.cls === 'FX') return [{ ccy: a.asset.slice(0, 3), role: 'base' }, { ccy: a.asset.slice(3), role: 'quote' }];
  if (a.cls === 'IDX') return [{ ccy: HOME[a.asset] ?? 'USD', role: 'home' }];
  return [{ ccy: 'USD', role: 'priced in' }];
}

function macroFor(a, cr) {
  const E = cr?.data?.economies ?? {}, list = economiesFor(a).map(x => { const e = E[x.ccy];
    return { ccy: x.ccy, role: x.role, name: e?.name ?? x.ccy, label: e?.label ?? null, clear: e?.clear ?? false, quadrant: e?.quadrant ?? null, lean: e?.lean ?? null,
      growth: e?.growth ?? null, inflation: e?.inflation ?? null, policy: e?.policy ?? null, series: e?.series ?? null, line: e?.line ?? `${x.ccy}: no read`, note: e?.note ?? null }; });
  let read = list.map(x => x.line).join(' | ');
  if (a.cls === 'FX' && fin(list[0].growth) && fin(list[1].growth)) {
    const g = list[0].growth - list[1].growth, inf = fin(list[0].inflation) && fin(list[1].inflation) ? list[0].inflation - list[1].inflation : NaN;
    const w = (d, hi, lo) => (Math.abs(d) < 0.15 ? 'level' : d > 0 ? hi : lo);
    read = `${list[0].ccy} against ${list[1].ccy}: growth ${w(g, 'firmer', 'weaker')} (${g > 0 ? '+' : ''}${r2(g)})${fin(inf) ? `, inflation ${w(inf, 'hotter', 'softer')} (${inf > 0 ? '+' : ''}${r2(inf)})` : ''}`
      + `${list[0].policy && list[1].policy ? `; priced 12-month path ${list[0].policy.bp12m - list[1].policy.bp12m > 0 ? '+' : ''}${list[0].policy.bp12m - list[1].policy.bp12m} bp (${list[0].ccy} minus ${list[1].ccy})` : ''}`;
    return { economies: list, read, gap: { growth: r2(g), inflation: r2(inf) }, weighted: false };
  }
  return { economies: list, read, gap: null, weighted: false };
}

/** What changed for one market: the items, newest first. */
function changesFor(hist, ps, macro, today) {
  const items = [];
  if (hist.snapshots === 1 && hist.previous) items.push({ kind: 'bias', date: today, text: `bias turned ${biasOf(hist.series.at(-1)?.score).label} (was ${hist.previous})` });
  const t = ps.trend, v = ps.vol, b = ps.brk;
  if (t?.state && fin(t.days) && t.days <= RULES.recent && t.previous) items.push({ kind: 'trend', date: t.since, text: `price trend turned ${t.state} (was ${t.previous})` });
  if (v?.state && fin(v.days) && v.days <= RULES.recent && v.previous) items.push({ kind: 'vol', date: v.since, text: `volatility turned ${v.state} (was ${v.previous})` });
  if (b?.lastAlarm && b.lastAlarm.sessionsAgo < RULES.recent) items.push({ kind: 'break', date: b.lastAlarm.date, text: `break alarm ${b.lastAlarm.side}: a run of moves too large for the usual noise` });
  for (const e of macro.economies) if (e.series?.months === 1 && e.series.previous) items.push({ kind: 'macro', date: e.series.since, text: `${e.ccy} series quadrant turned ${e.series.label ?? e.series.regime} this month (was ${e.series.previous})` });
  return items.sort((x, y) => (String(y.date) < String(x.date) ? -1 : 1));
}

/**
 * The core store. inputs = { swingBook, swingBias, countryRegime (envelopes), bars ({ sym: [{date, c, ...}] }, the swing book's daily bars),
 * history ([{ date, assets: { ASSET: { score } } }], stored swing-book midnight snapshots) }. today = the London date (YYYY-MM-DD).
 */
export function coreStore(inputs = {}, { now = Date.now(), today } = {}) {
  const sb = inputs.swingBook, A = sb?.data?.assets ?? {}, pairs = inputs.swingBias?.data?.pairs ?? {}, cr = inputs.countryRegime ?? null, bars = inputs.bars ?? {};
  const intra = inputs.intraday ?? null;   // today's newest intraday read (intradayRead output) or null
  const hist = (inputs.history ?? []).filter(h => h && h.date && h.date < today).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-RULES.histMax);
  const assets = {}, qItems = {}, changes = [];
  for (const a of Object.values(A)) {
    const score = num(a.score), b = a.lastDate == null ? { bias: 'NO DATA', strength: null, label: 'NO DATA' } : biasOf(score);
    const L = layersFor(a, a.cls === 'FX' ? pairs[a.asset] : null);
    const ps = priceState(bars[a.sym], today), macro = macroFor(a, cr);
    const h = biasHistory(hist.map(s => ({ date: s.date, score: s.assets?.[a.asset]?.score })), today, a.lastDate == null ? NaN : score);
    const ch = changesFor(h, ps, macro, today);
    const top = [...L.layers].filter(l => l.contribution).sort((x, y) => Math.abs(y.contribution) - Math.abs(x.contribution));
    const dir = Math.sign(score) || 0;
    const forL = top.filter(l => Math.sign(l.contribution) === dir).map(l => l.name), againstL = top.filter(l => Math.sign(l.contribution) === -dir).map(l => l.name);
    const why = b.bias === 'NO DATA' ? 'no recent price bars'
      : b.bias === 'NEUTRAL' ? `no layer leans far enough either way${top.length ? ` (largest: ${top[0].name} ${top[0].contribution > 0 ? '+' : ''}${top[0].contribution})` : ''}`
        : `${forL.slice(0, 2).join(' and ') || 'the weighted inputs'} lean ${b.bias.toLowerCase()}${againstL.length ? `; ${againstL.slice(0, 2).join(' and ')} against` : ''}`;
    assets[a.asset] = {
      asset: a.asset, label: a.label, cls: a.cls, sym: a.sym,
      bias: b.bias, strength: b.strength, read: b.label, score: r3(score), why, evidence: evidenceOf(b, L.layers),
      call: { side: a.call, confidence: a.confidence ?? null, hold: a.hold ?? null, watchOnly: !!a.watchOnly, why: a.why ?? null },
      layers: L.layers, macro, price: ps,
      history: h, changed: ch.some(c => c.kind !== 'macro'), changes: ch,   // a macro change belongs to the economy: listed once on the board, not a flag on every market that reads it
      intraday: intra?.rows?.[a.asset] ? { slot: intra.slot, at: intra.at, ...intra.rows[a.asset] } : null,
      lastClose: a.lastClose ?? ps.lastClose, lastDate: a.lastDate ?? ps.lastDate, sigmaDailyPct: a.sigmaDailyPct ?? null, eventRisk: a.eventRisk ?? [],
    };
    for (const c of ch) if (c.kind !== 'macro') changes.push({ asset: a.asset, label: a.label, cls: a.cls, ...c });
    const age = ps.lastDate ? (Date.parse(today) - Date.parse(ps.lastDate)) / 864e5 : null;
    qItems[a.asset] = Q.item([
      Q.rule('bars', age != null && age <= RULES.maxBarAgeDays, 'warn', ps.lastDate ? `last bar ${ps.lastDate}` : 'no price bars'),
      fin(score) ? Q.arithmetic('sum', r3(L.total), r3(score), { tol: 0.02, what: 'layer contributions against the swing book score' }) : Q.res('score', 'warn', 'no swing-book score'),
      Q.rule('mapped', !L.unmapped.length, 'fail', `no layer for: ${L.unmapped.join(', ')}`),
      Q.rule('future', !(bars[a.sym] ?? []).length || !ps.lastDate || ps.lastDate < today, 'fail', 'a bar dated on or after the snapshot date'),
    ]);
  }
  // an economy's series quadrant in its first month: one board item per economy
  for (const e of Object.values(cr?.data?.economies ?? {})) if (e.series?.months === 1 && e.series.previous)
    changes.push({ asset: null, label: e.name, cls: 'ECONOMY', kind: 'macro', date: e.series.since, text: `series quadrant turned ${e.series.label ?? e.series.regime} this month (was ${e.series.previous})` });
  const list = Object.values(assets), order = { BULLISH: 0, NEUTRAL: 1, BEARISH: 2, 'NO DATA': 3 };
  const ranking = [...list].sort((x, y) => (order[x.bias] - order[y.bias]) || (y.score ?? 0) - (x.score ?? 0))
    .map(x => ({ asset: x.asset, label: x.label, cls: x.cls, bias: x.bias, strength: x.strength, read: x.read, score: x.score, evidence: x.evidence.tag, call: x.call.side, confidence: x.call.confidence,
      trend: x.price.trend?.state ?? null, vol: x.price.vol?.state ?? null, since: x.history.since, changed: x.changed,
      withSigma: x.intraday?.withSigma ?? null, watch: x.intraday?.watch?.length ?? 0, shadow: x.intraday?.shadow?.bias ?? null }));
  const count = k => list.filter(x => x.bias === k).length, grade = k => list.filter(x => x.evidence.tag === k).length;
  const src = [['swing-book', 'Swing book score and inputs (core L4)', sb?.asOf], ['swing-bias', 'FX slow layers (core L4)', inputs.swingBias?.asOf],
    ['country-regime', 'Economies (core L3)', cr?.asOf], ['oanda-d1', 'Daily bars (OANDA D1)', list.map(x => x.price.lastDate).filter(Boolean).sort().at(-1)],
    ['snapshots', 'Stored midnight snapshots (bias history)', hist.at(-1)?.date]];
  const sources = src.map(([id, label, at]) => { const t = Date.parse(String(at ?? '')); return { id, label, asOf: fin(t) ? new Date(t).toISOString() : null, ageH: fin(t) ? Math.round((now - t) / 36e5) : null }; });
  const missing = sources.filter(s => !s.asOf && s.id !== 'snapshots').map(s => s.label), times = sources.map(s => Date.parse(s.asOf)).filter(fin);
  return envelope(DATASET, {
    ok: list.some(x => x.bias !== 'NO DATA'), version: VERSION, builtAt: new Date(now).toISOString(), asOf: times.length ? new Date(Math.max(...times)).toISOString() : null,
    stale: missing.length > 0 || !!sb?.stale, staleWhy: [missing.length ? `not held: ${missing.join(', ')}` : null, sb?.stale ? `swing book: ${sb.staleWhy}` : null].filter(Boolean).join('; ') || null,
    sources, quality: Q.summarise(qItems, { now }),
    notes: [
      'SHADOW. A bias is a read, not a trade: BULLISH / BEARISH / NEUTRAL is the swing book score against fixed bands (lean 0.15, firm 0.35, strong 1.0). The swing book trade call is carried beside it, unchanged.',
      'The score is the swing book\'s (frozen, forward-recorded). Nothing is re-weighted here: the bias engine\'s labels did not beat the base rate at 1-20 days (bias-engine-backtest, UNDERPOWERED; +3 pp on FX at 5 days ruled out) and fitted weights lost to equal weights out of sample (swing-blend-test2-improves, NULL).',
      'Layer weight = the largest vote the layer\'s inputs can cast on that market: a validated input a full vote past its tested threshold, unproven 0.25, held-untested 0.15, tested-null and shadow inputs none. Contributions add up to the score.',
      'Economies (growth x inflation, policy path) are context with no vote: the quadrant tilt is UNDERPOWERED on this desk. Germany reads the euro area.',
      'Price state (trend, volatility, break alarm) is description with no vote. Its cut-offs are textbook defaults, frozen, and not tested as predictors.',
      'Intraday (06:00, 08:00, 14:30, 21:00 London): the move since midnight, watch flags (a move of 1.5 daily sigma against the bias; high-impact releases since midnight) and a SHADOW re-read of the score with the live price. None of these changes the bias, and none is tested. The record grades the midnight bias over the day against a same-mix benchmark.',
      `Evidence grade: V = a validated rule is firing on the side of the bias (today the only one is the 2y yield-gap shock, FX pairs between USD, EUR, GBP, JPY, AUD and CAD; a vote the swing book did not cast on old yield data does not count); U = untested inputs only, no measured edge; - = no view. Tonight: ${grade('V')} V, ${grade('U')} U, ${grade('-')} no view.`,
      `Bias history comes from the stored midnight snapshots (${hist.length} held${hist.length ? `, from ${hist[0].date}` : ''}): "since" cannot go back further than the first one.`,
    ],
    data: { today, swingBookVersion: sb?.version ?? null, summary: { markets: list.length, validated: grade('V'), untested: grade('U'), noView: grade('-'),
        suppressed: list.filter(x => x.evidence.suppressed.length).map(x => x.asset) },
      rules: RULES, layers: LAYERS, counts: { bullish: count('BULLISH'), bearish: count('BEARISH'), neutral: count('NEUTRAL'), noData: count('NO DATA'), changed: list.filter(x => x.changed).length },
      intradaySlot: intra?.slot ?? null, intradayAt: intra?.at ?? null, watchCount: list.filter(x => intra?.rows?.[x.asset]?.watch?.length).length,
      ranking, changes: changes.sort((x, y) => (String(y.date) < String(x.date) ? -1 : 1)), assets, snapshots: hist.length },
  });
}

// ── INTRADAY (owner 2026-12-20: "add the intraday watch flags and shadow re-read"; "track the price in OANDA at the read times and see if over the day
// the bias was right"). Four write-once reads a weekday (06:00, 08:00, 14:30, 21:00 London, the swing book's review times). Each read keeps, per market:
//   - the OANDA mid at the read, and the move since London midnight (the midnight anchor = the swing book snapshot's last close), in % and in daily sigma
//   - WATCH FLAGS (shown only, untested): a move against the midnight bias of RULES_INTRADAY.shockK sigma or more (the swing book's shock rule), and
//     high-impact releases for the market's currencies that printed since midnight
//   - a SHADOW RE-READ: the swing book score rebuilt with the live price as today's bar (price inputs move; yields and FRED do not, they publish a
//     day late). Never changes the bias: it is stored so its record can be scored.
// The record grades the MIDNIGHT bias on the move from midnight to each read and to the day's close, against a benchmark that has the same long/short
// mix on the same rows (so a day when everything rose does not count as skill), and grades each shadow flip on the move from the read to the close.

export const SLOTS = [[6, 0], [8, 0], [14, 30], [21, 0]];
export const slotKey = ([h, m]) => `${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}`;
export const RULES_INTRADAY = { shockK: 1.5, minDaysToJudge: 60 };
const CTRY = { US: 'USD', EU: 'EUR', EZ: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF' };
const dirOf = b => (b === 'BULLISH' ? 1 : b === 'BEARISH' ? -1 : 0);
/** The currencies whose releases move a market (FX: both legs; an index: home and the dollar; metals and energy: the dollar). */
export const eventCcysFor = a => (a.cls === 'FX' ? [a.asset.slice(0, 3), a.asset.slice(3)] : a.cls === 'IDX' ? [...new Set([HOME[a.asset] ?? 'USD', 'USD'])] : ['USD']);

/**
 * One intraday read (pure). snap = the swing book midnight snapshot data ({ today, assets }), shadow = the swing book data rebuilt with the live price
 * as today's bar (or null), live = { sym: mid }, events = event-calendar rows, midnightMs = London midnight of `date` in ms.
 * Returns { date, slot, at, rows: { ASSET: { sym, cls, label, bias, score, ref, refDate, px, movePct, moveSigma, withSigma, shadow, watch[] } } }.
 */
export function intradayRead({ snap, shadow = null, live = {}, events = [], date, slot, now = Date.now(), midnightMs }) {
  const rows = {};
  for (const a of Object.values(snap?.assets ?? {})) {
    const b = a.lastDate == null ? biasOf(NaN) : biasOf(num(a.score)), ref = num(a.lastClose), px = num(live[a.sym]), sig = num(a.sigmaDailyPct);
    const movePct = fin(ref) && fin(px) && ref > 0 ? (px / ref - 1) * 100 : NaN, moveSigma = fin(movePct) && sig > 0 ? movePct / sig : NaN, d = dirOf(b.bias);
    const watch = [];
    if (d && fin(moveSigma) && d * moveSigma <= -RULES_INTRADAY.shockK) watch.push({ kind: 'against', text: `moved ${r2(Math.abs(moveSigma))} daily sigma against the ${b.bias.toLowerCase()} bias since midnight` });
    const ccys = eventCcysFor(a);
    for (const e of events ?? []) {
      if (!e || String(e.impact).toLowerCase() !== 'high' || !fin(e.ms) || e.ms < midnightMs || e.ms > now) continue;
      const c = CTRY[e.country] ?? e.country; if (!ccys.includes(c)) continue;
      const printed = e.actual != null && String(e.actual).trim() !== '';
      watch.push({ kind: 'release', ccy: c, event: e.event, at: new Date(e.ms).toISOString(), actual: printed ? String(e.actual) : null, estimate: e.estimate ?? null,
        text: `${c} ${e.event}${printed ? `: ${e.actual}${e.estimate != null && e.estimate !== '' ? ` vs ${e.estimate} expected` : ''}` : ' (due; actual not held yet)'}` });
    }
    const sh = shadow?.assets?.[a.asset], ss = num(sh?.score), sb = fin(ss) ? biasOf(ss) : null;
    rows[a.asset] = { sym: a.sym, cls: a.cls, label: a.label, bias: b.bias, score: r3(num(a.score)), ref: fin(ref) ? ref : null, refDate: a.lastDate ?? null, sigmaPct: fin(sig) ? r3(sig) : null,
      px: fin(px) ? px : null, movePct: r3(movePct), moveSigma: r2(moveSigma), withSigma: d && fin(moveSigma) ? r2(d * moveSigma) : null,
      shadow: sb ? { score: r3(ss), bias: sb.bias, read: sb.label, flipped: sb.bias !== b.bias } : null, watch };
  }
  return { date, slot, at: new Date(now).toISOString(), version: VERSION, swingBookVersion: snap?.version ?? null, midnight: snap?.today ?? null, rows };
}

/** Wilson 95% interval for k of n. */
const wilson = (k, n) => { if (!n) return [null, null]; const z = 1.96, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [r3(c - h), r3(c + h)]; };

/**
 * Grade the midnight bias and the shadow flips (pure). days = [{ date, reads: { HHMM: intradayRead output }, close: { ASSET: day close } }].
 * The day close = the close of that London day's bar (the next midnight snapshot's last close for the asset), else the 21:00 read.
 * For each horizon (each read, and the close): hit = the move since midnight went the bias's way (neutral markets are left out). Benchmark = the hit
 * rate a caller with the same long/short mix would expect on the same rows: pLong x upShare + pShort x (1 - upShare), per day. Excess and its 95%
 * interval are taken across days (markets on one day move together, so days, not rows, are the sample).
 */
export function gradeRecord(days = []) {
  const horizons = [...SLOTS.map(slotKey), 'close'];
  const priceAt = (d, a, h) => (h === 'close' ? num(d.close?.[a]) : num(d.reads?.[h]?.rows?.[a]?.px));
  const anchor = d => { for (const h of SLOTS.map(slotKey)) if (d.reads?.[h]) return d.reads[h]; return null; };
  const out = {};
  for (const h of horizons) {
    let k = 0, n = 0, sumSig = 0, nSig = 0; const perDay = [];
    const byClass = {};
    for (const d of days) {
      const base = anchor(d); if (!base) continue;
      let dk = 0, dn = 0, up = 0, nL = 0;
      for (const [a, r] of Object.entries(base.rows ?? {})) {
        const dir = dirOf(r.bias), p = priceAt(d, a, h); if (!dir || !fin(p) || !fin(num(r.ref)) || r.ref <= 0) continue;
        const m = p / r.ref - 1; if (m === 0) continue;
        const hit = Math.sign(m) === dir; dn++; dk += hit; up += m > 0; nL += dir > 0;
        const sigma = num(r.sigmaPct); if (fin(sigma) && sigma > 0) { sumSig += dir * m * 100 / sigma; nSig++; }
        const c = byClass[r.cls] ??= { k: 0, n: 0 }; c.k += hit; c.n++;
      }
      if (!dn) continue;
      const u = up / dn, pL = nL / dn, b0 = pL * u + (1 - pL) * (1 - u);
      perDay.push({ date: d.date, hit: dk / dn, b0, n: dn }); k += dk; n += dn;
    }
    const ex = perDay.map(x => x.hit - x.b0), mEx = ex.length ? ex.reduce((s, x) => s + x, 0) / ex.length : NaN;
    const sEx = ex.length > 1 ? sd(ex) / Math.sqrt(ex.length) : NaN;
    const b0 = perDay.length ? perDay.reduce((s, x) => s + x.b0 * x.n, 0) / perDay.reduce((s, x) => s + x.n, 0) : NaN;
    out[h] = { horizon: h, days: perDay.length, calls: n, hits: k, hitRate: n ? r3(k / n) : null, hitCi: wilson(k, n), benchmark: r3(b0), excess: r3(mEx),
      excessCi: fin(sEx) ? [r3(mEx - 1.96 * sEx), r3(mEx + 1.96 * sEx)] : [null, null], meanWithSigma: nSig ? r3(sumSig / nSig) : null,
      byClass: Object.fromEntries(Object.entries(byClass).map(([c, v]) => [c, { calls: v.n, hitRate: r3(v.k / v.n) }])) };
  }
  // shadow flips: at a read where the shadow re-read disagrees with the midnight bias, who was right about the move from that read to the close?
  const flips = []; let fk = 0, fn = 0, mk = 0, mn = 0;
  for (const d of days) for (const h of SLOTS.map(slotKey)) {
    const rd = d.reads?.[h]; if (!rd) continue;
    for (const [a, r] of Object.entries(rd.rows ?? {})) {
      if (!r.shadow?.flipped || !fin(num(r.px))) continue;
      const pc = num(d.close?.[a]); if (!fin(pc) || pc === r.px) continue;
      const m = Math.sign(pc - r.px), sd2 = dirOf(r.shadow.bias), md = dirOf(r.bias);
      if (sd2) { fn++; fk += m === sd2; } if (md) { mn++; mk += m === md; }
      flips.push({ date: d.date, slot: h, asset: a, midnight: r.bias, shadow: r.shadow.bias, moveToClosePct: r3((pc / r.px - 1) * 100) });
    }
  }
  const nDays = new Set(days.filter(d => anchor(d)).map(d => d.date)).size;
  return { days: nDays, horizons: out, flips: { n: flips.length, shadowRight: fn ? r3(fk / fn) : null, shadowCalls: fn, midnightRight: mn ? r3(mk / mn) : null, midnightCalls: mn, recent: flips.slice(-40) },
    verdict: nDays < RULES_INTRADAY.minDaysToJudge ? `too few days to judge (${nDays} of the ${RULES_INTRADAY.minDaysToJudge} set before the first read); read it as a running count, not a result` : 'enough days for a first look: judge on the excess interval, not the hit rate' };
}

// ── Asset bias vs the desk's own call, on the same window (owner 2026-12-23: "track the desk bias for the same call time frame to see which is more
// situated vs daily price action"). The desk run's own rating (the Head's paper side, hidden from every screen since 2026-12-22, js/deskPublic.js) is
// published about 07:50 London, after midnight, so it cannot be graded from midnight. Both are therefore graded from the SAME starting read: the first
// read stored at or after the desk run finished (normally 08:00). From that read's price to each later read and to the day close, each system is
// scored on its own calls against its own same-mix benchmark (as gradeRecord), and on the markets where the two point opposite ways, who was right.
// Asset bias here is still the MIDNIGHT bias (it is not re-read at 08:00). Only totals leave this function: no day's desk side is shown, so the
// desk's paper record stays off the screens.
const DESK_DIR = { STRONG_LONG: 1, LONG: 1, FLAT: 0, NEUTRAL: 0, SHORT: -1, STRONG_SHORT: -1 };
/** A desk rating as +1 / 0 / -1, or null when it is not a rating. */
export const deskDirOf = r => (r != null && Object.prototype.hasOwnProperty.call(DESK_DIR, String(r).toUpperCase()) ? DESK_DIR[String(r).toUpperCase()] : null);
/**
 * Grade asset bias against the desk's own call (pure). days = [{ date, reads: { HHMM: { at, rows } }, close: { ASSET: px },
 * desk: { at: ms the run finished, calls: { ASSET: +1 | 0 | -1 } } | null }]. Returns { days, skipped, horizons: { HHMM | 'close': { asset, desk } },
 * disagree: { HHMM | 'close': { n, assetRight, deskRight } }, verdict }; each system cell has the fields of a gradeRecord horizon (without byClass).
 */
export function gradeVersus(days = []) {
  const keys = SLOTS.map(slotKey), horizons = [...keys, 'close'], cells = {}, dis = {}, skipped = { noDesk: 0, noRead: 0 }, starts = {}; let used = 0;
  const cell = () => ({ k: 0, n: 0, sumSig: 0, nSig: 0, perDay: [] });
  for (const h of horizons) { cells[h] = { asset: cell(), desk: cell() }; dis[h] = { n: 0, a: 0, d: 0 }; }
  for (const d of days) {
    const at = num(d.desk?.at);
    if (!d.desk?.calls || !fin(at)) { skipped.noDesk++; continue; }
    const start = keys.find(h => d.reads?.[h] && Date.parse(d.reads[h].at) >= at);
    if (!start) { skipped.noRead++; continue; }
    used++; starts[start] = (starts[start] ?? 0) + 1;
    const base = d.reads[start].rows ?? {};
    for (const h of horizons.slice(horizons.indexOf(start) + 1)) {
      const day = { asset: { k: 0, n: 0, up: 0, nL: 0 }, desk: { k: 0, n: 0, up: 0, nL: 0 } };
      for (const [a, r] of Object.entries(base)) {
        const p0 = num(r.px), p1 = h === 'close' ? num(d.close?.[a]) : num(d.reads?.[h]?.rows?.[a]?.px);
        if (!fin(p0) || !fin(p1) || p0 <= 0 || p1 === p0) continue;
        const m = p1 / p0 - 1, sigma = num(r.sigmaPct);
        const dirs = { asset: dirOf(r.bias), desk: num(d.desk.calls[a]) };
        for (const s of ['asset', 'desk']) {
          const dir = dirs[s]; if (!fin(dir) || !dir) continue;
          const x = day[s], c = cells[h][s]; x.n++; x.k += Math.sign(m) === dir; x.up += m > 0; x.nL += dir > 0;
          if (fin(sigma) && sigma > 0) { c.sumSig += dir * m * 100 / sigma; c.nSig++; }
        }
        if (dirs.asset && fin(dirs.desk) && dirs.desk && dirs.asset !== dirs.desk) { const q = dis[h]; q.n++; q.a += Math.sign(m) === dirs.asset; q.d += Math.sign(m) === dirs.desk; }
      }
      for (const s of ['asset', 'desk']) {
        const x = day[s]; if (!x.n) continue;
        const u = x.up / x.n, pL = x.nL / x.n, c = cells[h][s];
        c.perDay.push({ hit: x.k / x.n, b0: pL * u + (1 - pL) * (1 - u), n: x.n }); c.k += x.k; c.n += x.n;
      }
    }
  }
  const sum = c => {
    const ex = c.perDay.map(x => x.hit - x.b0), mEx = ex.length ? ex.reduce((s, x) => s + x, 0) / ex.length : NaN, sEx = ex.length > 1 ? sd(ex) / Math.sqrt(ex.length) : NaN;
    const w = c.perDay.reduce((s, x) => s + x.n, 0), b0 = w ? c.perDay.reduce((s, x) => s + x.b0 * x.n, 0) / w : NaN;
    return { days: c.perDay.length, calls: c.n, hits: c.k, hitRate: c.n ? r3(c.k / c.n) : null, hitCi: wilson(c.k, c.n), benchmark: r3(b0), excess: r3(mEx),
      excessCi: fin(sEx) ? [r3(mEx - 1.96 * sEx), r3(mEx + 1.96 * sEx)] : [null, null], meanWithSigma: c.nSig ? r3(c.sumSig / c.nSig) : null };
  };
  return { days: used, skipped, starts, horizons: Object.fromEntries(horizons.map(h => [h, { asset: sum(cells[h].asset), desk: sum(cells[h].desk) }])),
    disagree: Object.fromEntries(horizons.map(h => [h, { n: dis[h].n, assetRight: dis[h].n ? r3(dis[h].a / dis[h].n) : null, deskRight: dis[h].n ? r3(dis[h].d / dis[h].n) : null }])),
    verdict: used < RULES_INTRADAY.minDaysToJudge ? `too few days to judge (${used} of ${RULES_INTRADAY.minDaysToJudge}); a running count, not a result` : 'enough days for a first look: judge on the excess intervals, not the hit rates' };
}
