// Tests for scripts/validate/checks.mjs (the daily self-check's judges).   node scripts/validate/checks.test.mjs
// Fixtures in scripts/validate/fixtures/ are trimmed copies of the primary sources' own formats (FRED/ALFRED CSV, BIS SDMX CSV,
// NY Fed JSON, Treasury Fiscal Data JSON, the Fed's calendar page); some values are edited to set up a case, as each test says.
// The known cases from the 2026-12-11 validation pass are here: the swapped payroll print, the BoJ call rate shown as the target,
// the empty calendar, the OANDA bond bars stopped on 4 Dec, the 2s10s on a lagging 2y.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './checks.mjs';
import { asOfAt, staleFlags } from '../../js/deskPack.js';

const FX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const read = f => fs.readFileSync(path.join(FX, f), 'utf8');
const NOW_SAT = Date.parse('2026-12-12T05:17:00Z');   // a Saturday
const NOW_MON = Date.parse('2026-12-14T05:17:00Z');   // a Monday
const NOW_FRI = Date.parse('2026-12-11T05:17:00Z');   // a Friday

test('parsers read each source format', () => {
  const d2 = C.parseFredCsv(read('fred_dgs2.csv'));
  assert.deepEqual(d2.at(-1), { date: '2026-12-10', value: 4.78 });   // the blank 12-11 is skipped
  assert.equal(d2.length, 3);
  const bis = C.parseBisCsv(read('bis_cbpol.csv'));
  assert.deepEqual(Object.keys(bis).sort(), ['CA', 'GB', 'JP']);
  assert.equal(bis.GB.length, 2, 'quoted titles with commas and doubled quotes parse');
  assert.deepEqual(C.parseNyFedRates(JSON.parse(read('nyfed_sofr.json'))), [{ date: '2026-12-09', value: 3.91 }, { date: '2026-12-10', value: 4.15 }]);
  const rrp = C.parseNyFedRrp(JSON.parse(read('nyfed_rrp.json')));
  assert.deepEqual(rrp.map(o => o.date), ['2026-12-10', '2026-12-11']);
  assert.ok(Math.abs(rrp[0].value - 2.645) < 1e-9, 'reverse repo only ($bn); the repo operation is not added');
  assert.deepEqual(C.parseDtsTga(JSON.parse(read('dts_cash.json'))), [{ date: '2026-12-09', value: 823.025 }, { date: '2026-12-10', value: 805.541 }]);
  assert.equal(C.parseThousands('-6K'), -6); assert.equal(C.parseThousands('−129K'), -129); assert.equal(C.parseThousands('1.2M'), 1200); assert.equal(C.parseThousands(''), null);
});

test('FOMC page: decision days, SEP flags, notation votes skipped, month-spanning meetings', () => {
  const m = C.parseFomcCalendar(read('fomc_calendar.htm'));
  const y27 = m.filter(x => x.date.startsWith('2027'));
  assert.deepEqual(y27.map(x => x.date), ['2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-10-27', '2027-11-17']);
  assert.deepEqual(y27.filter(x => x.sep).map(x => x.date), ['2027-03-17', '2027-06-09', '2027-09-15', '2027-11-17']);
  assert.ok(m.some(x => x.date === '2026-12-09' && x.sep));
  assert.ok(m.some(x => x.date === '2029-05-01'), 'Apr/May 30-1 decides on 1 May');
  assert.ok(!m.some(x => x.date === '2029-08-22'), 'a notation vote is not a meeting');
});

test('compareObs: match, wrong beyond tolerance, stale when the source has moved on, units scaled', () => {
  const s = C.parseFredCsv(read('fred_dgs2.csv'));
  assert.equal(C.compareObs({ id: 'x', label: 'x', site: { value: 4.78, date: '2026-12-10' }, series: s, tol: 0.005 }).severity, 'ok');
  assert.equal(C.compareObs({ id: 'x', label: 'x', site: { value: 4.83, date: '2026-12-10' }, series: s, tol: 0.005 }).severity, 'wrong');
  // the rates board's 2y one print behind (validation 2026-12-11): right for its date, but stale with maxLagObs 0
  assert.equal(C.compareObs({ id: 'x', label: 'x', site: { value: 4.78, date: '2026-12-09' }, series: s, tol: 0.005, maxLagObs: 0 }).severity, 'stale');
  assert.equal(C.compareObs({ id: 'x', label: 'x', site: { value: 4.78, date: '2026-12-09' }, series: s, tol: 0.005 }).severity, 'ok');
  assert.equal(C.compareObs({ id: 'x', label: 'x', site: { value: 478, date: '2026-12-10' }, series: s, scale: 100, tol: 0.5 }).severity, 'ok');
  assert.equal(C.compareObs({ id: 'x', label: 'x', site: null, series: s, tol: 1 }).severity, 'stale');
  assert.equal(C.compareObs({ id: 'x', label: 'x', site: { value: 1, date: '2026-12-10' }, series: [], tol: 1 }).severity, 'error');
  assert.equal(C.compareObs({ id: 'x', label: 'x', site: { value: 4.7, date: '2026-12-12' }, series: s, tol: 0.005 }).severity, 'warn', 'a site date beyond the source is not judged wrong');
});

test('compareStep: the BoJ call rate shown as the target is wrong; a decision the source has not caught is a warning', () => {
  const bis = C.parseBisCsv(read('bis_cbpol.csv'));
  // validation 2026-12-11: /api/policy-rates JPY 1.232 (the call-rate average) vs the BoJ target 1.25 (BIS to 12-08)
  const jp = C.compareStep({ id: 'jp', label: 'jp', site: { value: 1.232, date: '2026-12-09' }, series: bis.JP });
  assert.equal(jp.severity, 'wrong'); assert.match(jp.detail, /policy step/);
  assert.equal(C.compareStep({ id: 'jp', label: 'jp', site: { value: 1.25, date: '2026-12-09' }, series: bis.JP }).severity, 'ok');
  // BoC hiked on 12-10; BIS stops at 12-07: a warning, not a failure
  assert.equal(C.compareStep({ id: 'ca', label: 'ca', site: { value: 2.75, date: '2026-12-10' }, series: bis.CA }).severity, 'warn');
  // the source covers the date and disagrees: wrong (GB edited to a 12-10 cut in the fixture)
  assert.equal(C.compareStep({ id: 'gb', label: 'gb', site: { value: 4, date: '2026-12-10' }, series: bis.GB }).severity, 'wrong');
  // the site behind a move the source shows: stale
  assert.equal(C.compareStep({ id: 'gb', label: 'gb', site: { value: 4, date: '2026-12-08' }, series: bis.GB }).severity, 'stale');
  assert.equal(C.compareStep({ id: 'jp', label: 'jp', site: { value: 1.25, date: '2026-12-09', carried: true }, series: bis.JP }).severity, 'warn');
});

test('compareYoy: CPI y/y from the index, stale when a newer month is out', () => {
  const s = C.parseFredCsv(read('fred_cpiaucsl.csv'));
  const yoy = (337.196 / 325.07 - 1) * 100;
  assert.equal(C.compareYoy({ id: 'c', label: 'c', site: { value: +yoy.toFixed(2), date: '2026-11-01' }, series: s }).severity, 'ok');
  assert.equal(C.compareYoy({ id: 'c', label: 'c', site: { value: 3.0, date: '2026-11-01' }, series: s }).severity, 'wrong');
  assert.equal(C.compareYoy({ id: 'c', label: 'c', site: { value: 3.5, date: '2026-10-01' }, series: s }).severity, 'error', 'no 2025-10 in the fixture');
});

test('compareSlope: 2s10s against DGS10 - DGS2 on its own date, stale when one leg lags', () => {
  const dgs2 = C.parseFredCsv(read('fred_dgs2.csv')), dgs10 = C.parseFredCsv(read('fred_dgs10.csv'));
  const board = d => ({ slopes: [{ k: '2s10s', bp: 14, asOf: d }], tenors: [{ k: '10y', asOf: '2026-12-10' }] });
  const lag = C.compareSlope({ board: board('2026-12-09'), dgs2, dgs10 });
  assert.equal(lag.severity, 'stale'); assert.match(lag.detail, /lagging leg/);
  assert.equal(C.compareSlope({ board: { slopes: [{ k: '2s10s', bp: 15, asOf: '2026-12-10' }], tenors: [{ k: '10y', asOf: '2026-12-10' }] }, dgs2, dgs10 }).severity, 'ok');
  assert.equal(C.compareSlope({ board: { slopes: [{ k: '2s10s', bp: 25, asOf: '2026-12-10' }], tenors: [] }, dgs2, dgs10 }).severity, 'wrong');
});

test('comparePayrolls: the swapped 2026-11-06 print is wrong, the 2026-12-04 print is right', () => {
  const vintages = { '2026-11-06': C.parseFredCsv(read('alfred_payems_20261106.csv')), '2026-12-04': C.parseFredCsv(read('alfred_payems_20261204.csv')) };
  const rows = [{ date: '2026-12-04', actual: '-6K' }, { date: '2026-11-06', actual: '29K' }];
  const [dec, nov] = C.comparePayrolls({ rows, vintages });
  assert.equal(dec.severity, 'ok');
  assert.equal(nov.severity, 'wrong'); assert.match(nov.detail, /165K/);
  assert.equal(C.comparePayrolls({ rows: [{ date: '2026-10-02', actual: '162K' }], vintages })[0].severity, 'error');
  assert.equal(C.comparePayrolls({ rows: [{ date: '2026-12-04', actual: '-6K' }], vintages: { '2026-12-04': vintages['2026-11-06'] } })[0].severity, 'warn', 'reference month must be the month before the release');
});

test('calendar: empty on a weekday fails, on a weekend warns; served-from-cache warns', () => {
  const empty = { ok: false, reason: 'ForexFactory HTTP 429 (cooling down)', events: [] };
  assert.equal(C.checkEvents(empty, {}, NOW_FRI).severity, 'wrong');
  assert.equal(C.checkEvents(empty, {}, NOW_SAT).severity, 'warn');
  assert.equal(C.checkEvents([{ title: 'CPI' }], {}, NOW_FRI).severity, 'ok');
  assert.equal(C.checkEvents([{ title: 'CPI' }], { 'x-calendar-stale': '1', 'x-calendar-reason': '429' }, NOW_FRI).severity, 'warn');
  assert.equal(C.checkEvents(undefined, {}, NOW_FRI).severity, 'error');
});

test('FOMC: the next meeting must match the Fed page', () => {
  const fed = C.parseFomcCalendar(read('fomc_calendar.htm'));
  const local = fed.filter(m => m.date.startsWith('2027')).map(m => ({ ...m }));
  const ok = C.checkFomc(local, fed, NOW_SAT);
  assert.equal(ok[0].severity, 'ok'); assert.equal(ok[0].site.date, '2027-01-27');
  const bad = local.map((m, i) => (i === 0 ? { ...m, date: '2027-01-28' } : m));
  assert.equal(C.checkFomc(bad, fed, NOW_SAT)[0].severity, 'wrong');
  // the 2026-12-11 finding: a December 2027 meeting the Fed does not hold (the repo said 12-08)
  const extra = [...local.slice(0, -1), { date: '2027-12-08', sep: true }];
  const later = C.checkFomc(extra, fed, NOW_SAT)[1];
  assert.equal(later.severity, 'warn'); assert.match(later.detail, /2027-11-17/);
  assert.equal(C.checkFomc(local, [], NOW_SAT)[0].severity, 'error');
});

test('OANDA bond bars: trading days since the last bar', () => {
  assert.equal(C.tradingDaysBetween('2026-12-04', '2026-12-12'), 5);
  assert.equal(C.tradingDaysBetween('2026-12-11', '2026-12-14'), 1);
  const rr = { ok: true, state: { asOf: '2026-12-04T21:45:00.000Z', stale: true } };
  assert.equal(C.checkBondBars(rr, NOW_SAT).severity, 'stale');
  assert.equal(C.checkBondBars({ ok: true, state: { asOf: '2026-12-11T21:45:00.000Z' } }, NOW_MON).severity, 'ok');
  assert.equal(C.checkBondBars({ ok: false }, NOW_MON).severity, 'error');
});

test('freshness: ok:true but data old, self-flagged stale, desk pack age and gaps', () => {
  const tools = { asOfAt, staleFlags };
  const rr = { ok: true, state: { ok: true, asOf: '2026-12-04T21:45:00.000Z', stale: true }, updatedAt: '2026-12-12T05:00:00Z' };
  assert.equal(C.checkOkButOld({ route: 'rates-regime', json: rr, maxAgeH: 96, nowMs: NOW_SAT, tools }).severity, 'stale');
  const old = { ok: true, rows: [{ id: 'a', asOf: '2026-11-20', oas: 1 }] };
  assert.equal(C.checkOkButOld({ route: 'credit-board', json: old, maxAgeH: 144, nowMs: NOW_SAT, tools }).severity, 'stale');
  const fresh = { ok: true, rows: [{ id: 'a', asOf: '2026-12-10', oas: 1 }] };
  assert.equal(C.checkOkButOld({ route: 'credit-board', json: fresh, maxAgeH: 144, nowMs: NOW_SAT, tools }).severity, 'ok');
  assert.equal(C.checkOkButOld({ route: 'x', json: { ok: false, error: 'down' }, maxAgeH: 1, nowMs: NOW_SAT, tools }).severity, 'warn');
  const pack = { date: '2026-12-11', builtAt: '2026-12-11T06:45:58Z', health: { ok: 2, stale: 1, total: 4, usable: 3 },
    feeds: { a: { status: 'ok' }, b: { status: 'stale', ageH: 175 }, c: { status: 'error', error: 'HTTP 403' } } };
  const out = C.checkDeskPack(pack, NOW_SAT);
  assert.deepEqual(out.map(x => x.severity), ['ok', 'stale', 'warn']);
  assert.equal(C.checkDeskPack({ ...pack, builtAt: '2026-12-09T06:45:00Z' }, NOW_SAT)[0].severity, 'stale');
  assert.equal(C.checkDeskPack({ ...pack, builtAt: '2026-12-11T06:45:00Z' }, NOW_MON)[0].severity, 'ok', 'Friday\'s pack is fine on Monday morning');
});

test('claims: reopened cited as settled, null cited as leading; hedges, other ids and the allowlist are respected', () => {
  const evidence = [{ id: 'funding-stress', verdict: 'null' }, { id: 'credit-leads-equities', verdict: 'null' }, { id: 'surprise-size', verdict: 'validated' }, { id: 'curve-inversion', verdict: 'null' }];
  const audit = { 'funding-stress': { status: 'reopened' }, 'credit-leads-equities': { status: 'stands' }, 'curve-inversion': { status: 'stands' } };
  const files = [
    { path: 'a.html', text: 'SOFR above the floor tested NULL as a warning (funding-stress).' },                     // R1 hit
    { path: 'b.html', text: 'funding-stress was tested null; reopened by the audit, re-run pending.' },             // hedged
    { path: 'c.js', text: "label: 'credit spreads widening leads equities lower (credit-leads-equities)'" },        // R2 hit
    { path: 'd.js', text: "label: 'credit does not lead equities (credit-leads-equities, null)'" },                 // id text itself contains "leads"; negated
    { path: 'e.js', text: "the surprise-size result validated for RANGE, and the funding-stress claim came back null" },   // "validated" belongs to surprise-size
    { path: 'f.html', text: 'the curve-inversion rule leads recessions' },                                           // allowlisted below
  ];
  const allow = { hits: [{ file: 'f.html', id: 'curve-inversion', rule: 'null-as-positive', reason: 'test' }] };
  const hits = C.scanClaims({ files, evidence, audit, allow });
  assert.deepEqual(hits.map(h => [h.file, h.evidenceId, h.rule]), [['a.html', 'funding-stress', 'reopened-as-settled'], ['c.js', 'credit-leads-equities', 'null-as-positive']]);
  assert.ok(hits.every(h => h.severity === 'warn'));
  assert.equal(C.scanClaims({ files, evidence, audit, allow: { files: [{ path: 'a.html' }, { path: 'c.js' }], ...allow } }).length, 0);
});

test('claims: the bare verdict word for a reopened entry, an unverified entry cited as validated, and lesson verdict boxes (2026-12-12)', () => {
  const evidence = [{ id: 'funding-stress', verdict: 'null' }, { id: 'execution-gate', verdict: 'validated' }, { id: 'tape-speed-persistence', verdict: 'validated' }, { id: 'rates-pivot-lead', verdict: 'null' }];
  const audit = { 'funding-stress': { status: 'reopened' }, 'execution-gate': { status: 'unverified' }, 'tape-speed-persistence': { status: 'unverified' }, 'rates-pivot-lead': { status: 'stands' } };
  const files = [
    { path: 'a.html', text: '<p>The overnight rate is not the warning light (funding-stress, NULL).</p>' },                       // reopened, bare NULL: hit
    { path: 'b.html', text: '<p>The spread is <strong>Validated</strong> as decisive (<code>execution-gate</code>).</p>' },        // unverified as Validated: hit
    { path: 'c.html', text: '<p>tape pace persists (tape-speed-persistence, banked VALIDATED, unverified by a code audit).</p>' }, // hedged
    { path: 'd.html', text: '<div class="tl-verdict null" data-evidence="funding-stress">\n<span>Desk test</span>\n<span><strong>funding-stress: NULL.</strong></span></div>' }, // in its own verdict box: verdicts.js adds the note
    { path: 'e.html', text: '<div class="tl-verdict null" data-evidence="rates-pivot-lead">\n<span>also funding-stress, NULL here</span></div>' }, // a box for another id does not cover it: hit
    { path: 'f.html', text: '<p>rates-pivot-lead: NULL, 54.1% against a 54.1% base rate.</p>' },                                  // stands: no rule
  ];
  const hits = C.scanClaims({ files, evidence, audit });
  assert.deepEqual(hits.map(h => [h.file, h.evidenceId, h.rule]), [['a.html', 'funding-stress', 'reopened-as-settled'], ['b.html', 'execution-gate', 'unverified-as-validated'], ['e.html', 'funding-stress', 'reopened-as-settled']]);
});

test('output: only wrong fails; the markdown lists the problems first', () => {
  const res = [{ group: 'A', id: 'a', label: 'A1', severity: 'ok', detail: 'fine' }, { group: 'B', id: 'b', label: 'B1', severity: 'stale', detail: 'old | data' }];
  assert.equal(C.failed(res), false);
  assert.equal(C.failed([...res, { group: 'C', id: 'c', label: 'C1', severity: 'wrong', detail: 'empty' }]), true);
  const md = C.toMarkdown({ results: [...res, { group: 'C', id: 'c', label: 'C1', severity: 'wrong', detail: 'empty' }], startedAt: 'T', base: 'B', requests: 3 });
  assert.match(md, /FAILED/); assert.match(md, /\*\*WRONG\*\* \| C1/); assert.match(md, /old \\\| data/);
  assert.deepEqual(C.tally(res), { wrong: 0, stale: 1, warn: 0, error: 0, ok: 1 });
});
