// node js/jarvis/forecastCheck.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { forecastGroups } from './forecastCheck.js'; import { checkSame } from './publishedCheck.js';
const ladder = { session_date: '2026-12-29', instruments: { EURUSD: { hl: { p50: 0.46 }, oh: { p50: 0.19, p75: 0.34, p90: 0.51 }, ol: { p50: 0.2, p75: 0.36, p90: 0.52 } } } };
const card = { levels: { source: 'chosen', open: 1.06728, up: { p50: 1.06931, p75: 1.07091, p90: 1.07272 }, down: { p50: 1.06515, p75: 1.06344, p90: 1.06173 } } };
const run = { date: '2026-12-29', head: { book: { instruments: { EURUSD: card } } } }, read = { cards: { EURUSD: { range: { lines: 'chosen', hlP50: 0.46 } } } };
test('the desk card lines are the chosen forecast on the open; another method under the same name is a fault', () => {
  const g = forecastGroups({ run, ladder, read }); assert.equal(g.length, 7); assert.deepEqual(checkSame(g), []);
  const bad = structuredClone(run); bad.head.book.instruments.EURUSD.levels.up.p75 = 1.07151;
  assert.equal(checkSame(forecastGroups({ run: bad, ladder, read })).length, 1);
});
test('another session, a standard-forecast card or a missing route is not compared', () => {
  assert.equal(forecastGroups({ run: { ...run, date: '2026-12-28' }, ladder }).length, 0);
  assert.equal(forecastGroups({ run: { ...run, head: { book: { instruments: { EURUSD: { levels: { ...card.levels, source: 'plain' } } } } } }, ladder }).length, 0);
  assert.deepEqual(forecastGroups(), []);
});
