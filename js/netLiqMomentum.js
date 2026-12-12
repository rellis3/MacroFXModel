// Net-liquidity momentum for the live liquidity gate, measured on the weekly prints.
//
// Owner-approved redesign (2026-12-12). The old gate line (server.js computeNetLiqZ) took a
// 1-day % change of WALCL/WTREGEN forward-filled onto a daily axis, so the change was zero
// on four days out of five and the z spiked once a week: 40 of the 59 signal days in the
// year to 2026-12-11 were Wednesdays. That line is kept in server.js, unchanged, for the
// q6-netliq-rerun backtest that was run on it (cfg.netliqDef 'daily-legacy').
//
// This line:
//   1. Weekly observations on WALCL's own dates (H.4.1 Wednesday level). Net liquidity in $bn
//      via netLiquidityBn: WALCL $M, WTREGEN $M (week average, the H.4.1 TGA line, the same
//      series every net-liquidity reader here uses), RRPONTSYD $B on or before that Wednesday.
//   2. % change over `weeks` weekly observations (default 1: successive prints).
//   3. Causal z of that change against the previous `zWindow` weekly changes (default 52,
//      about the 252 trading days of the old window), at least `minWindow` of them.
//   4. Held constant on the daily axis from `lagDays` calendar days after the Wednesday
//      (default 2: H.4.1 is released Thursday 16:30 ET, so Friday is the first full day it
//      is known) until the next print takes over.
// Output keeps the old scale and meaning: a z score of net-liquidity momentum, one per date.
//
// Pure, no I/O. Tests: node js/netLiqMomentum.test.mjs

import { netLiquidityBn } from './netLiquidity.js';

export const NETLIQ_MOMENTUM_DEFAULTS = Object.freeze({ weeks: 1, zWindow: 52, minWindow: 26, lagDays: 2 });

const fin = (v) => typeof v === 'number' && Number.isFinite(v);

function addDaysIso(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Last value of a Map<isoDate,number> on or before `iso` (keys pre-sorted ascending). */
function asOfLookup(sortedKeys, map) {
  let ptr = -1;
  return (iso) => {
    // callers ask in ascending order; a pointer walk keeps this linear
    while (ptr + 1 < sortedKeys.length && sortedKeys[ptr + 1] <= iso) ptr++;
    return ptr >= 0 ? map.get(sortedKeys[ptr]) : NaN;
  };
}

/**
 * Weekly series: [{ date, netBn, chg, z, effective }], one row per WALCL print.
 * fredRaw: { walcl: Map, wtregen: Map, rrpon: Map } of raw FRED values.
 */
export function netLiqWeeklyMomentum(fredRaw, opts = {}) {
  const { weeks, zWindow, minWindow, lagDays } = { ...NETLIQ_MOMENTUM_DEFAULTS, ...opts };
  const walcl = fredRaw?.walcl ?? new Map(), tga = fredRaw?.wtregen ?? new Map(), rrp = fredRaw?.rrpon ?? new Map();
  const wDates = [...walcl.keys()].sort();
  const tgaAt = asOfLookup([...tga.keys()].sort(), tga);
  const rrpAt = asOfLookup([...rrp.keys()].sort(), rrp);
  const rows = wDates.map((date) => ({ date, netBn: netLiquidityBn(walcl.get(date), tgaAt(date), rrpAt(date)) }));
  for (let i = 0; i < rows.length; i++) {
    const p = rows[i - weeks]?.netBn, c = rows[i].netBn;
    rows[i].chg = (i >= weeks && fin(p) && fin(c) && p !== 0) ? (c - p) / Math.abs(p) : NaN;
  }
  for (let i = 0; i < rows.length; i++) {
    rows[i].effective = addDaysIso(rows[i].date, lagDays);
    rows[i].z = NaN;
    if (!fin(rows[i].chg)) continue;
    const prior = [];
    for (let j = Math.max(0, i - zWindow); j < i; j++) if (fin(rows[j].chg)) prior.push(rows[j].chg);
    if (prior.length < minWindow) continue;
    const mu = prior.reduce((s, v) => s + v, 0) / prior.length;
    const sd = Math.sqrt(prior.reduce((s, v) => s + (v - mu) ** 2, 0) / prior.length);
    rows[i].z = sd > 0 ? (rows[i].chg - mu) / sd : 0;
  }
  return rows;
}

/**
 * Daily z on `dates` (ascending ISO strings): the z of the latest weekly print whose
 * effective date is on or before each date, NaN before the first one.
 */
export function netLiqMomentumZ(fredRaw, dates, opts = {}) {
  const rows = netLiqWeeklyMomentum(fredRaw, opts);
  let ptr = -1;
  return dates.map((d) => {
    while (ptr + 1 < rows.length && rows[ptr + 1].effective <= d) ptr++;
    return ptr >= 0 ? rows[ptr].z : NaN;
  });
}

/**
 * The live liquidity reading, information only (owner, 2026-12-12: "the liquidity gate becomes information only").
 * It used to be served as a trade filter (gate1 LONG/SHORT, gate2Pass, composite ALIGNED/MIXED/BLOCKED) that Global Read
 * scored as "BLOCKED" and the desk pack handed to the analysts as a verdict. As a filter it is untested; the nearest banked
 * studies on the same three domains are NULL / UNDERPOWERED. So this returns a description and nothing that can block or veto.
 *   netliqZ: net-liquidity momentum z (+ = liquidity being added faster than usual)
 *   curveZ:  10y-2y curve z (+ = steeper)
 *   creditZ: high-yield spread z, sign flipped so + = spreads tighter than usual (the route's own convention)
 * Returns { netliq, curve, credit: 'rising'|'falling'|'flat'|null, sameWay: count of the three pointing with net liquidity, reading, role }.
 */
export const LIQ_READING_ROLE = 'information only: a description of conditions; it blocks, vetoes and votes on nothing';
export function describeLiquidity({ netliqZ, curveZ, creditZ } = {}, { threshold = 0.25 } = {}) {
  const side = (z, t) => (!fin(z) ? null : z > t ? 'rising' : z < -t ? 'falling' : 'flat');
  const netliq = side(netliqZ, threshold), curve = side(curveZ, 0), credit = side(creditZ, 0);
  const f2 = (z) => (fin(z) ? `${z > 0 ? '+' : ''}${z.toFixed(2)}` : 'n/a');
  const NL = { rising: 'net liquidity being added faster than usual', falling: 'net liquidity being drained faster than usual', flat: 'net liquidity changing at a normal pace' };
  let sameWay = null, tail = '';
  if (netliq === 'rising' || netliq === 'falling') {
    sameWay = [curve, credit].filter((s) => s === netliq).length;
    tail = sameWay === 2 ? '; curve and credit point the same way' : sameWay === 1 ? '; one of curve and credit points the same way' : '; curve and credit point the other way';
  }
  const reading = netliq == null ? 'net-liquidity momentum not available'
    : `${NL[netliq]} (z ${f2(netliqZ)})${tail}. Curve z ${f2(curveZ)}, credit z ${f2(creditZ)} (+ = tighter spreads).`;
  return { netliq, curve, credit, sameWay, reading, role: LIQ_READING_ROLE };
}
