// node --test js/terminal/howFar.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { farSay, farLine, sizeOf } from './howFar.js';
const L = (a, b) => ({ hl_p50: a, hl_p75: b }), board = { session: '2027-01-04', levels: { EURUSD: L(.52, .67), USDJPY: L(.35, .46), GOLD: L(1.78, 2.36), WTI: L(3.13, 3.99) } }, live = { date: '2026-12-31', open: false, markets: { EURUSD: { last: 1.054 }, GOLD: { last: 3576 } } };
const lines = { per: [{ name: 'WTI', last: { hl75: { n: 57, cov: 63.9 } } }, { name: 'EURUSD', last: { hl75: { n: 60, cov: 78 } } }] };
test('one market: the next session while shut, in per cent and in pips', () => {
  assert.equal(farSay('EURUSD', board, live, lines), 'Next session: a normal day covers about 0.52% (55 pips) from high to low. On three days in four it should stay inside 0.67% (71 pips).');
  assert.match(farSay('EURUSD', { ...board, session: '2027-01-04' }, { ...live, date: '2027-01-04', open: true }), /^A normal day covers/);
});
test('a line that has not been holding is not promised', () => { const s = farSay('WTI', board, live, lines); assert.match(s, /stayed inside on 64% of the last 57 days, not 75%/); assert.doesNotMatch(s, /three days in four/); });
test('a finished day\'s forecast is never offered as the next one\'s, and a market with no lines says nothing', () => {
  assert.equal(farSay('EURUSD', { ...board, session: '2026-12-31' }, live), ''); assert.equal(sizeOf('EURUSD', { ...board, session: '2027-01-01' }, { ...live, date: '2027-01-04', open: true }), null); assert.equal(farSay('CORN', board, live), ''); assert.equal(farSay('EURUSD', null, live), '');
});
test('Today\'s line names the main markets and the ones running wide', () => {
  assert.equal(farLine(board, live, lines), 'A normal next session, high to low: EUR/USD 0.52%, USD/JPY 0.35%, Gold 1.78% and WTI crude 3.13%. WTI crude has been running wider than forecast lately. This is how far, not which way.'); assert.equal(farLine({ ...board, levels: {} }, live), '');
});
