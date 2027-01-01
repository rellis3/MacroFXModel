// js/terminal/cbPricingCore.js: meeting-by-meeting pricing for the eight banks (Macro > Rates & central banks, /api/cb-pricing).
// The probability maths, the mid-month weighting, the chain and its clean-month anchor, the quarterly fit, the history columns, and the panel on a fixture of
// the production inputs of 2026-11-29 (tests/fixtures/cb_pricing/2026-11-29_inputs.json).   node --test js/terminal/cbPricing.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { postFromAverage, stepProb, monthlyPath, quarterlyPath, tableRows, diffBy, thirdWednesday, withExpiry, stripFromExpectations, bankPricing, buildPricing,
  BANKS, probWords, headline, headlines, m12Priced, nextPriced, panelHtml, stripHtml, ageChip, deskChip, m12Of, datesOf } from './cbPricingCore.js';
import { meetingPath } from '../cbMeetingPath.js';
import { rows as summaryRows, summaryHtml } from './cbSummaryCore.js';
import { meetingProbabilities } from '../fedPathZq.js';
import { FOMC_MEETINGS } from '../fomcCalendar.js';
import { ECB_MEETINGS } from '../ecbCalendar.js';
import { BOE_MEETINGS } from '../boeCalendar.js';
import { BOJ_MEETINGS } from '../bojCalendar.js';
import { SNB_MEETINGS } from '../snbCalendar.js';
import { BOC_MEETINGS } from '../bocCalendar.js';
import { RBA_MEETINGS } from '../rbaCalendar.js';
import { RBNZ_MEETINGS } from '../rbnzCalendar.js';
import { MEETINGS as STRIP_CAL } from '../cbMeetingPath.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b} (±${tol})`);
const META = Object.fromEntries(BANKS.map(b => [b.ccy, b]));
const FIX = JSON.parse(fs.readFileSync(new URL('../../tests/fixtures/cb_pricing/2026-11-29_inputs.json', import.meta.url), 'utf8'));
const NOW = Date.parse(FIX.capturedAt);
const CALS = {
  USD: datesOf(FOMC_MEETINGS), EUR: datesOf([...ECB_MEETINGS, ...STRIP_CAL.EUR.dates]), GBP: datesOf(BOE_MEETINGS), JPY: datesOf([...BOJ_MEETINGS, ...STRIP_CAL.JPY.dates]),
  CHF: datesOf(SNB_MEETINGS), CAD: datesOf(BOC_MEETINGS), AUD: datesOf(RBA_MEETINGS), NZD: datesOf(RBNZ_MEETINGS),
};

test('the mid-month weighting: a monthly average splits at the day the new rate is in force, and solves back exactly', () => {
  // December (31 days), Fed decision on the 9th, in force on the 10th: 9 days at 3.875, 22 days at 4.125
  const avg = (9 * 3.875 + 22 * 4.125) / 31;
  near(postFromAverage({ avg, pre: 3.875, effDay: 10, n: 31 }), 4.125, 1e-12);
  // a move in force from the 1st: the month IS the new rate; no days after -> no answer
  near(postFromAverage({ avg: 4.1, pre: 3.9, effDay: 1, n: 30 }), 4.1, 1e-12);
  assert.ok(Number.isNaN(postFromAverage({ avg: 4, pre: 3.9, effDay: 32, n: 31 })));
});

test('the probability: (implied rate after - rate before) / 25bp, signed, and more than one step reads above 100%', () => {
  near(stepProb(4.055, 3.875), 0.72, 1e-9);
  near(stepProb(3.775, 3.875), -0.4, 1e-9);
  near(stepProb(4.2, 3.875), 1.3, 1e-9);
  assert.equal(probWords(0.72), '72% chance of a 25bp hike');
  assert.equal(probWords(-0.4), '40% chance of a 25bp cut');
  assert.equal(probWords(1.3), 'a 25bp hike fully priced, 30% chance of a second');
  assert.equal(probWords(1.02), 'a 25bp hike fully priced');
  assert.equal(probWords(-2.1), '50bp of cuts fully priced, 10% chance of another');
  assert.equal(probWords(0.04), 'no move priced (4% of a 25bp hike)');
  assert.equal(probWords(0), 'no move priced');
  assert.equal(probWords(null), 'no reading');
});

test('a 1-month strip: a 72% December hike read through a clean November, day-weighted', () => {
  const now = Date.parse('2026-11-20T12:00:00Z'), post = 3.875 + 0.18;
  const rungs = [{ month: '202611', rate: 3.875 }, { month: '202612', rate: (9 * 3.875 + 22 * post) / 31 }];
  const p = monthlyPath(rungs, ['2026-12-09'], { all: ['2026-10-28', '2026-12-09'], overnight: 3.88, lagDays: 1, now });
  assert.equal(p.length, 1); assert.equal(p[0].method, 'day-weighted'); assert.equal(p[0].anchor, '2026-11', 'November has no meeting: its average is the rate before');
  near(stepProb(p[0].post, p[0].pre), 0.72, 1e-9);
  const t = tableRows(p, { policy: 3.875, now });
  assert.equal(t[0].prob, 0.72); assert.equal(t[0].dir, 'hike'); near(t[0].cumBp, 18, 1e-9); assert.equal(t[0].rate, 4.055); assert.equal(t[0].daysAway, 19);
  assert.equal(headline({ meetings: t }), 'next meeting 9 Dec: 72% chance of a 25bp hike');
});

test('a late-month meeting is read from the clean month after it (the end-of-month rule)', () => {
  const now = Date.parse('2026-11-20T12:00:00Z');
  // 27 Jan, in force on the 28th: 4 of 31 days. February has no meeting, so its average is the post-meeting rate
  const rungs = [{ month: '202611', rate: 3.875 }, { month: '202612', rate: 3.875 }, { month: '202701', rate: 3.9 }, { month: '202702', rate: 4.05 }, { month: '202703', rate: 4.05 }];
  const p = monthlyPath(rungs, ['2026-12-09', '2027-01-27'], { all: ['2026-12-09', '2027-01-27', '2027-03-17'], overnight: 3.875, lagDays: 1, now });
  assert.equal(p[1].method, 'next month'); near(p[1].post, 4.05, 1e-12);
  near(p[1].pre, p[0].post, 1e-12, 'December holds a meeting, so the rate before January chains from December');
  near(stepProb(p[1].post, p[1].pre), 0.7, 1e-9);
});

test('the chain: with no clean month between two meetings, the rate before is the previous meeting\'s implied rate', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  const rungs = [{ month: '202612', rate: 3.0 }, { month: '202701', rate: (14 * 3.0 + 17 * 3.25) / 31 }, { month: '202702', rate: (17 * 3.25 + 11 * 3.5) / 28 }];
  const p = monthlyPath(rungs, ['2027-01-14', '2027-02-17'], { all: ['2027-01-14', '2027-02-17'], overnight: 3.0, lagDays: 1, now });
  assert.equal(p.length, 2);
  assert.equal(p[0].anchor, '2026-12'); near(p[0].post, 3.25, 1e-9);
  assert.equal(p[1].anchor, null); near(p[1].pre, 3.25, 1e-9); near(p[1].post, 3.5, 1e-9);
  const t = tableRows(p, { policy: 3.0, now });
  assert.deepEqual(t.map(r => r.prob), [1, 1]); assert.deepEqual(t.map(r => r.cumBp), [25, 50]);
});

test('a meeting already held this month anchors the chain on the policy rate, not on the month\'s average (the RBA on 2026-11-29)', () => {
  // the RBA hiked on 3 Nov (in force on the 4th): November's 30-day contract averages 3 days at the old rate, so it is not the rate before December
  const now = Date.parse('2026-11-29T12:00:00Z'), rungs = [{ month: '202611', rate: 4.82 }, { month: '202612', rate: 4.845 }, { month: '202701', rate: 4.845 }];
  const p = monthlyPath(rungs, ['2026-12-08'], { all: ['2026-11-03', '2026-12-08', '2027-02-09'], overnight: 4.85, lagDays: 1, now });
  assert.equal(p[0].anchor, null); near(p[0].pre, 4.85, 1e-12);
  near(stepProb(p[0].post, p[0].pre), -0.03, 0.01);
  // the older reading (fedPathZq, given only the upcoming dates) takes November as clean and reads a hike that is not there
  const old = meetingProbabilities([{ ym: '2026-11', implied: 4.82 }, { ym: '2026-12', implied: 4.845 }], ['2026-12-08']).rows[0];
  assert.ok(old.probPct > 10, `the old reading: ${old.probPct}%`);
});

test('two meetings in one contract month cannot be separated: the path stops there', () => {
  const now = Date.parse('2026-11-20T12:00:00Z');
  const p = monthlyPath([{ month: '202611', rate: 3 }, { month: '202612', rate: 3.1 }], ['2026-12-03', '2026-12-17'], { overnight: 3, lagDays: 1, now });
  assert.equal(p.length, 0);
});

test('a 3-month strip: the quarterly fit recovers a known path (day-weighted inside each quarter) and its steps chain', () => {
  const now = Date.parse('2026-11-20T12:00:00Z'), ms = s => Date.parse(`${s}T00:00:00Z`), DAY = 864e5;
  const path = [['2026-12-17', 25], ['2027-03-18', 25]], L0 = 2.0;
  const lvl = t => path.reduce((v, [d, s]) => (ms(d) <= t ? v + s / 100 : v), L0);
  const ends = ['20261216', '20270317', '20270616', '20270915'], toMs = e => Date.UTC(+e.slice(0, 4), +e.slice(4, 6) - 1, +e.slice(6, 8));
  const rungs = ends.map((e, i) => { const end = toMs(e), start = i ? toMs(ends[i - 1]) : end - 91 * DAY, from = Math.max(start, Math.floor(now / DAY) * DAY); let s = 0, n = 0; for (let t = from; t < end; t += DAY) { s += lvl(t); n++; } return { expiry: e, rate: s / n }; });
  const p = quarterlyPath(rungs, ['2026-12-17', '2027-02-04', '2027-03-18', '2027-04-29', '2027-06-10'], { policy: 2.0, spread: 0, now });
  const t = tableRows(p, { policy: 2.0, now });
  near(t.at(-1).cumBp, 50, 3, 'the move by mid-2027 is firm');
  assert.ok(t[0].prob > 0.6, `December reads mostly a hike: ${t[0].prob}`);
  for (let i = 1; i < p.length; i++) near(p[i].pre, p[i - 1].post, 1e-12, 'the rate before chains from the previous meeting');
  near(t.reduce((s, r) => s + r.stepBp, 0), t.at(-1).cumBp, 0.2, 'the steps add up to the cumulative move');
});

test('snapshot strips: expiries by symbol from today\'s strip, else the third Wednesday', () => {
  assert.equal(thirdWednesday('202612'), '20261216'); assert.equal(thirdWednesday('202703'), '20270317'); assert.equal(thirdWednesday('202706'), '20270616');
  const r = withExpiry([{ local: 'A', month: '202612', rate: 1 }, { local: 'Z', month: '202703', rate: 1 }], [{ local: 'A', expiry: '20261215' }]);
  assert.equal(r[0].expiry, '20261215'); assert.equal(r[0].expiryGuessed, false); assert.equal(r[1].expiry, '20270317'); assert.equal(r[1].expiryGuessed, true);
  assert.deepEqual(diffBy([{ date: 'a', rate: 4.1 }, { date: 'b', rate: 4 }], [{ date: 'a', rate: 4 }]), { a: 10 });
});

test('the production inputs of 2026-11-29: each bank on its best source, NZD on its calendar only', () => {
  const P = buildPricing({ futures: stripFromExpectations(FIX.cbx), boe: FIX.boe, policy: FIX.policy, calendars: CALS, now: NOW });
  const B = Object.fromEntries(P.banks.map(b => [b.ccy, b]));
  assert.deepEqual(P.banks.map(b => b.ccy), ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD']);
  // the Fed: 30-day fed funds, the December hike agrees with js/fedPathZq.js (the same arithmetic the Fed path board shows)
  assert.equal(B.USD.headline, 'next meeting 9 Dec: 98% chance of a 25bp hike');
  const zq = meetingProbabilities(FIX.cbx.banks.USD.rungs.map(r => ({ ym: `${r.month.slice(0, 4)}-${r.month.slice(4)}`, implied: r.rate })), ['2026-12-09']).rows[0];
  near(B.USD.meetings[0].prob * 100, zq.probPct, 1.5, 'fedPathZq');
  assert.equal(B.USD.meetings.length, 8); assert.equal(B.USD.source.laptop, true); near(B.USD.source.ageH, 39.8, 0.2);
  assert.ok(B.USD.meetings.every(m => m.w1Bp != null), 'the week-ago strip is held');
  // the ECB: the quarterly fit matches js/cbMeetingPath.js, which /api/cb-expectations serves
  const ecb = meetingPath(stripFromExpectations(FIX.cbx).banks.EUR.rungs, 'EUR', 2.5, NOW);
  near(B.EUR.meetings[0].stepBp, ecb.meetings[0].stepBp, 0.3, 'ECB December');
  // the BoE: its own OIS curve, official, with the week ago from the curve history
  assert.equal(B.GBP.source.laptop, false); assert.match(B.GBP.source.label, /Bank of England OIS/);
  assert.equal(B.GBP.meetings[0].prob, 0.18); assert.equal(B.GBP.meetings[0].w1Bp, -4.2);
  // the RBA: anchored on the cash rate after its 3 November hike
  assert.ok(Math.abs(B.AUD.meetings[0].prob) < 0.05, `RBA December ${B.AUD.meetings[0].prob}`);
  near(B.AUD.m12.bp, -46.6, 1);
  // the RBNZ: the calendar and the words, no numbers
  assert.equal(B.NZD.status, 'calendar-only'); assert.equal(B.NZD.meetings.length, 0); assert.equal(B.NZD.headline, null); assert.equal(B.NZD.m12, null);
  assert.match(B.NZD.notes[0], /^no market pricing source/); assert.equal(B.NZD.calendar[0].date, '2026-12-09');
  // nobody holds a copy from before their last meeting yet (the daily snapshots start 2026-11-15), so "since last meeting" is empty, except none
  assert.ok(P.banks.every(b => b.meetings.every(m => m.sinceBp == null)));
  assert.deepEqual(Object.keys(headlines(P)).sort(), ['AUD', 'CAD', 'CHF', 'EUR', 'GBP', 'JPY', 'USD']);
});

test('since the last meeting: the strip held from the day before it, read with the same arithmetic', () => {
  const fut = stripFromExpectations(FIX.cbx), usd = fut.banks.USD;
  const hist = { asOf: '2026-10-27T06:30:00Z', policy: 3.875, kind: '1m', rungs: usd.rungs.map(r => ({ month: r.month, local: r.local, rate: r.rate - 0.1 })) };
  const b = bankPricing(META.USD, { futures: fut, policy: FIX.policy.USD, calendar: CALS.USD, hist, now: NOW });
  assert.equal(b.lastMeeting, '2026-10-28'); assert.equal(b.history.since.asOf, hist.asOf);
  for (const m of b.meetings) near(m.sinceBp, 10, 0.6, m.date);
  // a 3-month snapshot without expiries: they come from today's strip by symbol
  const eur = fut.banks.EUR, h3 = { asOf: '2026-10-28T06:30:00Z', policy: 2.5, kind: '3m', rungs: eur.rungs.map(r => ({ month: r.month, local: r.local, rate: r.rate })) };
  const e = bankPricing(META.EUR, { futures: fut, policy: FIX.policy.EUR, calendar: CALS.EUR, hist: h3, now: NOW });
  assert.ok(e.meetings.some(m => m.sinceBp != null));
  // the meeting just held keeps its own move: an unchanged market gives no change since, not a hike handed to the next meeting (review 2026-12-25, ECB -32bp for -8bp)
  const eu = bankPricing(META.EUR, { futures: fut, policy: FIX.policy.EUR, calendar: CALS.EUR, now: NOW }), held = bankPricing(META.EUR, { futures: fut, policy: FIX.policy.EUR, calendar: CALS.EUR, hist: { ...h3, policy: h3.policy - 0.25 }, now: NOW });
  assert.equal(eu.lastMeeting, held.lastMeeting); assert.ok(Math.abs(held.meetings[0].sinceBp) <= 12, `first meeting ${held.meetings[0].sinceBp}bp`);
  // the BoE path: the level after each meeting on the curve held before 5 November
  const g = bankPricing(META.GBP, { boe: FIX.boe, boeSince: { asOf: '2026-11-04', byMeeting: { '2026-12-17': 3.9 } }, policy: FIX.policy.GBP, calendar: CALS.GBP, now: NOW });
  near(g.meetings[0].sinceBp, 14.6, 0.05); assert.equal(g.meetings[1].sinceBp, null);
});

test('a stale or missing feed is said, never filled in', () => {
  const fut = stripFromExpectations(FIX.cbx);
  // no futures at all: every bank but the BoE (official curve) is calendar-only
  const P = buildPricing({ futures: null, boe: FIX.boe, policy: FIX.policy, calendars: CALS, now: NOW });
  assert.deepEqual(P.banks.filter(b => b.status === 'priced').map(b => b.ccy), ['GBP']);
  // no BoE curve: the BoE falls back to SONIA futures from the laptop
  const g = bankPricing(META.GBP, { futures: fut, boe: { ok: false }, policy: FIX.policy.GBP, calendar: CALS.GBP, now: NOW });
  assert.equal(g.status, 'priced'); assert.equal(g.source.laptop, true);
  // a bill strip carries a credit spread: no meeting pricing from it
  const bill = bankPricing(META.CAD, { futures: { asOf: fut.asOf, banks: { CAD: { kind: 'bill', rungs: fut.banks.CAD.rungs } } }, policy: FIX.policy.CAD, calendar: CALS.CAD, now: NOW });
  assert.equal(bill.status, 'calendar-only'); assert.match(bill.notes[0], /bank-bill/);
  // a pull older than the last meeting says so
  const old = bankPricing(META.USD, { futures: { ...fut, asOf: '2026-10-20T06:30:00Z' }, policy: FIX.policy.USD, calendar: CALS.USD, now: NOW });
  assert.ok(old.notes.some(n => /predates the Fed meeting of 2026-10-28/.test(n)));
  assert.match(ageChip(old.source), /rate futures · 40\.7 days old/); assert.match(ageChip(old.source), /chip dn/);
  assert.match(ageChip({ laptop: true, ageH: 20, asOf: "x" }), /rate futures · 20h old/);
  assert.match(ageChip({ laptop: true, ageH: 60, asOf: 'x' }), /chip gold/);
});

test('the panel: the strip for all eight, one folded table per bank, the age chip', () => {
  const P = buildPricing({ futures: stripFromExpectations(FIX.cbx), boe: FIX.boe, policy: FIX.policy, calendars: CALS, now: NOW });
  const h = panelHtml(P, { now: NOW });
  assert.equal((h.match(/class="cbp-cell"/g) ?? []).length, 8);
  assert.equal((h.match(/<details class="cbp-bank"/g) ?? []).length, 8);
  assert.ok(!/<details class="cbp-bank"[^>]* open/.test(h), 'every bank table starts folded');
  assert.match(h, /next meeting 9 Dec: 98% chance of a 25bp hike/);
  assert.match(h, /No market pricing source\.<\/b> The laptop&#39;s IBKR account lists no New Zealand rate futures/);
  assert.match(h, /4\.85%<\/span>/); assert.match(h, /3\.875%<\/span>/);
  assert.match(h, /rate futures · 1\.7 days old/); 
  // 2026-12-29: a dated official curve gives its date and its age in trading days, the site's one unit
  assert.match(h, /official · curve of \d+ \w{3} · \d+ trading days? old/);
  // 2027-01-02 (panel review): no long or short label beside a description of pricing; 3 and 6 months stand under the year
  assert.doesNotMatch(h, /desk: (long|short|flat|no call)/); assert.match(h, /3m [+−]?\d+bp · 6m [+−]?\d+bp/); assert.match(deskChip({ dir: 1, bias: 1 }), /desk: long \+1/); assert.match(deskChip({ dir: -1, bias: -2 }), /desk: short −2/); assert.match(deskChip({ dir: 0, bias: 0 }), /desk: flat/);
  assert.match(stripHtml(P), /no pricing/, 'the RBNZ cell says so');
  assert.equal(panelHtml(null), ''); assert.match(panelHtml({ ok: false, error: 'x' }), /not available: x/);
  assert.match(deskChip(null), /no call/);
  assert.equal(m12Of({ meetings: [{ date: '2027-01-01', cumBp: 5 }, { date: '2028-06-01', cumBp: 9 }] }, NOW).bp, 5);
});

test('single voice: the summary row\'s 12-month path is the panel\'s number (BoE +64bp from its OIS curve, not +84bp from the SONIA futures rung)', () => {
  const P = buildPricing({ futures: stripFromExpectations(FIX.cbx), boe: FIX.boe, policy: FIX.policy, calendars: CALS, now: NOW });
  const cbx = { GBP: { m3: { bp: 29 }, m12: { bp: 84 } }, NZD: { m12: { bp: -20 } } };
  const ccys = P.banks.map(b => b.ccy), r = summaryRows({ ccys, cbx, priced: nextPriced(P), priced12: m12Priced(P) });
  for (const b of P.banks) { const row = r.find(x => x.ccy === b.ccy); if (b.m12) assert.equal(row.m12, b.m12.bp, `${b.ccy} agrees with the panel`); }
  const gbp = r.find(x => x.ccy === 'GBP');
  assert.equal(gbp.m12, 64); assert.equal(P.banks.find(b => b.ccy === 'GBP').m12.bp, 64);
  assert.match(gbp.m12Source, /Bank of England OIS curve/);
  // no 12-month figure on the panel (the RBNZ): a dash since the core brain switch (2026-12-03); the /api/cb-expectations rung is no longer read
  const nzd = r.find(x => x.ccy === 'NZD');
  assert.equal(nzd.m12, null); assert.equal(nzd.m12Source, null);
  assert.match(summaryHtml(r), /title="meeting by meeting, by the 2027-11-04 meeting \(Bank of England OIS curve/);
});

test('a Bank of England curve more than four trading days old gives way to a newer futures price, and never to nothing (1 Jan 2027)', () => {
  const fut = stripFromExpectations(FIX.cbx);
  const src = (boe, futures) => bankPricing(META.GBP, { boe, futures, policy: FIX.policy.GBP, calendar: CALS.GBP, now: NOW }).source?.label;
  assert.ok(fut.banks.GBP.rungs.length, 'the pull holds the SONIA strip'); const old = { ...FIX.boe, asOf: '2026-10-01' };
  assert.match(src(FIX.boe, fut), /OIS curve/); assert.match(src(old, fut), /SONIA/); assert.doesNotMatch(src(old, fut), /OIS curve/);
  assert.match(src(old, null), /OIS curve/); assert.match(src(old, { ...fut, asOf: '2026-09-20T06:30:00Z' }), /OIS curve/);
});
