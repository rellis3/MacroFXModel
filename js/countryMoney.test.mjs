// Tests for js/countryMoney.js. Run: node --test js/countryMoney.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { parseImf, parseGdp, last4, buildCountryMoney, fetchCountryMoney, savedCopy, COUNTRIES } from './countryMoney.js';
const ser = (c, i, obs) => `<Series COUNTRY="${c}" BOP_ACCOUNTING_ENTRY="X" INDICATOR="${i}" UNIT="USD" FREQUENCY="Q">${obs.map(([q, v]) => `<Obs TIME_PERIOD="${q}" OBS_VALUE="${v}" />`).join('')}</Series>`, YR = ['2025-Q3', '2025-Q4', '2026-Q1', '2026-Q2'];
test('four quarters are added only when all four follow on', () => {
  assert.deepEqual(last4(YR.map(q => ({ q, v: 2 }))), { q: '2026-Q2', from: '2025-Q3', v: 8 }); assert.equal(last4(['2025-Q2', '2025-Q4', '2026-Q1', '2026-Q2'].map(q => ({ q, v: 2 }))), null); assert.equal(last4([{ q: '2026-Q2', v: 1 }]), null);
});
test('the IMF text and the World Bank table become one row a country, each as a share of a year of output', () => {
  const iip = parseImf(ser('USA', 'NIIP', [['2026-Q2', -2e13], ['2025-Q2', -1.8e13]])), bop = parseImf(ser('USA', 'CAB', YR.map(q => [q, -25e10])) + ser('USA', 'P_F5', YR.slice(1).map(q => [q, 1e11]))), gdp = parseGdp([{}, [{ countryiso3code: 'USA', date: '2024', value: 2e13 }, { countryiso3code: 'USA', date: '2025', value: 2.5e13 }, { countryiso3code: 'USA', date: '2026', value: null }]]);
  const r = buildCountryMoney({ iip, bop, gdp }).rows[0]; assert.equal(r.gdp.year, 2025); assert.equal(r.net.usdBn, -20000); assert.equal(r.net.pct, -80); assert.equal(r.net.yearAgoBn, -18000); assert.equal(r.cab.usdBn, -1000); assert.equal(r.cab.pct, -4); assert.equal(r.shares, null, 'three quarters are not a year');
});
test('a source that does not answer leaves the saved copy, marked as saved, and the key facts are in it', async () => {
  const j = await fetchCountryMoney({ fetchImpl: async () => ({ ok: false, status: 503 }) }); assert.equal(j.saved, true); assert.match(j.error, /503/); assert.equal(j.rows.length, COUNTRIES.length); const s = savedCopy().rows; assert.ok(s.find(r => r.id === 'US').net.usdBn < 0 && s.find(r => r.id === 'JP').net.usdBn > 0);
});
