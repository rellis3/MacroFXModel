// js/core/dayCard.js: CORE BRAIN, layer 4 (decision rules). Dataset: DAY CARD, one card per market at London midnight.
//
// WHY THIS FILE EXISTS (owner, 2026-12-08: "an output like Max's Telegram, the fund-bias weighting ... something we can use and have confidence that
// it gives a decision on what the day may unfold like"). Each card answers four things:
//   1. BIAS      LONG / SHORT / STAND ASIDE, and which tested evidence set it (never an untested input)
//   2. WEIGHTING every input's vote, shown with whether it counts toward the decision and its own tested hit rate
//   3. DAY MAP   where price is likely to reach from the London-midnight open (the validated vol-forecast open-to-high / open-to-low lines)
//   4. PLAN      entry at London midnight, stop beyond the 75th-percentile adverse move, targets at the median and 75th favourable move
//
// THE DECISION (frozen 2026-12-08 from the Evidence Book; change only with a banked study; CARD_RULES.version moves when it does):
//   a. A VALIDATED multi-day rule is live for the asset (macro-outlook h5 or h20, evidence V): its direction, at its out-of-sample hit rate.
//      Today sits inside that call. It wins over drift (it was tested on its own).
//   b. Otherwise a TESTED DRIFT: the six OANDA indices and gold, LONG (pa-bias-baseline 2016-26, London midnight to midnight: indices up 53.8% of days,
//      +0.035 sigma a day, 8/11 years; gold 53.1%, +0.051 sigma, 7/11 years). No timing rule on price beat it (pa-bias-model, 2026-12-08).
//   c. Otherwise STAND ASIDE on direction: nothing tested beats a coin. The 1-day engine's lean is shown (its replay is 49.7%) but sets nothing.
//   Size flags never change the direction: a high-impact release today, a crowd extreme on the call's side, horizons in conflict, top-decile vol.
//
// The plan's levels come from the validated range forecast; the plan itself (stop and targets) is UNTESTED and graded forward by gradeCards().
// Pure: built from a macro-outlook payload (live or a stored midnight snapshot), so any past card can be rebuilt exactly. Tested in dayCard.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'day-card';
const fin = v => typeof v === 'number' && Number.isFinite(v);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const pct = p => (fin(p) ? `${Math.round(p * 1000) / 10}%` : 'n/a');
const ord = n => `${n}${[11, 12, 13].includes(n % 100) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] ?? 'th'}`;
const dirOf = v => (/LONG/.test(v ?? '') ? 1 : /SHORT/.test(v ?? '') ? -1 : 0);

export const CARD_RULES = {
  version: 'day-card-1',
  drift: {
    IDX: { assets: ['US500', 'NAS100', 'US30', 'US2000', 'DE40', 'UK100'], hit: 0.538, edgeSigma: 0.035, ci: [0.00, 0.07], years: '8/11',
      study: 'pa-bias-baseline (2016-26, six OANDA indices, London midnight to midnight)' },
    XAUUSD: { assets: ['XAUUSD'], hit: 0.531, edgeSigma: 0.051, ci: [0.01, 0.09], years: '7/11', study: 'pa-bias-baseline (2016-26, gold, London midnight to midnight)' },
  },
  plan: { stopLine: 'ol75', t1Line: 'oh', t2Line: 'oh75' },   // LONG: stop = open - ol75, T1 = open + oh, T2 = open + oh75 (mirrored for SHORT)
  flags: { volPct: 90 },
  // Context only, never the direction (owner go 2026-12-14). On a US CPI or Fed-decision day, the sign of the index's 20-day correlation with the US 2y
  // going in says which way the index has tended to take the day's 2y move: Nasdaq 2007-2025, 298 CPI + Fed days, 61.1% [55.7, 66.4] vs 53.7% for the
  // 252-day sign (stock-yield-sign-persistence-events, VALIDATED). On ordinary days both signs hit about 59%: the event days are not special, the slow sign is worse.
  ratesCoupling: { assets: { US500: 'SPX500', NAS100: 'NQ' }, window: 20, hit: 0.611, ci: [0.557, 0.664], slowHit: 0.537,
    study: 'stock-yield-sign-persistence-events (Nasdaq 2007-2025, 298 CPI + Fed days; S&P 2018-2025 65%)' },
  stepAside: 'index step-aside model (pa-bias-model B:index, +0.036 sigma a call over drift, UNDERPOWERED): research only, not applied',
};

function driftOf(asset) {
  for (const [k, d] of Object.entries(CARD_RULES.drift)) if (d.assets.includes(asset)) return { key: k, ...d };
  return null;
}

/**
 * The index's correlation of daily log returns with daily US 2y changes over the `window` common days before `today` (both series dated by day).
 * closes: [[date, close]]; dgs2: [[date, %]]. Null when fewer than `window` common days. Pure.
 */
export function couplingOf(closes, dgs2, today, window = CARD_RULES.ratesCoupling.window) {
  const y = new Map((dgs2 ?? []).filter(([d, v]) => d < today && fin(v)));
  const j = (closes ?? []).filter(([d, c]) => d < today && fin(c) && c > 0 && y.has(d)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (j.length < window + 1) return null;
  const t = j.slice(-(window + 1)), r = [], dy = [];
  for (let i = 1; i < t.length; i++) { r.push(Math.log(t[i][1] / t[i - 1][1])); dy.push(y.get(t[i][0]) - y.get(t[i - 1][0])); }
  const n = r.length, mr = r.reduce((a, v) => a + v, 0) / n, my = dy.reduce((a, v) => a + v, 0) / n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) { num += (r[i] - mr) * (dy[i] - my); da += (r[i] - mr) ** 2; db += (dy[i] - my) ** 2; }
  if (da <= 0 || db <= 0) return null;
  return { corr: r3(num / Math.sqrt(da * db)), n, from: t[0][0], to: t.at(-1)[0] };
}

/** Today's US CPI / Fed decision on the card's catalysts (x.catalysts.h1), or null. */
export function usRatesEventOf(x) {
  const cat = x.catalysts?.h1 ?? {}, out = [];
  if ((cat.meetings ?? []).some(m => m.ccy === 'USD' || m.bank === 'Fed')) out.push('Fed decision');
  if ((cat.events ?? []).some(e => e.ccy === 'USD' && /\bCPI\b/i.test(e.event ?? ''))) out.push('US CPI');
  if ((cat.events ?? []).some(e => e.ccy === 'USD' && /federal funds rate|fomc statement/i.test(e.event ?? '')) && !out.includes('Fed decision')) out.push('Fed decision');
  return out.length ? out.join(' and ') : null;
}

/** The rates-coupling context line for a US index card on a CPI / Fed day; null otherwise. Never changes the bias. */
export function ratesLineOf(x, coup) {
  const R = CARD_RULES.ratesCoupling;
  if (!R.assets[x.asset] || !coup || !fin(coup.corr) || coup.corr === 0) return null;
  const ev = usRatesEventOf(x);
  if (!ev) return null;
  const pos = coup.corr > 0;
  return { event: ev, corr: coup.corr, asOf: coup.to, hit: R.hit, ci: R.ci, slowHit: R.slowHit, study: R.study, counts: false,
    line: `${ev} today: ${x.label ?? x.asset} has moved ${pos ? 'WITH' : 'AGAINST'} the US 2y over the last ${coup.n} days (corr ${coup.corr > 0 ? '+' : ''}${coup.corr}). `
      + `On CPI / Fed days stocks took the 2y move that way ${pct(R.hit)} of the time (vs ${pct(R.slowHit)} for the 1-year sign): a 2y jump has tended to mean ${pos ? 'UP' : 'DOWN'}, a 2y drop ${pos ? 'DOWN' : 'UP'}. Context, not the call` };
}

/** Decimal places for a price (FX JPY quotes 3, other FX 5, indices 1, else by size). */
export function dpOf(asset, cls, px) {
  if (cls === 'FX') return /JPY$/.test(asset) ? 3 : 5;
  if (cls === 'IDX') return 1;
  return !fin(px) ? 2 : px >= 20 ? 2 : px >= 2 ? 3 : 4;
}

/** The decision for one market from its macro-outlook record. */
export function decide(x) {
  const hz = x.horizons ?? {}, v = ['h5', 'h20'].map(h => ({ h, ...hz[h] })).find(z => z.evidence === 'V' && dirOf(z.view));
  const drift = driftOf(x.asset);
  if (v) {
    const against = drift && dirOf(v.view) < 0 ? `; runs against the tested long drift (${pct(drift.hit)} up days)` : '';
    return { bias: dirOf(v.view) > 0 ? 'LONG' : 'SHORT', tier: 'VALIDATED', prob: v.prob, hold: v.hold ?? null,
      basis: `${v.h === 'h5' ? '5-day' : '20-day'} validated rule: ${v.basis}${against}` };
  }
  if (drift) return { bias: 'LONG', tier: 'DRIFT', prob: drift.hit, hold: 1,
    basis: `tested drift: up ${pct(drift.hit)} of London days, +${drift.edgeSigma} sigma a day (95% CI ${drift.ci[0]} to ${drift.ci[1]}), positive ${drift.years} years; ${drift.study}. No price-timing rule beat it`
      + (drift.key === 'IDX' ? `. ${CARD_RULES.stepAside}` : '') };
  const d1 = hz.h1;
  return { bias: 'STAND ASIDE', tier: 'NO EDGE', prob: 0.5, hold: null,
    basis: `no tested input beats a coin on this market's next day${dirOf(d1?.view) ? `; the 1-day engine leans ${d1.view} (${(d1.confidence ?? '').toLowerCase()}, replayed ${pct(d1.prob)}), shown only` : ''}` };
}

/** Every input's vote: counts = it sets the decision; evidence = its own test. */
export function weighting(x, dec) {
  const b = x.breakdown ?? {}, day = b.day, rows = [], sg = v => (fin(v) ? Math.sign(Math.round(v * 1000)) : 0);
  const v = ['h5', 'h20'].map(h => ({ h, ...(x.horizons?.[h] ?? {}) })).find(z => z.evidence === 'V' && dirOf(z.view));
  rows.push({ id: 'rule', name: 'Validated macro rule (5 / 20 days)', vote: v ? dirOf(v.view) : 0, value: v ? `${v.view} ${pct(v.prob)}` : 'none firing', counts: dec.tier === 'VALIDATED', evidence: 'V: 53.1% out of sample (FX, 2005-15); weaker since' });
  const drift = driftOf(x.asset);
  rows.push({ id: 'drift', name: 'Tested drift (indices, gold)', vote: drift ? 1 : 0, value: drift ? `${pct(drift.hit)} up days` : 'none for this market', counts: dec.tier === 'DRIFT', evidence: drift ? `+${drift.edgeSigma} sigma a day, ${drift.years} years` : 'n/a' });
  if (b.layers?.length) for (const l of b.layers) rows.push({ id: `fund:${l.id}`, name: `Fundamental: ${l.name}`, vote: sg(l.score), value: r3(l.score), counts: false, evidence: 'unproven at 1 day (carry NULL at 10-20 days)' });
  for (const l of day?.layers ?? []) rows.push({ id: `day:${l.id}`, name: `1-day engine: ${l.name}`, vote: sg(l.score), value: r3(l.score), counts: false, evidence: 'part of the 1-day engine' });
  if (day) rows.push({ id: 'day', name: '1-day engine (all inputs)', vote: sg(day.score), value: `${day.strength} ${r3(day.score)}`, counts: false, evidence: `replay 2022 on: ${pct(day.replay?.hit)}` });
  const ps = b.positioning?.score;
  rows.push({ id: 'crowd', name: 'Positioning (COT crowd)', vote: fin(ps) && Math.abs(ps) >= 1 ? -sg(ps) : 0, value: fin(ps) ? ps : 'n/a', counts: false, evidence: 'size, not direction' });
  rows.push({ id: 'events', name: 'Event risk', vote: 0, value: b.eventRisk?.level ?? 'n/a', counts: false, evidence: 'size, not direction' });
  return rows;
}

/** Size flags (never change the direction). */
export function flagsOf(x, dec) {
  const f = [], b = x.breakdown ?? {}, cat = x.catalysts?.h1 ?? { meetings: [], events: [] };
  if (cat.meetings.length || cat.events.length) f.push({ id: 'event', line: `today: ${[...cat.meetings.map(m => `${m.bank} decision`), ...cat.events.map(e => `${e.ccy} ${e.event}`)].slice(0, 3).join(', ')}: size down or wait until it is out` });
  else if (b.eventRisk?.level === 'HIGH') f.push({ id: 'event', line: 'heavy event week for its currencies: size down' });
  if (/WITH the call/.test(x.positioning?.line ?? '') && dirOf(dec.bias)) f.push({ id: 'crowd', line: x.positioning.line });
  if (x.alignment?.state === 'CONFLICT') f.push({ id: 'conflict', line: x.alignment.line });
  if (fin(x.range?.volPct) && x.range.volPct >= CARD_RULES.flags.volPct) f.push({ id: 'vol', line: `vol at the ${ord(Math.round(x.range.volPct))} percentile: the map is wide, size down` });
  return f;
}

/** The day map and plan from the London-midnight anchor. */
export function mapAndPlan(x, dec) {
  const anchor = fin(x.entry?.px) ? x.entry.px : fin(x.lastClose) ? x.lastClose : null, src = fin(x.entry?.px) ? 'stamped at London 00:00' : fin(x.lastClose) ? 'last daily close (about the midnight price)' : null;
  const r = x.range, dp = dpOf(x.asset, x.cls, anchor), rd = v => (fin(v) ? Number(v.toFixed(dp)) : null);
  if (!fin(anchor) || !r || ![r.oh, r.ol].every(fin)) return { map: null, plan: null, dp, anchor, anchorSrc: src };
  const at = p => anchor * (1 + p / 100);
  // the map SHOWN follows the forecast's line (js/core/rangeLine.js); the plan below and the forward map check stay on the export line they are graded on
  const M = r.line && [r.line.oh, r.line.ol].every(fin) ? r.line : r;
  const map = { anchor: rd(anchor), anchorSrc: src, high: rd(at(M.oh)), highStretch: fin(M.oh75) ? rd(at(M.oh75)) : null, low: rd(at(-M.ol)), lowStretch: fin(M.ol75) ? rd(at(-M.ol75)) : null,
    rangePct: r.h1, rangePct75: r.hl75 ?? null, eventTag: r.eventTag ?? null, volPct: r.volPct ?? null, ...(M !== r ? { graded: { high: rd(at(r.oh)), low: rd(at(-r.ol)) } } : {}), ...(r.line ? { line: r.line.words } : {}) };
  const d = dirOf(dec.bias);
  if (!d || ![r.oh75, r.ol75].every(fin)) return { map, plan: null, dp, anchor, anchorSrc: src };
  const fav = d > 0 ? r.oh : r.ol, fav75 = d > 0 ? r.oh75 : r.ol75, adv75 = d > 0 ? r.ol75 : r.oh75;
  const entry = anchor, stop = at(-d * adv75), t1 = at(d * fav), t2 = at(d * fav75), risk = Math.abs(entry - stop);
  const plan = { side: dec.bias, entry: rd(entry), entryWhen: 'London 00:00', stop: rd(stop), t1: rd(t1), t2: rd(t2), rT1: r3(Math.abs(t1 - entry) / risk), rT2: r3(Math.abs(t2 - entry) / risk),
    exit: 'flat at the next London midnight if neither is hit', stopPct: r3(adv75), note: 'levels from the validated range forecast; the stop/target plan itself is untested (graded forward)' };
  return { map, plan, dp, anchor, anchorSrc: src };
}

/** The Telegram-style text for one card. */
export function textOf(c) {
  const f = v => (fin(v) ? v.toFixed(c.dp) : 'n/a'), icon = c.bias === 'LONG' ? '🟢' : c.bias === 'SHORT' ? '🔴' : '⚪';
  const L = [`${icon} ${c.label}: ${c.bias}${c.tier !== 'NO EDGE' ? ` (${c.tier === 'VALIDATED' ? `validated ${c.hold === 20 ? '20' : '5'}-day rule; today sits inside it` : 'tested drift'})` : ' (no tested edge)'}`];
  if (c.plan) L.push(`Entry ${f(c.plan.entry)} (${c.plan.entryWhen})`, `SL ${f(c.plan.stop)} · TP1 ${f(c.plan.t1)} (${c.plan.rT1}R) · TP2 ${f(c.plan.t2)} (${c.plan.rT2}R)`);
  if (c.map) L.push(`Day map: high ~${f(c.map.high)} (stretch ${f(c.map.highStretch)}) · low ~${f(c.map.low)} (stretch ${f(c.map.lowStretch)}) · range ~${c.map.rangePct}%${c.map.line ? ` (${c.map.line}; the plan's levels stay on the older line)` : ''}`);
  L.push(`Confidence: ${c.tier === 'NO EDGE' ? 'none tested (coin flip)' : `${pct(c.prob)} tested`}`);
  for (const x of c.flags) L.push(`⚠ ${x.line}`);
  if (c.rates) L.push(`ℹ ${c.rates.line}`);
  return L.join('\n');
}

export function cardOf(x, { coupling = {} } = {}) {
  const dec = decide(x), mp = mapAndPlan(x, dec);
  const c = { asset: x.asset, label: x.label ?? x.asset, cls: x.cls, ...dec, weighting: weighting(x, dec), flags: flagsOf(x, dec), map: mp.map, plan: mp.plan, dp: mp.dp,
    summary: x.summary ?? null, rates: ratesLineOf(x, coupling[x.asset]) };
  c.text = textOf(c);
  return c;
}

/** All cards from a macro-outlook payload (its .data). Ordered: validated, drift, then stand-aside; within a tier by probability. */
export function cardsOf(mo, opts = {}) {
  const tierRank = { VALIDATED: 0, DRIFT: 1, 'NO EDGE': 2 };
  const cards = Object.values(mo?.assets ?? {}).map(x => cardOf(x, opts));
  cards.sort((a, b) => tierRank[a.tier] - tierRank[b.tier] || (b.prob ?? 0) - (a.prob ?? 0) || a.asset.localeCompare(b.asset));
  return cards;
}

/**
 * The forward record: each stored midnight snapshot's cards graded on that London day's bar (o h l c, keyed by date = the London day).
 * Bias hit = the day closed the called way from the entry. Plan: TP1 only = +rT1; stop only = -1R; both inside the day bar = order unknown from daily
 * bars, counted as the stop (honest); neither = R at the close. Map check: did the day reach the expected high / low (about half the time if calibrated).
 * snapshots: [{ date, data }]; bars: { SYM: [{ date, o, h, l, c }] } complete London-midnight bars; symOf: asset -> sym.
 */
export function gradeCards(snapshots = [], bars = {}, symOf = a => a) {
  const rows = [];
  for (const s of snapshots) for (const c of cardsOf(s.data)) {
    const b = (bars[symOf(c.asset)] ?? []).find(k => k.date === s.date), d = dirOf(c.bias);
    const row = { date: s.date, asset: c.asset, label: c.label, bias: c.bias, tier: c.tier, prob: c.prob, status: b ? 'graded' : 'pending' };
    if (b && c.map) {
      const G = c.map.graded ?? c.map;   // the record stays on the export line across the switch
      row.reachedHigh = b.h >= G.high; row.reachedLow = b.l <= G.low;
      row.rangePct = r3((b.h - b.l) / c.map.anchor * 100);
    }
    if (b && d) {
      const entry = c.plan?.entry ?? c.map?.anchor ?? b.o;
      row.entry = entry; row.close = b.c; row.retPct = r3(d * Math.log(b.c / entry) * 100); row.hit = row.retPct > 0;
      if (c.plan) {
        const p = c.plan, hitT = d > 0 ? b.h >= p.t1 : b.l <= p.t1, hitS = d > 0 ? b.l <= p.stop : b.h >= p.stop, risk = Math.abs(p.entry - p.stop);
        row.outcome = hitT && hitS ? 'BOTH (order unknown: counted as stop)' : hitT ? 'TP1' : hitS ? 'STOP' : 'CLOSE';
        row.r = r3(hitS ? -1 : hitT ? p.rT1 : d * (b.c - p.entry) / risk);
      }
    }
    rows.push(row);
  }
  const sum = list => {
    const g = list.filter(r => r.status === 'graded' && r.hit != null), pl = g.filter(r => fin(r.r)), mp = list.filter(r => r.reachedHigh != null);
    return { calls: list.length, graded: g.length, hitRate: g.length ? r3(g.filter(r => r.hit).length / g.length) : null, expected: g.length ? r3(g.reduce((a, r) => a + (r.prob ?? 0.5), 0) / g.length) : null,
      meanR: pl.length ? r3(pl.reduce((a, r) => a + r.r, 0) / pl.length) : null, plans: pl.length,
      outcomes: Object.fromEntries(['TP1', 'STOP', 'BOTH (order unknown: counted as stop)', 'CLOSE'].map(k => [k, pl.filter(r => r.outcome === k).length])),
      mapHigh: mp.length ? r3(mp.filter(r => r.reachedHigh).length / mp.length) : null, mapLow: mp.length ? r3(mp.filter(r => r.reachedLow).length / mp.length) : null, mapDays: mp.length };
  };
  rows.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : 0));
  return { rows, byTier: { all: sum(rows.filter(r => r.bias !== 'STAND ASIDE')), VALIDATED: sum(rows.filter(r => r.tier === 'VALIDATED')), DRIFT: sum(rows.filter(r => r.tier === 'DRIFT')),
    map: sum(rows) } };
}

/**
 * The live trace of one card through its London day (owner 2026-12-09: "track them through the day on the page to see if it's up/down").
 * bars: 5-minute mid bars since London 00:00, oldest first ({ t, h, l, c }). Entry = the card's stamped 00:00 price (plan entry or map anchor).
 * TP1 / stop: the first bar that touches each; both in the same bar = order unknown (counted as the stop, as in gradeCards).
 */
export function liveTrack(c, bars) {
  const entry = c.plan?.entry ?? c.map?.anchor, d = dirOf(c.bias);
  if (!fin(entry) || !bars?.length) return null;
  const last = bars.at(-1), hi = Math.max(...bars.map(b => b.h)), lo = Math.min(...bars.map(b => b.l)), p = c.plan;
  const mv = v => r3((v / entry - 1) * 100);
  let tp1At = null, stopAt = null, first = null;
  if (p && d) for (const b of bars) {
    const hitT = d > 0 ? b.h >= p.t1 : b.l <= p.t1, hitS = d > 0 ? b.l <= p.stop : b.h >= p.stop;
    if (hitT && !tp1At) tp1At = b.t;
    if (hitS && !stopAt) stopAt = b.t;
    if (!first && (hitT || hitS)) first = hitT && hitS ? 'BOTH (same 5 minutes: order unknown, counted as stop)' : hitT ? 'TP1' : 'STOP';
  }
  const risk = p ? Math.abs(p.entry - p.stop) : null;
  const rNow = !p || !d ? null : first === 'TP1' ? p.rT1 : first ? -1 : r3(d * (last.c - p.entry) / risk);
  const step = Math.max(1, Math.ceil(bars.length / 96)), path = bars.filter((_, i) => i % step === 0 || i === bars.length - 1).map(b => [b.t, mv(b.c)]);
  return { entry, last: last.c, at: last.t, movePct: mv(last.c), dirMovePct: d ? r3(d * mv(last.c)) : null, rightNow: d ? d * (last.c - entry) > 0 : null,
    high: hi, low: lo, highPct: mv(hi), lowPct: mv(lo), reachedHigh: c.map ? hi >= c.map.high : null, reachedLow: c.map ? lo <= c.map.low : null,
    tp1At, stopAt, first, rNow, path };
}

/** The live board: every card's trace plus a summary of the directional ones. tracks: { ASSET: [bars] }. */
export function liveBoard(cards, tracks, { now = Date.now() } = {}) {
  const rows = cards.map(c => ({ asset: c.asset, label: c.label, cls: c.cls, bias: c.bias, tier: c.tier, prob: c.prob, dp: c.dp, live: liveTrack(c, tracks[c.asset]) }));
  const dir = rows.filter(r => r.bias !== 'STAND ASIDE' && r.live), pl = dir.filter(r => fin(r.live.rNow));
  return { at: new Date(now).toISOString(), rows,
    summary: { calls: dir.length, rightNow: dir.filter(r => r.live.rightNow).length, tp1: dir.filter(r => r.live.first === 'TP1').length,
      stop: dir.filter(r => r.live.first && r.live.first !== 'TP1').length, meanRNow: pl.length ? r3(pl.reduce((a, r) => a + r.live.rNow, 0) / pl.length) : null,
      byTier: Object.fromEntries(['VALIDATED', 'DRIFT'].map(t => { const x = dir.filter(r => r.tier === t); return [t, { calls: x.length, rightNow: x.filter(r => r.live.rightNow).length }]; })) } };
}

export const QUALITY = [
  { id: 'outlook', what: 'the macro outlook (every input of the card) is held', fail: 'missing: no cards' },
  { id: 'map', what: 'the market has a range forecast (open-to-high and open-to-low lines)', warn: 'no day map or plan for it' },
];

/** The core envelope from a macro-outlook envelope (live or a stored snapshot). */
export function coreStore(outlook, { now = Date.now(), coupling = {} } = {}) {
  const mo = outlook?.data, ok = !!mo?.assets, cards = ok ? cardsOf(mo, { coupling }) : [];
  const qItems = { outlook: Q.item([Q.rule('outlook', ok, 'fail', 'macro outlook not held')]) };
  for (const c of cards) qItems[`asset:${c.asset}`] = Q.item([Q.rule('map', !!c.map, 'warn', 'no range forecast')]);
  const n = t => cards.filter(c => c.tier === t).length;
  const headline = ok ? `${n('VALIDATED')} validated call${n('VALIDATED') === 1 ? '' : 's'}, ${n('DRIFT')} tested-drift longs (indices, gold), ${n('NO EDGE')} markets with no tested edge (stand aside on direction; the day map still applies).` : 'macro outlook not held';
  return envelope(DATASET, { ok, version: CARD_RULES.version, builtAt: new Date(now).toISOString(), asOf: outlook?.asOf ?? null, stale: !ok || !!outlook?.stale, staleWhy: ok ? outlook?.staleWhy ?? null : 'macro outlook not held',
    quality: Q.summarise(qItems, { now }),
    sources: [{ id: 'macro-outlook', label: 'Macro outlook (core L4: validated rules, 1-day engine, range forecast, catalysts, COT)', asOf: outlook?.asOf ?? null }],
    notes: ['SHADOW: graded forward at /api/core/day-card/record from the stored midnight outlook snapshots.',
      'Direction comes only from a validated rule or a tested drift; everything else is shown in the weighting with counts = false.',
      'The plan (stop beyond the 75th-percentile adverse move, targets at the median and 75th favourable move) is untested: its record is the test.'],
    data: ok ? { today: mo.today, headline, rules: CARD_RULES, cards } : null });
}
