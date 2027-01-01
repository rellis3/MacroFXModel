import test from 'node:test'; import assert from 'node:assert/strict';
import { bigNext, bothWays, nextBigHtml, twoWeeksHtml } from './nextBigCard.js';
import { nextSay } from './releasePlain.js';
import { sizeSay } from './reactionPanel.js';
import { pricedPlain, pointsSay } from './decisionCardView.js';
import { earningsCardHtml } from './calendarDrillsView.js';
import { rankHtml, groupStories } from './newsView.js';
import { lastDays, dayName } from './helixLiveView.js';
const now = Date.parse('2027-01-01T22:00:00Z'), c = (n, m, up) => ({ n, m30: [m, 1, 2], up30: up }), H = (pair, m, o, x = {}) => ({ pair, ord30: o, n: 112, last: '2025-04-04', all: c(112, m, [62, 112]), above: c(66, m + 1, [45, 66]), below: c(45, m - 2, [17, 45]), ...x });
const r = (country, event, at, x = {}) => ({ key: country + event, country, event, ms: Date.parse(at), impact: 'high', status: 'upcoming', certainty: 'confirmed', ...x });
const jobs = '2027-01-08T13:30:00Z', rows = [r('US', 'ISM Manufacturing PMI', '2027-01-04T15:00:00Z', { certainty: 'expected', home: H('EURUSD', 30, 5) }), r('CH', 'CPI m/m', '2027-01-05T07:30:00Z', { home: H('USDCHF', 7, 4) }),
  r('US', 'Unemployment Rate', jobs, { estimate: '4.0%', prev: '4.0%', home: H('EURUSD', 18.5, 4.6) }), r('US', 'Nonfarm Payrolls', jobs, { estimate: '75K', prev: '-6K', home: H('EURUSD', 18.2, 4.6) }), r('CA', 'Employment Change', jobs, { estimate: '15.6K', prev: '23.9K', home: H('USDCAD', 19.5, 4.6) })];
test('the card takes the confirmed release that usually moves its market most, and the jobs report leads its own minute', () => {
  const x = bigNext(rows, now); assert.equal(x.lead.event, 'Nonfarm Payrolls'); assert.deepEqual(x.rest.map(y => y.event), ['Unemployment Rate']); assert.deepEqual(x.other, ['CA']); assert.equal(bigNext([], now), null); assert.equal(bigNext(rows.slice(0, 1), now).lead.country, 'US', 'an expected date only when nothing confirmed is due');
  const h = nextBigHtml(rows, now); for (const s of ['US jobs report', 'Fri 8 Jan', '75K', '-6K', '0.18%', '0.05%', 'usually helps the dollar', 'usually hurts the dollar', 'The dollar rose 45 of 66 times', 'The dollar rose 17 of 45 times', 'Canada reports at the same minute']) assert.ok(h.includes(s), s);
  assert.doesNotMatch(h, /\b(buy|sell|signal|will)\b/i); assert.doesNotMatch(h, /#[0-9a-f]{3,6}\b/i); assert.equal(nextBigHtml([], now), '');
});
test('unemployment and claims work in reverse; a release with no rule gets none; too few past ones give no size', () => {
  assert.match(bothWays(rows[2]).hi, /hurts the dollar/); assert.match(bothWays(rows[1]).hi, /helps the franc/); assert.equal(bothWays({ country: 'US', event: 'Something else' }), null);
  assert.match(nextBigHtml([r('CH', 'CPI m/m', '2027-01-05T07:30:00Z', { home: H('USDCHF', 7, 4, { all: c(4, 7, [1, 4]) }) })], now), /Too few past releases/);
});
test('two weeks by economy: a place with nothing held is named, and the line says so', () => {
  const L = [{ country: 'JP', n: 3, top: { event: 'Average Cash Earnings y/y', ms: now + 5 * 864e5, expected: false } }, { country: 'NZ', n: 0, top: null }], h = twoWeeksHtml(L);
  assert.match(h, /no dates held for New Zealand: an empty day there is not a quiet day/); assert.match(h, /nothing held/); assert.match(twoWeeksHtml(L.slice(0, 1)), /dates are held for all 1/); assert.equal(twoWeeksHtml(null), '');
});
test('an expected date never leads the page over a confirmed one', () => {
  const s = nextSay(rows, now, () => 'then'); assert.match(s.head, /^Next to matter: Swiss CPI m\/m, then/); assert.match(s.maybe, /Before it, probably: US ISM Manufacturing PMI, around then \(day not confirmed\)/);
  assert.match(nextSay(rows.slice(0, 1), now, () => 'then').head, /expected around/);
});
test('small labels: the multiple, a rise fully priced, the points, one earnings line, the ranking, the past days', () => {
  assert.equal(sizeSay({ markets: [{ label: 'GBP/USD', m30: -0.29, usual30: 0.18, sizeOnly30: true }] }, 30), 'GBP/USD 1.6 times its usual move'); assert.equal(sizeSay({ markets: [{ label: 'X', m30: 1, usual30: 1 }] }, 30), null);
  assert.equal(pricedPlain('priced to hike (106% of 25bp)'), 'a quarter-point rise fully priced'); assert.match(pricedPlain('priced to hike (180% of 25bp)'), /more than one/); assert.equal(pointsSay(26.6), '0.27 points up priced'); assert.equal(pointsSay(0.3), 'nothing priced');
  const e = earningsCardHtml([], now, { later: [{ symbol: 'JPM', name: 'JPMorgan', date: '2027-01-14', capB: 700 }], reported: [] }); assert.match(e, /First after that: <b>[^<]*14[^<]*<\/b> JPMorgan/); assert.match(e, /no big company has reported/);
  const k = rankHtml({ markets: { COPPER: { nowU: 10.2, chgPct: 9.54 }, BRENT: { nowU: 2, chgPct: 4.85 }, SPX500: { nowU: -0.6, chgPct: -0.3 }, EURUSD: { nowU: 0.05, chgPct: 0.01 } } }, 'on Thursday'); assert.ok(k.indexOf('Copper') < k.indexOf('Oil') && k.indexOf('Oil') < k.indexOf('US shares')); assert.match(k, /10 times/); assert.match(k, /on Thursday/); assert.equal(rankHtml(null), '');
  assert.deepEqual(lastDays(now, 3), ['2026-12-31', '2026-12-30', '2026-12-29']); assert.equal(lastDays(Date.parse('2027-01-04T10:00:00Z'), 1)[0], '2027-01-01'); assert.match(dayName('2026-12-31'), /^Thu,? 31 Dec$/);
});
test('headlines left over are gathered by subject, each in one entry', () => {
  const t = ['Gold slips before Fed minutes', 'FOMC minutes preview', 'Traders await Fed minutes', 'Oil gains', 'A chess title'].map((title, i) => ({ title, ms: now - i * 6e4 })), g = groupStories(t, { topics: true });
  assert.equal(g.find(e => e.topic).count, 3); assert.equal(g.reduce((a, e) => a + e.items.length, 0), 5); assert.ok(!groupStories(t).some(e => e.topic));
});
