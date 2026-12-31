// node --test js/terminal/morningSheetView.test.mjs: the sheet and the board draw what the core composed, and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sheetHtml, boardHtml, ladderHtml, noChanceNotes, callHtml, ROW_H } from './morningSheetView.js';
import { answer, FOOT } from '../core/morningSheet.js';
import { OV_SUBS } from './overviewSubtabs.js';

const DATE = '2026-12-30', AM = Date.parse(`${DATE}T07:30:00Z`), o = 1.0628, mk = (open, k) => ({ open, last: open * 1.0002, hi: open * 1.0004, lo: open * 0.9995, u: open * 0.002 * k, rangeUsed: 0.2, at: AM - 60e3, ref: { pdh: open * (1 + 0.004 * k), pdl: open * (1 - 0.004 * k), pdc: open * 0.9998 } });
const L = (open, k) => ({ source: 'chosen', open, up: { p50: open * (1 + 0.002 * k), p75: open * (1 + 0.0035 * k), p90: open * (1 + 0.0053 * k) }, down: { p50: open * (1 - 0.002 * k), p75: open * (1 - 0.0035 * k), p90: open * (1 - 0.0053 * k) } });
const inp = (x = {}) => ({ live: { date: DATE, at: new Date(AM).toISOString(), markets: { EURUSD: mk(o, 1), SILVER: mk(42, 7) } }, run: { date: DATE, instruments: { EURUSD: { levels: L(o, 1) }, SILVER: { levels: L(42, 7) } } },
  fc: { date: DATE, instruments: { EURUSD: { ladder: { sigma_daily_pct: 0.33, sigma_used_pct: 0.33 } }, SILVER: { ladder: { sigma_daily_pct: 2.2, sigma_used_pct: 2.2 } } } }, chosen: { date: DATE, instruments: { EURUSD: { sigma_used_pct: 0.33, form: 'persist+iv' } } }, ru: { data: { markets: {} } }, calls: { data: { calls: { EURUSD: { call: 'FLAT', why: 'x' }, SILVER: { call: 'SHORT', why: 'y', evidence: { tag: 'U' } } } } },
  oi: {}, refs: null, cal: { data: { rows: [{ key: 'a', ms: AM + 36e5, ccy: 'EUR', event: 'CPI <flash>', impact: 'high' }], impact: { EURUSD: { key: 'a', usual30Pct: 0.2, ordinary30Pct: 0.05, times: 4, n: 30 } } } }, implied: { eurusd: { sigmaDayPct: 0.41, savedAtMs: AM - 36e5 } }, horizon: null, ...x });
const S = (n, x, now = AM) => answer([n], inp(x), now).sheets[n];

test('the ladder draws every level once, highest first, with the price in its place and a rail of the same height', () => {
  const s = S('EURUSD'), h = ladderHtml(s), ps = [...h.matchAll(/<span class="ms-p mono">([\d.]+)</g)].map(m => +m[1]);
  assert.equal(ps.length, s.rows.length + 1); assert.deepEqual(ps, [...ps].sort((a, b) => b - a)); assert.match(h, new RegExp(`height="${ps.length * ROW_H}"`)); assert.match(h, /ms-r now/); assert.equal((h.match(/ms-r near|ms-r near tr/g) ?? []).length, 2);
});
test('the sheet carries every part, escapes the wire, and never tells the reader to trade', () => {
  const h = sheetHtml(S('EURUSD'), { foot: FOOT });
  for (const w of ['How big a day', 'Releases today', 'CPI &lt;flash&gt;', 'Usual move in the half hour after: 0.2%, 4 times', 'Options price a day 24% bigger', 'one standard deviation of a day', 'Chosen forecast', 'already leans on option prices', 'What has led it', 'In words', 'How far, never which way', 'EUR/USD']) assert.ok(h.includes(w), w);
  assert.ok(!/\b(buy|sell|entry|target|stop loss)\b/i.test(h.replace(/<[^>]+>/g, ' '))); assert.doesNotMatch(h, /undefined|NaN|—/);
});
test('a market the model was not fitted on: one plain reason, no chances chip, its name whole', () => {
  const s = S('SILVER'), h = sheetHtml(s); assert.deepEqual(noChanceNotes(s), ['No chances for this market today: the reach model was not fitted on this market.']); assert.doesNotMatch(h, /chances: validated/); assert.match(h, /No option vol for this market/); assert.match(h, />SILVER</); assert.doesNotMatch(h, /SIL\/VER/);
  assert.match(callHtml(s.call), /SHORT · untested/);
});
test('after 22:00 there is a sentence and no zero chance; an older run says its lines are left out', () => {
  const h = sheetHtml(S('EURUSD', {}, Date.parse(`${DATE}T22:30:00Z`))); assert.match(h, /London day ended at 22:00/); assert.doesNotMatch(h, /\b0%<|under 1%/);
  assert.match(sheetHtml(S('EURUSD', { run: { date: '2026-12-29', instruments: { EURUSD: { levels: L(o, 1) } } } })), /forecast lines are not here yet/);
  assert.match(sheetHtml(S('EURUSD', { live: null })), /No live price for today yet/);
});
test('the board: a button per market that opens its sheet, and nothing when there is nothing', () => {
  const b = boardHtml(answer(['EURUSD', 'SILVER'], inp(), AM, { board: true })); assert.equal((b.match(/data-ms-open=/g) ?? []).length, 2); assert.match(b, /no option vol/); assert.match(b, /options 24% bigger/); assert.match(b, /08:30/); assert.equal(boardHtml(null), '');
});
test('both hosts are on the page inside their surfaces, and the board is the first block of Today', () => {
  const page = fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8'), tabs = fs.readFileSync(new URL('./terminalTabs.js', import.meta.url), 'utf8');
  assert.equal((page.match(/data-surface="panel\.ov\.morningboard"><div class="ms" data-ms-board>/g) ?? []).length, 2); assert.match(page, /morning-sheet\.css/); assert.match(page, /morningSheetView\.js/); assert.match(tabs, /data-surface="panel\.pair\.sheet"/); assert.equal(OV_SUBS[0].blocks[1], 'panel.ov.morningboard');   // 2026-12-30: second, after the currencies and pairs (owner's morning question)
});
