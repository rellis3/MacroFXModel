/**
 * US CREDIT IN ONE PHRASE (Desk Terminal, 2026-12-29). The Credit & liquidity section gave US credit four words at once ("easing", "wide vs 1 year", "easier than the past
 * year", "not simply easier"). Level and direction are two separate facts, so every panel now states both, in this order, from the same row of the same board:
 *   level      where the US high-yield spread sits in its past year: wide (75th percentile or above), tight (15th or below), else mid-range. The credit board's own lines.
 *   direction  its change over 20 daily prints: narrowing / widening (5bp or more either way), else little changed.
 * cb = /api/credit-board. No new reading, no forecast. Pure: tested in js/creditWords.test.mjs.
 */
import { ordinal } from './terminal/ordinal.js';
const fin = v => v != null && Number.isFinite(+v);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayMon = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[3]} ${MON[+m[2] - 1]}` : ''; };
export const HY_ID = 'BAMLH0A0HYM2';
export function creditWords(cb) {
  const hy = (cb?.rows ?? []).find(r => r.id === HY_ID);
  if (!fin(hy?.oas) || !fin(hy.pctile1y)) return null;
  const level = hy.pctile1y >= 75 ? 'wide' : hy.pctile1y <= 15 ? 'tight' : 'mid-range';
  const d = hy.chg20d, dir = !fin(d) ? null : d >= 5 ? 'widening' : d <= -5 ? 'narrowing' : 'little changed';
  const word = [level, dir].filter(Boolean).join(', '), yrs = hy.pctile5yWindow?.years;
  const move = fin(d) ? `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}bp in 20 sessions` : '';
  const pcts = `${ordinal(hy.pctile1y)} percentile of 1 year${fin(hy.pctile5y) ? `, ${ordinal(hy.pctile5y)} of ${yrs != null ? (yrs < 4.9 ? yrs : 5) : 5} years` : ''}`;
  return { level, dir, word, oas: hy.oas, asOf: hy.asOf ?? null, move, pcts,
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
