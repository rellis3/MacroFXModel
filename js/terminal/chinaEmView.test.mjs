// The China and emerging markets card. node --test js/terminal/chinaEmView.test.mjs   (the board's own tests, with the card's wording: js/chinaEm.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { chinaEmHtml } from './chinaEmView.js';

test('the card: six China tiles, two spreads, a row per EM bank, every figure dated; text escaped; nothing when the board is down', () => {
  const m = (value, date) => ({ value, date, yearAgo: value + 0.1, behind: false, spark: [1, 2, 3, value] });
  const d = { ok: true, note: 'Described <b>', errors: {}, china: { policy: { rate: 3, cycle: 'on hold', change12m: 0, date: '2026-12-19' }, y10: m(1.65, '2026-10'), cpi: m(0.6, '2026-11'), exports: m(28.58, '2026-11'), confidence: m(-1.2, '2026-11'), cnh: { last: 6.6809, chg20d: 0.29, date: '2026-12-24' } },
    em: { credit: { corp: { bp: 193, chg20d: -10, pct1y: 94, date: '2026-12-23', spark: [150, 160, 193] }, hy: null }, rows: [{ id: 'BR', name: 'Brazil', policy: { rate: 13.75, cycle: 'on hold after cuts' }, cpi: { value: 4.82, date: '2026-11' }, real: 8.93 }] } };
  const h = chinaEmHtml(d);
  assert.equal((h.match(/class="bv-tile"/g) ?? []).length, 8);
  for (const s of ['3.00%', '1.65%', 'Oct 26', 'monthly average', '28.6%', 'a balance, not a PMI', '6.6809', '193bp', '19 Dec', 'Brazil', '13.75%', '+8.9%', 'FRED did not answer']) assert.ok(h.includes(s), s);
  assert.ok(h.includes('Described &lt;b&gt;') && !h.includes('Described <b>'));
  assert.equal(chinaEmHtml({ ok: false }), ''); assert.equal(chinaEmHtml(null), '');
});
