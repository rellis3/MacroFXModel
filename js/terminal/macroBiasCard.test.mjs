import test from 'node:test'; import assert from 'node:assert/strict';
import { biasHtml, biasLine, factsOf } from './macroBiasCard.js';
import { setLeans } from './leansOff.js'; setLeans(true); /* the leans are off the main pages since 2027-01-01 (leansOff.js); this file checks they still work when switched on, and leansOff.test.mjs checks them off */
const r = o => ({ id: 'USDJPY', name: 'USD/JPY', lean: 'up', clear: true, for: ['the gap <b>rose</b>'], against: [], neither: [], matters: { word: 'a lot', pct: 51, text: 'x' }, crowd: null, ...o }), env = (rows, d = {}) => ({ ok: true, data: { rows, changed: [], missing: [], frozenAt: null, ...d } });
test('leans first, the rest in one folded line; no trade words; what the wire sends is escaped', () => {
  const h = biasHtml(env([r({ id: 'GOLD', name: 'Gold', lean: 'mixed', for: ['a'], against: ['b'] }), r()])); assert.ok(h.indexOf('USD/JPY') < h.indexOf('Gold')); assert.match(h, /No clear lean: Gold \(mixed\)/);
  assert.doesNotMatch(h, /<b>rose|undefined|NaN|\blong\b|\bshort\b|\bbuy\b|\bsell\b/i); assert.match(h, /working version/); assert.match(h, /not where price goes/);
  assert.match(biasHtml(env([r()], { frozenAt: '2026-12-31T08:01:00Z', changed: [{ name: 'USD/JPY', was: 'up', now: 'mixed' }] })), /set at 08:01 London[\s\S]*now mixed<\/span><small>leaned up at 08:01/);
});
test('a down lean puts its own facts first; nothing loaded draws nothing', () => {
  assert.equal(factsOf(r({ lean: 'down', for: ['up fact'], against: ['down fact'] })), 'Down fact. Against it: up fact.'); assert.equal(biasHtml(null), ''); assert.equal(biasLine(env([r()]), 'EURNOK'), ''); assert.match(biasLine(env([r()]), 'USDJPY'), /leans up/);
});
