import test from 'node:test'; import assert from 'node:assert/strict';
import { daysLikeHtml, saysOf, CSS } from './daysLikeView.js';
const x = (o = {}) => ({ n: 60, pct: 14, lo: 6, hi: 20, word: 'bigger', up: 31, ...o });
const env = (tog = {}, rel = {}) => ({ data: { ok: true, market: 'EURUSD', name: 'EUR/USD', from: '2021-10-04', total: 1359, today: { vix: 'calm', vixValue: 15.55, prev: 'ordinary', rel: true, events: [{ event: 'FOMC <Minutes>' }] },
  each: [{ key: 'vix', value: 'calm', ...x({ word: 'smaller', pct: -5, lo: -10, hi: -2 }) }, { key: 'rel', value: true, ...x(rel) }, { key: 'prev', value: 'ordinary', ...x({ word: 'same', pct: 1, lo: -4, hi: 5 }) }], together: { keys: ['vix', 'rel'], dropped: ['prev'], ...x(tog) }, last: [] } });
test('says the count, the size and the uncertainty, escapes the calendar, and never gives a direction to trade', () => {
  const h = daysLikeHtml(env()); for (const w of ['60</b> past days', '14% bigger than usual', '5% smaller', 'no clear difference', 'FOMC &lt;Minutes&gt;', 'VIX 15.6', 'yesterday&#39;s size', '31 of the 60 closed higher', 'Not a tested signal', 'never which way']) assert.ok(h.includes(w), w);
  assert.doesNotMatch(h, /\b(buy|sell|long|short)\b/i); assert.doesNotMatch(CSS, /#[0-9a-f]{3,8}\b/i);
});
test('a small sample, no difference and no answer are each said plainly', () => {
  assert.match(daysLikeHtml(env({ word: 'few', n: 9 })), /Only <b>9<\/b> past days/); assert.doesNotMatch(daysLikeHtml(env({ word: 'few', n: 9 })), /closed higher/);
  assert.match(daysLikeHtml(env({ word: 'same', pct: 4 })), /no clearly bigger or smaller/); assert.equal(saysOf(x({ word: 'nocomp' })), 'no other days to compare with');
  assert.match(daysLikeHtml({ data: { ok: false, why: 'not enough daily history' } }), /Not enough daily history/); assert.equal(daysLikeHtml(null), '');
});
