import test from 'node:test'; import assert from 'node:assert/strict';
import { pairEconomyHtml } from './pairEconomyView.js';
const d = { base: 'EUR', quote: 'USD', names: ['Euro', 'Dollar'], text: ['The US has the stronger economy.'], missing: [], rows: [
  { id: 'jobs', group: 'economy', name: 'Jobs', why: 'Because.', base: { text: '6.6% <b>' }, quote: { text: null }, side: -1 }, { id: 'inflation', group: 'rates', name: 'Inflation', why: 'So.', base: { text: 'a' }, quote: { text: 'b' }, side: null }, { id: 'funding', group: 'money', name: 'Dollar funding', why: 'x', shared: 'Quiet.', side: 0 }] };
test('answer first, both countries, who it favours, why; text is escaped and gaps are said', () => {
  const t = pairEconomyHtml({ ok: true, data: d }); assert.match(t, /stronger economy.*Jobs.*6\.6% &lt;b&gt;.*not held.*<b>USD<\/b>.*Because\..*context.*Quiet\./s); assert.match(t, /not a signal/); assert.doesNotMatch(t, /undefined|null|NaN/);
});
test('a failed source is a sentence, nothing at all is nothing', () => { assert.match(pairEconomyHtml({ ok: false, data: d }), /cannot be compared/); assert.match(pairEconomyHtml({ why: 'No answer.' }), /No answer/); assert.equal(pairEconomyHtml(null), ''); });
