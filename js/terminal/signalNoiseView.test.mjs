// node js/terminal/signalNoiseView.test.mjs
import assert from 'node:assert/strict';
import { panelHtml, day, spark, moveHtml } from './signalNoiseView.js';
import { CARRY } from '../core/stateHorizon.js';
const c = (id, value, link) => ({ id, name: id, held: true, value, link }), hist = Array.from({ length: 70 }, (_, i) => [`m${i}`, 0.3]);
const base = { asOf: '2026-12-16', history: hist, historyTo: '2026-10-07', lasts: true, stale: false };
const env = { ok: true, data: { carry: CARRY, items: [
  { ...base, id: 'NQ', name: 'Nasdaq 100', state: 'noise', score: 0.09, explainedPct: 8, lead: null, ownThird: 'low', components: [c('yield', 3, 'no steady link'), c('dollar', 2, ''), c('risk', 3, '')] },
  { ...base, id: 'GOLD', name: 'Gold <x>', state: 'driver-led', score: 1.5, explainedPct: 60, lead: 'dollar', alsoLead: 'yield', ownThird: 'high', components: [c('yield', 25, 'falls on days US 2-year yields rise'), c('dollar', 30, 'falls on days the dollar rises'), c('risk', 5, '')] },
  { id: 'USDCHF', name: 'USD/CHF', state: null, score: null, why: 'only 40 days', components: [], history: [] }] } };
assert.match(panelHtml(null), /Loading/); assert.match(panelHtml({ ok: false, error: 'boom' }), /boom/); assert.equal(day('2026-12-16'), '16 Dec');
const h = panelHtml(env);
assert.deepEqual([...h.matchAll(/data-m="(\w+)"/g)].map(m => m[1]), ['GOLD', 'NQ', 'USDCHF'], 'highest ratio first, an unread market last');
assert.match(h, /1\.5<\/b><span class="sn-w sn-driver-led">Driver-led/); assert.match(h, /The dollar and yields<\/b><span class="sn-sub">Falls on days the dollar rises/); assert.match(h, /Mostly noise/); assert.match(h, /None clear/);
assert.match(h, /Not read: only 40 days/); assert.match(h, /to 16 Dec/); assert.ok(!h.includes('<x>')); assert.match(h, /52% of the time/);
assert.match(spark(env.data.items[1]), /<circle/); assert.equal(spark({ history: [] }), '');
assert.doesNotMatch(h, /\b(buy|sell|long|short|bullish|bearish)\b/i);
assert.match(moveHtml({ unit: '%', total: 6.1, explained: 2, left: 4.1, usual: 1.5, outsized: true }), /\+6\.1%.*drivers \+2\.0.*left over \+4\.1.*more than the usual ±3\.0/); assert.match(moveHtml({ unit: 'bp of yield', total: -12, explained: -10, left: -2, usual: 9, outsized: false }), /−12\.0 bp.*within the usual ±18\.0/); assert.match(h, /left over/);
// 2026-12-29: a market five days or more behind the newest row is marked old; the 10-year's link is said to be the price's
const late = structuredClone(env); late.data.items[0].asOf = '2026-12-28'; late.data.items[1].id = 'US10Y';
assert.match(panelHtml(late), /sn-old">old: to 16 Dec/); assert.match(panelHtml(late), /The price: falls on days/); assert.doesNotMatch(h, /sn-old/);
console.log('signal or noise panel: ok');
