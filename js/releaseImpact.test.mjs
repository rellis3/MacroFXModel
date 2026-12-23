// node js/releaseImpact.test.mjs
import assert from 'node:assert/strict';
import * as RI from './releaseImpact.js';
import { impactLineHtml } from './releaseImpactView.js';
import fs from 'node:fs';
import { indexBook, loadBook } from './core/releaseBook.js';
import { calRow, byImportance } from './core/eventCalendar.js';
const now = Date.parse('2026-12-23T09:00:00Z'), at = Date.parse('2026-12-23T13:30:00Z');
const row = (country, event, o = {}) => calRow({ country, event, impact: 'high', ms: at, estimate: '0.2%', ...o }, now);
const cell = (country, event, instrument, n, o = {}) => ({ country, event, instrument, n, size: { abs30: 12, usual30: 5, x30: 2.4 }, beat: { n: 20, up: 16, down: 4, m30: 5 }, miss: { n: 20, up: 5, down: 15, m30: -5 }, direction: 'none', tested: true, ...o });
const B = indexBook({ window: { to: '2025-04-07' }, series: [{ country: 'US', event: 'Core PCE Price Index m/m', first: '2016-01-29' }], cells: [cell('US', 'Core PCE Price Index m/m', 'EURUSD', 111), cell('US', 'Core PCE Price Index m/m', 'NQ', 110, { direction: 'stated' }), cell('CA', 'GDP m/m', 'USDCAD', 6)] });
const rows = [row('CA', 'GDP m/m'), row('US', 'Core PCE Price Index m/m')].sort(byImportance);
assert.equal(rows[0].event, 'Core PCE Price Index m/m', 'a tie goes to the country that moves the most desk markets');
const I = RI.impactByMarket(B, rows, ['EURUSD', 'NQ', 'USDCAD', 'EURGBP', 'DE30', 'CADJPY'], now);
assert.match(I.EURUSD.size, /EUR\/USD has usually moved 0\.12% in the first 30 minutes, against 0\.05% in an ordinary 30 minutes: 2\.4 times \(111 releases, 2016 to 2025\)/);
assert.deepEqual(I.EURUSD.direction, [], 'no direction where the study states none');
assert.match(I.NQ.direction[0], /After a print above forecast, the Nasdaq rose in the first 30 minutes 16 times out of 20/);
assert.match(I.USDCAD.size, /too little history/, 'under 10: no figure'); assert.match(I.CADJPY.size, /too little history.*6 past|none measured/); assert.equal(I.CADJPY.times, null);
assert.equal(I.EURGBP, undefined, 'a US release is not its own'); assert.equal(I.DE30.country, 'US'); assert.deepEqual(I.USDCAD.also.length, 1);
assert.deepEqual(['SILVER', 'COPPER', 'NATGAS', 'EURNOK', 'GOLD', 'WHEAT'].map(RI.marketName), ['silver', 'copper', 'natural gas', 'EUR/NOK', 'gold', 'wheat']);
// not beyond 48 hours, not an expected date, not a speech, not one that has printed
for (const o of [{ ms: now + 49 * 36e5 }, { certainty: 'expected', marginDays: 2, pastDates: 9 }, { ms: now - 1 }, { impact: 'medium' }]) assert.deepEqual(RI.impactByMarket(B, [row('US', 'Core PCE Price Index m/m', o)], ['EURUSD'], now), {});
assert.deepEqual(RI.impactByMarket(B, [row('US', 'FOMC Statement')], ['EURUSD'], now), {});
const h = impactLineHtml(I.NQ, { full: true }); assert.match(h, /Wed 23 Dec 13:30 London, consensus 0\.2%/); assert.match(h, /not a move anyone could have joined/); assert.doesNotMatch(impactLineHtml(I.NQ), /After a print/); assert.equal(impactLineHtml(null), '');
assert.doesNotMatch(Object.values(I).map(x => x.size).join(' '), /\b(buy|sell|long|short)\b/i);
const byRel = RI.impactByRelease(B, rows, now); assert.equal(Object.keys(byRel).length, 2); assert.equal(byRel[rows[0].key].n, 111); assert.match(byRel[rows[1].key].size, /too little history/);
// the real book answers for a Nasdaq-named row through the name it was rated as
const real = await loadBook(); assert.ok(RI.cellFor(real, { country: 'US', event: 'Nonfarm Payrolls', ratedAs: 'Non-Farm Employment Change' }, 'GOLD').cell.n > 100);
// the page's module never pulls the disk reader in (2026-12-23: it did, and the whole terminal module failed to load)
assert.doesNotMatch(fs.readFileSync(new URL('./releaseImpactView.js', import.meta.url), 'utf8'), /^import /m);
console.log('release impact: ok');
