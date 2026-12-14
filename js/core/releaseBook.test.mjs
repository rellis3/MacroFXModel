import test from 'node:test';
import assert from 'node:assert/strict';
import { indexBook, bookFor, bookLines, nameOf, loadBook } from './releaseBook.js';

const cell = (instrument, o = {}) => ({ country: 'CA', event: 'CPI m/m', impact: 'high', instrument, n: 111, size: { abs30: 15, usual30: 5, x30: 2.96 }, beat: { n: 39, up: 14, down: 25, m30: -6.9 }, miss: { n: 44, up: 37, down: 7, m30: 14.7 }, tested: true, direction: 'stated', q: 0.0005, ...o });
const B = indexBook({ built: 'x', cells: [cell('USDCAD'), cell('AUDCAD', { q: 0.01 }), cell('GOLD', { direction: 'none', q: 0.6 })], series: [{ country: 'CA', event: 'CPI m/m', first: '2016-01-22', prints: 111 }] });

test('a release finds its home market first, the stated cells, and its words with the counts', () => {
  const h = bookFor(B, { ccy: 'CAD', event: 'CPI m/m (Nov)' });
  assert.equal(h.pick.instrument, 'USDCAD'); assert.deepEqual(h.stated.map(c => c.instrument), ['USDCAD', 'AUDCAD']);
  const l = bookLines(h);
  assert.match(l.lines[0], /2.96 times an ordinary half hour in USD\/CAD \(111 releases since 2016\)/);
  assert.match(l.cases[0].text, /above forecast, USD\/CAD fell in the first 30 minutes 25 times out of 39/);
  assert.match(l.cases[1].text, /below forecast, USD\/CAD rose in the first 30 minutes 37 times out of 44/);
  assert.match(l.lines.at(-1), /also moved AUD\/CAD consistently/);
});

test('no stated direction: size only, and why', () => {
  const B2 = indexBook({ cells: [cell('USDCAD', { direction: 'none', q: 0.4 })] });
  const l = bookLines(bookFor(B2, { ccy: 'CAD', event: 'CPI m/m' }));
  assert.equal(l.cases.length, 0); assert.match(l.lines.at(-1), /not moved USD\/CAD a consistent way/);
  const B3 = indexBook({ cells: [cell('USDCAD', { direction: 'none', tested: false })] });
  assert.match(bookLines(bookFor(B3, { ccy: 'CAD', event: 'CPI m/m' })).lines.at(-1), /Too few beats and misses/);
  assert.equal(bookFor(B, { ccy: 'USD', event: 'Nothing' }), null);
  assert.equal(nameOf('GOLD'), 'gold'); assert.equal(nameOf('EURGBP'), 'EUR/GBP');
});

test('the committed book loads and knows Canadian CPI', async () => {
  const book = await loadBook(); assert.ok(book?.cells.size > 100);
  assert.ok(bookFor(book, { ccy: 'CAD', event: 'CPI m/m' })?.pick);
});
