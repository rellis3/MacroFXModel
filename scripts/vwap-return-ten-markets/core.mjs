// scripts/vwap-return-ten-markets/core.mjs: the study's measurement and its control (forge/VWAP_RETURN_TEN_MARKETS_PREREG.md §3). Pure: no network, no clock.
// VWAP and sigma are the live scanner's own (computeSessionVwap, sessionRmsFromVwap). `touchesOf` is a lean copy of fixedSigmaWalk's touch rule for bands 2 and 3 (the
// full engine also builds forty context features a touch, too slow for 21 copies of 14 markets); selftest.mjs proves the two agree touch for touch.
import { computeSessionVwap } from '../../js/vwapReversionEngine.js';
import { groupUtcDays, sessionRmsFromVwap } from '../../js/vwapFixedSigmaEngine.js';
export const BANDS = [2, 3], HORIZON = 240 * 60, HIST = 20, MIN_HIST = 10, MIN_BARS = 200, SEED = 20261223, COPIES = 20, BLOCK = 20, B = 2000, BAR = 0.05, NY = [13, 22];
export const TEN = ['AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'WTI', 'NQ', 'SPX500', 'US30', 'US2000', 'DE30'], FOUR = ['GOLD', 'EURUSD', 'GBPUSD', 'USDJPY'];
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const median = a => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }, mean = a => a.reduce((s, v) => s + v, 0) / a.length;

/** First fresh touches of +-2 and +-3 sigma per session: [{ day, t, side, k, back: seconds to VWAP or null, left: seconds of the session's own bars remaining, hour }]. */
export function touchesOf(packed) {
  const days = groupUtcDays(packed, MIN_BARS), rms = [], out = [];
  days.forEach(({ bars }, day) => {
    const { vwap } = computeSessionVwap(bars), s = rms.length >= MIN_HIST ? median(rms.slice(-HIST)) : null, end = bars.at(-1).time;
    if (s > 0) for (const sg of [1, -1]) for (const k of BANDS) for (let j = 2; j < bars.length; j++) {
      const L1 = vwap[j - 1] + sg * k * s, L2 = vwap[j - 2] + sg * k * s; if (!(sg > 0 ? bars[j - 1].close < L2 && bars[j].high >= L1 : bars[j - 1].close > L2 && bars[j].low <= L1)) continue;
      let back = null; for (let m = j; m < bars.length; m++) if (sg > 0 ? bars[m].low <= vwap[m - 1] : bars[m].high >= vwap[m - 1]) { back = bars[m].time - bars[j].time; break; }
      out.push({ day, t: bars[j].time, side: sg, k, back, left: end - bars[j].time, hour: Math.floor((bars[j].time % 86400) / 3600) }); break;
    }
    const r = sessionRmsFromVwap(bars, vwap); if (r > 0) rms.push(r);
  });
  return { touches: out, sessions: days.length, first: days[0]?.dayStart ?? null, last: days.at(-1)?.dayStart ?? null };
}
export const eligible = t => t.left >= HORIZON, returned = t => t.back != null && t.back <= HORIZON, isNY = t => t.hour >= NY[0] && t.hour < NY[1];

/** The control: every bar taken as log distances from the previous close, and mirrored on a coin toss. Volume, times, gaps and the size of every move are kept; direction is not. */
export function flipped(p, rand) {
  const n = p.n, o = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n); o[0] = p.opens[0]; h[0] = p.highs[0]; l[0] = p.lows[0]; c[0] = p.closes[0];
  for (let i = 1; i < n; i++) { const q = p.closes[i - 1], a = Math.log(p.opens[i] / q), b = Math.log(p.highs[i] / q), d = Math.log(p.lows[i] / q), e = Math.log(p.closes[i] / q), y = c[i - 1], f = rand() < 0.5; o[i] = y * Math.exp(f ? -a : a); c[i] = y * Math.exp(f ? -e : e); h[i] = y * Math.exp(f ? -d : b); l[i] = y * Math.exp(f ? -b : d); }
  return { n, times: p.times, opens: o, highs: h, lows: l, closes: c, volumes: p.volumes };
}
/** Counts by session: [n, hits, n NY, hits NY] per session index, so a bootstrap resamples sessions, never touches. */
function bySession(touches, sessions) { const a = new Float64Array(sessions * 4); for (const t of touches) if (eligible(t)) { const i = t.day * 4, r = returned(t) ? 1 : 0; a[i]++; a[i + 1] += r; if (isNY(t)) { a[i + 2]++; a[i + 3] += r; } } return a; }
const stats = (a, idx) => { let n = 0, h = 0, y = 0, z = 0; for (const s of idx) { const i = s * 4; n += a[i]; h += a[i + 1]; y += a[i + 2]; z += a[i + 3]; } return { n, rate: n ? h / n : null, ny: y ? z / y : null, rest: n > y ? (h - z) / (n - y) : null, nNy: y }; };
const seq = (a, b) => Array.from({ length: b - a }, (_, i) => a + i), gapOf = s => (s.ny == null || s.rest == null ? null : s.ny - s.rest);
/** Normal tail, two-sided. */
const p2 = z => { const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x), e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return Math.max(1e-12, 1 - e); };

/** One market, measured and compared with its own control. */
export function measure(packed, { seed = SEED, copies = COPIES, reps = B } = {}) {
  const real = touchesOf(packed), N = real.sessions, R = bySession(real.touches, N), all = seq(0, N), H = [seq(0, N >> 1), seq(N >> 1, N)], C = []; for (let i = 0; i < copies; i++) C.push(bySession(touchesOf(flipped(packed, rng(seed + 1 + i))).touches, N));
  const point = stats(R, all), cs = C.map(c => stats(c, all)), cRate = mean(cs.map(s => s.rate)), cGap = mean(cs.map(gapOf)), csd = Math.sqrt(mean(cs.map(s => (s.rate - cRate) ** 2))), rand = rng(seed);
  // session blocks: the same drawn sessions are read in the real series and in every copy, so the control's own noise is in the interval
  const ex = [], gp = []; for (let b = 0; b < reps; b++) { const idx = []; while (idx.length < N) { const s = Math.floor(rand() * N); for (let q = 0; q < BLOCK && idx.length < N; q++) idx.push((s + q) % N); } const a = stats(R, idx), k = C.map(c => stats(c, idx)); ex.push(a.rate - mean(k.map(s => s.rate))); const g = gapOf(a); if (g != null) gp.push(g - mean(k.map(gapOf).filter(v => v != null))); }
  const ci = a => { const s = [...a].sort((x, y) => x - y), m = mean(s); return { lo: s[Math.floor(0.025 * s.length)], hi: s[Math.ceil(0.975 * s.length) - 1], se: Math.sqrt(mean(s.map(v => (v - m) ** 2))) }; }, half = f => H.map(idx => f(stats(R, idx)) - mean(C.map(c => f(stats(c, idx))))), pack = (v, a, h) => { const q = ci(a); return { value: v, ...q, p: p2(v / q.se), halves: h, mde: 3.65 * q.se }; };
  const el = real.touches.filter(eligible), mins = el.filter(returned).map(t => t.back / 60).sort((a, b) => a - b), band = k => { const g = el.filter(t => t.k === k); return { n: g.length, rate: g.length ? g.filter(returned).length / g.length : null }; };
  return { sessions: N, first: real.first, last: real.last, touches: real.touches.length, dropped: real.touches.length - el.length, n: point.n, rate: point.rate, control: cRate, controlSd: csd, controlMax: Math.max(...cs.map(s => s.rate)), controlMin: Math.min(...cs.map(s => s.rate)),
    q1: pack(point.rate - cRate, ex, half(s => s.rate)), ny: point.ny, rest: point.rest, nNy: point.nNy, controlGap: cGap, q2: pack(gapOf(point) - cGap, gp, half(gapOf)), median: mins[mins.length >> 1] ?? null, bands: { 2: band(2), 3: band(3) } };
}
/** Holm-adjusted p, and each market's registered verdict. */
export function holm(ps) { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = []; let m = 0; o.forEach(([p, i], r) => { m = Math.max(m, Math.min(1, p * (ps.length - r))); out[i] = m; }); return out; }
export function judge(rows) {   // rows: { market: measure() } for the ten
  const ks = Object.keys(rows), h1 = holm(ks.map(k => rows[k].q1.p)), h2 = holm(ks.map(k => rows[k].q2.p)), out = {};
  ks.forEach((k, i) => { const r = rows[k], a = r.q1, b = r.q2, wide = r.controlSd > 0.02;
    const g1 = { adjustedP: h1[i] < 0.05, size: a.value >= BAR, bothHalves: a.halves.every(v => v > 0), aboveEveryCopy: r.rate > r.controlMax, flatControl: !wide }, g2 = { adjustedP: h2[i] < 0.05, size: b.value <= -BAR, bothHalves: b.halves.every(v => v < 0), flatControl: !wide }, ok = g => Object.values(g).every(Boolean);
    out[k] = { q1: { pHolm: h1[i], gates: g1, word: ok(g1) ? 'passes' : wide ? 'underpowered' : a.value <= -BAR && h1[i] < 0.05 ? 'keeps going' : a.hi < BAR ? 'null' : 'underpowered' }, q2: { pHolm: h2[i], gates: g2, word: ok(g2) ? 'passes' : wide ? 'underpowered' : b.lo > -BAR ? 'null' : 'underpowered' } }; });
  const fam = q => { const w = ks.map(k => out[k][q].word), n = w.filter(x => x === 'passes').length; return { passes: n, of: ks.length, verdict: n >= 8 ? 'validated' : w.every(x => x === 'null') ? 'null' : w.every(x => x === 'passes' || x === 'underpowered') ? 'underpowered' : 'context' }; };
  return { markets: out, q1: fam('q1'), q2: fam('q2') };
}
