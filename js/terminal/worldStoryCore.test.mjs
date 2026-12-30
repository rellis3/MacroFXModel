import test from 'node:test'; import assert from 'node:assert/strict';
import { world, why, pickHeadlines, worldHtml, whyHtml } from './worldStoryCore.js';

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
