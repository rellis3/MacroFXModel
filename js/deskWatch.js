/**
 * Desk watch — the early-warning layer. Tier-1 brick, pure.
 *
 * Reads one snapshot of the tape and says which conditions are firing. Two
 * kinds of condition:
 *   'tested'    — a validated finding from js/deskEvidence.js (the book). The
 *                 message carries the measured number and its evidence id.
 *   'described' — a regime or chain transition worth knowing about (curve
 *                 inverts, a chain link breaks, stocks and bonds fall together,
 *                 credit crosses a level). Stamped ~ context; it says what
 *                 changed, never what happens next.
 *   'claim'     — an educator's setup this desk has TESTED (js/claimWatch.js, the
 *                 Crown register). Fires when the configuration he says to act on is
 *                 occurring; the verdict and "what to look for" travel with it.
 *                 Stamped ◌. Most are tested null — a live one is a lesson, not a
 *                 signal. The only kind with a `stage`: idle / approaching / live,
 *                 so the owner can watch a setup ARRIVE (2026-10-18).
 *
 * The server keeps the previous state and only speaks on a TRANSITION (a
 * condition starting or stopping), never on a repeat. Nothing here emits a
 * direction. Tested by js/deskWatch.test.mjs.
 *
 * Inputs (all optional; a missing input silently disables the triggers that
 * need it):
 *   fred      { vix:{value}, vix3m, us2y, us10y, us30y, tips, bei, hy, dxy }  latest + prev
 *   hist      { vix:[{date,value}], vix3m, us2y, us10y, us30y, tips, hy, dxy }  ascending, ~90 obs
 *   series    { nq:[{date,value}], oil, gold, ... }                          ascending daily closes
 *   chain     evaluated links from js/macroChain.js (evaluateChain output)
 *   stockBond { corr, asOf }                                                  20d SPY/TLT correlation
 *   events    [{ country, event, impact, ms, estimate }]                      next 48h + last 3h
 *   fomcDates ['2026-09-16', ...]
 *   vwapStretch { GOLD:{z,side,band,session,price,vwap}, EURUSD, GBPUSD, USDJPY }
 *             live session-VWAP-stretch reading (js/vwapStretchCore.js); an
 *             instrument missing/null silently disables that one trigger
 *   drill     the drill bundle (/api/drill-series: { dates, series }) — feeds the watch register
 *   prevStates the states stored from the previous tick — hysteresis for the claim rows
 *   crack     /api/crack `series` ([{date, value, wti}]) — feeds the crack rows of the register
 *   funding   headline SOFR − Fed floor series ([{date, value}], percent) — feeds the repo row
 *   now       epoch ms
 */

import { evaluateClaims, evaluateGauges } from './claimWatch.js';
export { evaluateGauges };   // gauges on this file's own triggers (progress + look-for), read by the server tick

const _last = a => Array.isArray(a) && a.length ? a[a.length - 1] : null;
const _nth = (a, k) => Array.isArray(a) && a.length > k ? a[a.length - 1 - k] : null;

/**
 * VIX against VIX3M on the LAST DATE BOTH HAVE, and how many consecutive common dates (counting back from it) VIX has
 * been at or above VIX3M. The two legs print on different days (a US holiday, a late FRED update): VIX 26.8 stamped
 * 26 Nov over a VIX3M of 25 Nov read 1.02 on the flags while the spreads board, on 25 Nov for both, read 1.08. Every
 * reader of the ratio now takes this. fred: { vix: { value, asOf, prev, prevAsOf }, vix3m: ... } (latest + previous);
 * hist: { vix: [{date, value}], vix3m: [...] } ascending (optional). The latest prints override history on their dates.
 * Returns { vix, vix3m, ratio, date, dayN, inverted } or null.
 */
export function vixTermCommon(fred = {}, hist = {}) {
  const map = k => {
    const m = new Map();
    for (const p of Array.isArray(hist?.[k]) ? hist[k] : []) if (p?.date && Number.isFinite(+p.value)) m.set(String(p.date).slice(0, 10), +p.value);
    const f = fred?.[k];
    if (f?.prevAsOf && Number.isFinite(+f.prev)) m.set(String(f.prevAsOf).slice(0, 10), +f.prev);
    if (f?.asOf && Number.isFinite(+f.value)) m.set(String(f.asOf).slice(0, 10), +f.value);
    return m;
  };
  const a = map('vix'), b = map('vix3m');
  const common = [...a.keys()].filter(d => b.has(d)).sort();
  if (!common.length) {
    // undated inputs (older callers, tests): the latest values as they stand
    const v = fred?.vix?.value, v3 = fred?.vix3m?.value;
    if (v == null || v3 == null || fred?.vix?.asOf || fred?.vix3m?.asOf) return null;
    return { vix: +v, vix3m: +v3, ratio: +v / +v3, date: null, dayN: +v >= +v3 ? 1 : 0, inverted: +v >= +v3 };
  }
  const date = common.at(-1), v = a.get(date), v3 = b.get(date);
  let dayN = 0;
  for (let i = common.length - 1; i >= 0 && a.get(common[i]) >= b.get(common[i]); i--) dayN++;
  return { vix: v, vix3m: v3, ratio: v / v3, date, dayN, inverted: v >= v3 };
}
const _fmt = (v, dp = 1) => v == null ? '?' : `${v > 0 ? '+' : ''}${Number(v).toFixed(dp)}`;
const _sign = v => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');

export const EVENT_FAMILY_RE = [
  ['cpi', /\bcpi\b|consumer price|inflation rate/i],
  ['employment', /non-farm|nonfarm|payroll|unemployment|jobless|claims|employment change/i],
  ['gdp', /\bgdp\b/i],
  ['rate decision', /rate decision|cash rate|official bank rate|federal funds|interest rate|policy rate|refinancing/i],
  ['pmi', /\bpmi\b|ism /i],
];
// Validated S7 cells: family → pair → effect text. Kept in step with today.html.
export const EVENT_RANGE_EFFECT = {
  'rate decision': { EURUSD: '+0.38 ATR on the day (+0.51 on big surprises)', USDJPY: '+0.24 ATR on the day', GBPUSD: '+0.38 ATR the session after', AUDUSD: '+0.13 ATR on the day' },
  employment:      { EURUSD: '+0.17 ATR on the day (big surprises)', USDJPY: '+0.16 ATR the session after', AUDUSD: '+0.12 ATR on the day', USDCAD: '+0.12 ATR on the day' },
  cpi:             { EURUSD: '+0.16 ATR the session after', GBPUSD: '+0.17 ATR on the day', AUDUSD: '+0.14 ATR on the day (big surprises)', USDCAD: '+0.14 ATR the session after' },
  gdp:             { EURUSD: '+0.14 ATR on the day', USDCAD: '+0.26 ATR on the day (big surprises)' },
  pmi:             { USDJPY: '+0.21 ATR on the day (big surprises)' },
  'retail sales':  { GBPUSD: '+0.11 ATR on the day', AUDUSD: '+0.12 ATR on the day' },
};
const CCY_PAIRS = { US: ['EURUSD', 'USDJPY'], GB: ['GBPUSD'], EU: ['EURUSD'], JP: ['USDJPY'], AU: ['AUDUSD'], CA: ['USDCAD'] };

// ── What the effect means in the instrument's own units ─────────────────────
// A tested finding is measured in ATR so 2008 and 2026 sit on one scale. The
// reader wants points and pips: so each ✓ trigger also carries `expect` -- the
// instrument's ATR14 right now, what an ORDINARY window of that length has run
// (the unconditional medians measured in MARKET_SENSE_TESTS: ~1.0 ATR for a
// session, ~2.3 for five), and what history says after this signal. Ranges
// (high to low), never a direction; a point estimate with the finding's CI
// available in the book, not a promise.
const SERIES_INSTR = { spx: 'SPX500', nq: 'NQ', gold: 'GOLD', usdjpy: 'USDJPY', eurusd: 'EURUSD', gbpusd: 'GBPUSD', audusd: 'AUDUSD', usdcad: 'USDCAD' };
const UNIT = { SPX500: [1, 'pts', 0], NQ: [1, 'pts', 0], GOLD: [1, '$', 0], USDJPY: [100, 'pips', 0], EURUSD: [10000, 'pips', 0], GBPUSD: [10000, 'pips', 0], AUDUSD: [10000, 'pips', 0], USDCAD: [10000, 'pips', 0] };
const BASE_RANGE = { 1: 1.0, 5: 2.3, 20: 4.6 };   // unconditional median range in ATR by window (sessions)
export function atr14(bars) {
  if (!Array.isArray(bars) || bars.length < 15) return null;
  let s = 0, n = 0;
  for (let i = bars.length - 14; i < bars.length; i++) { const b = bars[i], p = bars[i - 1]; if (b?.high == null || b?.low == null || p?.value == null) return null; s += Math.max(b.high - b.low, Math.abs(b.high - p.value), Math.abs(b.low - p.value)); n++; }
  return n ? s / n : null;
}
function atrTable(series) { const out = {}; for (const [k, inst] of Object.entries(SERIES_INSTR)) { const a = atr14(series[k]); if (a) out[inst] = a; } return out; }
/** One expectation per instrument: { inst, window, atr, base, after, unit } with base/after in instrument units. */
function expectFor(atrBy, effects, window) {
  const out = [];
  for (const [inst, eff] of Object.entries(effects)) {
    const atr = atrBy[inst]; if (!atr) continue;
    const [mult, unit, dp] = UNIT[inst] ?? [1, '', 2];
    const base = BASE_RANGE[window] ?? 1, after = base + eff;
    out.push({ inst, window, atr: +(atr * mult).toFixed(dp), base: +(base * atr * mult).toFixed(dp), after: +(after * atr * mult).toFixed(dp), effAtr: eff, unit });
  }
  return out;
}
export function expectText(expect) {
  if (!expect?.length) return '';
  const w = expect[0].window;
  return `Expected range (history, not a promise) over the next ${w === 1 ? 'session' : `${w} sessions`}: ` + expect.map(e => `${e.inst} ~${e.after}${e.unit} vs ~${e.base}${e.unit} on an ordinary ${w === 1 ? 'day' : 'week'} (ATR14 ${e.atr}${e.unit})`).join('; ') + '. High to low, either direction.';
}
import { eventImpact } from './eventImpactMap.js';

/**
 * Evaluate every trigger. Returns [{ id, kind, label, firing, detail, evidenceId, instruments, value }].
 * `detail` is the plain-words message body used when the trigger starts firing.
 */
export function evaluateTriggers(inp = {}) {
  const { fred = {}, hist = {}, series = {}, chain = [], stockBond = null, events = [], fomcDates = [], vwapStretch = {}, drill = null, crack = null, funding = null, bankCredit = null, fundingRead = null, prevStates = [], now = Date.now() } = inp;
  const out = [];
  const push = t => out.push({ firing: false, instruments: [], evidenceId: null, ...t });
  const atrBy = atrTable(series);

  // ── tested: VIX above VIX3M ────────────────────────────────────────────────
  {
    // both legs on the last date both printed, and the day count from that common history (review 2026-11-27: the count
    // broke on the first date mismatch and said "day 1" on the ninth day of an inversion)
    const vt = vixTermCommon(fred, hist);
    if (vt) {
      const { vix: v, vix3m: v3, dayN, date } = vt, inv = vt.inverted;
      const on = date ? ` on ${date}` : '';
      // the tested finding is a FIRST-DAY finding: quoted as the expectation only on day 1
      const expect = inv && dayN <= 1 ? expectFor(atrBy, { SPX500: 0.76, NQ: 0.82, USDJPY: 0.44, GOLD: 0.43 }, 5) : [];
      push({ id: 'vix-inversion', kind: 'tested', evidenceId: 'vix-inversion', label: 'VIX above VIX3M', firing: inv, value: { vix: v, vix3m: v3, dayN, date }, expect,
        instruments: ['SPX500', 'NQ', 'USDJPY', 'GOLD'],
        detail: !inv
          ? `VIX ${v.toFixed(1)} back below VIX3M ${v3.toFixed(1)}${on}: the term structure has normalised.`
          : dayN <= 1
            ? `VIX ${v.toFixed(1)} is above VIX3M ${v3.toFixed(1)}${on} (day 1): near-term fear priced above the 3-month. Tested here: on the first day of an inversion the next five sessions ran +0.76 ATR wider on SPX500, +0.82 on Nasdaq, +0.44 on USD/JPY, +0.43 on gold (86 inversions since 2008). Inversions usually last a session or two. Range, not direction.`
            : `VIX ${v.toFixed(1)} is above VIX3M ${v3.toFixed(1)}${on}, day ${dayN} of the inversion: near-term fear priced above the 3-month. The tested finding here (five wider sessions after, 86 inversions since 2008) is for the FIRST day of an inversion; this one is ${dayN} sessions old and inversions usually last a session or two, so no tested expectation applies now. Range, not direction.` });
    }
  }
  // ── tested: Nasdaq down-week ───────────────────────────────────────────────
  {
    const nq = series.nq; const last = _last(nq), ref = _nth(nq, 5);
    if (last && ref) {
      const wk = (last.value / ref.value - 1) * 100; const on = wk <= -1;
      // nq-down-week re-banked CONTEXT 2026-11-28 (reopened-audit-rerun): shown as described, not tested
      push({ id: 'nq-down-week', kind: 'described', evidenceId: 'nq-down-week', label: 'Nasdaq down-week', firing: on, value: { wk }, instruments: ['NQ'], expect: on ? expectFor(atrBy, { NQ: 0.21 }, 1) : [],
        detail: on ? `NAS100 is ${wk.toFixed(1)}% over five sessions (${ref.date} → ${last.date}). Tested here: after a down-week of 1%+ the next session has run about 20% wider (+0.19 to +0.23 ATR, n=1,232), but with the vol state controlled only about +0.10 ATR (re-checked 2026-11-28: context, not validated). Range, not direction; the 5-day up-share afterwards is 58%, a base rate.` : `NAS100 is ${wk.toFixed(1)}% over five sessions — no longer a down-week.` });
    }
  }
  // ── tested: a release that has MOVED markets is due (two books agree) ──────
  // Two independent measurements feed this: S7 (release-session range by family,
  // this desk's surprise store) and the Event Response Book (30-minute spike and
  // next-day size per family x instrument, 76 families). A release is worth a
  // page when either says it moves the pair; the message carries both numbers
  // where both exist. The book's own headline -- most releases move nothing --
  // is why the trigger stays quiet for housing starts.
  {
    const soon = events.filter(e => (e.impact ?? '').toLowerCase() === 'high' && e.ms - now < 24 * 3600e3 && e.ms - now > -3 * 3600e3);
    const hits = [];
    for (const e of soon) {
      const fam = EVENT_FAMILY_RE.find(([, re]) => re.test(e.event ?? ''))?.[0]; if (!fam) continue;
      const imp = eventImpact(e.country, fam);
      const pairs = new Set([...(CCY_PAIRS[e.country] ?? []), ...Object.keys(imp?.instruments ?? {})]);
      for (const pair of pairs) {
        const eff = EVENT_RANGE_EFFECT[fam]?.[pair]; const bk = imp?.instruments?.[pair];
        if (!eff && !(bk && bk.spike >= 2)) continue;
        hits.push({ fam, pair, eff, bk, e });
      }
    }
    const seen = new Set(); const uniq = hits.filter(h => { const k = `${h.fam}|${h.pair}`; if (seen.has(k)) return false; seen.add(k); return true; });
    const when = e => e.ms > now ? `in ${Math.max(1, Math.round((e.ms - now) / 3600e3))}h` : `${Math.round((now - e.ms) / 3600e3)}h ago`;
    const line = h => `${h.e.country} ${h.e.event} ${when(h.e)}${h.e.estimate != null ? ` (consensus ${h.e.estimate})` : ''} → ${h.pair}: ` +
      [h.bk ? `has moved ${h.bk.spike}× an ordinary half-hour on release and left a next day ${h.bk.next}× normal (n=${h.bk.n}; next-day direction ${h.bk.upPct}% up — a coin flip)` : null,
       h.eff ? `release-session range ${h.eff} vs matched days (S7)` : null].filter(Boolean).join('; ') + '. Size, not direction.';
    // the S7 effect where it exists; the book's next-day multiple otherwise (next = k× an ordinary day → effect k−1)
    const effs = {}; for (const h of uniq) { const s7 = h.eff ? parseFloat(h.eff) : null; const bk = h.bk?.next != null ? h.bk.next - 1 : null; const e = s7 ?? bk; if (e != null && !(h.pair in effs)) effs[h.pair] = e; }
    // surprise-size re-banked UNDERPOWERED 2026-11-28: release days run wider, the size of the surprise is not shown to matter
    push({ id: 'event-range', kind: 'described', evidenceId: 'surprise-size', label: 'Market-moving release in the next 24h', firing: uniq.length > 0, value: { n: uniq.length }, instruments: [...new Set(uniq.map(h => h.pair))], expect: uniq.length ? expectFor(atrBy, effs, 1) : [],
      detail: uniq.length ? uniq.map(line).join('\n') : 'No release that has measurably moved a pair is due in the next 24h.' });
  }
  // ── described: front-end shock (tested: FX ran calmer after hawkish ones) ──
  {
    const h = hist.us2y; const last = _last(h), ref = _nth(h, 5);
    if (last && ref) {
      const d = (last.value - ref.value) * 100; const on = Math.abs(d) >= 14;
      push({ id: 'front-end-shock', kind: 'described', evidenceId: 'front-end-shock', label: '2-year weekly shock', firing: on, value: { d }, instruments: ['EURUSD', 'USDJPY', 'GBPUSD'],
        detail: on ? `The 2-year has moved ${_fmt(d, 0)}bp in five sessions (${ref.date} → ${last.date}) — a top-decile front-end repricing. Tested here: this does NOT mean a volatile week in FX; after 2Y-up shocks EUR/USD and GBP/USD ran calmer (−0.3 ATR). Description of the policy repricing, nothing more.` : `The 2-year's five-session move is back inside ±14bp.` });
    }
  }
  // ── described: curve inversions (2s10s, 2s30s) ─────────────────────────────
  for (const [id, longKey, label] of [['curve-2s10s', 'us10y', '2s10s'], ['curve-2s30s', 'us30y', '2s30s']]) {
    const s2 = fred.us2y?.value, sl = fred[longKey]?.value;
    if (s2 != null && sl != null) {
      const spread = (sl - s2) * 100; const inv = spread < 0;
      push({ id, kind: 'described', label: `${label} inverted`, firing: inv, value: { spread },
        detail: inv ? `${label} is ${spread.toFixed(0)}bp: the short end is above the long end. Historically read as the market pricing cuts because growth is failing (2s10s) or doubting the long run (2s30s). Description, not a forecast.` : `${label} is back to ${_fmt(spread, 0)}bp — no longer inverted.` });
    }
  }
  // ── described: stocks and bonds falling together ───────────────────────────
  if (stockBond && Number.isFinite(stockBond.corr)) {
    // 20 daily returns: the standard error of a correlation is ~0.23, so +0.2 is noise. +0.3 is the floor.
    const on = stockBond.corr >= 0.3;   // SPY vs TLT PRICE correlation positive = moving together
    push({ id: 'stock-bond-together', kind: 'described', evidenceId: 'stock-bond-flip', label: 'Stocks and bonds moving together', firing: on, value: { corr: stockBond.corr },
      detail: on ? `20-day SPY/TLT correlation is +${stockBond.corr.toFixed(2)} (as of ${stockBond.asOf}): stocks and bonds are moving together, so bonds are not hedging equities (context: the ledger says do not claim what follows, or why). Such episodes have lasted a median 5 sessions (p75 17) since 2008. A sizing fact, not a direction.` : `20-day SPY/TLT correlation is ${stockBond.corr.toFixed(2)}: bonds are hedging equities again.` });
  }
  // ── described: VIX and credit crossing levels ──────────────────────────────
  {
    const v = fred.vix?.value; if (v != null) push({ id: 'vix-20', kind: 'described', label: 'VIX above 20', firing: v >= 20, value: { vix: v }, detail: v >= 20 ? `VIX ${v.toFixed(1)}: the fear gauge is above 20 — the page's "jittery" line.` : `VIX ${v.toFixed(1)}: back under 20.` });
    const hy = fred.hy?.value; if (hy != null) push({ id: 'hy-400', kind: 'described', label: 'HY spreads above 4%', firing: hy >= 4, value: { hy }, detail: hy >= 4 ? `High-yield spreads ${hy.toFixed(2)}%: above the 4% line the page's credit gate treats as stress.` : `High-yield spreads ${hy.toFixed(2)}%: back under 4%.` });
  }
  // ── described: BIS bank-credit regime (quarterly, ~4 months late; js/bankCredit.js) ──
  // Context only: bank-credit-dollar-dxy UNDERPOWERED, -nasdaq CONTEXT. No instruments, so the
  // five-session range scorer leaves these alone (a quarterly regime is not a 5-day event).
  if (bankCredit?.headline) {
    const h = bankCredit.headline, q = bankCredit.latest, sg = v => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
    if (Number.isFinite(h.usdG)) {
      const fast = h.regime === 'fast', down = h.regime === 'contracting';
      push({ id: 'bank-credit-fast', kind: 'described', evidenceId: 'bank-credit-dollar-nasdaq', label: 'Cross-border dollar credit growing fast (BIS)', firing: fast, value: { usdG: h.usdG, q },
        detail: fast ? `BIS ${q}: cross-border USD bank lending ${sg(h.usdG)} y/y, above the 7.6% top-tercile line (non-banks ${sg(h.nbfiG ?? NaN)}, Cayman $ ${sg(h.caymanUsdG ?? NaN)}). Leverage is building. History: this band preceded the 2000 and 2008 Nasdaq busts but not the 2020s, so it is a backdrop for how hard a shock can hit, not a call.`
          : `BIS ${q}: cross-border USD lending growth back to ${sg(h.usdG)} y/y (${h.regime}).` });
      push({ id: 'bank-credit-contracting', kind: 'described', evidenceId: 'bank-credit-dollar-dxy', label: 'Cross-border dollar credit contracting (BIS)', firing: down, value: { usdG: h.usdG, q },
        detail: down ? `BIS ${q}: cross-border USD bank lending is SHRINKING (${sg(h.usdG)} y/y). Dollar funding is being withdrawn from the rest of the world; historically a stress backdrop. Context, not a call.`
          : `BIS ${q}: cross-border USD lending growing again (${sg(h.usdG)} y/y).` });
    }
    // yen lent outside Japan: fires in the top fifth of its own history since 2000 (the carry-funding build-up)
    const yh = (bankCredit.history?.yenOffshore ?? []).filter(x => x.period >= '2000-Q1').map(x => x.g).filter(Number.isFinite);
    if (yh.length >= 40 && Number.isFinite(h.yenOffshoreG)) {
      const p80 = [...yh].sort((a, b) => a - b)[Math.floor(0.8 * (yh.length - 1))], hot = h.yenOffshoreG >= p80;
      push({ id: 'yen-funding-build', kind: 'described', evidenceId: 'yen-funding-squeeze-usdjpy', label: 'Yen lent outside Japan in its top fifth (BIS)', firing: hot, value: { g: h.yenOffshoreG, p80: +p80.toFixed(1), q },
        detail: hot ? `BIS ${q}: yen lent to borrowers outside Japan ${sg(h.yenOffshoreG)} y/y, at or above its 80th percentile since 2000 (${sg(p80)}). Yen-funded carry is building; an unwind like August 2024 would have more to unwind. Tested: no forward link to squeeze size found (yen-funding-squeeze, underpowered); context only.`
          : `BIS ${q}: yen lent outside Japan ${sg(h.yenOffshoreG)} y/y, below its 80th percentile (${sg(p80)}).` });
    }
  }
  // ── described: funding & leverage read (js/fundingRead.js) -- untested as forecasts; context only ──
  if (fundingRead?.items?.length) {
    const it = id => fundingRead.items.find(i => i.id === id);
    const sw = it('swaplines');
    if (sw) push({ id: 'swap-lines-draw', kind: 'described', label: 'Fed swap lines drawn (offshore dollar shortage)', firing: sw.state === 'stress', value: { bn: +sw.stat.value.toFixed(2), date: sw.stat.date },
      detail: sw.state === 'stress' ? `Fed central-bank swap lines: ${sw.text}. Foreign central banks are borrowing dollars to lend on to their banks; in 2008, 2011 and 2020 this marked a global dollar squeeze. Context, untested as a forecast.` : `Fed swap lines back to $${sw.stat.value.toFixed(1)}bn: no offshore dollar shortage showing.` });
    const bt = it('basisTrade');
    if (bt) push({ id: 'basis-trade-record', kind: 'described', label: 'Leveraged funds record-short Treasury futures (basis trade)', firing: bt.state === 'record short', value: { bn: +bt.stat.value.toFixed(0), pct: bt.stat.pctile, date: bt.stat.date },
      detail: bt.state === 'record short' ? `CFTC: leveraged funds ${bt.text}. The basis trade is at a record; its unwinds spiked Treasury vol in March 2020 and April 2025. Description of leverage only: neither its size nor its build-up has predicted Treasury vol beyond persistence (nbfi-rates-vol, tff-basis-rates-vol: underpowered).` : `CFTC: leveraged-fund Treasury short back below its top-5% range (${bt.text}).` });
    const cu = it('custodyUst');
    if (cu) push({ id: 'foreign-ust-selling', kind: 'described', label: 'Foreign central banks selling Treasuries (H.4.1 custody)', firing: cu.state === 'selling', value: { change4w: cu.stat.change != null ? +cu.stat.change.toFixed(0) : null, date: cu.stat.date },
      detail: cu.state === 'selling' ? `Foreign-official Treasury holdings at the Fed: ${cu.text}. Usually a central bank defending its currency or raising dollars; watch USDJPY / Asian FX and long-end yields. Context, untested.` : `Foreign-official Treasury holdings steady again (${cu.text}).` });
  }
  // ── described: chain links broken (one trigger per broken link) ────────────
  for (const l of chain) {
    if (!l?.id) continue;
    const broken = l.verdict === 'broken';
    push({ id: `chain-${l.id}`, kind: 'described', label: `Chain link broken: ${l.short ?? l.id}`, firing: broken, value: { a: l.a?.text, b: l.b?.text },
      detail: broken ? `${l.textbook}. Over 20 sessions: ${l.a?.label} ${l.a?.text} → ${l.b?.label} ${l.b?.text}, textbook said ${l.expected === 'up' ? '↑' : '↓'}. ${l.punch ?? ''}` : `${l.textbook}: ${l.verdict} again (${l.a?.label} ${l.a?.text} → ${l.b?.label} ${l.b?.text}).` });
  }
  // ── described: oil moved, breakevens did not (tested: no lag to wait for) ──
  {
    const oil = series.oil, bei = hist.bei; const lo = _last(oil), ro = _nth(oil, 20), lb = _last(bei), rb = _nth(bei, 14);
    if (lo && ro && lb && rb) {
      const o20 = (lo.value / ro.value - 1) * 100, b20 = (lb.value - rb.value) * 100; const on = Math.abs(o20) >= 10 && Math.abs(b20) < 5;
      push({ id: 'oil-without-breakevens', kind: 'described', evidenceId: 'oil-to-breakevens', label: 'Oil moved, breakevens did not', firing: on, value: { o20, b20 },
        detail: on ? `Oil ${_fmt(o20, 1)}% over 20 sessions while 10-year breakevens moved ${_fmt(b20, 0)}bp. Tested here: breakevens move with oil in the same window, not after it (only 43% of ±10% oil moves ever get 5bp of breakeven) — this is the bond market's verdict, not a delay.` : `Oil ${_fmt(o20, 1)}% / breakevens ${_fmt(b20, 0)}bp over 20 sessions: no longer a divergence.` });
    }
  }
  // ── described: FOMC day −1 / 0 / +1 ────────────────────────────────────────
  {
    const today = new Date(now).toISOString().slice(0, 10);
    const near = fomcDates.find(d => Math.abs(Date.parse(d + 'T18:00:00Z') - now) < 36 * 3600e3);
    push({ id: 'fomc-window', kind: 'described', evidenceId: 'fed-two-moves', label: 'FOMC window', firing: !!near, value: { date: near ?? null },
      detail: near ? `FOMC decision ${near === today ? 'today' : near > today ? 'tomorrow' : 'yesterday'} (${near}). Tested here: decision days run ~1.3 ATR whether or not the move was "priced in"; the day-0 close has even odds of being half-undone within a month, same as any big day; a crowded bond short into the meeting has NOT been followed by a long-end rally.` : 'Outside the FOMC window.' });
  }
  // ── described: stretched from session VWAP (tested: returns more than chance,
  // less so during NY; NO entry built on this book has ever passed after costs) ──
  for (const [inst, label] of Object.entries(VWAP_STRETCH_INSTR)) {
    const s = vwapStretch[inst];
    if (!s) continue;   // missing input silently disables this instrument's trigger
    const firing = Math.abs(s.z) >= 2;
    const base = VWAP_STRETCH_BASE_RATE[inst] ?? VWAP_STRETCH_BASE_RATE.fx;
    const rate = s.band >= 3 ? base.b3 : base.b2;
    push({ id: `vwap-stretch-${inst.toLowerCase()}`, kind: 'described', evidenceId: 'vwap-return', label: `${label}: stretched from session VWAP`, firing,
      value: { z: s.z, band: s.band, side: s.side, session: s.session, price: s.price, vwap: s.vwap },
      instruments: [inst],
      detail: firing
        ? `${label} is ${s.z >= 0 ? '+' : ''}${s.z.toFixed(1)}σ from today's session VWAP (${s.session} session) — a ${s.band}σ+ stretch, σ frozen at session open from the trailing 20 sessions. Tested here (GOLD_VWAP_FIXED_SIGMA_FINDINGS.md §7): ${rate}. Stretches made during NY tend to stick; Asia/London stretches snap back more. Context, not a signal — no VWAP-anchored entry built on this book has ever passed after costs (CROWN_WATCH.md, 2026-09-19).`
        : `${label} is back inside 2σ of session VWAP.` });
  }
  // ── the watch register (js/claimWatch.js): Crown setups + the desk's own gauged findings ──
  // Each detector row reads the inputs it needs and is absent when they are missing: a missing
  // input disables a register trigger rather than clearing it, same as every other input here.
  // Gauge rows (progress on triggers this file already emits) are NOT triggers — see evaluateGauges.
  // prevStates (the last stored states) gives the claim rows their hysteresis: a firing setup
  // holds until its reading falls clearly away from the line, instead of flapping on the line.
  for (const t of evaluateClaims({ bundle: drill, crack, series, fred, hist, stockBond, funding }, prevStates)) out.push({ since: null, ...t });
  return out;
}
// Cross-instrument-replicated in the same study (§7c); FX pairs read stronger
// than gold's own headline, so text says so honestly rather than reusing gold's
// exact percentages for a pair they were not measured on.
const VWAP_STRETCH_INSTR = { GOLD: 'Gold', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', USDJPY: 'USD/JPY' };
const VWAP_STRETCH_BASE_RATE = {
  GOLD: { b2: 'a 2σ stretch has returned to VWAP within 4h 39-46% of the time (OOS). Most of that is VWAP drifting toward price, not price being pulled back: on gold futures a random walk alone gives 39%, against the real 44% (2026-12-24)', b3: 'a 3σ+ stretch has returned to VWAP within 4h ~29-30% of the time (OOS)' },
  fx:   { b2: 'a 2σ+ stretch has returned to VWAP within 4h ~46-48% of the time; most of that is VWAP drifting toward price, not price being pulled back: on euro futures a random walk alone gives 40%, against the real 44% (2026-12-24)', b3: 'a deep stretch has returned to VWAP within 4h ~46-48% of the time; most of that is VWAP drifting toward price, not price being pulled back: on euro futures a random walk alone gives 40%, against the real 44% (2026-12-24)' },
};

/** Transitions between two evaluated lists: what started, what stopped. */
export function diffStates(prev = [], curr = []) {
  const byId = new Map((prev ?? []).map(t => [t.id, t]));
  const started = [], stopped = [], approaching = [];
  for (const t of curr) {
    const p = byId.get(t.id);
    if (t.firing && !(p && p.firing)) started.push(t);
    if (!t.firing && p && p.firing) stopped.push(t);
    // 'approaching' is a stage only claim triggers carry: say it once, when the reading
    // first crosses APPROACH_AT from idle (or from a cleared fire), never on a repeat
    if (!t.firing && t.stage === 'approaching' && !(p && (p.stage === 'approaching' || p.firing))) approaching.push(t);
  }
  return { started, stopped, approaching };
}

const _esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** One Telegram message (HTML) for a set of transitions. Empty string when nothing changed. */
export function formatTelegram({ started = [], stopped = [], approaching = [] }, when = new Date()) {
  if (!started.length && !stopped.length && !approaching.length) return '';
  const stamp = when.toISOString().slice(11, 16) + ' UTC';
  const tag = t => t.kind === 'tested' ? '✓' : t.kind === 'claim' ? '◌' : '~';
  const look = t => t.kind === 'claim' && t.lookFor ? `\n👁 <i>${_esc(t.lookFor)}</i>` : '';
  const lines = [`<b>Desk watch · ${stamp}</b>`];
  for (const t of started) lines.push(`\n${tag(t)} <b>${_esc(t.label)}</b>\n${_esc(t.detail)}${t.expect?.length ? `\n<i>${_esc(expectText(t.expect))}</i>` : ''}${look(t)}`);
  for (const t of approaching) lines.push(`\n⏳ <b>${_esc(t.label)} — approaching</b>\n${_esc(t.detail)}${look(t)}`);
  for (const t of stopped) lines.push(`\n· <b>${_esc(t.label)} — cleared</b>\n${_esc(t.detail)}`);
  if (started.length >= 2) lines.push(`\n<i>${started.length} conditions started in the same pass — read them together; that is the domino the chain panel is for.</i>`);
  const anyClaim = [...started, ...approaching].some(t => t.kind === 'claim');
  lines.push(`\n<i>✓ tested on this desk (range, never direction) · ~ described state${anyClaim ? ' · ◌ an educator’s setup, tested here — the verdict travels with it; ⏳ most of the way to its threshold' : ''}</i>`);
  return lines.join('\n').slice(0, 4000);
}
