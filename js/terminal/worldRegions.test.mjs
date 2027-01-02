// node js/terminal/worldRegions.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { regionRows, regionsHtml, pairSay } from './worldRegions.js';
const r = (id, d1, o = {}) => ({ id, ok: true, asOf: '2026-12-31', d1, level: 5, z: 1, ...o });
const monitor = { sections: [{ rows: [r('SPX500', -1.07), r('USD10y', 15, { level: 5.21 }), r('DXY', 0.46), r('EU50', -0.1, { asOf: '2026-12-30' }), r('EURUSD', -0.53), r('GBP10y', 6.9, { asOf: '2026-12-17', level: 5.04 }), r('UK100', 0.23), r('JP225', -0.75), r('USDJPY', 0.35), r('HK33', 0.61)] }] }, em = { pairs: { USDCNH: { ok: true, chg1d: 0.11, last: 6.67, date: '2026-12-31' } } };
test('one economy a row; a currency is told from its own side; the yuan comes from the emerging-market gauges', () => {
  const b = regionRows({ monitor, em }), of = n => b.rows.find(x => x.n === n); assert.equal(b.day, '2026-12-31'); assert.equal(of('Japan').fx.c, -0.35); assert.equal(of('China').fx.c, -0.11); assert.equal(of('China').eq.c, 0.61); assert.equal(of('US').say, 'dearer borrowing weighing on shares');
  assert.equal(regionRows({ monitor: null }), null);
  // the mainland index leads when it is held; Hong Kong stands in when it is not
  const c = regionRows({ monitor: { sections: [{ rows: [...monitor.sections[0].rows, r('CSI300', 0.89)] }] }, em }).rows.find(x => x.n === 'China').eq; assert.equal(c.c, 0.89); assert.match(c.name, /CSI 300/); assert.match(of('China').eq.name, /Hong Kong/);
});
test('Tokyo does not trade on 31 December, and a figure from an earlier day prints its day and is not read beside the others', () => {
  assert.equal(regionRows({ monitor }).rows.find(x => x.n === 'Japan').eq.shut, 'Tokyo was shut'); assert.match(regionsHtml({ monitor }), /wr-c q old[^>]*><b>\u22120\.1%<\/b><small>Euro Stoxx 50<\/small><small class="wr-d">Wed,? 30 Dec/);
  assert.equal(pairSay({ c: -1, at: '2026-12-30' }, { c: 10, at: '2026-12-31' }), '');
});
test('a late UK yield takes the futures estimate of the same day only, and says so', () => {
  const bonds = { today: { R: { bp: 6.9 } } }, a = regionsHtml({ monitor, bonds, date: '2026-12-31' }), b = regionsHtml({ monitor, bonds, date: '2027-01-04' }); assert.match(a, /about \+0\.07<\/b><small>estimate from futures; last official 5\.04% on Thu,? 17 Dec/); assert.doesNotMatch(b, /estimate from futures/); assert.doesNotMatch(a, /undefined|NaN|null/);
});
