/**
 * clock-line-trade-eurusd-2y (EXPLORATORY, not pre-registered): the owner's screenshot rule on EURUSD, last two years.
 * The trade code is scripts/clock-line-trade/run.mjs (bracket + setups) copied unchanged, with three additions:
 * the window is a command-line argument, the worst point of each trade (MAE in R) is kept for the prop simulator,
 * and a coin-flip twin (random side, same days, same bracket) is written beside each trade.
 *
 *   node scripts/clock-line-trade-eurusd-2y/trades.mjs [FROM] [TO] [MARKET]
 *
 * Rule (screenshot): 15:00 London, price above the Close+ p50 (OC50 high) -> sell, below Close- p50 (OC50 low) -> buy;
 * stop 0.5 x that day's OC50 distance; target 1.5R; flat 20:55; one trade a day.
 * Bars: replay_levels 5-minute c/h/l from minute bars (u1_levels.py), cumulative move from the open in 0.001% of the open.
 * Entry is the 15:00 close (the decision bar's close); a bar holding stop and target counts as a stop.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PAIR_COST_PCT } from '../../js/perLineStrategy.js';

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* best effort */ }

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SURF = path.join(ROOT, 'analysis', 'output', 'vol-term-structure-surface', 'replay_levels');
const [FROM = '2024-12-02', TO = '2026-12-31', M = 'EURUSD'] = process.argv.slice(2);
const OUT = path.join(ROOT, 'analysis', 'output', 'clock-line-trade-eurusd-2y');
const LAST = 250, STOP_F = 0.5, TP_R = 1.5, T = 15, SEED = 20261221;

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const days = [];
for (let y = 2020; y <= 2026; y++) {
  const f = path.join(SURF, `${M}_${y}.json`);
  if (!fs.existsSync(f)) continue;
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [date, s] of Object.entries(j.days)) if (date >= FROM && date <= TO) days.push({ date, ...s });
}
days.sort((a, b) => (a.date < b.date ? -1 : 1));

/** run.mjs bracket(), plus the worst point reached against the trade (in R, <= 0). */
function bracket(day, e, sign, S) {
  const p0 = day.c[e], stop = p0 - sign * S, tgt = p0 + sign * TP_R * S;
  let lastC = p0, worst = 0;
  for (let i = e + 1; i <= LAST && i < day.c.length; i++) {
    const h = day.h[i], l = day.l[i], c = day.c[i];
    if (h == null || l == null || c == null) continue;
    const adverse = sign > 0 ? (l - p0) / S : (p0 - h) / S;
    worst = Math.min(worst, Math.max(adverse, -1));
    const hitS = sign > 0 ? l <= stop : h >= stop, hitT = sign > 0 ? h >= tgt : l <= tgt;
    if (hitS) return { r: -1, out: 'stop', worst: -1 };
    if (hitT) return { r: TP_R, out: 'target', worst };
    lastC = c;
  }
  return { r: sign * (lastC - p0) / S, out: 'time', worst };
}

const cost = PAIR_COST_PCT[M.toLowerCase()] * 1000, e = T * 12 - 1, rand = rng(SEED);
const rows = [];
let traded = 0, noBar = 0;
for (const d of days) {
  const c = d.c[e];
  if (c == null) { noBar++; continue; }
  const up = d.lines.cup_p50 * 1000, dn = d.lines.cdn_p50 * 1000;
  const side = c > up ? 1 : c < -dn ? -1 : 0;
  if (!side) { rows.push({ date: d.date, trade: 0 }); continue; }
  const S = STOP_F * (side > 0 ? d.lines.cup_p50 : d.lines.cdn_p50) * 1000;
  const fade = bracket(d, e, -side, S);
  const coin = bracket(d, e, rand() < 0.5 ? 1 : -1, S);
  const follow = bracket(d, e, side, S);
  traded++;
  rows.push({ date: d.date, trade: 1, dir: side > 0 ? 'sell' : 'buy', stopPct: S / 1000, costR: cost / S,
    r: fade.r, out: fade.out, worst: fade.worst, coinR: coin.r, coinWorst: coin.worst, folR: follow.r, folWorst: follow.worst });
}
fs.mkdirSync(OUT, { recursive: true });
const tag = `${M}_${FROM}_${TO}`.replace(/-/g, '');
const head = 'date,trade,dir,stop_pct,cost_r,gross_r,net_r,outcome,worst_r,coin_gross_r,coin_net_r,coin_worst_r,follow_gross_r,follow_worst_r';
const lines = rows.map(x => x.trade
  ? [x.date, 1, x.dir, x.stopPct.toFixed(5), x.costR.toFixed(4), x.r.toFixed(4), (x.r - x.costR).toFixed(4), x.out,
    x.worst.toFixed(4), x.coinR.toFixed(4), (x.coinR - x.costR).toFixed(4), x.coinWorst.toFixed(4), x.folR.toFixed(4), x.folWorst.toFixed(4)].join(',')
  : [x.date, 0, '', '', '', '', '', '', '', '', '', '', '', ''].join(','));
fs.writeFileSync(path.join(OUT, `trades_${tag}.csv`), [head, ...lines].join('\n') + '\n');
console.log(JSON.stringify({ market: M, from: days[0]?.date, to: days.at(-1)?.date, days: days.length, traded, noBar }));
