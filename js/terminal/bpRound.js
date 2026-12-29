// js/terminal/bpRound.js: ONE rounding for priced paths and policy gaps (site review 2026-12-29). A stored -46.5 read "-46bp" on a fold bar, "-47bp" on the
// board inside it and "-46.5bp" on a third, because each file rounded its own way (Math.round takes a negative half towards zero, toFixed away from it).
// The rule: whole basis points, halves away from zero, the minus sign as "−", and no signed zero. Pure: no DOM, no fetch.
const fin = v => v != null && v !== '' && Number.isFinite(+v);

/** Whole basis points, halves away from zero (−46.5 -> −47, 262.5 -> 263); never −0. null for no number. The tiny nudge keeps a half that floating point stored as 137.49999999 a half. */
export function roundBp(v) {
  if (!fin(v)) return null;
  const n = Math.round(Math.abs(+v) + 1e-9);
  return n === 0 ? 0 : +v < 0 ? -n : n;
}
/** "+57bp", "−47bp", "0bp"; "–" for no number. */
export function bpWhole(v) {
  const n = roundBp(v);
  return n == null ? '–' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}bp`;
}
/** The stored figure for a hover beside a rounded one: "−46.5bp"; '' when the rounded figure already says it. */
export function bpExact(v, dp = 1) {
  if (!fin(v)) return '';
  const x = Math.round(Math.abs(+v) * 10 ** dp) / 10 ** dp;
  return x === Math.abs(roundBp(v)) ? '' : `${+v < 0 ? '−' : '+'}${x}bp`;
}
/** Each bank's policy rate less the Fed's, whole bp by the rule above, from /api/policy-rates rates. {} with no Fed rate. */
export function policyGapsBp(rates = {}) {
  const usd = rates?.USD?.rate, out = {};
  if (!fin(usd)) return out;
  for (const [c, v] of Object.entries(rates)) if (c !== 'USD' && fin(v?.rate)) out[c] = roundBp((+v.rate - +usd) * 100);
  return out;
}
