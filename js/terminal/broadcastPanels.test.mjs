// Tests for js/terminal/broadcastPanels.js: the wide broadcast's market-wide panels (tone, wire, curve, bias board, bias against the day).
import test from 'node:test';
import assert from 'node:assert/strict';
import { toneData, toneText, wireItems, wireText, curveText, curveFacts, stressData, stressText, stressFacts, biasText, biasDay, biasDayText, windowItems, windowText, headlineClaims } from './broadcastPanels.js';

// the core's risk-state envelope (js/core/riskState.js), cut to what the tone scene reads
const CORE_RISK = (direction, score) => ({ ok: true, stale: false, data: { direction, score, issue: { date: '2026-12-22' }, components: { vixLevel: { asOf: '2026-12-21T23:59:00.000Z' }, spxTrend: { asOf: '2026-12-22T00:00:00.000Z' } }, alarm: { level: 'CALM' } } });
// the core currency board (js/core/ccyStrength.js): the today window, its named ends (null inside the noise floor)
const BOARD = (leader, laggard) => ({ ok: true, stale: false, data: { windows: { today: { available: true, to: '2026-12-22T06:55:00.000Z', lead: { leader, laggard } } }, ccys: { USD: { today: { score: -1.07 } }, CHF: { today: { score: 1.79 } }, EUR: { today: { score: 0.1 } }, AUD: { today: { score: -0.9 } } } } });
test('market tone: the core risk state with its date, then today so far, the flags that are on, strongest and weakest currency', () => {
  const ml = { tape: { label: 'risk-off', score: -0.27, legs: { havens: 0.62 } }, ccy: [{ ccy: 'JPY', score: 9 }] };      // the live layer's copy is not read here any more
  const fl = { total: 6, flags: [{ label: 'VIX elevated', on: true, detail: 'VIX 26.4' }, { label: 'Credit wide', on: false }] };
  const d = toneData(ml, fl, { level: 143.6, z: -0.38, trend: 'falling', asOfDate: '2026-11-23' }, CORE_RISK('risk-off', -0.75), BOARD('CHF', 'USD'));
  assert.equal(d.ccy[0].ccy, 'CHF');
  assert.equal(d.label, 'risk-off', 'the label is the core word'); assert.equal(d.tape, 'risk-off', 'the live tape keeps its own label, for the panel only');
  assert.equal(toneText(d), 'Market tone. Core risk state: risk-off, score minus 0.75 on a scale of minus 2 to plus 2 (closes of 21 December). Today so far the haven currencies are up 0.6 typical moves, measured since the open. One of six stress flags is on: VIX elevated. Currency strength since midnight London (at 06:55): the strongest is the Swiss franc and the weakest the US dollar.');
  // inside the core's noise floor nobody is named (2026-12-23)
  assert.match(toneText(toneData(ml, fl, null, CORE_RISK('risk-off', -0.75), BOARD(null, null))), /no clear leader and no clear weakest/);
  assert.match(toneText(toneData(ml, fl, null, CORE_RISK('risk-off', -0.75), BOARD('CHF', null))), /the strongest is the Swiss franc, with no clear weakest/);
  assert.equal(toneData(null, null, null), null);
});

test('news wire: tier 1-2 since the cut-off, tier first then newest, no repeats; spoken as the why lines', () => {
  const news = { items: [
    { t: '2026-11-25T18:59:00Z', source: 'Y', title: 'Equities down after hot CPI', tier: 2, why: 'Hot inflation pushes equities lower and lifts the dollar.', impact: { EQUITIES: -1, USD: 1 } },
    { t: '2026-11-25T12:00:00Z', source: 'R', title: 'Fed speaker', tier: 1, why: 'A hawkish Fed speaker.', impact: {} },
    { t: '2026-11-25T11:00:00Z', source: 'R', title: 'Dup', tier: 1, why: 'A hawkish Fed speaker.', impact: {} },
    { t: '2026-11-25T10:00:00Z', source: 'R', title: 'Minor', tier: 3, why: 'x' },
    { t: '2026-11-24T10:00:00Z', source: 'R', title: 'Old', tier: 1, why: 'old' }] };
  const it = wireItems(news, Date.parse('2026-11-25T06:00:00Z'));
  assert.deepEqual(it.map(x => x.title), ['Fed speaker', 'Equities down after hot CPI']);
  assert.deepEqual(it[1].impact, [['EQUITIES', -1], ['USD', 1]]);
  assert.equal(wireText(it), 'What drove it, from the news wire. A hawkish Fed speaker. Hot inflation pushes equities lower and lifts the dollar.');
  assert.equal(wireText([]), '');
});

test('the curve: spread, weekly change, percentile and the 2-year; an old print says its day', () => {
  const rb = { tenors: [{ k: '2y', level: 4.63, chg5d: -17 }], slopes: [{ k: '2s10s', bp: 29, asOf: '2026-11-23', ageDays: 2, chg5d: 2, pct1y: 8 }] };
  assert.equal(curveText(rb), "The Treasury curve at the latest published close, Monday's: the two-to-ten year spread is 29 basis points, steeper by 2 over the week. That is the 8th percentile of the past year. The two-year yield is 4.63 percent, down 17 basis points on the week.");
  assert.equal(curveText({}), '');
});
test('the curve with the core\'s answer: its figures, its dates and the window its percentile is in, whatever the chart feed says; the credit line in the stress scene', () => {
  const core = { us: { slope: 16, slopeDate: '2026-12-21', slopeC5: 2, slopePct: 5, slopeN: 85 }, ccys: { USD: { y2: 4.85, y2Date: '2026-12-22', y2C5: 18 } } };
  const rb = { core, tenors: [{ k: '2y', level: 4.63, chg5d: -17 }], slopes: [{ k: '2s10s', bp: 29, asOf: '2026-11-23', chg5d: 2, pct1y: 8 }] };
  assert.equal(curveText(rb), 'The Treasury curve: the two-to-ten year spread is 16 basis points on 21 December, steeper by 2 over five sessions. That is the 5th percentile of the last 85 sessions. The two-year yield is 4.85 percent on 22 December, up 18 basis points over five sessions.');
  assert.deepEqual(curveFacts(rb).map(f => [f.key, f.value, f.date, curveText(rb).includes(f.cue)]), [['2s10s', 16, '2026-12-21', true], ['2y', 4.85, '2026-12-22', true]]);
  assert.equal(curveText({ ...rb, core: { us: null } }), '', 'no core slope: nothing is said from the chart feed');
  const hy = { rows: [{ id: 'BAMLH0A0HYM2', label: 'US high yield', oas: 357, asOf: '2026-12-21', chg20d: -6, pctile1y: 93 }], stressFloorBp: 450 }, d = stressData(hy, null, null);
  assert.equal(stressText(d), "US high-yield credit spread, as of 21 December: 357 basis points, the 93rd percentile of the past year, 6 basis points tighter over 20 sessions; the desk's stress line is 450 basis points.");
  assert.ok(stressText(d).includes(stressFacts(d)[0].cue));
});

test('the desk\'s reading: only the desk is said; the bias engine is not read or named (2026-12-22, one bias)', async () => {
  const P = await import('./broadcastPanels.js'); assert.equal(P.biasCalls, undefined); assert.equal(P.engineAgreement, undefined);
  const c = [{ key: 'USDCAD', dir: 'up', strength: 3, driver: '' }, { key: 'GOLD', dir: 'dn', strength: 2, driver: 'Real yield' }];
  assert.equal(biasText(c), biasText(c, null, 'desk'), 'the default source is the desk');
  assert.equal(biasText(c, null, 'v1'), '', 'one voice: the engine is never said as the reading');
  const t = biasText(c, null, 'desk', { agrees: 1, total: 2 });   // an old caller's agreement argument is ignored
  assert.equal(biasText(c, null, 'desk'), "The desk's reading, from this morning's desk run, which is untested. The desk run's reading is negative on gold; positive on the US dollar against the Canadian dollar. A reading, not a call. Two markets have a reading; the rest are neutral.");
  assert.match(t, /Two markets have a reading; the rest are neutral\.$/); assert.doesNotMatch(t, /engine/);
  // Helix review 0.1: never long/short words, never "favours", never the nightly scoring line in a public script
  for (const x of [t, biasText(c, null, 'desk')]) assert.doesNotMatch(x, /(short|long|favou?rs?|scored)/i);
  assert.equal(biasText([]), '');
});

test("the desk: today's run only; its calls with the owner's markets first; its view spoken with the untested label", async () => {
  const { deskToday, deskCalls, deskViewText, verdictOf } = await import('./broadcastPanels.js');
  const dr = { date: '2026-11-25', label: 'context, untested', head: { book: { headline: 'Risk-off with the dollar as the only haven', global: { tone: 'risk_off' },
    currencies: { USD: { bias: 2 }, EUR: { bias: -1 }, JPY: { bias: 0 } },
    instruments: { EURGBP: { rating: 'LONG', conviction: 'high', why: 'x' }, GOLD: { rating: 'SHORT', conviction: 'medium', why: 'Real yields up, dollar bid. More.' }, NQ: { rating: 'FLAT' } } } } };
  // the session update (London open) is applied: NQ goes long, gold goes flat; an update for another day is ignored
  const upd = { date: '2026-11-25', slots: { london: { at: '2026-11-25T08:06:00Z' } }, live: { NQ: { rating: 'LONG', size: 0.3, from: 'london', was: 'FLAT', why: 'Gap held.' }, GOLD: { rating: 'FLAT', size: 0, from: 'london', was: 'SHORT' }, EURGBP: { rating: 'LONG', from: 'book' } } };
  assert.deepEqual(deskCalls(dr, upd).map(c => [c.key, c.dir, !!c.update]), [['NQ', 'up', true], ['EURGBP', 'up', false]]);
  assert.deepEqual(deskCalls(dr, { ...upd, date: '2026-11-24' }).map(c => c.key), ['GOLD', 'EURGBP']);
  assert.equal(deskToday(dr, Date.parse('2026-11-26T08:00:00Z')), null, "yesterday's run is not today's");
  assert.ok(deskToday(dr, Date.parse('2026-11-25T08:00:00Z')));
  assert.deepEqual(deskCalls(dr).map(c => [c.key, c.dir, c.why]), [['GOLD', 'dn', 'Real yields up, dollar bid.'], ['EURGBP', 'up', 'x']]);
  assert.equal(deskViewText(dr), "The desk's view, from this morning's desk run. Risk-off with the dollar as the only haven. On currencies its reading is positive on the dollar; negative on the euro. That is the desk run, untested: a reading, not a call.");
  assert.doesNotMatch(deskViewText(dr), /favou?rs|(long|short)/i);
  assert.equal(verdictOf('dn', { open: 100, last: 98, moveU: -1 }), 'with'); assert.equal(verdictOf('up', { open: 100, last: 98, moveU: -1 }), 'against'); assert.equal(verdictOf('up', { open: 100, last: 100.1, moveU: 0.1 }), 'flat');
});

test('options skew: dropped when the pull is old; the biggest leans first; stocks and currencies said apart', async () => {
  const { skewData, skewText } = await import('./broadcastPanels.js');
  const j = { asOf: '2026-11-25T21:14:23Z', ageH: 0.1, rows: [{ id: 'JPY', label: 'Japanese yen (6J)', rr: 2.17, atm: 6.42, lean: 'paying for JPY strength' }, { id: 'NQ', label: 'Nasdaq 100 (NQ)', rr: -9.88, atm: 32.6, lean: 'paying for downside' }, { id: 'ES', label: 'S&P 500 (ES)', rr: -8.05, atm: 24.3, lean: 'paying for downside' }, { id: 'EUR', label: 'Euro', rr: null, atm: 5 }] };
  assert.equal(skewData({ ...j, ageH: 506.8 }), null, 'a three-week-old pull is not shown');
  const d = skewData(j); assert.deepEqual(d.rows.map(r => r.id), ['NQ', 'ES', 'JPY']);
  assert.equal(skewText(d), 'Options skew: where the hedging money leans. In stocks, traders are paying up for downside protection: Nasdaq 9.9 vol points and S&P 8.1 vol points. In currencies the biggest leans are JPY strength.');
});

test('the bias against the day: from 07:00, judged against a quarter of the usual move, changes listed', () => {
  const from = Date.parse('2026-11-25T07:00:00Z'), bar = (k, o, c) => ({ t: from + k * 9e5, o, h: Math.max(o, c) + 0.1, l: Math.min(o, c) - 0.1, c });
  const bars = [{ t: from - 9e5, o: 9, h: 9, l: 9, c: 9 }, bar(0, 100, 100.5), bar(1, 100.5, 99), bar(2, 99, 98)];
  const call = { key: 'GOLD', dir: 'dn', strength: 4 };
  const d = biasDay(call, bars, 2, { calls: { v2: [['issue', 'BEARISH'], ['07:00', 'BEARISH'], ['12:00', 'NEUTRAL'], ['15:00', 'BEARISH']] } }, from);
  assert.equal(d.open, 100); assert.equal(d.last, 98); assert.equal(d.moveU, -1); assert.equal(d.verdict, 'with');
  assert.deepEqual(d.changes, [['12:00', 'flat'], ['15:00', 'dn']]);
  const e = biasDay({ key: 'USDJPY', dir: 'up' }, bars, 2, null, from); assert.equal(e.verdict, 'against');
  const f = biasDay({ key: 'EURUSD', dir: 'up' }, [bar(0, 100, 100.1), bar(1, 100.1, 100.2), bar(2, 100.2, 100.3)], 2, null, from); assert.equal(f.verdict, 'flat');
  assert.equal(biasDay(call, bars.slice(0, 2), 2, null, from), null, 'too few bars since 07:00');
  const t = biasDayText([{ ...d, changes: [['08:06', 'dn']], ev: 'agrees' }, { ...e, ev: 'disagrees' }, { ...f, ev: 'no read' }]);
  assert.match(t, /^The desk's calls against the day, from seven this morning\. The desk run: one of three went the called way, one against, and one barely moved\./);
  assert.doesNotMatch(t, /engine/);
  assert.doesNotMatch(t, /Bias Engine V1|engine against the day/);
  assert.match(t, /Best: gold, called lower, fell 1\.0 times its usual move\./);
  assert.match(t, /One of the calls changed at a session update\./);
});

test('market tone with no stress flag on is said as prices moving, not stress (7 Dec 2026)', () => {
  const t = toneText(toneData({ tape: { score: -0.57, label: 'risk-off', legs: { equities: -1.9, havens: 0.02, commodityFx: 0.21, gold: -0.81 } }, ccy: [] }, { flags: [{ label: 'VIX elevated', on: false }], total: 6 }, null, CORE_RISK('neutral', 0)));
  assert.equal(t, "Market tone. Core risk state: neutral, score 0.00 on a scale of minus 2 to plus 2 (closes of 21 December). Today so far equities are down 1.9 typical moves and gold is down 0.8 typical moves, measured since the open. None of the six stress flags is on, so today's moves are prices moving, not stress building.");
});

test('22 Dec 2026: a risk-off live tape never becomes the tone; the word is the core\'s, and with no core answer no risk word is said', () => {
  const ml = { tape: { score: -0.4, label: 'risk-off', legs: { equities: -0.2, havens: 0.7, commodityFx: -0.1, gold: -0.6 } }, ccy: [] }, fl = { flags: [{ label: 'VIX elevated', on: false }], total: 6 };
  const d = toneData(ml, fl, null, CORE_RISK('neutral', 0)), t = toneText(d);
  assert.doesNotMatch(t, /risk-off|risk-on|led by/i, t);
  assert.match(t, /^Market tone\. Core risk state: neutral, .*\(closes of 21 December\)\. Today so far the haven currencies are up 0\.7 typical moves and gold is down 0\.6 typical moves/);
  const none = toneText(toneData(ml, fl, null, null));
  assert.doesNotMatch(none, /risk-off|risk-on|neutral/i, none);
  assert.match(none, /The core risk state is not available\. Today so far/);
  // a withheld core direction (a failed quality check) says no word either
  assert.doesNotMatch(toneText(toneData(ml, fl, null, CORE_RISK(null, null))), /risk-off|risk-on|neutral/i);
});

// /api/moved-why's movers, cut to what the panel reads (the 22 Dec session)
const MW = { at: '2026-12-22T23:25:00Z', movers: [
  { id: 'WTI', label: 'WTI crude', group: 'energy', unit: 'pct', move: 3.331, z: 0.95, causes: [
    { kind: 'news', time: '01:05', timing: 'earlier in the session', text: 'WTI holds losses near $81.50 despite Middle East shipping attacks (FXStreet, tier 2)', react: -0.237, noReact: true, against: false },
    { kind: 'news', time: '13:38', timing: 'later in the session', text: 'Oil prices jump more than 3% on escalating Middle East attacks - Reuters (Finnhub/Reuters, tier 1)', react: 0.544, noReact: false, against: false },
    { kind: 'news', time: '09:14', timing: 'earlier in the session', text: 'UKMTO says tanker hit off Iraq on Monday, Iraq says oil tanker struck by projectile - Reuters (Finnhub/Reuters, tier 1)', react: 0.364, noReact: false, against: false }] },
  { id: 'GOLD', label: 'Gold', group: 'metal', unit: 'pct', move: -0.86, z: -0.6, causes: [
    { kind: 'news', time: '06:10', timing: 'earlier in the session', text: 'Gold at three-week low; softness tied to waiting on US PCE inflation data (FXStreet, tier 2)', react: -0.1, noReact: false, against: false },
    { kind: 'news', time: '07:30', timing: 'at the move', text: 'Gold rallies as dollar eases (FXStreet, tier 2)', react: 0.2, noReact: false, against: true }] },
  { id: 'US10Y', label: 'US 10-year', group: 'yield', unit: 'bp', move: 4, causes: [{ kind: 'news', time: '14:00', text: 'Treasury auction result (Reuters, tier 1)', react: 1 }] }] };
test('HEADLINES IN THE WINDOW: fed from moved-why, the no-reaction and against items skipped, a headline that asserts a cause skipped, timing said, no cause', () => {
  const w = windowItems(MW);
  assert.deepEqual(w.items.map(x => [x.key, x.time]), [['WTI', '09:14']], 'the no-reaction item and the "jump on attacks" headline are skipped; gold has nothing left');
  assert.deepEqual(w.skipped, { noReact: 1, against: 1, cause: 2, unsafe: 0 });
  const t = windowText(w);
  assert.match(t, /^Headlines in the window\. These are what printed around the session's largest moves, a record of timing, not a tested cause\./);
  assert.match(t, /At 09:14 London, the wire carried: UKMTO says tanker hit off Iraq on Monday, Iraq says oil tanker struck by projectile\. In the 30 minutes after, WTI crude moved up 0\.36 percent\. On the session WTI crude is up 3\.3 percent\./);
  assert.doesNotMatch(t, /What drove it|pressure|tied to|jump more than/i);
  assert.equal(windowText(windowItems({ movers: [] })), ''); assert.equal(windowText(windowItems(null)), '');
  // the panel's own filter: the story's causal check plus the wire's verbs
  for (const h of ['Rising Saudi exports and Red Sea shipping attacks pressure crude lower', 'Gold at three-week low; softness tied to waiting on US PCE inflation data', 'Wider Japanese trade deficit from energy costs weighs on the yen', 'BOJ hike drives yen rebound; dollar slips from 21-month high', 'Stocks slide as AI sentiment falters again, Middle East attacks push up oil prices', 'Hot CPI lifts the dollar']) assert.equal(headlineClaims(h), 'cause', h);
  for (const h of ['UKMTO says tanker hit off Iraq on Monday', 'Japanese core CPI indicators released', 'Fed holds rates at 4.125 percent', 'ECB publishes account of December meeting']) assert.equal(headlineClaims(h), null, h);
});
test('market tone (old signature): the flags that are on, strongest and weakest currency, still read without a tape', () => {
  const d = toneData(null, { total: 6, flags: [{ label: 'VIX elevated', on: true }] }, null, null);
  assert.equal(toneText(d), 'Market tone. One of six stress flags is on: VIX elevated.');
});

test('the news wire says the measured move of the market each story touched, once per market (7 Dec 2026)', () => {
  const items = [{ why: 'The BoJ raised rates to 1.5 percent in a surprise.', impact: [['JPY', 1]] }, { title: 'Tanker strikes in the Gulf', impact: [['OIL', 1]] }, { title: 'Yen follow-through', impact: [['JPY', 1]] }];
  const t = wireText(items, [{ key: 'USDJPY', oc: -0.62, ratio: -1.4 }, { key: 'BRENT', oc: 0.1, ratio: 0.2 }]);
  assert.match(t, /The BoJ raised rates to 1\.5 percent in a surprise\. \S.* is down 0\.62 percent so far, 1\.4 times its usual move\./);
  assert.doesNotMatch(t, /Brent/i, 'a move under half its usual is not said');
  assert.equal((t.match(/0\.62 percent/g) ?? []).length, 1, 'once per market');
  assert.equal(wireText(items), 'What drove it, from the news wire. The BoJ raised rates to 1.5 percent in a surprise. Tanker strikes in the Gulf. Yen follow-through.');
});
