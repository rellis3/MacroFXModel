// Tests for js/calendarAhead.js.   node --test js/calendarAhead.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { impactIndex, rateRow, forwardEvents, cbDecisions, storeCalendarRows, calendarHoles, withCore } from './calendarAhead.js';

// ForexFactory's names and ratings as the surprise store keeps them (EUR prints filed under EU, member state in the title)
const ff = [
  ['US', 'Non-Farm Employment Change', 'high'], ['US', 'Unemployment Rate', 'high'], ['US', 'ADP Non-Farm Employment Change', 'medium'],
  ['US', 'ISM Manufacturing PMI', 'high'], ['US', 'ISM Services PMI', 'high'], ['US', 'Average Hourly Earnings m/m', 'high'],
  ['EU', 'German Prelim CPI m/m', 'high'], ['EU', 'German Retail Sales m/m', 'low'], ['JP', 'Retail Sales y/y', 'low'],
  ['AU', 'GDP q/q', 'high'], ['AU', 'Cash Rate', 'high'], ['CA', 'Employment Change', 'high'], ['CA', 'Unemployment Rate', 'high'],
].map(([country, event, impact], i) => ({ country, event, impact, ms: Date.parse('2026-06-01T00:00:00Z') + i }));
// a Nasdaq-sourced row with Nasdaq's name and a guessed rating: not an index entry
const store = [...ff, { country: 'JP', event: 'Large Scale Retail Sales YoY', impact: 'high', ms: Date.parse('2026-06-02T00:00:00Z'), src: 'nasdaq' },
  { country: 'US', event: 'Unemployment Rate', impact: 'high', ms: Date.parse('2024-01-01T00:00:00Z') }];
const idx = impactIndex(store, { since: Date.parse('2025-04-05T00:00:00Z') });

test('the index keeps ForexFactory rows from `since`, not Nasdaq-named ones', () => {
  assert.ok(idx.US.some(x => x.name === 'Non-Farm Employment Change'));
  assert.ok(!idx.JP.some(x => /large scale/i.test(x.name)));
});

test('rateRow: vendor names map, qualifiers and regional prints do not pass as the headline release', () => {
  const r = (country, event) => rateRow({ country, event }, idx);
  assert.equal(r('United States', 'Nonfarm Payrolls').name, 'Non-Farm Employment Change');
  assert.equal(r('United States', 'Nonfarm Payrolls').impact, 'high');
  assert.equal(r('United States', 'ADP Nonfarm Employment Change').name, 'ADP Non-Farm Employment Change', 'ADP is not payrolls');
  assert.equal(r('United States', 'ISM Non-Manufacturing PMI').name, 'ISM Services PMI');
  assert.equal(r('United States', 'U6 Unemployment Rate'), null);
  assert.equal(r('United States', 'Private Nonfarm Payrolls'), null);
  assert.equal(r('Germany', 'German CPI').name, 'German Prelim CPI m/m');
  assert.equal(r('Germany', 'Bavaria CPI'), null, 'a state CPI is not the German print');
  assert.equal(r('Germany', 'Retail Sales').name, 'German Retail Sales m/m', 'the member state is put in front, as ForexFactory names it');
  assert.equal(r('Japan', 'Large Scale Retail Sales YoY'), null);
  assert.equal(r('Australia', 'RBA Interest Rate Decision').name, 'Cash Rate');
  assert.equal(r('Brazil', 'CPI'), null, 'not a gate country');
});

test('forwardEvents: the /api/events shape, rated, one row per release and time, future only', () => {
  const now = Date.parse('2026-11-27T20:00:00Z'), T = Date.parse('2026-12-04T13:30:00Z');
  const row = (country, event, consensus = '', ms = T, released = false) => ({ ms, country, event, released, raw: { consensus, previous: '60K' } });
  const out = forwardEvents([row('United States', 'Nonfarm Payrolls', '50K'), row('United States', 'Nonfarm Payrolls', ''), row('United States', 'U6 Unemployment Rate'),
    row('Canada', 'Employment Change', '10K'), row('United States', 'Nonfarm Payrolls', '50K', now - 864e5), row('Germany', 'Bavaria CPI')], idx, { now });
  assert.equal(out.length, 2);
  assert.deepEqual(out.map(e => [e.country, e.event, e.impact, e.estimate]), [['US', 'Nonfarm Payrolls', 'high', '50K'], ['CA', 'Employment Change', 'high', '10K']]);
  assert.equal(out[0].time, '2026-12-04 13:30:00'); assert.equal(out[0].actual, null); assert.equal(out[0].source, 'nasdaq');
});

// Validation 2026-12-11: Nasdaq lists the m/m and the y/y under one name; the kept row's previous came from the other period.
test('forwardEvents: a same-name pair is named by its previous (the release whose last print it equals), the unlisted period dropped', () => {
  const at = Date.parse('2026-11-13T13:30:00Z');
  const store2 = [...ff,
    { country: 'US', event: 'PPI m/m', impact: 'high', ms: at, actual: '1.3%' }, { country: 'US', event: 'Housing Starts', impact: 'low', ms: at, actual: '1.31M' },
    { country: 'GB', event: 'CPI y/y', impact: 'high', ms: at, actual: '3.6%' }, { country: 'GB', event: 'CPI m/m', impact: 'low', ms: at, actual: '0.4%', revised: '0.5%' },
    { country: 'CH', event: 'CPI m/m', impact: 'high', ms: at, actual: '0.1%' }, { country: 'CH', event: 'CPI y/y', impact: 'medium', ms: at, actual: '0.3%' }];
  const ix = impactIndex(store2, { since: Date.parse('2025-04-05T00:00:00Z') });
  const now = Date.parse('2026-12-12T04:00:00Z'), T1 = Date.parse('2026-12-15T13:30:00Z'), T2 = Date.parse('2026-12-16T07:00:00Z');
  const row = (country, event, previous, ms) => ({ ms, country, event, released: false, raw: { consensus: '', previous } });
  const out = forwardEvents([row('United States', 'PPI', '6.5%', T1), row('United States', 'PPI', '1.3%', T1), row('United States', 'Housing Starts', '9.9%', T1), row('United States', 'Housing Starts', '1.309M', T1),
    row('United Kingdom', 'CPI', '0.5%', T2), row('United Kingdom', 'CPI', '3.6%', T2), row('Switzerland', 'CPI', '0.2%', T2), row('Switzerland', 'CPI', '0.4%', T2)], ix, { now });
  const pick = (cc, ev) => out.filter(e => e.country === cc && e.event.startsWith(ev)).map(e => [e.event, e.prev, e.ratedAs, e.periodUnknown ?? false]);
  assert.deepEqual(pick('US', 'PPI'), [['PPI m/m', '1.3%', 'PPI m/m', false]], 'the 6.5% y/y is not shown as the m/m prior');
  assert.deepEqual(pick('US', 'Housing'), [['Housing Starts', '1.309M', 'Housing Starts', false]], 'the level, not the 9.9% change');
  assert.deepEqual(pick('GB', 'CPI').sort(), [['CPI m/m', '0.5%', 'CPI m/m', false], ['CPI y/y', '3.6%', 'CPI y/y', false]], 'each period named; the m/m by its revised print');
  assert.deepEqual(pick('CH', 'CPI'), [['CPI', null, 'CPI m/m', true]], 'neither previous matches and the sizes are close: no number from a guessed period');
});

test('cbDecisions: the banks\' decision instants; forwardEvents adds the ones Nasdaq does not list', () => {
  const from = Date.parse('2026-12-12T00:00:00Z'), to = from + 10 * 864e5;
  const d = cbDecisions({ from, to });
  const iso = cc => d.filter(x => x.cc === cc).map(x => new Date(x.ms).toISOString());
  assert.deepEqual(iso('JP'), ['2026-12-18T03:00:00.000Z']);
  assert.equal(d.find(x => x.cc === 'JP').tentative, true);
  assert.deepEqual(iso('EU'), ['2026-12-17T13:15:00.000Z']);
  assert.deepEqual(iso('GB'), ['2026-12-17T12:00:00.000Z']);
  const ix = impactIndex([...ff, { country: 'JP', event: 'BOJ Policy Rate', impact: 'high', ms: Date.parse('2026-10-30T03:00:00Z'), actual: '1.25%' },
    { country: 'GB', event: 'Official Bank Rate', impact: 'high', ms: Date.parse('2026-11-05T12:00:00Z'), actual: '4.00%' }], { since: 0 });
  const nas = [{ ms: Date.parse('2026-12-17T12:00:00Z'), country: 'United Kingdom', event: 'BoE Interest Rate Decision', released: false, raw: { consensus: '4.00%', previous: '4.00%' } },
    { ms: Date.parse('2026-12-18T06:30:00Z'), country: 'Japan', event: 'BoJ Press Conference', released: false, raw: { consensus: '', previous: '' } }];
  const out = forwardEvents(nas, ix, { now: from, decisions: d });
  const boj = out.filter(e => e.country === 'JP');
  assert.equal(boj.length, 1); assert.equal(boj[0].event, 'BOJ Policy Rate'); assert.equal(boj[0].prev, '1.25%'); assert.equal(boj[0].source, 'cb-calendar'); assert.equal(boj[0].timeTentative, true);
  assert.equal(out.filter(e => e.country === 'GB').length, 1, 'the BoE row from Nasdaq stands; no second copy');
});

test('calendar-events fill: store rows between the CSV end and the live week, and holes of a week or more reported', () => {
  const T = iso => Date.parse(iso);
  const rows = [{ country: 'US', event: 'CPI m/m', impact: 'High', ms: T('2026-10-14T12:30:00Z') }, { country: 'DE', event: 'German Prelim CPI m/m', impact: 'high', ms: T('2026-10-30T13:00:00Z') },
    { country: 'GB', event: 'Claimant Count Change', impact: 'low', ms: T('2026-10-16T06:00:00Z') }, { country: 'US', event: 'CPI m/m', impact: 'high', ms: T('2026-06-01T12:30:00Z') }];
  const { rows: got, held } = storeCalendarRows(rows, { from: T('2026-10-01T00:00:00Z'), to: T('2026-10-31T23:59:59Z'), minRank: 3, ccys: new Set(['USD', 'EUR']) });
  assert.deepEqual(got.map(r => [r.ccy, r.rank, r.event, r.src]), [['USD', 3, 'CPI m/m', 'surprise-store'], ['EUR', 3, 'German Prelim CPI m/m', 'surprise-store']]);
  assert.equal(held.length, 3, 'every stored instant counts as held, whatever its rank');
  assert.deepEqual(calendarHoles(T('2026-07-03T00:00:00Z'), T('2026-10-31T00:00:00Z'), held), [{ from: '2026-07-03', to: '2026-10-14' }, { from: '2026-10-16', to: '2026-10-30' }]);
  assert.deepEqual(calendarHoles(T('2026-10-13T00:00:00Z'), T('2026-10-17T00:00:00Z'), held), [], 'a few quiet days are not a hole');
});

test('the feed takes the one calendar\u2019s name and rating for the same print, gains a confirmed top release it lacks, and never a worked-out date', () => {
  const now = Date.parse('2026-12-31T02:00:00Z'), t = d => Date.parse(d), hi = (country, event, d, o = {}) => ({ country, event, ms: t(d), impact: 'high', status: 'upcoming', certainty: 'confirmed', kind: 'release', ...o });
  const feed = [{ country: 'EU', event: 'CPI y/y', ms: t('2027-01-06T10:00:00Z'), impact: 'low' }, { country: 'EU', event: 'Core CPI y/y', ms: t('2027-01-06T10:00:00Z'), impact: 'low' }, { country: 'US', event: 'Nonfarm Payrolls', ms: t('2027-01-08T13:30:00Z'), impact: 'high', prev: '-6K' }];
  const core = [hi('EU', 'CPI Flash Estimate y/y', '2027-01-06T10:00:00Z'), hi('EU', 'Core CPI Flash Estimate y/y', '2027-01-06T10:00:00Z'), hi('US', 'Nonfarm Payrolls', '2027-01-08T13:30:00Z'), hi('CH', 'CPI m/m', '2027-01-04T07:30:00Z', { certainty: 'expected' }), hi('US', 'CPI y/y', '2027-01-13T13:30:00Z')];
  const r = withCore(feed, core, { now }); assert.deepEqual(r.map(e => `${e.country} ${e.event} ${e.impact}`), ['EU CPI Flash Estimate y/y high', 'EU Core CPI Flash Estimate y/y high', 'US Nonfarm Payrolls high', 'US CPI y/y high']);
  assert.equal(feed[0].impact, 'low'); assert.deepEqual(withCore(feed, [], { now }).length, 3);
});

test('Australia: headline releases are rated when the store has no ForexFactory name for them, and the month\'s inflation row stands alone (2026-12-31)', () => {
  const now = Date.parse('2026-12-31T07:00:00Z'), row = (event, at, previous, consensus = '') => ({ ms: Date.parse(at), country: 'Australia', event, released: false, raw: { previous, consensus } });
  const jan = '2027-01-06T00:30:00Z', out = forwardEvents([row('CPI', jan, '1.3%'), row('CPI', jan, '3.9%'), row('Monthly CPI Indicator', jan, '4.90%', '4.50%'), row('CPI Index Number', jan, '103.64'), row('Employment Change', '2027-01-21T00:30:00Z', '17.9K'), row('Full Employment Change', '2027-01-21T00:30:00Z', '-41.8K')], {}, { now });
  assert.deepEqual(out.map(e => [e.event, e.impact, e.prev]), [['Monthly CPI Indicator', 'high', '4.90%'], ['Employment Change', 'high', '17.9K']]);
  assert.ok(forwardEvents([row('CPI', '2027-01-27T00:30:00Z', '3.9%'), row('Monthly CPI Indicator', '2027-01-27T00:30:00Z', '4.5%')], {}, { now }).some(e => /^CPI/.test(e.event)), 'a quarterly release keeps its own rows');
  assert.equal(forwardEvents([row('Unemployment Rate', jan, '4.8%')], impactIndex([{ country: 'AU', event: 'Unemployment Rate', impact: 'Medium', ms: 1 }]), { now })[0].impact, 'medium', 'the store\'s own rating wins');
});
