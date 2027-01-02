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

// ── 2027-01-02, panel review item 1: the day of the prices, the carried mark, one day for two banks, the UK's two sources, and the 17 November artefact ──
import { buildPricing, monthlyPath, rungDay, priceDay, weekRef, nextRange, nextText, nextPriced, panelHtml, ageChip, datesOf } from '../terminal/cbPricingCore.js';
import { onSameDay, coreStore as coreOf } from './cbPricing.js';
import { expectations } from '../cbExpectations.js';
import { cbxWithCore } from '../deskPack.js';
import { pathDifferential } from '../paperBoardsCore.js';
import { FOMC_MEETINGS } from '../fomcCalendar.js';
import { BOE_MEETINGS } from '../boeCalendar.js';
import { MEETINGS as M27 } from '../cbMeetingPath.js';
import { BOJ_MEETINGS } from '../bojCalendar.js';
import { ECB_MEETINGS } from '../ecbCalendar.js';
import { RBA_MEETINGS } from '../rbaCalendar.js';
import fs27 from 'node:fs'; import test from 'node:test';
const F27 = JSON.parse(fs27.readFileSync(new URL('../../tests/fixtures/cb_pricing/2027-01-01_inputs.json', import.meta.url), 'utf8')), NOW27 = Date.parse(F27.capturedAt);
const CAL27 = { USD: datesOf(FOMC_MEETINGS), EUR: datesOf([...ECB_MEETINGS, ...M27.EUR.dates]), GBP: datesOf([...BOE_MEETINGS, ...M27.GBP.dates]), JPY: datesOf([...BOJ_MEETINGS, ...M27.JPY.dates]), AUD: datesOf(RBA_MEETINGS) };
const P27 = buildPricing({ futures: F27.futures, boe: F27.boe, policy: F27.policy, calendars: CAL27, now: NOW27 }), C27 = coreOf(P27, NOW27), B27 = C27.data.banks;

test('every bank carries the day of its prices, not the time of the pull, and a strip the pull did not refresh is marked', () => {
  assert.deepEqual(Object.fromEntries(['USD', 'EUR', 'GBP', 'JPY', 'AUD'].map(c => [c, B27[c].source.asOf])), { USD: '2026-12-31', EUR: '2026-12-30', GBP: '2026-12-31', JPY: '2026-12-30', AUD: '2026-12-31' });
  assert.equal(B27.USD.source.pulledAt, '2027-01-01T17:30:13Z'); assert.equal(B27.USD.source.carried, true); assert.equal(B27.EUR.source.carried, false);
  assert.match(B27.USD.notes.join(), /got no price for this bank: the prices of 31 Dec are carried over/);
  assert.match(ageChip(P27.banks[0].source), /prices of 31 Dec, carried over/); assert.doesNotMatch(panelHtml(P27, { now: NOW27 }), /2027-01-01 17:30 \(laptop/);
  // Tokyo books its evening session to the next trading day: a bar dated after the pull is a price of the session before
  assert.equal(rungDay({ date: '2027-01-04', dateDayAgo: '2026-12-30' }, '2027-01-01T17:30:13Z'), '2026-12-30'); assert.equal(rungDay({ rate: 1 }, '2027-01-01'), null); assert.equal(priceDay([{ rate: 1 }], 'x'), null);
});
test('a week that is one day long is not a week: the Bank of Japan has no week change on 1 January 2027', () => {
  assert.ok(B27.JPY.meetings.every(m => m.w1Bp === null)); assert.match(B27.JPY.notes.join(), /no week's change: the older close held is from 29 Dec, 1 day before/);
  assert.equal(weekRef([{ dateWeekAgo: '2026-12-24' }], '2026-12-31').ok, true); assert.equal(weekRef([{}], '2026-12-31').ok, true); assert.ok(B27.USD.m12.w1Bp > 10);
});
test('a nearly flat strip never reads as a coin-toss cut (the Fed, 17 November 2027), and the scored records keep the figure they began on', () => {
  const m = Object.fromEntries(B27.USD.meetings.map(x => [x.date, x]));
  assert.equal(m['2027-11-17'].cumBp, 69, 'the clean December contract'); assert.ok(Math.abs(m['2027-11-17'].prob) < 0.2); assert.ok(Math.abs(m['2027-10-27'].stepBp) < 2, `October ${m['2027-10-27'].stepBp}bp`);
  assert.equal(B27.USD.m12.scoredBp, 66); assert.equal(B27.USD.m12.scoredW1Bp, 4.5);
  // the read-back gives the true path back exactly when the contracts are consistent
  const rungs = [{ month: '202709', rate: 4 }, { month: '202710', rate: (27 * 4 + 4 * 4.25) / 31 }, { month: '202711', rate: (17 * 4.25 + 13 * 4.5) / 30 }, { month: '202712', rate: 4.5 }];
  const p = monthlyPath(rungs, ['2027-10-27', '2027-11-17'], { all: ['2027-10-27', '2027-11-17'], overnight: 4, lagDays: 1, now: Date.parse('2027-09-10T00:00:00Z') });
  assert.equal(p[0].method, 'read back'); assert.ok(Math.abs(p[0].post - 4.25) < 1e-9 && Math.abs(p[1].post - 4.5) < 1e-9);
});
test('the UK\'s February meeting is a range with both dates, and no chance is printed past 100%', () => {
  const g = P27.banks.find(b => b.ccy === 'GBP'), r = nextRange(g);
  assert.equal(r.lo.prob, 0.54); assert.equal(r.lo.asOf, '2026-12-17'); assert.ok(r.hi.prob > 1); assert.equal(r.hi.asOf, '2026-12-31');
  assert.equal(nextText(g), 'a 25bp hike: 54% on the Bank\u2019s own curve of 17 Dec, fully priced in futures of 31 Dec'); assert.ok(nextPriced(P27).GBP.range); assert.equal(nextPriced(P27).USD.range, undefined);
  assert.doesNotMatch(panelHtml(P27, { now: NOW27 }).replace(/title="[^"]*"/g, ''), />[+−]1(?!00)\d\d%</); assert.equal(B27.GBP.alt.m12.date, '2027-12-16');
});
test('two banks are compared only on a day both hold a price for', () => {
  const s = onSameDay(B27.EUR, B27.USD); assert.equal(s.on, '2026-12-30'); assert.equal(s.a.m12, B27.EUR.m12.bp); assert.equal(s.b.m12, B27.USD.dayAgo.m12);
  assert.equal(onSameDay(B27.GBP, B27.USD).on, '2026-12-31'); assert.equal(onSameDay({ source: { asOf: '2026-12-17' }, m3: { bp: 1 } }, B27.USD), null);
  const cbx = cbxWithCore(expectations(F27.futures, Object.fromEntries(Object.entries(F27.policy).map(([k, v]) => [k, v.rate])), NOW27), C27), d = pathDifferential(cbx), eu = d.rows.find(x => x.pair === 'EURUSD'), gu = d.rows.find(x => x.pair === 'GBPUSD');
  assert.equal(eu.on, '2026-12-30'); assert.equal(eu.stepped, 'USD'); assert.ok(Math.abs(eu.m12 - (B27.EUR.m12.bp - B27.USD.dayAgo.m12)) < 1e-9); assert.equal(eu.w12, null);
  assert.equal(gu.stepped, undefined); assert.ok(Math.abs(gu.m12 - (B27.GBP.m12.bp - B27.USD.m12.bp)) < 1e-9); assert.equal(cbx.banks.USD.carried, true); assert.equal(cbx.banks.JPY.rungs[0].weekOk, false);
});
test('the true week, where the pull gives one beside a bar booked to the next trading day', () => {
  const f = { ...F27.futures, banks: { JPY: { ...F27.futures.banks.JPY, rungs: F27.futures.banks.JPY.rungs.map(r => ({ ...r, rateWeekReal: r.rate - 0.04, dateWeekReal: '2026-12-24' })) } } };
  const j = coreOf(buildPricing({ futures: f, policy: F27.policy, calendars: CAL27, now: NOW27 }), NOW27).data.banks.JPY; assert.ok(j.meetings.at(-1).w1Bp > 2 && j.meetings.at(-1).w1Bp < 6, `${j.meetings.at(-1).w1Bp}`); assert.equal(j.w1AsOf, '2026-12-24');
});
