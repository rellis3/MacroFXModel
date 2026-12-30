// node --test js/terminal/nearestLevels.test.mjs: what may be called the nearest level, in the one place every screen takes it from (cardTidy.js, forecastRecord.js oldForecast).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mergedLevels, nearestLevels, isLevel, ladderHtml } from './cardTidy.js';
import { oldForecast } from './forecastRecord.js';
import { leadHtml } from './pairLead.js';
import './callOfRecord.js';

const L = date => ({ open: 100, up: { p50: 101, p75: 102, p90: 103 }, down: { p50: 99, p75: 98, p90: 97 }, source: 'chosen', ...(date ? { date } : {}) });
const at = iso => Date.parse(iso), M = (iso, x = {}) => ({ at: at(iso), open: 100.5, last: 100.6, hi: 100.7, lo: 100.4, u: 1, ref: { pdh: 101.5, pdl: 98.5, pdc: 100.5, wo: 104 }, ...x });
const near = (levels, m, extra) => { const n = nearestLevels(mergedLevels({ levels }, m, extra), m.last); return [n.above?.price ?? null, n.below?.price ?? null]; };

test('yesterday\'s lines, before the desk run: on the list, dated, each on its own row, never the nearest', () => {
  const m = M('2026-12-30T05:00:00Z'), rows = mergedLevels({ levels: L('2026-12-29') }, m), old = rows.filter(r => r.kinds.includes('old'));
  assert.equal(old.length, 7); assert.ok(old.every(r => r.kinds.length === 1 && !isLevel(r))); assert.ok(old.some(r => r.labels[0] === 'yesterday\'s forecast, high p50'));
  assert.deepEqual(near(L('2026-12-29'), m), [101.5, 98.5]); assert.deepEqual(near(L('2026-12-30'), m), [101, 99]);
  assert.ok(rows.some(r => r.labels.includes('today\'s open') && r.price === 100.5), 'today\'s open is today\'s, not the open the old lines were drawn from');
  const h = ladderHtml(rows, m); assert.match(h, /ct-old/); assert.match(h, /yesterday&#39;s forecast, high p90|yesterday's forecast, high p90/); assert.match(h, /never count as a nearest level/);
  assert.deepEqual([...rows].sort((a, b) => b.price - a.price), rows);
});
test('the age is read against the day of the live read: a weekend keeps Friday\'s lines, Monday dates them', () => {
  assert.equal(oldForecast(L('2026-12-25'), { at: at('2026-12-25T21:59:00Z') }, at('2026-12-26T12:00:00Z')), null);
  assert.equal(oldForecast(L('2026-12-25'), { at: at('2026-12-28T01:00:00Z') }), 'Friday\'s forecast'); assert.equal(oldForecast(L('2026-12-14'), { at: at('2026-12-28T01:00:00Z') }), 'forecast of 14 Dec');
  assert.equal(oldForecast(L('2026-06-15'), { at: at('2026-06-15T23:30:00Z') }), 'yesterday\'s forecast', 'London midnight, not UTC');
  assert.equal(oldForecast(L('2026-12-30'), { at: at('2026-12-29T23:00:00Z') }), null); assert.equal(oldForecast(L(), M('2026-12-30T05:00:00Z')), null);
});
test('the day\'s own open, high and low never take a slot alone; merged with a real level they do', () => {
  const m = M('2026-12-30T09:00:00Z', { ref: { pdh: 102.5, pdl: 98.5, pdc: 99.5 } });
  assert.deepEqual(near(L('2026-12-30'), m), [101, 99.5]);
  const w = mergedLevels({ levels: L('2026-12-30') }, m, [{ price: 100.68, label: 'Call wall', kind: 'option' }]), a = w.find(r => r.labels.includes('Call wall'));
  assert.ok(isLevel(a) && a.labels.includes('today\'s high')); assert.equal(a.traded, true);
});
test('a level the day has not traded comes first; only when all on a side have traded is one of those given, and the tile says so', () => {
  const m = M('2026-12-30T09:00:00Z', { hi: 101.2, last: 100.9 }), rows = mergedLevels({ levels: L('2026-12-30') }, m), n = nearestLevels(rows, m.last);
  assert.equal(n.above.price, 101.5); assert.equal(n.above.traded, false);
  const all = { ...m, hi: 110 }, done = mergedLevels({ levels: L('2026-12-30') }, all), t = nearestLevels(done, all.last); assert.equal(t.above.price, 101); assert.equal(t.above.traded, true);
  assert.match(leadHtml({ inst: 'NQ', m: all, card: null, rows: done, events: [], ccys: [], now: m.at }), /traded today/);
});
test('the page stamps every card\'s lines with the desk run\'s own date', () => {
  const C = globalThis.callOfRecord.publicCards({ EURUSD: { levels: L() } }, null, '2026-12-29'); assert.equal(C.EURUSD.levels.date, '2026-12-29');
  assert.match(fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8'), /publicCards\(D\.book, bc, run\?\.date \?\? null\)/);
});
