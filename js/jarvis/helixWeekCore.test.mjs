// js/jarvis/helixWeekCore.test.mjs: the WEEK blocks (GET /api/helix/week and /api/helix/week-ahead). Run: node --test js/jarvis/helixWeekCore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { londonOffsetMs, londonIso, londonHm, londonMs, marketsClosed, lastWeek, comingWeek, weekToLabel, weekAheadLabel, weekMoves, dayMovers, dayHeat, weekReleases, usualHalfHour, cbPriced, ratesWeek,
  cotWeek, scoreWeek, calendarRows, topEvents, evidenceFor, WEEK_EVIDENCE, buildWeek, buildWeekAhead } from './helixWeekCore.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';
import { auditStatus } from '../evidenceAudit.js';

const DAY = 864e5, iso = ms => new Date(ms).toISOString().slice(0, 10);
/** Daily bars from Sun 2026-05-24 to Fri 2026-11-27 (London-aligned rows, as fetchRange gives): a 1% high-low each weekday, flat closes, then a +3% week to 27 Nov. */
function bars(weekMove = 3) {
  const out = []; let px = 100;
  for (let t = Date.parse('2026-05-24T00:00:00Z'); t <= Date.parse('2026-11-27T00:00:00Z'); t += DAY) {
    const d = iso(t), wd = new Date(t).getUTCDay(); if (wd === 6) continue;
    const inWeek = d >= '2026-11-22', step = inWeek && wd >= 1 ? weekMove / 5 / 100 : 0, o = px, c = px * (1 + step) * (wd === 0 ? 1 : 1 + (((t / DAY) % 3) - 1) * 0.001);
    out.push({ datetime: `${d} 00:00:00`, open: String(o), high: String(Math.max(o, c) * 1.005), low: String(Math.min(o, c) * 0.995), close: String(c) }); px = c;
  }
  return out;
}

test('London time without Intl: GMT in winter, BST in summer, the wall clock and a London instant', () => {
  assert.equal(londonOffsetMs(Date.parse('2026-11-28T12:00:00Z')), 0); assert.equal(londonOffsetMs(Date.parse('2026-07-01T12:00:00Z')), 3600e3);
  assert.equal(londonIso(Date.parse('2026-07-01T23:30:00Z')), '2026-07-02'); assert.equal(londonHm(Date.parse('2026-07-01T12:30:00Z')), '13:30');
  assert.equal(londonMs('2026-11-25', 21), Date.parse('2026-11-25T21:00:00Z')); assert.equal(londonMs('2026-07-01', 21), Date.parse('2026-07-01T20:00:00Z'));
});

test('the weeks: Saturday and Sunday look back on the week just done and forward to the next; the labels', () => {
  assert.deepEqual(lastWeek('2026-11-28'), ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']); assert.equal(lastWeek('2026-11-29')[4], '2026-11-27');
  assert.equal(comingWeek('2026-11-29')[0], '2026-11-30'); assert.equal(comingWeek('2026-11-28')[0], '2026-11-30');
  assert.equal(weekToLabel('2026-11-27'), 'WEEK TO FRI 27 NOV'); assert.equal(weekAheadLabel('2026-11-30', '2026-12-04'), 'WEEK AHEAD · 30 NOV–4 DEC'); assert.equal(weekAheadLabel('2026-12-07', '2026-12-11'), 'WEEK AHEAD · 7–11 DEC');
  assert.equal(marketsClosed(Date.parse('2026-11-28T09:00:00Z')), true); assert.equal(marketsClosed(Date.parse('2026-11-27T21:59:00Z')), false); assert.equal(marketsClosed(Date.parse('2026-11-29T22:01:00Z')), false);
  assert.equal(marketsClosed(Date.parse('2026-12-25T12:00:00Z')), true);
});

test('weekMoves: Monday open to Friday close, the week range against the median of the 26 weeks before (point-in-time), breadth', () => {
  const m = weekMoves({ GOLD: bars(3), EURUSD: bars(-1), NQ: bars(0.2) }, '2026-11-23', '2026-11-27');
  const g = m.rows.find(r => r.key === 'GOLD'); assert.ok(Math.abs(g.oc - 3) < 0.2, String(g.oc)); assert.equal(g.weeks, 26); assert.ok(g.rangeX > 2, 'a 3% week against a ~1% usual week');
  assert.equal(m.rows[0].key, 'GOLD', 'biggest against its usual weekly move first'); assert.deepEqual([m.breadth.n, m.breadth.up, m.breadth.dn], [3, 2, 1]);
  assert.ok(g.usualHl < 1.5, 'the week itself never sets its own yardstick');
  assert.deepEqual(weekMoves({ X: bars().slice(-20) }, '2026-11-23', '2026-11-27').missing, ['X'], 'too little history: listed, never guessed');
  const d = dayMovers({ GOLD: bars(3) }, ['2026-11-23']); assert.equal(d[0].key, 'GOLD'); assert.ok(d[0].x > 2);
  const h = dayHeat({ GOLD: bars(3) }, ['2026-11-23', '2026-11-24'], ['GOLD']); assert.equal(h[0].cells.length, 2); assert.ok(h[0].cells[0] > 0);
});

test('weekReleases: what followed a print in 15-minute bars (30 minutes, the London close), against an ordinary half hour; the actual from the printed feed', () => {
  const m15 = []; for (let t = Date.parse('2026-11-22T22:00:00Z') / 1000; t < Date.parse('2026-11-27T22:00:00Z') / 1000; t += 900) { const k = (t / 900) % 2 ? 1 : -1, jump = t === Date.parse('2026-11-25T13:45:00Z') / 1000 ? 0.004 : 0; m15.push({ t, open: 1.1, close: 1.1 * (1 + k * 0.0002 + jump) }); }
  assert.ok(usualHalfHour(m15) > 0);
  const ev = [{ country: 'US', event: 'Prelim GDP q/q', impact: 'high', ms: Date.parse('2026-11-25T13:30:00Z'), estimate: '3.5%', actual: null }, { country: 'US', event: 'Pending Home Sales', impact: 'medium', ms: Date.parse('2026-11-25T15:00:00Z') }];
  const r = weekReleases(ev, '2026-11-23', '2026-11-27', { EURUSD: m15 }, { now: Date.parse('2026-11-28T09:00:00Z'), printed: [{ ms: Date.parse('2026-11-25T13:30:00Z'), event: 'GDP Prelim', actual: 3.1, raw: { actual: '3.1%' } }] });
  assert.equal(r.length, 1, 'high impact only'); assert.equal(r[0].actual, '3.1%'); assert.equal(r[0].time, '13:30'); assert.equal(r[0].closeLabel, 'the London close');
  const e = r[0].react.find(x => x.key === 'EURUSD'); assert.ok(e.m30 > 0.3 && e.x30 > 5, JSON.stringify(e));
  assert.equal(weekReleases(ev, '2026-11-23', '2026-11-27', {}, { now: Date.parse('2026-11-24T00:00:00Z') }).length, 0, 'a print still to come is not in the look-back');
});

test('pricing, rates, positioning and the scorecard read their routes; nothing invented when a feed is missing', () => {
  const p = cbPriced({ banks: { USD: { policy: 3.875, m3: { bp: 42, weekBp: 3 }, m6: { bp: 64, weekBp: 7 } } } }); assert.equal(p[0].bank, 'the Fed'); assert.equal(p[0].m6.weekBp, 7);
  assert.deepEqual(cbPriced(null), []);
  const r = ratesWeek({ weekmap: { series: { us2y: { latest: { value: 4.61, change: -2 } }, s2s10: { latest: { value: 0.24, change: -5 } }, hy: { latest: { value: 3.77, change: 1 } }, vix: { latest: { value: 26.8, change: -9.1 } } } },
    vixHist: { vix: [{ date: '2026-11-27', value: 26.8 }], vix3m: [{ date: '2026-11-27', value: 26.3 }] }, g10Series: { 'g10_yields/EA_2Y': [['2026-11-20', 3.0], ['2026-11-27', 3.05]] }, end: '2026-11-27' });
  assert.deepEqual([r.us2y.chgBp, r.s2s10.bp, r.hy.bp, r.vix.start, r.curve.inverted], [-2, 24, 377, 35.9, true]); assert.equal(r.g10[0].chgBp, 5);
  const c = cotWeek({ series: { EUR: { dates: ['2026-11-10', '2026-11-17'], specShare: [-8.4, -8.8] } } }, { asOf: '2026-11-20' }); assert.equal(c.rows[0].chg, -0.4); assert.equal(c.late, false, 'read on Friday 20 Nov, the 17 Nov report is the one for that week');
  // owner, 28 Nov 2026: positions are as of a Tuesday, published that Friday; in Thanksgiving week the 24 Nov report is DELAYED to Monday 30 Nov, not missing
  const tg = cotWeek({ series: { EUR: { dates: ['2026-11-10', '2026-11-17'], specShare: [-8.4, -8.8] } } }, { asOf: '2026-11-27' });
  assert.deepEqual([tg.reportDate, tg.published, tg.late], ['2026-11-17', '2026-11-20', false]);
  assert.deepEqual(tg.next, { dataDate: '2026-11-24', release: '2026-11-30', delayed: true, holiday: 'Thanksgiving', out: false });
  assert.equal(cotWeek({ series: { EUR: { dates: ['2026-11-10', '2026-11-17'], specShare: [-8.4, -8.8] } } }, { asOf: '2026-12-01' }).late, true, 'by Tuesday 1 Dec the 24 Nov report is out, so a store still on 17 Nov is late');
  assert.equal(cotWeek(null), null);
  // core brain (2026-12-03): with the core COT store the rows are its netPctOI + week.pp in currency terms (JPY long the yen), prevDate from the series
  const cc = { ok: true, data: { markets: { EUR: { reportDate: '2026-11-17', netPctOI: -8.8, week: { pp: -0.4 } }, JPY: { reportDate: '2026-11-17', netPctOI: -6.14, week: { pp: -1.83 } } } } };
  const ck = cotWeek({ series: { EUR: { dates: ['2026-11-10', '2026-11-17'], specShare: [-8.4, -8.8] }, JPY: { dates: ['2026-11-10', '2026-11-17'], specShare: [4.3, 6.1] } } }, { asOf: '2026-11-20', core: cc });
  assert.deepEqual(ck.rows, [{ ccy: 'JPY', share: -6.1, chg: -1.8 }, { ccy: 'EUR', share: -8.8, chg: -0.4 }]);
  assert.deepEqual([ck.reportDate, ck.prevDate, ck.published, ck.late], ['2026-11-17', '2026-11-10', '2026-11-20', false]);
  assert.equal(cotWeek(null, { asOf: '2026-11-20', core: cc }).prevDate, '2026-11-10', 'no series: the report a week before');
  assert.equal(cotWeek({ series: { EUR: { dates: ['2026-11-10', '2026-11-17'], specShare: [-8.4, -8.8] } } }, { core: null }), null, 'core down: no block, no fallback to the series');
  assert.equal(buildWeekAhead({ start: '2026-11-30', now: Date.parse('2026-11-29T18:00:00Z'), events: [], cot: null, cotCore: cc }).cot.rows[0].ccy, 'JPY');
  assert.deepEqual(scoreWeek({ '2026-11-24': { results: [{ hit: true }, { hit: false }, { hit: null }] } }), { days: ['2026-11-24'], hit: 1, miss: 1, n: 2 }); assert.equal(scoreWeek({}), null);
});

test('the week ahead: ranked by impact, meetings with pricing, the base rates are real Evidence Book rows with the verdict they are cited with', () => {
  for (const [id, e] of Object.entries(WEEK_EVIDENCE)) {
    const row = DESK_EVIDENCE.find(x => x.id === id); assert.ok(row, id);
    const au = auditStatus(id);
    if (au === 'reopened' || au === 'unverified') {   // the code audit did not clear it: cited as context, with the ledger word and the audit status kept
      assert.equal(e.verdict, 'context', `${id}: ${au} by the code audit, so not cited as ${row.verdict}`); assert.equal(e.banked, row.verdict, id); assert.equal(e.audit, au, id);
      assert.match(e.line, new RegExp(au), `${id}: the line says ${au}`);
    } else assert.equal(row.verdict, e.verdict, id); assert.doesNotMatch(e.line, /\b(today|buy|sell|will)\b/i, id); }
  const ev = [{ country: 'US', event: 'Nonfarm Payrolls', impact: 'high', ms: Date.parse('2026-12-04T13:30:00Z') }, { country: 'AU', event: 'Cash Rate', impact: 'high', ms: Date.parse('2026-12-01T03:30:00Z') }, { country: 'CA', event: 'GDP m/m', impact: 'high', ms: Date.parse('2026-11-30T13:30:00Z') }];
  const rows = calendarRows(ev, '2026-11-30', '2026-12-04'); assert.deepEqual(topEvents(rows).map(x => x.event), ['Cash Rate', 'Nonfarm Payrolls', 'GDP m/m']);
  const ids = evidenceFor(rows, '2026-11-30', '2026-12-04', { inverted: true }).map(x => x.id);
  for (const id of ['event-impact-map', 'pre-release-ranging', 'calendar-range-profile', 'forecast-miss-month-end-fx', 'vix-inversion']) assert.ok(ids.includes(id), id);
  const A = buildWeekAhead({ start: '2026-11-30', now: Date.parse('2026-11-29T18:00:00Z'), events: ev, cbx: { banks: { AUD: { policy: 4.85, m3: { bp: 0, weekBp: 2 } } } }, closures: [{ date: '2026-12-01', market: 'X', name: 'Y', kind: 'markets closed' }, { date: '2026-12-09', market: 'X', name: 'Z' }] });
  assert.equal(A.label, 'WEEK AHEAD · 30 NOV–4 DEC'); assert.equal(A.meetings[0].bank, 'the RBA'); assert.equal(A.meetings[0].priced.policy, 4.85); assert.equal(A.closures.length, 1, 'holidays of that week only');
  assert.equal(buildWeekAhead({ start: 'x' }).ok, false);
});

test('buildWeek: the whole block, bounded, every gap listed', () => {
  const W = buildWeek({ end: '2026-11-27', now: Date.parse('2026-11-28T09:00:00Z'), daily: { GOLD: bars(3), EURUSD: bars(-1), NQ: bars(0.5) } });
  assert.equal(W.ok, true); assert.equal(W.label, 'WEEK TO FRI 27 NOV'); assert.deepEqual([W.from, W.to], ['2026-11-23', '2026-11-27']); assert.equal(W.dates.length, 5);
  assert.ok(W.moves.length === 3 && W.days.length === 5 && W.heat.length === 3);
  for (const k of ['releases', 'cb', 'rates', 'cot', 'chain', 'score']) assert.ok(W.missing.includes(k), k);
  assert.ok(JSON.stringify(W).length < 60_000); assert.equal(buildWeek({ end: 'nope' }).ok, false);
});

// ── the owner's week-in-review fixes (28 Nov 2026): actuals from the surprise store, the week's central-bank events, the next decisions with what is priced ──
import { releaseCandidates, cbEvents, nextDecisions } from './helixWeekCore.js';
test('releases take the actual from the surprise store, else a reactions row of the same release under another name; the candidates are the past prints with no actual', () => {
  const ms = Date.parse('2026-11-25T13:30:00Z'), ev = [{ country: 'US', event: 'Prelim GDP q/q', impact: 'high', ms, estimate: '3.5%', actual: null }, { country: 'US', event: 'Core PCE Price Index m/m', impact: 'high', ms, estimate: '0.3%', actual: null },
    { country: 'AU', event: 'CPI m/m', impact: 'high', ms: Date.parse('2026-11-25T00:30:00Z'), estimate: '0.4%', actual: null }, { country: 'US', event: 'Nonfarm Payrolls', impact: 'high', ms: Date.parse('2026-12-04T13:30:00Z'), actual: null }];
  const now = Date.parse('2026-11-28T09:00:00Z');
  assert.deepEqual(releaseCandidates(ev, '2026-11-23', '2026-11-27', { now }), [{ country: 'US', event: 'Prelim GDP q/q' }, { country: 'US', event: 'Core PCE Price Index m/m' }, { country: 'AU', event: 'CPI m/m' }]);
  const r = weekReleases(ev, '2026-11-23', '2026-11-27', {}, { now, history: { 'US|Prelim GDP q/q': [{ ms, actual: '4.3%', z: 5.4 }] }, reactions: [{ at: '2026-11-25T13:30:00.000Z', event: 'Core PCE m/m', surprise: { actual: 0.3 } }] });
  assert.deepEqual(r.map(x => [x.event, x.actual, x.z]), [['CPI m/m', null, null], ['Prelim GDP q/q', '4.3%', 5.4], ['Core PCE Price Index m/m', '0.3%', null]]);
});
test("the week's central-bank events (not decisions, not data), events before speakers; each G10 bank's next decision with what the futures price", () => {
  const e = (t, c, n, i = 'low') => ({ time: t, ms: Date.parse(`${t.replace(' ', 'T')}Z`), country: c, event: n, impact: i });
  const c = cbEvents([e('2026-11-25 14:15:00', 'GB', 'Monetary Policy Report Hearings', 'medium'), e('2026-11-26 12:30:00', 'EU', 'ECB Monetary Policy Meeting Accounts'), e('2026-11-25 05:00:00', 'JP', 'BOJ Core CPI y/y'),
    e('2026-11-23 00:00:00', 'JP', 'Bank Holiday'), e('2026-11-24 17:25:00', 'CA', 'BOC Gov Macklem Speaks', 'medium'), e('2026-12-01 10:00:00', 'EU', 'ECB President Lagarde Speaks')], '2026-11-23', '2026-11-27');
  assert.deepEqual(c.events.map(x => [x.ccy, x.event]), [['GBP', 'Monetary Policy Report Hearings'], ['EUR', 'ECB Monetary Policy Meeting Accounts']]);
  assert.deepEqual([c.speakers.map(x => x.event), c.speakerCount], [['BOC Gov Macklem Speaks'], 1]);
  const cbx = { banks: { USD: { kind: '1m', policy: 3.875, rungs: [{ month: '202612', bp: 17 }, { month: '202701', bp: 27 }] }, CAD: { kind: '3m', policy: 2.5, rungs: [{ month: '202612', bp: -7 }, { month: '202703', bp: 32 }] },
    EUR: { kind: '3m', policy: 2.5, rungs: [], path: { meetings: [{ date: '2026-12-17', stepBp: 21.9, probMove: 0.88, direction: 'hike' }] } } } };
  const n = nextDecisions('2026-11-27', cbx);
  assert.deepEqual(n.slice(0, 3).map(x => [x.ccy, x.date]), [['AUD', '2026-12-08'], ['USD', '2026-12-09'], ['CAD', '2026-12-09']], 'soonest first, from the banks\' own calendars');
  assert.deepEqual(n.find(x => x.ccy === 'USD').priced, { kind: 'month', bp: 27, month: '202701', monthName: 'January', year: '2027' }, 'a 1-month contract: the month after the meeting');
  assert.equal(n.find(x => x.ccy === 'CAD').priced.month, '202703', 'a 3-month strip: the first rung that ends after the meeting');
  assert.deepEqual(n.find(x => x.ccy === 'EUR').priced, { kind: 'meeting', bp: 22, prob: 0.88, dir: 'hike' }, 'the meeting-by-meeting path where the bank has one');
  assert.equal(n.find(x => x.ccy === 'AUD').priced, null, 'no contract held: nothing invented'); assert.equal(n.length, 8);
});

// ── the week ahead explained (owner, 29 Nov 2026): the release study's usual 30-minute move against an ordinary half hour AT THE SAME CLOCK TIME, the usual week, the speakers ──
import { usualAt, releaseExplain, weekRanges, PB_KEY } from './helixWeekCore.js';
import { readFileSync } from 'node:fs';
test('usualAt: the same clock half hour on the weekdays before (London time), median, null with too few days', () => {
  const m15 = []; let k = 0;
  for (let t = Date.parse('2026-11-02T00:00:00Z') / 1000; t < Date.parse('2026-11-28T00:00:00Z') / 1000; t += 900) {
    const hm = new Date(t * 1000).toISOString().slice(11, 16), wide = hm === '13:30' || hm === '13:45';     // GMT in November: London = UTC
    m15.push({ t, open: 100, close: 100 * (1 + (wide ? 0.001 : 0.0001) * (k++ % 2 ? 1 : -1)) });
  }
  assert.ok(Math.abs(usualAt(m15, '13:30') - 0.1) < 1e-6, String(usualAt(m15, '13:30'))); assert.ok(Math.abs(usualAt(m15, '03:00') - 0.01) < 1e-6, 'a 13:30 release is set against 13:30, not the night');
  assert.equal(usualAt(m15.slice(0, 300), '13:30'), null, 'fewer than 8 weekdays: nothing');
  assert.equal(usualAt([], '13:30'), null); assert.equal(usualAt(m15, 'x'), null);
});
test('releaseExplain: one row per release (same minute, same currency), decisions left to the meetings, the desk history for the market that moves most against an ordinary half hour', () => {
  const rel = JSON.parse(readFileSync(new URL('../../analysis/output/release_layer1/summary.json', import.meta.url), 'utf8')).rows;
  const ms = Date.parse('2026-12-04T13:30:00Z'), row = (event, ccy, extra = {}) => ({ date: '2026-12-04', day: 'Fri 4 Dec', time: '13:30', ms, ccy, event, forecast: null, previous: null, cb: false, tier1: false, big: true, ...extra });
  const rows = [row('Nonfarm Payrolls', 'USD', { tier1: true, forecast: '90K', previous: '165K' }), row('Unemployment Rate', 'USD', { forecast: '4.1%' }), row('Employment Change', 'CAD'), { ...row('Cash Rate', 'AUD'), cb: true, ms: ms - 1e8, date: '2026-12-03' }];
  const usual = (k, hm) => (hm === '13:30' ? { GOLD: 0.17, EURUSD: 0.04, NQ: 0.08 }[k] ?? null : null);
  const x = releaseExplain(rows, { relRows: rel, usual });
  assert.deepEqual(x.map(r => [r.ccy, r.event]), [['USD', 'Nonfarm Payrolls'], ['CAD', 'Employment Change']], 'the decision is not here; the unemployment rate rides with payrolls');
  assert.deepEqual(x[0].also.map(a => a.event), ['Unemployment Rate']); assert.equal(x[0].family, 'NFP');
  const h = x[0].hist; assert.ok(h && h.n >= 20 && Object.values(PB_KEY).includes(h.key) && h.x30 > 1, JSON.stringify(h)); assert.equal(+(h.abs30 / h.usual30).toFixed(1), h.x30);
  { const c = x[1].hist; assert.ok(c && c.family === 'CAJOBS' && c.n >= 20 && +(c.abs30 / c.usual30).toFixed(1) === c.x30, `Canada's jobs report is in the release study since 2026-12-05: its own history, the same arithmetic ${JSON.stringify(c)}`); }
  assert.equal(releaseExplain(rows, { relRows: rel })[0].hist, null, 'no ordinary half hour at that time: no multiple');
});
test('weekRanges and the week-ahead block carry the explained releases, the speakers and the usual weeks', () => {
  assert.deepEqual(weekRanges([{ key: 'GOLD', usualHl: 5.144, weeks: 26 }, { key: 'X', usualHl: 1 }, { key: 'NQ', usualHl: null }]), [{ key: 'GOLD', usualHl: 5.14, weeks: 26 }]);
  const ev = [{ country: 'US', event: 'Nonfarm Payrolls', impact: 'high', ms: Date.parse('2026-12-04T13:30:00Z'), estimate: '90K', prev: '165K' }, { country: 'EU', event: 'ECB President Lagarde Speaks', impact: 'medium', ms: Date.parse('2026-12-01T10:00:00Z') }];
  const A = buildWeekAhead({ start: '2026-11-30', now: Date.parse('2026-11-29T18:00:00Z'), events: ev, last: { ok: true, label: 'WEEK TO FRI 27 NOV', moves: [{ key: 'GOLD', oc: 2, moveX: 1, usualHl: 5.1, weeks: 26 }, { key: 'NQ', oc: 1, moveX: 1, usualHl: 4, weeks: 26 }], breadth: null, releases: [] } });
  assert.equal(A.explain[0].event, 'Nonfarm Payrolls'); assert.equal(A.explain[0].hist, null, 'no study rows and no bars: the history is left out');
  assert.deepEqual(A.cbEvents.speakers.map(x => [x.event, x.time]), [['ECB President Lagarde Speaks', '10:00']]); assert.deepEqual(A.ranges.map(x => x.key), ['GOLD', 'NQ']);
  assert.ok(!A.missing.includes('explain') && !A.missing.includes('ranges')); assert.ok(buildWeekAhead({ start: '2026-11-30', events: [] }).missing.includes('explain'));
});

// ── core brain (2026-12-03, owner approved): the priced path and the next decisions read the core central-bank pricing store (/api/core/cb-pricing) ──
test('core brain: cbPriced and nextDecisions read the core store (m3/m6/m12 bp and w1Bp; the meeting row {stepBp, prob}), never the /api/cb-expectations solve', () => {
  // production numbers, 2026-12-02: the old BoE meeting solve priced 22bp at 17 Dec; the core (BoE OIS curve) 4bp
  const cbx = { banks: { GBP: { kind: '3m', policy: 4, m3: { bp: 28, weekBp: -1 }, m6: { bp: 60, weekBp: 0 }, rungs: [], path: { meetings: [{ date: '2026-12-17', stepBp: 22.3, probMove: 0.89, direction: 'hike' }] } } } };
  const core = { ok: true, dataset: 'cb-pricing', data: { banks: {
    GBP: { ccy: 'GBP', status: 'priced', policy: 4, source: { label: 'Bank of England OIS curve (SONIA swaps), daily' },
      m3: { bp: 19.6, date: '2027-02-04', w1Bp: -1.9 }, m6: { bp: 49.1, date: '2027-04-29', w1Bp: 1.6 }, m12: { bp: 77.5, date: '2027-11-04', w1Bp: 6.8 },
      next: { date: '2026-12-17', stepBp: 4.1, prob: 0.17 }, meetings: [{ date: '2026-12-17', stepBp: 4.1, cumBp: 4.1, prob: 0.17 }, { date: '2027-02-04', stepBp: 15.5, cumBp: 19.6, prob: 0.62 }] },
    AUD: { ccy: 'AUD', status: 'priced', policy: 4.85, source: { label: 'IB' }, m3: { bp: 1.7, date: '2027-02-09', w1Bp: 2.2 }, meetings: [{ date: '2026-12-08', stepBp: -0.7, cumBp: -0.7, prob: -0.03 }] },
    NZD: { ccy: 'NZD', status: 'calendar-only', policy: 2.75, next: { date: '2026-12-09' }, m3: null, meetings: [] } } } };
  const p = cbPriced(cbx, core);
  assert.deepEqual(p.map(x => x.ccy), ['GBP', 'AUD'], 'a calendar-only bank has no priced path');
  assert.deepEqual(p[0].m3, { bp: 19.6, weekBp: -1.9, month: '202702', date: '2027-02-04' }); assert.equal(p[0].m6.weekBp, 1.6); assert.equal(p[0].policy, 4);
  assert.equal(p[0].source, 'Bank of England OIS curve (SONIA swaps), daily');
  assert.deepEqual(cbPriced(cbx, core.data.banks), p, 'the envelope or its data.banks');
  const n = nextDecisions('2026-11-27', cbx, { core });
  assert.deepEqual(n.find(x => x.ccy === 'GBP').priced, { kind: 'meeting', bp: 4, prob: 0.17, dir: 'hike' }, 'the core\'s 4bp, not the old solve\'s 22bp');
  assert.deepEqual(n.find(x => x.ccy === 'AUD').priced, { kind: 'meeting', bp: -1, prob: 0.03, dir: 'none' }, 'prob as a 0..1 chance of a move, as the old probMove');
  assert.equal(n.find(x => x.ccy === 'NZD').priced, null); assert.equal(n.find(x => x.ccy === 'USD').priced, null, 'no core row for that meeting: nothing invented');
  assert.equal(n.length, 8);
  const W = buildWeekAhead({ start: '2026-11-30', now: Date.parse('2026-11-29T18:00:00Z'), events: [], core });
  assert.equal(W.priced[0].m3.bp, 19.6); assert.equal(W.nextDecisions.find(x => x.ccy === 'GBP').priced.bp, 4);
});

test('one central-bank decision is one meeting and one lead slot: the rate and its vote count are not two', async () => {
  const { oneDecision, topEvents } = await import('./helixWeekCore.js');
  const ms = Date.parse('2026-12-17T12:00:00Z');
  const rows = [{ ccy: 'GBP', event: 'MPC Official Bank Rate Votes', cb: true, date: '2026-12-17', ms, forecast: '6-0-3' }, { ccy: 'GBP', event: 'Official Bank Rate', cb: true, date: '2026-12-17', ms, forecast: '3.75%' },
    { ccy: 'USD', event: 'Core PPI m/m', cb: false, tier1: true, date: '2026-12-15', ms: ms - 2 * 864e5 }, { ccy: 'EUR', event: 'Main Refinancing Rate', cb: true, date: '2026-12-17', ms: ms + 3600e3 }];
  const one = oneDecision(rows);
  assert.equal(one.filter(x => x.ccy === 'GBP').length, 1); assert.equal(one.find(x => x.ccy === 'GBP').event, 'Official Bank Rate', 'the rate row leads');
  assert.deepEqual(topEvents(rows).map(x => x.event), ['Core PPI m/m', 'Official Bank Rate', 'Main Refinancing Rate'], 'a tier-one US print ties a decision; the earlier leads');
});
