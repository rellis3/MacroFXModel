// Tests for js/terminal/marketTiles.js. Run: node --test js/terminal/marketTiles.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { tileGroups, tilesHtml } from './marketTiles.js';
const L = { GOLD: { chgPct: 1.5, nowU: 2.1 }, COPPER: { chgPct: 9.5, nowU: 10.2 }, EURUSD: { chgPct: -0.5, nowU: -2.6 }, USDJPY: { chgPct: 0.3, nowU: 1.9 }, EURGBP: { chgPct: 0.01, nowU: 0.1 }, NQ: { chgPct: -1.2, nowU: -1.7 }, SUGAR: { chgPct: 0.1 } };
test('each market lands in one family, the most unusual first, and a market with no yardstick is left out', () => {
  const g = tileGroups(L); assert.deepEqual(g.map(x => [x.name, x.xs.map(m => m.id)]), [['Metals', ['COPPER', 'GOLD']], ['Shares', ['NQ']], ['Against the dollar', ['EURUSD', 'USDJPY']], ['Currency against currency', ['EURGBP']]]);
});
test('colour is the direction, grey is a quiet market, and one wild market does not stretch the picture', () => { const h = tilesHtml(L); assert.match(h, /mtl-t u" data-mtl="COPPER" style="--w:3\.20;--a:0\.68"/); assert.match(h, /mtl-t d" data-mtl="EURUSD"/); assert.match(h, /mtl-t q" data-mtl="EURGBP"/); assert.match(h, /10 times its usual day/); assert.equal(tilesHtml({}), ''); });
const mon = { sections: [{ rows: [{ id: 'DE30', ok: true, d1: 0.12, z: 0.11, asOf: '2026-12-30', level: 26565 }, { id: 'JP225', ok: true, d1: -0.75, z: -0.38, asOf: '2026-12-31', level: 60048 }, { id: 'USD10y', ok: true, unit: 'bp', d1: 15, z: 3.2, asOf: '2026-12-31', level: 5.21 }] }] }, em = { pairs: { USDMXN: { ok: true, chg1d: 0.5, chg20d: 2.56, vol20: 9, date: '2026-12-31', last: 20 } } };
test('markets with one close a day have tiles too, each from its own close, and an earlier day is printed on the tile (the DAX could never have one)', async () => {
  const { closeGroups } = await import('./marketTiles.js'); assert.deepEqual(closeGroups({ monitor: mon, em }).map(g => [g.name, g.xs.map(x => x.id)]), [['Shares abroad', ['DE30', 'JP225']], ['10-year yields', ['USD10y']], ['Emerging currencies', ['USDMXN']]]);
  assert.deepEqual(closeGroups({ monitor: mon, L: { DE30: { nowU: 1, chgPct: 1 } } })[0].xs.map(x => x.id), ['JP225'], 'a market with a live tile is drawn once');
  const h = tilesHtml(L, { monitor: mon, em, day: '2026-12-31' }); assert.match(h, /late"[^>]*><b>DAX<\/b><span>\+0\.12%<\/span><small>Wed,? 30 Dec/); assert.match(h, /<b>US<\/b><span>5\.21% <i>\+0\.15<\/i>/); assert.match(h, /The peso shows appetite for risk/); assert.doesNotMatch(h, /undefined|NaN|data-mtl="DE30"/);
});
test('the day in one line: which kinds of market moved unusually, and whether the dollar pairs are one story', async () => {
  const { dayTheme } = await import('./marketTiles.js'), m = (chgPct, nowU) => ({ chgPct, nowU }), D = { GOLD: m(1.6, 2), COPPER: m(9, 9), EURUSD: m(-0.5, -2), GBPUSD: m(-0.3, -1), USDJPY: m(0.3, 1), USDCAD: m(0.3, 1), USDCHF: m(0.6, 2), NZDUSD: m(-0.5, -2), AUDUSD: m(0.07, 0.2) };
  assert.equal(dayTheme(D), 'Metals made the unusual moves today; the dollar rose against 6 of 7 currencies here, so most dollar pairs are one story.'); assert.equal(dayTheme({}), '');
});
