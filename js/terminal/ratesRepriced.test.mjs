// js/terminal/ratesRepriced.test.mjs: the Rates tab's two lead pieces (site map 2.12 and 2.13, 2026-12-30): what repriced per central bank
// (ratesRepricedCore.js, drawn in the bank summary by cbSummaryCore.js) and what the US 10-year is made of (tenYearPartsCore.js).
import test from 'node:test'; import assert from 'node:assert/strict';
import { repriced, moves, sentence, cellsHtml, dueToday, nextDecision, leadHtml, monthWords, bpWords, pctWords, QUIET_BP, NOTE, CSS } from './ratesRepricedCore.js';
import { parts, sentences, html as tenYearHtml, CSS as TY_CSS } from './tenYearPartsCore.js';
import { rows, summaryHtml } from './cbSummaryCore.js';
import { bankView } from '../cbExpectations.js';

const NOW = Date.parse('2026-12-30T10:00:00Z');
const rung = (month, local, rate, o = {}) => ({ month, local, rate, ...o });
const CBX = { ok: true, banks: {
  USD: { source: '30-day fed funds (ZQ, CBOT)', kind: '1m', rungs: [rung('202701', 'ZQF7', 4.3, { weekBp: 0 }), rung('202712', 'ZQZ7', 4.68, { weekBp: -1, dayBp: 2, w4Bp: 6 })] },
  GBP: { source: '3M SONIA (SONIA.N, ICEEU)', kind: '3m', rungs: [rung('202703', 'SO3Z6', 4.1, { weekBp: 0 }), rung('202712', 'SO3U7', 4.6, { weekBp: 1 })], path: { strip: [{ local: 'SO3U7', movedBp: { d1: 1, w1: 1, w4: -29 } }] } },
  AUD: { source: '30-day interbank cash rate (IB, SNFE)', kind: '1m', rungs: [rung('202712', 'IBZ7', 4.385, { weekBp: 0 })] },
  NZD: { source: 'bank bills', kind: 'bill', rungs: [rung('202712', 'BB', 3.4, { weekBp: 3 })] },
  CAD: { source: '3M CORRA', kind: '3m', rungs: [rung('202703', 'CRAZ26', 2.8, { weekBp: 1 })] },
} };

test('the futures pull now carries each contract\'s one-day and four-week move beside the week (only where the pull holds the closes)', () => {
  const v = bankView({ source: 'x', kind: '3m', rungs: [{ month: '202712', local: 'A', rate: 4.6, rateWeekAgo: 4.59, rateDayAgo: 4.58, rate4wAgo: 4.89 }, { month: '202803', local: 'B', rate: 4.5, rateWeekAgo: 4.5 }] }, 4, '202612');
  assert.deepEqual({ w: v.rungs[0].weekBp, d: v.rungs[0].dayBp, w4: v.rungs[0].w4Bp }, { w: 1, d: 2, w4: -29 });
  assert.ok(!('dayBp' in v.rungs[1]) && !('w4Bp' in v.rungs[1]), 'no close held, no field: never a zero');
  assert.equal(v.rungs[0].bp, 60, 'the level against the policy rate is unchanged');
});

test('what repriced: the contract about 12 months out, its own moves first, the strip\'s where the rung has none, nothing invented', () => {
  const R = repriced(CBX, NOW);
  assert.deepEqual(R.USD, { month: '202712', contract: 'Dec 2027', source: '30-day fed funds', d1: 2, w1: -1, w4: 6 });
  assert.deepEqual([R.GBP.d1, R.GBP.w1, R.GBP.w4], [1, 1, -29], 'the BoE reads the SONIA strip for the day and the four weeks');
  assert.deepEqual([R.AUD.d1, R.AUD.w1, R.AUD.w4], [null, 0, null]);
  assert.ok(!R.NZD, 'a bill strip carries a credit spread: left out');
  assert.ok(!R.CAD, 'no contract within two months of the 12-month point: left out');
  assert.deepEqual(repriced(null, NOW), {});
  assert.equal(monthWords('202712'), 'Dec 2027'); assert.equal(bpWords(-29), '\u221229bp'); assert.equal(bpWords(null), '\u2013'); assert.equal(pctWords(-2.39), '\u22122.4%'); assert.equal(pctWords(0.01), '0.0%');
});

test('the currency\'s own move: a day and a week from the one strength read, 20 sessions against the dollar from Global yields', () => {
  const M = moves({ data: { ccys: { GBP: { d1: { pct: -0.221 }, w1: { pct: -0.113 } }, USD: { d1: { pct: 0.365 }, w1: { pct: 0.313 } } } } }, { rows: [{ ccy: 'GBP', fxChg20d: -2.39 }, { ccy: 'USD', fxChg20d: 0 }] });
  assert.deepEqual(M.GBP, { d1: -0.221, w1: -0.113, w4: -2.39 });
  assert.equal(M.USD.w4, null, 'the dollar has no move against itself');
  assert.deepEqual(moves(null, null), {});
});

test('the sentence names the largest repricing per window, says how many banks have a figure, and never says which way a currency should go', () => {
  const banks = [{ ccy: 'USD', bank: 'Fed' }, { ccy: 'GBP', bank: 'BoE' }, { ccy: 'AUD', bank: 'RBA' }, { ccy: 'NZD', bank: 'RBNZ' }];
  const R = repriced(CBX, NOW), s = sentence(banks, R, { GBP: { w4: -2.39, w1: -0.1, d1: -0.2 } });
  assert.match(s, /Over four weeks the BoE moved most \(of the 2 banks with a figure for it\): \u221229bp, lower; GBP \u22122\.4% against the dollar in 20 sessions\. Next: Fed \+6bp\./);
  assert.match(s, new RegExp(`Over one week no bank's pricing moved ${QUIET_BP}bp or more\\.`));
  assert.doesNotMatch(s + NOTE, /should (rise|fall|buy|sell)|bullish|bearish|signal|edge|promising/i);
  assert.equal(sentence(banks, {}, {}), '');
});

test('the summary card: six more cells and the 10-year after inflation per row, the older card when nothing is passed', () => {
  const list = rows({ ccys: ['USD', 'GBP'], policy: c => ({ text: c === 'USD' ? '4.00\u20134.25%' : '4%', asOf: 'x' }), core: { USD: { m3: { bp: 40 }, m12: { bp: 56 } }, GBP: { m3: { bp: 26 }, m12: { bp: 62 } } } });
  const old = summaryHtml(list);
  assert.doesNotMatch(old, /What repriced|cbs-lead|10-year after inflation/);
  const h = summaryHtml(list, { repriced: repriced(CBX, NOW), moves: { GBP: { d1: -0.2, w1: -0.1, w4: -2.39 }, USD: { d1: 0.4, w1: 0.3, w4: null } }, real: { USD: { text: '+2.89%', sub: 'inflation-protected \u00b7 29 Dec', title: 't' } }, lead: leadHtml({ cycle: { hiking: 21, cutting: 3, onHold: 14, asOf: '2026-12' } }) });
  assert.match(h, /What repriced, bp/); assert.match(h, /The currency, %/); assert.match(h, /10-year after inflation/);
  assert.match(h, /<td class="n mono dn" title="[^"]*contract ending Dec 2027 \(3M SONIA\)[^"]*">\u221229<\/td>/);
  assert.match(h, /<span class="muted">base<\/span>/, 'the dollar\'s 20-session cell says it is the base');
  assert.match(h, /\+2\.89%<small>inflation-protected/); assert.match(h, /<span class="muted">\u2013<\/span><\/td><\/tr>/, 'a bank with no after-inflation yield shows a dash');
  assert.match(h, /data-surface="panel\.macro\.ratecycle"/, 'the rate cycle line keeps its own Access switch');
  assert.match(h, /<b>21<\/b> central banks hiking, <b>3<\/b> cutting, <b>14<\/b> on hold/);
  assert.equal((cellsHtml('NZD', {}, {}).match(/<td/g) ?? []).length, 6);
});

test('due today: central-bank events on the London day only, a head of government is not a central banker, the nearest decision is named', () => {
  const ev = [{ event: 'FOMC Meeting Minutes', ms: Date.parse('2026-12-30T19:00:00Z'), currency: 'USD' }, { event: 'President Trump Speaks', ms: Date.parse('2026-12-30T14:30:00Z') }, { event: 'BoE Gov Bailey Speaks', ms: Date.parse('2026-12-31T09:00:00Z') }, { event: 'CPI y/y', ms: Date.parse('2026-12-30T07:00:00Z') }, { event: 'RBA Rate Decision', ms: Date.parse('2026-12-30T03:30:00Z') }];
  const due = dueToday(ev, NOW);
  assert.deepEqual(due.map(e => [e.time, e.title, e.done]), [['03:30', 'RBA Rate Decision', true], ['19:00', 'FOMC Meeting Minutes', false]]);
  assert.deepEqual(nextDecision([{ bank: 'Fed', next: { date: '2027-01-27', days: 28 } }, { bank: 'BoJ', next: { date: '2027-01-22', days: 23 } }, { bank: 'x', next: null }]), { bank: 'BoJ', date: '2027-01-22', days: 23 });
  const h = leadHtml({ due, next: { bank: 'BoJ', date: '2027-01-22', days: 23 } });
  assert.match(h, /<b>19:00 FOMC Meeting Minutes<\/b>/); assert.match(h, /next decision: BoJ 22 Jan, in 23 days/); assert.match(h, /data-rr-go="cal"/);
  assert.match(leadHtml({ due: [] }), /no central-bank event on the calendar/);
  assert.equal(leadHtml({ haveCalendar: false }), '');
});

test('what the 10-year is made of: the stored parts only, each split dated, a sentence per split, nothing when neither is held', () => {
  const ry = { asOf: '2026-12-29', rows: [{ id: 'US_REAL_10Y', pct1y: 94 }, { id: 'US_BEI_10Y', pct1y: 10 }], splits: [{ country: 'US', tenor: '10y', from: '2026-11-30', to: '2026-12-29', prints: 20, nominalBp: 14, realBp: 11, breakevenBp: 3, lead: 'real', nominalNow: 5.07, realNow: 2.89, breakevenNow: 2.18 }] };
  const tp = { ok: true, value: 0.9, asOf: '2026-12-24', chg20d: 5, chg60d: -15, pctile5y: 96, y10: 5.04, expectations: 4.14 };
  const P = parts(ry, tp);
  assert.equal(P.inflation.real + P.inflation.breakeven, 5.07); assert.equal(+(P.expectation.expected + P.expectation.premium).toFixed(2), 5.04);
  const S = sentences(P);
  assert.match(S[0], /5\.07% is 2\.89% real yield plus 2\.18% expected inflation\. Over 20 sessions it moved \+0\.14 points: \+0\.11 points in the real yield, \+0\.03 points in expected inflation\. .*94th percentile.*10th\./);
  assert.match(S[1], /0\.90% is the term premium.*\+0\.05 points over 20 sessions and \u22120\.15 points over 60, the 96th percentile of five years\./);
  const h = tenYearHtml(P);
  assert.match(h, /What the US 10-year is made of/); assert.match(h, /29 Dec/); assert.match(h, /24 Dec/); assert.match(h, /a description/);
  assert.equal(tenYearHtml(parts(null, null)), '');
  assert.ok(parts(ry, null).inflation && !parts(ry, null).expectation, 'one split can stand without the other');
});

test('styles are scoped to their cards and use theme tokens only', () => {
  for (const css of [CSS, TY_CSS]) { assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/); assert.doesNotMatch(css, /rgba?\(\s*\d/); }
  for (const m of CSS.matchAll(/(^|[},])\s*([^{}@]+)\{/g)) assert.match(m[2], /\.cbs-/, m[2]);
  for (const m of TY_CSS.matchAll(/(^|[},])\s*([^{}@]+)\{/g)) assert.match(m[2], /\.typ-/, m[2]);
});
// 2027-01-02, panel review
test('no day\u2019s move for a bank without the newest day, no week that is a day long, and the Fed minutes stay once they are out', async () => {
  const { fair, minutesHtml } = await import('./ratesRepricedCore.js'), R = { USD: { on: '2026-12-31', d1: 13, w1: 13 }, EUR: { on: '2026-12-30', d1: -3, w1: -3 }, JPY: { on: '2026-12-30', d1: -1, w1: -1, w1Bad: '2026-12-29' } }, F = fair(R);
  assert.equal(F.USD.d1, 13); assert.equal(F.EUR.d1, null); assert.equal(F.EUR.w1, -3); assert.equal(F.JPY.w1, null); assert.match(cellsHtml('EUR', R, {}), /No figure: its last price is from 30 Dec/); assert.deepEqual(R.EUR.d1, -3, 'the stored figures are not touched');
  const m = { of: '2026-12-09', date: '2026-12-30', out: true }, at = Date.parse('2027-01-01T20:00:00Z'); assert.match(minutesHtml(m, at), /fomcminutes20261209\.htm/); assert.equal(minutesHtml({ ...m, out: false }, at), ''); assert.equal(minutesHtml(m, at + 40 * 864e5), '');
});
test('the newest day of the ten-year is split into its two parts only when both are from that day', async () => {
  const { daySplit } = await import('./tenYearPartsCore.js'), ry = (d = '2026-12-31') => ({ rows: [{ id: 'US_REAL_10Y', date: '2026-12-31', chg1dBp: 11 }, { id: 'US_BEI_10Y', date: d, chg1dBp: 4 }] });
  assert.equal(daySplit(ry(), 'it'), 'On 31 Dec it rose 0.15: 0.11 was the yield after inflation, 0.04 expected inflation.'); assert.equal(daySplit(ry('2026-12-30')), ''); assert.equal(daySplit(null), '');
});
