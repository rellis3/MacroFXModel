import test from 'node:test'; import assert from 'node:assert/strict';
import { kindOf, interventionFact, interventionText, pickOfficial, readOfficial, causeScore, OFFICIAL_FEEDS } from './officialNews.js';
const now = Date.parse('2026-12-30T12:00:00Z'), rel = y => `<p>Total amount of foreign exchange intervention operations for the period from November 27, 2026 through December 28, 2026</p> <b>&yen;　${y}</b>`;
const xml = its => `<rss>${its.map(([t, d, l]) => `<item><title>${t}</title><link>${l ?? 'https://x'}</link><pubDate>${d}</pubDate></item>`).join('')}</rss>`;
test('only what a currency reader needs is kept', () => {
  assert.equal(kindOf('Summary of Opinions at the Monetary Policy Meeting on December 17 and 18, 2026'), 'policy'); assert.equal(kindOf('Bank of Canada raises the policy rate by 25 basis points'), 'policy'); assert.equal(kindOf('President announces tariffs on steel'), 'trade');
  for (const t of ['Agencies release annual asset-size thresholds', 'Appointments to the Payments System Board', 'Announcement of 30-year JGBs to Be Issued in January 2027', 'Average Contract Interest Rates on Loans', 'Interest Rate (December 25 2026)']) assert.equal(kindOf(t), null, t);
});
test('the intervention figure is read, zero is said as nothing spent, and a page that does not read right gives none', () => {
  assert.deepEqual(interventionFact(rel('0')), { from: 'November 27, 2026', to: 'December 28, 2026', yen: 0 }); assert.equal(interventionText(interventionFact(rel('0'))), 'Japan spent nothing on currency intervention from 27 Nov to 28 Dec');
  assert.match(interventionText(interventionFact(rel('5,534.8 billion'))), /¥5\.5 trillion/); assert.equal(interventionFact('<p>Page moved</p>'), null); assert.equal(interventionText(null), '');
});
test('a feed that fails is named and costs the others nothing; only the newest intervention month is kept', async () => {
  const get = async u => { if (/mof\.go\.jp\/english\/news/.test(u)) return xml([['Foreign Exchange Intervention Operations (November)', 'Wed, 30 Dec 2026 10:00:00 GMT', 'https://www.mof.go.jp/a.html'], ['Foreign Exchange Intervention Operations (October)', 'Mon, 30 Nov 2026 10:00:00 GMT', 'https://www.mof.go.jp/b.html']]); if (/a\.html/.test(u)) return rel('0'); if (/ecb/.test(u)) throw new Error('HTTP 503'); return xml([]); };
  const o = await readOfficial(get, { now }); assert.equal(o.items.length, 1); assert.equal(o.intervention.yen, 0); assert.deepEqual(o.missing.map(m => m.src), ['ECB']); assert.equal(o.sources.length, OFFICIAL_FEEDS.length);
  assert.equal(pickOfficial(xml([['FOMC statement', 'Wed, 30 Dec 2026 19:00:00 GMT']]), OFFICIAL_FEEDS[0], { now }).length, 0, 'nothing from the future');
});
test('a headline that says what happened outranks one that describes price', () => { assert.ok(causeScore('Canada raises rates as inflation surges') > causeScore('Euro struggles near lows ahead of Fed minutes')); });
