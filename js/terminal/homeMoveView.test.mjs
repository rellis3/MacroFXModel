// How much a release usually moves its home currency: the file against the release book it is cut from, what the row and the sheet say, and what they say with little or no history.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadHomeMoves, loadBook, homeMovesFor, HOME_PATH } from '../core/releaseBook.js';
import { headText, ordText, wayText, sheetText, sheetLines, splitHtml, homeMoveHtml, homeOf, MIN } from './homeMoveView.js';
import { MIN_N } from '../releaseImpact.js';
import { homeMoveChecks } from '../jarvis/morningPanelsCheck.js';

const [H, B] = await Promise.all([loadHomeMoves(), loadBook()]), doc = JSON.parse(await readFile(HOME_PATH, 'utf8'));
const row = (country, event, o = {}) => ({ key: `${country}|${event}`, country, event, kind: 'release', impact: 'high', ...o });
const rows = [row('US', 'Non-Farm Employment Change'), row('US', 'CPI m/m (Dec)'), row('GB', 'CPI y/y'), row('CA', 'Overnight Rate', { kind: 'decision' }), row('US', 'President Speaks', { numberless: true })];
const M = homeMovesFor(H, B, rows), nfp = homeOf(M, rows[0].key), text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('every series carries the release book\'s own count, half-hour size and ordinary half hour for the same pair', () => {
  let n = 0;
  for (const s of doc.series) { const c = [...B.cells.values()].flat().find(x => x.country === s.country && x.event === s.event && x.instrument === s.pair); if (!c) continue; n++; assert.deepEqual([s.n, s.all.m30.med, s.ord30], [c.n, c.size.abs30, c.size.usual30], `${s.country} ${s.event}`); }
  assert.ok(n > 300, `${n} series compared`); assert.ok(doc.window.to <= '2025-04-08', 'nothing after the book ends: release-book-forward still has its look to come');
});
test('the three cases and the prints with no forecast add up to every print', () => {
  for (const s of doc.series) assert.equal(s.above.n + s.inline.n + s.below.n + s.noForecast, s.n, `${s.country} ${s.event}`);
});
test('the row says the pair, both horizons, the ordinary day and the count', () => {
  assert.equal(headText(nfp), 'EUR/USD usually 0.18% in 30 minutes, 0.27% by 21:00'); assert.equal(ordText(nfp), '· ordinary day 0.05% and 0.15% · 112 releases');
  assert.equal(homeOf(M, rows[2].key).pair, 'GBPUSD'); assert.ok(homeOf(M, rows[1].key), 'a month in brackets still finds its series'); assert.equal(homeOf(M, rows[4].key), null);
});
test('direction is a count with its interval, for the home currency, and nothing more', () => {
  assert.match(wayText(nfp), /^The dollar rose in the first 30 minutes 45 of 66 times after a number above forecast \(likely 56% to 78%\) and 16 of 45 times after one below \(likely 23% to 50%\)\./);
  const t = text(splitHtml(nfp)); assert.match(t, /too few to say: 1 release/); assert.match(t, /Usually out at the same minute: Average Hourly Earnings m\/m, Unemployment Rate/); assert.match(t, /Jan 2016 to Apr 2025/); assert.doesNotMatch(t, /\b(buy|sell|long|short)\b/i);
});
test('little history gives no figure, and a top release never measured is said', () => {
  assert.equal(MIN, MIN_N); const thin = { ...nfp, n: 6, all: { ...nfp.all, n: 6 } };
  assert.equal(headText(thin), 'EUR/USD: only 6 past releases measured, too few to give a usual move'); assert.doesNotMatch(homeMoveHtml(thin, 'k'), /%/);
  assert.match(homeMoveHtml(null, 'k', rows[3]), /never measured this one/); assert.equal(homeMoveHtml(null, 'k', rows[4]), ''); assert.equal(homeMoveHtml(null, 'k', row('CA', 'x', { impact: 'low' })), '');
});
test('the sheet prints one line a minute and pair, and none once the release is out', () => {
  const e = (key, o = {}) => ({ key, ms: 1, name: key, home: nfp, past: false, ...o }), L = sheetLines([e('Payrolls'), e('Jobless rate'), e('Later', { ms: 2 }), e('Gone', { ms: 0, past: true })]);
  assert.deepEqual([...L.keys()], ['Payrolls', 'Later']); assert.match(L.get('Payrolls'), /Jobless rate included/); assert.match(sheetText(nfp), /Above forecast 0\.19% and 0\.26%, in line too few \(1\), below 0\.16% and 0\.28%\. 112 releases to Apr 2025\./);
});
test('the live check holds the calendar to the study\'s own line and the sheet to the calendar', () => {
  const k = rows[0].key, cal = { data: { homeMoves: M, releaseImpact: { [k]: { market: 'EURUSD', country: 'US', event: 'NFP', usual30Pct: 0.182 } } } }, sheet = { sheets: { EURUSD: { events: { today: [{ key: k, home: nfp }] } } } };
  assert.deepEqual(homeMoveChecks({ cal, sheet }).same.map(x => Math.abs(x.items[0].value - x.items[1].value) <= x.tol), [true, true]);
});

test('the Fed minutes carry no figure and still say how much they usually move; no above or below side is offered', () => {
  const r = [{ key: 'm', event: 'FOMC Meeting Minutes', country: 'US', kind: 'release', numberless: true }, { key: 'x', event: 'Non-Farm Employment Change', country: 'US', kind: 'release', numberless: true }];
  const m = homeMovesFor(H, B, r), h = homeOf(m, 'm');
  assert.deepEqual(Object.keys(m.rows), ['m']);
  assert.equal(h.all.n, 67);
  assert.doesNotMatch(sheetText(h) + splitHtml(h), /forecast|In line/i);
});
