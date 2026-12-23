// js/terminal/jarvisCcyCore.js: the pure half of Jarvis's CURRENCIES view. SINCE 2026-12-03 (core brain switch, owner: "today" = since 00:00 London) a currency's strength today is the
// core's TODAY window (/api/core/ccy-strength data.ccys[CCY].today.score: one weighted fit across the 28 pairs since 00:00 London, in σ = a normal move for the time of day): fromCore.
// The pair tubes are still each pair's open-to-now move divided by its own usual open-to-close move (forecast.oc_median, /api/vol-forecast/live): pairMoves.
// ccyStrength (the old average of clipped pair moves) is kept for the core compare only (js/core/ccyStrength.js, way 'jarvis-ccy'); no view reads it.
// No model, no forecast: it describes how far each currency has travelled so far today.
import { spokenName } from './jarvisNames.js';
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
export const CCY_NAMES = { USD: 'the dollar', EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', AUD: 'the Australian dollar', NZD: 'the kiwi', CAD: 'the Canadian dollar', CHF: 'the Swiss franc' };
export const CAP = 3;            // a pair's move is clipped at three times its usual move, as in CANDLES
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const clip = v => Math.max(-CAP, Math.min(CAP, v));

/** vol = /api/vol-forecast/live `instruments` -> [{ key, base, quote, ratio }] biggest first (ratio = open-to-now ÷ usual open-to-close, clipped at ±CAP). */
export function pairMoves(vol) {
  if (!vol || typeof vol !== 'object') return [];
  const pairs = [];
  for (let i = 0; i < CCYS.length; i++) for (let j = i + 1; j < CCYS.length; j++) {
    const a = CCYS[i], b = CCYS[j];
    let key = a + b, flip = 1, v = vol[key]; if (!v) { key = b + a; v = vol[key]; flip = -1; } if (!v) continue;
    const oc = num(v.oc), noise = num(v.forecast?.oc_median); if (oc == null || !(noise > 0)) continue;
    pairs.push({ key, base: flip === 1 ? a : b, quote: flip === 1 ? b : a, ratio: clip(oc / noise) });
  }
  return pairs.sort((x, y) => Math.abs(y.ratio) - Math.abs(x.ratio));
}

/**
 * The view's data from the core (owner 2026-12-03): core = the /api/core/ccy-strength envelope, vol = /api/vol-forecast/live `instruments` (for the pair tubes only).
 * Returns the same shape the view always read, { list: [{ ccy, s, n }] strongest first, pairs, minPairs }: s = the core today score in σ (was: mean of clipped
 * usual-move ratios; both are "normal moves", so CAP, FLAT and the sphere scale are unchanged), n = the window's fitted pairs × 2 ÷ 8 (28 -> 7).
 * null when the core has no today window (the view shows its no-data state; no fallback to the old average).
 */
export function fromCore(core, vol) {
  const w = core?.data?.windows?.today;
  if (!core?.ok || !w?.available) return null;
  const n = Number.isFinite(Number(w.pairs)) ? Math.round((Number(w.pairs) * 2) / CCYS.length) : null;
  const list = CCYS.map(c => ({ ccy: c, s: num(core.data.ccys?.[c]?.today?.score), n })).filter(r => r.s != null).sort((x, y) => y.s - x.s);
  if (list.length < CCYS.length) return null;
  return { list, pairs: pairMoves(vol), minPairs: n, lead: w.lead ?? null, source: 'core today (since 00:00 London)' };
}

/** OLD WAY (compare only). vol = /api/vol-forecast/live `instruments`. Returns { list: [{ ccy, s, n }] strongest first, pairs: [{ key, base, quote, ratio }] biggest first, minPairs } or null when too little data. */
export function ccyStrength(vol) {
  if (!vol || typeof vol !== 'object') return null;
  const sum = {}, cnt = {}, pairs = [];
  for (const c of CCYS) { sum[c] = 0; cnt[c] = 0; }
  for (let i = 0; i < CCYS.length; i++) for (let j = i + 1; j < CCYS.length; j++) {
    const a = CCYS[i], b = CCYS[j];
    let key = a + b, flip = 1, v = vol[key]; if (!v) { key = b + a; v = vol[key]; flip = -1; } if (!v) continue;
    const oc = num(v.oc), noise = num(v.forecast?.oc_median); if (oc == null || !(noise > 0)) continue;
    const base = flip === 1 ? a : b, quote = flip === 1 ? b : a, r = clip(oc / noise);
    sum[base] += r; sum[quote] -= r; cnt[base]++; cnt[quote]++; pairs.push({ key, base, quote, ratio: r });
  }
  if (pairs.length < 12 || CCYS.some(c => cnt[c] < 3)) return null;
  const list = CCYS.map(c => ({ ccy: c, s: sum[c] / cnt[c], n: cnt[c] })).sort((x, y) => y.s - x.s);
  pairs.sort((x, y) => Math.abs(y.ratio) - Math.abs(x.ratio));
  return { list, pairs, minPairs: Math.min(...CCYS.map(c => cnt[c])) };
}

/** Ring radius for rank i (0 = strongest = inner ring). */
export const ringRadius = i => 0.6 + i * 0.17;
/** Where a sphere sits: ring i of 8 (0 = inner), angle a, tilted about X by tx and about Z by tz. Writes [x, y, z] into out (no allocation). */
export function orbitPos(i, a, tx, tz, out) {
  const r = ringRadius(i), x = r * Math.cos(a), z = r * Math.sin(a);
  const y1 = -z * Math.sin(tx), z1 = z * Math.cos(tx);
  out[0] = x * Math.cos(tz) - y1 * Math.sin(tz); out[1] = x * Math.sin(tz) + y1 * Math.cos(tz); out[2] = z1; return out;
}
/** Sphere SIZE shows the SIZE of the move, whatever its direction (a review found the old signed scale drew the weakest currency smallest, hiding a big fall).
 *  Returns the radius as a fraction 0..1 of the biggest sphere, so the drawn AREA is proportional to |strength| on one fixed scale (CAP usual moves = full size; strength is an
 *  average of capped pair moves, so it can never pass CAP). A floor (FLOOR of the radius) keeps a still currency visible; the floor is the only place area is not proportional. */
export const FLOOR = 0.16;
export const sizeOf = (s, cap = CAP) => Math.max(FLOOR, Math.sqrt(Math.min(1, Math.abs(Number(s) || 0) / cap)));
/** Direction: 'up' / 'dn' / 'flat' (|strength| under FLAT usual moves counts as barely moved), and its glyph, the second cue beside colour. */
export const FLAT = 0.12;
export const dirOf = s => (Math.abs(s) < FLAT ? 'flat' : s > 0 ? 'up' : 'dn');
export const arrowOf = s => ({ up: '▲', dn: '▼', flat: '–' })[dirOf(s)];
/** Orbit speed is DECORATION in the view (every sphere turns at the same slow rate). Kept for callers: |strength| against the biggest, 0..1. */
export const speedOf = (s, maxAbs) => (maxAbs > 0 ? Math.min(1, Math.abs(s) / maxAbs) : 0);
export const signed = v => { const a = Math.abs(v).toFixed(2); return Number(a) === 0 ? '0.00' : `${v >= 0 ? '+' : '-'}${a}`; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/** The spoken line, or null without data. */
export function ccyScript(R) {
  if (!R?.list?.length) return null;
  const hi = R.list[0], lo = R.list[R.list.length - 1], p = R.pairs?.[0];
  const spoke = spokenName;
  const dirWord = p?.ratio >= 0 ? 'up' : 'down';
  // no leader is named when the currencies are flat (Helix review 0.9): under FLAT usual moves a "strongest" is noise
  // and with the core's own answer only the end it names (its gap past the window's noise floor) is said (2026-12-23)
  const up = dirOf(hi.s) === 'up' && (!R.lead || R.lead.leader === hi.ccy), dn = dirOf(lo.s) === 'dn' && (!R.lead || R.lead.laggard === lo.ccy);
  const lead = up && dn ? `${cap(CCY_NAMES[hi.ccy])} is the strongest of the eight majors so far today, and ${CCY_NAMES[lo.ccy]} the weakest.`
    : up ? `${cap(CCY_NAMES[hi.ccy])} is the strongest of the eight majors so far today; none of them is clearly weaker than the rest.`
    : dn ? `${cap(CCY_NAMES[lo.ccy])} is the weakest of the eight majors so far today; none of them is clearly stronger than the rest.`
    : R.lead ? 'There is no clear leader among the eight majors so far today: the gaps at both ends are inside ordinary noise.' : 'There is no clear leader among the eight majors so far today: every one is close to flat.';
  const how = R.source ? 'Each currency is scored by one fit across all twenty-eight pairs since midnight London, in normal moves for the time of day.' : 'Each currency is scored as the average of its pair moves against their usual size.';
  return `${lead} ${how}${p ? ` The biggest single pair move is ${spoke(p.key)}, ${dirWord} ${Math.abs(p.ratio).toFixed(1)} times its usual move.` : ''} This describes the day so far; it is not a forecast.`;
}
