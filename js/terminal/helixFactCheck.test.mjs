// js/terminal/helixFactCheck.test.mjs: the H.E.L.I.X. FACT CHECK (helixFactCheckCore.js) and how the planner, the record and the podcast respect it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FACT_KINDS, cleanFact, collectFacts, feedFacts, zqWindowBp, coreWindowBp, secondValue, withinTol, checkFact, checkFeeds, checkRecord, mergeFactSummary, isDisputed, dropSentences, podcastDropIds, disputedText } from './helixFactCheckCore.js';
import { headlineCard } from './broadcastHeadline.js';
import { curveFacts, stressFacts } from './broadcastPanels.js';
import { yieldsFacts } from './jarvisYieldsCore.js';
import { ratePathsFacts } from './ratePathsCore.js';
import { planBroadcast } from './broadcastCore.js';
import { dayRecordBody } from './helixRecord.js';
import { buildFactPack } from '../jarvis/helixPodcastCore.js';

const yahoo = (pairs) => pairs.map(([date, value]) => ({ date, value }));
const S = {
  yahoo: {
    'EURUSD=X': yahoo([['2026-11-25', 1.0976], ['2026-11-26', 1.0969], ['2026-11-27', 1.0937]]),
    'GC=F': yahoo([['2026-11-26', 3570.0], ['2026-11-27', 3600.0]]), 'JPY=X': yahoo([['2026-11-26', 159.3], ['2026-11-27', 159.5]]),
    '^TNX': yahoo([['2026-11-25', 4.86]]), '^FVX': yahoo([['2026-11-25', 4.70]]),
  },
  cboe: { VIX: yahoo([['2026-11-25', 26.40]]) },
  fedPath: { ok: true, windows: [{ ref: '2027-03-17', mean: 449.48 }] },
};

test('the kinds carry the tolerances asked for', () => {
  assert.deepEqual(FACT_KINDS.mkt_move.tol, { abs: 0.15, rel: 0.15 });
  assert.equal(FACT_KINDS.us_yield.tol.abs, 0.03);
  assert.equal(FACT_KINDS.vix.tol.abs, 0.3);
  assert.equal(FACT_KINDS.hy_oas.second, null);
  assert.equal(cleanFact({ kind: 'nope', value: 1 }), null);
  assert.equal(cleanFact({ kind: 'vix', value: 'x' }), null);
  assert.deepEqual(cleanFact({ kind: 'vix', key: 'VIX', value: 26.4, date: '2026-11-25', junk: 1 }), { kind: 'vix', key: 'VIX', value: 26.4, date: '2026-11-25' });
});

test('number extraction: the scenes tag what they speak, with cues', () => {
  const rb = { slopes: [{ k: '2s10s', bp: 24, asOf: '2026-11-25' }], tenors: [{ k: '2y', level: 4.61, asOf: '2026-11-25' }] };
  assert.deepEqual(curveFacts(rb).map(f => [f.kind, f.key, f.value, f.cue]), [['us_curve', '2s10s', 24, 'spread is 24 basis points'], ['us_yield', '2y', 4.61, 'two-year yield is 4.61 percent']]);
  assert.deepEqual(stressFacts({ credit: [{ label: 'US high yield', oas: 310, asOf: '2026-11-26' }] }).map(f => [f.kind, f.value]), [['hy_oas', 310]]);
  assert.deepEqual(yieldsFacts({ y10: 4.853, s: 24, asOf: '2026-11-25' }).map(f => [f.kind, f.key, f.value]), [['us_yield', '10y', 4.85], ['us_curve', '2s10s', 24]]);
  assert.deepEqual(ratePathsFacts({ lanes: [{ ccy: 'EUR', totalBp: -20 }, { ccy: 'USD', totalBp: 70 }] }).map(f => [f.kind, f.key, f.value]), [['fed_path', 'USD', 70]]);
  const card = headlineCard({ headline: 'Gold jumps 2.4%', kicker: 'Big day' }, [{ key: 'GOLD', label: 'Gold', d1: 2.41, d1Basis: 'bars', d1AsOf: '2026-11-27' }]);
  assert.deepEqual(card.facts, [{ kind: 'mkt_move', key: 'GOLD', value: 2.41, date: '2026-11-27', from: null, horizon: 'd1', basis: 'close', src: 'the newsletter headline (/api/drill-series, OANDA)' }]);
});

test('collectFacts: spoken only when the cue survives in the final text; the lead mover is an intraday fact', () => {
  const P = { items: [
    { kind: 'headline', head: { facts: [{ kind: 'mkt_move', key: 'GOLD', value: 2.4, date: '2026-11-27' }] }, text: 'The headline: gold jumps 2.4 percent.' },
    { kind: 'lead', lead: { claim: { kind: 'mover_big', key: 'NQ', oc: 1.1, ratio: 2 } }, text: 'The Nasdaq is up.' },
    { kind: 'scene', scene: { facts: [{ kind: 'us_curve', key: '2s10s', value: 24, cue: 'spread is 24 basis points' }, { kind: 'us_yield', key: '2y', value: 4.61, cue: 'two-year yield is 4.61 percent' }] }, text: 'The two-to-ten year spread is 24 basis points.' },
  ] };
  const f = collectFacts(P, 'morning');
  assert.equal(f.length, 4);
  assert.equal(f[1].basis, 'live');
  assert.equal(f.find(x => x.key === '2y').spoken, false);
  assert.equal(f.find(x => x.key === '2s10s').spoken, undefined);
});

test('feedFacts: the newest close-to-close move, FX closes, yields, curve, HY, VIX, the ZQ window and G10 2y', () => {
  const feeds = {
    drill: { dates: ['2026-11-26', '2026-11-27'], series: { eurusd: [1.0969, 1.0935], gold: [3566.3, 3652.3] } },
    rates: { tenors: [{ k: '2y', level: 4.61, asOf: '2026-11-25' }, { k: '10y', level: 4.85, asOf: '2026-11-25' }], slopes: [{ k: '2s10s', bp: 24, asOf: '2026-11-25' }] },
    credit: { rows: [{ label: 'US investment grade', oas: 99 }, { label: 'US high yield', oas: 310, asOf: '2026-11-26' }] },
    vix: [{ date: '2026-11-24', value: 28.3 }, { date: '2026-11-25', value: 26.36 }],
    cbx: { asOf: '2026-11-27T10:00:00Z', banks: { USD: { rungs: [{ month: '202703', rate: 4.37 }, { month: '202704', rate: 4.455 }, { month: '202705', rate: 4.515 }, { month: '202706', rate: 4.57 }] } } },
    fedPath: { ok: true, windows: [{ ref: '2027-03-17', mean: 449.48 }] },
    g10: { rows: [{ ccy: 'USD', short: { tenor: '2y', value: 4.61 } }, { ccy: 'EUR', src: 'ECB', short: { tenor: '2y', value: 3.031, date: '2026-11-26' } }, { ccy: 'GBP', short: { tenor: '5y', value: 4.7 } }] },
  };
  const f = feedFacts(feeds), k = f.map(x => `${x.kind}:${x.key}`);
  assert.deepEqual(k, ['mkt_move:EURUSD', 'mkt_close:EURUSD', 'mkt_move:GOLD', 'us_yield:2y', 'us_yield:10y', 'us_curve:2s10s', 'hy_oas:US', 'vix:VIX', 'fed_path:USD@2027-03-17', 'g10_2y:EUR']);
  assert.ok(Math.abs(f[0].value - (1.0935 / 1.0969 - 1) * 100) < 1e-3);
  assert.ok(Math.abs(f.find(x => x.kind === 'fed_path').value - 448.1) < 0.2, 'day-weighted ZQ over the three months from the meeting');
  assert.equal(zqWindowBp([{ month: '202703', rate: 4.37 }], '2027-03-17'), null, 'a missing month gives no number');
});

test('tolerance per kind: max(abs, rel * |second|)', () => {
  assert.equal(withinTol('mkt_move', 0.6, 0.5).ok, true);      // 0.1 <= 0.15
  assert.equal(withinTol('mkt_move', 0.7, 0.5).ok, false);     // 0.2 > max(0.15, 0.075)
  assert.equal(withinTol('mkt_move', 2.4, 2.0).ok, false);     // 0.4 > max(0.15, 0.3)
  assert.equal(withinTol('mkt_move', 3.0, 2.65).ok, true);     // 0.35 <= 0.3975 (15% relative)
  assert.equal(withinTol('us_yield', 4.85, 4.88).ok, true);
  assert.equal(withinTol('us_yield', 4.85, 4.89).ok, false);
  assert.equal(withinTol('vix', 26.36, 26.6).ok, true);
  assert.equal(withinTol('vix', 26.36, 26.8).ok, false);
  assert.equal(withinTol('fed_path', 448.1, 449.48).ok, true);
});

test('outcomes: agrees, disagrees, single-source, no second source', () => {
  assert.equal(checkFact({ kind: 'mkt_move', key: 'EURUSD', value: -0.31, date: '2026-11-27' }, S).outcome, 'agrees');          // Yahoo -0.292
  const j = checkFact({ kind: 'mkt_move', key: 'USDJPY', value: 0.9, date: '2026-11-27', from: '2026-11-26' }, S);                 // Yahoo +0.1256
  assert.equal(j.outcome, 'disagrees'); assert.match(j.why, /Yahoo JPY=X says 0\.125\d/);
  const g = checkFact({ kind: 'mkt_move', key: 'GOLD', value: 2.41, date: '2026-11-27' }, S);
  assert.equal(g.outcome, 'single-source', 'futures close at another time: reference only'); assert.match(g.why, /reference only: Yahoo GC=F .* says 0.8403/);
  assert.equal(checkFact({ kind: 'mkt_move', key: 'EURUSD', value: -0.31, date: '2026-11-27', from: '2026-11-24' }, S).outcome, 'no second source', 'a holiday on one side: not the same two closes');
  assert.equal(checkFact({ kind: 'us_yield', key: '10y', value: 4.85, date: '2026-11-25' }, S).outcome, 'agrees');
  assert.equal(checkFact({ kind: 'us_yield', key: '2y', value: 4.61, date: '2026-11-25' }, S).outcome, 'single-source');
  assert.equal(checkFact({ kind: 'hy_oas', key: 'US', value: 310 }, S).outcome, 'single-source');
  assert.equal(checkFact({ kind: 'vix', key: 'VIX', value: 26.36, date: '2026-11-25' }, S).outcome, 'agrees');
  assert.equal(checkFact({ kind: 'vix', key: 'VIX', value: 26.36, date: '2026-11-20' }, S).outcome, 'no second source');
  assert.equal(checkFact({ kind: 'mkt_move', key: 'NQ', value: 1.1, basis: 'live' }, S).outcome, 'no second source');
  assert.equal(checkFact({ kind: 'mkt_move', key: 'DE30', value: 1.1, date: '2026-11-27' }, S).outcome, 'single-source');
  assert.equal(checkFact({ kind: 'mkt_close', key: 'EURUSD', value: 1.0935, date: '2026-11-27' }, S).outcome, 'agrees');
  assert.equal(checkFact({ kind: 'fed_path', key: 'USD@2027-03-17', ref: '2027-03-17', value: 448.1 }, S).outcome, 'agrees');
  assert.equal(secondValue({ kind: 'us_yield', key: '10y', date: '2026-11-25' }, { yahoo: { '^TNX': yahoo([['2026-11-25', 48.6]]) } }).value, 4.86, 'an old x10 quote is scaled back');
});

test('checkFeeds and checkRecord: the disputed list, feed tallies, the Fed total taking the feed check, and the summary', () => {
  const feeds = { drill: { dates: ['2026-11-26', '2026-11-27'], series: { usdjpy: [159.3, 160.8], eurusd: [1.0969, 1.0935] } } };
  const pre = checkFeeds(feeds, S, { now: Date.parse('2026-11-27T21:00:00Z') });
  assert.deepEqual(pre.disputed.map(d => `${d.kind}:${d.key}`), ['mkt_move:USDJPY', 'mkt_close:USDJPY']);
  assert.deepEqual(pre.byFeed['oanda-daily'], { checked: 4, disagrees: 2 });
  const rec = { date: '2026-11-27', runs: {
    morning: { facts: [{ kind: 'mkt_move', key: 'USDJPY', value: 0.94, date: '2026-11-27' }, { kind: 'us_yield', key: '10y', value: 4.85, date: '2026-11-25' }, { kind: 'fed_path', key: 'USD', value: 70 }, { kind: 'hy_oas', key: 'US', value: 310, spoken: false }] },
    evening: { headline: { facts: [{ kind: 'mkt_move', key: 'EURUSD', value: -0.31, date: '2026-11-27' }] } },
  } };
  const fedPre = { items: [{ kind: 'fed_path', ref: '2027-03-17', outcome: 'agrees' }], byFeed: { 'zq-fedpath': { checked: 1, disagrees: 0 } } };
  const day = checkRecord(rec, S, { feedCheck: fedPre, now: Date.parse('2026-11-27T22:10:00Z') });
  assert.deepEqual(day.spoken.map(x => `${x.part}:${x.kind}:${x.outcome}`), ['morning:mkt_move:disagrees', 'morning:us_yield:agrees', 'morning:fed_path:agrees', 'evening:mkt_move:agrees']);
  assert.deepEqual(day.counts, { agrees: 3, disagrees: 1, 'single-source': 0, 'no second source': 0 });
  assert.deepEqual(day.disputedFeeds, ['oanda-daily']);
  assert.equal(disputedText(day), '1 number disputed (Market move, close to close USDJPY)');
  const sum = mergeFactSummary(null, day, { now: 0 });
  assert.deepEqual(sum.days['2026-11-27'].feeds['oanda-daily'], { checked: 2, disagrees: 1 });
  assert.deepEqual(sum.days['2026-11-27'].feeds['zq-fedpath'], { checked: 2, disagrees: 0 });
});

test('isDisputed and dropSentences: a market covers its move and close; a slope leg covers the slope; the Fed covers its windows', () => {
  const D = [{ kind: 'mkt_close', key: 'GOLD' }, { kind: 'us_yield', key: '2y' }, { kind: 'fed_path', key: 'USD@2027-03-17' }];
  assert.ok(isDisputed(D, 'mkt_move', 'GOLD')); assert.ok(!isDisputed(D, 'mkt_move', 'NQ'));
  assert.ok(isDisputed(D, 'us_curve', '2s10s')); assert.ok(isDisputed(D, 'fed_path', 'USD')); assert.ok(!isDisputed(D, 'vix', 'VIX'));
  assert.equal(dropSentences('The curve: the spread is 24 basis points. The two-year yield is 4.61 percent. That is all.', ['two-year yield is 4.61 percent']), 'The curve: the spread is 24 basis points. That is all.');
  assert.equal(dropSentences('Only this, 4.61 percent.', ['4.61 percent']), '');
  assert.deepEqual([...podcastDropIds([{ kind: 'vix', key: 'VIX' }, { kind: 'fed_path', key: 'USD@2027-03-17' }])].sort(), ['fed-window', 'm12-USD', 'path-USD', 'vix']);
});

test('PRE-AIR in the planner: a disputed headline is left out, a disputed sentence is dropped, the lead skips a disputed market', () => {
  const now = new Date('2026-11-25T07:05:00Z');
  const hooks = [{ id: 'curve', build: () => ({ title: 'The Treasury curve', view: 'globe', text: 'The Treasury curve: the two-to-ten year spread is 24 basis points. The two-year yield is 4.61 percent.',
    facts: [{ kind: 'us_curve', key: '2s10s', value: 24, cue: 'spread is 24 basis points' }, { kind: 'us_yield', key: '2y', value: 4.61, cue: 'two-year yield is 4.61 percent' }] }) }];
  const headline = { headline: 'Gold jumps 2.4%', kicker: 'BIG DAY', say: 'The headline: Gold jumps 2.4%.', key: 'GOLD', keys: ['GOLD'], facts: [{ kind: 'mkt_move', key: 'GOLD', value: 2.4, date: '2026-11-24' }] };
  const movers = [{ key: 'GOLD', oc: 2.1, ratio: 3.2, tone: 'up' }, { key: 'NQ', oc: 1.4, ratio: 2.4, tone: 'up' }];
  const base = { now, closed: false, movers, rows: movers, headline, extra: {} };
  const P0 = planBroadcast(base, { hooks, mode: 'full' });
  assert.ok(P0.items.some(x => x.kind === 'headline'));
  assert.ok(P0.items.some(x => /4\.61 percent/.test(x.text ?? '')));
  const P1 = planBroadcast({ ...base, factcheck: { disputed: [{ kind: 'mkt_move', key: 'GOLD' }, { kind: 'us_yield', key: '2y' }] } }, { hooks, mode: 'full' });
  assert.ok(!P1.items.some(x => x.kind === 'headline'), 'the disputed headline is not spoken');
  assert.ok(!P1.items.some(x => /4\.61 percent/.test(x.text ?? '')), 'the disputed 2-year is not spoken');
  assert.ok(!P1.items.some(x => /24 basis points/.test(x.text ?? '')), 'its slope (a disputed leg) goes too');
  assert.ok(!P1.lead.some(l => l.key === 'GOLD'), 'the lead skips the disputed market');
  const body = dayRecordBody({ ...base, factcheck: { at: 'x', disputed: [{ kind: 'mkt_move', key: 'GOLD' }] } }, P0, { part: 'morning', now: now.getTime() });
  assert.ok(body.facts.some(f => f.kind === 'us_yield' && f.key === '2y' && f.spoken !== false));
  assert.deepEqual(body.factcheck.disputed, [{ kind: 'mkt_move', key: 'GOLD' }]);
});

test('PRE-AIR in the podcast: a disputed number never enters the fact pack', () => {
  const raw = { fred: { vix: [{ date: '2026-11-25', value: 26.36 }] } }, nowMs = Date.parse('2026-11-25T08:00:00Z');
  const a = buildFactPack({ kind: 'daily', nowMs, raw });
  assert.ok(a.facts.some(f => f.id === 'vix'));
  const b = buildFactPack({ kind: 'daily', nowMs, raw, disputed: [{ kind: 'vix', key: 'VIX' }] });
  assert.ok(!b.facts.some(f => f.id === 'vix'));
  assert.ok(b.missing.some(m => /^vix: dropped \(a second source disputes/.test(m)));
});

test('core brain (2026-12-03): the fed_path primary is the core Fed meeting path, the same 91-day window from each tracker meeting; never the old ZQ rung once a core is passed', () => {
  // production, 2026-12-02 (/api/core/cb-pricing USD meetings: rate after each FOMC)
  const meetings = [{ date: '2026-12-09', rate: 4.157, stepBp: 28.2 }, { date: '2027-01-27', rate: 4.335, stepBp: 17.8 }, { date: '2027-03-17', rate: 4.523, stepBp: 18.8 }, { date: '2027-04-28', rate: 4.605, stepBp: 8.2 },
    { date: '2027-06-09', rate: 4.705, stepBp: 10 }, { date: '2027-07-28', rate: 4.735, stepBp: 3 }];
  // 2027-03-17 window: 1 day at 4.335 (the decision takes effect the next day), 42 days at 4.523, 42 at 4.605, 6 at 4.705
  const want = Math.round(((4.335 + 42 * 4.523 + 42 * 4.605 + 6 * 4.705) / 91) * 1000) / 10;
  assert.equal(coreWindowBp(meetings, '2027-03-17'), want);
  assert.equal(coreWindowBp(meetings, '2026-12-01', 10), Math.round(((9 * (4.157 - 0.282) + 4.157) / 10) * 1000) / 10, 'before the first meeting: its rate less its step');
  assert.equal(coreWindowBp(meetings, '2027-06-16'), null, 'the path stops before the window ends: no number');
  const cbx = { asOf: '2026-11-27T10:00:00Z', banks: { USD: { rungs: [{ month: '202703', rate: 4.37 }, { month: '202704', rate: 4.455 }, { month: '202705', rate: 4.515 }, { month: '202706', rate: 4.57 }] } } };
  const fedPath = { ok: true, windows: [{ ref: '2027-03-17', mean: 455.98 }] };
  const core = { ok: true, asOf: '2026-12-02T17:30:05Z', data: { banks: { USD: { status: 'priced', source: { asOf: '2026-12-02T17:30:05Z' }, meetings } } } };
  const f = feedFacts({ cbx, core, fedPath }).filter(x => x.kind === 'fed_path');
  assert.deepEqual(f.map(x => [x.key, x.value, x.date]), [['USD@2027-03-17', want, '2026-12-02']]);
  assert.match(f[0].src, /core\/cb-pricing/);
  assert.deepEqual(feedFacts({ cbx, core: { data: { banks: {} } }, fedPath }).filter(x => x.kind === 'fed_path'), [], 'core down: no Fed fact, not the old rung');
  assert.match(FACT_KINDS.fed_path.primary, /core\/cb-pricing/); assert.match(FACT_KINDS.fed_path.second, /Atlanta Fed/);
});

// CORE BRAIN quality gate (2026-12-04): a fact whose core item is withheld is not spoken; a pass or warn, or no verdict, changes nothing
{
  const { checkFact: cf, coreWithheld } = await import('./helixFactCheckCore.js');
  const f = { kind: 'vix', key: 'VIX', value: 18.4, date: '2026-12-03', horizon: 'level' };
  const S = { cboe: { VIX: [{ date: '2026-12-03', value: 18.4 }] } };
  if (cf(f, S).outcome !== 'agrees') throw new Error('core gate: no verdict should change nothing');
  if (cf(f, { ...S, core: { 'macro-series': { vix: 'warn' } } }).outcome !== 'agrees') throw new Error('core gate: warn should change nothing');
  const g = cf(f, { ...S, core: { 'macro-series': { vix: 'fail' } } });
  if (g.outcome !== 'disagrees' || !/core withholds macro-series vix/.test(g.why)) throw new Error('core gate: a withheld item must not be spoken');
  if (coreWithheld({ kind: 'us_yield', key: '10y' }, { 'macro-series': { us10y: 'fail' } }) !== 'macro-series us10y') throw new Error('core gate: yield mapping');
  if (coreWithheld({ kind: 'mkt_move', key: 'EURUSD' }, { 'macro-series': { vix: 'fail' } }) !== null) throw new Error('core gate: market moves have no core item');
  console.log('  ok  core quality gate: a withheld core item is not spoken');
}
