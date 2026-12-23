// js/newsletterCore.js: the core's answers in the Atlas newsletters, on the core facts of 23 December 2026. Run: node --test js/newsletterCore.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCore, fedWindows, strengthFeed, guardIssue, riskWord } from './newsletterCore.js';
import { todayTables } from './newsletterTables.js';

const CREDIT = "US high-yield credit spread, as of 21 December: 357 basis points, the 93rd percentile of the past year, 6 basis points tighter over 20 sessions; the desk's stress line is 450 basis points.";
const facts = { v: 2, date: '2026-12-23', risk: { word: 'neutral', score: 0, closes: '2026-12-22', line: 'Core risk state: neutral, score 0.00 on a scale of minus 2 to plus 2 (closes of 22 December).' },
  credit: { oas: 357, pct: 93, pctWindow: 'the past year', chg: -6, asOf: '2026-12-21', stressBp: 450, line: CREDIT }, ranges: { date: '2026-12-23', rows: { EURUSD: { p50: 0.64, p75: 0.8 }, NQ: { p50: 2.79, p75: 3.6 } } },
  rates: { ccys: { USD: { policy: 4.125, band: 0.125, y2: 4.85, y2Date: '2026-12-22', y2C5: 18, y2C20: 22 } }, us: { y10: 5.02, y10Date: '2026-12-21', y10C1: 4, y10C5: 16, y10C20: 10, slope: 16, slopeDate: '2026-12-21', slopeC5: 2, slopeC20: -13, slopePct: 5, slopeN: 85 } },
  grades: null, strength: { at: '09:15', stale: false, leader: null, laggard: 'NZD', line: 'Currency strength since midnight London (at 09:15): no clear leader, and the weakest is the New Zealand dollar.', rows: [{ ccy: 'USD', score: 0.66, pct: 0.063 }, { ccy: 'GBP', score: 0.6, pct: 0.057 }, { ccy: 'JPY', score: -0.2, pct: -0.019 }, { ccy: 'NZD', score: -1.6, pct: -0.153 }] } };
const CBP = { ok: true, data: { banks: { USD: { status: 'priced', source: { asOf: '2026-12-21T06:30:19Z' }, meetings: [{ date: '2027-01-27', stepBp: 22, cumBp: 22, prob: 0.88 }, { date: '2027-03-17', stepBp: -10, cumBp: 12 }] } } } };
const RU = { ok: true, data: { markets: { EURUSD: { used: 0.41, medianPct: 0.64, rangePct: 0.26 } } } };
// what the page works out itself: a different answer to every one of these
const base = { regimeWord: 'RISK-ON', changes: [{ key: 'us10y', label: 'US 10Y', last: 4.99, lastDate: '2026-12-18', d1: 4, d5: 9, d20: 3 }, { key: 'us2s10s', last: 24, lastDate: '2026-12-18', d1: -1, d5: 1, d20: -9 }, { key: 'hy', last: 3.71, d1: 9, d5: 12, d20: 30 }, { key: 'vix', last: 17, d1: 0.4 }],
  creditSpreads: [{ label: 'High-yield (junk) companies', bp: 371, d1: 9, d20: 30 }, { label: 'CCC (riskiest) companies', bp: 1342, d1: 1, d20: -45 }], fedPath: { hike: 74, cut: 1, ref: '2027-03-17', hikeWeekAgo: 60 }, strengths: [{ ccy: 'GBP', score: 0.4, n: 7 }],
  tiles: [{ name: 'High-yield spread', value: '371bp', sub: '+9bp' }, { name: 'US 2Y', value: '4.86%', sub: '+5bp' }], stages: [{ n: 'Credit', rows: [['HY spread', '371bp', '+9bp', 'up']] }], ranges: [{ key: 'EURUSD', label: 'EUR/USD', hlMed: 0.59, used: 0.9 }], assets: [{ key: 'EURUSD', label: 'EUR/USD', hlMed: 0.59, used: 0.9, hl75Ratio: 1.3 }, { key: 'NQ', label: 'Nasdaq', hlMed: 2.4, used: 0.3 }] };

test('every figure the core holds replaces the page\'s own, with its date', () => {
  const n = applyCore(base, { facts, cbPricing: CBP, rangeUsed: RU }), ch = k => n.changes.find(c => c.key === k);
  assert.equal(n.regimeWord, 'Core risk state: neutral'); assert.equal(ch('hy'), undefined, 'credit has no day-change row to word a headline from');
  assert.deepEqual([ch('us10y').last, ch('us10y').lastDate, ch('us10y').d1, ch('us10y').d20], [5.02, '2026-12-21', 4, 10], 'the changes are the core\'s too'); assert.equal(ch('us2s10s').d1, null, 'none held: left out'); assert.equal(ch('us2s10s').last, 16); assert.equal(ch('vix').last, 17, 'what the core facts do not hold is untouched');
  assert.deepEqual([n.creditSpreads[0].bp, n.creditSpreads[0].d1, n.creditSpreads[0].line], [357, null, CREDIT]); assert.equal(n.creditSpreads[1].bp, 1342);
  assert.deepEqual([n.fedPath.ref, n.fedPath.hike, n.fedPath.stepBp, n.fedPath.asOf, n.fedPath.hikeWeekAgo], ['2027-01-27', 88, 22, '2026-12-21', null]);
  assert.deepEqual(n.strengths.map(s => s.ccy), ['USD', 'GBP', 'JPY', 'NZD']); assert.match(n.strengthLine, /no clear leader/);
  assert.deepEqual([n.assets[0].hlMed, n.assets[0].used, +n.assets[0].hl75Ratio.toFixed(2)], [0.64, 0.41, 1.25]); assert.equal(n.assets[1].used, null, 'no core range used for it: left out, not the page\'s figure');
  assert.equal(n.tiles[0].value, '357bp'); assert.match(n.tiles[1].sub, /as of 2026-12-22/); assert.equal(n.stages[0].rows[0][1], '357bp'); assert.equal(base.regimeWord, 'RISK-ON', 'the input is not changed');
});
test('no core answer: the risk word, credit, league, ranges and Fed pricing are left out, never the page\'s own', () => {
  const n = applyCore(base, {});
  assert.equal(n.regimeWord, 'Core risk state not available'); assert.deepEqual(n.strengths, []); assert.equal(n.fedPath, null); assert.equal(n.assets[0].used, null); assert.ok(!n.creditSpreads.some(c => /High-yield/.test(c.label))); assert.equal(riskWord(null), 'Core risk state not available');
});
test('the today tables print the core risk word and the credit sentence; AUD/JPY is a move, not a risk word', () => {
  const n = applyCore({ ...base, assets: [...base.assets, { key: 'AUDUSD', label: 'AUD/USD', d1: 0.5 }, { key: 'USDJPY', label: 'USD/JPY', d1: 0.4 }] }, { facts, cbPricing: CBP, rangeUsed: RU }), T = todayTables({ ...n, nowMs: Date.parse('2026-12-23T09:15:00Z'), isoDate: '2026-12-23' }, s => String(s ?? ''));
  assert.match(T.globalHtml, /Core risk state<\/td><td class="v">neutral<\/td><td class="m">closes of 12-22/); assert.ok(T.globalHtml.includes(CREDIT)); assert.match(T.globalHtml, /Carry gauge, AUD\/JPY<\/td><td class="v">up/); assert.doesNotMatch(T.globalHtml, /risk-on|risk-off/i);
  assert.match(T.globalHtml, /Priced for the Fed<\/td><td class="v">\+22bp<\/td><td class="m">88% chance of a rise/); assert.ok(T.countryHtml.includes('no clear leader'));
});
test('the Fed meetings and the strength board in the shapes the terminal edition draws', () => {
  assert.deepEqual(fedWindows(CBP).map(w => [w.ref, w.hike, w.cut]), [['2027-01-27', 88, 0], ['2027-03-17', 0, 40]]); assert.deepEqual(fedWindows({ data: { banks: { USD: { status: 'withheld' } } } }), []); assert.deepEqual(fedWindows(null), []);
  const f = strengthFeed({ ok: true, asOf: 'x', data: { windows: { h4: { available: true, lead: { leader: null, laggard: 'JPY' } }, w1: { available: false } }, ccys: { USD: { ccy: 'USD', h4: { score: 1, rank: 1 } }, JPY: { ccy: 'JPY', h4: { score: -1, rank: 8 } } } } });
  assert.deepEqual([f.horizons['4H'].leader, f.horizons['4H'].laggard, f.horizons['4H'].scores[0].ccy, f.horizons['1W'].available, f.horizons['1H'].available], [null, 'JPY', 'USD', false, false]); assert.equal(strengthFeed(null), null);
});
test('the finished page is corrected from the core, sentence by sentence, and everything else in it is untouched', () => {
  const html = '<!doctype html><html><head><title>x</title><style>p{color:red}</style></head><body><h1>A risk-on tilt into Christmas week</h1><p class="a">The mood is <b>risk-on</b> this morning. Gold rose 0.4%.</p><p>Nasdaq typical range is about 2.40%.</p><p>The US 10-year yield is 4.99% and the two-year yield is 4.86%.</p><svg><text>risk-off risk-on zone here</text></svg><p>The analysts read it as a haven bid (rates_cb, vol_iv).</p><p>Dealers\' hedging damps moves in gold.</p><ul><li>One for risk-on and one for risk-off argued the day.</li></ul></body></html>';
  const o = guardIssue({ subject: 'Risk-on tilt, oil firm', html, text: 'The mood is risk-on this morning. Gold rose 0.4%.', extra: 1 }, facts, 'now');
  assert.ok(o.html.includes('<p class="a">Core risk state: neutral, score 0.00 on a scale of minus 2 to plus 2 (closes of 22 December). Gold rose 0.4%.</p>') || o.html.includes(`<h1>${facts.risk.line}</h1>`)); assert.doesNotMatch(o.html.replace(/<svg[\s\S]*?<\/svg>/, ''), /mood is|risk-on tilt/i);
  assert.ok(o.html.includes('about 2.79%') && o.html.includes('10-year yield is 5.02%') && o.html.includes('two-year yield is 4.85%')); assert.ok(o.html.includes('<svg><text>risk-off risk-on zone here</text></svg>')); assert.ok(o.html.includes('a haven bid.') && !/rates_cb|damps/.test(o.html)); assert.ok(o.html.includes('One for risk-on and one for risk-off argued the day.'), 'the two sides named together are a contrast, not a state');
  assert.equal(o.subject, 'Core risk state neutral, oil firm'); assert.equal(o.text, 'Gold rose 0.4%.'); assert.equal(o.extra, 1); assert.deepEqual(o.consistency.remaining, []); assert.ok(o.consistency.found >= 6);
  assert.equal(guardIssue(o, null), o); const again = guardIssue({ subject: o.subject, html: o.html, text: o.text }, facts); assert.equal(again.html, o.html, 'a corrected page passes unchanged');
});
