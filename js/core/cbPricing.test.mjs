// node js/core/cbPricing.test.mjs
import assert from 'node:assert/strict';
import { coreStore, priceBy } from './cbPricing.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-02T12:00:00Z');
const pricing = { ok: true, banks: [
  { ccy: 'USD', bank: 'Fed', policy: 3.625, status: 'priced', source: { label: 'ZQ', asOf: '2026-12-02T06:30:00Z', ageH: 5, laptop: true },
    meetings: [{ date: '2026-12-10', stepBp: -10, cumBp: -10, prob: -0.4, w1Bp: -2 }, { date: '2027-01-28', stepBp: -5, cumBp: -15, prob: -0.2, w1Bp: -3 }, { date: '2027-06-16', stepBp: -20, cumBp: -35, prob: -0.8, w1Bp: -4 }, { date: '2028-01-20', stepBp: -5, cumBp: -40, prob: -0.2 }] },
  { ccy: 'NZD', bank: 'RBNZ', status: 'calendar-only', meetings: [], calendar: [{ date: '2027-02-18' }], notes: ['no market pricing source'] },
] };

// horizons: last meeting inside the window; none inside -> 0
assert.deepEqual(priceBy(pricing.banks[0].meetings, 92, now), { bp: -15, date: '2027-01-28', w1Bp: -3 });
assert.equal(priceBy(pricing.banks[0].meetings, 366, now).bp, -35);
assert.equal(priceBy([{ date: '2027-09-01', cumBp: -25 }], 92, now).bp, 0);
assert.equal(priceBy([], 92, now), null);

const core = coreStore(pricing, now);
assert.deepEqual(checkEnvelope(core), []);
assert.equal(core.stale, false);
assert.equal(core.asOf, '2026-12-02T06:30:00.000Z');
assert.equal(core.sources[0].id, 'cb_rate_futures_v1');
assert.equal(coreStore({ ok: true, banks: [{ ...pricing.banks[0], source: { ...pricing.banks[0].source, ageH: 80 } }] }, now).stale, true);
assert.equal(core.data.banks.USD.next.stepBp, -10);
assert.equal(core.data.banks.USD.m12.bp, -35);
assert.equal(core.data.banks.NZD.status, 'calendar-only');
assert.equal(core.data.banks.NZD.m12, null);
assert.equal(core.data.banks.NZD.next.date, '2027-02-18');

console.log('cbPricing core: ok');

// the quant check (js/core/quality.js): a path that does not add up, or a meeting already held, is withheld; a big week only warns
{
  const { qualityOf, coreStore: cs } = await import('./cbPricing.js');
  const NOW = Date.parse('2026-12-03T12:00:00Z');
  const src = { label: 'IBKR futures', asOf: '2026-12-03T06:30:00Z', ageH: 5.5, laptop: true };
  const good = { ccy: 'USD', bank: 'Fed', source: src, m12: { w1Bp: -90 }, meetings: [{ date: '2026-12-09', stepBp: -20, cumBp: -20 }, { date: '2027-01-27', stepBp: -10, cumBp: -30 }] };
  const q1 = qualityOf(good, NOW);
  assert.equal(q1.status, 'warn'); assert.equal(q1.issues[0].id, 'week');
  assert.equal(qualityOf({ ...good, meetings: [{ date: '2026-12-09', stepBp: -20, cumBp: -20 }, { date: '2027-01-27', stepBp: -10, cumBp: -45 }] }, NOW).status, 'fail');
  assert.equal(qualityOf({ ...good, meetings: [{ date: '2026-12-01', stepBp: -20, cumBp: -20 }] }, NOW).status, 'fail');
  assert.equal(qualityOf({ ...good, meetings: [{ date: '2026-12-09', stepBp: -2500, cumBp: -2500 }] }, NOW).status, 'fail');   // bp held as hundredths
  const body = { ok: true, banks: [{ ccy: 'USD', bank: 'Fed', status: 'priced', source: src, meetings: [{ date: '2026-12-09', stepBp: -20, cumBp: -20 }, { date: '2027-01-27', stepBp: -10, cumBp: -45 }] }] };
  const c = cs(body, NOW);
  assert.equal(c.data.banks.USD.status, 'withheld'); assert.equal(c.data.banks.USD.m3, null); assert.match(c.data.banks.USD.withheld, /does not add up/);
  assert.equal(c.quality.status, 'fail');
  console.log('cbPricing quality: ok');
}

// readFutures: the core's one read of the futures pull, parsed exactly as the old readers did (wrapped or bare, failed read = null)
{
  const { readFutures } = await import('./cbPricing.js');
  const fake = v => ({ get: async () => { if (v instanceof Error) throw v; return v; } });
  const assert = (await import('node:assert/strict')).default;
  assert.deepEqual(await readFutures(fake(JSON.stringify({ data: { banks: { USD: {} } } }))), { banks: { USD: {} } });
  assert.deepEqual(await readFutures(fake(JSON.stringify({ banks: { EUR: {} } }))), { banks: { EUR: {} } });
  assert.equal(await readFutures(fake(null)), null);
  assert.equal(await readFutures(fake(new Error('kv down'))), null);
  console.log('cbPricing readFutures: ok');
  const { readMpt } = await import('./cbPricing.js');
  assert.deepEqual(await readMpt(fake(JSON.stringify({ key: 'mpt', data: { asOf: '2026-12-03' }, timestamp: 1 }))), { asOf: '2026-12-03' });
  assert.deepEqual(await readMpt(fake(JSON.stringify({ asOf: 'flat' }))), { asOf: 'flat' });
  assert.equal(await readMpt(fake(null)), null);
  await assert.rejects(readMpt(fake(new Error('kv down'))));
  assert.equal(await readMpt(fake(new Error('kv down')), { kvSafe: true }), null);
  console.log('cbPricing readMpt: ok');
}

// readZq: the /api/fed-path parse (JSON, .data unwrap), null when absent; bad JSON throws (the route's try decides)
{
  const { readZq } = await import('./cbPricing.js');
  const kvOf = v => ({ get: async () => v });
  const assert2 = (await import('node:assert/strict')).default;
  assert2.deepEqual(await readZq(kvOf(JSON.stringify({ data: { rungs: [1] } }))), { rungs: [1] });
  assert2.deepEqual(await readZq(kvOf(JSON.stringify({ rungs: [2] }))), { rungs: [2] });
  assert2.equal(await readZq(kvOf(null)), null);
  await assert2.rejects(readZq(kvOf('{bad')));
  console.log('cbPricing readZq: ok');
}

// policy-base (2026-12-22): a first-meeting step over 35bp against a policy rate dated before the bank's latest decision FAILS (the bank is withheld)
{
  const { coreStore: cs, policyBase, STALE_BASE_STEP_BP } = await import('./cbPricing.js');
  const A = (await import('node:assert/strict')).default, at = Date.parse('2026-12-22T12:00:00Z');
  const src = { label: 'TONA', asOf: '2026-12-22T06:30:00Z', ageH: 5, laptop: true };
  const bank = (over = {}) => ({ ccy: 'JPY', bank: 'BoJ', policy: 1.25, policyAsOf: '2026-12-15', lastMeeting: '2026-12-18', status: 'priced', source: src,
    meetings: [{ date: '2027-01-22', stepBp: 40.2, cumBp: 40.2, prob: 1.61 }, { date: '2027-03-19', stepBp: 10, cumBp: 50.2, prob: 0.4 }], ...over });
  A.equal(STALE_BASE_STEP_BP, 35);
  // the fault of 2026-12-22: BoJ 1.25 dated 12-15, the decision on 12-18, +40.2bp "priced for the next meeting"
  const bad = cs({ ok: true, banks: [bank()] }, at);
  A.equal(bad.quality.status, 'fail'); A.equal(bad.data.banks.JPY.status, 'withheld'); A.equal(bad.data.banks.JPY.next, null); A.equal(bad.data.banks.JPY.m12, null);
  A.match(bad.data.banks.JPY.withheld, /40\.2bp priced for 2027-01-22 against a policy rate of 1\.25% dated 2026-12-15, before the BoJ decision of 2026-12-18/);
  A.ok(bad.quality.issues.some(i => i.key === 'JPY' && i.id === 'policy-base' && i.status === 'fail'));
  // priced from the corrected policy rate (1.50 from the decision print, dated the decision day): the same strip reads +15.2bp and passes
  const good = cs({ ok: true, banks: [bank({ policy: 1.5, policyAsOf: '2026-12-18', meetings: [{ date: '2027-01-22', stepBp: 15.2, cumBp: 15.2, prob: 0.61 }, { date: '2027-03-19', stepBp: 10, cumBp: 25.2, prob: 0.4 }] })] }, at);
  A.equal(good.data.banks.JPY.status, 'priced'); A.equal(good.data.banks.JPY.next.stepBp, 15.2); A.equal(good.data.banks.JPY.policyAsOf, '2026-12-18'); A.equal(good.data.banks.JPY.lastDecision, '2026-12-18');
  A.ok(!good.quality.issues.some(i => i.id === 'policy-base'));
  // an old policy date with a small first step is harmless (a hold): pass. A big step against a policy rate as new as the decision: pass (the 75bp step warn still applies)
  A.equal(policyBase({ ...bank(), meetings: [{ date: '2027-01-22', stepBp: 12 }] }).status, 'pass');
  A.equal(policyBase({ ...bank(), meetings: [{ date: '2027-01-22', stepBp: -35 }] }).status, 'pass', 'at the limit');
  A.equal(policyBase({ ...bank(), policyAsOf: '2026-12-18', lastDecision: '2026-12-18' }).status, 'pass');
  A.equal(policyBase({ ...bank(), lastDecision: '2026-12-18', policyAsOf: '2026-12-15', meetings: [{ date: '2027-01-22', stepBp: -48 }] }).status, 'fail', 'cuts too');
  // the publisher dated after the decision but a decision print disagrees with it (the ECB on 2026-12-22 without the overlay): fail, naming both
  const ecb = cs({ ok: true, policyWarnings: { EUR: 'the decision print (2.75%) and the publisher series (2.5% as of 2026-12-22) disagree by 25 bp; the publisher value is kept' },
    banks: [bank({ ccy: 'EUR', bank: 'ECB', policy: 2.5, policyAsOf: '2026-12-22', lastMeeting: '2026-12-17', meetings: [{ date: '2027-02-04', stepBp: 58.9, cumBp: 58.9, prob: 2.36 }] })] }, at);
  A.equal(ecb.data.banks.EUR.status, 'withheld'); A.match(ecb.data.banks.EUR.withheld, /58\.9bp priced for 2027-02-04 against a policy rate of 2\.5% that a decision print disagrees with/);
  console.log('cbPricing policy-base: ok');
}
