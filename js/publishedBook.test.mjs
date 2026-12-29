// The published calls as one book (js/publishedBook.js): node --test js/publishedBook.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { sidedCalls, equalCards, callsKey, publishedExposure, callsInWords, publishedWarnings, CALL_LINE } from './publishedBook.js';
import { RULES } from './core/swingBook.js';

const c = (call, score, extra = {}) => ({ call, score, evidence: { tag: 'U' }, topLayers: [], ...extra });
// 25 December 2026: four indices one way, three metals the other, the currency pairs flat; the hidden book that day was eleven currency pairs
const DAY = { NQ: c('LONG', 0.6), SPX500: c('LONG', 0.55), DE30: c('LONG', 0.36), UK100: c('LONG', 0.5), GOLD: c('SHORT', -0.7), SILVER: c('SHORT', -0.6), PLATINUM: c('SHORT', -0.5), EURUSD: c('FLAT', -0.1), BTCUSD: c('NO VIEW', null) };

test('the line a call needs is the bias system\'s own', () => assert.equal(CALL_LINE, RULES.callLow));

test('only calls with a side are in the book, one equal unit each', () => {
  assert.deepEqual(sidedCalls(DAY).map(([n]) => n), ['DE30', 'GOLD', 'NQ', 'PLATINUM', 'SILVER', 'SPX500', 'UK100']);
  assert.deepEqual(equalCards(DAY).GOLD, { rating: 'SHORT', size: 1 }); assert.ok(!('EURUSD' in equalCards(DAY)));
  assert.equal(callsKey({ NQ: c('LONG', 0.6) }), callsKey({ NQ: c('LONG', 0.4), GOLD: c('FLAT', 0) }), 'a score alone does not change the book');
  assert.notEqual(callsKey(DAY), callsKey({ ...DAY, EURUSD: c('SHORT', -0.4) })); assert.deepEqual(equalCards(null), {});
});

test('exposure: groups and currencies; no currency pair is said as none, and metals count on the dollar', () => {
  const x = publishedExposure(DAY);
  assert.equal(x.n, 7); assert.deepEqual(x.fx, []); assert.deepEqual(x.groups.map(g => [g.key, g.net]), [['stock indices', 4], ['metals', -3]]);
  assert.deepEqual(x.currencies.map(k => [k.key, k.net]), [['USD', 3]]);
  const y = publishedExposure({ EURUSD: c('SHORT', -0.5), GBPJPY: c('LONG', 0.5) });
  assert.deepEqual(Object.fromEntries(y.currencies.map(k => [k.key, k.net])), { EUR: -1, USD: 1, GBP: 1, JPY: -1 });
  assert.equal(callsInWords(DAY), '4 bullish on stock indices and 3 bearish on metals');
});

test('warnings: about the published calls only, right way round, and never a position word', () => {
  const w = publishedWarnings(DAY, { core: { credit: { pct: 92, oas: 285, asOf: '2026-12-23' } } }), all = w.join(' ');
  assert.match(all, /4 of the 7 calls are bullish on stock indices \(DE30, NQ, SPX500 and UK100\)/); assert.match(all, /3 of the 7 calls are bearish on metals/);
  assert.match(all, /spread is wide: the 92nd percentile.*285 basis points on 23 December/); assert.match(all, /DE30 \(\+0\.36\) is only just past the 0\.35/); assert.match(all, /None of the 7 calls rests on a validated rule/);
  assert.doesNotMatch(all, /\b(long|short|EURUSD|undefined|NaN)\b/i);
  assert.doesNotMatch(publishedWarnings(DAY, { core: { credit: { pct: 8 } } }).join(' '), /credit/, 'a low percentile is a tight spread: no warning');
  assert.deepEqual(publishedWarnings({ EURUSD: c('FLAT', 0.1) }), []); assert.deepEqual(publishedWarnings(null), []);
});

test('warnings: one currency under several pairs, and one input behind several calls', () => {
  const l = n => [{ name: 'rates', contribution: n }], w = publishedWarnings({ EURUSD: c('SHORT', -0.6, { topLayers: l(-0.3) }), GBPUSD: c('SHORT', -0.6, { topLayers: l(-0.3) }), USDJPY: c('LONG', 0.6, { topLayers: l(0.3) }) }).join(' ');
  assert.match(w, /3 currency-pair calls are all bullish on USD/); assert.match(w, /rates is the largest input behind 3 of the 3 calls/);
});

test('the routes and the page: ?book=published is built from the kept calls, says which markets it covers, and every Overview and Analytics panel asks for it', async () => {
  const fs = await import('node:fs'), read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const srv = read('../server.js'), page = read('../desk-terminal.html'), panels = read('./terminal/bookPanels.js');
  // the server's own two helpers, run with a stand-in for the bias system
  const src = srv.match(/async function _bkrPublished\(\) \{[\s\S]*?\n\}/)[0], which = srv.match(/const _bkrWhich = [^\n]+/)[0];
  const make = snap => new Function('_drKeptNow', '_pbCards', '_pbKey', '_dpLondonDate', `${src}\n${which}\nreturn { _bkrPublished, _bkrWhich };`)(async () => snap, equalCards, callsKey, () => '2026-12-25');
  const ok = make({ asOf: 'T', calls: DAY }), b = await ok._bkrPublished();
  assert.deepEqual(Object.keys(b.cards).sort(), sidedCalls(DAY).map(([n]) => n)); assert.equal(b.date, '2026-12-25');
  assert.deepEqual(ok._bkrWhich(b), { book: 'published', names: sidedCalls(DAY).map(([n]) => n) });
  assert.equal(ok._bkrWhich({ cards: { EURUSD: { rating: 'SHORT', size: 0.5 }, NQ: { rating: 'LONG', size: 0 } } }).book, 'desk-paper');
  assert.match((await make(null)._bkrPublished()).error, /did not answer/); assert.match((await make({ calls: { NQ: { call: 'FLAT' } } })._bkrPublished()).error, /no call either way/);
  for (const [name, txt] of [['page', page], ['panels', panels]]) for (const m of txt.matchAll(/getJson\((['"`])(\/api\/(?:desk-risk|book-risk|scenarios)[^'"`]*)/g)) assert.match(m[2], /book=published/, `${name}: ${m[2]} would read the desk run's own paper book`);
  assert.match(page, /book: 'published' \}\) \}\)/, 'the custom scenario runs on the published calls'); assert.doesNotMatch(page, /panel\.ov\.tradewatch|watchBoard/);
});

test('why the other markets carry no call, with the nearest to one (site review C10-072)', async () => {
  const { noCallReasons } = await import('./publishedBook.js');
  const r = noCallReasons({ SILVER: { call: 'SHORT', score: -0.351 }, GOLD: { call: 'FLAT', score: -0.331 }, DE30: { call: 'FLAT', score: 0.286 }, NQ: { call: 'FLAT', score: 0.4 }, WHEAT: { call: 'NO VIEW', score: null } });
  assert.match(r.text, /^2 score under the 0\.35 a call needs; 1 score past 0\.35 and are still not called \(NQ\); 1 are not covered/);
  assert.deepEqual(r.near.map(x => x.m), ['GOLD', 'DE30']);
  assert.equal(noCallReasons({ GOLD: { call: 'UNAVAILABLE' } }), null);
});
