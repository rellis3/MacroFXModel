// node js/terminal/oiFlowCore.test.mjs
import assert from 'node:assert/strict';
import * as F from './oiFlowCore.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const t0 = Date.parse('2026-12-22T14:00:00Z'), t = [0, 15, 30, 90].map(m => t0 + m * 6e4);
const d = F.withClock({ t, px: [7300, 7290, 7280, 7285], contracts: [
  { K: 7300, cp: 'C', from: 0, n: [100, 100, 100, 100], g: [10, 8, 6, 12] },
  { K: 7300, cp: 'P', from: 0, n: [50, 70, 90, 90], g: [10, 8, 6, 12] },
  { K: 7260, cp: 'P', from: 1, n: [null, 40, 60, 60], g: [null, 5, 9, 7] }] });
ok(F.indexAt(d.s, d.s[1] + 5) === 1 && F.indexAt(d.s, d.s[0] - 1) === -1 && F.indexAt(d.s) === 3, 'only captures up to the clock');
ok(F.baseIndex(d.s, 3, 60) === 2 && F.baseIndex(d.s, 3, 0) === 0 && F.baseIndex(d.s, 1, 60) === 0, 'the starting capture');
for (const c of d.contracts) for (const [b, i] of [[0, 1], [0, 3], [1, 2], [2, 3]]) if (i >= c.from) {
  const x = F.split(c, b, i), was = b >= c.from ? c.n[b] * c.g[b] : 0;
  ok(Math.abs(x.price + x.trade + x.enter - (x.size - was)) < 1e-9, 'price + trading + first recorded = the change, exactly');
}
ok(F.split(d.contracts[0], 0, 3).trade === 0 && F.split(d.contracts[0], 0, 3).price === 200, 'nobody traded: the whole rise is price');
const r = F.strikes(d, 0, 3);
ok(r.length === 2 && r[0].K === 7260 && r[0].late && !r[1].late, 'a strike first recorded later is marked');
ok(F.strikes(d, 0, 0).length === 1, 'a strike not yet recorded at the clock is not shown');
const m = F.movers(r); ok(m[0].K === 7300 && m[0].cp === 'P' && m[0].change === 580 && m[0].trade === 480 && m[0].price === 100, 'movers');
ok(/new trading/.test(F.readOf(r, String)) && !/\b(buy|sell|long|short|will)\b/i.test(F.readOf(r, String)), 'the sentence describes only');
const l = F.strikeLine(d, 7300, 0, 3); ok(l[3].size === 2280 && l[3].still === 1800, 'the line had nobody traded');
ok(F.strikeLine(d, 7260, 0, 1)[0].size === null, 'no line before it was recorded');
const b = F.balance(d, 2); ok(b.length === 3 && b[0].bal > 0 && b[2].bal < 0, 'calls against puts, up to the clock');
ok(F.runs(b.concat(F.balance(d, 3)[3])).length === 2 && F.holes(d.s).length === 1, 'a hole in the captures is a hole in the line');
ok(F.money(5.83e9) === '$5.83bn' && F.signed(-2.1e6) === '−$2.1m', 'money');
ok(F.inView(r, d.px, 7285).length === 2, 'strikes in view');
console.log(`oiFlowCore: ${n} checks OK`);
