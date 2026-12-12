// Tests for js/policyRates.js.   node js/policyRates.test.mjs
import assert from 'node:assert/strict';
import { latest, parseBoc, parseRbaF1, parseSnb, parseBoj, policyRates, bojUrl, spreadsToUsd, withDecisions, parseBisDaily, jpyTarget, bisPolicyUrl } from './policyRates.js';

let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
await t('parsers: FRED map, BoC Valet, RBA F1, SNB, BoJ', () => {
  assert.deepEqual(latest(new Map([['2026-10-01', 4], ['2026-11-02', 3.75], ['2026-10-15', NaN]])), { date: '2026-11-02', value: 3.75 });
  assert.deepEqual(parseBoc({ observations: [{ d: '2026-10-29', V39079: { v: '2.50' } }, { d: '2026-10-30', V39079: { v: '' } }] }), { date: '2026-10-29', value: 2.5 });
  assert.deepEqual(parseBoc({ observations: [{ d: '2026-11-02', V39079: { v: '2.50' } }, { d: '2026-10-27', V39079: { v: '2.25' } }] }), { date: '2026-11-02', value: 2.5 }, 'newest first, as Valet sends it');
  const rba = 'F1 INTEREST RATES\nTitle,Cash Rate Target,Change in the Cash Rate Target,Interbank\nDescription,x,y,z\n31-Oct-2026,4.35,,4.35\n03-Nov-2026,4.60,0.25,4.60\n04-Nov-2026,,,\n';
  assert.deepEqual(parseRbaF1(rba), { date: '2026-11-03', value: 4.6 });
  assert.deepEqual(parseSnb('"Date";"D0";"Value"\n"2026-10-29";"LZ";"0"\n"2026-10-30";"ZIG";"-0.25"\n"2026-10-30";"LZ";"0"\n'), { date: '2026-10-30', value: 0 });
  assert.deepEqual(parseBoj({ RESULTSET: [{ VALUES: { SURVEY_DATES: [20261029, 20261030, 20261031], VALUES: [0.98, 1.0, null] } }] }), { date: '2026-10-30', value: 1 });
  assert.match(bojUrl(new Date('2026-11-04T00:00:00Z')), /startDate=202609$/);
});
await t('every bank with source and date; a failure is reported, never filled in', async () => {
  const r = await policyRates({
    fred: async id => new Map([['2026-11-01', id === 'DFEDTARU' ? 4 : id === 'DFEDTARL' ? 3.75 : 2]]),
    getJson: async u => (u.includes('bankofcanada') ? { observations: [{ d: '2026-11-03', V39079: { v: '2.50' } }] } : Promise.reject(new Error('HTTP 503'))),
    getText: async u => (u.includes('rba') ? 'Title,Cash Rate Target\n03-Nov-2026,4.60\n' : '"2026-10-30";"LZ";"0"\n'),
    rbnz: async () => ({ current: { rate: 2.75, date: '2026-10-28' } }),
  });
  assert.equal(r.rates.USD.rate, 3.875, 'the Fed is the midpoint of its range'); assert.equal(r.rates.USD.lower, 3.75); assert.equal(r.rates.USD.upper, 4); assert.equal(r.rates.CAD.rate, 2.5); assert.equal(r.rates.AUD.rate, 4.6); assert.equal(r.rates.CHF.rate, 0); assert.equal(r.rates.NZD.rate, 2.75);
  assert.match(r.rates.GBP.source, /Bank Rate · BoE IUDBEDR/); assert.ok(!r.rates.JPY); assert.match(r.errors.JPY, /BoJ data API: HTTP 503/);
});
await t('spreads to the Fed are given in bp, worked out once (the analysts subtracted wrongly: "275bp to EUR" for 4.00 - 2.50)', () => {
  const r = { USD: { rate: 4 }, EUR: { rate: 2.5 }, JPY: { rate: 1.227 }, CAD: { rate: 2.5 }, AUD: { rate: 4.85 }, CHF: { rate: 0 } };
  assert.deepEqual(spreadsToUsd(r), { EUR: -150, JPY: -277, CAD: -150, AUD: 85, CHF: -400 });
  assert.deepEqual(spreadsToUsd({ EUR: { rate: 2.5 } }), {}, 'no Fed rate, no spreads');
});
await t('USD: no lower bound (or a different date) keeps the upper bound as the rate and says so', async () => {
  const base = { getJson: async () => ({}), getText: async () => '', rbnz: async () => null };
  const r = await policyRates({ ...base, fred: async id => (id === 'DFEDTARL' ? Promise.reject(new Error('HTTP 500')) : new Map([['2026-11-01', 4]])) });
  assert.equal(r.rates.USD.rate, 4); assert.match(r.rates.USD.source, /upper bound/); assert.equal(r.rates.USD.lower, undefined);
  const r2 = await policyRates({ ...base, fred: async id => new Map([[id === 'DFEDTARL' ? '2026-10-31' : '2026-11-01', id === 'DFEDTARL' ? 3.75 : 4]]) });
  assert.equal(r2.rates.USD.rate, 4, 'bounds from different days are not averaged');
});
await t('withDecisions: a tracked decision the series has not caught up with replaces it; same rate, older decision; the BoJ target too, keeping its call rate', async () => {
  const rates = { USD: { rate: 3.875, lower: 3.75, upper: 4, asOf: '2026-12-09' }, CHF: { rate: 0, asOf: '2026-12-04' }, JPY: { rate: 1.25, asOf: '2026-12-08', overnight: 1.231, overnightAsOf: '2026-12-09' }, GBP: { rate: 4, asOf: '2026-12-09' } };
  const ms = Date.parse('2026-12-09T19:00:00Z');
  const rows = [
    { ccy: 'USD', event: 'Federal Funds Rate', ms, surprise: { actual: '4.25%' } },
    { ccy: 'CHF', event: 'SNB Policy Rate', ms: Date.parse('2026-12-10T08:30:00Z'), surprise: { actual: '0.00%' } },
    { ccy: 'JPY', event: 'BoJ Policy Rate', ms, surprise: { actual: '1.50%' } },
    { ccy: 'GBP', event: 'Official Bank Rate', ms: Date.parse('2026-11-06T12:00:00Z'), surprise: { actual: '4.25%' } },
    { ccy: 'USD', event: 'Unemployment Rate', ms, surprise: { actual: '9%' } },
  ];
  const out = withDecisions(rates, rows, Date.parse('2026-12-10T09:00:00Z'));
  assert.equal(out.USD.upper, 4.25); assert.equal(out.USD.lower, 4); assert.equal(out.USD.rate, 4.125); assert.equal(out.USD.seriesRate, 3.875); assert.ok(out.USD.fromDecision);
  assert.equal(out.CHF, rates.CHF);        // same rate: untouched
  assert.equal(out.JPY.rate, 1.5); assert.equal(out.JPY.seriesRate, 1.25); assert.equal(out.JPY.overnight, 1.231, 'the call rate rides along');
  assert.equal(out.GBP, rates.GBP);        // a decision older than the series
  assert.equal(spreadsToUsd(out).GBP, -12);   // 4.00 - 4.125, Math.round(-12.5)
  assert.equal(withDecisions(rates, [], Date.now()).USD, rates.USD);
});
const BIS = 'FREQ,REF_AREA,UNIT_MEASURE,TITLE,TIME_PERIOD,OBS_VALUE\nD,JP,368,"From 24 Sep 2026: around 1.25, percent",2026-12-07,1.25\nD,JP,368,"x",2026-12-08,1.25\nD,NZ,368,x,2026-12-04,2.75\n';
await t('JPY is the BoJ target (BIS), not the call rate; the call rate rides along as overnight', async () => {
  assert.deepEqual(parseBisDaily(BIS), { JP: { date: '2026-12-08', value: 1.25 }, NZ: { date: '2026-12-04', value: 2.75 } });
  assert.match(bisPolicyUrl(new Date('2026-12-12T00:00:00Z')), /WS_CBPOL\/1\.0\/D\.JP\+NZ\?startPeriod=2026-10-13&format=csv$/);
  const base = { fred: async () => new Map(), getText: async u => (u.includes('WS_CBPOL') ? BIS : ''), rbnz: async () => null };
  const r = await policyRates({ ...base, getJson: async u => (u.includes('STRDCLUCON') ? { RESULTSET: [{ VALUES: { SURVEY_DATES: [20261208, 20261209], VALUES: [1.229, 1.232] } }] } : {}) });
  assert.equal(r.rates.JPY.rate, 1.25); assert.equal(r.rates.JPY.asOf, '2026-12-08'); assert.equal(r.rates.JPY.overnight, 1.232); assert.equal(r.rates.JPY.overnightAsOf, '2026-12-09');
  assert.match(r.rates.JPY.source, /policy target.*BIS/); assert.ok(!r.errors.JPY);
  // BIS lags a hike: a newer call rate on the next step wins, said so
  assert.deepEqual(jpyTarget({ date: '2026-12-18', value: 1.25 }, { date: '2026-12-22', value: 1.478 }).value, 1.5);
  assert.ok(jpyTarget({ date: '2026-12-18', value: 1.25 }, { date: '2026-12-22', value: 1.478 }).inferred);
  assert.equal(jpyTarget({ date: '2026-12-08', value: 1.25 }, { date: '2026-12-09', value: 1.232 }).value, 1.25);
  assert.equal(jpyTarget(null, { date: '2026-12-09', value: 1.15 }), null, 'a call rate far from any step is not read as a target');
  assert.equal(jpyTarget(null, null), null);
});
await t('NZD: RBNZ first; when it fails, BIS with the lag said in the source', async () => {
  const base = { fred: async () => new Map(), getJson: async () => ({}), getText: async u => (u.includes('WS_CBPOL') ? BIS : '') };
  const r = await policyRates({ ...base, rbnz: async () => { throw new Error('HTTP 403'); } });
  assert.equal(r.rates.NZD.rate, 2.75); assert.equal(r.rates.NZD.asOf, '2026-12-04'); assert.equal(r.rates.NZD.fallback, 'BIS'); assert.match(r.rates.NZD.source, /BIS WS_CBPOL.*HTTP 403.*lags/); assert.ok(!r.errors.NZD);
  const r2 = await policyRates({ ...base, rbnz: async () => ({ current: { rate: 3, date: '2026-12-10' } }) });
  assert.equal(r2.rates.NZD.rate, 3); assert.ok(!r2.rates.NZD.fallback);
  const r3 = await policyRates({ ...base, getText: async () => { throw new Error('BIS down'); }, rbnz: async () => null });
  assert.ok(!r3.rates.NZD); assert.match(r3.errors.NZD, /RBNZ decisions: no value; BIS: BIS down/);
});
console.log(`policyRates: ${n} tests passed`);
