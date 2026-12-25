// js/learn/core.test.mjs: node js/learn/core.test.mjs
import assert from 'node:assert/strict';
import * as C from './core.js';
import * as FX from './fxDaily.js';
let n = 0; const t = (name, f) => { const r = f(); n++; console.log('ok', name, r ?? ''); };
const M = FX.MARKETS.map(m => C.unpack(m, FX.GAPS, FX.FIRST_DAY));
t('prices unpack to the published rates', () => {
  assert.ok(M.every(m => m.px.length === m.day.length && m.px.length > 6000 && m.px.every(x => x > 0)));
  const at = (nm, d) => { const m = M.find(x => x.name === nm); return m.px[m.day.indexOf(Date.parse(d) / 864e5)]; };
  assert.ok(Math.abs(at('EUR/USD', '2008-07-15') - 1.59) < .02); assert.ok(at('USD/JPY', '2011-10-28') < 77);
  for (const m of M) for (let i = 1; i < m.px.length; i++) assert.ok(Math.abs(Math.log(m.px[i] / m.px[i - 1])) < .2, m.name + i);
  return `${M[0].px.length} days`;
});
t('the ghost sees nothing after the day it decides', () => { const a = M[0].px.slice(), f = C.features(a, 500).x; for (let i = 501; i < 600; i++) a[i] = 9; assert.deepEqual(C.features(a, 500).x, f); });
const calls = (rule, N = 20, seed = 5) => { const u = C.rng(seed); return Array.from({ length: N }, () => { const m = M[Math.floor(u() * 8)], x = C.features(m.px, 60 + Math.floor(u() * 6000)).x; return { x, y: rule(x, u) }; }); };
t('a trend follower gets a trend-following ghost, a fader the opposite', () => {
  const g = C.fitGhost(calls(x => Math.sign(x[0]))), f = C.fitGhost(calls(x => -Math.sign(x[0])));
  const agree = (g, s) => { const c = calls(x => s * Math.sign(x[0]), 400, 9); return c.filter(k => C.ghostCall(g, k.x) === k.y).length / 400; };
  assert.ok(agree(g, 1) > .75 && agree(f, -1) > .75); return `${agree(g, 1)} ${agree(f, -1)}`;
});
t('someone who always passes gets a ghost that never trades; likeness is honest about random answers', () => {
  assert.equal(C.ghostCall(C.fitGhost(calls(() => 0)), [2, 2, 1]), 0);
  let h = 0; for (let s = 0; s < 40; s++) h += C.ghostLikeness(calls((x, u) => (u() < .5 ? 1 : -1), 20, s)).hit; assert.ok(h / 40 < 12, `${h / 40}`); return `random answers matched ${(h / 40).toFixed(1)} of 20`;
});
t('coin-flip twins lose about their costs, and random ghosts land all over the ranking', () => {
  const p = []; for (let s = 1; s <= 24; s++) { const u = C.rng(s), r = C.runGhost({ w: [u.normal(), u.normal(), u.normal()], b: 0, cut: 0 }, M, { twins: 60, seed: s }); p.push(r.pct); }
  assert.ok(Math.min(...p) < 35 && Math.max(...p) > 65, p.join()); return p.map(x => x.toFixed(0)).join(' ');
});
t('the prophet: half drop out each week, 100 are left, you among them, nobody left was told wrong', () => {
  const r = C.prophet(3); assert.deepEqual(r.counts, [6400, 3200, 1600, 800, 400, 200, 100]); assert.equal(r.out[r.you], 6); assert.equal(r.out.filter(x => x === 6).length, 100); assert.ok(C.luckyOne(64, 6) > .6 && C.luckyOne(1, 6) < .02);
});
t('the tank: one trend follower earns, a crowd of them loses it; a coin flipper earns nothing', () => {
  const av = (copies, kind) => { let s = 0, D = 0; for (let q = 0; q < 30; q++) { const st = C.tankInit(q); for (let d = 0; d < 600; d++) { s += C.tankStep(st, { trend: 0, fade: 0, coin: 0, [kind]: copies }).pnl[kind]; D++; } } return s / D; };
  const a = [1, 20, 60, 120, 250].map(c => av(c, 'trend')); assert.ok(a[0] > .12 && a[1] < a[0] && a[4] < 0, a.join()); assert.ok(av(1, 'fade') < -.1); assert.ok(Math.abs(av(1, 'coin')) < .05);
  return a.map(x => x.toFixed(3)).join(' ');
});
t('the tank: left to copy, the crowd grows until the profit is nearly gone', () => {
  const res = []; for (let q = 0; q < 10; q++) { const s = C.tankInit(q + 50); let c = 1, av = 0, e = 0, l = 0, cs = 0; for (let d = 0; d < 3000; d++) { const p = C.tankStep(s, { trend: Math.round(c) }).pnl.trend; av = av * .97 + p * .03; c = C.nextCopies(c, av); if (d < 100) e += p / 100; if (d >= 1500) { l += p / 1500; cs += c / 1500; } } res.push([l, cs, e]); }
  const m = k => res.reduce((a, b) => a + b[k], 0) / 10; assert.ok(m(0) < .09 && m(1) > 20, res.join(' | ')); return `late profit ${m(0).toFixed(3)}, copies ${m(1).toFixed(0)}`;
});
t('the wall: hedging sold options widens the range, hedging owned ones narrows it', () => {
  const rel = mode => { let k = 0, s = 0; for (let q = 0; q < 200; q++) { const r = C.wallAuto(mode, q), x = C.range(r.withYou) / C.range(r.alone); s += x / 200; k += mode === 'short' ? x > 1 : x < 1; } return [s, k]; };
  const a = rel('short'), b = rel('long'); assert.ok(a[0] > 1.15 && a[1] > 170 && b[0] < .87 && b[1] > 170, a + ' ' + b); return `${a} ${b}`;
});
t('a thousand yous: no edge loses the cost, a real edge pays, doubling up busts more', () => {
  const P = { risk: 1, after: 'same', quit: 0, edge: 'none', days: 1, perDay: 10 }, avg = p => { const r = C.thousandYous(p, 4); return [r.reduce((a, b) => a + b.end, 0) / 1000 - 100, r.filter(x => x.busted).length, r.filter(x => x.end > 100).length]; };
  const a = avg(P), b = avg({ ...P, edge: 'big' }), c = avg({ ...P, days: 60, after: 'double', risk: 2 }), d = avg({ ...P, days: 60, risk: 2 });
  assert.ok(Math.abs(a[0] + .5) < .35 && b[0] > a[0] + .5 && c[1] > d[1] + 150, [a, b, c, d].join(' | ')); return [a, b, c, d].map(x => x.map(y => y.toFixed(1))).join(' | ');
});
console.log(n + ' passed');
