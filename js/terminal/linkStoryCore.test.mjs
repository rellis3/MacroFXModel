import test from 'node:test'; import assert from 'node:assert/strict';
import { ratesMeaning, dataMeaning, meaningLine, meaningHtml, creditMeaningHtml, ccyStory, ccyStoryHtml } from './linkStoryCore.js';
import { plainLine } from './fxMorningCore.js';
const now = Date.parse('2026-12-30T12:30:00Z'), g = (d20, o = {}) => ({ gap: { ok: true, bp: -100, date: '2026-12-29', ageBd: 1, chg: { d5: { bp: 0 }, d20: { bp: d20 } }, ...o } });
const i = { now, today: { USD: 1.1, EUR: -0.7, GBP: -0.5, JPY: 2.3, CAD: -0.5 }, week: {}, rr: { data: { ccys: { USD: { y2: { ageBd: 1, chg: { d5: { bp: 0 }, d20: { bp: 11 } } } }, CAD: g(-24), JPY: g(-8), GBP: g(-20, { ageBd: 9 }), EUR: g(0) } } } };
test('each currency is sorted by whether rates fit its move; an old yield is "cannot say", never a zero', () => {
  const m = ratesMeaning(i); assert.deepEqual(m.agree.map(x => x.ccy), ['USD', 'CAD']); assert.deepEqual(m.against.map(x => x.ccy), ['JPY']); assert.deepEqual(m.still.map(x => x.ccy), ['EUR']); assert.ok(m.unknown.some(x => x.ccy === 'GBP') && m.unknown.some(x => x.ccy === 'NZD'));
  assert.equal(meaningLine(m), 'Over the past month interest rates have leaned the same way as the dollar and Canadian dollar moved today. That is background and not today\u2019s trigger. They point the other way for the yen, so something else is moving it.');
  assert.doesNotMatch(meaningHtml(m), /undefined|NaN/);
  // a currency that is flat today is not "moved by something else" (the yen on Rates and Economy, 31 Dec 2026)
  const f = ratesMeaning({ ...i, today: { ...i.today, JPY: 0.1 }, week: { JPY: 1.2 } }); assert.deepEqual(f.against.map(x => x.ccy), []); assert.match(meaningHtml(f), /Barely moved today: [^.]*Yen/);
});
test('the data card reads the Economy tiles\' own counts', () => {
  const m = dataMeaning(i, [{ ccy: 'USD', n: 8, beat: 1, miss: 3, net: -2 }, { ccy: 'GBP', n: 8, beat: 1, miss: 6, net: -5 }, { ccy: 'EUR', n: 8, beat: 3, miss: 3, net: 0 }]);
  assert.equal(meaningLine(m), 'The data fits the move in the pound. That rests on figures that came out earlier, so it is background and not today’s trigger. It points the other way for the dollar, so something else is moving it.'); assert.match(meaningLine({ agree: [], against: [], what: 'the data' }), /Nothing to set side by side/);
});
test('credit quotes the tested sentence, and the currency story escapes the wire', () => {
  assert.match(creditMeaningHtml(i, [{ id: 'funding-dxy', background: 'no better than a coin.' }]), /no better than a coin/);
  const h = ccyStoryHtml(ccyStory('EUR', { ...i, news: [{ title: 'Euro <img src=x> slips', ms: now - 1e6, tier: 2, source: 'FXStreet' }], cal: [{ ccy: 'EUR', ms: now + 9e7, tier: 1, event: 'CPI', kind: 'release' }] }), { today: i.today, pairName: (a, b) => (a === 'EUR' && b === 'USD' ? 'EURUSD' : null) });
  assert.doesNotMatch(h, /<img|undefined|NaN/); assert.match(h, /data-lnk-pair="EURUSD"/); assert.match(h, /aria-selected="true" class="lnk-p" data-ccy-story-pick="EUR"/);
});
test('the forecast lines are named in plain words', () => { assert.equal(plainLine('QLIKE high p50'), 'usual high'); assert.equal(plainLine('QLIKE low p90'), 'far low'); assert.equal(plainLine('week open'), 'week open'); });
test('since yesterday: what is new is listed, what is not is said, and nothing old gets in', async () => {
  const { sinceYesterday, sinceHtml } = await import('./linkStoryCore.js');
  const r = sinceYesterday({ now, day: { JPY: 2.1, AUD: -1.6, EUR: 0.2 }, monitor: { sections: [{ rows: [{ id: 'AU200', ok: true, d1: 0.56 }, { id: 'JP225', ok: true, d1: -0.2 }] }] }, official: { items: [{ who: "Japan's finance ministry", say: 'Japan spent nothing on currency intervention', ms: now - 2e6 }, { who: 'The ECB', title: 'old', ms: now - 9 * 864e5 }] }, cal: [], sz: { data: { releases: [] } } });
  const by = Object.fromEntries(r.map(x => [x.k, x])); assert.match(by.Currencies.items[0], /the yen rose and the Australian dollar fell/); assert.deepEqual(by.Shares.items, ['Australia +0.6% at the last close.']); assert.equal(by.Announced.items.length, 1); assert.equal(by.Data.items.length, 0);
  const h = sinceHtml(r); assert.match(h, /No release has clearly beaten/); assert.doesNotMatch(h, /undefined|NaN/);
});
test('the deep dive digest separates what is unusual from what is ordinary', async () => {
  const { deepDigest, digestHtml } = await import('./linkStoryCore.js');
  const d = deepDigest({ now, inst: 'EURUSD', name: 'EUR/USD', legs: ['EUR', 'USD'], rr: { data: { pairs: { EURUSD: { ok: true, stale: false, chg: { d20: { bp: -11, z: -0.1 } } } } } }, cot: { data: { markets: { EUR: { pct: 0 }, USD: { pct: 82 } } } }, fv: { rows: [{ ccy: 'EUR', devPct: -2.2 }, { ccy: 'USD', devPct: 15.7 }] }, skew: { rows: [{ pair: 'EUR/USD', sign: 1, tenors: { '1m': { rr25: -0.87 } } }] } });
  assert.equal(d.odd.length, 3); assert.match(d.odd.join(' '), /betting against the euro.*16% dearer.*EUR\/USD falling/); assert.match(d.usual.join(' '), /an ordinary amount for this pair/); assert.match(digestHtml({ odd: [], usual: ['x'] }, 'Gold'), /Nothing in these cards is unusual/);
});
test('the currency story gives the same reason as Today and Pair, from the same function', async () => {
  const { plainWhy } = await import('./todayPlain.js'), { why } = await import('./worldStoryCore.js'), o = { ...i, live: { markets: { SPX500: { chgPct: -0.9 } } } }, s = ccyStory('JPY', o);
  const t = plainWhy({ ...why('JPY', { ...o, today: 2.3, now }), sp: -0.9 }); assert.match(t, /because shares are falling/); assert.ok(ccyStoryHtml(s).replace(/<[^>]+>/g, '').includes(t)); assert.doesNotMatch(ccyStoryHtml(s), /only lead/);
});
test('Changed: what is newly known comes first, a four-hour turn is said, US yields lead, and the reasons stay on Today', async () => {
  const { sinceYesterday } = await import('./linkStoryCore.js');
  const r = sinceYesterday({ ...i, day: { JPY: 2.1, AUD: -1.6 }, h4: { JPY: -1.2, EUR: 0.3, AUD: 0.99 }, monitor: { sections: [{ rows: [{ id: 'AU200', ok: true, d1: 0.56, asOf: '2026-12-30' }] }] }, official: { items: [{ who: 'The Fed', say: 'The Fed published its minutes', ms: now - 2e6 }] }, cal: [] });
  assert.deepEqual(r.map(x => x.k), ['Currencies', 'Announced', 'Shares', 'Next 24 hours']);
  assert.equal(r[0].items[1], 'In the last four hours the Australian dollar rose and the yen fell.');
  assert.deepEqual(r[2].items, ['Australia +0.6% at today’s close.']);
  const { sinceHtml } = await import('./linkStoryCore.js'), drivers = { ok: true, data: { rows: [{ id: 'yields', move: 15, unit: 'bp', text: '+0.15 points', level: '2-year 4.98%, 10-year 5.21%', z: 3.2, old: false }] } }, y = sinceYesterday({ ...i, drivers, cal: [] });
  assert.equal(y[0].k, 'US yields'); assert.match(y[0].items[0], /^US yields rose 0\.15 points today: the 2-year to 4\.98%/); assert.match(sinceHtml(y), /Why each market moved is on the <a href="#overview">Overview/);
});
