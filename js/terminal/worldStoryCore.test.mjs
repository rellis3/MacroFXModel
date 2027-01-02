import test from 'node:test'; import assert from 'node:assert/strict';
import { world, why, pickHeadlines, worldHtml, whyHtml, tariffOn, withOfficial, bondsToday, hourHead } from './worldStoryCore.js';

const now = Date.parse('2026-12-30T12:30:00Z');
const rr = (d5, d20, age = 1) => ({ data: { ccys: { EUR: { gap: { ok: true, bp: -182, date: '2026-12-29', ageBd: age, chg: { d5: { bp: d5 }, d20: { bp: d20 } } } }, USD: { y2: { ageBd: 1, chg: { d5: { bp: 0 }, d20: { bp: 11 } } } } } } });
const H = (title, o = {}) => ({ title, ms: now - 36e5, tier: 2, source: 'FXStreet', ...o });

test('a currency: the facts are set beside the move, and the sentence says which point the same way', () => {
  const e = why('EUR', { today: -0.9, week: -0.8, rr: rr(-6, -11), now });
  assert.equal(e.move, 'Soft today and all week'); assert.match(e.text, /lost 0\.11 points on the US one in about a month/); assert.equal(e.fit, 'Rates point the same way as the move.');
  // five sessions one way and the month the other counts for neither side
  const m = why('EUR', { today: -0.9, week: -0.8, rr: rr(5, -11), now }); assert.match(m.text, /though it gained 0\.05 points back/); assert.match(m.fit, /^Rates point both ways/);
  const o = why('EUR', { today: 1.2, week: 0, rr: rr(-6, -11), now }); assert.match(o.fit, /Rates point the other way: the site holds no reason for this move/);
});
test('an old yield, a missing yield and an unexplained move are said, never filled in', () => {
  assert.match(why('EUR', { today: -1, week: 0, rr: rr(-6, -11, 9), now }).text, /too old to explain this week/);
  const n = why('NZD', { today: -1, week: 0, rr: rr(0, 0), now }); assert.match(n.text, /No 2-year yield is held/); assert.equal(n.fit, 'Nothing on the site explains this move.');
  assert.equal(why('EUR', { today: 0.1, week: 0.1, rr: rr(-6, -11), now }).fit, '');
});
test('headlines are quoted: tier 1 first, one per subject, the same story once, nothing older than a day', () => {
  const xs = [H('Dollar near high as traders await Fed Minutes'), H('Yen gains as intervention risks grow', { tier: 1 }), H('Gold steady as traders await Fed Minutes'), H('Euro slips on French fiscal risks - Reuters'), H('Pound old news', { ms: now - 30 * 36e5 }), H('A tier three line', { tier: 3 })];
  const out = pickHeadlines(xs, { now, max: 5 }); assert.equal(out[0].title, 'Yen gains as intervention risks grow'); assert.equal(out.length, 3); assert.ok(out.some(h => h.title === 'Euro slips on French fiscal risks'));
});
test('the world lines read the figures given, leave out what is missing, and escape what the wire sends', () => {
  const w = world({ rates: { summary: { banks: 38, hiking: 21, cutting: 3 } }, priced: { rows: [{ ccy: 'USD', market: { next: { date: '2027-01-27', prob: 0.84 }, m12: { bp: 56 } } }, { ccy: 'AUD', market: { next: { date: '2027-02-09', prob: -0.09 }, m12: { bp: -46 } } }] }, now });
  assert.equal(w.length, 1); assert.match(w[0].text, /of 38 central banks, 21 are raising and 3 cutting/); assert.match(w[0].text, /an 84% chance that the Fed raises on 27 Jan/); assert.match(w[0].text, /Reserve Bank of Australia is the exception, priced to cut/);
  assert.deepEqual(world({ now }), []); assert.equal(worldHtml([]), '');
  const h = worldHtml(world({ news: [H('<img src=x> dollar rises', { link: 'javascript:alert(1)' })], now })); assert.doesNotMatch(h, /<img|javascript:/);
  assert.doesNotMatch(whyHtml(why('EUR', { today: -1, week: 0, rr: rr(-6, -11), news: [H('Euro <b>falls</b>')], now })), /<b>falls/);
});
test('the share markets line ranks the countries by the week, and leaves out a stale one', () => {
  const r = (id, w1, o = {}) => ({ id, ok: true, w1, asOf: '2026-12-29', stale: false, ...o });
  const w = world({ monitor: { sections: [{ rows: [r('AU200', 1.89), r('EU50', 1.66), r('HK33', 0.24), r('JP225', -0.65), r('UK100', 9, { stale: true })] }] }, now });
  assert.equal(w[0].k, 'Shares'); assert.match(w[0].text, /mostly rose: Australia \+1\.9%, the euro zone \+1\.7%, Hong Kong \+0\.2% and Japan −0\.7% \(closes to 29 Dec\)/); assert.doesNotMatch(w[0].text, /the UK/);
});
test('an old 2-year yield is stood in for by the rate futures, labelled; an old futures pull is not used', async () => {
  const { futuresGap } = await import('./worldStoryCore.js');
  const bank = w4 => ({ rungs: [{ month: '202712', rate: 4, local: 'x', weekBp: 0, w4Bp: w4 }] }), cbx = { asOf: '2026-12-29T17:30:00Z', banks: { USD: bank(-2), GBP: bank(-29) } };
  assert.equal(futuresGap(cbx, 'GBP', 'USD', now).d20, -27); assert.equal(futuresGap({ ...cbx, asOf: '2026-12-20T17:30:00Z' }, 'GBP', 'USD', now), null); assert.equal(futuresGap(cbx, 'NZD', 'USD', now), null);
  const old = { data: { ccys: { GBP: { gap: { ok: true, bp: -32, date: '2026-12-17', ageBd: 8, chg: { d5: { bp: 0 }, d20: { bp: 0 } } } } } } };
  const p = why('GBP', { today: -0.6, week: 0, rr: old, cbx, now }); assert.match(p.text, /fallen 0\.27 points against the US one in four weeks \(rate futures to 29 Dec; its 2-year yield is not current\)/); assert.equal(p.fit, 'Rates point the same way as the move.');
});
test('a headline whose price is nowhere near the market is not offered as the news behind a move (31 Dec 2026)', async () => {
  const { levelOff } = await import('./worldStoryCore.js'), live = { markets: { NZDUSD: { last: 0.533 }, EURUSD: { last: 1.057 }, USDJPY: { last: 162.5 } } };
  assert.equal(levelOff('New Zealand Dollar softens below 0.6500 after China PMI data', 'NZD', live), true);
  for (const [t, c] of [['Euro falls below 1.0600', 'EUR'], ['EUR/GBP slips to 0.8340', 'EUR'], ['Yen holds near 162.40', 'JPY'], ['Euro inflation slows to 1.75% in the year', 'EUR'], ['Kiwi slides', 'NZD']]) assert.equal(levelOff(t, c, live), false, t);
  assert.equal(levelOff('Kiwi below 0.6500', 'NZD', null), false);
});
test('a US tariff on a country belongs to that country\'s currency, and an old or unclear one is left out', () => {
  const now = Date.parse('2026-12-31T21:00:00Z'), it = (title, h = 5) => ({ items: [{ src: 'White House', ccy: 'USD', title, ms: now - h * 36e5 }] }), up = it('Action to Bolster the Auto Sector By Increasing Tariffs on Canadian Passenger Vehicles');
  assert.equal(tariffOn(up, 'CAD', now)?.up, true); assert.equal(tariffOn(up, 'JPY', now), null); assert.equal(tariffOn(it('Reducing Tariffs on Japanese Cars'), 'JPY', now)?.up, false); assert.equal(tariffOn(it('Increasing Tariffs on Canadian Steel', 60), 'CAD', now), null); assert.equal(tariffOn(it('Remarks on Tariffs and Canada'), 'CAD', now), null);
});
test('the official US yield replaces the estimate only on its own day, and a gap between two countries stays on futures', () => {
  const now = Date.parse('2026-12-31T22:00:00Z'), b = { today: { ZT: { bp: 12.3, at: now }, FGBS: { bp: 2, at: now } } }, rr = d => ({ data: { ccys: { USD: { y2: { official: true, chg: { d1: { bp: 15, toDate: d } } } } } } });
  const w = withOfficial(b, rr('2026-12-31'), now); assert.equal(bondsToday(w, 'USD').bp, 15); assert.equal(bondsToday(w, 'USD').official, true); assert.ok(Math.abs(bondsToday(w, 'EUR', 'USD').bp + 10.3) < 1e-9); assert.equal(bondsToday(withOfficial(b, rr('2026-12-30'), now), 'USD').bp, 12.3);
  // no future held: the official move stands in for its own day only
  assert.equal(bondsToday(withOfficial({ today: {} }, rr('2026-12-31'), now), 'USD').bp, 15); assert.equal(bondsToday(withOfficial(null, rr('2026-12-30'), now), 'USD'), null); assert.equal(bondsToday(withOfficial({ today: { FGBS: { bp: 2, at: now } } }, rr('2026-12-31'), now), 'EUR', 'USD'), null);
});
test('the headline beside the hour a currency moved is taken by time, its own first, then a world story, and a frozen one stays', () => {
  const from = Date.parse('2026-12-31T07:00:00Z'), hour = { from, to: from + 36e5 }, h = (title, min, o = {}) => ({ id: title.slice(0, 12), title, ms: from + min * 6e4, tier: 3, source: 'Finnhub/Reuters', ...o });
  const tankers = h('Iran says seven tankers caught fire after hitting naval mines in Hormuz - Reuters', 13), honours = h('Wallace and Gromit creator and F1 champion star in UK New Year honours - Reuters', 11, { touches: ['GBP'] });
  // a world story with a cause in it is offered, marked as one; a story with none is not; one from another hour is not
  const w = hourHead(hour, 'USD', [honours, tankers, h('Oil prices surge on Iran worries', 200, { tier: 1 })], { dir: 1 }); assert.equal(w.kind, 'world'); assert.equal(w.src, 'Reuters'); assert.match(w.title, /^Iran says seven tankers.*Hormuz$/);
  assert.equal(hourHead(hour, 'USD', [honours], { dir: 1 }), null);
  // the currency's own headline comes before a world story; one led by another currency is never this one's
  const own = h('US Dollar jumps as Fed official warns on inflation', 40, { tier: 2 }), euro = h('Euro steadies as ECB says rates are on hold', 20, { tier: 2 });
  assert.equal(hourHead(hour, 'USD', [tankers, own, euro], { dir: 1 }).kind, 'own'); assert.equal(hourHead(hour, 'NZD', [euro], { dir: -1 }), null);
  // a note read the other way to the move is passed over
  assert.equal(hourHead(hour, 'USD', [h('Fed says cuts are coming', 5, { tier: 1, read: { tier: 1, impact: { USD: -2 } } })], { dir: 1 }), null);
  // once frozen for this currency and hour it stays, whatever better-looking headline arrives; a pin for another hour does not count
  const held = hourHead(hour, 'USD', [{ ...tankers, pin: { USD: from } }, own], { dir: 1 }); assert.equal(held.held, true); assert.match(held.title, /^Iran/);
  assert.equal(hourHead(hour, 'USD', [{ ...tankers, pin: { USD: from - 36e5 } }, own], { dir: 1 }).kind, 'own');
});
