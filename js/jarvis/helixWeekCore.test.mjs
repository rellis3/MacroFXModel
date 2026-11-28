// js/jarvis/helixWeekCore.test.mjs: the WEEK blocks (GET /api/helix/week and /api/helix/week-ahead). Run: node --test js/jarvis/helixWeekCore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { londonOffsetMs, londonIso, londonHm, londonMs, marketsClosed, lastWeek, comingWeek, weekToLabel, weekAheadLabel, weekMoves, dayMovers, dayHeat, weekReleases, usualHalfHour, cbPriced, ratesWeek,
  cotWeek, scoreWeek, calendarRows, topEvents, evidenceFor, WEEK_EVIDENCE, buildWeek, buildWeekAhead } from './helixWeekCore.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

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
  assert.equal(cotWeek({ series: { EUR: { dates: ['2026-11-10', '2026-11-17'], specShare: [-8.4, -8.8] } } }, { asOf: '2026-11-27' }).late, true, 'on Friday 27 Nov (Thanksgiving week) the 24 Nov report is missing'); assert.equal(cotWeek(null), null);
  assert.deepEqual(scoreWeek({ '2026-11-24': { results: [{ hit: true }, { hit: false }, { hit: null }] } }), { days: ['2026-11-24'], hit: 1, miss: 1, n: 2 }); assert.equal(scoreWeek({}), null);
});

test('the week ahead: ranked by impact, meetings with pricing, the base rates are real Evidence Book rows with the verdict they are cited with', () => {
  for (const [id, e] of Object.entries(WEEK_EVIDENCE)) { const row = DESK_EVIDENCE.find(x => x.id === id); assert.ok(row, id); assert.equal(row.verdict, e.verdict, id); assert.doesNotMatch(e.line, /\b(today|buy|sell|will)\b/i, id); }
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
