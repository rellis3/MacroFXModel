import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__DATA_CHIP_TEST__ = true;
const { dataChipState } = await import('./dataChip.js');

const pack = { ok: true, decision: 'run', health: { usable: 132, total: 139 } };
test('green only when the pack, the core and the laptop are all clean', () => {
  const s = dataChipState({ dq: pack, quality: { ok: true, datasets: { a: { status: 'pass' } }, engines: {} }, jobs: { ok: true, data: { counts: { fail: 0, warn: 0 }, ibGateway: { process: true, port4002: true }, jobs: [] } } });
  assert.equal(s.cls, 'up'); assert.equal(s.text, 'data 132/139');
});
test('a failing core dataset turns a green pack red and is named', () => {
  const s = dataChipState({ dq: pack, quality: { ok: true, datasets: { oi: { status: 'fail', issues: [{ why: 'units fault' }] }, cot: { status: 'warn', issues: [] } }, engines: {} } });
  assert.equal(s.cls, 'dn'); assert.match(s.text, /core 1 failing/); assert.match(s.title, /Failing: options open interest: units fault/); assert.match(s.title, /Late: futures positioning/);   // 2026-12-29: the hover names datasets in words, and the part concerned
  const p = dataChipState({ dq: pack, quality: { ok: true, datasets: { 'cb-pricing': { status: 'warn', items: 7, issues: [{ key: 'GBP', status: 'warn', why: 'stale: 8 sessions behind.' }] } }, engines: {} } });
  assert.match(p.title, /Late: central-bank pricing, GBP only: stale: 8 sessions behind. The other parts of this store are current./);
});
test('laptop: a failing job or a dead gateway is red, silence is amber', () => {
  assert.equal(dataChipState({ dq: pack, jobs: { ok: true, data: { counts: { fail: 5 }, jobs: [{ name: 'download ZQ data', status: 'fail' }] } } }).cls, 'dn');
  const gw = dataChipState({ dq: pack, jobs: { ok: true, data: { counts: { fail: 0 }, ibGateway: { process: false, port4002: false } } } });
  assert.equal(gw.cls, 'dn'); assert.match(gw.text, /gateway down/);
  const quiet = dataChipState({ dq: pack, jobs: { ok: true, stale: true, staleWhy: 'no report from the laptop', data: { counts: {} } } });
  assert.equal(quiet.cls, 'gold'); assert.match(quiet.text, /laptop silent/);
});
test('stale feeds inside the pack count are amber, a hold is red, an unanswered core check is amber', () => {
  assert.equal(dataChipState({ dq: { ...pack, health: { usable: 132, total: 139, stale: 11 } } }).cls, 'gold');
  assert.equal(dataChipState({ dq: { ...pack, decision: 'hold' } }).cls, 'dn');
  assert.equal(dataChipState({ dq: pack, quality: { ok: false } }).cls, 'gold');
  assert.equal(dataChipState({}).text, 'data \u2013');
});

test('one answer: once the Data status counts are in, the chip says them (and only them); the colour is still the worst of the three reads', async () => {
  const { statusText } = await import('./dataChip.js');
  assert.equal(statusText({ counts: { ours: 2, publisher: 5, ended: 3, late: 20 } }), 'data \u00b7 2 to fix \u00b7 5 late from the official source \u00b7 3 ended at the source');
  assert.equal(statusText({ counts: { ours: 0, publisher: 0, ended: 0 } }), 'data \u00b7 all on time'); assert.equal(statusText(null), null);
  const s = dataChipState({ dq: { ok: true, decision: 'run', health: { usable: 134, total: 140 } }, quality: { ok: true, datasets: { oi: { status: 'fail', issues: [{ why: 'thin' }] } }, engines: {} }, status: { counts: { ours: 1, publisher: 0, ended: 0 } } });
  assert.equal(s.text, 'data \u00b7 1 to fix'); assert.equal(s.cls, 'dn'); assert.match(s.title, /Click for the Data status page/);
});

// 2026-12-29: a check that did not answer leaves rows out, so the chip says counting instead of a smaller number
test('statusText says counting while a check is missing', async () => {
  const { statusText } = await import('./dataChip.js');
  assert.equal(statusText({ counts: { ours: 2, publisher: 0, ended: 0 }, missing: ['the core quality check'] }), 'data \u00b7 counting');
});
