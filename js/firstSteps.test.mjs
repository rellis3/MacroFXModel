// js/firstSteps.test.mjs: node js/firstSteps.test.mjs
// The beginner sets on the Practice Lab (theory-lab/assets/first-steps.js) and Spot the Error (spot-error.js): shape, and every sum redone here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../theory-lab/assets/first-steps.js';
import '../theory-lab/assets/spot-error.js';
const D = globalThis.TL_FIRST_STEPS, P = globalThis.TL_SPOT_ERROR, root = new URL('../theory-lab/', import.meta.url);
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const d = id => D.find(x => x.id === id), p = id => P.find(x => x.id === id), near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);

t('shape: unique ids, three different choices, a reason and an idea; every lesson link is a public lesson that exists', () => {
  assert.equal(new Set(D.map(x => x.id)).size, D.length); assert.ok(D.length >= 20);
  for (const x of D) {
    assert.ok(x.q && x.why && x.idea && x.a.length === 3 && new Set(x.a).size === 3, x.id);
    if (x.l) { assert.ok(fs.existsSync(new URL(`lessons/${x.l}.html`, root)), `${x.id}: ${x.l}`); assert.doesNotMatch(x.l, /^(action|institutional)-/); }
  }
});
t('puzzles: unique ids, four lines, one bad line, a hint and a fix; the bad line is not always the same one', () => {
  assert.equal(new Set(P.map(x => x.id)).size, P.length); assert.ok(P.length >= 12);
  for (const x of P) assert.ok(x.lines.length === 4 && x.bad >= 0 && x.bad < 4 && x.hint && x.fix && x.idea && x.s, x.id);
  assert.ok(new Set(P.map(x => x.bad)).size >= 4);
});
t('plain words only: no jargon a first-timer has not been told', () => {
  for (const x of [...D, ...P]) assert.doesNotMatch(JSON.stringify(x), /\b(alpha|sharpe|sigma|variance|regime|drawdown|slippage|p-value|null|underpowered|basis points?|bp)\b/i, x.id);
});
t('first steps: the sums', () => {
  near(2000 * .01, 20); assert.equal(d('one-percent').a[0], '£20'); assert.ok(2000 * (1 - .99 ** 10) < 200);
  near(500 * 2, 1000); near(500 * .5, 250);
  near(4 * 30 - 6 * 10, 60); near(8 * 10 - 2 * 50, -20);
  near(30000 * .01, 300); near(300 / 1000, .3);
  near(100 * 1.1 * .9, 99); near((1 - 1.5) * 100, -50);
  const c = (a, b) => { let r = 1; for (let i = 0; i < b; i++) r = r * (a - i) / (i + 1); return r; }; near(1024 / (c(10, 8) + c(10, 9) + c(10, 10)), 18, .5);
});
t('spot the error: the sums', () => {
  near(5000 * .01, 50); near(50 / 50, 1); assert.equal(p('size').bad, 1);
  near(750 * 1.25, 937.5); near(1000 / 750 - 1, .333, .001);
  near(60 * 20 - 40 * 40, -400);
  near((1.0850 - 1.0820) / .0001, 30, 1e-6); near(30 * 2, 60); near(30 * 10, 300);
  near(1000 * 1.5 * .5, 750);
  near((2 - 1.5) * 200, 100); near(1.5 * 200, 300);
  near(3 / 150, .02); near(.5 ** 3, .125);
  near(102 - 100 - 3, -1);
  near(50 / 800, .0625); near(50 / 1000, .05);
  near(1.04 / 1.06 - 1, -.019, .001);
});
console.log(n + ' passed');
