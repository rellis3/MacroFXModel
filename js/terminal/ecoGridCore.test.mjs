// node --test js/terminal/ecoGridCore.test.mjs: the economic calendar grid on fixed fixtures (merge, surprise and z, held-back rows, revisions, filters).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEcoRows, buildEcoGrid, ecoWindow, filterEco } from './ecoGridCore.js';
import { cardHtml, gridHtml, defaultFilters, timeLondon } from './ecoGridView.js';
import { releaseKey } from '../surpriseReader.js';

const NOW = Date.parse('2026-11-29T12:00:00Z');
const ms = s => Date.parse(s);
// twelve past prints of US CPI m/m with surprises of +-0.1, so its own spread is about 0.1
const past = Array.from({ length: 12 }, (_, i) => ({ country: 'US', event: 'CPI m/m', impact: 'high', ms: ms('2025-11-12T13:30:00Z') + i * 30 * 864e5, estimate: '0.3%', actual: i % 2 ? '0.4%' : '0.2%', prev: '0.3%' }));
const week = [
  { country: 'US', event: 'ISM Manufacturing PMI', impact: 'High', time: '2026-12-01 15:00:00', ms: ms('2026-12-01T15:00:00Z'), estimate: '49.0', prev: '48.7', actual: null },
  { country: 'JP', event: 'BOJ Gov Ueda Speaks', impact: 'High', time: '2026-11-30 00:25:00', ms: ms('2026-11-30T00:25:00Z'), estimate: null, prev: null, actual: null },
  { country: 'ALL', event: 'Bank Holiday', impact: 'Holiday', ms: ms('2026-11-30T00:00:00Z') },
  { country: 'EU', event: 'German Prelim CPI m/m', impact: 'Medium', ms: ms('2026-11-28T13:00:00Z'), estimate: '0.2%', prev: '0.1%', actual: null },
];
const store = [
  ...past,
  { country: 'US', event: 'CPI m/m', impact: 'high', ms: ms('2026-11-26T13:30:00Z'), estimate: '0.3%', actual: '0.5%', prev: '0.3%', revision: { of: 1, was: '0.3%', now: '0.4%', delta: '+0.1' } },
  { country: 'EU', event: 'German Prelim CPI m/m', impact: 'medium', ms: ms('2026-11-28T13:00:00Z'), estimate: '0.2%', actual: '0.3%', prev: '0.1%' },
  { country: 'CA', event: 'CPI m/m', impact: 'high', ms: ms('2026-11-27T13:30:00Z'), estimate: '0.3%', actual: '2.5%', prev: '0.2%' },
  { country: 'US', event: 'Old Release', impact: 'low', ms: ms('2026-11-01T13:30:00Z'), estimate: '1', actual: '2' },
];
const log = [{ key: releaseKey({ country: 'CA', event: 'CPI m/m', ms: ms('2026-11-27T13:30:00Z') }), country: 'CA', event: 'CPI m/m', ms: ms('2026-11-27T13:30:00Z'), actual: '2.5%', rejected: true, surprise: { ok: false, heldBack: true, why: 'held back: not a plausible value for this release (a different row on the feed)' } }];
const ahead = [{ country: 'US', event: 'Nonfarm Payrolls', impact: 'high', ms: ms('2026-12-04T13:30:00Z'), estimate: '92K', prev: '165K', actual: null, source: 'nasdaq' }];

test('the window is the week +- a few days, from London midnight', () => {
  const w = ecoWindow(NOW, { back: 4, ahead: 8 });
  assert.equal(new Date(w.from).toISOString(), '2026-11-25T00:00:00.000Z');
  assert.equal(new Date(w.to).toISOString(), '2026-12-07T23:59:59.999Z');
});

test('merge: the week is the base, the store adds earlier prints and fills actuals, ahead rows extend it, holidays drop', () => {
  const { from, to } = ecoWindow(NOW);
  const rows = buildEcoRows({ week, ahead, store, log, from, to, now: NOW });
  const by = e => rows.find(r => r.event === e && (r.country !== 'CA' || e !== 'CPI m/m'));
  assert.ok(!rows.some(r => /holiday/i.test(r.event)));
  assert.ok(!rows.some(r => r.event === 'Old Release'), 'outside the window');
  assert.ok(!rows.some(r => r.ms < from), 'none of the twelve old prints');
  const de = rows.find(r => r.country === 'EU');
  assert.equal(de.actual, '0.3%'); assert.equal(de.actualFrom, 'store'); assert.equal(de.source, 'forexfactory'); assert.equal(de.status, 'released');
  assert.equal(rows.find(r => r.event === 'Nonfarm Payrolls').source, 'nasdaq');
  assert.equal(rows.find(r => r.event === 'ISM Manufacturing PMI').status, 'upcoming');
  const ueda = rows.find(r => /Ueda/.test(r.event)); assert.equal(ueda.numberless, true); assert.equal(ueda.surprise, null);
  assert.deepEqual(rows.map(r => r.ms), [...rows.map(r => r.ms)].sort((a, b) => a - b));
  assert.ok(by('ISM Manufacturing PMI'));
});

test('surprise and z: actual - consensus, z against the release\'s own past surprises; the revision is carried', () => {
  const { from, to } = ecoWindow(NOW);
  const us = buildEcoRows({ store, from, to, now: NOW }).find(r => r.country === 'US' && r.event === 'CPI m/m');
  assert.equal(us.surprise, 0.2); assert.equal(us.surpriseText, '+0.2pp');
  // past surprises alternate +-0.1: sd = 0.1044 (n-1), so z = 0.2 / 0.1044, about 1.92 (1.91 after float rounding)
  assert.equal(us.zN, 12); assert.ok(Math.abs(us.z - 1.92) < 0.02, String(us.z));
  assert.deepEqual(us.revision, { was: '0.3%', now: '0.4%', delta: '+0.1' });
  // a release with no past prints has a surprise but no z, and says why
  const de = buildEcoRows({ store, from, to, now: NOW }).find(r => r.country === 'EU');
  assert.equal(de.surprise, 0.1); assert.equal(de.z, null); assert.match(de.noZ, /only 0 past prints/);
});

test('held back: a row the reader rejected keeps its numbers, is not scored and says why', () => {
  const { from, to } = ecoWindow(NOW);
  const ca = buildEcoRows({ store, log, from, to, now: NOW }).find(r => r.country === 'CA');
  assert.equal(ca.held, true); assert.equal(ca.heldBy, 'reader'); assert.equal(ca.actual, '2.5%');
  assert.equal(ca.z, null); assert.equal(ca.surprise, null); assert.match(ca.heldWhy, /plausible/);
  // without the log, surprise() itself holds back a print many times larger than any of the release's last prints
  const big = [...past.map(p => ({ ...p, country: 'GB' })), { country: 'GB', event: 'CPI m/m', impact: 'high', ms: ms('2026-11-26T07:00:00Z'), estimate: '0.3%', actual: '3.5%' }];
  const gb = buildEcoRows({ store: big, from, to, now: NOW }).find(r => r.country === 'GB' && r.ms > from);
  assert.equal(gb.held, true); assert.equal(gb.heldBy, 'grid'); assert.equal(gb.z, null);
});

test('filters and the view: country, impact, released / upcoming; times in London; held rows greyed', () => {
  const g = buildEcoGrid({ week, ahead, store, log }, { now: NOW, asOf: { store: { at: '2026-11-29T11:50:00Z', label: 'store' } } });
  assert.ok(g.ok); assert.ok(g.countries.includes('US')); assert.equal(g.counts.held, 1);
  assert.ok(filterEco(g.rows, { status: 'upcoming' }).every(r => r.status === 'upcoming'));
  assert.ok(filterEco(g.rows, { status: 'released' }).every(r => r.status !== 'upcoming'));
  assert.ok(filterEco(g.rows, { countries: new Set(['US']), impacts: new Set(['high']) }).every(r => r.country === 'US' && r.impact === 'high'));
  assert.equal(timeLondon(ms('2026-07-01T13:30:00Z')), '14:30');   // BST
  assert.equal(timeLondon(ms('2026-12-01T13:30:00Z')), '13:30');   // GMT
  const f = defaultFilters(); f.impacts = new Set(['high', 'medium', 'low']);
  const h = cardHtml(g, f, { drill: true });
  assert.ok(h.includes('data-surface="panel.cal.ecogrid"') && h.includes('eco-held') && h.includes('held back') && h.includes('eco-click'));
  assert.ok(h.includes('0.3% → 0.4%'));
  assert.ok(!/eco-s[^"]*(up|dn)/.test(h), 'the surprise is not green or red');
  assert.ok(gridHtml([]).includes('No release'));
});

test('the grid opens at today: earlier days fold behind a button, today always has its heading', () => {
  const row = (iso, event) => ({ key: event, ms: Date.parse(iso), country: 'US', event, impact: 'high', status: 'x' });
  const now = Date.parse('2026-12-24T13:00:00Z'), old = row('2026-12-17T13:15:00Z', 'OLD'), next = row('2026-12-28T10:00:00Z', 'NEXT'), tod = row('2026-12-24T23:30:00Z', 'TOD');
  const shut = gridHtml([old, next], { now });
  assert.ok(!shut.includes('OLD') && shut.includes('NEXT') && shut.includes('Show earlier days (1 since Thursday'));
  assert.ok(shut.includes('· today') && shut.includes('Nothing today matches'));
  const open = gridHtml([old, tod, next], { now, past: true });
  assert.ok(open.indexOf('OLD') < open.indexOf('· today') && open.indexOf('· today') < open.indexOf('TOD') && open.includes('Hide earlier days'));
  assert.ok(!open.includes('Nothing today') && open.split('· today').length === 2);
  assert.ok(gridHtml([old], { now }).includes('OLD'), 'only past rows: nothing is folded away');
  assert.ok(!gridHtml([tod, next], { now }).includes('data-eco-past') && gridHtml([tod], { now }).includes('· today'));
  assert.ok(cardHtml({ ok: true, rows: [old, { ...next, status: 'upcoming' }] }, { ...defaultFilters(), status: 'released' }, { now }).includes('OLD'));
});

test('a release measured at twice an ordinary day is shown with the high-impact ones, whatever its rating', async () => {
  const { filterEco } = await import('./ecoGridCore.js'), r = (m, n = 40) => ({ country: 'US', impact: 'medium', home: { ord30: 5, all: { n, m30: [m] } } }), f = { impacts: new Set(['high']) };
  assert.equal(filterEco([r(11), r(8), r(11, 4), { country: 'US', impact: 'high' }], f).length, 2); assert.equal(filterEco([r(11)], { impacts: new Set(['low']) }).length, 0);
});
