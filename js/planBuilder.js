/**
 * Code-built trade plans (owner, 2026-11-29: "single voice across the entire site"). The model decides the CALL (side, conviction, size, why);
 * this module decides the NUMBERS (entry zone, invalidation, first target) from the day's forecast lines and the price when the book is
 * published, so a plan can never contradict itself.
 *
 * Why: the Head used to write the levels as free text from nine lines and no rule tying them to the side. On 2026-11-27, 7 of 16 sized cards
 * failed the plan check (js/planCheck.js): USDJPY long with a zone of 158.95-159.62 (down p50 to up p50, the whole expected day) whose top was
 * the first target; GOLD short already through its invalidation when the 06:53 book came out, because the lines hang off the 00:00 UTC open.
 *
 * The rule, long (a short is the mirror):
 *   first target   = today's up p50 (what every consumer already reads as the first target)
 *   entry zone     = the pullback between down p50 and down p75, cut at the price if the price is already inside it
 *                    (price above down p50: wait for the dip; inside: in the zone now; between p75 and p90: the slice still left)
 *   invalidation   = down p90, or a quarter u past the zone when the zone already reaches p90
 *   no entry today = price through the invalidation, or the first target already traded, or no lines for the market
 * u = the day's p50 half-range (js/deskScore.js unitOf), the same unit the plan check uses.
 *
 * Pure: no fetch, no clock. Tested in js/planBuilder.test.mjs.
 */
import { unitOf } from './deskScore.js';

const DIR = { STRONG_LONG: 1, LONG: 1, SHORT: -1, STRONG_SHORT: -1 };
const fin = Number.isFinite;
// the market's own precision, read off its open (1.09696 -> 5, 159.29 -> 2, 3640.7 -> 1)
const decimalsOf = L => { const s = String(L?.open ?? ''); const i = s.indexOf('.'); return i < 0 ? 0 : Math.min(6, s.length - i - 1); };

/**
 * One card's plan. card: { rating, size, levels: { open, up: { p50, p75, p90 }, down: {...} } }; price: the mid when the book is published
 * (null: the open stands in, and the plan says so). Returns null for a flat or unsized card, else
 * { state: 'waiting' | 'in-zone' | 'no-entry', zone: [lo, hi] | null, invalid, target, why, basis }.
 */
export function buildPlan(card, price = null) {
  const dir = DIR[card?.rating] ?? 0;
  if (!dir || !(Number(card?.size) > 0)) return null;
  const L = card.levels, u = unitOf(L);
  const lines = s => L?.[s] && fin(L[s].p50) && fin(L[s].p75) && fin(L[s].p90);
  if (!u || !lines('up') || !lines('down')) return { state: 'no-entry', zone: null, invalid: null, target: null, why: 'no forecast lines for this market today', basis: null };
  const px = fin(price) ? price : L.open, basis = fin(price) ? 'price at publication' : 'the open (no live price at publication)';
  const d = decimalsOf(L), r = v => +v.toFixed(d);
  // work in "toward the target" terms: s = +1 long, -1 short; pull = the side the pullback comes from
  const s = dir, pull = s > 0 ? L.down : L.up, tgt = s > 0 ? L.up.p50 : L.down.p50;
  const beyond = (a, b) => (s > 0 ? a < b : a > b);   // a is further against the trade than b
  if (!beyond(px, tgt)) return { state: 'no-entry', zone: null, invalid: null, target: r(tgt), why: `the first target (${r(tgt)}) has already traded: nothing left to gain today`, basis };
  let near = pull.p50, far = pull.p75, inv = pull.p90, state = 'waiting';
  if (!beyond(px, pull.p50)) state = 'waiting';                       // price still above the pullback (long): wait for the dip to p50-p75
  else if (!beyond(px, pull.p75)) { near = px; state = 'in-zone'; }   // inside p50-p75: the zone runs from the price to p75
  else if (!beyond(px, pull.p90)) { near = px; far = pull.p90; inv = pull.p90 - s * 0.25 * u; state = 'in-zone'; }   // past p75: what is left to p90
  else return { state: 'no-entry', zone: null, invalid: r(pull.p90), target: r(tgt), why: `price (${r(px)}) is already through today's ${s > 0 ? 'down' : 'up'} p90 (${r(pull.p90)}): the plan's invalidation is behind it`, basis };
  const zone = [r(Math.min(near, far)), r(Math.max(near, far))];
  return { state, zone, invalid: r(inv), target: r(tgt), basis,
    why: state === 'waiting' ? `wait for the pullback to ${zone[0]}-${zone[1]} (today's ${s > 0 ? 'down' : 'up'} p50-p75)` : `price is in the entry zone (${zone[0]}-${zone[1]})` };
}

/**
 * The Head's timing text without price levels: the plan's numbers are code-built, so a level in the timing would disagree with them
 * (30 Nov: EURUSD timing "only on a re-take of 1.0935-1.0941" beside a built zone of 1.09545-1.0972). Clock times (13:30), percentages
 * and small counts stay; a decimal price, or a range of them, becomes "the plan's zone".
 */
export function stripLevels(t) {
  if (typeof t !== 'string' || !t) return t ?? null;
  return t.replace(/\b\d+\.\d+(?:\s*[-–]\s*\d+(?:\.\d+)?)?(?![\d%:])/g, "the plan's zone").replace(/(the plan's zone)(?:\s*(?:or|\/|,)\s*the plan's zone)+/g, '$1');
}

/**
 * Applies buildPlan to every card of a book (mutates and returns the instruments). The model's own plan is kept as `modelPlan` for audit; the
 * card's `plan` and `invalidation` carry the built numbers in the text shape every reader already parses (js/tradeWatch.js cardPlan):
 * plan.zone "lo-hi", plan.invalidation "x". A no-entry card keeps its call and says why there is no plan. prices: { instrument: mid }.
 */
export function buildBookPlans(instruments, prices = {}) {
  for (const [n, c] of Object.entries(instruments ?? {})) {
    const p = buildPlan(c, prices?.[n] ?? null); if (!p) continue;
    if (c.plan != null || c.invalidation != null) c.modelPlan = { plan: c.plan ?? null, invalidation: c.invalidation ?? null };
    const timing = c.plan && typeof c.plan === 'object' ? stripLevels(c.plan.timing ?? null) : null;
    c.plan = p.zone
      ? { zone: `${p.zone[0]}-${p.zone[1]}`, invalidation: String(p.invalid), target: String(p.target), timing, state: p.state, why: p.why, builtBy: 'code', basis: p.basis }
      : { state: 'no-entry', why: p.why, timing, builtBy: 'code', basis: p.basis };
    c.invalidation = p.zone ? `${p.invalid} (today's lines, built by code)` : null;
  }
  return instruments;
}
