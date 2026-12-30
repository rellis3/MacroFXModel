import test from 'node:test'; import assert from 'node:assert/strict';
import { forecastGroups } from './forecastCheck.js'; import { checkSame } from './publishedCheck.js';
const q = { session: '2026-12-31', levels: { EURUSD: { oh_p50: 0.2, ol_p50: 0.2 } } };
const run = v => ({ date: '2026-12-31', head: { book: { instruments: { EURUSD: { levels: { source: 'qlike', open: 1, up: { p50: v }, down: { p50: 0.998 } } } } } } });
test('a card on the QLIKE lines is held against that board; the Letter\'s day size against the terminal\'s', () => {
  const g = forecastGroups({ run: run(1.002), qlike: q }); assert.equal(g.length, 2); assert.ok(Math.abs(g[0].items[0].value - g[0].items[1].value) < 1e-9);
  assert.ok(Math.abs(forecastGroups({ run: run(1.004), qlike: q })[0].items[0].value - 1.002) > 1e-3); assert.equal(forecastGroups({ run: run(1.002), qlike: { ...q, session: '2026-12-30' } }).length, 0);
  const facts = { ranges: { date: '2026-12-31', rows: { NQ: { p50: 2.34 } } } }, used = { data: { date: '2026-12-31', markets: { NQ: { medianPct: 1.476 } } } };
  const h = forecastGroups({ facts, used }); assert.equal(h.length, 1); assert.match(h[0].items[0].route, /Letter/); assert.equal(typeof checkSame, 'function');
});
