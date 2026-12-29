import test from 'node:test';
import assert from 'node:assert/strict';
import { dxyLive, dollarAgainst, movedWith, nextUs, dollarWords, chanceLine } from './dollarRead.js';
import { dollarHtml } from '../terminal/dollarView.js';

const at = Date.parse('2026-12-29T07:30:00Z');
const mk = (last, open) => ({ last, open, at, chgPct: (last / open - 1) * 100 });
const M = { EURUSD: mk(1.0627, 1.0673), USDJPY: mk(155.2, 155.0), GBPUSD: mk(1.262, 1.267), USDCHF: mk(0.905, 0.901), USDCAD: mk(1.42, 1.414), AUDUSD: mk(0.64, 0.642), NZDUSD: mk(0.58, 0.58), USDSEK: mk(10.57, 10.51), USDNOK: mk(10.0, 9.94) };

test('DXY now and its change come from the six legs, and a missing leg gives no figure', () => {
  const d = dxyLive(M); assert.ok(d.ok); assert.ok(d.last > d.open); assert.ok(Math.abs(d.chgPct - (d.last / d.open - 1) * 100) < 1e-9);
  const { USDSEK, ...less } = M; const x = dxyLive(less); assert.equal(x.ok, false); assert.deepEqual(x.missing, ['USDSEK']);
});
test("each pair keeps its own sign and the bar takes the dollar's", () => {
  const a = dollarAgainst(M), eur = a.rows.find(r => r.ccy === 'EUR'); assert.ok(eur.chgPct < 0 && eur.usd > 0);
  assert.deepEqual([a.up, a.down, a.flat, a.missing.length], [8, 0, 1, 0]); assert.ok(a.rows[0].usd >= a.rows.at(-1).usd);
});
test('a driver is named only past the chance line', () => {
  assert.ok(Math.abs(chanceLine(60) - 0.258) < 0.001);
  const weak = movedWith({ f: { RATES: { r: 0.1 }, RISK: { r: -0.2 }, OIL: { r: 0.02 } } }); assert.match(weak.words, /none of the three/);
  const one = movedWith({ f: { RATES: { r: -0.5 }, RISK: { r: -0.2 }, OIL: { r: 0.02 } } }); assert.match(one.words, /against the US 2-year yield most: 25%/); assert.match(one.words, /S&P 500 and WTI oil are no more than chance/);
  assert.equal(movedWith(null).ok, false);
});
test('the next release, and the next high-impact one only when it is another', () => {
  const a = { impact: 'medium' }, b = { impact: 'high' }; assert.deepEqual(nextUs([a, b]), { first: a, high: b }); assert.deepEqual(nextUs([b, a]), { first: b, high: null }); assert.deepEqual(nextUs([]), { first: null, high: null });
});
test('the words', () => {
  assert.match(dollarWords({ dxy: dxyLive(M), against: dollarAgainst(M) }), /^DXY is up 0\.\d\d% since 00:00 London\. The dollar is up against 8 of 9 currencies and down against 0, flat against 1\./);
  assert.match(dollarWords({ against: { rows: [] } }), /No live price/);
});
test('the panel names both indices with their dates, and says when a source is missing', () => {
  const wm = { sections: [{ id: 'dollar', rows: [{ id: 'DXY', ok: true, level: 106.8, asOf: '2026-12-29', d1: 0.35 }, { id: 'BROAD', ok: true, level: 125.37, asOf: '2026-12-24', d1: -0.27 }] }] };
  const h = dollarHtml({ ml: { open: true, markets: M }, wm, moved: null, cot: null, events: [], now: at });
  assert.match(h, /26 currencies/); assert.match(h, /as of <b>24 Dec<\/b>/); assert.match(h, /Last New York close 106\.80, 29 Dec/); assert.match(h, /positioning report did not answer/); assert.doesNotMatch(h, /NaN|undefined/);
  assert.match(dollarHtml({ ml: null }), /did not answer/); assert.match(dollarHtml({}), /Loading/);
});
