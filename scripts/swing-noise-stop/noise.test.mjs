// node scripts/swing-noise-stop/noise.test.mjs
import assert from 'node:assert/strict';
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-9, `${m} ${a} vs ${b}`);
import { excursion, stopped, noiseThreshold, boot, rng, row, GRID } from './noise.mjs';

// excursion: entry = the last close before entryDate; path = `hold` bars from entryDate; MAE from lows (long) / highs (short)
const bars = [{ date: '2026-01-01', o: 100, h: 100, l: 100, c: 100 }, { date: '2026-01-02', o: 100, h: 101, l: 97, c: 99 }, { date: '2026-01-05', o: 99, h: 104, l: 98, c: 103 }];
{ const x = excursion(bars, { entryDate: '2026-01-02', side: 'LONG', hold: 2 }); assert.equal(x.entry, 100); near(x.maePct, 3); near(x.finPct, 3);
  const y = excursion(bars, { entryDate: '2026-01-02', side: 'SHORT', hold: 2 }); near(y.maePct, 4); near(y.finPct, -3);
  assert.equal(excursion(bars, { entryDate: '2026-01-02', side: 'LONG', hold: 3 }), null, 'a path shorter than the hold is dropped');
  // stopped: a touch fills at the stop, a gap through it at the open, no touch = the final
  near(stopped(x, 'LONG', 2), -2); near(stopped(x, 'LONG', 5), 3);
  const gap = { entry: 100, finPct: 1, path: [{ o: 95, h: 96, l: 94, c: 95 }] }; near(stopped(gap, 'LONG', 2), -5); }

// noise threshold on synthetic trades (50 steps a day, fills at the first crossing): a random walk with no information gives no threshold (the placebo);
// trades where crossing 1.5 against starts a further fall give a threshold at or below 1.5 (touching less already makes the fall more likely)
{ const u = rng(1), norm = () => { let s = 0; for (let i = 0; i < 12; i++) s += u(); return s - 6; };
  const walk = (trend) => Array.from({ length: 1500 }, (_, i) => { let p = 0, broke = false; const fills = GRID.map(() => null);
    for (let d = 0; d < 500; d++) { p += norm() * 0.5 / Math.sqrt(50); if (trend && p <= -1.5) broke = true; if (broke) p -= 0.4 / 50;
      GRID.forEach((k, j) => { if (fills[j] == null && p <= -k) fills[j] = p; }); }
    return { date: `2000-${String(1 + Math.floor(i / 28) % 12).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}-${i}`, fin: p, fills }; });
  const rw = noiseThreshold(walk(false), { B: 300 }); assert.equal(rw.kStar, null, `random walk threshold ${rw.kStar}`);
  assert.ok(rw.table.filter(r => r.cont != null).every(r => Math.abs(r.cont) < 0.25), JSON.stringify(rw.table.map(r => r.cont)));
  const tr = noiseThreshold(walk(true), { B: 300 }); assert.ok(tr.kStar != null && tr.kStar <= 1.5, `threshold ${tr.kStar}`); assert.equal(tr.stopK, tr.kStar + 0.25);
  assert.equal(tr.table.length, GRID.length); }
// row(): fills only where the excursion reached the level, in sigma_L units
{ const x = excursion(bars, { entryDate: '2026-01-02', side: 'LONG', hold: 2 }); x.sigma[10] = 2;   // 2% daily sigma: MAE 3% = 1.5 sigma
  const r = row(x, 'LONG', 10, '2026-01-02'); near(r.fin, 1.5); assert.equal(r.fills[GRID.indexOf(1.5)], -1.5); assert.equal(r.fills[GRID.indexOf(1.75)], null); }

// boot is deterministic for a seed
{ const rows = Array.from({ length: 200 }, (_, i) => ({ date: `d${i}`, v: Math.sin(i) })); const f = ix => ix.reduce((s, i) => s + rows[i].v, 0) / ix.length;
  assert.deepEqual(boot(rows, f, { B: 200 }), boot(rows, f, { B: 200 })); }
console.log('noise ok');
