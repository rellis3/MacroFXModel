// node --test js/core/sessions.test.mjs: the one set of London session windows (js/core/sessions.js), read by the live layer and by session-refs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SESSIONS, sessionOf, sessionOfHour, londonHour, SESSION_TEXT } from './sessions.js';
import { sessionOf as liveSessionOf } from '../marketLive.js';
import { DEFS } from './sessionRefs.js';

test('the windows: Asia 00-06 (owner 2026-12-04), London 07-12, New York from 12; 06-07 is in no session', () => {
  assert.deepEqual(SESSIONS.map(s => [s.id, s.fromH, s.toH]), [['asia', 0, 6], ['london', 7, 12], ['ny', 12, 24]]);
  assert.deepEqual([0, 5, 6, 7, 11, 12, 21, 23].map(sessionOfHour), ['asia', 'asia', null, 'london', 'london', 'ny', 'ny', 'ny']);
});
test('by instant, in London wall time (GMT and BST)', () => {
  assert.equal(sessionOf(Date.parse('2026-11-23T03:00:00Z')), 'asia');
  assert.equal(sessionOf(Date.parse('2026-11-23T05:59:00Z')), 'asia');
  assert.equal(sessionOf(Date.parse('2026-11-23T06:30:00Z')), null);
  assert.equal(sessionOf(Date.parse('2026-11-23T09:00:00Z')), 'london');
  assert.equal(sessionOf(Date.parse('2026-11-23T22:30:00Z')), 'ny');
  assert.equal(sessionOf(Date.parse('2026-07-01T06:30:00Z')), 'london');   // BST: 07:30 London
  assert.equal(londonHour(Date.parse('2026-07-01T23:30:00Z')), 0);
});
test('one set: the live layer uses this very function, and every window names a session-refs definition', () => {
  assert.equal(liveSessionOf, sessionOf, 'js/marketLive.js re-exports the core function, it does not keep its own');
  for (const s of SESSIONS) assert.ok(DEFS[s.ref], `${s.ref} is a session-refs definition`);
  assert.match(DEFS.asia0006.what, /00:00-06:00 London/); assert.match(DEFS.london0712.what, /07:00-12:00/);
  assert.match(SESSION_TEXT, /Asia 00:00-06:00, London 07:00-12:00, New York 12:00-midnight; 06:00-07:00 is in no session/);
});
