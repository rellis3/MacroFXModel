// oi-zero-one-dte-levels, stage 3: replay each market-day's M1 bars at every site, placebo and placebo-of-placebo line, and write one event row per line.
// The touch rule is the registered one (js/srZones.js zoneTouchState, k = 0.25): armed by a close 0.25 sigma away, touched at the line, held = 0.25 sigma
// back before 0.25 sigma through; the touch bar can only resolve as a break; a bar that does both is chop. This file keeps its own copy of the loop so it
// can also say WHEN each touch happened (the live function does not), and checks every line against the live function: a mismatch stops the run.
//   node scripts/oi-zero-one-dte-levels/score.mjs <levels.jsonl> <m1Dir> <events.jsonl>
import fs from 'node:fs';
import path from 'node:path';
import { zoneTouchState, READ_K } from '../../js/srZones.js';

const [levelsFile, m1Dir, outFile] = process.argv.slice(2);
const PLACEBO = [-0.5, -0.25, 0.25, 0.5], CLEAR = 0.10, NEAR = 0.10;
const _ld = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
const _lh = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' });
const m1 = new Map();
const bars = (sk, date, sinceMs) => {
  if (!m1.has(sk)) { const f = path.join(m1Dir, sk.replace(/[^A-Za-z0-9]/g, '_') + '.json'); m1.set(sk, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}); }
  // the capture is ~06:45 London and the window ends 22:00 London of the same date, so the bars all sit in that UTC day
  return (m1.get(sk)[date] || []).filter(b => b[0] * 1000 >= sinceMs && _ld.format(b[0] * 1000) === date && +_lh.format(b[0] * 1000) < 22)
    .map(b => ({ time: b[0], high: b[1], low: b[2], close: b[3] }));
};
// one line: every touch with its time and result ('H' held, 'B' broke, '?' both on one bar, 'P' still open at the end)
function replay(bs, p, sigma) {
  const d = READ_K * sigma, out = [];
  let armed = null, pend = null, cur = null, near = 0;
  for (const b of bs) {
    if (Math.abs(b.close - p) <= NEAR * sigma) near++;
    if (pend) {
      const back = pend === 'above' ? b.high >= p + d : b.low <= p - d, thru = pend === 'above' ? b.low <= p - d : b.high >= p + d;
      if (back || thru) { cur.res = back && thru ? '?' : thru ? 'B' : 'H'; cur.tRes = b.time; pend = null; }
    } else if (armed) {
      const touch = armed === 'above' ? b.low <= p : b.high >= p;
      if (touch) { cur = { t: b.time, from: armed, res: 'P', tRes: null }; out.push(cur); pend = armed; armed = null;
        if (pend === 'above' ? b.low <= p - d : b.high >= p + d) { cur.res = 'B'; cur.tRes = b.time; pend = null; } }
    }
    if (!pend) { if (b.close >= p + d) armed = 'above'; else if (b.close <= p - d) armed = 'below'; }
  }
  return { touches: out, nearShare: bs.length ? near / bs.length : null };
}
const out = fs.createWriteStream(outFile);
const log = { rows: 0, lines: 0, noBars: 0, thinBars: 0, mismatch: 0 };
for (const ln of fs.readFileSync(levelsFile, 'utf8').split('\n').filter(Boolean)) {
  const r = JSON.parse(ln), bs = bars(r.sk, r.date, r.savedAtMs);
  if (!bs.length) { log.noBars++; continue; }
  if (bs.length < 300) { log.thinBars++; continue; }   // under 5 hours of bars after the capture: a holiday stub, left out and counted
  log.rows++;
  const emit = (set, site, i, kind, u, price, parentU = null) => {
    const { touches, nearShare } = replay(bs, price, r.sigma);
    const live = zoneTouchState(bs, price, price, r.sigma);   // the registered rule, as the site runs it
    const mine = touches.filter(t => t.res !== 'P').map(t => t.res).join('');
    if (live.seq !== mine || live.touches !== touches.length) { log.mismatch++; throw new Error(`replay differs from zoneTouchState: ${r.date} ${r.sk} ${price} ${live.seq} vs ${mine}`); }
    log.lines++;
    out.write(JSON.stringify({ date: r.date, sk: r.sk, cls: r.cls, gamma: r.gamma, set, site: i, types: site.types, oi: site.oi, kind, u, parentU, price,
      dist: (price - r.spot) / r.sigma, n: touches.length, seq: touches.map(t => t.res).join(''), first: touches[0]?.res ?? null, tFirst: touches[0]?.t ?? null, from: touches[0]?.from ?? null,
      beforeCut: touches[0] && r.cut0Ms ? touches[0].t * 1000 < r.cut0Ms : null, nearShare, nBars: bs.length }) + '\n');
  };
  const clear = [...new Set(Object.values(r.sets).flatMap(S => S.map(x => x.price)))];   // every real site of the market-day, whichever set (A1)
  for (const [set, sites] of Object.entries(r.sets)) {
    sites.forEach((s, i) => {
      emit(set, s, i, 'real', 0, s.price);
      for (const q of s.placebo) {
        emit(set, s, i, 'placebo', q.u, q.price);
        // the control: the placebo line treated as if it were a level, against ITS own shifted lines (kept clear of every real site, as placebos are)
        if (set === 'main') for (const u2 of PLACEBO) { const p2 = q.price + u2 * r.sigma; if (clear.every(x => Math.abs(p2 - x) > CLEAR * r.sigma)) emit(set, s, i, 'placebo2', u2, p2, q.u); }
      }
    });
  }
}
out.end();
console.log(JSON.stringify(log));
