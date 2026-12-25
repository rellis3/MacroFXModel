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
import { oiBookLegs, oiExpiryBasis, buildGexProfile, futuresIsInverted, oiFuturesTermsPrice, oiScaleRawPrices, oiSpec } from './oi.js';
import { gammaFlip as gammaFlipOf } from './gammaFlow.js';
import { buildOiProfile } from './oiProfile.js';
import { oiStoreToLevels } from './oiConfluence.js';
import { cmeBookContracts } from './hedgingBooks.js';
import { hedgingScenario } from './hedgingScenario.js';
import { buildPlaced, buildPlacedNear } from './oiCaptureLevels.js';

export const VERSION = 'oi-replay-5';   // 5: each expiry on its own future's basis, days to expiry counted to the expiry date
export const WINDOW_SIG = 3.5;   // ±3.5 one-day σ around the capture spot: a little past the Profile's ±3σ, so a big day still has its lines
const r8 = v => (Number.isFinite(v) ? +(+v).toPrecision(8) : null);
const r3 = v => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);
const WALLS_TYPES = new Set(['call_wall', 'put_wall', 'max_pain', 'gamma_flip', 'hvl', 'oi_volume']);
// Profile lines read off the whole store record, not the per-expiry legs: a DTE range does not re-cut them
const WHOLE_BOOK = new Set(['max_pain', 'gex_flip', 'vanna_flip', 'charm_flip', 'oi_volume', 'exp_hi', 'exp_lo']);

/**
 * The capture's strike x expiry matrix header (docs/OI_RAW_LAYER0_SPEC.md 4.1): the underlying futures code per expiry column with its
 * settle (code in column 1, its price in column 0 of the NEXT line), the DTE per column, and the rows (strike, (call, put) per column).
 * Prices in CME terms. -> { und: [{ code, settle }], dtes: [], rows: [{ strike, cp }] } or null.
 */
export function parseMatrixHeader(raw) {
  if (!raw) return null;
  const lines = String(raw).replace(/\r/g, '').split('\n');
  const hdr = lines.findIndex(ln => { const c = ln.split('\t').map(x => x.trim()).filter(Boolean); return c.length >= 2 && c.every(x => x === 'C' || x === 'P'); });
  if (hdr < 0) return null;
  let sr = lines.findIndex((ln, i) => i < hdr && (ln.split('\t')[0] || '').trim().toUpperCase() === 'STRIKE');
  if (sr < 0) sr = hdr;
  const num = t => { const v = String(t ?? '').replace(/,/g, '').trim(); return /^-?\d+(\.\d+)?$/.test(v) ? +v : null; };
  const und = [];
  for (let i = 0; i < sr; i++) {
    const code = (lines[i].split('\t')[1] || '').trim();
    if (code) und.push({ code, settle: num((lines[i + 1] || '').split('\t')[0]) });
  }
  const dtes = [];
  for (let i = sr + 1; i < hdr; i++) { const m = /^\s*(-?\d+)\s*DTE/.exec(lines[i].split('\t')[0] || ''); if (m) dtes.push(+m[1]); }
  const nExp = Math.floor(lines[hdr].split('\t').filter(x => x.trim()).length / 2);
  const rows = [];
  for (const ln of lines.slice(hdr + 1)) {
    const c = ln.split('\t'), k = num(c[0]);
    if (!(k > 0)) continue;
    const cp = [];
    for (let e = 0; e < nExp; e++) cp.push([num(c[1 + 2 * e]) ?? 0, num(c[2 + 2 * e]) ?? 0]);
    rows.push({ strike: k, cp });
  }
  return { und, dtes, rows };
}

/** Yesterday's session per strike: the capture's rawChg (OI change at the prior settlement), summed over the expiries in [lo, hi] DTE,
 * strikes in spot terms (calls/puts swapped on the inverted pairs, as the live build does). -> [{ price, callChg, putChg }] */
export function positioning(cap, inst, { lo = -Infinity, hi = Infinity, near = Infinity } = {}) {
  const pair = inst.pair || '', ps = oiSpec(pair)?.priceScale ?? 1, basis = Number.isFinite(inst.basis) ? inst.basis : 0, inv = futuresIsInverted(pair);
  const raw = cap.rawChg && ps !== 1 ? oiScaleRawPrices(cap.rawChg, 'matrix', ps) : cap.rawChg;
  const m = parseMatrixHeader(raw);
  if (!m || !m.rows.length) return [];
  const cols = oiExpiryBasis(inst)?.cols ?? [], dtes = cols.length ? cols.map(c => c.dte) : m.dtes.length ? m.dtes : (parseMatrixHeader(cap.rawOI)?.dtes || []);
  const out = [];
  for (const r of m.rows) {
    let c = 0, p = 0;
    r.cp.forEach(([a, b], e) => { const d = dtes[e]; if (!Number.isFinite(d) || (d >= lo && d <= hi)) { c += a; p += b; } });
    if (!c && !p) continue;
    const price = basis !== 0 || inv ? (inv ? 1 / r.strike - basis : r.strike - basis) : r.strike;
    if (Math.abs(price - inst.spot) > near) continue;
    out.push(inst.cpSwapped ? { price: r8(price), callChg: p, putChg: c } : { price: r8(price), callChg: c, putChg: p });
  }
  return out.sort((a, b) => b.price - a.price);
}

/** The gamma flip of the expiries in [lo, hi] DTE (the zero crossing of their summed net GEX), spot terms; null when none. */
function rangeGammaFlip(inst, lo, hi) {
  const legs = (oiBookLegs(inst)?.legs || []).filter(l => Number.isFinite(l.dte) && l.dte >= lo && l.dte <= hi);
  if (!legs.length) return null;
  const by = new Map();
  for (const l of legs) l.strikes.forEach((k, i) => { const v = by.get(k) || [0, 0]; v[0] += l.calls[i] || 0; v[1] += l.puts[i] || 0; by.set(k, v); });
  const ks = [...by.keys()].sort((a, b) => a - b);
  try { const gp = buildGexProfile(ks, ks.map(k => by.get(k)[0]), ks.map(k => by.get(k)[1]), inst.spot, inst.pair); const f = gammaFlipOf(gp, inst.spot); return Number.isFinite(f) ? f : null; }
  catch { return null; }
}

/** The book by strike for the expiries in [lo, hi] DTE, spot terms, within `near` of spot: open interest per side and the net gamma of the summed
 * book (the same sum and the same buildGexProfile call as rangeGammaFlip above, so its zero crossing is that flip). -> [{ price, callOI, putOI, netGex }] */
export function strikeBook(inst, { lo = -Infinity, hi = Infinity, near = Infinity } = {}) {
  const legs = (oiBookLegs(inst)?.legs || []).filter(l => !Number.isFinite(l.dte) || (l.dte >= lo && l.dte <= hi));
  if (!legs.length) return [];
  const by = new Map();
  for (const l of legs) l.strikes.forEach((k, i) => { const v = by.get(k) || [0, 0]; v[0] += l.calls[i] || 0; v[1] += l.puts[i] || 0; by.set(k, v); });
  const ks = [...by.keys()].filter(Number.isFinite).sort((a, b) => a - b);
  let gp = [];
  try { gp = buildGexProfile(ks, ks.map(k => by.get(k)[0]), ks.map(k => by.get(k)[1]), inst.spot, inst.pair) || []; } catch { gp = []; }
  const g = new Map(gp.map(r => [r.strike, r.netGex]));
  return ks.filter(k => Math.abs(k - inst.spot) <= near && (by.get(k)[0] || by.get(k)[1]))
    .map(k => ({ price: r8(k), callOI: by.get(k)[0], putOI: by.get(k)[1], netGex: Number.isFinite(g.get(k)) ? Math.round(g.get(k)) : 0 })).sort((a, b) => b.price - a.price);
}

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
 * opts: { near ({ date, readCap, dates }: the captures around it, asked only in a roll week the capture cannot settle alone), sym (the store key, 'EUR/USD' / 'NAS100_USD'), sigmaPct (that day's forecast one-day σ in %, or null), windowSig }
 * Returns { spot, dayMove, dayMoveSource, regime, strongBook, books, savedAtMs, lines } or { error }.
 */
export async function replayOiDay(cap, { sym, sigmaPct = null, windowSig = WINDOW_SIG, dteMin = null, dteMax = null, wallSide = 'price', near = null } = {}) {
  if (!cap?.rawOI) return { error: 'no OI ladder in the capture' };
  const built = await (near ? buildPlacedNear(cap, sym, near.date, near) : buildPlaced(cap, sym));   // the live build, each expiry on the basis of the future it settles into (js/oiExpiryBasis.js)
  if (built.error) return { error: built.error };
  const inst = built.inst;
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
  const prof = buildOiProfile(inst, { sym, hedge, dayMove, windowRm: windowSig, allBooks: true, wallSide: wallSide === 'book' ? 'book' : 'price', ...legsOpt });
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
  // futures terms: each line back on the CME contract (the exact inverse of the capture's basis shift; units undone on grains)
  for (const l of lines) l.fut = r8(oiFuturesTermsPrice(l.price, inst));
  // the flips the bot's planner reads (server.js mainFlipLevels / tradeInst): main = the primary expiry, day = the near "day" expiry,
  // range = the gamma flip of only the expiries in the DTE range (when one is set)
  const fin = v => (Number.isFinite(v) ? r8(v) : null);
  const de = inst.dayExpiry && typeof inst.dayExpiry === 'object' ? inst.dayExpiry : null;
  const mainGf = Number.isFinite(inst.gammaFlip) ? inst.gammaFlip : gammaFlipOf(inst.gexProfile, inst.spot);
  const flips = {
    main: { gammaFlip: fin(mainGf), gexFlip: fin(Number.isFinite(inst.gexFlip) ? inst.gexFlip : inst.gexFlipPrice), dte: inst.primaryExpiry?.dte ?? inst.dte ?? null },
    day: de ? { gammaFlip: fin(Number.isFinite(de.gammaFlip) ? de.gammaFlip : gammaFlipOf(de.gexProfile, inst.spot)), gexFlip: fin(de.gexFlip), dte: de.dte ?? null } : null,
    range: ranged ? { gammaFlip: fin(rangeGammaFlip(inst, lo, hi)), gexFlip: null, dte: null } : null,
  };
  const frontIv = inst.ivTermStructure?.front?.iv;
  const hdr = parseMatrixHeader(cap.rawOI);
  const pi = inst.primaryExpiry?.index;
  return {
    flips, retestMove: frontIv > 0 ? r8(inst.spot * frontIv / 100 / Math.sqrt(252)) : null,
    positioning: positioning(cap, inst, { lo, hi, near: windowSig * rm }),
    strikes: strikeBook(inst, { lo, hi, near: windowSig * rm }),   // the book by strike (the terminal's OI Replay tab draws it beside the price axis)
    // spot -> futures terms as a local line (spotFut + slope x (p - spot)): exact on every market but the inverted ones, where 1/x bends < 0.1% over the window
    futures: { basis: fin(inst.basis), inverted: futuresIsInverted(sym), price: fin(cap.futures), spotFut: fin(oiFuturesTermsPrice(inst.spot, inst)),
      slope: r8((oiFuturesTermsPrice(inst.spot + rm, inst) - oiFuturesTermsPrice(inst.spot - rm, inst)) / (2 * rm)),
      bookUnderlying: Number.isInteger(pi) ? hdr?.und?.[pi]?.code ?? null : hdr?.und?.[0]?.code ?? null,
      settles: Object.fromEntries((hdr?.und || []).filter(u => u.settle > 0).map(u => [u.code, u.settle])) },
    spot: r8(prof.spot), dayMove: r8(rm), dayMoveSource: dmSrc ?? 'implied move to the primary expiry (no forecast or IV that day)', regime: prof.regime ?? null,
    strongBook: prof.book?.id ?? null, books: (prof.book?.buckets || []).map(b => ({ id: b.id, label: b.label, share: b.share })),
    wallSide: wallSide === 'book' ? 'book' : 'price', rollNote: built.note || null,   // which future the expiries sit on, or that the capture cannot say
    savedAtMs: Number.isFinite(cap.savedAtMs) ? cap.savedAtMs : null, dteRange: ranged ? [Number.isFinite(dteMin) ? dteMin : null, Number.isFinite(dteMax) ? dteMax : null] : null,
    expiries: (oiBookLegs(inst)?.legs || []).map(l => l.dte).filter(Number.isFinite).sort((a, b) => a - b), lines,
  };
}
