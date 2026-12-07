/**
 * OI REPLAY: every scraped OI line for one market on one archived capture day, for the OI Replay page (oi-replay.html, GET /api/oi-replay).
 *
 * Like the Forecast Replay, but the lines are the options book's instead of the vol forecast's. Each nightly QuikStrike capture is archived as
 * `oi_raw_<date>` (KV, then R2 archive/oi_raw/), and this replays one market's capture through the SAME code the live pipeline uses:
 *   buildOIEntry (js/oi.js)  ->  the hedging map (maxDte 3)  ->  buildOiProfile with allBooks (js/oiProfile.js, the OI Lab v2 "All lines" build)
 * plus the lines the OI WALLS & MAX PAIN export draws (oiStoreToLevels, js/oiConfluence.js). No new maths: the one-day move is that day's vol
 * forecast σ (vol_forecast_<date> ladder.sigma_daily_pct), exactly as /api/oi-profile/export does live, with the same refMove fallback.
 *
 * Every line carries a source so the page can switch groups on and off:
 *   src 'profile'  the strongest-gamma book's lines, the ones the OI Profile indicator draws (walls, gamma peak, nodes, zero gamma, flips, max pain, volume, exp move)
 *   src 'book'     a line from another expiry book (0–1d, 2–7d, 8–45d, 46+d) that the Profile hides; strength is against the biggest gamma in ANY book
 *   src 'walls'    the OI WALLS & MAX PAIN export's lines (primary expiry walls with tier, max pain, gamma flip, HVL, volume)
 * Lines are in SPOT terms (the capture's basis taken off), so they sit on OANDA candles. This describes the book; it is not a signal.
 *
 * Pure apart from buildOIEntry being async: no fetch (skipLiveQuote), no clock. Tested in js/oiReplay.test.mjs.
 */
import { buildOIEntry, oiBookLegs } from './oi.js';
import { buildOiProfile } from './oiProfile.js';
import { oiStoreToLevels } from './oiConfluence.js';
import { cmeBookContracts } from './hedgingBooks.js';
import { hedgingScenario } from './hedgingScenario.js';

export const VERSION = 'oi-replay-1';
export const WINDOW_SIG = 3.5;   // ±3.5 one-day σ around the capture spot: a little past the Profile's ±3σ, so a big day still has its lines
const r8 = v => (Number.isFinite(v) ? +(+v).toPrecision(8) : null);
const r3 = v => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);
const WALLS_TYPES = new Set(['call_wall', 'put_wall', 'max_pain', 'gamma_flip', 'hvl', 'oi_volume']);
// Profile lines read off the whole store record, not the per-expiry legs: a DTE range does not re-cut them
const WHOLE_BOOK = new Set(['max_pain', 'gex_flip', 'vanna_flip', 'charm_flip', 'oi_volume', 'exp_hi', 'exp_lo']);

/** The expiry-book tag a Profile line carries ("0–1d") -> a stable id the page toggles on. */
export function bookIdOf(tag) {
  const t = String(tag || '').replace(/[–-]/g, '-');
  if (/^0-1/.test(t)) return 'd0_1';
  if (/^2-7/.test(t)) return 'd2_7';
  if (/^8-45/.test(t)) return 'd8_45';
  if (/^46/.test(t)) return 'd46p';
  return null;
}

/**
 * cap: one market's archived capture ({ rawOI, rawChg, rawVol, rawIV, rawIVTerm, spot, futures, basis, dte, savedAtMs }).
 * opts: { sym (the store key, 'EUR/USD' / 'NAS100_USD'), sigmaPct (that day's forecast one-day σ in %, or null), windowSig }
 * Returns { spot, dayMove, dayMoveSource, regime, strongBook, books, savedAtMs, lines } or { error }.
 */
export async function replayOiDay(cap, { sym, sigmaPct = null, windowSig = WINDOW_SIG, dteMin = null, dteMax = null } = {}) {
  if (!cap?.rawOI) return { error: 'no OI ladder in the capture' };
  const entry = await buildOIEntry({
    pair: sym, rawOI: cap.rawOI, rawChg: cap.rawChg || '', rawVol: cap.rawVol || '', rawIV: cap.rawIV || '', rawIVTerm: cap.rawIVTerm || '',
    dteRaw: Number.isFinite(cap.dte) ? cap.dte : NaN, spotRaw: Number.isFinite(cap.spot) ? cap.spot : NaN, futuresRaw: Number.isFinite(cap.futures) ? cap.futures : NaN,
    manualFutures: Number.isFinite(cap.futures), skipLiveQuote: true,
  });
  if (!entry || entry.error || !entry.inst?.spot) return { error: entry?.error || 'the capture did not build' };
  const inst = entry.inst; inst.pair = inst.pair || sym;
  // no forecast that day: the options' own one-day move (ATM IV / √252, the term point nearest 7 DTE when there is no smile), as the oi-level-map
  // replay does. NOT inst.refMove, which is the move to the PRIMARY expiry (NQ: ±2,300 points to a 6-week expiry) and would draw a month's window.
  let dayMove = sigmaPct > 0 ? inst.spot * sigmaPct / 100 : null, dmSrc = dayMove ? 'forecast' : null;
  if (!dayMove) {
    const pts = (inst.ivTermStructure?.points || []).filter(q => q && q.iv > 0 && q.dte >= 2).sort((x, y) => Math.abs(x.dte - 7) - Math.abs(y.dte - 7));
    const iv = inst.ivDynamics?.atmIV > 0 ? inst.ivDynamics.atmIV : pts[0]?.iv ?? null;
    if (iv > 0) { dayMove = inst.spot * iv / 100 / Math.sqrt(252); dmSrc = 'options implied (no forecast that day)'; }
  }
  const rm = dayMove ?? (inst.refMove?.move > 0 ? inst.refMove.move : inst.spot * 0.01);
  // DTE RANGE (optional): rebuild the gamma book from only the expiries with dteMin <= DTE <= dteMax, so walls, gamma peak, nodes and the strongest
  // book are those of that slice (not a show/hide of the fixed buckets). The hedging map's zero gamma reads the ≤3-day book as live, clipped to the range.
  // Whole-book lines (the store's max pain and GEX flip, vanna/charm flips, volume magnets, the implied-move edges) are NOT re-cut: tagged wholeBook.
  const ranged = Number.isFinite(dteMin) || Number.isFinite(dteMax);
  const lo = Number.isFinite(dteMin) ? dteMin : -Infinity, hi = Number.isFinite(dteMax) ? dteMax : Infinity;
  let legsOpt = {};
  if (ranged) {
    const bk0 = oiBookLegs(inst);
    const legs = (bk0?.legs || []).filter(l => Number.isFinite(l.dte) && l.dte >= lo && l.dte <= hi);
    if (!legs.length) return { error: `no expiry between ${dteMin ?? 0} and ${dteMax ?? '∞'} days` };
    legsOpt = { legs, mult: bk0.mult, flat: bk0.flat };
  }
  let hedge = null;
  const hMax = Math.min(3, hi);
  if (hMax >= lo) try {
    const bk = cmeBookContracts(sym, inst, { maxDte: hMax });
    if (bk && lo > 0) bk.contracts = bk.contracts.filter(c => c.T * 365 >= Math.max(0.25, lo) - 1e-9);
    if (bk?.contracts?.length) { const half = Math.min(0.08, Math.max(0.008, (windowSig + 0.1) * rm / inst.spot)); hedge = hedgingScenario(bk.contracts, { spot: bk.spot, lo: bk.spot * (1 - half), hi: bk.spot * (1 + half), n: 81, shifts: [-2, 0, 2, 4], optMult: 1, futMult: 1 }); }
  } catch { hedge = null; }
  const prof = buildOiProfile(inst, { sym, hedge, dayMove, windowRm: windowSig, allBooks: true, ...legsOpt });
  if (!prof) return { error: 'no profile could be built from the book' };
  const lines = [];
  for (const l of prof.levels) {
    const tags = l.tags || [];
    lines.push({
      src: l.hidden ? 'book' : 'profile', type: l.type, price: r8(l.price), strength: r3(l.strength), rank: l.rank ?? null,
      book: l.hidden ? bookIdOf(tags[0]) : prof.book?.id ?? null, alsoIn: l.hidden ? [] : tags.map(bookIdOf).filter(Boolean),
      label: l.label, expect: l.expect || null, chgPct: l.chgPct ?? null, sig: r3((l.price - prof.spot) / rm), wholeBook: !l.hidden && WHOLE_BOOK.has(l.type),
    });
  }
  // the OI WALLS & MAX PAIN export's lines (primary + day books), as that export draws them
  for (const l of oiStoreToLevels(inst, { topWalls: null, minTier: 'moderate', maxWalls: 3 }) || []) {
    if (!WALLS_TYPES.has(l.type) || !Number.isFinite(l.price)) continue;
    if (Math.abs(l.price - inst.spot) > windowSig * rm) continue;
    lines.push({ src: 'walls', type: l.type, price: r8(l.price), strength: null, rank: null, book: null, alsoIn: [], tier: l.tier ?? null, dte: l.dte ?? null, wholeBook: true,
      label: (l.type === 'hvl' ? 'HVL' : l.type.replace(/_/g, ' ').toUpperCase()) + (l.tier ? ` (${l.tier})` : '') + (Number.isFinite(l.dte) ? ` ${l.dte}DTE` : ''), sig: r3((l.price - inst.spot) / rm) });
  }
  lines.sort((a, b) => b.price - a.price);
  return {
    spot: r8(prof.spot), dayMove: r8(rm), dayMoveSource: dmSrc ?? 'implied move to the primary expiry (no forecast or IV that day)', regime: prof.regime ?? null,
    strongBook: prof.book?.id ?? null, books: (prof.book?.buckets || []).map(b => ({ id: b.id, label: b.label, share: b.share })),
    savedAtMs: Number.isFinite(cap.savedAtMs) ? cap.savedAtMs : null, dteRange: ranged ? [Number.isFinite(dteMin) ? dteMin : null, Number.isFinite(dteMax) ? dteMax : null] : null,
    expiries: (oiBookLegs(inst)?.legs || []).map(l => l.dte).filter(Number.isFinite).sort((a, b) => a - b), lines,
  };
}
