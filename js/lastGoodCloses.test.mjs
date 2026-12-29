// node --test js/lastGoodCloses.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeCloses, usableStored, nextAskAt, FRESH_MS, RETRY_MS } from './lastGoodCloses.js';
const v = (date, value) => ({ date, value }), now = Date.parse('2026-12-29T20:30:00Z');

test('a download that failed leaves the held close in place', () => {
  assert.deepEqual(mergeCloses({ VIX: v('2026-12-28', 15.43), VXN: v('2026-12-28', 21.02) }, { VXN: v('2026-12-29', 20.5) }), { VIX: v('2026-12-28', 15.43), VXN: v('2026-12-29', 20.5) });
  assert.deepEqual(mergeCloses({ VIX: v('2026-12-28', 15.43) }, { VIX: null }), { VIX: v('2026-12-28', 15.43) });
});
test('an older or malformed answer never replaces a held close', () => {
  const held = { VIX: v('2026-12-28', 15.43) };
  for (const bad of [v('2026-12-24', 14.82), v('2026-12-29', NaN), v('2026-12-29', 0), v('12/29/2026', 15)]) assert.deepEqual(mergeCloses(held, { VIX: bad }), held);
});
test('the stored copy after a restart: well-formed and under a week old only', () => {
  assert.deepEqual(usableStored(JSON.stringify({ VIX: v('2026-12-28', 15.43), VXN: v('2026-12-10', 20), GVZ: { value: 26 } }), now), { VIX: v('2026-12-28', 15.43) });
  assert.deepEqual(usableStored('not json', now), {}); assert.deepEqual(usableStored(null, now), {});
});
test('a gap is asked again in five minutes, a full answer in six hours', () => {
  assert.equal(nextAskAt(now, false) - now, RETRY_MS); assert.equal(nextAskAt(now, true) - now, FRESH_MS);
});
