// js/oiHeadlineWalls.test.mjs: the headline call wall / put wall of a book, and the distance scale it is searched within (owner, 2026-12-29).
//   node js/oiHeadlineWalls.test.mjs
import { headlineWalls, reachRef, oiRefMove, WALL_REACH } from './oi.js';

let fails = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  → ' + e : ''}`); if (!c) fails++; };
const top = (ks, ois, n = 3) => ks.map((k, i) => ({ strike: k, oi: ois[i] })).filter(w => w.oi > 0).sort((a, b) => b.oi - a.oi).slice(0, n);

// price 100. calls: a 20-lot strike just above the price, the real wall at 102 (900), a tail hedge at 115 (5,000). puts: mirror image.
const K = [85, 96, 98, 99.5, 100.5, 102, 104, 115];
const C = [0, 0, 0, 0, 20, 900, 300, 5000];
const P = [6000, 250, 800, 30, 0, 0, 0, 0];
const run = o => headlineWalls(K, C, P, 100, top(K, C), top(K, P), o);

const old = { cw: top(K, C, 8).filter(w => w.strike >= 100).sort((a, b) => a.strike - b.strike)[0], pw: top(K, P, 8).filter(w => w.strike <= 100).sort((a, b) => b.strike - a.strike)[0] };
ok('the old rule (nearest of the top N) picked the 20-lot and 30-lot strikes beside the price', old.cw.oi === 20 && old.pw.oi === 30);
const r = run({ reach: 5 });
ok('call wall: the biggest call strike above the price within reach', r.cw.strike === 102 && r.cw.oi === 900, JSON.stringify(r.cw));
ok('put wall: the biggest put strike below the price within reach', r.pw.strike === 98 && r.pw.oi === 800, JSON.stringify(r.pw));
ok('the tail hedges 15% away are not the headline', r.cw.strike !== 115 && r.pw.strike !== 85 && !r.cw.far);
const lists = { c: top(K, C, 1), p: top(K, P, 1) };   // top-1 lists hold only the tail strikes
const r2 = headlineWalls(K, C, P, 100, lists.c, lists.p, { reach: 5 });
ok('a headline wall that was not in the top-N list is added to it, so readers that look it up find it', lists.c.some(w => w.strike === 102 && w.headline) && r2.cw.strike === 102);
const far = run({ reach: 0.2 });
ok('nothing within reach: the biggest on that side anywhere, marked far', far.cw.strike === 115 && far.cw.far === true && far.pw.strike === 85 && far.pw.far === true);
const none = run({});
ok('no reach given: the biggest on that side', none.cw.strike === 115 && none.pw.strike === 85 && !none.cw.far);
ok('a wall is never on the wrong side of the price', [r, far, none].every(x => x.cw.strike >= 100 && x.pw.strike <= 100));
ok('no strike on that side: the biggest anywhere, as before', headlineWalls([90, 95], [10, 40], [5, 5], 100, top([90, 95], [10, 40]), top([90, 95], [5, 5]), { reach: 3 }).cw.strike === 95);
ok('reachRef: the yardstick is the biggest strike within reach, not the tail', reachRef(K, C, 100, 5, 5000) === 900 && reachRef(K, C, 100, null, 5000) === 5000 && reachRef(K, C, 100, 0.1, 5000) === 5000);
ok('WALL_REACH is the 2.5 that marks a level far', WALL_REACH === 2.5);

// the distance scale: a good straddle first; then the captured implied vol of the nearest expiry; the flat guess last
const ts = { points: [{ dte: 2, iv: 9 }, { dte: 10, iv: 7 }, { dte: 40, iv: 8 }] };
const jpy = oiRefMove({ spot: 162.7, dte: 10, ivTermStructure: ts, expectedMove: { move: 0.003 } }, 'USD/JPY');   // an inverted pair never uses the straddle
ok('USD/JPY: the captured 7% vol, not the flat 12%', jpy.source === 'term-structure' && Math.abs(jpy.move - 162.7 * 0.07 * Math.sqrt(10 / 365)) < 1e-9, JSON.stringify(jpy));
ok('no captured vol: the flat guess, as before', oiRefMove({ spot: 162.7, dte: 10 }, 'USD/JPY').source === 'flat-vol');
ok('a usable straddle still comes first', oiRefMove({ spot: 1.0666, dte: 10, ivTermStructure: ts, expectedMove: { move: 0.0102 } }, 'EUR/USD').source === 'implied');

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
