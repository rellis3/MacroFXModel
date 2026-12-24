import test from 'node:test';
import assert from 'node:assert/strict';
import { readBatch, putBatch, MAX_BATCHES } from './swingMarks.js';
const id = 'abcdefgh12', good = { 'GOLD 1 newest 1796950680 1796990680': 'right', 'missed GOLD 0.5 random 1796950680 H 3683.28': 'missed', 'own EURUSD 1 newest 1796950680 L 1.1': 'own' };

test('a good submission is kept as sent', () => {
  const r = readBatch({ id, marks: good }, 5); assert.equal(r.ok, true); assert.deepEqual(r.batch.marks, good); assert.equal(r.batch.n, 3);
});
test('unreadable submissions are refused whole', () => {
  for (const b of [null, {}, { id }, { id, marks: {} }, { id, marks: [] }, { id: '../x', marks: good }, { id, marks: { ...good, junk: 'right' } }, { id, marks: { 'own GOLD 1 newest 1796950680 H 3': 'missed' } }, { id, marks: { 'GOLD 1 newest 1796950680 1796990680': '<b>' } }])
    assert.equal(readBatch(b, 1).ok, false, JSON.stringify(b));
});
test('sending again replaces that batch only, and a full store never drops an old one', () => {
  const b = (i, at) => readBatch({ id: i, marks: good }, at).batch; let s = putBatch(null, b(id, 1)).store; s = putBatch(s, b('zzzzzzzz', 2)).store; s = putBatch(s, b(id, 3)).store;
  assert.equal(s.batches.length, 2); assert.deepEqual([s.batches[1].firstAt, s.batches[1].at], [1, 3]);
  const full = { batches: Array.from({ length: MAX_BATCHES }, (_, i) => b(`batch${1000 + i}`, 1)) };
  assert.equal(putBatch(full, b(id, 1)).ok, false); assert.equal(putBatch(full, b('batch1000', 9)).ok, true);
});
