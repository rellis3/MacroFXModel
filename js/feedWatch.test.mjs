import test from 'node:test'; import assert from 'node:assert/strict';
import { dueNow, emptyNow, tried, settled, withNotes } from './feedWatch.js';
const H = 3600e3, now = Date.parse('2027-01-04T10:00:00Z'), able = new Set(['boePath', 'crack']), rows = [{ id: 'boePath', state: 'stale', last: 'a', why: 'Old.' }, { id: 'crack', state: 'fresh', last: 'b', why: 'ok' }, { id: 'laptop', state: 'stale', last: 'c', why: 'Old.' }];
test('only a feed that is behind and has a job is asked again', () => assert.deepEqual(dueNow(rows, {}, able, now), ['boePath']));
test('tries spread out, and a feed that moved on starts afresh', () => {
  let t = tried({}, 'boePath', 'a', now); assert.deepEqual(dueNow(rows, t, able, now + 0.4 * H), []); assert.deepEqual(dueNow(rows, t, able, now + 0.5 * H), ['boePath']);
  t = tried(t, 'boePath', 'a', now + 0.5 * H); assert.equal(t.boePath.n, 2); assert.deepEqual(dueNow(rows, t, able, now + H), []); assert.deepEqual(dueNow(rows, t, able, now + 1.5 * H), ['boePath']);
  assert.equal(tried(t, 'boePath', 'newer', now + 2 * H).boePath.n, 1); assert.deepEqual(settled(t, [{ id: 'boePath', state: 'fresh' }]), {});
});
test('what was done, and what the pages use meanwhile, is on the line', () => {
  const w = withNotes(rows, tried({}, 'boePath', 'a', now), { boePath: 'interest rate futures of 30 Dec' });
  assert.equal(w[0].why, 'Old. Asked again at 10:00 London (1 try): the publisher has nothing newer. Meanwhile the pages use interest rate futures of 30 Dec.'); assert.equal(w[1].why, 'ok'); assert.equal(w[2].why, 'Old.');
  assert.match(withNotes(rows, tried({}, 'boePath', 'a', now, 'HTTP 503'))[0].why, /HTTP 503/);
});
test('a cache emptied by a restart is filled once the server has settled, and not hammered', () => {
  const r = [{ id: 'jgbCurve', state: 'unknown', waiting: true, bootMin: 20 }, { id: 'other', state: 'unknown', waiting: true, bootMin: 20 }], w = new Set(['jgbCurve']);
  assert.deepEqual(emptyNow(r, {}, w, now), ['jgbCurve']); assert.deepEqual(emptyNow([{ ...r[0], bootMin: 3 }], {}, w, now), []);
  const t = settled(tried({}, 'jgbCurve', null, now), r); assert.deepEqual(emptyNow(r, t, w, now + 0.3 * H), []); assert.deepEqual(emptyNow(r, t, w, now + 0.6 * H), ['jgbCurve']);
});
