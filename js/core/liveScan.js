// js/core/liveScan.js: CORE BRAIN, layer 3. THE LIVE SCAN behind Helix Live (owner, 2026-12-23: "coming up to a strong resistance level, VWAP about to
// touch, price pulled far away from VWAP, EMA cross as they happen, POC, VAH/VAL about to hit ... like a live analysis and feedback system").
//
// Per market, from 5-minute OANDA bars with their tick volume:
//   history(bars, dayStart)      once a day: the prior day's high / low / close and value area (POC, VAH, VAL), the usual day's range, the frozen VWAP
//                                sigma, and the support / resistance prices the last three weeks turned at
//   scanMarket(hist, today, now) each minute: the session VWAP and how stretched price is from it, the 20/50 EMA state on closed 15-minute bars,
//                                today's value area so far, the Asia range, and every level with its distance in usual days
//   chartOf(hist, today)         the same, as series for a chart
// COMPOSES, COPIES NOTHING: computeSessionVwap (vwapReversionEngine), groupUtcDays + sessionRmsFromVwap (vwapFixedSigmaEngine), buildHistogram +
// valueArea (profileShapeCore). The day is the UTC day, as in the VWAP study (MD files/GOLD_VWAP_FIXED_SIGMA_FINDINGS.md section 7). Two differences from
// the study, stated: 5-minute bars, not 1-minute, and as many prior sessions as one request holds (about 17), not 20.
// DESCRIPTION ONLY: where price is against levels traders watch. Nothing here says a level holds or breaks (RECORD in js/terminal/helixLiveDesk.js
// carries what the desk's own tests found). Volume is OANDA tick count, not traded volume.
// Pure: no fetch, no clock (pass now, epoch seconds). Tested in js/core/liveScan.test.mjs.
import { computeSessionVwap } from '../vwapReversionEngine.js';
import { groupUtcDays, sessionRmsFromVwap } from '../vwapFixedSigmaEngine.js';
import { buildHistogram, valueArea } from '../profileShapeCore.js';
import { profile, returnOdds, PARAMS as RETURN_MARKETS } from './vwapReturn.js';

export const VERSION = 'live-scan-2';
/** The markets scanned: desk key -> OANDA symbol. Fourteen, so a pass is fourteen small requests. */
export const MARKETS = { EURUSD: 'EUR_USD', GBPUSD: 'GBP_USD', USDJPY: 'USD_JPY', AUDUSD: 'AUD_USD', NZDUSD: 'NZD_USD', USDCAD: 'USD_CAD', USDCHF: 'USD_CHF',
  GOLD: 'XAU_USD', WTI: 'WTICO_USD', NQ: 'NAS100_USD', SPX500: 'SPX500_USD', US30: 'US30_USD', US2000: 'US2000_USD', DE30: 'DE30_EUR' };
export const EMA_FAST = 20, EMA_SLOW = 50, EMA_SEC = 900;
const DAY = 86400, MIN_DAY_BARS = 100, MIN_SIGMA_DAYS = 10;
const fin = v => typeof v === 'number' && Number.isFinite(v);
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const sig = v => (fin(v) ? +v.toPrecision(7) : null);

/** OANDA candles -> [{ time (s, open), open, high, low, close, volume, forming }], ascending. */
export function shape(candles) {
  const by = new Map();
  for (const c of candles ?? []) {
    const t = Math.floor(Date.parse(c?.time) / 1000), m = c?.mid; if (!m || !fin(t)) continue;
    const b = { time: t, open: +m.o, high: +m.h, low: +m.l, close: +m.c, volume: +c.volume || 1, forming: c.complete === false };
    if ([b.open, b.high, b.low, b.close].every(fin)) by.set(t, b);
  }
  return [...by.values()].sort((a, b) => a.time - b.time);
}
export const dayStartOf = nowSec => nowSec - (nowSec % DAY);
const pack = bars => ({ n: bars.length, times: bars.map(b => b.time), opens: bars.map(b => b.open), highs: bars.map(b => b.high), lows: bars.map(b => b.low), closes: bars.map(b => b.close), volumes: bars.map(b => b.volume) });
const range = bars => bars.reduce((a, b) => ({ hi: Math.max(a.hi, b.high), lo: Math.min(a.lo, b.low) }), { hi: -Infinity, lo: Infinity });
/** Closed bars grouped up to `sec`: only groups whose end has passed. */
export function closesAt(bars, sec, now) {
  const g = new Map(); for (const b of bars) g.set(b.time - (b.time % sec), b.close);
  return [...g].filter(([t]) => t + sec <= now).map(([t, c]) => ({ t, c }));
}
export function ema(vals, n) { const k = 2 / (n + 1), out = []; let e = null; for (const v of vals) { e = e == null ? v : e + k * (v - e); out.push(e); } return out; }

/**
 * Prices the market has turned at more than once: hourly swing highs and lows (the extreme of three hours either side), grouped when they sit within
 * 6% of a usual day of each other. `tests` counts DIFFERENT days, so one choppy afternoon is one test.
 */
export function turningPrices(bars, adr, { side = 3, within = 0.06, minTests = 3 } = {}) {
  if (!(adr > 0)) return [];
  const g = new Map();
  for (const b of bars) { const t = b.time - (b.time % 3600), x = g.get(t); if (x) { x.h = Math.max(x.h, b.high); x.l = Math.min(x.l, b.low); } else g.set(t, { t, h: b.high, l: b.low }); }
  const H = [...g.values()].sort((a, b) => a.t - b.t), piv = [];
  for (let i = side; i < H.length - side; i++) {
    const w = H.slice(i - side, i + side + 1);
    if (H[i].h === Math.max(...w.map(x => x.h))) piv.push({ p: H[i].h, d: Math.floor(H[i].t / DAY) });
    if (H[i].l === Math.min(...w.map(x => x.l))) piv.push({ p: H[i].l, d: Math.floor(H[i].t / DAY) });
  }
  piv.sort((a, b) => a.p - b.p);
  const out = []; let cur = [];
  const close = () => { if (cur.length) { const tests = new Set(cur.map(x => x.d)).size; if (tests >= minTests) out.push({ price: sig(cur.reduce((s, x) => s + x.p, 0) / cur.length), tests }); } cur = []; };
  for (const x of piv) { if (cur.length && x.p - cur[0].p > within * adr) close(); cur.push(x); }
  close(); return out;
}

/**
 * THE SAME CLOCK ON EARLIER DAYS, so a reading can be called unusual or not. For every half hour of the UTC day, one value per prior day:
 *   rng   the day's range so far, by that time            z   the furthest price had been from VWAP by then (in sigma)
 *   hr    how far price then moved over the next hour, up or down (absolute)
 */
export const SLOT = 1800;
export function clockBook(days, sigma) {
  const N = DAY / SLOT, book = { rng: [], z: [], hr: [] }; for (const k of Object.keys(book)) for (let i = 0; i < N; i++) book[k].push([]);
  for (const d of days) {
    const { vwap } = computeSessionVwap(d.bars), at = new Map(d.bars.map(b => [b.time - d.dayStart, b.close])); let hi = -Infinity, lo = Infinity, zm = 0, j = 0;
    for (let i = 0; i < N; i++) {
      const end = (i + 1) * SLOT; for (; j < d.bars.length && d.bars[j].time - d.dayStart < end; j++) { const b = d.bars[j]; hi = Math.max(hi, b.high); lo = Math.min(lo, b.low); if (sigma > 0) zm = Math.max(zm, Math.abs(b.close - vwap[j]) / sigma); }
      if (hi > lo) { book.rng[i].push(hi - lo); if (sigma > 0) book.z[i].push(+zm.toFixed(3)); }
      const a = at.get(i * SLOT), b = at.get(i * SLOT + 3600); if (fin(a) && fin(b)) book.hr[i].push(Math.abs(b - a));
    }
  }
  return book;
}
const slotOf = sec => Math.floor((sec % DAY) / SLOT);
/** { more, n }: on how many of the n earlier days was the value by this time of day at least this large. Null under ten days. */
const rankIn = (arr, v) => (arr?.length >= 10 && fin(v) ? { more: arr.filter(x => x >= v).length, n: arr.length } : null);
/** The usual next-hour move from this clock time (median of the prior days), or null. */
export const usualHour = (hist, atSec) => { const a = hist?.clock?.hr?.[slotOf(atSec)]; return a?.length >= 10 ? median(a) : null; };

/** What the bars BEFORE dayStart say. Null without a full prior day. */
export function history(bars, dayStart) {
  const before = (bars ?? []).filter(b => b.time < dayStart && !b.forming), days = groupUtcDays(pack(before), MIN_DAY_BARS);
  if (!days.length) return null;
  const last = days.at(-1), r = range(last.bars), va = valueArea(buildHistogram(last.bars));
  const adr = median(days.map(d => { const x = range(d.bars); return x.hi - x.lo; }));
  const rms = days.map(d => sessionRmsFromVwap(d.bars, computeSessionVwap(d.bars).vwap)).filter(v => v > 0);
  const sigma = rms.length >= MIN_SIGMA_DAYS ? median(rms.slice(-20)) : null;
  return { dayStart, days: days.length, adr, sigma, sigmaDays: rms.length, clock: clockBook(days, sigma), ret: profile(days),
    prior: { date: new Date(last.dayStart * 1000).toISOString().slice(0, 10), hi: r.hi, lo: r.lo, close: last.bars.at(-1).close, poc: sig(va?.poc), vah: sig(va?.vah), val: sig(va?.val) },
    turns: turningPrices(before, adr), tail: before.slice(-700).map(b => ({ time: b.time, close: b.close })) };
}

function emaState(hist, today, now) {
  const cs = closesAt([...hist.tail, ...today], EMA_SEC, now); if (cs.length < EMA_SLOW * 2) return null;
  const v = cs.map(x => x.c), f = ema(v, EMA_FAST), s = ema(v, EMA_SLOW); let cross = null;
  for (let i = v.length - 1; i > EMA_SLOW; i--) { const a = Math.sign(f[i - 1] - s[i - 1]), b = Math.sign(f[i] - s[i]); if (b && a !== b) { cross = { at: (cs[i].t + EMA_SEC) * 1000, dir: b > 0 ? 'up' : 'down' }; break; } }
  return { state: { fast: sig(f.at(-1)), slow: sig(s.at(-1)), side: f.at(-1) >= s.at(-1) ? 'above' : 'below', cross }, series: cs.map((x, i) => [x.t, f[i], s[i]]) };
}

/** The chance of being back at the VWAP (js/core/vwapReturn.js): { 30, 60, 120, 240 }, from closed bars only. Null inside 1 sigma, for a market the
 *  engine was not checked on, and when the newest closed bar is over 15 minutes old (a shut market is not going anywhere). */
export function backAtVwap(inst, hist, today, now, z) {
  if (!RETURN_MARKETS[inst] || !fin(z) || Math.abs(z) < 1) return null;
  const shut = today.filter(b => !b.forming && b.time + 300 <= now); if (!shut.length || now - shut.at(-1).time > 1200) return null;
  const o = returnOdds(inst, hist.ret, shut, hist.dayStart); return o && Object.values(o).some(fin) ? o : null;
}

/** One market now. Null when today has too few bars to say anything (a weekend, the first half hour). */
export function scanMarket(hist, todayBars, now, inst = null) {
  const today = (todayBars ?? []).filter(b => b.time >= (hist?.dayStart ?? Infinity) && b.time <= now);
  if (!hist || today.length < 6 || !(hist.adr > 0)) return null;
  const last = today.at(-1), px = last.close, { vwap } = computeSessionVwap(today), vw = vwap.at(-1), r = range(today), P = hist.prior;
  const asia = today.filter(b => b.time < hist.dayStart + 6 * 3600), ar = now >= hist.dayStart + 6 * 3600 && asia.length >= 48 ? range(asia) : null;
  const dev = today.length >= 36 ? valueArea(buildHistogram(today)) : null;
  const L = [];
  const add = (kind, label, price, x = {}) => { if (fin(price) && price > 0) L.push({ key: `${kind}:${sig(price)}`, kind, label, price: sig(price), ...x }); };
  add('pdh', 'prior day high', P.hi); add('pdl', 'prior day low', P.lo); add('poc', 'prior day POC', P.poc); add('vah', 'prior day VAH', P.vah); add('val', 'prior day VAL', P.val);
  if (ar) { add('asiah', 'Asia high', ar.hi); add('asial', 'Asia low', ar.lo); }
  for (const t of hist.turns) add('turn', px < t.price ? 'resistance' : 'support', t.price, { tests: t.tests });
  const levels = L.map(l => ({ ...l, dist: +((l.price - px) / hist.adr).toFixed(4) })).filter(l => Math.abs(l.dist) <= 1.5).sort((a, b) => Math.abs(a.dist) - Math.abs(b.dist)).slice(0, 14);
  const e = emaState(hist, today, now), slot = slotOf(now), zNow = hist.sigma > 0 ? Math.abs(px - vw) / hist.sigma : null;
  return { rank: { rng: rankIn(hist.clock?.rng[slot], r.hi - r.lo), z: rankIn(hist.clock?.z[slot], zNow) }, last: sig(px), at: last.time * 1000, open: sig(today[0].open), hi: sig(r.hi), lo: sig(r.lo), adr: sig(hist.adr), used: +((r.hi - r.lo) / hist.adr).toFixed(3),
    vwap: sig(vw), z: hist.sigma > 0 ? +((px - vw) / hist.sigma).toFixed(2) : null, sigma: sig(hist.sigma), sigmaDays: hist.sigmaDays, back: backAtVwap(inst, hist, today, now, hist.sigma > 0 ? (px - vw) / hist.sigma : null),
    ema: e?.state ?? null, dev: dev ? { poc: sig(dev.poc), vah: sig(dev.vah), val: sig(dev.val) } : null, levels };
}

/** The chart behind one market: today's candles, the VWAP, the two EMAs (15-minute) and the levels. */
export function chartOf(hist, todayBars, now, inst = null) {
  const m = scanMarket(hist, todayBars, now, inst); if (!m) return null;
  const today = todayBars.filter(b => b.time >= hist.dayStart && b.time <= now), { vwap } = computeSessionVwap(today), e = emaState(hist, today, now);
  return { ...m, bars: today.map((b, i) => [b.time, sig(b.open), sig(b.high), sig(b.low), sig(b.close), sig(vwap[i])]), emaSeries: (e?.series ?? []).filter(x => x[0] >= hist.dayStart).map(x => [x[0], sig(x[1]), sig(x[2])]) };
}
