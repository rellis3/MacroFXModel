// js/futM1.js utcBars: the futures 1-minute rows as UTC bars, continuous across a roll. node --test js/futM1.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { utcBars } from './futM1.js';

const M = 60_000, T0 = Date.UTC(2026, 10, 30, 14, 0);
test('1-minute rows become 15-minute UTC bars with the last close of each bar', () => {
  const rows = [0, 1, 14, 15, 29, 30].map((m, i) => ({ t: T0 + m * M, c: 100 + i, contract: 'ZT_12-26' }));
  assert.deepEqual(utcBars(rows), [{ time: T0 / 1000, close: 102, contract: 'ZT_12-26' }, { time: T0 / 1000 + 900, close: 104, contract: 'ZT_12-26' }, { time: T0 / 1000 + 1800, close: 105, contract: 'ZT_12-26' }]);
  assert.deepEqual(utcBars(rows, { fromMs: T0 + 15 * M, toMs: T0 + 30 * M }).map(b => b.close), [104]);
  assert.deepEqual(utcBars([{ t: T0, c: 0, contract: 'x' }]), []);
});
test('a roll is not a move: the older contract is scaled so the change over the roll bar is zero, and changes inside each contract are kept', () => {
  const rows = [{ t: T0, c: 100, contract: 'ZT_12-26' }, { t: T0 + 15 * M, c: 101, contract: 'ZT_12-26' }, { t: T0 + 30 * M, c: 111.1, contract: 'ZT_03-27' }, { t: T0 + 45 * M, c: 112.211, contract: 'ZT_03-27' }];
  const b = utcBars(rows), ch = b.slice(1).map((x, i) => +(x.close / b[i].close - 1).toFixed(6));
  assert.deepEqual(ch, [0.01, 0, 0.01]);
  assert.equal(b.at(-1).close, 112.211, 'the newest contract keeps its own prices');
});
