// The FRED re-check (js/fredRecheck.js): corrections folded in on read, the raw store untouched.
//   node --test js/fredRecheck.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fredCheckPatches, applyFredCheck, rowKey } from './fredRecheck.js';

const T = iso => Date.parse(iso);
// the store as it was: each payrolls row one release late, with revision links built on the wrong numbers
const rows = [
  { country: 'US', event: 'Non-Farm Employment Change', ms: T('2026-09-04T12:30:00Z'), actual: '22K', estimate: '75K', src: 'fred:PAYEMS' },
  { country: 'US', event: 'Non-Farm Employment Change', ms: T('2026-10-02T12:30:00Z'), actual: '162K', estimate: '89K', src: 'fred:PAYEMS', revised: '133K', revisedAt: T('2026-11-06T13:30:00Z'), revisedDelta: '−29K' },
  { country: 'US', event: 'Non-Farm Employment Change', ms: T('2026-11-06T13:30:00Z'), actual: '29K', estimate: '65K', src: 'fred:PAYEMS', revision: { of: T('2026-10-02T12:30:00Z'), was: '162K', now: '133K', delta: '−29K' } },
  { country: 'US', event: 'CPI m/m', ms: T('2026-11-10T13:30:00Z'), actual: '0.4%', estimate: '0.3%', src: 'fred:CPIAUCSL' },
];
// what the corrected vintages say
const results = new Map([
  [rowKey(rows[0]), { actual: '162K', prior: '79K' }],
  [rowKey(rows[1]), { actual: '29K', prior: '133K' }],
  [rowKey(rows[2]), { actual: '165K', prior: '60K' }],
  [rowKey(rows[3]), { actual: '0.4%', prior: '0.6%' }],
]);

test('patches: the shifted actuals are corrected and the revision links rebuilt on the corrected numbers; an agreeing row is left alone', () => {
  const { patches, changed } = fredCheckPatches(rows, results);
  assert.deepEqual(changed.map(c => [c.was, c.now]), [['22K', '162K'], ['162K', '29K'], ['29K', '165K']]);
  const p2 = patches[rowKey(rows[2])];
  assert.equal(p2.set.actual, '165K');
  assert.deepEqual(p2.set.revision, { of: rows[1].ms, was: '29K', now: '60K', delta: '+31K' }, 'September first printed 29K, now 60K');
  assert.equal(patches[rowKey(rows[1])].set.revised, '60K');
  assert.equal(patches[rowKey(rows[3])], undefined, 'CPI agrees, no patch');
});

test('applied on read: corrected rows carry the fix and say what they were; the raw rows are not changed', () => {
  const { patches } = fredCheckPatches(rows, results);
  const out = applyFredCheck(rows, { patches, checkedAt: '2026-12-05T10:00:00Z' });
  assert.equal(out[2].actual, '165K'); assert.deepEqual(out[2].fredCheck, { was: '29K', checkedAt: '2026-12-05T10:00:00Z' });
  assert.equal(rows[2].actual, '29K', 'raw row untouched');
  assert.equal(out[3], rows[3]);
  // a row filled again since (its actual is no longer the one the patch was made against) is left alone
  const refilled = rows.map((r, i) => (i === 2 ? { ...r, actual: '165K' } : r));
  assert.equal(applyFredCheck(refilled, { patches })[2].fredCheck, undefined);
  assert.equal(applyFredCheck(rows, null), rows);
});

// Validation 2026-12-11/12: production served these rows (GET /api/release-history, US payrolls) with no re-check saved. The hand-read ALFRED
// first prints are folded in on every read, so the read corrects them without the POST job; a saved re-check still wins row by row.
const { effectiveCheck, FIRST_PRINTS } = await import('./fredRecheck.js');
const live = [
  { country: 'US', event: 'Non-Farm Employment Change', ms: 1786105800000, time: '2026-08-07 12:30:00', actual: '-23K', estimate: '85K', prev: '20K' },
  { country: 'US', event: 'Non-Farm Employment Change', ms: 1788525000000, time: '2026-09-04 12:30:00', actual: '162K', estimate: '55K', prev: '21K' },
  { country: 'US', event: 'Non-Farm Employment Change', ms: 1790944200000, time: '2026-10-02 12:30:00', actual: '162K', estimate: '89K', prev: '162K', src: 'fred:PAYEMS', srcV: 2,
    revised: '133K', revisedAt: 1793971800000, revisedDelta: '−29K', revision: { of: 1743708600000, was: '228K', now: '21K', delta: '−207K' } },
  { country: 'US', event: 'Non-Farm Employment Change', ms: 1793971800000, time: '2026-11-06 13:30:00', actual: '29K', estimate: '65K', prev: '29K', src: 'fred:PAYEMS', srcV: 2,
    revised: '144K', revisedAt: 1796391000000, revisedDelta: '+115K', revision: { of: 1790944200000, was: '162K', now: '133K', delta: '−29K' } },
  { country: 'US', event: 'Non-Farm Employment Change', ms: 1796391000000, time: '2026-12-04 13:30:00', actual: '-6K', estimate: '92K', prev: '165K', revision: { of: 1793971800000, was: '29K', now: '144K', delta: '+115K' } },
  { country: 'US', event: 'CPI m/m', ms: 1796391000000, actual: '0.4%', estimate: '0.3%' },
];

test('the read corrects the two shifted payrolls with no saved re-check: Sep 29K (a miss vs 89K), Oct 165K (a beat vs 65K)', () => {
  assert.equal(FIRST_PRINTS.filter(p => p.event === 'Non-Farm Employment Change').length, 4);
  const out = applyFredCheck(live, effectiveCheck(live, null));
  const by = d => out.find(r => r.time?.startsWith(d) && r.event.startsWith('Non-Farm'));
  assert.equal(by('2026-10-02').actual, '29K'); assert.equal(by('2026-10-02').fredCheck.was, '162K');
  assert.equal(by('2026-11-06').actual, '165K'); assert.equal(by('2026-11-06').fredCheck.was, '29K');
  assert.equal(by('2026-09-04').actual, '162K'); assert.equal(by('2026-09-04').fredCheck, undefined, 'already right: actual untouched');
  assert.equal(by('2026-12-04').actual, '-6K');
  // the revision links are rebuilt on the corrected numbers
  assert.deepEqual(by('2026-12-04').revision, { of: 1793971800000, was: '165K', now: '144K', delta: '−21K' });
  assert.deepEqual(by('2026-11-06').revision, { of: 1790944200000, was: '29K', now: '60K', delta: '+31K' });
  assert.deepEqual(by('2026-10-02').revision, { of: 1788525000000, was: '162K', now: '133K', delta: '−29K' }, 'not the 2025-04 print across the store hole');
  assert.equal(by('2026-10-02').revised, '60K'); assert.equal(by('2026-11-06').revised, '144K');
  assert.equal(out.find(r => r.event === 'CPI m/m'), live.at(-1), 'other series untouched');
  assert.equal(live[3].actual, '29K', 'raw rows not changed');
});

test('the other shifted prints of the sweep: US PPI 2026-11-13 stored 1.3% (z +3) reads 0.3%, a small miss against 0.4%', () => {
  const rows = [{ country: 'US', event: 'PPI m/m', ms: 1792067400000, actual: '1.3%', estimate: '0.6%' }, { country: 'US', event: 'PPI m/m', ms: 1794576600000, actual: '1.3%', estimate: '0.4%', src: 'fred:PPIFIS' },
    { country: 'US', event: 'Unemployment Claims', ms: 1795613400000, actual: '189K', estimate: '201K' }, { country: 'US', event: 'Unemployment Claims', ms: 1796304600000, actual: '189K', estimate: '192K' },
    { country: 'US', event: 'Unemployment Claims', ms: 1796909400000, actual: '193K', estimate: '192K', revision: { of: 1796304600000, was: '189K', now: '181K', delta: '−8K' } }];
  const out = applyFredCheck(rows, effectiveCheck(rows, null));
  assert.equal(out[1].actual, '0.3%'); assert.deepEqual(out[1].revision, { of: 1792067400000, was: '1.3%', now: '1.4%', delta: '+0.1%' });
  assert.equal(out[3].actual, '181K'); assert.equal(out[4].actual, '193K'); assert.equal(out[4].revision, undefined, 'the 12-10 claims revision was built on the wrong 189K: gone');
});

test('a saved re-check overrides the hand-read prints row by row; rows already right produce no patch', () => {
  const k = rowKey(live[3]);
  const saved = { checkedAt: '2026-12-20T00:00:00Z', patches: { [k]: { was: '29K', set: { actual: '166K' }, unset: [] } } };
  const out = applyFredCheck(live, effectiveCheck(live, saved));
  assert.equal(out[3].actual, '166K'); assert.equal(out[2].actual, '29K');
  const fixed = applyFredCheck(live, effectiveCheck(live, null));
  const again = effectiveCheck(fixed, null);
  assert.equal(again, null, 'once the rows hold the first prints nothing is patched');
});
