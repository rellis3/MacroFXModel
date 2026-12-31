// The line the Options tab opens on and the joined positioning row (js/terminal/optionsLeadCore.js, site map step 7).
//   node --test js/terminal/optionsLeadCore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { leadLine, plainLead, headline, cotAge, datesLine, fundsWords, retailWords, skewWords, posRows, posHeadline, handoffs, retailKey, niceName, legsOf, LABEL, CSS } from './optionsLeadCore.js';

const NOW = Date.parse('2026-12-30T11:30:00Z');
const GOLD = { key: 'XAU/USD', spot: 3544, savedAt: '2026-12-30T06:45:00Z', expiry: 'OGG7', dte: 27, expectedMove: { move: 189.9, pct: 5.32, lower: 3377.7, upper: 3757.5 },
  gamma: { state: 'short', price: 3544, switchPrice: 3627.9 },
  levels: [{ kind: 'gamma_switch', book: 'whole', price: 3627.9, headline: true }, { kind: 'call_wall', book: 'main', code: 'OGG7', dte: 27, price: 3989.3, headline: true },
    { kind: 'put_wall', book: 'main', code: 'OGG7', dte: 27, price: 3489.3, headline: true }, { kind: 'put_wall', book: 'main', code: 'OGG7', dte: 27, price: 3539.3, headline: false },
    { kind: 'max_pain', book: 'main', code: 'OGG7', dte: 27, price: 3809.3, headline: true }] };
const COT = { reportDate: '2026-12-21', instruments: { EURUSD: { sym: 'EUR', crowd: -1, trend: -1, pct: 0, side: 'short', share: -9.43 }, GOLD: { sym: 'GOLD', crowd: 0, trend: -1, pct: 46, side: null, share: 28.5 }, US30: { crowd: 0, trend: -1, pct: 88, share: 10.14 } } };
const BOOK = { EUR_USD: { latest: [1798629600000, 1.05, 63.5], change24h: { delta: -1.1 } }, XAU_USD: { latest: [1798629600000, 3544, 49.2], change24h: { delta: -3.8 } }, AUD_JPY: { latest: [1798629600000, 105, 64] } };
const SKEW = { ok: true, asOf: '2026-12-29T17:44:24Z', rows: [{ id: 'EUR', pair: 'EUR/USD', pairRr: -0.88, tenor: '1m', lean: 'paying for EUR weakness' }, { id: 'GOLD', pair: 'Gold', pairRr: -1.58, tenor: '1m' }, { id: 'WTI', pair: 'WTI crude', pairRr: 0.4, tenor: '1w' }] };
const SKID = r => ({ EUR: 'EURUSD', GOLD: 'GOLD', WTI: 'WTI' })[r.id];

test('the headline levels are the one wall each side, the whole book\'s sign change and max pain: never another wall of the same expiry', () => {
  const H = headline(GOLD, NOW);
  assert.equal(H.put.price, 3489.3); assert.equal(H.call.price, 3989.3); assert.equal(H.flip.price, 3627.9); assert.equal(H.pain.price, 3809.3);
  assert.ok(Math.abs(H.put.pct - (3489.3 / 3544 - 1) * 100) < 1e-9);
  assert.equal(headline(null, NOW).put, null);
});

test('the line says how far, the dealers\' state, the headline walls and the crowd, in that order, and names no direction', () => {
  const p = leadLine({ name: 'Gold', core: GOLD, used: 0.68, today: { opt: 1.52, fc: 1.27 }, cot: COT.instruments.GOLD, cotDate: COT.reportDate, retail: BOOK.XAU_USD, skew: SKEW.rows[1], now: NOW });
  assert.deepEqual(p.parts.map(x => x.key), ['far', 'gamma', 'walls', 'crowd']);
  assert.match(p.parts[0].text, /Options price about ±1\.52% for today \(the forecast: ±1\.27%\); 68% of the median day used so far/);
  assert.match(p.parts[1].text, /Dealers estimated short gamma, turning at 3627\.9 \(\+2\.37%\): a position, not a forecast/);
  assert.match(p.parts[2].text, /put wall 3489\.3 \(−1\.54%\), call wall 3989\.3 \(\+12\.56%\)\. Places to look: tested no better than chance/);
  assert.match(p.parts[3].text, /funds net long 28\.5% of open interest, 46th percentile of 3 years, report of 21 Dec; 49% of retail clients long; in options puts are the dearer side \(−1\.58, 1-month\)/);
  assert.doesNotMatch(p.text, /\b(buy|sell|entry|stop|target|signal|edge|promising|bullish|bearish)\b/i);
  assert.equal(p.label, LABEL); assert.match(LABEL, /never a signal/);
});

test('the plain words say the same figures once, explain a crowded trade, and name no direction', () => {
  const p = plainLead({ name: 'EUR/USD', core: GOLD, used: 0.68, today: { opt: 0.41 }, cot: COT.instruments.EURUSD, skew: SKEW.rows[0], now: NOW }).map(x => x.text);
  assert.equal(p[0], 'Going by option prices, EUR/USD should end within 0.41% of where it starts on about two days in three. Measured a different way, from today\'s high to its low, it has covered 68% of a normal day.');
  assert.match(p[1], /short gamma overall.*moves bigger.*too little data.*no direction/); p.splice(1, 1);
  assert.match(p[1], /heavily short.*may have to buy back.*protect against a fall than a rise/); assert.match(p[2], /price in reach is the put wall at 3489\.3 .*not as a barrier/); assert.doesNotMatch(p[2], /3989/);
  assert.match(plainLead({ name: 'Gold', core: GOLD, used: 1.2, now: NOW })[0].text, /about 5\.3% either way over the next 27 days\. Measured a different way, from today's high to its low, it has already covered more than a normal day/); assert.deepEqual(plainLead({ core: null, now: NOW }), []);
});

test('the dates line: which day the open interest is for, when it was pulled, a late exchange said plainly, and the last 15-minute run', () => {
  const now = Date.parse('2026-12-31T20:40:00Z'), fop = { NQ: '2026-12-31T20:33:00Z' };
  assert.equal(datesLine({ id: 'NQ', asOf: '2026-12-29', savedAt: '2026-12-31T06:37:53Z', fop, now }), "Open interest is Tue 29 Dec's, pulled today at 06:37. The exchange had not put out Wed 30 Dec's by then. Option prices and volume come every 15 minutes, the last today at 20:33.");
  assert.equal(datesLine({ id: 'GBPUSD', asOf: '2026-12-24', savedAt: '2026-12-28T06:37:53Z', fop, now }), "Open interest is Thu 24 Dec's, pulled on Mon 28 Dec at 06:37. This market has no 15-minute run.");   // the weekend and Christmas Day are not a late exchange
  assert.equal(datesLine({ id: 'NQ', now }), '');
});

test('without today\'s figure the move is named as the main expiry\'s, never as a day; a used-up median day is gold; a market with nothing says so', () => {
  const p = leadLine({ name: 'Gold', core: GOLD, used: 1.2, now: NOW });
  assert.match(p.parts[0].text, /±5\.32% to the main expiry, 27 days away: not one day's move; 120% of the median day used so far/); assert.equal(p.parts[0].tone, 'gold');
  const none = leadLine({ name: 'GBP/JPY', core: null, now: NOW });
  assert.match(none.parts[0].text, /no option book for GBP\/JPY today/); assert.match(none.parts.at(-1).text, /no CFTC, retail or skew read is held/);
});

test('a put wall above the price is named for what it is, not as a floor', () => {
  const C = { ...GOLD, spot: 3480 }, p = leadLine({ name: 'Gold', core: C, now: NOW });
  assert.match(p.parts.find(x => x.key === 'walls').text, /Put OI above price 3489\.3/);
});

test('one age for the CFTC report: whole London calendar days', () => {
  assert.deepEqual(cotAge('2026-12-21', NOW), { days: 9, words: 'positions 9 days old' });
  assert.equal(cotAge('2026-12-21', Date.parse('2026-12-30T00:30:00Z')).days, 9);   // 00:30 London on the 30th is still nine days, not eight
  assert.equal(cotAge('2026-12-29', NOW).words, 'positions 1 day old'); assert.equal(cotAge(null, NOW), null);
});

test('funds, retail and skew each read from their own payload; the side of a funds read is the sign of its share', () => {
  assert.equal(fundsWords(COT.instruments.GOLD).side, 'long'); assert.equal(fundsWords(COT.instruments.GOLD).crowded, false);
  assert.equal(fundsWords(COT.instruments.EURUSD).text, 'net short 9.4% of open interest, about the lowest in 3 years'); assert.equal(fundsWords(COT.instruments.EURUSD).crowded, true);
  assert.equal(fundsWords(null), null); assert.equal(retailWords({ latest: [1, 2] }), null);
  assert.equal(retailWords(BOOK.EUR_USD).text, '64% of retail clients long'); assert.equal(retailWords(BOOK.EUR_USD).d24, -1.1);
  assert.equal(skewWords(SKEW.rows[0]).side, 'puts'); assert.equal(skewWords(SKEW.rows[2]).side, 'calls'); assert.equal(skewWords(SKEW.rows[2]).tenor, '1-week'); assert.equal(skewWords({}), null);
});

test('the joined rows: one per market that two of the three sources hold, the most stretched funds first, nothing added up', () => {
  const rows = posRows({ cot: COT, book: BOOK, skew: SKEW, skewId: SKID });
  assert.deepEqual(rows.map(r => r.id), ['EURUSD', 'GOLD']);            // US30 has funds only, WTI skew only, AUD/JPY retail only
  assert.deepEqual(rows[0].legs, ['EUR', 'USD']); assert.deepEqual(rows[1].legs, []); assert.equal(rows[1].name, 'Gold');
  assert.equal(rows[0].funds.crowded, true); assert.equal(Math.round(rows[0].retail.long), 64); assert.equal(rows[0].skew.rr, -0.88);
  for (const r of rows) assert.ok(!('score' in r) && !('total' in r));
  assert.equal(posHeadline(rows), 'Funds are at an extreme of their own three years in 1 of 2 markets: EUR/USD (net short)');
  assert.match(posHeadline(rows.slice(1)), /in none of the 1 markets/);
  assert.deepEqual(posRows({}), []);
});

test('keys, names and hand-offs', () => {
  assert.equal(retailKey('GOLD', BOOK), 'XAU_USD'); assert.equal(retailKey('EURUSD', BOOK), 'EUR_USD'); assert.equal(retailKey('NQ', BOOK), null); assert.equal(retailKey('GBPUSD', BOOK), null);
  assert.equal(niceName('USDJPY'), 'USD/JPY'); assert.equal(niceName('NQ'), 'Nasdaq 100'); assert.deepEqual(legsOf('GOLD'), []);
  const h = handoffs({ name: 'Gold' });
  assert.deepEqual(h.map(x => x.go), ['pair', 'pos', 'oireplay', 'cal', 'g:record']); assert.match(h[0].label, /How far, against the forecast day: Gold/);
});

test('the stage CSS uses theme tokens only and is scoped to the Options tab', () => {
  assert.doesNotMatch(CSS, /#[0-9a-f]{3,8}\b|rgb\(\d/i);
  for (const sel of CSS.split('}').map(x => x.split('{').at(-2) ?? '').filter(Boolean)) assert.match(sel, /opt-|#options|@media/, sel);
});

test('positioning in plain words: who is crowded, what a crowd usually means, where small traders stand', async () => {
  const { posPlain } = await import('./optionsLeadCore.js'), rows = posRows({ cot: COT, book: BOOK, skew: SKEW, skewId: SKID }), [a, b] = posPlain(rows);
  assert.equal(a, 'Big funds\' bets against EUR/USD are unusually large, compared with their own last three years.'); assert.match(b, /after a crowd\. Small traders lean the other way in EUR\/USD\.$/);
  assert.match(posPlain(rows.slice(1))[0], /^No market is crowded/); assert.deepEqual(posPlain([]), []);
});
