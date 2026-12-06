/**
 * One voice for the desk's FX calls (owner-approved 2026-12-01, prereg A24). A consistency trial ran the full desk twice on the
 * 27 Nov saved pack (same inputs): the currency biases agreed on side for 5 of 8 and the cards agreed in direction on 24 of 51,
 * against 34 of 51 for the single-prompt control. Anthropic models take no temperature, so the fix is structural. After the Head's
 * book is validated, runDesk applies, in this order:
 *   1. anchorToFactors: a currency bias against a clear FX factor composite (|z| >= 0.5) whose why does not name the factor it
 *      overrules is set to 0 (A21 asked for the reason; this enforces it); then (A25, 2026-12-06) anchorToPillars: the same against
 *      the core fundamental pillars' clear direction, unless the factors clearly disagree with the pillars;
 *   2. holdUnexplained (js/deskStability.js), stricter: a change of side must cite a feed that changed since yesterday's pack;
 *   3. derivePairCards: every pair of two of the eight G10 currencies takes its direction from the final currency biases,
 *      sign(bias[base] - bias[quote]); the Head's why and conviction stay, its size stays only when its direction agreed.
 * NOK and SEK pairs, indices, metals, energy, ags and crypto keep the Head's rating. Pure. Tested in js/deskVoice.test.mjs.
 */
import { DESK_CCYS, groupOf } from './deskPack.js';

const fin = Number.isFinite;
const side = v => Math.sign(Number(v) || 0);
const sg = v => `${v > 0 ? '+' : ''}${v}`;
export const ANCHOR_Z = 0.5;
export const STRONG_DIFF = 3;
// the factors of the scorecard (js/terminal/factorScorecardCore.js) as the Head may name them
const FACTOR_RX = /\b(carry|rates?[ -]momentum|2y|two[- ]year|value|reer|price[ -]momentum|momentum|positioning|cot|surprises?|terms[ -]of[ -]trade|tot)\b/i;
const OVERRULE_RX = /\b(overrul\w*|overrid\w*|outweigh\w*|despite|set aside)\b/i;

/** Does a currency's why name a factor as overruled? Both a factor and an overrule word must appear. */
export const namesFactorOverruled = why => typeof why === 'string' && FACTOR_RX.test(why) && OVERRULE_RX.test(why);

/** /api/fx-factors -> { USD: composite z, ... } (finite composites only); null when there are none. */
export function factorComposites(fxf) {
  if (!Array.isArray(fxf?.rows)) return null;
  const out = {};
  for (const r of fxf.rows) if (r?.ccy && fin(r?.composite?.z)) out[r.ccy] = r.composite.z;
  return Object.keys(out).length ? out : null;
}

/** Step 1. Mutates book.currencies; returns the anchored list [{ ccy, wanted, composite, why }]. */
export function anchorToFactors(book, factors) {
  const anchored = [];
  if (!book?.currencies || !factors) return anchored;
  for (const [c, v] of Object.entries(book.currencies)) {
    const z = Number(factors[c]), b = Number(v?.bias);
    if (!fin(z) || !fin(b) || Math.abs(z) < ANCHOR_Z || side(b) === 0 || side(b) === side(z)) continue;
    if (namesFactorOverruled(v.why)) continue;
    v.anchored = { wanted: b, composite: z, why: 'against the factor composite without naming the factor overruled' };
    v.bias = 0;
    v.why = `${v.why ? `${v.why} ` : ''}(Set to 0 by code: ${sg(b)} went against the factor composite ${sg(+z.toFixed(2))} without naming the factor overruled.)`;
    anchored.push({ ccy: c, wanted: b, composite: z, why: v.anchored.why });
  }
  return anchored;
}

// prereg A25 (owner 2026-12-06, the desk anchor "layered"): the core fundamental pillars also anchor, after the factor check. A currency
// bias against the pillars' clear direction (|composite| >= PILLAR_BAND, the core's CORE_DEADBAND in js/core/fundamentalCore.js) whose why
// names no pillar overruled is set to 0, unless the factor composite clearly disagrees with the pillars (|z| >= ANCHOR_Z on the other side:
// the factor veto of forge/DESK_ANCHOR_COMPOSITE_PREREG.md arm c, so the layered direction is 0). A bias already at 0 is left alone.
export const PILLAR_BAND = 0.15;
const PILLAR_RX = /\b(fundamentals?|pillars?|macro scorecard|rates?|policy|inflation|growth|labou?r|jobs|employment|demand|external|current account|trade balance)\b/i;

/** Does a currency's why name a pillar as overruled? Both a pillar and an overrule word must appear. */
export const namesPillarOverruled = why => typeof why === 'string' && PILLAR_RX.test(why) && OVERRULE_RX.test(why);

/** /api/core/fundamental-core (the envelope or its data) -> { USD: composite, ... } (finite composites only); null when there are none. */
export function pillarComposites(core) {
  const cur = core?.data?.currencies ?? core?.currencies;
  if (!cur || typeof cur !== 'object') return null;
  const out = {};
  for (const [c, r] of Object.entries(cur)) if (fin(r?.composite)) out[c] = r.composite;
  return Object.keys(out).length ? out : null;
}

/** Step 1b (A25). Mutates book.currencies; returns the anchored list [{ ccy, wanted, pillars, factors, why }]. */
export function anchorToPillars(book, pillars, factors = null) {
  const anchored = [];
  if (!book?.currencies || !pillars) return anchored;
  for (const [c, v] of Object.entries(book.currencies)) {
    const p = Number(pillars[c]), b = Number(v?.bias), z = Number(factors?.[c]);
    if (!fin(p) || !fin(b) || Math.abs(p) < PILLAR_BAND || side(b) === 0 || side(b) === side(p)) continue;
    if (fin(z) && Math.abs(z) >= ANCHOR_Z && side(z) !== side(p)) continue;   // the factor veto
    if (namesPillarOverruled(v.why)) continue;
    v.anchoredPillars = { wanted: b, pillars: p, factors: fin(z) ? z : null, why: 'against the fundamental pillars without naming the pillar overruled' };
    v.bias = 0;
    v.why = `${v.why ? `${v.why} ` : ''}(Set to 0 by code: ${sg(b)} went against the fundamental pillars ${sg(+p.toFixed(2))} without naming the pillar overruled.)`;
    anchored.push({ ccy: c, wanted: b, pillars: p, factors: fin(z) ? z : null, why: v.anchoredPillars.why });
  }
  return anchored;
}

/** Is this instrument a pair of two of the eight G10 currencies (not NOK/SEK)? Returns [base, quote] or null. */
export function g10Legs(name) {
  const g = groupOf(name);
  if (g !== 'fx_majors' && g !== 'fx_crosses') return null;
  const b = name.slice(0, 3), q = name.slice(3, 6);
  return DESK_CCYS.includes(b) && DESK_CCYS.includes(q) ? [b, q] : null;
}

export function ratingFromDiff(d) {
  if (!fin(d) || d === 0) return 'FLAT';
  const strong = Math.abs(d) >= STRONG_DIFF;
  return d > 0 ? (strong ? 'STRONG_LONG' : 'LONG') : (strong ? 'STRONG_SHORT' : 'SHORT');
}
const DIR = { STRONG_LONG: 1, LONG: 1, FLAT: 0, SHORT: -1, STRONG_SHORT: -1 };

/**
 * Step 3. Mutates book.instruments. For every G10 pair with both legs' biases: rating from the legs; the Head's rating kept as
 * `modelRating` when it differs; size kept when the Head's direction equals the derived one, else 0 (and its plan moved aside).
 * Returns { derived: n, derivedChanged: [{ name, from, to, size }] }.
 */
export function derivePairCards(book) {
  const out = { derived: 0, derivedChanged: [] };
  const cur = book?.currencies ?? {};
  for (const [n, c] of Object.entries(book?.instruments ?? {})) {
    const legs = g10Legs(n); if (!legs || !c) continue;
    const bb = Number(cur[legs[0]]?.bias), bq = Number(cur[legs[1]]?.bias);
    if (!fin(bb) || !fin(bq)) continue;
    const d = bb - bq, to = ratingFromDiff(d), from = c.rating;
    out.derived++;
    c.derived = { from: `${legs[0]} ${sg(bb)} - ${legs[1]} ${sg(bq)} = ${sg(d)}` };
    if (from === to) continue;
    c.modelRating = from; c.rating = to;
    const sameDir = (DIR[from] ?? null) === DIR[to];
    const wasSize = c.size ?? null;
    if (!sameDir) {
      if (to === 'FLAT') c.why = `${c.why ? `${c.why} ` : ''}(Direction from the currency legs (${c.derived.from}): FLAT, the legs net to 0; the Head wrote ${from}${Number(wasSize) > 0 ? ', so no position today' : ''}.)`;
      else if (Number(wasSize) > 0) c.why = `${c.why ? `${c.why} ` : ''}(Direction from the currency legs (${c.derived.from}): ${to}; the Head sized the other side, so no position today.)`;
      else c.why = `${c.why ? `${c.why} ` : ''}(Direction from the currency legs (${c.derived.from}): ${to}; the Head wrote ${from}.)`;
      c.size = 0;
      if (c.plan != null || c.invalidation != null) { c.modelPlan = { plan: c.plan ?? null, invalidation: c.invalidation ?? null }; c.plan = null; c.invalidation = null; }
    }
    out.derivedChanged.push({ name: n, from, to, size: c.size ?? null, ...(sameDir ? {} : { headSize: wasSize }) });
  }
  return out;
}
