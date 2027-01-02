/**
 * US CREDIT IN ONE PHRASE (Desk Terminal, 2026-12-29). The Credit & liquidity section gave US credit four words at once ("easing", "wide vs 1 year", "easier than the past
 * year", "not simply easier"). Level and direction are two separate facts, so every panel now states both, in this order, from the same row of the same board:
 *   level      where the US high-yield spread sits in its past year: wide (75th percentile or above), tight (15th or below), else mid-range. The credit board's own lines.
 *   direction  its change over 20 daily prints: narrowing / widening (5bp or more either way), else little changed. When the last 10 prints went the other way by 5bp or more and it is
 *              10bp or more from its 20-print high (low), it is "off its high" ("off its low"): on 30 Dec 2026 one 5bp day made "widening" of a spread down 35bp in two weeks.
 * cb = /api/credit-board. No new reading, no forecast. Pure: tested in js/creditWords.test.mjs.
 */
import { ordinal } from './terminal/ordinal.js';
const fin = v => v != null && Number.isFinite(+v);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayMon = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[3]} ${MON[+m[2] - 1]}` : ''; };
export const HY_ID = 'BAMLH0A0HYM2';
const NUMW = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** The road behind today's spread, from the row's own daily prints (row.spark, in %): its 20-print high and low in bp, how many sessions ago, and the last 10 and 1 sessions' change. null without 21 prints. */
export function creditPath(row) {
  const s = (row?.spark ?? []).filter(fin).slice(-21).map(v => Math.round(v * 100)); if (s.length < 21) return null;
  const now = s.at(-1), hi = Math.max(...s), lo = Math.min(...s); return { now, hi, hiAgo: s.length - 1 - s.lastIndexOf(hi), lo, loAgo: s.length - 1 - s.lastIndexOf(lo), d10: now - s.at(-11), d1: now - s.at(-2) };
}
export function creditWords(cb) {
  const hy = (cb?.rows ?? []).find(r => r.id === HY_ID);
  if (!fin(hy?.oas) || !fin(hy.pctile1y)) return null;
  const level = hy.pctile1y >= 75 ? 'wide' : hy.pctile1y <= 15 ? 'tight' : 'mid-range';
  const d = hy.chg20d, P = creditPath(hy), dir = !fin(d) ? null : P && d >= 5 && P.d10 <= -5 && P.now <= P.hi - 10 ? 'off its high' : P && d <= -5 && P.d10 >= 5 && P.now >= P.lo + 10 ? 'off its low' : d >= 5 ? 'widening' : d <= -5 ? 'narrowing' : 'little changed';
  const word = [level, dir].filter(Boolean).join(', '), yrs = hy.pctile5yWindow?.years;
  const sgn = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}bp`, move = dir === 'off its high' || dir === 'off its low' ? `${sgn(P.d10)} in 10 sessions, ${sgn(d)} in 20` : fin(d) ? `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}bp in 20 sessions` : '';
  const pcts = `${ordinal(hy.pctile1y)} percentile of 1 year${fin(hy.pctile5y) ? `, ${ordinal(hy.pctile5y)} of ${yrs != null ? (yrs < 4.9 ? yrs : 5) : 5} years` : ''}`;
  // the level, the peak and the last step in one sentence
  const since = (ago, bp, at) => (at?.bp === bp && at.date ? `on ${dayMon(at.date)}` : `${NUMW[ago] || ago} session${ago === 1 ? '' : 's'} earlier`), step = P ? (P.d1 ? `; ${P.d1 > 0 ? 'up' : 'down'} ${Math.abs(P.d1)}bp on the last day` : '; unchanged on the last day') : '';
  const path = `US high yield pays ${hy.oas}bp over Treasuries, ${level === 'wide' ? 'high for the year' : level === 'tight' ? 'low for the year' : 'mid-range for the year'}${P && P.hi - P.now >= 10 && P.now - P.lo < P.hi - P.now ? `, down from ${P.hi}bp ${since(P.hiAgo, P.hi, hy.hi1y)}` : P && P.now - P.lo >= 10 ? `, up from ${P.lo}bp ${since(P.loAgo, P.lo, hy.lo1y)}` : ''}${step}${hy.asOf ? ` (close of ${dayMon(hy.asOf)})` : ''}`;
  return { path, level, dir, word, oas: hy.oas, asOf: hy.asOf ?? null, move, pcts,
    tone: cb.state === 'stress' || (level === 'wide' && dir === 'widening') ? 'dn' : level === 'wide' || dir === 'widening' ? 'gold' : 'up',
    line: `US high yield pays ${hy.oas}bp over Treasuries${hy.asOf ? ` (close of ${dayMon(hy.asOf)})` : ''}: ${level} (${pcts})${dir ? `, ${dir} (${move})` : ''}` };
}
/** The riskiest companies beside high yield as a whole (issue C07-060, 2026-12-31), so a calm average is not read as calm everywhere. Same rows of the same board; '' without both. */
export function creditTail(cb) {
  const row = id => (cb?.rows ?? []).find(r => r.id === id), hy = row(HY_ID), c = row('BAMLH0A3HYC');
  if (!fin(hy?.oas) || !fin(c?.oas) || !fin(hy.pctile1y) || !fin(c.pctile1y)) return '';
  const gap = c.pctile1y - hy.pctile1y;
  return `The riskiest US companies (rated CCC) pay ${(+c.oas).toLocaleString('en-GB')}bp over Treasuries, the ${ordinal(c.pctile1y)} percentile of a year, against the ${ordinal(hy.pctile1y)} for high yield as a whole: ${gap >= 15 ? 'the strain is in the weakest companies more than the rest' : gap <= -15 ? 'the weakest companies are less stretched than the rest' : 'the weakest are about as stretched as the rest'}.`;
}
