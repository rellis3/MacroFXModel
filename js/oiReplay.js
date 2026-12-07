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
import { buildOIEntry } from './oi.js';
import { buildOiProfile } from './oiProfile.js';
import { oiStoreToLevels } from './oiConfluence.js';
import { cmeBookContracts } from './hedgingBooks.js';
import { hedgingScenario } from './hedgingScenario.js';

export const VERSION = 'oi-replay-1';
export const WINDOW_SIG = 3.5;   // ±3.5 one-day σ around the capture spot: a little past the Profile's ±3σ, so a big day still has its lines
const r8 = v => (Number.isFinite(v) ? +(+v).toPrecision(8) : null);
const r3 = v => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);
const WALLS_TYPES = new Set(['call_wall', 'put_wall', 'max_pain', 'gamma_flip', 'hvl', 'oi_volume']);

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
export async function replayOiDay(cap, { sym, sigmaPct = null, windowSig = WINDOW_SIG } = {}) {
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
  let hedge = null;
  try {
    const bk = cmeBookContracts(sym, inst, { maxDte: 3 });
    if (bk) { const half = Math.min(0.08, Math.max(0.008, (windowSig + 0.1) * rm / inst.spot)); hedge = hedgingScenario(bk.contracts, { spot: bk.spot, lo: bk.spot * (1 - half), hi: bk.spot * (1 + half), n: 81, shifts: [-2, 0, 2, 4], optMult: 1, futMult: 1 }); }
  } catch { hedge = null; }
  const prof = buildOiProfile(inst, { sym, hedge, dayMove, windowRm: windowSig, allBooks: true });
  if (!prof) return { error: 'no profile could be built from the book' };
  const lines = [];
  for (const l of prof.levels) {
    const tags = l.tags || [];
    lines.push({
      src: l.hidden ? 'book' : 'profile', type: l.type, price: r8(l.price), strength: r3(l.strength), rank: l.rank ?? null,
      book: l.hidden ? bookIdOf(tags[0]) : prof.book?.id ?? null, alsoIn: l.hidden ? [] : tags.map(bookIdOf).filter(Boolean),
      label: l.label, expect: l.expect || null, chgPct: l.chgPct ?? null, sig: r3((l.price - prof.spot) / rm),
    });
  }
  // the OI WALLS & MAX PAIN export's lines (primary + day books), as that export draws them
  for (const l of oiStoreToLevels(inst, { topWalls: null, minTier: 'moderate', maxWalls: 3 }) || []) {
    if (!WALLS_TYPES.has(l.type) || !Number.isFinite(l.price)) continue;
    if (Math.abs(l.price - inst.spot) > windowSig * rm) continue;
    lines.push({ src: 'walls', type: l.type, price: r8(l.price), strength: null, rank: null, book: null, alsoIn: [], tier: l.tier ?? null, dte: l.dte ?? null,
      label: (l.type === 'hvl' ? 'HVL' : l.type.replace(/_/g, ' ').toUpperCase()) + (l.tier ? ` (${l.tier})` : '') + (Number.isFinite(l.dte) ? ` ${l.dte}DTE` : ''), sig: r3((l.price - inst.spot) / rm) });
  }
  lines.sort((a, b) => b.price - a.price);
  return {
    spot: r8(prof.spot), dayMove: r8(rm), dayMoveSource: dmSrc ?? 'implied move to the primary expiry (no forecast or IV that day)', regime: prof.regime ?? null,
    strongBook: prof.book?.id ?? null, books: (prof.book?.buckets || []).map(b => ({ id: b.id, label: b.label, share: b.share })),
    savedAtMs: Number.isFinite(cap.savedAtMs) ? cap.savedAtMs : null, lines,
  };
}
