import test from 'node:test'; import assert from 'node:assert/strict';
import { build, coreStore, ECONOMIES, growthWord, pricesWord, bankWord, verdictOf, nextFor, sayOf } from './economyLine.js';
import { checkEnvelope } from './registry.js';
import { countryRows } from '../terminal/ccyMacroStrip.js';
const T = d => Date.parse(`${d}T10:00:00Z`), NOW = T('2027-01-02');
const cpi = (v, p) => ({ family: 'cpi', event: 'CPI y/y', actual: `${v}%`, prev: `${p}%`, ms: T('2026-12-10') }), un = (v, p) => ({ family: 'labour', event: 'Unemployment Rate', actual: `${v}%`, prev: `${p}%`, ms: T('2026-12-04') });
const o = { st: { data: { rows: [{ ccy: 'USD', economy: 'United States', growth: { gdpQoq: 1.05, gdpQuarter: '2026-07-01' } }, { ccy: 'JPY', economy: 'Japan', growth: { gdpQoq: -0.19, gdpQuarter: '2026-07-01' } }, { ccy: 'NZD', economy: 'New Zealand', growth: {} }] } },
  mb: { cells: { USD: { cpi: cpi(3.7, 3.7), labour: un(4, 4.1) }, JPY: { cpi: cpi(2.6, 2.3), labour: un(2.5, 2.4) }, AUD: { cpi: cpi(4.9, 4.3), gdp: { family: 'gdp', event: 'GDP q/q', actual: '0.3%', prev: '0.4%', ms: T('2026-12-02') } } } }, el: { data: { ccys: { USD: { gdpGrowth: { value: 1.05, prev: 0.55, date: '2026-07-01' } } } } },
  cbp: { asOf: '2027-01-01T17:30:00Z', stale: false, data: { banks: { USD: { policy: 4.125, policyAsOf: '2027-01-01', status: 'priced', m12: { bp: 64.5, date: '2027-11-17' }, next: { date: '2027-01-27' } }, AUD: { policy: 4.85, status: 'priced', m12: { bp: -44.9, date: '2027-12-14' } }, NZD: { policy: 3, status: 'calendar-only', m12: null } } } },
  wr: { banks: { NZ: { ccy: 'NZD', rate: 3, change3m: 0.25 }, CN: { ccy: 'CNY', rate: 3, change3m: 0 } } }, cn: { china: { cpi: { value: 0.6, prev: 0.7, date: '2026-11' } }, em: { rows: [{ id: 'MX', policy: { rate: 6.25, change3m: -0.25, date: '2026-12-21' }, cpi: { value: 3.88, prev: 3.75, date: '2026-11', source: 'BIS' } }] } },
  cli: { rows: [{ area: 'CHN', cli: 96.49, chg1m: -0.42, period: '2026-11' }, { area: 'MEX', cli: 102.23, chg1m: 0.11, period: '2026-11' }] }, nc: { gdpnow: { quarter: '2026-10-01', value: 0.78 } },
  cal: { data: { rows: [{ country: 'US', kind: 'release', event: 'Core CPI m/m', ms: T('2027-01-13'), tier: 1 }, { country: 'US', kind: 'release', event: 'CPI y/y', ms: T('2027-01-13'), tier: 1 }, { country: 'US', kind: 'release', event: 'Factory Orders m/m', ms: T('2027-01-05'), tier: 2 }, { country: 'JP', kind: 'decision', event: 'BOJ Policy Rate', ms: T('2027-01-22'), tier: 1, certainty: 'expected' }] } } };
const by = d => Object.fromEntries(d.rows.map(r => [r.id, r]));
test('ten economies, each with the Economy table\'s own figures and the period each is for', () => {
  const d = build(o, NOW), x = by(d), t = countryRows({ st: o.st.data, mb: o.mb, el: o.el.data }).find(r => r.ccy === 'USD'); assert.equal(d.rows.length, 10);
  assert.equal(x.US.growth.v, Math.round(t.gdp.v * 10) / 10); assert.equal(x.US.inflation.v, t.cpi.v); assert.equal(x.US.jobs.v, t.unemp.v);
  assert.deepEqual([x.US.growth.period, x.US.inflation.period, x.US.growth.dir, x.US.inflation.dir, x.US.jobs.dir], ['Q3 26', 'Nov 26', 1, 0, -1]); assert.equal(x.US.inflation.gap, 1.7); assert.equal(x.US.growth.now.v, 0.2); assert.equal(x.US.bank.rateText, '4.00 to 4.25%');
});
test('the verdict follows the written rule, in at most twelve words', () => {
  const d = build(o, NOW), x = by(d);
  assert.equal(x.US.verdict, 'Growing, prices too hot, bank expected to raise'); assert.match(x.JP.verdict, /^Shrinking, prices a little hot/); assert.equal(x.AU.verdict, 'Growing, prices too hot, bank expected to cut'); assert.match(x.NZ.verdict, /Bank has been raising/i);
  assert.equal(x.CN.verdict, 'Growth outlook below usual, prices rising too slowly, bank on hold'); assert.equal(x.MX.verdict, 'Growth outlook above usual, prices a little hot, bank has been cutting');
  for (const r of d.rows) assert.ok(r.verdict.split(' ').filter(Boolean).length <= 12, r.verdict);
  assert.deepEqual([growthWord({ v: 0 }).k, growthWord({ v: 0.1 }).k, growthWord({ v: 0.2 }).k, growthWord({ v: -0.1 }).k, growthWord(null)], ['slow', 'slow', 'growing', 'shrinking', null]);
  assert.deepEqual([1.1, 1, 0.3, 0, -0.3, -0.4].map(g => pricesWord(g).k), ['hot', 'warm', 'near', 'near', 'near', 'low']); assert.deepEqual([12.5, 12.4, -12.5].map(b => bankWord({ bp12: b }).k), ['raise', 'hold', 'cut']); assert.equal(verdictOf({}), '');
  assert.doesNotMatch(JSON.stringify(d), /\b(buy|sell|will rise|will fall|signals)\b/i);
});
test('what is not held is named and never filled', () => {
  const x = by(build(o, NOW)); assert.equal(x.CN.jobs, null); assert.equal(x.CN.growth.v, null); assert.ok(x.CN.notHeld.includes('GDP') && x.CN.notHeld.includes('unemployment')); assert.equal(x.MX.next, null); assert.equal(x.NZ.bank.bp12, null);
  const old = by(build({ ...o, cbp: { ...o.cbp, stale: true } }, NOW)); assert.equal(old.US.bank.bp12, null, 'an old price is not printed as what is expected now');
  const none = build({}, NOW); assert.equal(none.rows.every(r => r.verdict === ''), true); assert.equal(none.missing.length, 8);
});
test('the next release: the high-impact one first, the headline before its core, an expected date marked', () => {
  const r = o.cal.data.rows; assert.equal(nextFor(r, 'US', NOW).event, 'CPI y/y'); assert.deepEqual([nextFor(r, 'JP', NOW).name, nextFor(r, 'JP', NOW).about], ['rate decision', true]); assert.equal(nextFor(r, 'CN', NOW), null);
});
test('the standard envelope, and a line above the table that counts its own rows', () => {
  const d = build(o, NOW), a = coreStore(d, { now: NOW }); assert.deepEqual(checkEnvelope(a), []); assert.equal(a.ok, true); assert.equal(coreStore(build({}, NOW), { now: NOW }).ok, false); assert.equal(ECONOMIES.length, 10);
  assert.match(sayOf(d.rows).join(' '), /Prices are rising much too fast in the US and Australia, and Japan is shrinking\. Markets expect higher rates within a year from 1 of the 2 banks they price, and lower rates from the RBA\./);
});
