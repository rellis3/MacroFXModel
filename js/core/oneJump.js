// js/core/oneJump.js: CORE BRAIN, layer 3 helper. IS A MONTH'S CHANGE REALLY ONE DAY'S JUMP? One rule, for every page and writer.
// Panel review, 1 Jan 2027: "US 2-year yields have risen 0.12 points in about a month" and "risen about 0.15 points on Thursday" stood side by side as two reasons for one dollar move.
// Without Thursday the month was 0.03 the other way: it is one move, said once. chg = core rates-read's { d1, d5, d20 }; d20.big is the largest single step inside the month.
// Pure. Tested in oneJump.test.mjs.
const fin = v => typeof v === 'number' && Number.isFinite(v);
/** A step this big (bp) is a jump; the rest of the month under REST is "nothing else happened". */
export const JUMP_BP = 8, REST_BP = 10, FLAT_BP = 5;
/** -> { bp, date, rest, word } when the month rests on one day, else null. */
export function oneJumpOf(chg) {
  const m = chg?.d20, b = m?.big ?? (fin(chg?.d1?.bp) ? { bp: chg.d1.bp, date: chg.d1.toDate } : null); if (!fin(m?.bp) || !fin(b?.bp) || !b.date) return null;
  const rest = m.bp - b.bp; if (Math.abs(b.bp) < JUMP_BP || Math.sign(b.bp) !== Math.sign(m.bp) || Math.abs(rest) >= REST_BP || Math.abs(rest) >= Math.abs(b.bp)) return null;
  return { bp: b.bp, date: b.date, rest: Math.round(rest * 10) / 10, word: Math.abs(rest) < FLAT_BP ? 'flat' : 'little changed' };
}
/** The day as it is said: "Thursday" inside the last six days, "31 Dec" before that. */
export function jumpDay(date, now) {
  const t = Date.parse(`${date}T12:00:00Z`); if (!fin(t)) return '';
  return fin(now) && now - t < 6.5 * 864e5 ? new Date(t).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }) : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
/** "flat for the month until Thursday's 0.15-point jump" */
export const jumpSay = (j, now) => `${j.word} for the month until ${jumpDay(j.date, now)}\u2019s ${(Math.abs(j.bp) / 100).toFixed(2)}-point ${j.bp > 0 ? 'jump' : 'drop'}`;
