import test from 'node:test'; import assert from 'node:assert/strict';
import { economyLineHtml, CSS } from './economyLineView.js';
const rows = [{ id: 'US', ccy: 'USD', name: 'United States', verdict: 'Growing, prices too hot, bank expected to raise', growth: { v: 1.1, dir: 1, period: 'Q3 26', now: { v: 0.2, yearly: 0.8, period: 'Q4 26', src: 'Atlanta Fed' } }, inflation: { v: 3.7, prev: 3.7, dir: 0, gap: 1.7, aim: { lo: 2, hi: 2, text: '2%' }, core: 2.9, period: 'Nov 26', word: { k: 'hot' } }, jobs: { v: 4, dir: -1, period: 'Nov 26' }, bank: { name: 'Fed', rate: 4.125, rateText: '4.00 to 4.25%', bp12: 64.5, by: '2027-11-17', dir: 1 }, next: { name: 'inflation (CPI)', ms: Date.UTC(2027, 0, 13), about: false } },
  { id: 'CN', ccy: 'CNY', name: 'China', verdict: 'Growth outlook below usual, bank on hold', growth: { v: null, index: 96.5, dir: -1, period: 'Nov 26', src: 'OECD' }, inflation: null, jobs: null, bank: { name: 'PBoC', rate: 3, rateText: '3.00%', bp12: null, change3m: 0, dir: 0 }, next: null }];
const env = { ok: true, data: { rows, say: ['One.', 'Two.'], rules: { growth: 'g', prices: 'p', bank: 'b' }, missing: [] } };
test('a row per economy: the verdict, each figure with its period, and "not held" where nothing is', () => {
  const h = economyLineHtml(env); assert.equal((h.match(/role="listitem"/g) ?? []).length, 2); assert.match(h, /Growing, prices too hot/); assert.match(h, /Q3 26/); assert.match(h, /aim 2%/); assert.match(h, /\+0\.65|\+0\.64/); assert.match(h, /points priced by Nov 27/); assert.match(h, /not held/); assert.match(h, /GDP not held/); assert.match(h, /13 Jan/);
  assert.doesNotMatch(h, /undefined|NaN|null/); assert.equal((h.match(/data-ecl="/g) ?? []).length, 1, 'China has no Currencies page');
});
test('compact: the same verdicts, without jobs, the next release or the rules', () => {
  const h = economyLineHtml(env, { compact: true }); assert.match(h, /class="ecl card sm"/); assert.match(h, /Growing, prices too hot/); assert.doesNotMatch(h, /Out of work|How the verdict|Two\.|ecl-c n/); assert.ok(h.length < economyLineHtml(env).length);
  assert.equal(economyLineHtml(null), ''); assert.equal(economyLineHtml({ data: { rows: [] } }), ''); assert.equal(globalThis.economyLineHtml, economyLineHtml);
});
test('theme tokens only, and the page loads and places it', async () => {
  assert.doesNotMatch(CSS, /#[0-9a-f]{3,6}\b|rgba?\(\d/i); const { readFileSync } = await import('node:fs'), p = readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8'); assert.match(p, /js\/terminal\/economyLineView\.js/); assert.match(p, /sf\('panel\.macro\.economyline'/);
});
