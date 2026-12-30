import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as G from './rateGap.js'; import * as RR from './ratesRead.js'; import { DESK_EVIDENCE } from '../deskEvidence.js';
import { gapHtml, ticks, frameOf } from '../terminal/rateGapView.js'; import { yieldBoard } from '../marketBoards.js'; import { rateGapChecks } from '../jarvis/morningPanelsCheck.js'; import { checkSame } from '../jarvis/publishedCheck.js';

const days = (n, end = '2026-12-28') => { const out = []; for (let t = Date.parse(`${end}T12:00:00Z`); out.length < n; t -= 864e5) { const d = new Date(t); if (![0, 6].includes(d.getUTCDay())) out.unshift(d.toISOString().slice(0, 10)); } return out; };
const D = days(60), now = Date.parse('2026-12-29T07:30:00Z'), S = (ds, f) => ds.map((date, i) => ({ date, value: f(i) }));
const book = Object.fromEntries(DESK_EVIDENCE.filter(e => G.EVIDENCE.includes(e.id)).map(e => [e.id, { verdict: e.verdict, date: e.date }]));
const inp = () => ({ y2: { EUR: S(D, i => 3 - i * 0.01), USD: S(D, () => 4.8), GBP: S(D.filter(d => d <= '2026-12-17'), () => 4.5) }, y10: { EUR: S([...D, '2026-12-29'], () => 3.3), USD: S(D, () => 5) }, closes: S([...D, '2026-12-29'], i => 1.2 - i * 0.001), book });

test('the reading and the line are one gap: the last drawn point is the figure in words, on a day both sides published', () => {
  const a = G.answer('EURUSD', inp(), now); assert.ok(a.ok); assert.equal(a.series.y2.at(-1)[1], a.read.y2.bp); assert.equal(a.read.y2.date, '2026-12-28');
  assert.equal(a.read.y2.chg20.bp, -20); assert.equal(a.read.y2.chg20.from, D.at(-21)); assert.equal(a.read.y2.same, true);
  assert.match(a.read.y2.words, /the 2-year gap moved −20\.0 bp, in USD's favour, while EUR\/USD fell 1\.\d\d%: they went the same way\.$/);
  // a 29 Dec Bund has no Treasury beside it: the 10-year gap stays on the 28th, and the yields board follows the same rule
  assert.equal(a.read.y10.date, '2026-12-28'); assert.equal(a.read.y10.bp, -170); assert.equal(a.series.y10.at(-1)[0], '2026-12-28');
  const r = yieldBoard({ EUR: { y2: [], y10: inp().y10.EUR }, USD: { y2: [], y10: inp().y10.USD } }).rows.find(x => x.ccy === 'EUR'); assert.equal(r.gap10AsOf, '2026-12-28'); assert.equal(r.y10AsOf, '2026-12-29'); assert.equal(r.gap10ToUs, -170);
});
test('the 2-year reading is core rates-read\'s when it answers, and the same functions give the same figure when it does not', () => {
  const i = inp(), rr = { data: { pairs: { EURUSD: { ok: true, ...RR.gapOf(RR.legSeries(i.y2.EUR, null, '2026-12-29'), RR.legSeries(i.y2.USD, null, '2026-12-29'), '2026-12-29', ['EUR', 'USD']) } } } };
  assert.deepEqual(G.answer('EURUSD', { ...i, rr }, now).read.y2, G.answer('EURUSD', i, now).read.y2);
});
test('a paused publisher: the line ends at its last print, the price goes on, and the reason is given', () => {
  const a = G.answer('GBPUSD', inp(), now); assert.equal(a.series.y2.at(-1)[0], '2026-12-17'); assert.equal(a.series.price.at(-1)[0], '2026-12-29');
  assert.equal(a.wait.y2.word, 'publisher paused'); assert.match(a.wait.y2.why, /4 January/); assert.match(a.read.y2.words, /No newer gap has printed; GBP\/USD has moved/);
  const h = gapHtml(a, 2, 400); assert.match(h, /The gap line stops at 17 Dec/); assert.match(h, /rg-gone/);
});
test('a pair with a side not held says which, and a market that is not a pair has no chart', () => {
  const n = G.answer('NZDUSD', inp(), now); assert.equal(n.ok, false); assert.equal(n.error, 'no daily 2-year yield is held for NZD'); assert.match(gapHtml(n), /No chart: no daily 2-year yield is held for NZD/);
  assert.equal(G.legsOf('GOLD'), null); assert.equal(G.legsOf('USDSEK'), null); assert.deepEqual(G.legsOf('USDJPY'), ['USD', 'JPY']);
  const c = G.answer('EURUSD', { ...inp(), y10: {} }, now); assert.ok(c.ok); assert.match(gapHtml(c, 10), /No 10-year chart: no daily 10-year yield is held for EUR or USD/);
});
test('the verdict is the Evidence Book\'s: the four direction entries are still null, and nothing on the card points anywhere', () => {
  for (const id of G.EVIDENCE.slice(0, 4)) assert.equal(book[id]?.verdict, 'null', id);
  assert.equal(book['yield-gap-shock-bidask'].verdict, 'underpowered'); assert.notEqual(book['yield-spread-sleeve'].verdict, 'validated');
  const h = gapHtml(G.answer('EURUSD', inp(), now)); assert.match(h, /no edge found/); assert.match(h, /not after it/); assert.doesNotMatch(h, /\b(buy|sell|long|short|target|stop loss|entry|signal)\b/i);
  const flipped = G.answer('EURUSD', { ...inp(), book: { ...book, 'g10-2y-gap-l20h5': { verdict: 'validated' } } }, now); assert.match(gapHtml(flipped), /a verdict changed/);
});
test('the scales hold every point and the ticks are round', () => {
  const a = G.answer('EURUSD', inp(), now), F = frameOf(a.series.y2, a.series.price, 600, 230);
  for (const p of a.series.y2) { const y = F.Yg(p[1]); assert.ok(y >= F.T && y <= 230 - F.B); } assert.deepEqual(ticks(-190, -140).filter(v => v % 10), []); assert.ok(ticks(-190, -140).length <= 6);
});
test('the live check: the chart\'s gaps against core rates-read and the yields board, a dollar-first pair the other way round', () => {
  const a = G.answer('EURUSD', inp(), now), rr = { data: { pairs: { EURUSD: { bp: a.read.y2.bp, date: a.read.y2.date, chg: { d20: { bp: -20 } } } } } }, gy = { rows: [{ ccy: 'EUR', gap10ToUs: -170, gap10AsOf: '2026-12-28' }] };
  assert.equal(checkSame(rateGapChecks({ gaps: { EURUSD: a }, rr, gy }).same).length, 0);
  assert.ok(checkSame(rateGapChecks({ gaps: { EURUSD: a }, rr, gy: { rows: [{ ccy: 'EUR', gap10ToUs: -167, gap10AsOf: '2026-12-28' }] } }).same).length > 0);
  const u = rateGapChecks({ gaps: { USDJPY: { ok: true, read: { y2: { ok: false }, y10: { ok: true, bp: 226.6, date: '2026-12-24' } } } }, rr, gy: { rows: [{ ccy: 'JPY', gap10ToUs: -226.6, gap10AsOf: '2026-12-24' }] } }); assert.equal(checkSame(u.same).length, 0); assert.equal(u.same.length, 1);
});
