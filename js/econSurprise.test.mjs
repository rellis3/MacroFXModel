// js/econSurprise.test.mjs — synthetic releases only, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCalNumber, seriesKey, polarityFor, scoreReleases, buildSurpriseIndex, mergeReleases, seriesHistory, DEFAULTS,
} from './econSurprise.js';

const DAY = 864e5;
const NOW = Date.parse('2026-09-08T12:00:00Z');

// n releases of one series, `beats` sigma-ish above consensus on the last one.
function series({ country = 'US', event = 'Non-Farm Employment Change', n = 10, base = 200, est = 200, spread = 20, lastActual = null, impact = 'high', startDaysAgo = 200, stepDays = 20 }) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const ms = NOW - (startDaysAgo - i * stepDays) * DAY;
    const wiggle = ((i % 3) - 1) * spread;              // -spread, 0, +spread cycling
    const actual = (i === n - 1 && lastActual != null) ? lastActual : base + wiggle;
    out.push({
      country, event, impact, ms,
      time: new Date(ms).toISOString().slice(0, 19).replace('T', ' '),
      estimate: String(est), prev: String(base), actual: String(actual),
    });
  }
  return out;
}

test('econSurprise', async t => {
  await t.test('parseCalNumber handles the shapes a calendar actually prints', () => {
    assert.equal(parseCalNumber('225K'), 225000);
    assert.equal(parseCalNumber('1.2M'), 1200000);
    assert.equal(parseCalNumber('-0.1%'), -0.1);
    assert.equal(parseCalNumber('3.2'), 3.2);
    assert.equal(parseCalNumber('1,250'), 1250);
    assert.equal(parseCalNumber('<0.1'), 0.1);
    assert.equal(parseCalNumber(4.5), 4.5);
  });

  await t.test('unparseable is null, never zero', () => {
    // Zero would read as "came in exactly at consensus", which is a claim.
    for (const v of [null, undefined, '', '  ', 'n/a', '--']) assert.equal(parseCalNumber(v), null);
  });

  await t.test('polarity is a table, and says when it guessed', () => {
    assert.deepEqual(polarityFor('Unemployment Rate'), { sign: -1, matched: true });
    assert.deepEqual(polarityFor('Unemployment Claims'), { sign: -1, matched: true });
    assert.deepEqual(polarityFor('Claimant Count Change'), { sign: -1, matched: true }, 'UK: more claimants is weaker');
    assert.deepEqual(polarityFor('GDP q/q'), { sign: 1, matched: false });
  });

  await t.test('seriesKey is stable across dates, distinct across countries', () => {
    const a = { country: 'us', event: ' CPI m/m ' }, b = { country: 'US', event: 'cpi m/m' };
    assert.equal(seriesKey(a), seriesKey(b));
    assert.notEqual(seriesKey({ country: 'GB', event: 'CPI m/m' }), seriesKey(b));
  });

  await t.test('a series with too little history is excluded, not standardised against a guess', () => {
    const evs = series({ n: 3 });
    const { scored, skipped } = scoreReleases(evs, { now: NOW });
    assert.equal(scored.length, 0);
    assert.equal(skipped.length, 1);
    assert.match(skipped[0].reason, /too few/);
  });

  await t.test('a release with no published consensus is skipped, not compared to prev', () => {
    const evs = series({ n: 10 }).map(e => ({ ...e, estimate: null }));
    const { scored } = scoreReleases(evs, { now: NOW });
    assert.equal(scored.length, 0);
  });

  await t.test('a big beat scores positive; the same beat on an inverted series scores negative', () => {
    const beat = scoreReleases(series({ n: 10, lastActual: 400 }), { now: NOW }).scored;
    const newest = beat[0];
    assert.ok(newest.z > 1, `expected a strong positive z, got ${newest.z}`);

    const inv = scoreReleases(series({ event: 'Unemployment Rate', n: 10, base: 4, est: 4, spread: 0.2, lastActual: 6 }), { now: NOW }).scored;
    assert.ok(inv[0].z < -1, `higher unemployment must read weaker, got ${inv[0].z}`);
    assert.equal(inv[0].polarity, 'known');
  });

  await t.test('older surprises are down-weighted by the half-life', () => {
    const { scored } = scoreReleases(series({ n: 10 }), { now: NOW, halfLifeDays: 60 });
    const newest = scored[0], oldest = scored[scored.length - 1];
    assert.ok(newest.weight > oldest.weight);
    assert.ok(newest.ageDays < oldest.ageDays);
  });

  await t.test('a currency below the minimum sample reports null with a pending count', () => {
    // 6 releases of one series clears minSeriesObs but not minCcyObs at 8.
    const idx = buildSurpriseIndex(series({ n: 6 }), { now: NOW, minSeriesObs: 6, minCcyObs: 8 });
    assert.equal(idx.byCcy.USD.score, null);
    assert.equal(idx.byCcy.USD.n, 6);
    assert.equal(idx.byCcy.USD.pending, 2);
  });

  await t.test('country codes map to currencies, and the eurozone collapses to EUR', () => {
    const evs = [...series({ country: 'DE', event: 'German Ifo', n: 8 }), ...series({ country: 'EU', event: 'EZ CPI', n: 8 })];
    const idx = buildSurpriseIndex(evs, { now: NOW });
    assert.ok(idx.byCcy.EUR);
    assert.equal(idx.byCcy.EUR.nSeries, 2);
    assert.equal(idx.byCcy.DE, undefined);
  });

  await t.test('assumedPolarity flags how much of the read is inferred', () => {
    const idx = buildSurpriseIndex(series({ n: 10 }), { now: NOW });
    assert.equal(idx.byCcy.USD.assumedPolarity, 1);   // NFP is not in the inverted table
    const idx2 = buildSurpriseIndex(series({ event: 'Unemployment Rate', n: 10, base: 4, est: 4, spread: 0.2 }), { now: NOW });
    assert.equal(idx2.byCcy.USD.assumedPolarity, 0);
  });

  await t.test('mergeReleases keeps only printed releases and de-duplicates on revision', () => {
    const week = series({ n: 3, startDaysAgo: 40, stepDays: 7 });
    const unreleased = { ...week[0], ms: NOW + 2 * DAY, actual: null };
    let { rows, added } = mergeReleases([], [...week, unreleased], { now: NOW });
    assert.equal(added, 3);
    assert.equal(rows.length, 3, 'an unprinted release has nothing to score');

    const revised = { ...week[2], actual: '999' };
    const second = mergeReleases(rows, [revised], { now: NOW });
    assert.equal(second.added, 0);
    assert.equal(second.updated, 1);
    assert.equal(second.rows.length, 3, 'a revision updates in place, it does not duplicate');
    assert.equal(second.rows.at(-1).actual, '999');

    // what a later release said about a print (revised, src, revision) survives the feed row coming round again
    const marked = second.rows.map(r => ({ ...r }));
    marked[0].revised = '0.4%'; marked[0].revisedAt = NOW; marked[0].revisedDelta = '+0.1%'; marked[0].src = 'fred:X';
    const third = mergeReleases(marked, [{ ...week[0] }], { now: NOW });
    assert.equal(third.rows[0].revised, '0.4%');
    assert.equal(third.rows[0].revisedDelta, '+0.1%');
    assert.equal(third.rows[0].src, 'fred:X');
  });

  await t.test('the store is bounded — rows past maxAgeDays are dropped', () => {
    const old = series({ n: 2, startDaysAgo: 900, stepDays: 10 });
    const recent = series({ n: 2, startDaysAgo: 30, stepDays: 10 });
    const { rows } = mergeReleases(old, recent, { now: NOW, maxAgeDays: 240 });
    assert.equal(rows.length, 2);
    assert.ok(rows.every(r => (NOW - r.ms) / DAY <= 240));
  });

  await t.test('defaults are sane', () => {
    assert.ok(DEFAULTS.halfLifeDays > 0 && DEFAULTS.maxAgeDays > DEFAULTS.halfLifeDays);
    assert.ok(DEFAULTS.minSeriesObs >= 3 && DEFAULTS.minCcyObs >= 3);
  });
});

test('seriesHistory', async t => {
  await t.test('returns the newest prints per series, newest first', () => {
    const evs = series({ n: 8, startDaysAgo: 200, stepDays: 20 });
    const h = seriesHistory(evs, { now: NOW, perSeries: 3 });
    const k = Object.keys(h)[0];
    assert.equal(h[k].length, 3);
    assert.ok(h[k][0].ms > h[k][1].ms, 'newest first');
  });
  await t.test('labels each print against its own consensus', () => {
    const evs = series({ n: 8, est: 200, lastActual: 400 });
    const h = seriesHistory(evs, { now: NOW });
    const k = Object.keys(h)[0];
    assert.equal(h[k][0].beat, 'above');
  });
  await t.test('unprinted releases never appear', () => {
    const evs = series({ n: 8 }).map((e, i) => i === 7 ? { ...e, actual: null } : e);
    const h = seriesHistory(evs, { now: NOW });
    assert.ok(Object.values(h)[0].every(r => r.actual != null));
  });
  await t.test('a series with no dispersion still reports beats, just no z', () => {
    // 3 prints is under minSeriesObs, so nothing standardises — but the beat is real.
    const evs = series({ n: 3, est: 200, lastActual: 260, spread: 0 });
    const h = seriesHistory(evs, { now: NOW });
    const rows = Object.values(h)[0];
    assert.equal(rows[0].beat, 'above');
    assert.equal(rows[0].z, null);
  });
});

test('recency guard', async t => {
  // A store full of OLD releases and nothing current: plenty of history, all of it
  // decayed to near-zero weight. The honest answer is "unknown", not 0.00.
  await t.test('history with nothing recent scores null, not a confident zero', () => {
    const old = series({ n: 12, startDaysAgo: 1500, stepDays: 30 });
    const idx = buildSurpriseIndex(old, { now: NOW, recencyDays: 120, minRecentObs: 3 });
    assert.equal(idx.byCcy.USD.score, null);
    assert.ok(idx.byCcy.USD.n >= 6, 'the history is still counted');
    assert.equal(idx.byCcy.USD.staleOnly, true);
    assert.equal(idx.byCcy.USD.nRecent, 0);
  });

  await t.test('adding recent releases turns the score back on', () => {
    const old = series({ n: 12, startDaysAgo: 1500, stepDays: 30 });
    const fresh = series({ n: 4, startDaysAgo: 80, stepDays: 20 });
    const idx = buildSurpriseIndex([...old, ...fresh], { now: NOW, recencyDays: 120, minRecentObs: 3 });
    assert.notEqual(idx.byCcy.USD.score, null);
    assert.equal(idx.byCcy.USD.staleOnly, false);
    assert.ok(idx.byCcy.USD.nRecent >= 3);
  });

  await t.test('too-few-overall still reports pending against the history minimum', () => {
    const idx = buildSurpriseIndex(series({ n: 6, startDaysAgo: 60, stepDays: 10 }),
      { now: NOW, minSeriesObs: 6, minCcyObs: 10, recencyDays: 120, minRecentObs: 3 });
    assert.equal(idx.byCcy.USD.score, null);
    assert.equal(idx.byCcy.USD.pending, 4);
    assert.equal(idx.byCcy.USD.staleOnly, false);
  });

  await t.test('deep history is retained, not truncated — the event study needs it', () => {
    const deep = series({ n: 10, startDaysAgo: 2000, stepDays: 60 });
    const { rows } = mergeReleases([], deep, { now: NOW });
    assert.equal(rows.length, 10, 'an 11-year window must keep 5-year-old releases');
  });
});

// review 2026-11-27: ForexFactory's 2025 rename stored each central-bank decision twice; the old-name copy of the BoC 28 Oct hike was wrong
import { canonicalReleases, SERIES_ALIASES } from './econSurprise.js';
test('canonicalReleases folds renamed series and keeps the current-name row', () => {
  const ms = Date.parse('2026-10-28T13:45:00Z');
  const rows = [
    { country: 'CA', event: 'Overnight Rate', ms, actual: '2.25%', estimate: '2.50%' },
    { country: 'CA', event: 'BOC Interest Rate Decision', ms, actual: '2.50%', estimate: '2.50%' },
    { country: 'CA', event: 'Overnight Rate', ms: ms - 90 * 864e5, actual: '2.25%', estimate: '2.25%' },
    { country: 'JP', event: 'BOJ Interest Rate Decision', ms: ms + 2 * 864e5, actual: '1.25%', estimate: '1.25%' },
  ];
  const out = canonicalReleases(rows);
  assert.equal(out.length, 3, 'one row per decision');
  const boc = out.find(r => r.ms === ms);
  assert.equal(boc.actual, '2.50%'); assert.equal(boc.event, 'Overnight Rate'); assert.equal(boc.aliasOf, 'BOC Interest Rate Decision');
  assert.equal(out.find(r => r.country === 'JP').event, 'BOJ Policy Rate', 'the BoJ continues its stored history');
  assert.equal(rows[1].event, 'BOC Interest Rate Decision', 'input rows are not mutated');
  assert.ok(Object.keys(SERIES_ALIASES).every(k => /^[A-Z]{2}\|[a-z]/.test(k)));
});

// 2026-11-29: floating-point residue in actual - consensus ("2.4%" - "2.3%" = 0.10000000000000009) gave a series that always misses by one
// tick a MAD of ~1e-16, and CAD / EUR / CHF read +-1e12 sigma. Raws are rounded to 1e-9 before the scale is taken.
test('a one-tick-miss series does not blow up the z (floating-point residue)', () => {
  // before the fix this fixture scored the 1.0-point miss at z = 2.2e16 (the six one-tick misses differ only by ~1e-17 residue)
  const ticks = [['0.0%', '-0.1%'], ['0.3%', '0.2%'], ['0.4%', '0.3%'], ['0.2%', '0.1%'], ['0.5%', '0.4%'], ['0.6%', '0.5%'], ['3.0%', '2.0%']];
  const evs = ticks.map(([a, e], i) => ({ country: 'CA', event: 'CPI y/y', impact: 'high', ms: NOW - (200 - i * 20) * DAY, time: '', actual: a, estimate: e }));
  const { scored } = scoreReleases(evs, { now: NOW });
  assert.ok(scored.length > 0);
  for (const r of scored) assert.ok(Math.abs(r.z) < 1e3, `z ${r.z} is a floating-point blow-up`);
  const idx = buildSurpriseIndex(evs, { now: NOW, minRecentObs: 1 });
  assert.ok(idx.byCcy.CAD.score == null || Math.abs(idx.byCcy.CAD.score) < 1e3);
});

// 2026-12-02 audit: 298 duplicate prints (Nasdaq rows, same actual and consensus, 1 h or 24 h apart) in 205 of 275 recent series.
// Read-time rule from 2026-12-03: one print per release, most trusted source then the latest instant; the stored rows are not changed.
import { dedupeReleases, SAME_RELEASE_MS } from './econSurprise.js';
test('dedupeReleases folds duplicate prints of one release and keeps the latest, most trusted copy', () => {
  const H = 3600e3, t = Date.parse('2026-07-21T06:00:00Z');
  const cc = (ms, extra = {}) => ({ country: 'GB', event: 'Claimant Count Change', impact: 'high', ms, actual: '6.7K', estimate: '29.4K', src: 'nasdaq', ...extra });
  const rows = [cc(t - 25 * H), cc(t - H), cc(t), cc(t + 28 * 864e5, { actual: '6.7K' })];   // a day early, an hour early, the true one; next month same numbers
  const out = dedupeReleases(rows);
  assert.equal(out.length, 2, 'three copies of one release become one; next month stays');
  assert.equal(out[0], rows[2], 'the latest copy is kept (an early copy would date the print before it happened)');
  assert.equal(rows.length, 4, 'input is not mutated');
  // a more trusted source wins over a later Nasdaq copy
  const off = { country: 'US', event: 'ISM Manufacturing PMI', impact: 'high', ms: t, actual: '55.4', estimate: '55.0', src: 'fred:X' };
  const nq = { ...off, ms: t + H, src: 'nasdaq' };
  assert.deepEqual(dedupeReleases([off, nq]), [off]);
  // different actual, different consensus, or further apart than 36 h: two releases
  assert.equal(dedupeReleases([cc(t), cc(t + H, { actual: '6.8K' })]).length, 2);
  assert.equal(dedupeReleases([cc(t), cc(t + H, { estimate: '29.5K' })]).length, 2);
  assert.equal(dedupeReleases([cc(t), cc(t + SAME_RELEASE_MS + 1)]).length, 2);
  // unprinted rows and other series pass through
  const unprinted = { ...cc(t + H), actual: null };
  assert.equal(dedupeReleases([cc(t), unprinted, { ...cc(t + H), event: 'Claimant Count Change y/y' }]).length, 3);
  // numeric equality across formats ("0.2%" vs "0.20%")
  assert.equal(dedupeReleases([cc(t, { actual: '0.2%', estimate: '0.1%' }), cc(t + H, { actual: '0.20%', estimate: '0.10%' })]).length, 1);
});
test('the index and series history count a duplicated release once', () => {
  const H = 3600e3;
  const evs = Array.from({ length: 8 }, (_, i) => ({ country: 'CH', event: 'CPI m/m', impact: 'high', ms: NOW - (200 - i * 25) * DAY, time: '', actual: `${(i % 3) * 0.1}%`, estimate: '0.1%', src: 'nasdaq' }));
  const dup = evs.map(e => ({ ...e, ms: e.ms - 24 * H }));
  const a = scoreReleases(evs, { now: NOW }), b = scoreReleases([...evs, ...dup], { now: NOW });
  assert.equal(b.scored.length, a.scored.length, 'each release scored once');
  assert.deepEqual(b.scored.map(r => r.z), a.scored.map(r => r.z), 'dispersion is not shrunk by copies');
  const h = seriesHistory([...evs, ...dup], { now: NOW, perSeries: 100 });
  assert.equal(h['CH|cpi m/m'].length, 8);
});

test('mergeReleases keeps the Nasdaq fetch log, and the FIRST fetch that filed a row wins (2026-12-03)', () => {
  const row = { country: 'GB', event: 'CPI y/y', impact: 'high', time: '2026-10-15 06:00:00', ms: Date.parse('2026-10-15T06:00:00Z'), estimate: '3.5%', actual: '3.6%', src: 'nasdaq' };
  const f1 = { at: '2026-10-16T12:00:00.000Z', date: '2026-10-16' }, f2 = { at: '2026-11-28T12:00:00.000Z', date: '2026-10-16' };
  const m1 = mergeReleases([], [{ ...row, fetch: f1 }], { now: NOW + 60 * DAY });
  assert.deepEqual(m1.rows[0].fetch, f1);
  const m2 = mergeReleases(m1.rows, [{ ...row, fetch: f2 }], { now: NOW + 60 * DAY });
  assert.deepEqual(m2.rows[0].fetch, f1);
  assert.equal(m2.updated, 0, 'a new fetch log alone is not an update (no extra store write)');
  assert.ok(!('fetch' in mergeReleases([], [row], { now: NOW + 60 * DAY }).rows[0]));
});

// 2026-12-03, BoC 2026-10-28: the same release a fraction of a second apart with two actuals (2.25% = the rate before the hike took effect;
// 2.50% = the official target from 10-29). The merge now matches by minute; the read view resolves conflicting copies.
test('conflicting copies of one release: official fill, then the latest read of the feed; undecided = both kept', async () => {
  const { dedupeReleases } = await import('./econSurprise.js');
  const t = Date.parse('2026-10-28T13:45:00Z');
  const base = { country: 'CA', event: 'Overnight Rate', impact: 'high', estimate: '2.50%' };
  const old = { ...base, ms: t, actual: '2.25%' }, fresh = { ...base, ms: t + 345, actual: '2.50%', fetch: { at: '2026-12-03T09:00:00.000Z', date: '2026-10-29' } };
  assert.deepEqual(dedupeReleases([old, fresh]).map(r => r.actual), ['2.50%']);                       // the later read wins
  const official = { ...base, ms: t, actual: '2.50%', src: 'boc:V39079' };
  assert.deepEqual(dedupeReleases([official, { ...fresh, actual: '2.25%' }]).map(r => r.actual), ['2.50%']);   // the bank's own series wins
  assert.equal(dedupeReleases([old, { ...base, ms: t + 345, actual: '2.50%' }]).length, 2);           // nothing decides: both stay (quality withholds both)
  assert.equal(dedupeReleases([old, { ...base, ms: t + 7 * 864e5, actual: '2.50%' }]).length, 2);     // a week apart: two releases
});
test('the merge matches an incoming row to the stored release in the same minute (no second copy)', () => {
  const t = Date.parse('2026-10-28T13:45:00Z');
  const stored = [{ country: 'CA', event: 'Overnight Rate', impact: 'high', ms: t, estimate: '2.50%', actual: '2.25%' }];
  const m = mergeReleases(stored, [{ country: 'CA', event: 'Overnight Rate', impact: 'high', ms: t + 345, estimate: '2.50%', actual: '2.50%' }], { now: t + 864e5 });
  assert.equal(m.rows.length, 1); assert.equal(m.added, 0); assert.equal(m.updated, 1);
  assert.equal(m.rows[0].actual, '2.50%'); assert.equal(m.rows[0].ms, t);                            // updated in place, the stored instant kept
});
