// node js/core/stockTape.test.mjs
import assert from 'node:assert/strict';
import * as S from './stockTape.js';
const now = Date.UTC(2026, 11, 23, 16, 0), ch = (last, prev, open = true) => ({ chart: { result: [{ meta: { regularMarketPrice: last, chartPreviousClose: prev, regularMarketTime: now / 1000 - 60, currentTradingPeriod: { regular: { start: now / 1000 - 5400, end: now / 1000 + (open ? 18000 : -60) } } }, indicators: { quote: [{ close: [prev, null, last] }] } }] } });
const q = S.parseChart(ch(103, 100), now); assert.equal(q.pct, 3); assert.equal(q.open, true); assert.deepEqual(q.spark, [100, 103]); assert.equal(S.parseChart(ch(103, 100, false), now).open, false);
for (const bad of [null, {}, ch(null, 100), ch(5, 0)]) assert.equal(S.parseChart(bad, now), null);
const n = S.parseNews([{ headline: 'Nvidia ships a chip', datetime: now / 1000 - 60, url: 'https://x.test/a', source: 'R' }, { headline: 'Ten stocks to consider', datetime: now / 1000 - 30 }, { headline: 'NVDA old', datetime: now / 1000 - 90 * 3600 }, { headline: 'NVDA note', datetime: now / 1000 - 600, url: 'javascript:1' }], 'NVDA', now);
assert.deepEqual(n.map(x => x.title), ['Nvidia ships a chip', 'NVDA note']); assert.equal(n[1].link, null);
let asked = []; const t = await S.load({ chart: async s => { if (s === 'BA') throw new Error('x'); return ch(s === 'TSLA' ? 90 : 101, 100); }, news: async s => { asked.push(s); if (s === 'TSLA') return [{ headline: 'Tesla recall', datetime: now / 1000 - 5 }]; throw new Error('429'); } }, now);
assert.ok(t.ok && t.open); assert.deepEqual(t.missing, ['BA']); assert.equal(asked.length, 4); assert.equal(t.stocks.find(s => s.sym === 'TSLA').news[0].title, 'Tesla recall'); assert.ok(t.stocks.find(s => s.sym === 'NVDA').idx.includes('NDX')); assert.equal(t.sectors.length, 13);
assert.equal((await S.load({ chart: async () => { throw new Error('down'); } }, now)).ok, false);
console.log('stock tape: ok');
