// oiLevelExport.js
// Builds the plain-text OI section appended to the Confluence-Zones paste block —
// the "OI WALLS & MAX PAIN" part of the C+Z export, drawn by the merged
// `Confluence Zones Indicator.pine`. (It began as a standalone indicator/export;
// that was retired 2026-07 in favour of one combined overlay.)
//
// LEVEL EXTRACTION is NOT re-implemented here. It reuses the `oiStoreToLevels` brick
// (js/oiConfluence.js), the converter `/api/oi-levels` and the confluence bots use. The OI
// BOT does NOT trade off this list: it plans zones with `buildOIZones` (js/oiZones.js) on
// the single near-dated "day" book only, ranking walls its own way (nearest-bracketing for
// fades, OI×durability for breaks, up to 4 per side), so only ~2/3 of its wall zones appear
// on the `today` sheet (audit 2026-10-14). This module only *formats* levels for the indicator.
//
// Output line format (per pair block):
//   OI 1.10000 : call_wall t3      (heavy call OI above the price)
//   OI 1.09480 : max_pain          (where option holders are paid least at expiry)
//   OI 1.09000 : put_wall t2       (heavy put OI below the price)
// (2026-12-29: the words resistance / support / magnet left these lines. A wall resists only if dealers own those options, which open interest does
//  not show, and walls and max pain behaved like ordinary levels in our tests: wall-placebo, oi-max-pain, swing-walk-max-pain.)
//   OI 1.09600 : gamma_flip        (long↔short-gamma regime boundary)
//   OI 1.10250 : oi_volume         (heaviest TODAY's option volume — transient)
// `t{n}` = wall strength tier (3 = strongest); omitted for non-wall types and for
// walls with no tier. The indicator parses ONLY lines beginning with "OI " for
// levels, plus the per-pair `· … · regime PIN|BREAKOUT` context line for the gamma
// regime tint. Every other line is ignored by the indicator and exists purely so a
// human reading the paste can see how STALE each pair is.
//
// GAMMA REGIME: derived from the sign of net dealer GEX (inst.exposures.gex) —
// positive → PIN (dealers long gamma, hedging dampens moves, walls hold / pull to
// max pain); negative → BREAKOUT (short gamma, hedging amplifies, breaks run. This
// is the GEX-SIGN read only; the fuller classifier's gravity weighting needs live
// ATR, which the paste doesn't carry — so it's labelled as such, not overstated.
//
// HONESTY: these levels are only as fresh as the user's last option-chain paste on
// the dashboard. The per-pair context line stamps that paste time + spot so a stale
// wall is never mistaken for a live one. Pairs with no CME options market never
// appear (the store simply has no entry for them) — no invented numbers.

import { oiStoreToLevels } from './oiConfluence.js';
import { levelExpectation, gammaBandAt } from './levelExpectation.js';
import { levelHeat } from './levelHeat.js';
import { wallHoldScore } from './oiZones.js';
import { gammaFlip, distanceToFlip, rolloffSummary } from './gammaFlow.js';
import { rebuildGexProfile, oiFuturesTermsPrice, oiBandSelect, oiRegimeBands, OI_PRODUCT_SPEC, oiSpec, oiRippleBook } from './oi.js';
import { RIPPLE_BUCKETS } from './rippleBook.js';
import { buildTiers, describeZone, shortZone, ladderLegs, zoneTag } from './oiTiers.js';

// Canonical chart-ticker per oi_store key. Mirrors the Confluence-Zones indicator's
// normalisation targets so the same chart symbols the user already uses resolve here
// (the Pine side normalises the live chart symbol to these same names).
const CANON = {
  'XAU/USD': 'GOLD', 'NAS100_USD': 'NQ', 'SPX500_USD': 'SPX500',
  'DE30_USD': 'DE30', 'UK100_GBP': 'UK100', 'US30_USD': 'US30', 'US2000_USD': 'US2000',
  // Commodities: the vol-forecast export's names (SILVER, WTI, CORN, …) — js/oi.js OI_PRODUCT_SPEC.tv.
  ...Object.fromEntries(Object.entries(OI_PRODUCT_SPEC).map(([k, v]) => [k, v.tv])),
};

// Which level types to export, in the order they should print within a block, and
// the price decimals per instrument class. The strongest call/put walls + max pain,
// plus gamma_flip (regime boundary) and oi_volume (today's heaviest-volume strikes).
const TYPE_ORDER = ['call_wall', 'gamma_flip', 'gex_flip', 'max_pain', 'put_wall', 'oi_volume'];
const WANT = new Set(TYPE_ORDER);

const JPY_KEY = /JPY/i;
const INDEX_CANON = new Set(['NQ', 'SPX500', 'DE30', 'UK100', 'US30', 'US2000']);

function canonName(pair) {
  if (CANON[pair]) return CANON[pair];
  return String(pair).toUpperCase().replace(/[/_ ]/g, '');   // EUR/USD → EURUSD
}

function priceDp(pair, canon, terms = 'spot') {
  const sp = oiSpec(pair);
  // A grain in futures terms is in CME cents (499.75), so 2dp; otherwise the table's dp.
  if (sp) return (terms === 'futures' && sp.priceScale !== 1) ? 2 : sp.dp;
  if (canon === 'GOLD' || INDEX_CANON.has(canon)) return 2;
  if (JPY_KEY.test(pair)) return 3;
  return 5;
}

// Gamma regime from the SIGN of net dealer GEX only (see header note). Positive →
// PIN, negative → BREAKOUT, zero/absent → no call (rather than a fake NEUTRAL).
function regimeOf(inst) {
  const g = inst?.exposures?.gex;
  if (!Number.isFinite(g) || g === 0) return null;
  return g > 0 ? 'PIN' : 'BREAKOUT';
}

function fmtSaved(inst) {
  const bits = [];
  if (inst?.oiSource) bits.push(`source ${inst.oiSource}`);   // Cboe overlay: say whose levels these are
  if (inst?.savedAt) bits.push(`saved ${inst.savedAt}`);
  if (Number.isFinite(inst?.spot)) bits.push(`spot ${inst.spot}`);
  // THE BASIS, AND HOW OLD IT IS. Every level here is `strike - basis`, so the whole
  // ladder shifts one-for-one with this number — and it moves intraday. Measured
  // 2026-08-20 on EUR/USD: +0.00021 at 08:39, +0.00066 by mid-afternoon. Four and a
  // half pips of silent drift on every line, from a figure nothing on the page showed.
  // The course notes are blunt about it ("a stale basis puts levels 10-20 pips off"),
  // so the export now states the basis it used and how old that reading is. Refresh
  // with POST /api/oi/reanalyse?live=1.
  if (Number.isFinite(inst?.basis)) {
    // basisAtMs, not savedAtMs — the basis and the chain age independently.
    const _bAt = Number.isFinite(inst?.basisAtMs) ? inst.basisAtMs : inst?.savedAtMs;
    const ageH = Number.isFinite(_bAt) ? (Date.now() - _bAt) / 3.6e6 : null;
    const age = ageH == null ? '' : ageH < 1 ? ` ${Math.round(ageH * 60)}m old`
      : ageH < 24 ? ` ${ageH.toFixed(1)}h old` : ` ${Math.round(ageH / 24)}d old`;
    const stale = ageH != null && ageH >= 4 ? ' STALE — re-basis before trading these' : '';
    bits.push(`basis ${inst.basis >= 0 ? '+' : ''}${(+inst.basis).toFixed(5)}${age}${stale}`);
  }
  if (Number.isFinite(inst?.dte)) bits.push(`DTE ${inst.dte}`);
  // Inverted pairs can be exported under either call/put reading — say which, or a
  // red 'call wall' below spot looks like a bug rather than a deliberate setting.
  if (inst?.cpSwapped) bits.push('C/P flipped to pair terms');
  // Regime: when a near-dated "day" expiry is present, IT is what the bot trades, so the
  // tinted `regime` word follows the near-dated GEX sign (user's call). The far/primary
  // book still shows, but as "long/short-gamma" — deliberately NOT the words PIN/BREAKOUT/
  // regime, so the indicator's tint parse (which fires on any "REGIME" line and lets
  // BREAKOUT win ties) can't pick up the far regime by accident.
  const rgFar = regimeOf(inst);
  const day = inst?.dayExpiry;
  if (day && Number.isFinite(day.dte)) {
    const gd = day?.exposures?.gex;
    const rgDay = Number.isFinite(gd) && gd !== 0 ? (gd > 0 ? 'PIN' : 'BREAKOUT') : null;
    if (rgDay) bits.push(`regime ${rgDay}`);                        // NEAR-DATED — the tinted regime + what the bot trades
    bits.push(`day ${day.dte}dte vs primary ${inst?.dte ?? '?'}dte`);
    if (rgFar) bits.push(`primary book ${rgFar === 'PIN' ? 'long-gamma' : 'short-gamma'}`);   // context only, no tint trigger
  } else {
    if (rgFar) bits.push(`regime ${rgFar}`);            // single-expiry: the indicator parses THIS for its tint
    // No day set — say WHY, so a missing near-dated block isn't a silent mystery.
    if (inst?.dayExpiryReason && inst.dayExpiryReason !== 'ok') bits.push(`no day levels: ${inst.dayExpiryReason}`);
  }
  return bits.length ? `· ${bits.join(' · ')}` : null;
}

// Positioning context for the paste: crowding percentile, which way, and how stale. On
// its own line so the age is impossible to miss, and explicitly labelled "not a level"
// because COT has no price coordinate — it conditions how you read the walls, it never
// times them and it must never be drawn as a line.
function fmtCot(c) {
  if (!c || c.pct == null) return null;
  const side = c.pct >= 90 ? 'CROWDED LONG' : c.pct <= 10 ? 'CROWDED SHORT'
             : c.pct >= 70 ? 'leaning long' : c.pct <= 30 ? 'leaning short' : 'balanced';
  const bits = [`cot ${c.pct}th pct — ${side}`];
  if (c.share != null) bits.push(`net ${c.share}% of OI`);
  if (c.reportDate) bits.push(`report ${c.reportDate}${c.ageDays != null ? ` (${c.ageDays}d old)` : ''}`);
  return `· ${bits.join(' · ')} · positioning only, NOT a level`;
}

// store = { [pair]: inst } (the `oi_store` KV `.data` object). Pure.
// topWalls defaults to null so the shared converter's TIER rule decides what's worth
// drawing (course Lesson 4's 3× rule) instead of an arbitrary count. Pass a number to
// force the old fixed-count behaviour.
// `cot` (optional) = { [canonName]: {pct, share, net, reportDate, ageDays, side} }. COT has
// NO price coordinate — it is positioning, not a level — so it is emitted on the per-pair
// context line the indicator ignores, never as an `OI {price}` line. Drawing a horizontal
// line for it would invent a price the data does not contain.
// mode: 'full' (default — everything below) or 'today'.
//
// `today` is the answer to "there is too much on this sheet and I can't tell what the
// model actually looked at". The full export has three tiers that look alike on the
// chart and are not: (1) the PRIMARY and DAY expiries, which are the only two books the
// model analyses — every Reject/Break, heat, hold score and regime call is computed on
// them; (2) every OTHER expiry's headline strikes that happen to fall inside today's
// trading band, drawn so a reachable level is never missing but carrying no analysis
// at all; (3) a `catch` level beyond the band each side. On a Gold sheet that is ~30
// lines, of which nine are tier 1. `today` keeps tier 1 only — walls, max pain, gamma /
// gex flips from the two analysed books, plus the single-price computed levels
// (charm / vanna flip, expected-move band) — drops anything flagged `far`, and orders
// the lines by PRICE rather than by type so that levels stacked at one strike sit
// together in the text the way they sit on the chart. The Pine indicator reads the
// lines identically in both modes; it is a filter, not a format.
export function buildOILevelText(store, { topWalls = null, minTier = "moderate", maxWalls = 3, generated = null, cot = null, reachByPair = null, terms = 'spot', allExpiry = false, bandByPair = null, mode = 'full', tiers = false, ladderByPair = null } = {}) {
  const today = mode === 'today';
  // bandByPair: { pair: bandFrac } — the day's trading band (from the vol forecast). When
  // present, the DEFAULT export shows every expiry's walls WITHIN the band + a catch level
  // beyond it (so a blowout always has a level ahead), instead of only primary+day. The
  // explicit `allExpiry` toggle still shows the full unbounded term structure.
  // terms: 'spot' (default — XAU/USD / OANDA spot, what the platform trades) or 'futures'
  // (raw CME/COMEX price terms, for overlaying on a futures chart). Only the DISPLAYED price
  // changes; P(touch) is still keyed off the spot price it was computed at.
  const futuresTerms = terms === 'futures';
  const LW = 44;
  const hdr = '──── OI WALLS & MAX PAIN ' + '─'.repeat(Math.max(0, LW - 25));
  const lines = [hdr];
  lines.push(`Generated: ${generated ?? 'latest'}`);
  lines.push('Types: call_wall (red · heavy call OI) · put_wall (green · heavy put OI) · max_pain (yellow · holders paid least) · gamma_flip (purple) · gex_flip (violet · total-GEX zero) · oi_volume (blue · today). Walls and max pain tested like ordinary levels: places price may reach, not support, resistance or a magnet.');
  lines.push('What to expect: Reject (turns away) · Break (goes through) · Magnet (drifts to)'
           + ' · Pin (sticks here) · Edge (changes here) · far = beyond ~2.5x expected move');
  lines.push('  Reject vs Break is decided by the zone: calm = hedging fights the move so levels'
           + ' hold; jumpy = hedging feeds the move so the same level gives way.');
  lines.push('  hNN on a wall = HOLD score 0-100 (react-vs-blow-through: per-strike dealer GEX'
           + ' · persistence · wall multiple) — high tends to hold, low tends to give way.');
  if (today) lines.push('  MODE: today — only the primary + day books (the two the model analyses) and the'
                      + ' computed flips/expected-move band; other-expiry walls, catch levels, far levels and'
                      + ' (when P(touch) was computed) levels the session cannot reach are omitted;'
                      + ' lines ordered by price so stacked strikes sit together.');
  lines.push('');

  const entries = Object.entries(store || {});
  let emitted = 0;
  for (const [pair, inst] of entries) {
    if (!inst || typeof inst !== 'object') continue;
    const levels = oiStoreToLevels(inst, { topWalls, minTier, maxWalls }).filter(l => WANT.has(l.type));
    if (!levels.length) continue;

    // Self-heal a gexProfile the localStorage quota-trim shed (rebuildable from the
    // stored raw paste) so heat + P(touch) survive; returns inst.gexProfile untouched
    // when present. Everything below reads THIS, not inst.gexProfile directly.
    const gexProfile = rebuildGexProfile(inst);
    const canon = canonName(pair);
    const dp = priceDp(pair, canon, terms);
    // Futures-terms display converter (identity in spot mode). Only the printed number
    // changes — sorting, dedup and the P(touch) key all still use the spot price.
    const px = (p) => futuresTerms ? oiFuturesTermsPrice(p, inst) : p;
    // Every drawable `OI` line for this pair goes through here. Full mode pushes in the
    // order the code reaches it (byte-identical to before); `today` collects them and
    // emits once, sorted by price, so a strike with four things on it reads as four
    // adjacent lines instead of four lines scattered across the type groups.
    const oiOut = [];
    const emitOI = (price, line) => { if (today) oiOut.push({ price, line }); else lines.push(line); };
    // Order by type group, then by price descending (top of the book first).
    levels.sort((a, b) => (TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type)) || (b.price - a.price));

    lines.push(canon);
    if (futuresTerms) lines.push('· prices in FUTURES/CME terms (basis added back — for a futures chart)');
    const ctx = fmtSaved(inst);
    if (ctx) lines.push(ctx);
    const cotLine = fmtCot(cot?.[canon]);
    if (cotLine) lines.push(cotLine);
    // Gamma-flow context (human-only — the indicator ignores non-"OI " lines):
    // distance-to-flip vol read + a per-expiry roll-off block. No new data.
    // THE FLIP IN THIS HEADER MUST BE THE ONE THE REGIME WORD USES. `gammaFlip` is the sign
    // change of the per-STRIKE call-minus-put profile — not where dealers flip between long and
    // short gamma — and it agreed with the net-GEX sign (what the bot trades) on only 71% of
    // 616 archived instrument-days (55-65% on gold/GBP/CHF/US30/SPX). The true zero-gamma
    // crossings (gexFlips: total GEX re-evaluated at candidate prices) agree 98%. So read the
    // crossing nearest spot from the SAME book as the regime tint (day expiry when present),
    // and only fall back to the strike-profile flip for entries stored without crossings.
    const _hdrDay = inst.dayExpiry && typeof inst.dayExpiry === 'object' ? inst.dayExpiry : null;
    const _hdrFlips = (_hdrDay && Array.isArray(_hdrDay.gexFlips) && _hdrDay.gexFlips.length) ? _hdrDay.gexFlips
      : (!_hdrDay && Array.isArray(inst.gexFlips) && inst.gexFlips.length) ? inst.gexFlips : null;
    const _trueFlip = _hdrFlips && Number.isFinite(inst.spot)
      ? _hdrFlips.filter(f => Number.isFinite(f?.price)).reduce((m, f) => (!m || Math.abs(f.price - inst.spot) < Math.abs(m.price - inst.spot)) ? f : m, null)?.price ?? null
      : null;
    const flip = Number.isFinite(_trueFlip) ? _trueFlip
      : (_hdrDay && Number.isFinite(_hdrDay.gammaFlip)) ? _hdrDay.gammaFlip
      : (Number.isFinite(inst.gammaFlip) ? inst.gammaFlip : gammaFlip(gexProfile));
    const dist = distanceToFlip(inst.spot, flip);          // no ATR here → % based
    // `distanceToFlip` calls "above the flip" long-gamma, which is only right for a flip that
    // goes short→long going UP. With real crossings use the band AT SPOT instead.
    if (dist && _hdrFlips) { const b = gammaBandAt(inst.spot, _hdrFlips, {}); if (b) dist.side = b === 'long' ? 'positive' : 'negative'; }
    if (dist) lines.push(`· flip ${px(flip).toFixed(dp)} · spot ${dist.pct >= 0 ? '+' : ''}${dist.pct}% → ${dist.side === 'positive' ? '+gamma (pin/dampen)' : dist.side === 'negative' ? '−gamma (breakout)' : 'at flip'}${dist.near ? ' · NEAR flip (unstable)' : ''}`);
    // Full-book cross-check: the flip/regime line above is ONE expiry's own gamma. Blending
    // every expiry into one number is the wrong read for a trade closing in a day or two — a
    // wide, weak far-dated plateau can drag a blended crossing away from where the strong
    // near-term spike actually sits (the ripple: near-expiry gamma is a tall spike, far-expiry
    // a shallow plateau). So the single-expiry flip stays the one to trade off. But "NEAR flip
    // (unstable)" above means the regime call is fragile, and this is the one thing that says
    // WHY: does the wider book (every expiry, each weighted by its own DTE + IV — fullBookGex)
    // agree, or is the near-term read a local wobble sitting on a different medium-term picture?
    // Same agree/disagree check the dashboard's Full-book GEX panel already runs, now on the
    // indicator too — previously computed but never exported.
    const fb = inst.fullBook;
    if (fb && Number.isFinite(fb.gex)) {
      const single = inst.exposures?.gex;
      const fbPin = fb.gex > 0, singlePin = Number.isFinite(single) ? single > 0 : null;
      const agree = singlePin == null ? null : (fbPin === singlePin);
      const flipTxt = Number.isFinite(fb.flip) ? px(fb.flip).toFixed(dp) : '—';
      lines.push(`· full-book (${fb.nExpiries} expiries) flip ${flipTxt} · regime ${fb.regime}`
        + (agree == null ? '' : agree ? ' — AGREES with the traded expiry'
                                       : ' — ⚠ DISAGREES with the traded expiry (other expiries pull the other way, treat the regime as low-confidence)'));
    }
    // RIPPLE (human-only — the indicator ignores non-"OI " lines): the heaviest-gamma strike each side
    // across EVERY expiry, with the DTE buckets that make it up. A level reads very differently when it is
    // 80% tomorrow's expiry (a spike that disappears) vs 80% 60-DTE (a plateau that stays). Measurement only:
    // oi_research_book/RIPPLE_BOOK_RESULTS.md found ripple walls react like any listed strike.
    try {
      const rp = oiRippleBook(inst);
      if (rp && (rp.walls.call || rp.walls.put)) {
        const mix = w => {
          const ranked = RIPPLE_BUCKETS.filter(b => w.share[b.id] > 0).sort((a, b) => w.share[b.id] < w.share[a.id] ? 1 : -1);
          const big = ranked.filter(b => w.share[b.id] >= 0.1);
          return (big.length ? big : ranked.slice(0, 1)).map(b => `${Math.round(w.share[b.id] * 100)}% ${b.label}`).join(' + ');
        };
        const one = (w, tag) => w ? `${tag} ${px(w.strike).toFixed(dp)} (${mix(w)})` : null;
        lines.push(`· ripple (${rp.nExpiries} expiries, each at its own DTE): ${[one(rp.walls.call, 'call wall'), one(rp.walls.put, 'put wall')].filter(Boolean).join(' · ')}`);
      }
    } catch (_) { /* ripple is context; never block the export */ }
    // GEX regime BANDS (spot terms unless futures): the LOCAL PIN/BREAKOUT map so the indicator
    // can shade WHERE the book pins vs breaks — the net-GEX sign the regime word uses is a
    // whole-book average that hides short-gamma pockets. Emits the base regime (below the lowest
    // zero-gamma crossing) then each crossing price with the regime ABOVE it; the indicator
    // extends the outer bands to the chart edges. Machine-parsed by the Pine indicator.
    const bands = oiRegimeBands(inst);
    if (bands.length && bands[0].regime !== 'neutral') {
      const toks = [`base=${bands[0].regime}`];
      for (let i = 0; i < bands.length - 1; i++) toks.push(`${px(bands[i].hi).toFixed(dp)}=${bands[i + 1].regime}`);
      lines.push(`· gex-bands ${toks.join(' ')}`);
    }
    // Per-expiry breakdown (spot terms) — the same raw-OI max pain / call & put wall for
    // EVERY expiry, so you can line ANY single expiry up against another desk's OI panel and
    // confirm the calc (max pain is deterministic: same expiry + same chain ⇒ same number).
    const roll = rolloffSummary(inst.termStructure);
    const pe = (inst.perExpiry || []).slice().sort((a, b) => a.dte - b.dte).slice(0, 8);
    if (pe.length) {
      lines.push('· per-expiry (mp = max pain · cw/pw = call/put wall):');
      for (const e of pe) {
        const f = (v, lbl) => Number.isFinite(v) ? `${lbl} ${px(v).toFixed(dp)}` : `${lbl} —`;
        lines.push(`·   ${String(e.dte).padStart(3)}DTE  ${f(e.maxPain, 'mp')}  ${f(e.callWall, 'cw')}  ${f(e.putWall, 'pw')}`);
      }
      if (roll?.rollingSoon) lines.push('·   (near expiry rolls off soon)');
    } else if (roll && roll.nExpiries > 1) {
      const ts = (inst.termStructure || []).slice().sort((a, b) => a.dte - b.dte).slice(0, 4);
      lines.push(`· term: ${ts.map(e => `${e.dte}DTE mp${px(Number(e.maxPain)).toFixed(dp)}`).join('  ')}${roll.rollingSoon ? ' · near rolls off soon' : ''}`);
    }
    const gk = inst.greeksFlow;
    if (gk) {
      lines.push(`· charm/vanna (IV ${gk.dteDays}DTE): CEX ${gk.cex >= 0 ? '+' : ''}${gk.cex} · VEX ${gk.vex >= 0 ? '+' : ''}${gk.vex}${gk.vanna ? ` · vanna ${gk.vanna.state}${gk.vanna.firing ? ' firing' : ''}` : ''}`);
      // charm/vanna flip levels as drawable OI lines (the regime boundaries for each).
      if (gk.charmFlip != null) emitOI(Number(gk.charmFlip), `OI ${px(Number(gk.charmFlip)).toFixed(dp)} : charm_flip`);
      if (gk.vannaFlip != null) emitOI(Number(gk.vannaFlip), `OI ${px(Number(gk.vannaFlip)).toFixed(dp)} : vanna_flip`);
    }
    // Expected-move band as two OI-parseable levels so the indicator can draw the
    // option-implied range live; plus the directional risk-reversal tilt (EOD data).
    const em = inst.expectedMove;
    if (em && em.upper != null) {
      emitOI(em.upper, `OI ${px(em.upper).toFixed(dp)} : exp_move_hi`);
      emitOI(em.lower, `OI ${px(em.lower).toFixed(dp)} : exp_move_lo`);
      // A ± distance has no basis, but a grain's unit does change in futures terms (cents).
      const _emMove = (futuresTerms && (oiSpec(pair)?.priceScale ?? 1) !== 1 && Number.isFinite(+em.move))
        ? +(em.move / oiSpec(pair).priceScale).toFixed(2) : em.move;
      lines.push(`· exp move ±${_emMove} (${em.pct}%)${em.dte != null ? ` to ${em.dte}DTE` : ''} — EOD`);
    }
    const rr = inst.riskReversal;
    if (rr) lines.push(`· risk reversal ${rr.rr >= 0 ? '+' : ''}${rr.rr} (${rr.tilt} tilt)`);
    // Gamma HEAT per level (hot/warm/cold) from the gamma-weighted exposure at that
    // price — how hard the level is defended right now, the price-proximity + DTE
    // weighting the raw wall list lacks. Read off the stored gexProfile; null when
    // absent (older entries) → no heat segment, so the line is unchanged.
    // Heat each level off ITS OWN expiry's gamma profile: the near-dated "day" levels
    // (l.dte === dayExpiry.dte) off the near-dated book, everything else off the primary
    // — a near-dated wall's gamma defense is far stronger (γ ∝ 1/√T), so it deserves its
    // own profile, not the far book's. Keyed by level object so display order is untouched.
    const dayEx = inst.dayExpiry && typeof inst.dayExpiry === 'object' ? inst.dayExpiry : null;
    const dayDte = dayEx && Number.isFinite(dayEx.dte) ? dayEx.dte : null;
    const dayGP = dayEx && Array.isArray(dayEx.gexProfile) ? dayEx.gexProfile : [];
    const isDay = (l) => dayDte != null && l.dte === dayDte;
    const farLevels = levels.filter(l => !isDay(l));
    const dayLevels = dayDte != null ? levels.filter(isDay) : [];
    const heatOf = new Map();
    levelHeat(gexProfile, farLevels).forEach((x, i) => heatOf.set(farLevels[i], x.heatBucket || ''));
    if (dayLevels.length && dayGP.length) levelHeat(dayGP, dayLevels).forEach((x, i) => heatOf.set(dayLevels[i], x.heatBucket || ''));
    // P(touch) per level ("82%~2h"), keyed by exact price — computed live at the export
    // endpoint (needs current bars); absent here in the pure/offline path.
    const rp = (reachByPair && reachByPair[pair]) ? reachByPair[pair] : null;
    const drawn = new Set();   // type@price of every detailed line drawn, so the per-expiry pass doesn't duplicate
    // TIERS mode (opt-in, no Pine change): zones of OI levels + the forecast ladder ranked by DISTANCE from spot (see oiTiers.js). The tier text
    // rides in slots the indicator already prints — the heat slot (chart label) and the note slot (table) — and ladder-only legs are emitted
    // as extra OI lines of an unknown type, which the indicator draws grey with the same label. Header line says what a tier does and doesn't mean.
    let tierSet = null; const zoneOf = new Map();
    const _lad = tiers && ladderByPair ? ladderByPair[pair] : null;
    const _fmtT = p => px(p).toFixed(dp);
    // futures-terms echo in the tier text — only when the conversion is a plain basis shift (inverted pairs like USD/JPY convert to nonsense; skip those)
    const _fOk = !futuresTerms && Number.isFinite(inst.basis) && inst.basis !== 0 && inst.spot > 0 && Math.abs(oiFuturesTermsPrice(inst.spot, inst) / inst.spot - 1) < 0.05;
    const _fmtFutT = _fOk ? (p => oiFuturesTermsPrice(p, inst).toFixed(dp)) : null;
    if (tiers && _lad && _lad.sigmaPct > 0 && inst.spot > 0 && (_lad.open > 0 || Array.isArray(_lad.legs))) {
      const legs = Array.isArray(_lad.legs) ? _lad.legs : ladderLegs(_lad.ladder, _lad.open);   // a caller can hand in a richer leg set (ladder + IV ladder + CZ zones)
      tierSet = buildTiers({ spot: inst.spot, sigma: inst.spot * _lad.sigmaPct / 100, levels, legs });
      for (const z of [...tierSet.below, ...tierSet.above]) for (const m of z.members) if (m.ref) zoneOf.set(m.ref, z);
    }
    const _zoneTouch = z => { if (!rp) return null; for (const m of z.members) { const t = rp[m.price.toFixed(6)]; if (t) return t; } return null; };
    for (const l of levels) {
      const tier = Number.isFinite(l.tier) && l.tier > 0 ? ` t${l.tier}` : '';
      // DTE tag ("14dte") after the tier when a level carries one — present only in
      // dual-expiry mode, so single-expiry pastes are byte-identical. Pine reads it as its
      // own token (it doesn't start with 't', so it never confuses the tier scan).
      const dteTag = Number.isFinite(l.dte) ? ` ${l.dte}dte` : '';
      // The RHS carries ordered ' . ' segments the Pine parser reads by index — token 0
      // is the type, a 't'-prefixed token the tier, and everything after is invisible to
      // an un-updated indicator. Order: (1) expectation, (2) heat, (3) P(touch).
      const ex = levelExpectation(l, isDay(l)
        ? { spot: inst.spot, gexFlips: dayEx.gexFlips, gammaFlip: dayEx.gammaFlip, refMove: inst.refMove?.move }
        : { spot: inst.spot, gexFlips: inst.gexFlips, gammaFlip: inst.gammaFlip, refMove: inst.refMove?.move });
      // `today` drops far levels (beyond ~2.5x the expected move): context in the full
      // export, noise on a chart of the session ahead.
      if (today && ex?.far) continue;
      let note  = ex ? ex.mid : '';
      let heat  = heatOf.get(l) || '';
      const _z = zoneOf.get(l);
      if (_z) { note = shortZone(_z); heat = zoneTag(_z); }   // short on every line; the full sentence lives once, in the TIERS block (paste size: the indicator reads the whole paste as one text input)
      const touch = rp ? (rp[l.price.toFixed(6)] || '') : '';
      // `today` + P(touch) available: drop levels the session cannot reach. The
      // reachability model is the one calibrated number on the sheet (OOS 1.7pp), and a
      // blank here means its Monte Carlo never touched this price inside the horizon —
      // "not today's level", which is exactly what the mode is for. Skipped when P(touch)
      // wasn't computed for the pair (offline / no bars): then nothing is judged, and
      // nothing is dropped on the strength of a missing number. The expected-move band
      // and charm/vanna flips carry no touch slot and are never subject to this.
      if (today && rp && !touch) continue;
      // HOLD score (walls only): the react-vs-blow-through read the bot sizes fades
      // by, exported as a compact `hNN` token so the chart shows the SAME strength
      // read the bot trades. Computed off the level's own expiry book (day levels →
      // day gexProfile), from per-strike GEX + persistence + multiple (the OI-flow
      // component needs day-over-day history the paste doesn't carry → renormalised
      // out). Blank for non-walls and when no component has data.
      let hold = '';
      if (l.type === 'call_wall' || l.type === 'put_wall') {
        const src = isDay(l) ? dayEx : inst;
        const walls = l.type === 'call_wall' ? (src?.callWalls || []) : (src?.putWalls || []);
        const w = walls.find(w => Number.isFinite(w?.strike) && Math.abs(w.strike - l.price) <= Math.max(1e-6, Math.abs(l.price) * 1e-7));
        const hs = w ? wallHoldScore(w, l.type === 'call_wall' ? 'call' : 'put',
          { gexProfile: isDay(l) ? dayGP : gexProfile }) : null;
        if (hs) hold = `h${Math.round(hs.score * 100)}`;
      }
      // Ordered ' . ' segments the Pine parser reads by index — (1) expectation,
      // (2) heat, (3) P(touch), (4) hold. '-' holds an absent slot so later indexes
      // stay stable; trailing-absent segments are dropped, so a line with none of
      // them is byte-identical to before.
      const segs = [note || '-', heat || '-', touch || '-', hold || '-'];
      while (segs.length && segs[segs.length - 1] === '-') segs.pop();
      const suffix = segs.length ? ` . ${segs.join(' . ')}` : '';
      emitOI(l.price, `OI ${px(l.price).toFixed(dp)} : ${l.type}${tier}${dteTag}${suffix}`);
      drawn.add(`${l.type}@${l.price.toFixed(dp)}`);
    }
    // Other-expiry lines: draw each OTHER expiry's max-pain + raw call/put wall as DTE-tagged
    // OI lines so the whole term structure is on the CHART, not just the text table. The
    // expiries already drawn in detail (primary + day) are skipped to avoid dupes.
    //   • DEFAULT (a band is known): only the walls WITHIN the day's trading band + a CATCH
    //     level just beyond it each side — so you never miss a level price can reach today,
    //     and a blowout always has the next level ahead, without drawing the far tail.
    //   • allExpiry toggle: the FULL unbounded term structure (cross-desk compare).
    // Either way the indicator's DTE styling fades the further-dated ones.
    const bandFrac = bandByPair && Number.isFinite(bandByPair[pair]) ? bandByPair[pair] : null;
    if (!today && (allExpiry || bandFrac) && Array.isArray(inst.perExpiry)) {
      // Candidate pool = EVERY expiry's max-pain + biggest call/put wall (perExpiry), deduped
      // against the detailed primary/day lines already drawn (so the catch can be a far
      // primary wall the near-money selector dropped, and we never double-draw).
      const cands = [];
      for (const e of inst.perExpiry) {
        if (!Number.isFinite(e.dte)) continue;
      // MAX PAIN IS TIME-BOUND, WALLS ARE PRICE-BOUND. The band filter below asks "can
      // price reach this level today", which is the right question for a wall: a wall
      // matters because price arrives at it. It is the WRONG question for max pain,
      // whose pull comes from time to expiry, not distance — a 20DTE max pain sitting
      // inside today's range exerts no pin today, and gold was exporting a dozen of
      // them. So max pain from OTHER expiries is capped by DTE before the band filter
      // ever sees it. The primary and day expiries are drawn in full above regardless,
      // so the near-dated max pain that actually pins is never dropped.
      const MAXPAIN_MAX_DTE = 7;
      for (const [v, t] of [[e.maxPain, 'max_pain'], [e.callWall, 'call_wall'], [e.putWall, 'put_wall']]) {
        if (t === 'max_pain' && !allExpiry && e.dte > MAXPAIN_MAX_DTE) continue;
        if (Number.isFinite(v) && !drawn.has(`${t}@${v.toFixed(dp)}`)) cands.push({ price: v, type: t, dte: e.dte });
      }
      }
      let emit = cands;
      if (!allExpiry && bandFrac) {
        const sel = oiBandSelect(cands, inst.spot, bandFrac);   // in-band + a catch level beyond each side
        emit = [...sel.inBand, ...sel.catch];
      }
      const seen = new Set();
      for (const c of emit) {
        const k = `${c.type}@${c.price.toFixed(dp)}`;
        if (seen.has(k)) continue; seen.add(k);
        // P(touch) ON THESE LINES TOO. They used to be emitted bare — type + DTE and
        // nothing else — while the primary/day levels carried the full token set. Since
        // both passes can produce a line at the SAME price, the chart showed one
        // annotated and one blank a few pixels apart, and ~2/3 of all exported lines had
        // no P(touch) at all. It reads as "this level has no reading" when the truth is
        // "this line was drawn by the other code path".
        //
        // Expectation and heat stay '-': both need that expiry's own gamma profile, and
        // perExpiry carries only the headline strikes. P(touch) needs neither — it is a
        // property of the PRICE and today's volatility, so it is as valid here as
        // anywhere. Placeholders keep the segment indexes stable for the Pine parser.
        const t2 = rp ? (rp[c.price.toFixed(6)] || '') : '';
        const tail = t2 ? ` . - . - . ${t2}` : '';
        lines.push(`OI ${px(c.price).toFixed(dp)} : ${c.type} ${c.dte}dte${c.catch ? ' catch' : ''}${tail}`);
      }
    }
    // TIERS: forecast-ladder legs that landed in a tier become OI lines too (grey, unknown type), then the human-readable block.
    if (tierSet) {
      for (const z of [...tierSet.below, ...tierSet.above]) {
        const d = shortZone(z);
        for (const m of z.members) if (m.kind !== 'oi') emitOI(m.price, `OI ${px(m.price).toFixed(dp)} : ${m.type} . ${d} . ${zoneTag(z)}`);
      }
    }
    if (today) {
      oiOut.sort((a, b) => b.price - a.price);
      for (const o of oiOut) lines.push(o.line);
    }
    if (tierSet && (tierSet.below.length || tierSet.above.length)) {
      lines.push('· TIERS — ordered by distance from spot (nearer = reached first and more often; that is validated). "confluence" = sources landing in the same zone: descriptive only, not shown to add edge (forecast legs share one σ; gamma-on-ladder test found no extra reaction):');
      for (const side of ['above', 'below']) for (const z of (side === 'above' ? tierSet.above.slice().reverse() : tierSet.below)) lines.push('·   ' + describeZone(z, { fmt: _fmtT, fmtFut: _fmtFutT, touch: _zoneTouch(z) }));
    }
    // REACH SUMMARY (human-only line — the indicator ignores anything not starting "OI "). The per-level P(touch) token already rides
    // on each line; this answers "which of these lines is actually in play" in one place, so the sheet can be read top-down:
    // likely (>=50%), possible (20-49%), and how many levels sit beyond reach. Probabilities are the calibrated per-instrument ones
    // (js/oiReachability.js); the window is whatever reachH the export was asked for (default 4h).
    if (rp) {
      const seenK = new Set(), items = [];
      for (const l of levels) { const lab = rp[l.price.toFixed(6)]; const m = lab && /^(\d+)%/.exec(lab); if (!m) continue;
        const k = l.type + '@' + l.price.toFixed(dp); if (seenK.has(k)) continue; seenK.add(k); items.push({ pct: +m[1], l }); }
      const nm = t => String(t).replace('_', ' ');
      const fmt = a => a.sort((x, y) => y.pct - x.pct).slice(0, 4).map(x => `${nm(x.l.type)} ${px(x.l.price).toFixed(dp)} (${x.pct}%)`).join(' · ');
      const likely = items.filter(x => x.pct >= 50), possible = items.filter(x => x.pct >= 20 && x.pct < 50);
      const beyond = levels.filter(l => ['call_wall', 'put_wall', 'max_pain'].includes(l.type) && !rp[l.price.toFixed(6)]).length;
      lines.push(`· in play: ${likely.length ? 'LIKELY ' + fmt(likely) : 'nothing likely'}${possible.length ? ' | POSSIBLE ' + fmt(possible) : ''}${beyond ? ` | ${beyond} wall/max-pain levels beyond reach` : ''}`);
    }
    lines.push('');
    emitted++;
  }

  if (!emitted) lines.push('(no OI data — paste an option chain on the dashboard OI analyser first)', '');
  return lines.join('\n');
}

/**
 * LEAN: strip every line the TradingView indicator does not read from an OI export block, keeping exactly what pine/Confluence Zones Indicator.pine parses:
 *   • the section title (it switches on "OI WALLS") and a Generated line (skipped by the parser, kept so a paste is dated)
 *   • each instrument's symbol header
 *   • ONE compact regime line (the parser sets the regime word from any line containing REGIME + BREAKOUT/PIN; the long "saved …" line is cut to the regime
 *     plus the STALE-basis warning, and the full-book line — which would also set the regime, and can disagree — is dropped)
 *   • the "gex-bands" line, and every `OI price : type …` level line (with its note/heat/P(touch)/hold segments untouched)
 * Dropped: the legend/"what to expect"/MODE lines, COT, flip, ripple, per-expiry table, charm/vanna, exp-move prose, risk reversal, "in play", tier sentences.
 * Pure text → text; the set of `OI ` lines is byte-identical before and after.
 */
export function leanOIText(text) {
  const NL = String.fromCharCode(10);
  const out = [];
  const isHeader = l => /^[A-Z0-9]{2,12}$/.test(l.trim());
  let regimeDone = false;
  for (const raw of String(text || '').split(NL)) {
    const l = raw.replace(/\s+$/, '');
    if (l.startsWith('OI ')) { out.push(l); continue; }
    if (/OI WALLS/i.test(l) || /^Generated:/.test(l)) { out.push(l); continue; }
    if (isHeader(l)) { regimeDone = false; out.push(l); continue; }
    if (/gex-bands/i.test(l)) { out.push(l); continue; }
    if (!regimeDone && /regime (BREAKOUT|PIN|NEUTRAL)/i.test(l) && !/full-book/i.test(l)) {
      const m = /regime (BREAKOUT|PIN|NEUTRAL)/i.exec(l);
      out.push(`· regime ${m[1].toUpperCase()}${/STALE/.test(l) ? ' · STALE basis — re-basis before trading these' : ''}`);
      regimeDone = true; continue;
    }
    if (l.trim() === '' && out.length && out[out.length - 1] !== '') out.push('');     // keep one blank line between blocks (the parser closes a block on a blank line)
  }
  return out.join(NL);
}
