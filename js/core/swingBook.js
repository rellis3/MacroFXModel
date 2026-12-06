// js/core/swingBook.js: CORE BRAIN, layer 4 (decision rules). Dataset: SWING BOOK, the multi-asset midnight swing bias (FX, indices, metals, energy).
//
// WHY THIS FILE EXISTS (owner, 2026-12-06): "a fx, indices and metals bias engine which we can at midnight London trade on and be confident that it's
// using all the data we have, from slower shifting data like months and weekly, daily and even intraday up to right now, to make the best decision it
// can, like a hedge fund would." Scope and the research behind every weight: plans/SWING_ENGINE_BRIEF.md and plans/SWING_ENGINE_EVIDENCE_MAP.md.
//
// HOW IT DECIDES (frozen 2026-12-06, from the banked studies; owner chose "unproven inputs get a small vote, confidence capped"):
//   - Every asset reads its inputs on four clocks: MONTHLY (macro, value, policy gap via swing-bias), WEEKLY (COT, via swing-bias), DAILY (2y-gap shocks,
//     dollar, rates, breakevens, real yields, credit, price trend) and INTRADAY (the move since midnight, for the reviews).
//   - Each input has an evidence grade. V (validated out of sample) casts a full vote, but only past the threshold it was tested at. U (unproven) and
//     H (held, never tested) cast small votes. X (tested, no edge) casts none and is shown only.
//   - Confidence follows the evidence: HIGH = a V input fires and nothing weighted disagrees; MEDIUM = a V input fires with some disagreement;
//     LOW = no V input fires and the small votes add up past a band (half size). Otherwise FLAT. An asset with no V input can never be above LOW.
//   - Exit: the hold each V rule was tested at (FX 2y shock 3 sessions; dollar -> metals and rates -> energy 20), LOW calls 5, plus a 2.5-sigma stop.
//     swing-monitor-test3 (2005-19): exiting on a weakening daily bias did not beat the fixed hold, so the daily re-read is LIFECYCLE INFORMATION
//     (confirmed / strengthening / weakening / reversed) and a shadow exit flag, not the exit.
//
// SHADOW: a forward record starts with the first midnight snapshot (server.js keeps it). Pure: no fetch, no clock (now and today are passed in).
// Tested in js/core/swingBook.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'swing-book', VERSION = 'core-swingbook-1';

/** The universe. sym = the OANDA instrument; cls drives the input set. */
export const ASSETS = [
  ...['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURGBP', 'EURJPY', 'EURCHF', 'EURAUD', 'EURCAD', 'EURNZD', 'GBPJPY', 'GBPCHF',
    'GBPAUD', 'GBPCAD', 'GBPNZD', 'AUDJPY', 'AUDNZD', 'AUDCAD', 'AUDCHF', 'NZDJPY', 'NZDCAD', 'NZDCHF', 'CADJPY', 'CADCHF', 'CHFJPY']
    .map(p => ({ asset: p, label: `${p.slice(0, 3)}/${p.slice(3)}`, cls: 'FX', sym: `${p.slice(0, 3)}_${p.slice(3)}` })),
  { asset: 'US500', label: 'S&P 500', cls: 'IDX', sym: 'SPX500_USD' }, { asset: 'NAS100', label: 'Nasdaq 100', cls: 'IDX', sym: 'NAS100_USD' },
  { asset: 'US30', label: 'Dow 30', cls: 'IDX', sym: 'US30_USD' }, { asset: 'US2000', label: 'Russell 2000', cls: 'IDX', sym: 'US2000_USD' },
  { asset: 'DE40', label: 'DAX 40', cls: 'IDX', sym: 'DE30_EUR' }, { asset: 'UK100', label: 'FTSE 100', cls: 'IDX', sym: 'UK100_GBP' },
  { asset: 'JP225', label: 'Nikkei 225', cls: 'IDX', sym: 'JP225_USD' },
  { asset: 'XAUUSD', label: 'Gold', cls: 'METAL', sym: 'XAU_USD' }, { asset: 'XAGUSD', label: 'Silver', cls: 'METAL', sym: 'XAG_USD' },
  { asset: 'XPTUSD', label: 'Platinum', cls: 'METAL', sym: 'XPT_USD' },
  { asset: 'WTI', label: 'WTI crude', cls: 'ENERGY', sym: 'WTICO_USD' }, { asset: 'BRENT', label: 'Brent crude', cls: 'ENERGY', sym: 'BCO_USD' },
  { asset: 'NATGAS', label: 'Natural gas', cls: 'ENERGY', sym: 'NATGAS_USD' }, { asset: 'COPPER', label: 'Copper', cls: 'ENERGY', sym: 'XCU_USD' },
];
/** ICE dollar index weights (log DXY = sum w * log pair); the six legs are fetched as bars too. */
export const DXY_W = { EUR_USD: -0.576, USD_JPY: 0.136, GBP_USD: -0.119, USD_CAD: 0.091, USD_SEK: 0.042, USD_CHF: 0.036 };
/** The 2y yields with tested history (macro-input-horizon-map): the shock rule runs on pairs of these. */
export const Y2_CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'];

export const QUALITY = [
  { id: 'bars', what: 'each asset has a daily bar within 5 days of the snapshot', warn: 'older or missing (the asset reads FLAT on thin data)' },
  { id: 'future', what: 'no input dated on or after the snapshot date (point in time at London midnight)', fail: 'dated on or after it' },
];
export const EVIDENCE = { V: 'validated out of sample', U: 'unproven / underpowered', H: 'held, not tested', X: 'tested: no edge (shown only)' };
export const RULES = {
  wU: 0.25, wH: 0.15,     // small votes (owner 2026-12-06): push = w * clip(z / 2, -1, 1)
  wSlow: 0.25,            // the FX slow layers (swing-bias pair score, a U/H composite): push = wSlow * clip(score / 1, -1, 1)
  callV: 0.5,             // |S| to call when a V input fires (a lone V vote is 1.0)
  callLow: 0.35,          // |S| to call on small votes only (LOW confidence)
  agree: 0.1,             // the opposing small-vote total under which a V call is HIGH
  size: { HIGH: 1, MEDIUM: 0.75, LOW: 0.5 },
  holdLow: 5, stopK: 2.5, riskPct: 0.5, zMinObs: 60, zMaxObs: 250,
  move: 0.1,              // |change in S| that counts as strengthening / weakening
  shockK: 1.5,            // intraday review: a move against of 1.5 daily sigma since entry/midnight is a Clock B shock (shadow exit flag)
};

const fin = Number.isFinite;
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null), r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const clip = (v, a = 1) => Math.max(-a, Math.min(a, v));
const sd = xs => { const m = xs.reduce((s, x) => s + x, 0) / xs.length; return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)); };

/** Points dated before `today` (London date), ascending, finite. */
export function before(points, today) {
  return (points ?? []).filter(p => p && fin(Number(p.value)) && String(p.date) < today).map(p => ({ date: String(p.date).slice(0, 10), value: Number(p.value) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
/** w-observation change series of `vals`, and the latest change as a z against the previous changes' sd (>= zMinObs, <= zMaxObs; current excluded). */
export function changeZ(vals, w) {
  const ch = []; for (let i = w; i < vals.length; i++) ch.push(vals[i] - vals[i - w]);
  if (ch.length < RULES.zMinObs + 1) return { value: ch.at(-1) ?? null, z: null, n: ch.length };
  const hist = ch.slice(Math.max(0, ch.length - 1 - RULES.zMaxObs), -1), s = sd(hist);
  return { value: ch.at(-1), z: s > 0 ? ch.at(-1) / s : null, n: hist.length };
}
/** Completed daily closes (ascending) dated before today. bars: [{date, c, complete?}] */
const closes = (bars, today) => (bars ?? []).filter(b => b && fin(Number(b.c)) && Number(b.c) > 0 && b.complete !== false && String(b.date) < today)
  .sort((a, b) => (a.date < b.date ? -1 : 1));
/** 20-day sd of daily log moves, % (the stop ruler). */
function sigmaPct(cl) { if (cl.length < 21) return null; const r = []; for (let i = cl.length - 20; i < cl.length; i++) r.push(Math.log(cl[i].c / cl[i - 1].c)); return sd(r) * 100; }
function logChangeZ(cl, w) { return changeZ(cl.map(b => Math.log(b.c)), w); }

/** The 2y gap shock per FX pair: per-currency own-index changes (the tested rule: gap0 - gap_w = chg_w(base) - chg_w(quote)), z on its own history. */
export function gapShock(y2, base, quote, today, w) {
  const b = before(y2?.[base], today), q = before(y2?.[quote], today);
  if (b.length < w + 70 || q.length < w + 70) return { value: null, z: null, asOf: null };
  const chg = arr => { const m = new Map(); for (let i = w; i < arr.length; i++) m.set(arr[i].date, arr[i].value - arr[i - w].value); return m; };
  const cb = chg(b), cq = chg(q), dates = [...new Set([...cb.keys(), ...cq.keys()])].sort();
  const series = []; let lb = null, lq = null;
  for (const d of dates) { if (cb.has(d)) lb = cb.get(d); if (cq.has(d)) lq = cq.get(d); if (lb != null && lq != null) series.push(lb - lq); }
  const z = (() => { if (series.length < RULES.zMinObs + 1) return null; const h = series.slice(Math.max(0, series.length - 1 - RULES.zMaxObs), -1), s = sd(h); return s > 0 ? series.at(-1) / s : null; })();
  return { value: series.at(-1) ?? null, z, asOf: [b.at(-1).date, q.at(-1).date].sort()[0] };
}

/** The inputs per class. Each returns { key, label, clock, evidence, z, side (+1 with / -1 against), q (V threshold), hold (V), asOf, note }. */
function inputsFor(a, ctx) {
  const { today, y2, series, bars, dxy, swingBias } = ctx, cl = closes(bars[a.sym], today), out = [];
  const mom = (w, label, ev) => { const r = logChangeZ(cl, w); out.push({ key: `mom${w}`, label, clock: 'daily', evidence: ev, z: r.z, side: 1, asOf: cl.at(-1)?.date ?? null }); };
  const ser = (key, w, label, ev, side, extra = {}) => { const p = before(series?.[key], today), r = changeZ(p.map(x => x.value), w);
    out.push({ key: `${key}${w}`, label, clock: 'daily', evidence: ev, z: r.z, side, asOf: p.at(-1)?.date ?? null, ...extra }); };
  if (a.cls === 'FX') {
    const base = a.asset.slice(0, 3), quote = a.asset.slice(3), p = swingBias?.data?.pairs?.[a.asset];
    out.push({ key: 'slow', label: 'Macro, value, carry, policy gap, surprises (swing-bias layers)', clock: 'monthly / weekly', evidence: 'U', slowScore: fin(p?.score) ? p.score : null,
      z: null, side: 1, asOf: swingBias?.asOf ?? null, note: p ? `${p.read}; COT crowd: ${p.decision?.crowd ?? 'not extreme'}` : 'swing-bias not held' });
    if (Y2_CCYS.includes(base) && Y2_CCYS.includes(quote)) {
      const s5 = gapShock(y2, base, quote, today, 5), s1 = gapShock(y2, base, quote, today, 1);
      out.push({ key: 'gapShock5', label: '2y yield-gap shock, 5 days', clock: 'daily', evidence: 'V', q: 1.5, hold: 3, z: s5.z, side: 1, asOf: s5.asOf,
        note: 'macro-input-horizon-map-confirm: +0.085 sigma a trade 2005-15, hold 3 days' });
      out.push({ key: 'gapShock1', label: '2y yield-gap move, 1 day', clock: 'daily', evidence: 'X', z: s1.z, side: 1, asOf: s1.asOf, note: 'about 0 at 1-5 days' });
    }
    mom(21, '1-month price trend', 'X');
  } else if (a.cls === 'METAL') {
    out.push({ key: 'dxy20', label: 'Dollar index, 20-day change', clock: 'daily', evidence: 'V', q: 1.5, hold: 20, z: dxy.z, side: -1, asOf: dxy.asOf,
      note: 'commodity-rules-heldout: +0.24 on platinum 2005-19 (fitted on gold/silver)' });
    ser('tips', 20, 'US 10y real yield, 20-day change', 'U', -1);
    mom(63, '3-month price trend', 'U');
  } else if (a.cls === 'ENERGY') {
    ser('us2y', 63, 'US 2y yield, 3-month change', 'V', -1, { q: 1.5, hold: 20, note: 'commodity-rules-heldout: +0.22 on Brent/natgas 2005-19' });
    ser('bei', 5, '10y breakevens, 5-day change', 'U', 1);
    mom(21, '1-month price trend', 'U');
  } else if (a.cls === 'IDX') {
    mom(21, '1-month price trend', 'U');
    ser('hy', 20, 'High-yield spread, 20-day change', 'U', -1);
    ser('tips', 20, 'US 10y real yield, 20-day change', a.asset === 'NAS100' ? 'U' : 'H', -1);
    ser('vix', 5, 'VIX, 5-day change', 'X', -1);
  }
  return { list: out, cl };
}

/** Decide one asset. */
export function decideAsset(a, ctx) {
  const { list, cl } = inputsFor(a, ctx);
  let S = 0, vPush = 0, oppSmall = 0; const fired = [];
  for (const i of list) {
    i.firing = false; i.push = 0;
    if (i.key === 'slow') { if (fin(i.slowScore)) i.push = RULES.wSlow * clip(i.slowScore / 1); }
    else if (!fin(i.z)) i.push = 0;
    else if (i.evidence === 'V') { if (Math.abs(i.z) >= i.q) { i.firing = true; i.push = i.side * Math.sign(i.z); fired.push(i); } }
    else if (i.evidence === 'U') i.push = RULES.wU * i.side * clip(i.z / 2);
    else if (i.evidence === 'H') i.push = RULES.wH * i.side * clip(i.z / 2);
    S += i.push; if (i.firing) vPush += i.push;
  }
  for (const i of list) if (!i.firing && i.push && fin(vPush) && vPush !== 0 && Math.sign(i.push) !== Math.sign(vPush)) oppSmall += Math.abs(i.push);
  let call = 'FLAT', confidence = null, hold = null, why;
  const sig = sigmaPct(cl);
  const vFor = fired.filter(i => Math.sign(i.push) === Math.sign(vPush));
  if (!fin(sig)) why = 'no recent price bars: no call';
  else if (fired.length && vPush !== 0 && Math.sign(S) === Math.sign(vPush) && Math.abs(S) >= RULES.callV) {
    call = S > 0 ? 'LONG' : 'SHORT'; confidence = oppSmall < RULES.agree ? 'HIGH' : 'MEDIUM'; hold = Math.max(...vFor.map(i => i.hold));
    why = `${vFor.map(i => i.label).join(' + ')} fired (validated)${oppSmall >= RULES.agree ? '; some slower inputs disagree' : '; nothing weighted disagrees'}`;
  } else if (fired.length && vPush !== 0) {
    why = 'a validated input fired but the other inputs outvote it: no trade (conflict)';
  } else if (Math.abs(S) >= RULES.callLow) {
    call = S > 0 ? 'LONG' : 'SHORT'; confidence = 'LOW'; hold = RULES.holdLow;
    const top = list.filter(i => i.push && Math.sign(i.push) === Math.sign(S)).sort((x, y) => Math.abs(y.push) - Math.abs(x.push)).slice(0, 2).map(i => i.label);
    why = `no validated input firing; unproven inputs lean ${call.toLowerCase()} (${top.join(', ')}): half size`;
  } else why = fired.length ? 'validated inputs cancel out' : 'no validated input firing and the small votes are mixed';
  const stopPct = fin(sig) ? RULES.stopK * sig : null, size = confidence ? RULES.size[confidence] : null;
  return { asset: a.asset, label: a.label, cls: a.cls, sym: a.sym, call, confidence, score: r3(S), hold, size, why,
    lastClose: cl.at(-1)?.c ?? null, lastDate: cl.at(-1)?.date ?? null, sigmaDailyPct: r3(sig), stopPct: r3(stopPct),
    notionalPctOfEquity: confidence && stopPct ? r2(RULES.riskPct / stopPct * 100 * size) : null,
    inputs: list.map(i => ({ key: i.key, label: i.label, clock: i.clock, evidence: i.evidence, z: r2(i.z), slowScore: r3(i.slowScore), firing: i.firing,
      threshold: i.q ?? null, hold: i.hold ?? null, side: i.side === -1 ? 'against' : 'with', push: r3(i.push), asOf: i.asOf ?? null, note: i.note ?? null })) };
}

/** Lifecycle against yesterday's snapshot: new / confirmed / strengthening / weakening / faded / reversed (information; the exit stays the fixed hold). */
export function lifecycle(cur, prev) {
  if (!prev || prev.call === 'FLAT') return cur.call === 'FLAT' ? 'flat' : 'new';
  if (cur.call === 'FLAT') return 'faded';
  if (cur.call !== prev.call) return 'reversed';
  const d = Math.abs(cur.score) - Math.abs(prev.score);
  return d >= RULES.move ? 'strengthening' : d <= -RULES.move ? 'weakening' : 'confirmed';
}

/** The DXY 20-day log change from the six legs' closes (aligned on dates every leg has), z on its own history. */
export function dxyChange(bars, today) {
  const legs = Object.keys(DXY_W).map(s => new Map(closes(bars[s], today).map(b => [b.date, Math.log(b.c)])));
  const dates = [...legs[0].keys()].filter(d => legs.every(m => m.has(d))).sort();
  const vals = dates.map(d => Object.keys(DXY_W).reduce((s, k, j) => s + DXY_W[k] * legs[j].get(d), 0));
  const r = changeZ(vals, 20);
  return { z: r.z, value: r.value, asOf: dates.at(-1) ?? null };
}

/**
 * The midnight book. inputs = { swingBias (envelope), y2 ({CCY: points}), bars ({SYM: [{date, o, h, l, c, complete}]}), series ({us2y, bei, tips, hy, vix}:
 * points), prev (yesterday's snapshot data or null) }. today = the London date of the snapshot (YYYY-MM-DD); only data dated before it is used.
 */
export function coreStore(inputs = {}, { now = Date.now(), today } = {}) {
  const bars = inputs.bars ?? {}, ctx = { today, y2: inputs.y2 ?? {}, series: inputs.series ?? {}, bars, swingBias: inputs.swingBias ?? null, dxy: dxyChange(bars, today) };
  const prev = inputs.prev?.assets ?? {}, qItems = {}, assets = {};
  for (const a of ASSETS) {
    const d = decideAsset(a, ctx);
    d.lifecycle = lifecycle(d, prev[a.asset]); d.prevCall = prev[a.asset]?.call ?? null; d.prevScore = prev[a.asset]?.score ?? null;
    assets[a.asset] = d;
    const stale = d.lastDate == null ? 'no price bars' : (Date.parse(today) - Date.parse(d.lastDate)) / 864e5 > 5 ? `last bar ${d.lastDate}` : null;
    qItems[`asset:${a.asset}`] = Q.item([Q.rule('bars', !stale, 'warn', stale ?? 'ok'),
      Q.rule('future', d.inputs.every(i => !i.asOf || String(i.asOf).slice(0, 10) <= today), 'fail', 'an input is dated on or after the snapshot date')]);
  }
  const confRank = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const ranking = Object.values(assets).filter(x => x.call !== 'FLAT').sort((x, y) => confRank[y.confidence] - confRank[x.confidence] || Math.abs(y.score) - Math.abs(x.score))
    .map((x, i) => ({ rank: i + 1, asset: x.asset, label: x.label, cls: x.cls, call: x.call, confidence: x.confidence, score: x.score, hold: x.hold, why: x.why }));
  const src = [['swing-bias', 'FX slow layers (core L4 swing-bias)', inputs.swingBias?.asOf], ['yield2y', '2y yields', Object.values(ctx.y2).map(p => before(p, today).at(-1)?.date).filter(Boolean).sort()[0]],
    ['macro-history', 'US 2y, breakevens, real yields, HY, VIX', Object.values(ctx.series).map(p => before(p, today).at(-1)?.date).filter(Boolean).sort()[0]],
    ['oanda-d1', 'Daily bars (OANDA D1)', Object.values(assets).map(x => x.lastDate).filter(Boolean).sort().at(-1)]];
  const sources = src.map(([id, label, at]) => ({ id, label, asOf: at ? new Date(Date.parse(at)).toISOString() : null, ageH: at ? Math.round((now - Date.parse(at)) / 36e5) : null }));
  const times = sources.map(s => Date.parse(s.asOf)).filter(fin);
  const missing = sources.filter(s => !s.asOf).map(s => s.label);
  return envelope(DATASET, {
    ok: Object.values(assets).some(x => x.lastDate), version: VERSION, builtAt: new Date(now).toISOString(), asOf: times.length ? new Date(Math.max(...times)).toISOString() : null,
    stale: missing.length > 0, staleWhy: missing.length ? `not held: ${missing.join(', ')}` : null, sources, quality: Q.summarise(qItems, { now }),
    notes: [
      'SHADOW: the forward record starts with the first midnight snapshot. Not live until that record (or |t| >= 3) supports it.',
      'Votes follow the evidence: validated inputs (2y-gap shock for FX; dollar 20d for metals; US 2y 3-month change for energy) cast full votes past their tested threshold; unproven inputs cast small votes; tested-null inputs are shown only. Indices have no validated input yet, so they are never above LOW.',
      'Exit = the tested hold (FX shock 3, metals/energy 20, LOW 5) or a 2.5-sigma stop. The daily re-read is lifecycle information (swing-monitor-test3: daily exits did not beat the hold).',
      'Only data dated before the snapshot date is used (point in time at London midnight).',
    ],
    data: { today, rules: RULES, evidence: EVIDENCE, dxy: { z: r2(ctx.dxy.z), change20: r3(ctx.dxy.value), asOf: ctx.dxy.asOf }, ranking, assets,
      counts: { calls: ranking.length, high: ranking.filter(x => x.confidence === 'HIGH').length, medium: ranking.filter(x => x.confidence === 'MEDIUM').length, low: ranking.filter(x => x.confidence === 'LOW').length } },
  });
}

/**
 * The forward book (pure). trades = the stored list; snap = tonight's coreStore data; bars as above (for stops: highs/lows after entry).
 * Opens a trade for each call with no open trade in that asset (entry = the last close before the snapshot); closes on the hold (counted in snapshots)
 * or the stop (daily high/low touch, checked on completed bars after entry; stop first if both in one bar). P&L in % and in entry sigma.
 */
export function updateBook(trades = [], snap, bars = {}) {
  const out = trades.map(t => ({ ...t })), today = snap.today;
  for (const t of out.filter(x => x.status === 'open')) {
    t.days = (t.days ?? 0) + 1;
    const after = (bars[t.sym] ?? []).filter(b => b.complete !== false && b.date > t.entryDate && b.date < today).sort((x, y) => (x.date < y.date ? -1 : 1));
    const stopPx = t.side === 'LONG' ? t.entry * (1 - t.stopPct / 100) : t.entry * (1 + t.stopPct / 100);
    const hit = after.find(b => (t.side === 'LONG' ? b.l <= stopPx : b.h >= stopPx));
    const last = after.at(-1);
    if (hit) Object.assign(t, { status: 'closed', exitDate: hit.date, exit: stopPx, exitWhy: 'stop' });
    else if (t.days >= t.hold && last) Object.assign(t, { status: 'closed', exitDate: last.date, exit: last.c, exitWhy: 'hold' });
    if (t.status === 'closed') { const pct = (t.side === 'LONG' ? 1 : -1) * (t.exit / t.entry - 1) * 100; t.pnlPct = r3(pct); t.pnlSigma = t.sigmaPct ? r2(pct / t.sigmaPct) : null; }
    else if (last) { const pct = (t.side === 'LONG' ? 1 : -1) * (last.c / t.entry - 1) * 100; t.openPnlPct = r3(pct); }
  }
  for (const a of Object.values(snap.assets)) {
    if (a.call === 'FLAT' || !fin(a.lastClose) || !fin(a.stopPct)) continue;
    if (out.some(t => t.status === 'open' && t.asset === a.asset)) continue;
    out.push({ id: `${today}-${a.asset}`, asset: a.asset, sym: a.sym, cls: a.cls, side: a.call, confidence: a.confidence, score: a.score, size: a.size,
      entryDate: today, entry: a.lastClose, sigmaPct: a.sigmaDailyPct, stopPct: a.stopPct, hold: a.hold, days: 0, status: 'open', why: a.why });
  }
  return out;
}

/** Summary of the closed record by class and confidence (the page's track record). */
export function bookStats(trades = []) {
  const closed = trades.filter(t => t.status === 'closed' && fin(t.pnlSigma)), g = {};
  for (const t of closed) for (const k of ['all', t.cls, t.confidence]) { (g[k] ??= []).push(t.pnlSigma); }
  return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, { n: v.length, meanSigma: r2(v.reduce((s, x) => s + x, 0) / v.length), hit: r2(v.filter(x => x > 0).length / v.length) }]));
}

/** Intraday review (06:00, 08:00, 14:30, 21:00 London): for each open trade, the move since entry in sigma, and the shadow exit flag. Information only. */
export function review(trades = [], live = {}, snap = null) {
  return trades.filter(t => t.status === 'open').map(t => {
    const px = live[t.sym], pct = fin(px) ? (t.side === 'LONG' ? 1 : -1) * (px / t.entry - 1) * 100 : null, sig = fin(pct) && t.sigmaPct ? pct / t.sigmaPct : null;
    const now = snap?.assets?.[t.asset];
    const biasNow = now ? (now.call === t.side ? 'still with the trade' : now.call === 'FLAT' ? 'faded to flat' : 'reversed') : 'unknown';
    const shock = fin(sig) && sig <= -RULES.shockK;
    return { asset: t.asset, side: t.side, entryDate: t.entryDate, days: t.days, movePct: r3(pct), moveSigma: r2(sig), biasNow,
      shadowExit: shock || biasNow === 'reversed', state: shock ? 'shock against (shadow exit)' : biasNow === 'reversed' ? 'bias reversed (shadow exit)' : fin(sig) && sig > 0 ? 'confirmed' : 'weakening' };
  });
}
