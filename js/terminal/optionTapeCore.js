// js/terminal/optionTapeCore.js: the PURE half of "Order flow, minute by minute" on the Options tab (js/terminal/optionTapeView.js). No DOM, no fetch.
//
// Owner 2026-12-31, from two gamma videos: show the options trading build through the day, buyers against sellers, and the strikes where it piles up.
// Input: the one-minute index options capture (scripts/ibkr-fop-capture/minute.py, /api/fop-intraday?view=minute): the options expiring that day, the strikes
// nearest the price (S&P 17, five points apart; Nasdaq 13, on the 25s). Four facts decide what may be said from it:
//  - the feed is delayed by exactly ten minutes (fitted on 29 and 30 Dec 2026), so every time here is the recording's stamp less DELAY_MS;
//  - size = contracts x the feed's gamma. "Traded" counts today's trades, "all" adds the contracts held at the start of the day. Both are the most it could be;
//  - bought / sold is an ESTIMATE (last price at the ask, or at the bid); the rest is unknown and is never shared out between them;
//  - a strike is only recorded while it is near the price, so a size is null (not zero) outside that time.
// It describes trading. It never says where price goes: analysis/output/es-outgrowing-strike/RESULTS.md.
/** The markets recorded every minute: first day, dollars a point, the future's name. */
export const MARKETS = { ES: { name: 'S&P 500', first: '2026-12-29', mult: 50, strikes: 17 }, NQ: { name: 'Nasdaq 100', first: '2027-01-04', mult: 20, strikes: 13 } };
export const DELAY_MS = 10 * 60e3, OPEN = 9 * 60 + 30, CLOSE = 16 * 60, LOOK = 30, HOLE_MIN = 3;
const GROW_MIN = 0.2;
const nyF = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const ldF = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const nyClock = ms => nyF.format(ms), ldClock = ms => ldF.format(ms);
export const nyMin = ms => { const [a, b] = nyClock(ms).split(':'); return +a * 60 + +b; };
export const nyDate = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(ms);

/** Weekdays from the first recorded day to `last`, newest first. A holiday stays in: the panel says nothing was recorded. */
export function daysTo(last, first = MARKETS.ES.first) {
  const out = [], end = Date.parse(`${first}T12:00:00Z`);
  for (let t = Date.parse(`${last}T12:00:00Z`); t >= end; t -= 864e5) { const d = new Date(t); if (d.getUTCDay() % 6) out.push(d.toISOString().slice(0, 10)); }
  return out;
}

const side = n => ({ size: new Array(n).fill(null), unit: new Array(n).fill(null), cum: new Array(n).fill(0), buy: new Array(n).fill(0), sell: new Array(n).fill(0), unk: new Array(n).fill(0), vol: 0, oi: 0, g: 0, gi: -99, b: 0, s: 0, u: 0 });

/** minutes: [{ t, spot, rows: [[id, bid, ask, last, volume, oi, iv, gamma, buy, sell, unknown]] }] -> the day, or null when nothing in market hours was kept. */
export function buildTape(minutes, { basis = 'traded', mult = MARKETS.ES.mult } = {}) {
  const xs = (minutes ?? []).map(m => ({ ms: Date.parse(m.t) - DELAY_MS, px: +m.spot, rows: m.rows ?? [] })).filter(m => Number.isFinite(m.ms) && m.px > 0 && m.rows.length)
    .filter(m => { const c = nyMin(m.ms); return c >= OPEN && c < CLOSE; }).sort((a, b) => a.ms - b.ms);
  if (!xs.length) return null;
  const n = xs.length, by = new Map();
  xs.forEach((x, i) => {
    for (const r of x.rows) {
      const id = String(r[0]), cp = id.at(-9), K = +id.slice(-8) / 1000; if (!(K > 0) || (cp !== 'C' && cp !== 'P')) continue;
      let k = by.get(K); if (!k) by.set(K, k = { K, C: side(n), P: side(n) });
      const s = k[cp];
      s.vol = Math.max(s.vol, +r[4] || 0); s.oi = Math.max(s.oi, +r[5] || 0);   // both only ever grow in a day: a dip is the feed dropping a field
      if (+r[7] > 0) { s.g = +r[7]; s.gi = i; }
      const g = i - s.gi <= 5 ? s.g : 0;                                           // a missed gamma is carried a few minutes, never longer
      s.unit[i] = g * mult * x.px * x.px * 0.01; s.cum[i] = s.vol;
      s.size[i] = (s.vol + (basis === 'all' ? s.oi : 0)) * s.unit[i];
      s.b += +r[8] || 0; s.s += +r[9] || 0; s.u += +r[10] || 0;
    }
    for (const k of by.values()) for (const cp of 'CP') { const s = k[cp]; s.buy[i] = s.b; s.sell[i] = s.s; s.unk[i] = s.u; }
  });
  const strikes = [...by.values()].sort((a, b) => a.K - b.K);
  const line = (cp, f) => xs.map((_, i) => strikes.reduce((a, k) => a + (k[cp][f][i] ?? 0), 0));
  const uc = line('C', 'unk'), up = line('P', 'unk');
  return { n, t: xs.map(x => x.ms), px: xs.map(x => x.px), strikes, basis, calls: line('C', 'size'), puts: line('P', 'size'),
    buyC: line('C', 'buy'), sellC: line('C', 'sell'), buyP: line('P', 'buy'), sellP: line('P', 'sell'), unk: uc.map((v, i) => v + up[i]) };
}

/** The strike holding the most of one side at minute i: { K, size } or null. */
export function biggest(d, cp, i) { let b = null; for (const k of d.strikes) { const v = k[cp].size[i]; if (v > 0 && (!b || v > b.size)) b = { K: k.K, size: v }; } return b; }

/** The last minute at least `mins` before i, or -1. */
export function back(d, i, mins = LOOK) { for (let k = i; k >= 0; k--) if (d.t[i] - d.t[k] >= mins * 60e3) return k; return -1; }

/** Strikes beyond the biggest one (puts: below it, calls: above it) growing faster than it over the last LOOK minutes, and already a fifth of its size. Largest first, two at most. */
export function outgrowing(d, cp, i, max = 2) {
  const top = biggest(d, cp, i), j = back(d, i); if (!top || j < 0) return [];
  const w = d.strikes.find(k => k.K === top.K)[cp].size; if (!(w[j] > 0)) return [];
  const base = w[i] / w[j], out = [];
  for (const k of d.strikes) {
    const a = k[cp].size[j], b = k[cp].size[i];
    if ((cp === 'P' ? k.K < top.K : k.K > top.K) && a > 0 && b >= GROW_MIN * top.size && b > a && b / a > base) out.push({ K: k.K, size: b, times: b / a });
  }
  return out.sort((a, b) => b.size - a.size).slice(0, max);
}

/** Which side is bigger at minute i, by how much, and since when it has been at least double without a break. */
export function lead(d, i) {
  const c = d.calls[i], p = d.puts[i]; if (!(c > 0) || !(p > 0)) return null;
  const who = p >= c ? 'puts' : 'calls', times = Math.max(p / c, c / p), dbl = k => (who === 'puts' ? d.puts[k] >= 2 * d.calls[k] : d.calls[k] >= 2 * d.puts[k]);
  let since = null; if (times >= 2) { let k = i; while (k > 0 && dbl(k - 1)) k--; since = d.t[k]; }
  return { who, times, since };
}

/** Contracts bought less sold so far, calls and puts, and how much of the trading could be sided. */
export function flow(d, i) {
  const known = d.buyC[i] + d.sellC[i] + d.buyP[i] + d.sellP[i], all = known + d.unk[i];
  return { calls: d.buyC[i] - d.sellC[i], puts: d.buyP[i] - d.sellP[i], known: all > 0 ? known / all : null };
}

/**
 * How one of the morning's strikes (js/optionMorning.js) has grown by minute i, in two parts that add up: the same contracts re-sized because price moved and
 * time passed, and contracts traded since the reading. Trades can close positions too, so the second part is the most it could be. Null while the strike is not recorded.
 */
export function split(d, i, cp, m) {
  const s = m && d.strikes.find(k => k.K === m.K)?.[cp], u = s?.unit[i]; if (!(u > 0)) return null;
  const held = m.oi * u, traded = Math.max(0, s.cum[i] - m.n) * u;
  return { start: m.size, now: held + traded, move: held - m.size, traded };
}

/** The strikes worth drawing: those within `pad` points of the day's path (20 on the S&P). */
export function inView(d, pad = d.px[0] * 0.0027) { const lo = Math.min(...d.px) - pad, hi = Math.max(...d.px) + pad; return d.strikes.filter(k => k.K >= lo && k.K <= hi); }
export const holes = d => d.t.slice(1).map((b, k) => ({ i: k, a: d.t[k], b })).filter(g => g.b - g.a > HOLE_MIN * 60e3);

export const money = v => (!Number.isFinite(v) ? '–' : v >= 1e9 ? `$${(v / 1e9).toFixed(2)}bn` : v >= 1e6 ? `$${Math.round(v / 1e6)}m` : `$${Math.round(v / 1e3)}k`);
export const count = v => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(Math.round(v)).toLocaleString('en-GB')}`;
export const strike = k => k.toLocaleString('en-GB', { maximumFractionDigits: 2 });
