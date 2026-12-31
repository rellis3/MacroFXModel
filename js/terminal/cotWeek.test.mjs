// node js/terminal/cotWeek.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cotWeek, fillCotWeek } from './cotWeek.js';

test('adding and cutting follow the size of the position, not the sign of the change', () => {
  assert.equal(cotWeek({ net: -40599, week: { contracts: -22379 } }, 'JPY').text, 'adding to a net short in the yen futures: 22,379 contracts more than the report before');
  assert.equal(cotWeek({ net: -16754, week: { contracts: 3298 } }, 'NZD').word, 'cutting');
  assert.equal(cotWeek({ net: 104473, week: { contracts: -1178 } }, 'GOLD').word, 'cutting');
  assert.equal(cotWeek({ net: 22614, week: { contracts: 1251 } }, 'AUD').word, 'adding');
});
test('a change of side is named as one, and a missing figure says nothing', () => {
  assert.equal(cotWeek({ net: 500, week: { contracts: 900 } }, 'EUR').text, 'switched in the euro futures from net short to net long in the week');
  assert.equal(cotWeek({ net: 500 }, 'EUR'), null);
  assert.equal(cotWeek(null), null);
});
test('a row on another report stays empty', async () => {
  const a = { dataset: { cotweek: 'EUR', rep: '2026-12-28' } }, b = { dataset: { cotweek: 'EUR', rep: '2026-12-21' } };
  await fillCotWeek({ querySelectorAll: () => [a, b] }, async () => ({ data: { markets: { EUR: { net: -10, reportDate: '2026-12-28', week: { contracts: -4 } } } } }));
  assert.equal(a.textContent, 'adding, 4 contracts'); assert.equal(b.textContent, '');
});
