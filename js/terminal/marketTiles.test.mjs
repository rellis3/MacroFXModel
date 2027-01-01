// Tests for js/terminal/marketTiles.js. Run: node --test js/terminal/marketTiles.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { tileGroups, tilesHtml } from './marketTiles.js';
const L = { GOLD: { chgPct: 1.5, nowU: 2.1 }, COPPER: { chgPct: 9.5, nowU: 10.2 }, EURUSD: { chgPct: -0.5, nowU: -2.6 }, USDJPY: { chgPct: 0.3, nowU: 1.9 }, EURGBP: { chgPct: 0.01, nowU: 0.1 }, NQ: { chgPct: -1.2, nowU: -1.7 }, SUGAR: { chgPct: 0.1 } };
test('each market lands in one family, the most unusual first, and a market with no yardstick is left out', () => {
  const g = tileGroups(L); assert.deepEqual(g.map(x => [x.name, x.xs.map(m => m.id)]), [['Metals', ['COPPER', 'GOLD']], ['Shares', ['NQ']], ['Against the dollar', ['EURUSD', 'USDJPY']], ['Currency against currency', ['EURGBP']]]);
});
test('colour is the direction, grey is a quiet market, and one wild market does not stretch the picture', () => { const h = tilesHtml(L); assert.match(h, /mtl-t u" data-mtl="COPPER" style="--w:3\.20;--a:0\.68"/); assert.match(h, /mtl-t d" data-mtl="EURUSD"/); assert.match(h, /mtl-t q" data-mtl="EURGBP"/); assert.match(h, /10 times its usual day/); assert.equal(tilesHtml({}), ''); });
