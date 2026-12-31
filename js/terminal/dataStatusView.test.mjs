// The Data status tab (site review 2026-12-27): stopped and late data sorted by who has to act. node --test js/terminal/dataStatusView.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dataStatus, dataStatusHtml, bucketOfIssue, BUCKETS } from './dataStatusView.js';

const board = { ok: true, cells: {
  AUD: { retail: { stopped: true, event: 'Retail Sales m/m', ms: Date.UTC(2025, 6, 2), engine: { score: -0.91, asOf: '2026-10-01' } },
    cpi: { stopped: false, stale: false, event: 'CPI y/y', ms: Date.UTC(2026, 11, 1) } },
  NZD: { cpi: { stopped: false, stale: true, event: 'CPI y/y', ms: Date.UTC(2026, 6, 20), ageDays: 160, cadence: 'quarterly' } },
} };
const quality = { ok: true, checkedAt: '2026-12-28T07:34:44.031Z', datasets: {
  'yield-2y': { status: 'fail', issues: [
    { key: 'CHF', id: 'fresh', status: 'fail', why: 'CHF 2y: the newest official print (2026-11-30) is 20 business days old, limit 2: SNB rendoeid has published nothing newer' },
    { key: 'CHF', id: 'schedule', status: 'warn', why: 'stale: 20 sessions behind. Past what a holiday explains — check the job.' },
    { key: 'EUR', id: 'schedule', status: 'warn', why: 'lagging: 3 sessions behind where a 1-day cadence should be. Usually a holiday or a slow publisher.' }] },
  'rates-read': { status: 'warn', issues: [
    { key: 'CHF', id: 'fresh-2y', status: 'warn', why: 'CHF 2y: the newest official print is dated 2026-11-30, 20 business days old (limit 2): SNB rendoeid has published nothing newer' },
    { key: 'CHF', id: 'common-date', status: 'warn', why: 'the newest date both CHF and USD hold is dated 2026-11-30' },
    { key: 'NZD', id: 'fresh-2y', status: 'warn', why: 'no 2y series held for NZD (no source: RBNZ blocks automated access)' }] },
  'laptop-jobs': { status: 'fail', issues: [{ key: 'MacroFX FOP capture', id: 'exit', status: 'fail', why: 'exit 1 at 2026-12-28 07:15 UTC' }] },
  'state-policy': { status: 'warn', issues: [{ key: 'state', id: 'inherited', status: 'warn', why: 'cb-pricing warn; yield-2y fail' }] },
  oi: { status: 'fail', issues: [{ key: 'US30_USD', id: 'thin', status: 'fail', why: 'only 40 contracts are open across every listed expiry: too few for a reading' }] },
}, engines: { 'world-rates': { status: 'warn', issues: [{ key: 'world-rates', id: 'schedule', status: 'warn', why: 'stale: 19 sessions behind. Past what a holiday explains — check the job.' }] } } };
const health = { ok: 1, rows: [
  { id: 'a', label: 'Gold ETF flows', kind: 'feed', last: '2026-12-15', state: 'stale', why: '9 sessions behind. Past what a holiday explains — check the job.' },
  { id: 'b', label: 'OANDA daily candles', kind: 'feed', last: '2026-12-23', state: 'lagging', why: '3 sessions behind' },
  { id: 'c', label: 'Morning brief', kind: 'manual', last: '2026-11-09', state: 'snapshot', why: 'written by hand' },
  { id: 'd', label: 'Fib bot state', kind: 'retired', last: null, state: 'retired', why: 'Retired: bot switched off' },
  { id: 'e', label: 'Some store', kind: 'feed', last: null, state: 'unknown', why: 'no last-update time reported' },
  { id: 'f', label: 'COT', kind: 'feed', last: '2026-12-24', state: 'fresh', why: '' }] };

test('a release that stopped printing is "ended at the source", with the date and what still stands in for it', () => {
  const s = dataStatus({ health, quality, board, today: '2026-12-28' });
  const r = s.buckets.ended.find(x => x.name.startsWith('AUD retail sales'));
  assert.equal(r.last, '2025-07-02');
  // 2026-12-29: the score comes from another series, so the row says so instead of implying a dead feed drives a live score
  assert.match(r.why, /score does not come from it: it reads -0\.91 from another retail sales series, whose newest month is 2026-10-01/);
  assert.ok(s.buckets.ended.some(x => x.name === 'rates-read: NZD'), 'a series with no source is ended, not late');
  // 2026-12-29: five months past is its own bucket, not "late, usually a holiday"
  assert.ok(s.buckets.overdue.some(x => x.name.startsWith('NZD inflation')) && !s.buckets.late.some(x => x.name.startsWith('NZD inflation')));
});

test('a silent publisher is listed once: not also as late or as ours, and not repeated by the read that inherits it', () => {
  const s = dataStatus({ health, quality, board, today: '2026-12-28' });
  assert.deepEqual(s.buckets.publisher.map(x => [x.name, x.last]), [['yield-2y: CHF', '2026-11-30']]);
  const all = Object.values(s.buckets).flat().map(x => x.name);
  assert.equal(all.filter(n => /CHF/.test(n)).length, 1);
  assert.ok(!all.some(n => n.startsWith('state-policy')), 'an inherited warning points at a row already listed');
  assert.ok(s.buckets.late.some(x => x.name === 'yield-2y: EUR'));
});

test('our own pulls and laptop jobs are the list to act on; a thin market is a warning, not a stopped feed', () => {
  const s = dataStatus({ health, quality, board, today: '2026-12-28' });
  assert.deepEqual(s.buckets.ours.map(x => x.name).sort(), ['Gold ETF flows', 'laptop-jobs: MacroFX FOP capture', 'world-rates']);
  assert.deepEqual(s.buckets.other.map(x => x.name), ['oi: US30_USD']);
  assert.deepEqual([s.counts.byhand, s.counts.retired, s.counts.untimed, s.fresh, s.total], [1, 1, 1, 1, 6]);
  assert.equal(bucketOfIssue('fci-board', { id: 'errors', why: '1 input failed: BIS HTTP 503' }), 'ours');
});

test('a check that did not answer is named, never read as clean', () => {
  const s = dataStatus({ health: null, quality: { ok: false }, board });
  assert.deepEqual(s.missing, ['the core quality check', 'the feed timing check']);
  assert.match(dataStatusHtml(s), /Did not answer, so not shown below: the core quality check, the feed timing check/);
});

test('the page: a count tile per leading bucket, every bucket a section, the folded ones closed, text escaped', () => {
  const s = dataStatus({ health: { rows: [{ id: 'x', label: '<b>odd</b>', kind: 'feed', last: '2026-12-01', state: 'stale', why: 'check' }] }, quality, board });
  const html = dataStatusHtml(s);
  for (const b of BUCKETS) assert.ok(html.includes(`id="ds-${b.id}"`), b.id);
  assert.equal((html.match(/class="ds-tile /g) ?? []).length, BUCKETS.filter(b => b.open).length + 1);
  assert.ok(html.includes('&lt;b&gt;odd&lt;/b&gt;') && !html.includes('<b>odd</b>'));
  assert.match(html, /<details class="card ds-sec" id="ds-retired">/);
  assert.match(html, /<details class="card ds-sec" id="ds-ended" open>/);
});

test('a price feed that stopped is ended, not ours; a reading from a silent publisher\'s own files waits on that publisher', () => {
  assert.equal(bucketOfIssue('rates-regime', { id: 'cached-after-failure', why: 'an older copy, served after a rebuild failed: the US 2y CFD / NAS100 bars end 2026-12-04 21:45 UTC (564.5h ago)' }), 'ended');
  const q = { ok: true, datasets: {
    'yield-2y': { issues: [{ key: 'GBP', id: 'fresh', status: 'fail', why: 'GBP 2y: the newest official print (2026-12-17) is 7 business days old, limit 2: BoE GLC has published nothing newer' }] },
    'cb-pricing': { issues: [{ key: 'GBP', id: 'schedule', status: 'warn', why: 'stale: 7 sessions behind. Past what a holiday explains — check the job.' }, { key: 'JPY', id: 'schedule', status: 'warn', why: 'stale: 9 sessions behind. Past what a holiday explains — check the job.' }] } }, engines: {} };
  const s = dataStatus({ health: { rows: [] }, quality: q, board: { ok: true, cells: {} } });
  assert.deepEqual(s.buckets.publisher.map(r => [r.name, r.last]), [['cb-pricing: GBP', '2026-12-17'], ['yield-2y: GBP', '2026-12-17']]);
  assert.deepEqual(s.buckets.ours.map(r => r.name), ['cb-pricing: JPY'], 'a bank with no silent publisher stays ours');
});
test('a job that wrote its stores and then marked itself down is worth a look, not ours to fix; one that wrote nothing still is', () => {
  assert.equal(bucketOfIssue('laptop-jobs', { id: 'oi', why: 'its own verdict: NOT OK - capture fell short' }), 'other');
  assert.equal(bucketOfIssue('laptop-jobs', { id: 'roe', why: 'last run ended with an error, but it wrote its stores after it started' }), 'other');
  assert.equal(bucketOfIssue('laptop-jobs', { id: 'oi', why: 'last run ended with an error' }), 'ours');
  assert.equal(bucketOfIssue('desk-week', { id: 'x', why: 'no week view yet' }), 'other');
});
