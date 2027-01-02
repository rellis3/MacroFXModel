import test from 'node:test'; import assert from 'node:assert/strict';
import { nextSession, sessionOnOrAfter } from './nextSession.js';
import { sheetHtml, nextHtml } from '../terminal/morningSheetView.js';
import { daysLikeHtml, aheadOf } from '../terminal/daysLikeView.js';
const now = Date.parse('2027-01-01T20:00:00Z'), live = { open: false, date: '2026-12-31', markets: { EURUSD: { last: 1.054 } } }, board = { session: '2027-01-04', levels: { EURUSD: { hl_p50: 0.52, hl_p75: 0.67 } } }, rows = [{ ccy: 'USD', country: 'US', ms: Date.parse('2027-01-04T15:00:00Z'), event: 'ISM Manufacturing PMI', tier: 1, kind: 'release', certainty: 'expected', prev: '55.4' }, { ccy: 'JPY', country: 'JP', ms: Date.parse('2027-01-04T01:00:00Z'), event: 'X', tier: 1, kind: 'release' }];
test('New Year\'s Day looks to Monday: its size, its release, and only this market\'s currencies', () => {
  assert.equal(sessionOnOrAfter('2027-01-01'), '2027-01-04'); assert.equal(sessionOnOrAfter('2026-12-31'), '2026-12-31');
  const n = nextSession('EURUSD', { board, live, rows, now }); assert.equal(n.day, '2027-01-04'); assert.equal(n.p50, 0.52); assert.deepEqual(n.events.map(e => e.name), ['ISM Manufacturing PMI']); assert.equal(n.events[0].sure, false);
  const h = nextHtml({ market: 'EURUSD' }, n); assert.match(h, /Next session: Monday 4 Jan/); assert.match(h, /55 pips/); assert.match(h, /15:00/); assert.doesNotMatch(h, /undefined|NaN/);
});
test('a finished day\'s forecast is never offered as the next one\'s, and an open market has no next session', () => { const n = nextSession('EURUSD', { board: { ...board, session: '2026-12-31' }, live, rows, now }); assert.equal(n.p50, null); assert.match(nextHtml({ market: 'EURUSD' }, n), /This waits for it/); assert.equal(nextSession('EURUSD', { board, live: { ...live, open: true }, rows, now }), null); assert.equal(nextSession('BTCUSD', { board, live, rows, now }), null); });
test('days like: a day without a session waits for the next one; a later day is named', () => {
  const env = day => ({ data: { ok: true, market: 'EURUSD', day, today: {}, each: [], together: { keys: [], dropped: [], n: 0, word: 'none' }, total: 1, from: '2021-10-05', name: 'EUR/USD' } }); assert.match(daysLikeHtml(env('2027-01-01'), now), /There is no session today\. This waits for Monday 4 Jan/); assert.equal(aheadOf({ day: '2027-01-04' }, now), 'Monday 4 Jan'); assert.match(daysLikeHtml(env('2027-01-04'), now), /Days like Monday 4 Jan, the next session/);
});
test('an empty sheet stays empty', () => assert.equal(sheetHtml(null), ''));
