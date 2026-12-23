// Tests for js/releasePlaybook.js.   node js/releasePlaybook.test.mjs
import assert from 'node:assert/strict';
import { familyOf, playbook, upcoming, playbookText } from './releasePlaybook.js';

let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const mk = (i, surprise, nq30) => ({ family: 'CPI', t: `2026-0${1 + (i % 9)}-15T12:30:00Z`, surprise, M: { nq: { m30: nq30, m240: nq30 * 1.5, t_peak: 8, retain: 0.7 }, sofr: { m30: -nq30 * 10, m240: 0, t_peak: 5, retain: 0.8 } } });
const rows = [mk(0, 0.1, -0.4), mk(1, 0.2, -0.3), mk(2, -0.1, 0.2), mk(3, -0.1, 0.3), mk(4, null, 0.1), mk(5, -0.2, 0.25)];

t('families need the event and the country', () => {
  assert.equal(familyOf('Core CPI m/m', 'US'), 'CPI'); assert.equal(familyOf('CPI y/y', 'GB'), null);
  assert.equal(familyOf('Non-Farm Employment Change', 'United States'), 'NFP'); assert.equal(familyOf('ECB Main Refinancing Rate', 'EU'), 'ECB');
  assert.equal(familyOf('Official Bank Rate', 'GB'), 'BOE'); assert.equal(familyOf('Employment Change', 'NZ'), 'NZJOBS');
  // the jobs reports (2026-12-05): one headline row each, higher = stronger; the other rows of the report have no family
  assert.equal(familyOf('Employment Change', 'Canada'), 'CAJOBS'); assert.equal(familyOf('Employment Change', 'AU'), 'AUJOBS'); assert.equal(familyOf('Employment Change q/q', 'NZ'), 'NZJOBS');
  assert.equal(familyOf('Average Earnings Index 3m/y', 'GB'), 'GBJOBS'); assert.equal(familyOf('Average Earnings Index +Bonus', 'GB'), 'GBJOBS');
  assert.equal(familyOf('Unemployment Rate', 'AU'), null); assert.equal(familyOf('Claimant Count Change', 'GB'), null); assert.equal(familyOf('Employment Change 3m/3m', 'GB'), null);
});

t('playbook: typical size and speed, and hot against cold with counts', () => {
  const p = playbook(rows, 'CPI');
  assert.equal(p.n, 6); assert.deepEqual(p.surprises, { known: 5, hot: 2, cold: 3 });
  assert.equal(p.markets.nq.abs30, 0.28); assert.equal(p.markets.nq.unit, '%'); assert.equal(p.markets.sofr.unit, 'bp');
  assert.deepEqual(p.markets.nq.hot, { n: 2, m30: -0.35, m240: -0.53 }); assert.equal(p.markets.nq.cold.n, 3);
  assert.equal(playbook(rows, 'FOMC'), null);
  assert.match(playbookText(p), /CPI: 6 releases.*2 hot, 3 cold[\s\S]*Nasdaq: typical move 0.28% at 30 min/);
});

t('upcoming: high impact, in the window, with a history; deduplicated across the two calendars', () => {
  const now = Date.parse('2026-11-04T08:00:00Z');
  const ev = [{ ms: now + 3600e3, country: 'US', event: 'Core CPI m/m', impact: 'High', estimate: '0.3%' }, { time: new Date(now + 3600e3).toISOString(), country: 'US', event: 'CPI m/m', impact: 'High' },
    { ms: now + 3600e3, country: 'NZ', event: 'Employment Change', impact: 'High' }, { ms: now + 50 * 3600e3, country: 'US', event: 'CPI', impact: 'High' }, { ms: now + 7200e3, country: 'US', event: 'CPI', impact: 'Low' }];
  const u = upcoming(ev, rows, now);
  assert.equal(u.length, 1); assert.equal(u[0].family, 'CPI'); assert.equal(u[0].estimate, '0.3%');
});

console.log(`releasePlaybook: ${n} tests passed`);

// ── event impact for Helix (2026-12-22): the Ask agent's release_impact view and the story's releases-ahead lines ──
const mkRow = (family, t, surprise, M) => ({ id: `${family}-${t}`, family, t, surprise, M });
const STUDY = [
  ...Array.from({ length: 12 }, (_, i) => mkRow('NFP', `2025-${String(i + 1).padStart(2, '0')}-05T13:30:00Z`, i % 2 ? 1 : -1, { gold: { m30: i % 2 ? -0.3 : 0.3, m240: i % 2 ? -0.6 : 0.5, t_peak: 10, retain: 0.7 }, eurusd: { m30: i % 2 ? -0.2 : 0.2, m240: 0.1, t_peak: 8, retain: 0.6 }, ...(i < 6 ? { nq: { m30: 0.4, m240: 0.5, t_peak: 12, retain: 0.5 } } : {}) })),
  ...Array.from({ length: 5 }, (_, i) => mkRow('PCE', `2026-0${i + 1}-28T13:30:00Z`, 0, { gold: { m30: 0.2, m240: 0.3, t_peak: 9, retain: 0.6 } })),
];
await (async () => {
  const { impactView, familyFromText, marketFromText, IMPACT_MIN_N, FAMILY_NAME } = await import('./releasePlaybook.js');
  assert.equal(IMPACT_MIN_N, 10);
  assert.deepEqual(['What has NFP done to gold', 'the last payrolls', 'US CPI', 'the next FOMC decision', 'Fed meeting', 'ECB', 'Bank of Japan', 'UK jobs', 'retail sales', 'PCE', 'what about the weather'].map(familyFromText), ['NFP', 'NFP', 'CPI', 'FOMC', 'FOMC', 'ECB', 'BOJ', 'GBJOBS', 'RETAIL', 'PCE', null]);
  assert.equal(familyFromText('nfp'), 'NFP'); assert.ok(FAMILY_NAME.NFP);
  assert.deepEqual(['gold', 'the euro', 'EUR/USD', 'Nasdaq', 'US 2y', 'the dollar', 'sterling', ''].map(marketFromText), ['gold', 'eurusd', 'eurusd', 'nq', 'zt', 'dx', 'gbpusd', null]);
  const v = impactView({ rows: STUDY, family: 'NFP', market: 'gold' });
  assert.equal(v.ok, true); assert.deepEqual([v.family, v.releases, v.from, v.to], ['NFP', 12, '2025-01-05', '2025-12-05']);
  assert.deepEqual(v.markets, [{ id: 'gold', label: 'Gold', unit: '%', n: 12, typical30: 0.3, typical240: 0.55, peakAfterMin: 10, shareKept: 0.7, afterHot: { n: 6, note: 'sample under 10 (n 6): no figure' }, afterCold: { n: 6, note: 'sample under 10 (n 6): no figure' } }]);
  assert.match(v.expected, /^No NFP release is on the calendar in the window checked\. For the next one, history gives a size only: Gold 0\.3% in the first 30 minutes \(n 12\)\./);
  assert.ok(v.caveats.some(c => /under 10 cases no figure is quoted/.test(c))); assert.ok(v.caveats.some(c => /Not a forecast and not advice/.test(c)));
  // a market with six releases: named, counted, no figure
  const nq = impactView({ rows: STUDY, family: 'NFP', market: 'nq' });
  assert.deepEqual(nq.markets, [{ id: 'nq', label: 'Nasdaq', n: 6, note: 'sample under 10 (n 6): no figure quoted' }]); assert.doesNotMatch(JSON.stringify(nq.markets), /typical30/);
  assert.match(nq.expected, /history gives a size only/i.test(nq.expected) ? /x^/ : /^No NFP release is on the calendar in the window checked\.$/, 'no size is quoted from a sample under 10');
  // a family with five releases, and the next one on the calendar
  const next = { family: 'PCE', event: 'Core PCE Price Index m/m', country: 'USD', at: '2026-12-23T13:30:00.000Z', estimate: '0.2%', prev: '0.3%' };
  const pce = impactView({ rows: STUDY, family: 'PCE', next });
  assert.deepEqual(pce.markets, [{ id: 'gold', label: 'Gold', n: 5, note: 'sample under 10 (n 5): no figure quoted' }]);
  assert.match(pce.expected, /^The next one is Core PCE Price Index m\/m at 2026-12-23T13:30:00\.000Z, consensus 0\.2%, previous 0\.3%\. The sample is too small to quote a typical size\. Which way depends on the surprise, which is not known; this is not a forecast\.$/);
  assert.deepEqual(pce.next, { event: 'Core PCE Price Index m/m', country: 'USD', at: '2026-12-23T13:30:00.000Z', consensus: '0.2%', previous: '0.3%' });
  // the family's record from the reaction study's summary
  const rec = impactView({ rows: STUDY, family: 'NFP', summary: [{ family: 'NFP', regime: 'all', n: 32, m30: { n: 23, expected: 0.87, pricedIn: 0, nClear: 13 }, m240: { expected: 0.68, pricedIn: 0.23 } }] }).record;
  assert.deepEqual([rec.releases, rec.at30min.movedAsHistorySaid, rec.at30min.ofJudged, rec.at30min.clearSurprisesPricedIn, rec.at30min.ofClear, rec.at4h.movedAsHistorySaid], [32, 87, 23, 0, 13, 68]);
  assert.equal(impactView({ rows: STUDY, family: 'NOPE' }).ok, false); assert.match(impactView({ rows: STUDY, family: 'CPI' }).error, /holds no CPI releases/); assert.match(impactView({ rows: STUDY, family: 'NFP', market: 'vix' }).missing, /sample under 10, no figure/);
})();
await (async () => {
  const { upcoming, releasesAheadLines, releasesAheadPrompt } = await import('./releasePlaybook.js');
  const now = Date.parse('2026-12-22T07:00:00Z');
  const events = [{ event: 'Non-Farm Employment Change', country: 'USD', impact: 'High', ms: now + 30 * 3600e3, estimate: '150K', prev: '120K' }, { event: 'Core PCE Price Index m/m', country: 'USD', impact: 'High', ms: now + 6 * 3600e3 },
    { event: 'Non-Farm Employment Change', country: 'USD', impact: 'High', ms: now + 60 * 3600e3 }, { event: 'CB Consumer Confidence', country: 'USD', impact: 'Medium', ms: now + 8 * 3600e3 }];
  const L = releasesAheadLines(upcoming(events, STUDY, now));
  assert.equal(L.length, 2, 'inside 36 hours, high impact, with a family');
  assert.equal(L[0], 'Core PCE Price Index m/m (USD), due Tuesday 22 December at 13:00 London: the release study holds 5 past PCE releases, a sample under 10, so no typical move is quoted.');
  assert.equal(L[1], 'Non-Farm Employment Change (USD), due Wednesday 23 December at 13:00 London, consensus 150K, previous 120K: over 12 past NFP releases (2025-01-05 to 2025-12-05) the typical move in the first 30 minutes was Nasdaq: sample under 10 (6 releases), no figure; Gold 0.3 percent (12 releases); EUR/USD 0.2 percent (12 releases). A size from history with its count, not a direction and not a forecast.');
  const p = releasesAheadPrompt(upcoming(events, STUDY, now));
  assert.match(p, /^TIER-1 RELEASES IN THE NEXT 36 HOURS, with what the release reaction study measured \(description only: you may say the typical size with its count, never which way/); assert.ok(p.includes(`- ${L[1]}`));
  assert.equal(releasesAheadPrompt([]), ''); assert.deepEqual(releasesAheadLines(null), []);
  for (const l of L) assert.doesNotMatch(l, /\b(?:will|should|likely|expect(?:ed)? to|bullish|bearish|buy|sell)\b/i, l);
})();
console.log('releasePlaybook event impact: ok');
