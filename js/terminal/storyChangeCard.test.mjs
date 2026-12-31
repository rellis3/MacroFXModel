import test from 'node:test'; import assert from 'node:assert/strict';
import { byEvent, changeHtml, changeRows, sidesOf } from './storyChangeCard.js';
const T = Date.parse('2027-01-04T15:00:00Z'), mv = (text, moves = true) => ({ text, moves }), it = o => ({ ms: T, ccy: 'USD', name: 'US ISM factory survey', bank: false, sure: true, good: mv('turns to a lean down'), bad: mv('turns to a lean up'), ...o });
const ahead = { EURUSD: { from: { lean: 'none' }, items: [it()], still: ['the Fed minutes'] }, AUDUSD: { from: {}, items: [it({ bad: mv('still leans down', false) })], still: [] }, USDJPY: { from: {}, items: [], still: ['US <b>jobs'] }, USDCHF: { from: {}, items: [it({ ms: T + 9, good: mv('still leans up, but the facts no longer all agree'), bad: mv('still leans up', false) })], still: [] } }, env = a => ({ ok: true, data: { ahead: a } });
test('one row per release, the pairs it turns gathered under each outcome; firming up alone is not a change of story', () => {
  const { rows, more } = byEvent(ahead); assert.equal(rows.length, 1); assert.equal(more, 0); assert.deepEqual([...rows[0].good], [['turns to a lean down', ['EUR/USD', 'AUD/USD']]]); assert.deepEqual([...rows[0].bad], [['turns to a lean up', ['EUR/USD']]]);
  const h = changeHtml(env(ahead)); assert.match(h, /EUR\/USD and AUD\/USD<\/b> would lean down/); assert.match(h, /Mon 4 Jan, 15:00/); assert.doesNotMatch(h, /undefined|NaN|\blong\b|\bshort\b|\bbuy\b|\bsell\b/i);
});
test('nothing that would change says so; nothing loaded draws nothing; wire text is escaped', () => {
  assert.match(changeHtml(env({ USDJPY: ahead.USDJPY })), /No big release in the next 10 days would/); assert.equal(changeHtml(null), ''); assert.equal(changeHtml(env({})), '');
  assert.match(changeRows(env(ahead), 'USDJPY'), /Would not change it alone: US &lt;b&gt;jobs/); assert.equal(changeRows(env(ahead), 'GOLD'), ''); assert.match(changeRows(env(ahead), 'USDCHF'), /no longer all agree/);
});
test('a lean that has moved since 08:00 is said so', () => { const d = l => ({ ok: true, data: { ahead, rows: [{ id: 'EURUSD', lean: l }] } }); assert.match(changeRows(d('up'), 'EURUSD'), /moved since 08:00: on this minute's figures it has no lean/); assert.doesNotMatch(changeRows(d('none'), 'EURUSD'), /moved since/); });
test('the outcomes are named in the words of the event', () => { assert.match(sidesOf({ name: 'UK inflation (CPI)' })[0], /Higher/); assert.match(sidesOf({ name: 'UK rate decision', bank: true })[1], /Softer/); assert.match(sidesOf({ name: 'US jobs report' })[1], /Worse/); });
