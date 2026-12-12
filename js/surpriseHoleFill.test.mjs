import assert from 'node:assert/strict';
import fs from 'node:fs';
import { holeRows, fillCandidates, inQuietWindow, shouldRun, holeCoverage, runHoleFill, MAP, SRC } from './surpriseHoleFill.js';
import { mergeReleases, seriesKey } from './econSurprise.js';

const T = s => Date.parse(s);
const nq = (iso, country, event, actual, consensus, previous) => ({ ms: T(iso), country, event, raw: { actual, consensus, previous } });

// ── holeRows: Nasdaq rows -> ForexFactory-named rows ──
{
  const parsed = [
    // US CPI: one name, two prints (m/m and y/y), told apart by size
    nq('2025-07-15T12:30:00Z', 'United States', 'CPI', '0.3%', '0.3%', '0.1%'),
    nq('2025-07-15T12:30:00Z', 'United States', 'CPI', '2.7%', '2.6%', '2.4%'),
    nq('2025-07-15T12:30:00Z', 'United States', 'CPI', '2.7%', '2.6%', '2.4%'),   // the same row twice (two fetches): one print
    // UK retail sales: m/m and y/y of similar size -> cannot be told apart, dropped
    nq('2025-03-28T07:00:00Z', 'United Kingdom', 'Retail Sales', '1.0%', '-0.3%', '1.4%'),
    nq('2025-03-28T07:00:00Z', 'United Kingdom', 'Retail Sales', '2.2%', '0.5%', '0.6%'),
    // a release with no consensus has no surprise
    nq('2025-08-14T12:30:00Z', 'United States', 'Initial Jobless Claims', '224K', '&nbsp;', '227K'),
    nq('2025-08-21T12:30:00Z', 'United States', 'Initial Jobless Claims', '235K', '225K', '224K'),
    // flash vs final PMI by the day of the month
    nq('2025-08-21T13:45:00Z', 'United States', 'S&P Global Manufacturing PMI', '53.3', '49.7', '49.8'),
    nq('2025-09-02T13:45:00Z', 'United States', 'S&P Global Manufacturing PMI', '53.0', '53.3', '49.8'),
    // outside the hole, and a country not mapped
    nq('2025-03-12T12:30:00Z', 'United States', 'Initial Jobless Claims', '220K', '225K', '221K'),
    nq('2025-08-21T01:30:00Z', 'Brazil', 'CPI', '5.2%', '5.1%', '5.3%'),
  ];
  const rows = holeRows(parsed, { impactOf: (c, ff) => (ff === 'Unemployment Claims' ? 'high' : 'medium') });
  assert.deepEqual(rows.map(r => `${r.country}|${r.event}|${r.actual}|${r.estimate}`), [
    'US|CPI m/m|0.3%|0.3%', 'US|CPI y/y|2.7%|2.6%',
    'US|Unemployment Claims|235K|225K', 'US|Flash Manufacturing PMI|53.3|49.7',
    'US|Final Manufacturing PMI|53.0|53.3',
  ]);
  assert.ok(rows.every(r => r.src === SRC && r.src === 'nasdaq-hole'));
  assert.equal(rows.find(r => r.event === 'Unemployment Claims').impact, 'high');
  assert.equal(rows.find(r => r.event === 'CPI m/m').time, '2025-07-15 12:30:00');
  assert.equal(rows.find(r => r.event === 'CPI m/m').prev, '0.1%');
  // a pair name with only ONE print at that instant is not guessed either
  assert.equal(holeRows([nq('2025-07-15T12:30:00Z', 'United States', 'CPI', '0.3%', '0.3%', '0.1%')]).length, 0);
  // every MAP entry names a country, a series, a Nasdaq name and a known pick
  for (const [c, ff, nas, pick, days] of MAP) {
    assert.ok(c && ff && nas && ['only', 'small', 'large'].includes(pick), `${c} ${ff}`);
    if (days) assert.ok(days[0] >= 1 && days[1] <= 31 && days[0] <= days[1]);
  }
  // no two entries can claim the same print: same Nasdaq name + same pick only with day ranges that do not overlap
  const claims = new Map();
  for (const [c, ff, nas, pick, days] of MAP) {
    const k = `${c}|${nas}|${pick}`, d = days ?? [1, 31];
    for (const o of claims.get(k) ?? []) assert.ok(d[1] < o[0] || d[0] > o[1], `overlap: ${k} ${ff}`);
    claims.set(k, [...(claims.get(k) ?? []), d]);
  }
}

// ── fillCandidates: never overwrite, never count twice ──
{
  const fill = [
    { country: 'US', event: 'CPI m/m', ms: T('2025-07-15T12:30:00Z'), actual: '0.3%', estimate: '0.3%', src: SRC },
    { country: 'US', event: 'Unemployment Claims', ms: T('2025-08-21T12:30:00Z'), actual: '235K', estimate: '225K', src: SRC },
    { country: 'CA', event: 'Overnight Rate', ms: T('2025-07-30T13:45:00Z'), actual: '2.75%', estimate: '2.75%', src: SRC },
    { country: 'EU', event: 'Core CPI Flash Estimate y/y', ms: T('2025-08-01T09:00:00Z'), actual: '2.3%', estimate: '2.2%', src: SRC },
    { country: 'US', event: 'ISM Services PMI', ms: T('2025-08-05T14:00:00Z'), actual: '50.1', estimate: '51.5', src: SRC },
    { country: 'US', event: 'PPI m/m', ms: T('2025-08-14T12:30:00Z'), actual: '0.9%', estimate: '0.2%', src: SRC },
  ];
  const stored = [
    // the store already holds this release of the same series (the evening-before archive instant): the stored print wins
    { country: 'US', event: 'CPI m/m', ms: T('2025-07-14T20:30:00Z'), actual: '0.2%', estimate: '0.3%' },
    // the renamed BoC series is the same series (econSurprise SERIES_ALIASES)
    { country: 'CA', event: 'BoC Interest Rate Decision', ms: T('2025-07-30T13:45:00Z'), actual: '2.75%', estimate: '2.75%', src: 'nasdaq' },
    // the same release under Nasdaq's own name, same family and actual: not counted twice
    { country: 'US', event: 'ISM Non-Manufacturing PMI', ms: T('2025-08-05T14:00:00Z'), actual: '50.1', estimate: '51.5', src: 'nasdaq' },
    // same instant, same family, but a different print (core PPI, other family; and a PPI y/y): not a duplicate
    { country: 'US', event: 'PPI y/y', ms: T('2025-08-14T12:30:00Z'), actual: '3.3%', estimate: '2.5%', src: 'nasdaq' },
    // same family, no period named, different actual: another release (EU "CPI, n.s.a" on flash day), kept apart
    { country: 'EU', event: 'CPI, n.s.a', ms: T('2025-08-01T09:00:00Z'), actual: '0.2%', estimate: null, src: 'nasdaq' },
  ];
  const { rows, skipped } = fillCandidates(stored, fill);
  assert.deepEqual(rows.map(r => r.event), ['Unemployment Claims', 'Core CPI Flash Estimate y/y', 'PPI m/m']);
  assert.deepEqual(skipped, { sameSeries: 2, sameRelease: 1 });
  // idempotent: merged once, the same file adds nothing the second time
  const merged = mergeReleases(stored, rows, { now: T('2026-12-12T00:00:00Z') });
  assert.equal(merged.added, 3);
  assert.equal(fillCandidates(merged.rows, fill).rows.length, 0);
  // the stored CPI print is untouched
  assert.equal(merged.rows.find(r => seriesKey(r) === 'US|cpi m/m').actual, '0.2%');
}

// ── London quiet windows (GMT in winter, BST in summer) ──
assert.equal(inQuietWindow(T('2026-12-12T00:10:00Z')), true);    // 00:10 GMT rebuild
assert.equal(inQuietWindow(T('2026-12-12T00:50:00Z')), false);
assert.equal(inQuietWindow(T('2026-12-12T06:50:00Z')), true);    // 06:50 GMT, morning broadcast
assert.equal(inQuietWindow(T('2026-12-12T07:15:00Z')), false);
assert.equal(inQuietWindow(T('2026-12-12T21:00:00Z')), true);    // 21:00 GMT
assert.equal(inQuietWindow(T('2026-07-01T23:20:00Z')), true);    // 00:20 BST
assert.equal(inQuietWindow(T('2026-07-01T05:50:00Z')), true);    // 06:50 BST
assert.equal(inQuietWindow(T('2026-07-01T06:50:00Z')), false);   // 07:50 BST
assert.equal(inQuietWindow(T('2026-07-01T19:50:00Z')), true);    // 20:50 BST
assert.equal(inQuietWindow(T('2026-07-01T12:00:00Z')), false);

// ── shouldRun ──
const noon = T('2026-12-12T12:00:00Z');
assert.equal(shouldRun(null, 'v1', noon).run, true);
assert.equal(shouldRun(null, null, noon).run, false);
assert.equal(shouldRun({ version: 'v1', done: true }, 'v1', noon).run, false);
assert.equal(shouldRun({ version: 'v1', done: true }, 'v2', noon).run, true);                        // a rebuilt file runs once more
assert.equal(shouldRun(null, 'v1', T('2026-12-12T00:30:00Z')).run, false);
assert.equal(shouldRun({ version: 'v1', lastAttemptAt: '2026-12-12T03:00:00Z' }, 'v1', noon).run, false);   // tried today
assert.equal(shouldRun({ version: 'v1', lastAttemptAt: '2026-12-11T03:00:00Z' }, 'v1', noon).run, true);

// ── holeCoverage ──
{
  const c = holeCoverage([
    { country: 'US', event: 'CPI m/m', ms: T('2025-07-15T12:30:00Z'), actual: '0.3%' },
    { country: 'US', event: 'CPI m/m', ms: T('2025-08-12T12:30:00Z'), actual: '0.2%' },
    { country: 'US', event: 'CPI m/m', ms: T('2025-03-12T12:30:00Z'), actual: '0.2%' },   // before the hole
    { country: 'US', event: 'PPI m/m', ms: T('2025-08-14T12:30:00Z'), actual: '' },       // no actual
  ]);
  assert.deepEqual(c, { series: { 'US|cpi m/m': ['2025-07', '2025-08'] }, seriesCount: 1, cells: 2 });
}

// ── runHoleFill with fakes ──
{
  const pack = { version: 'v1', rows: [
    { country: 'US', event: 'CPI m/m', impact: 'high', ms: T('2025-07-15T12:30:00Z'), time: '2025-07-15 12:30:00', actual: '0.3%', estimate: '0.3%', prev: '0.1%', src: SRC },
    { country: 'US', event: 'CPI m/m', impact: 'high', ms: T('2025-08-12T12:30:00Z'), time: '2025-08-12 12:30:00', actual: '0.2%', estimate: '0.2%', prev: '0.3%', src: SRC },
  ] };
  const kv = { state: null, store: [{ country: 'US', event: 'CPI m/m', impact: 'high', ms: T('2025-08-12T12:30:00Z'), actual: '0.2%', estimate: '0.2%' }] };
  let writes = 0, saves = [];
  const deps = (now) => ({ pack, now: () => now,
    loadState: async () => kv.state, saveState: async s => { saves.push({ ...s }); kv.state = s; },
    readStore: async () => kv.store, writeStore: async rows => { writes++; kv.store = rows; } });
  // inside the broadcast window: nothing at all
  assert.equal((await runHoleFill(deps(T('2026-12-12T06:55:00Z')))).skipped, 'London quiet window');
  assert.equal(writes + saves.length, 0);
  const out = await runHoleFill(deps(noon));
  assert.equal(out.done, true); assert.equal(out.added, 1); assert.deepEqual(out.skipped, { sameSeries: 1, sameRelease: 0 });
  assert.equal(writes, 1);
  assert.equal(saves[0].done, false);                     // the try is stamped before the work
  assert.equal(kv.store.length, 2);
  assert.equal(kv.store.find(r => r.ms === T('2025-07-15T12:30:00Z')).src, SRC);
  // done: the next call (even days later) does nothing
  assert.equal((await runHoleFill(deps(noon + 5 * 864e5))).skipped, 'done for this file');
  assert.equal(writes, 1);
  // a failed store read writes nothing and is not retried for a day
  kv.state = null; writes = 0;
  const bad = await runHoleFill({ ...deps(noon), readStore: async () => { throw new Error('KV read failed'); } });
  assert.equal(bad.error, 'KV read failed'); assert.equal(writes, 0);
  assert.equal((await runHoleFill(deps(noon + 3600e3))).skipped, 'tried in the last 24 h');
  // unreadable state: not run (it could repeat a finished merge)
  assert.match((await runHoleFill({ ...deps(noon), loadState: async () => { throw new Error('503'); } })).skipped, /state unread/);
}

// ── the committed file, when present: every row in the hole, tagged, with a consensus, one per series and instant ──
{
  const url = new URL('../backfill/surprise_hole_fill.json', import.meta.url);
  if (fs.existsSync(url)) {
    const p = JSON.parse(fs.readFileSync(url, 'utf8'));
    const rows = p.rows.map(a => Object.fromEntries(p.cols.map((c, i) => [c, a[i]])));
    assert.equal(rows.length, p.count);
    assert.ok(p.version && rows.length > 0);
    const ids = new Set();
    for (const r of rows) {
      assert.ok(r.ms >= T('2025-04-05T00:00:00Z') && r.ms < T('2026-10-01T00:00:00Z'), `${r.event} ${r.ms}`);
      assert.equal(r.src, SRC); assert.ok(r.actual && r.estimate); assert.ok(['high', 'medium'].includes(r.impact));
      const id = `${seriesKey(r)}|${r.ms}`; assert.ok(!ids.has(id), id); ids.add(id);
    }
  }
}
console.log('surpriseHoleFill: all passed');
