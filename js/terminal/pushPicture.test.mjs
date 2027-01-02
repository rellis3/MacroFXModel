import test from 'node:test'; import assert from 'node:assert/strict';
import { pushRows, pushHtml, exampleSay, COLS } from './pushPicture.js';
import { displayFacts, oneLine } from './todayPlain.js';
const x = o => ({ ccy: 'USD', move: 'Strong today and all week', dir: 1, facts: [{ k: 'rates', side: 1, bp: 23, span: 'month' }, { k: 'bonds', side: 1, bp: 15 }, { k: 'bank', side: 0, prob: 0.9, date: '2027-01-27' }], fitOf: { bonds: false }, offOf: { bonds: 'steps' }, prints: { n: 8, beat: 1, miss: 3, net: -2 }, ownYields: 1, head: null, heads: [], shape: { broad: true, same: ['EUR'], s: [[0, 0]], since: 0, end: 1 }, ...o });
const yen = x({ ccy: 'JPY', move: 'Flat today, firm over the week', facts: [{ k: 'rates', side: -1, bp: -14, futures: true }], sp: -1.1, oil: 4.9, fitOf: {}, offOf: {}, prints: null, ownYields: null });
test('the bars are the sentence\'s own facts: same side, bright only for what the sentence names as a reason or a possible one', () => {
  const [u, j] = pushRows([yen, x()], { USD: 2.1, JPY: -0.1 });
  assert.equal(u.ccy, 'USD'); assert.equal(u.cells.rates.solid, false, 'a month of rates is background, not a reason for today'); assert.match(u.line, /possibly helped by higher yields/); assert.equal(u.cells.bonds.solid, true, 'the line names yields as a possible reason'); assert.equal(u.cells.data.side, -1); assert.equal(u.cells.data.say, 'worse than expected'); assert.match(u.cells.data.fig, /1 of its newest figures beat forecasts, 3 missed/); assert.equal(u.cells.bonds.say, 'up'); assert.equal(u.cells.bonds.fig, '+0.15 points'); assert.equal(j.cells.goods.say, 'oil up'); assert.equal(j.cells.rates.say, 'falling behind the US');
  assert.equal(exampleSay([u, j]), 'How to read a row: the dollar is up today. For it, bond yields point up (green), but its economy points down (red).'); assert.equal(exampleSay([j]), '');
  assert.equal(u.line, oneLine(x())); for (const f of displayFacts(x())) if (f.k === 'bonds') assert.equal(u.cells.bonds.side, f.side);
  assert.equal(j.cells.shares.side, 1); assert.equal(j.cells.goods.side, -1); assert.ok(Object.values(j.cells).every(c => !c.solid), 'nothing explains a currency that is flat today');
});
test('a figure that is not held is a dash, never a bar, and nothing unsafe is printed', () => {
  const r = pushRows([x({ facts: [{ k: 'rates', side: 0, none: true }], prints: null })], { USD: 1 }); assert.deepEqual(r[0].cells, {});
  const h = pushHtml(r, { pick: 'USD' }); assert.equal((h.match(/class="psh-0"/g) ?? []).length, COLS.length); assert.doesNotMatch(h, /undefined|NaN|null/); assert.match(h, /data-ccy-story-pick="USD" aria-pressed="true"/); assert.equal(pushHtml([]), '');
});
test('the one-look rows: one bar a currency, strongest first, the reason in a few words, and no reason for one that hardly moved', () => {
  const h = pushHtml(pushRows([yen, x()], { USD: 2.1, JPY: -0.1 })), q = h.match(/<button type="button" class="psq[\s\S]*?<\/button>/g); assert.equal(q.length, 2);
  assert.match(q[0], /USD[\s\S]*up a lot[\s\S]*psq-w">Possibly helped by higher yields/); assert.match(q[1], /JPY[\s\S]*hardly moved/); assert.doesNotMatch(q[1], /psq-w/); assert.match(h, /data-keep="pshall"/);
});
test('a currency with no strength held is left out', () => { assert.equal(pushRows([x()], {}).length, 0); });
