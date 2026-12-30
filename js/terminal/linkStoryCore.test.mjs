import test from 'node:test'; import assert from 'node:assert/strict';
import { ratesMeaning, dataMeaning, meaningLine, meaningHtml, creditMeaningHtml, ccyStory, ccyStoryHtml } from './linkStoryCore.js';
import { plainLine } from './fxMorningCore.js';
const now = Date.parse('2026-12-30T12:30:00Z'), g = (d20, o = {}) => ({ gap: { ok: true, bp: -100, date: '2026-12-29', ageBd: 1, chg: { d5: { bp: 0 }, d20: { bp: d20 } }, ...o } });
const i = { now, today: { USD: 1.1, EUR: -0.7, GBP: -0.5, JPY: 2.3, CAD: -0.5 }, week: {}, rr: { data: { ccys: { USD: { y2: { ageBd: 1, chg: { d5: { bp: 0 }, d20: { bp: 11 } } } }, CAD: g(-24), JPY: g(-8), GBP: g(-20, { ageBd: 9 }), EUR: g(0) } } } };
test('each currency is sorted by whether rates fit its move; an old yield is "cannot say", never a zero', () => {
  const m = ratesMeaning(i); assert.deepEqual(m.agree.map(x => x.ccy), ['USD', 'CAD']); assert.deepEqual(m.against.map(x => x.ccy), ['JPY']); assert.deepEqual(m.still.map(x => x.ccy), ['EUR']); assert.ok(m.unknown.some(x => x.ccy === 'GBP') && m.unknown.some(x => x.ccy === 'NZD'));
  assert.equal(meaningLine(m), 'Interest rates fit the move in the dollar and Canadian dollar. They point the other way for the yen, so something else is moving it.');
  assert.doesNotMatch(meaningHtml(m), /undefined|NaN/);
});
test('the data card reads the Economy tiles\' own counts', () => {
  const m = dataMeaning(i, [{ ccy: 'USD', n: 8, beat: 1, miss: 3, net: -2 }, { ccy: 'GBP', n: 8, beat: 1, miss: 6, net: -5 }, { ccy: 'EUR', n: 8, beat: 3, miss: 3, net: 0 }]);
  assert.equal(meaningLine(m), 'The data fits the move in the pound. It points the other way for the dollar, so something else is moving it.'); assert.match(meaningLine({ agree: [], against: [], what: 'the data' }), /Nothing to set side by side/);
});
test('credit quotes the tested sentence, and the currency story escapes the wire', () => {
  assert.match(creditMeaningHtml(i, [{ id: 'funding-dxy', background: 'no better than a coin.' }]), /no better than a coin/);
  const h = ccyStoryHtml(ccyStory('EUR', { ...i, news: [{ title: 'Euro <img src=x> slips', ms: now - 1e6, tier: 2, source: 'FXStreet' }], cal: [{ ccy: 'EUR', ms: now + 9e7, tier: 1, event: 'CPI', kind: 'release' }] }), { today: i.today, pairName: (a, b) => (a === 'EUR' && b === 'USD' ? 'EURUSD' : null) });
  assert.doesNotMatch(h, /<img|undefined|NaN/); assert.match(h, /data-lnk-pair="EURUSD"/); assert.match(h, /aria-selected="true" class="lnk-p" data-ccy-story-pick="EUR"/);
});
test('the forecast lines are named in plain words', () => { assert.equal(plainLine('QLIKE high p50'), 'usual high'); assert.equal(plainLine('QLIKE low p90'), 'extreme low'); assert.equal(plainLine('week open'), 'week open'); });
