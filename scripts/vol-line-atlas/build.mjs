/**
 * The vol-line ATLAS: what price actually did, given what the engine said. Descriptive, not a trade.
 *
 *   node scripts/vol-line-atlas/build.mjs
 *
 * WHY. Everything built so far scores the engine's LABEL - was the arrow right, did the touch pay. The owner's
 * question is different and was never answered: when the engine shows 3% breakout and 5% reversal at 03:00, what
 * HAPPENED? Do retouches of a line move further than first touches? Which lines behave differently from which? This
 * reads the engine's own output back against the price action, for every line, hour, touch number and odds level.
 *
 * DATA. replay_levels/<MKT>_<YEAR>.json (cash CFD only; the _F futures twins are a separate instrument and are not
 * pooled). Per day: h/l/c as 5-minute cumulative moves from the session open in 0.001% units, `lines` (the day's own
 * forecast widths as % of the open) and ev[] - each touch with lv / thr / rej in % from the open, p = [through,
 * rejected, neither] x1000, touch number n, side, London minute t, and the stored 4-hour outcome.
 *
 * WHAT IS MEASURED at each touch, over the 4 hours from the minute after it:
 *   went_on   how far price ran in the direction it was already travelling, from the level
 *   turned    how far it ran back the other way, from the level
 *   net1h/4h  where it actually was, signed by the travel direction
 *   resolved  whether it reached either target, and after how many minutes
 * Distances are given BOTH as % of the open and in DAY-RANGE UNITS - the day's own forecast high-low width (hl_p50) -
 * so a quiet day and a busy one can sit in the same table without the busy one dominating every average.
 *
 * NOT A TRADE. There is no entry, no stop and no cost here. "went on 0.4 day-ranges" says where price got to, not
 * that it was catchable. The payoff question is answered separately and negatively (scripts/vol-line-payoff).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SRC = path.join(ROOT, 'analysis', 'output', 'vol-term-structure-surface', 'replay_levels');
const OUT = path.join(ROOT, 'analysis', 'output', 'vol-line-atlas');
const MARKETS = ['GOLD', 'EURUSD', 'GBPUSD', 'NQ'];
const WIN = 240, BAR = 5;

const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const r3 = v => v == null || !Number.isFinite(v) ? null : Math.round(v * 1000) / 1000;

/** Everything price did in the 4 hours after one touch. */
function what(d, e) {
  const b0 = Math.floor(e.t / BAR) + 1, bEnd = Math.min(Math.floor((e.t + WIN) / BAR), d.c.length - 1);
  const b1h = Math.min(Math.floor((e.t + 60) / BAR), d.c.length - 1);
  if (b0 > bEnd) return null;
  const up = e.thr > e.lv ? 1 : -1;                      // the way price was travelling into the line
  const thr = e.thr * 1000, rej = e.rej * 1000, lv = e.lv * 1000;
  let hi = -Infinity, lo = Infinity, at1h = null, atEnd = null, hitT = null, hitR = null, seen = 0;
  for (let i = b0; i <= bEnd; i++) {
    const H = d.h[i], L = d.l[i], Cl = d.c[i];
    if (H == null || L == null) continue;                // a missing bar carries no information
    seen++;
    if (H > hi) hi = H;
    if (L < lo) lo = L;
    if (hitT == null && (up > 0 ? H >= thr : L <= thr)) hitT = i;
    if (hitR == null && (up > 0 ? L <= rej : H >= rej)) hitR = i;
    if (Cl != null) { atEnd = Cl; if (i <= b1h) at1h = Cl; }
  }
  if (!seen || atEnd == null) return null;
  const wentOn = up > 0 ? (hi - lv) : (lv - lo);         // in the travel direction
  const turned = up > 0 ? (lv - lo) : (hi - lv);         // back the other way
  const first = hitT != null && hitR != null ? (hitT <= hitR ? 'through' : 'rejected') : hitT != null ? 'through' : hitR != null ? 'rejected' : 'neither';
  const mins = first === 'neither' ? null : (Math.min(hitT ?? 1e9, hitR ?? 1e9) * BAR - e.t);
  return {
    wentOn: wentOn / 1000, turned: turned / 1000,        // back to % of the open
    net1h: at1h == null ? null : up * (at1h - lv) / 1000,
    net4h: up * (atEnd - lv) / 1000,
    out: first, mins,
    // the session's data stops at 22:00, so a late touch never gets its full 4 hours. Those rows are biased toward
    // "neither" and their resolution times are biased short, because only the quick ones are seen.
    truncated: Math.floor((e.t + WIN) / BAR) > d.c.length - 1,
  };
}

const cell = () => ({ n: 0, cut: 0, said: [0, 0, 0], out: { through: 0, rejected: 0, neither: 0 }, on: [], back: [], net: [], mins: [] });
function add(c, e, w, scale) {
  c.n++;
  if (w.truncated) c.cut++;
  for (let k = 0; k < 3; k++) c.said[k] += e.p[k] / 1000;
  c.out[w.out]++;
  c.on.push(w.wentOn / scale); c.back.push(w.turned / scale); c.net.push(w.net4h / scale);
  if (w.mins != null) c.mins.push(w.mins);
}
function fin(c) {
  if (!c.n) return null;
  const pc = k => Math.round(1000 * c.out[k] / c.n) / 10;
  return {
    n: c.n,
    truncated_pct: Math.round(1000 * c.cut / c.n) / 10,
    said_pct: c.said.map(v => Math.round(1000 * v / c.n) / 10),
    happened_pct: { through: pc('through'), rejected: pc('rejected'), neither: pc('neither') },
    went_on: { p25: r3(q(c.on, .25)), median: r3(q(c.on, .5)), p75: r3(q(c.on, .75)), p90: r3(q(c.on, .9)) },
    turned_back: { p25: r3(q(c.back, .25)), median: r3(q(c.back, .5)), p75: r3(q(c.back, .75)), p90: r3(q(c.back, .9)) },
    net_4h: { p25: r3(q(c.net, .25)), median: r3(q(c.net, .5)), p75: r3(q(c.net, .75)) },
    minutes_to_resolve: c.mins.length ? { median: q(c.mins, .5), p75: q(c.mins, .75) } : null,
  };
}

const NEITHER_BANDS = [[0, 40], [40, 55], [55, 70], [70, 85], [85, 101]];
const LEAN_BANDS = [[0, 10], [10, 20], [20, 30], [30, 45], [45, 101]];
const res = { built: new Date().toISOString(), window_min: WIN,
  note: 'What price did after each vol-line touch, by what the engine said. Distances are in DAY-RANGE UNITS (the '
      + "day's own forecast high-low width) unless a key says pct. No entry, no stop, no cost: this is price action, "
      + 'not a trade.', markets: {} };

for (const MK of MARKETS) {
  const re = new RegExp('^' + MK + '_20\\d\\d\\.json$');
  const B = { line: {}, hour: {}, touch: {}, neither: {}, lean: {}, both_low: cell(), all: cell() };
  let evN = 0, used = 0;
  for (const f of fs.readdirSync(SRC).filter(x => re.test(x)).sort()) {
    const J = JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8'));
    for (const d of Object.values(J.days)) {
      const scale = d.lines?.hl_p50;                     // the day's own expected range, as the unit
      if (!(scale > 0)) continue;
      for (const e of (d.ev || [])) {
        if (e.kind !== 'level' || !Array.isArray(e.p)) continue;
        evN++;
        const w = what(d, e);
        if (!w) continue;
        used++;
        add(B.all, e, w, scale);
        add(B.line[e.line] ??= cell(), e, w, scale);
        add(B.hour[String(Math.floor(e.t / 60)).padStart(2, '0')] ??= cell(), e, w, scale);
        add(B.touch[Math.min(e.n, 4)] ??= cell(), e, w, scale);
        const nb = NEITHER_BANDS.findIndex(([a, b]) => e.p[2] / 10 >= a && e.p[2] / 10 < b);
        if (nb >= 0) add(B.neither[NEITHER_BANDS[nb].join('-')] ??= cell(), e, w, scale);
        const lean = Math.max(e.p[0], e.p[1]) / 10;
        const lb = LEAN_BANDS.findIndex(([a, b]) => lean >= a && lean < b);
        if (lb >= 0) add(B.lean[LEAN_BANDS[lb].join('-')] ??= cell(), e, w, scale);
        if (e.p[0] <= 60 && e.p[1] <= 60) add(B.both_low, e, w, scale);   // the "3% and 5%" case
      }
    }
  }
  const pack = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fin(v)]).filter(([, v]) => v));
  res.markets[MK] = { events: evN, measured: used, all: fin(B.all),
    by_line: pack(B.line), by_hour: pack(B.hour),
    by_touch: Object.fromEntries(Object.entries(B.touch).map(([k, v]) => [k === '4' ? '4+' : k, fin(v)])),
    by_neither_band: pack(B.neither), by_lean_band: pack(B.lean),
    both_readings_under_6pct: fin(B.both_low) };
  const a = res.markets[MK].all;
  console.log(MK.padEnd(7), 'touches', String(used).padStart(6), '| went on (median, day-ranges)', a.went_on.median,
    '| turned back', a.turned_back.median, '| neither', a.happened_pct.neither + '%');
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'atlas.json'), JSON.stringify(res, null, 1));
console.log('\nwrote', path.join(OUT, 'atlas.json'));
