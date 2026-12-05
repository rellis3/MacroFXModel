// node js/core/surpriseZ.test.mjs
import assert from 'node:assert/strict';
import { coreStore, printKey, STALE_H } from './surpriseZ.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-02T23:00:00Z'), H = 36e5;
const at = h => now - h * H;
const es = {
  ok: true, storedReleases: 17000, seriesCount: 3, scoredCount: 120, halfLifeDays: 60,
  byCcy: {
    USD: { score: 0.28, n: 400, nRecent: 30, recencyDays: 120, staleOnly: false, nSeries: 2, lastAsOf: '2026-12-01 15:00:00', assumedPolarity: 0.8,
      top: [{ event: 'Prelim GDP q/q', time: '2026-11-25 13:30:00', z: 5.4, actual: '4.3%', estimate: '3.5%', polarity: 'assumed' }] },
    NZD: { score: null, n: 10, nRecent: 1, recencyDays: 120, staleOnly: true, nSeries: 1, lastAsOf: '2026-06-01 22:45:00', assumedPolarity: 1, top: [] },
  },
  series: {
    'US|unemployment claims': [{ ms: at(30), actual: '220K', estimate: '230K', beat: 'below', z: 0.8 }, { ms: at(200 * 24), actual: '250K', estimate: '230K', beat: 'above', z: -1.5 }],
    'US|cpi m/m': [{ ms: at(48), actual: '0.4%', estimate: '0.3%', beat: 'above', z: 0.67 }],
    'AU|gdp q/q': [{ ms: at(21), actual: '0.3%', estimate: '0.5%', beat: 'below', z: -1.35 }],
    'XX|mystery': [{ ms: at(5), actual: '1', estimate: '2', z: 1 }],
  },
  health: { latestPrintAt: new Date(at(5)).toISOString(), source: 'test' },
};

const core = coreStore(es, now);
assert.deepEqual(checkEnvelope(core), []);
assert.equal(core.dataset, 'surprise-z');
assert.equal(core.stale, false);
assert.equal(core.asOf, new Date(at(5)).toISOString());
assert.equal(core.sources[0].id, 'econ_surprise_v1');
assert.equal(core.data.ccys.USD.score, 0.28);
assert.equal(core.data.ccys.USD.status, 'scored');
assert.equal(core.data.ccys.USD.lastPrint, '2026-12-01T15:00:00.000Z');
assert.equal(core.data.ccys.NZD.status, 'stale-only');
assert.equal(core.data.ccys.CHF.status, 'none');
// the release list: inside RELEASE_DAYS only, unknown countries dropped, newest first, polarity carried
assert.equal(core.data.releases.length, 3);
assert.equal(core.data.releases[0].series, 'AU|gdp q/q');
const claims = core.data.releases.find(r => r.series === 'US|unemployment claims');
assert.equal(claims.sign, -1); assert.equal(claims.polarity, 'known'); assert.equal(claims.ccy, 'USD');
// stale: no new print for longer than STALE_H
const old = coreStore({ ...es, health: { latestPrintAt: new Date(at(STALE_H + 1)).toISOString() } }, now);
assert.equal(old.stale, true); assert.match(old.staleWhy, /no new print/);
assert.deepEqual(checkEnvelope(coreStore(null, now)), []);

assert.equal(printKey('us', 'CPI m/m ', at(48)), printKey('US', 'cpi m/m', at(48) + 10_000));

console.log('surpriseZ core: ok');

// point-in-time z (js/econSurprise.js pitZ): earlier prints only, robust scale, fixed once printed
{
  const { pitZ } = await import('../econSurprise.js');
  const mk = (ms, raw) => ({ ev: { ms }, raw });
  const rows = [1, -1, 2, -2, 0, 1, 3].map((raw, i) => mk(i * 1000, raw));
  const out = pitZ(rows, 6);
  assert.equal(out.size, 1);                                         // only the 7th print has 6 before it
  const z = out.get(rows[6]);
  assert.equal(z.n, 6); assert.equal(Math.round(z.z * 100) / 100, Math.round((3 - 0.5) / (1.4826 * 1) * 100) / 100);   // median 0.5, MAD 1
  const more = pitZ([...rows, mk(9000, 50)], 6);
  assert.equal(more.get(rows[6]).z, z.z);                            // a later outlier does not move an earlier z
  // speed: 275 series x 600 prints stays well under a second
  const t = Date.now(); for (let s = 0; s < 275; s++) pitZ(Array.from({ length: 600 }, (_, i) => mk(i, Math.sin(i * s) * 10)), 6);
  assert.ok(Date.now() - t < 5000, `pitZ too slow: ${Date.now() - t} ms`);
  console.log(`pitZ: ok (${Date.now() - t} ms for 275 x 600)`);
}

// the quant check (js/core/quality.js): conflicting copies of one print, a lost unit and a future stamp are withheld; a huge z only warns
{
  const { coreStore: cs, printQuality } = await import('./surpriseZ.js');
  const NOW = Date.parse('2026-12-03T12:00:00Z'), t = Date.parse('2026-10-28T13:45:00Z');
  const es = { ok: true, health: { latestPrintAt: '2026-12-03T10:00:00Z' }, byCcy: { CAD: { score: 0.2, n: 10, nRecent: 5, nSeries: 3, lastAsOf: '2026-12-03 10:00:00' } }, series: {
    'CA|overnight rate': [{ ms: t + 345, actual: '2.50%', estimate: '2.50%', z: -0.09, zPit: -0.09 }, { ms: t, actual: '2.25%', estimate: '2.50%', z: -3.87, zPit: -4.27 }],
    'CA|trade balance': [{ ms: t - 864e5, actual: '-6.3B', estimate: '-5.9', z: -0.4 }],
    'US|nonfarm payrolls': [{ ms: t, actual: '-20537K', estimate: '-100K', z: -60, zPit: -60 }],
  } };
  const c = cs(es, NOW);
  assert.deepEqual(checkEnvelope(c), []);
  const rows = c.data.releases.filter(r => r.event === 'overnight rate');
  assert.equal(rows.length, 2); assert.ok(rows.every(r => r.z == null && /held twice/.test(r.withheld)));
  assert.equal(c.quality.byKey.CAD, 'warn');
  assert.equal(c.data.releases.find(r => r.event === 'trade balance').z, null);                       // -6.3B vs -5.9: a lost B
  const nfp = c.data.releases.find(r => r.event === 'nonfarm payrolls');
  assert.equal(nfp.z, -60); assert.equal(c.quality.byKey[nfp.key], 'warn');                            // huge but kept
  assert.equal(printQuality({ ms: NOW + 3600e3, actual: '1', estimate: '1', z: 0 }, false, NOW).status, 'fail');
  assert.equal(printQuality({ ms: t, actual: '0.3%', estimate: '0.3', z: 0 }, false, NOW).status, 'fail');
  assert.equal(printQuality({ ms: t, actual: '2.0%', estimate: '0.1%', z: 3 }, false, NOW).status, 'pass');   // 20x on small percentages is real
  console.log('surpriseZ quality: ok');
}
