// node --test js/terminal/pastPrints.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { storeName, lastPrints, stripHtml, marksHtml, pastLoader } from './pastPrints.js';
const row = (date, actual, forecast, beat) => ({ date, actual, forecast, beat }), h = { ok: true, found: true, rows: [row('2026-12-04', '-6K', '92K', 'below'), row('2026-11-06', '165K', '65K', 'above'), row('2026-10-02', '29K', '89K', 'below'), row('2025-03-07', '151K', '159K', 'below')], gaps: [{ from: '2025-03-07', to: '2026-10-02' }] };
test('the last prints, oldest first; a hole in the store ends the run', () => {
  assert.deepEqual(lastPrints(h).map(r => r.date), ['2026-10-02', '2026-11-06', '2026-12-04']); assert.match(stripHtml(h), /1 above forecast, 2 below/); assert.match(stripHtml(h), /4 Dec<\/small><b>\u25bc -6K<\/b><small>92K forecast/); assert.match(marksHtml(h), /Last 3 against forecast/); assert.equal(stripHtml({ ok: true, found: false }), ''); assert.equal(marksHtml(null), '');
});
test('the calendar\'s payrolls name is the store\'s; each release is asked for once', async () => {
  assert.equal(storeName('Nonfarm Payrolls'), 'Non-Farm Employment Change'); const urls = [], L = pastLoader(async u => { urls.push(u); return h; }); let drawn = 0;
  await L.ask([{ country: 'US', event: 'Nonfarm Payrolls' }], () => drawn++); await L.ask([{ country: 'US', event: 'Non-Farm Employment Change' }], () => drawn++); assert.equal(urls.length, 1); assert.equal(drawn, 1); assert.equal(L.get('US', 'Nonfarm Payrolls'), h);
});
