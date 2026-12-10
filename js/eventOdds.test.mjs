// node js/eventOdds.test.mjs
import assert from 'node:assert/strict';
import { seriesFor, midOf, survival, sAt, quantileX, ladderBuckets, tailOdds, decisionKey, summarize, calNum, preLine, postLine, ODDS_SERIES } from './eventOdds.js';

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);

// series lookup by calendar row
assert.equal(seriesFor({ country: 'US', event: 'CPI m/m' }).series, 'KXCPI');
assert.equal(seriesFor({ country: 'US', event: 'Core CPI m/m' }).series, 'KXCPICORE');
assert.equal(seriesFor({ country: 'CA', event: 'CPI y/y' }).series, 'KXCANCPIYOY');
assert.equal(seriesFor({ country: 'GB', event: 'CPI y/y' }), null, 'no UK market: null');
assert.equal(seriesFor({ country: 'US', event: 'Federal Funds Rate' }).decision, true);
assert.equal(new Set(ODDS_SERIES.map(s => s.series)).size, ODDS_SERIES.length, 'one row per series');

// mids
assert.equal(midOf('0.74', '0.77'), 0.755);
assert.equal(midOf('0.00', '1.00'), 0.5, 'empty book still has a mid, but summarize marks it thin by spread');
assert.equal(midOf(null, '0.2'), null);
assert.equal(midOf('0.5', '0.4'), null, 'crossed book: no mid');

// survival: monotone, and greater_or_equal shifted by the tick
const s1 = survival([{ k: 0.1, p: 0.6 }, { k: 0.0, p: 0.8 }, { k: 0.2, p: 0.65 }]);
assert.deepEqual(s1.map(p => p.x), [0, 0.1, 0.2]);
assert.ok(s1[1].s >= s1[2].s && s1[0].s >= s1[1].s, 'monotone after pooling');
near(s1[1].s, 0.625, 1e-9, 'violators pooled to their mean');
assert.equal(survival([{ k: 200, p: 0.5 }], 'greater_or_equal', 5)[0].x, 195);

// interpolation and quantiles
const s2 = survival([{ k: -0.2, p: 0.95 }, { k: -0.1, p: 0.75 }, { k: 0.0, p: 0.4 }, { k: 0.1, p: 0.1 }, { k: 0.2, p: 0.02 }]);
near(sAt(s2, -0.05), 0.575, 1e-9, 'linear between strikes');
near(quantileX(s2, 0.5), -0.0286, 1e-3, 'middle where S = 0.5');
assert.equal(sAt(s2, 5), 0.02, 'beyond the ladder holds the end value');

// buckets sum to one; a one-tick bucket is a single value
const b = ladderBuckets(s2, 0.1);
near(b.reduce((a, x) => a + x.p, 0), 1, 1e-6, 'buckets sum to 1');
assert.equal(b.find(x => x.lo === -0.1 && x.hi === 0).value, 0, '(-0.1, 0] is the print 0.0');

// tails: a print of -0.1 against this ladder: P(X <= -0.1) = 1 - 0.75 = 0.25 (low side); 0.2 -> P(X >= 0.2) = S(0.1) = 0.1
assert.deepEqual(tailOdds(s2, -0.1, 0.1), { side: 'low', p: 0.25 });
assert.deepEqual(tailOdds(s2, 0.2, 0.1), { side: 'high', p: 0.1 });

// decisions
assert.equal(decisionKey('Fed maintains rate'), 'hold');
assert.equal(decisionKey('Hike >25bps'), 'hikeBig');
assert.equal(decisionKey('Hike 1-25bps'), 'hike25');
assert.equal(decisionKey('Cut more than 25bps'), 'cutBig');
const fed = summarize([
  { label: 'Fed maintains rate', bid: '0.05', ask: '0.07', volume: 4000, result: 'no' },
  { label: 'Hike 25bps', bid: '0.91', ask: '0.93', volume: 9000, result: 'yes' },
  { label: 'Cut 25bps', bid: '0.01', ask: '0.02', volume: 500, result: 'no' },
], seriesFor({ country: 'US', event: 'Federal Funds Rate' }));
assert.equal(fed.kind, 'decision'); assert.equal(fed.liquid, true);
assert.equal(fed.favourite.key, 'hike25'); assert.equal(fed.delivered.key, 'hike25');
assert.match(postLine(fed, 'the Fed'), /93 percent on a quarter-point hike, so the decision itself was no surprise/);
assert.match(preLine(fed, 'the Fed'), /a quarter-point hike from the Fed is 93 percent likely/);

// a CPI ladder, end to end
const cfg = seriesFor({ country: 'US', event: 'CPI m/m' });
const L = [[-0.2, '0.94', '0.96'], [-0.1, '0.73', '0.77'], [0.0, '0.38', '0.42'], [0.1, '0.09', '0.11'], [0.2, '0.01', '0.03']]
  .map(([k, bid, ask]) => ({ strike: k, strikeType: 'greater', bid, ask, volume: 3000 }));
const pre = summarize(L, cfg, { consensus: 0.0 });
assert.equal(pre.kind, 'ladder'); assert.equal(pre.liquid, true);
near(pre.pAboveConsensus, 0.4, 1e-9, 'P(above consensus) = S(0)');
assert.match(preLine(pre, 'US CPI'), /middle of the range for US CPI at minus 0\.0\d* percent, with an 80 percent chance it lands between minus 0\.\d+ percent and 0\.\d+ percent/);
const post = summarize(L, cfg, { actual: -0.1 });
assert.deepEqual(post.tail, { side: 'low', p: 0.25 });
assert.match(postLine(post, 'US CPI'), /a print this low or lower for US CPI had about a 1 in 4 chance/);
assert.match(postLine(summarize(L, cfg, { actual: 0.0 }), 'US CPI'), /close to what was expected/);
// thin market: never spoken
const thin = summarize(L.map(m => ({ ...m, volume: 10 })), cfg, { actual: -0.1 });
assert.equal(thin.liquid, false); assert.equal(postLine(thin, 'US CPI'), null); assert.equal(preLine(thin, 'US CPI'), null);
// payrolls: the contract counts jobs, the calendar thousands
const nfp = summarize([[50000, '0.58', '0.62'], [75000, '0.46', '0.50'], [100000, '0.30', '0.34']].map(([k, bid, ask]) => ({ strike: k, strikeType: 'greater', bid, ask, volume: 5000 })),
  seriesFor({ country: 'US', event: 'Non-Farm Employment Change' }), { actual: calNum('140K') });
assert.equal(nfp.actual, 140); assert.equal(nfp.tail.side, 'high'); near(nfp.tail.p, 0.32, 1e-9, 'above the top strike holds its value');

// calendar numbers
assert.equal(calNum('0.2%'), 0.2); assert.equal(calNum('-12.5K'), -12.5); assert.equal(calNum('1.2M'), 1200); assert.equal(calNum(''), null); assert.equal(calNum(4.25), 4.25);

console.log('eventOdds: ok');

// one line per release minute
{
  const { pickOddsLine, countryOf } = await import('./eventOdds.js');
  const dec = { odds: { liquid: true, kind: 'decision' }, say: { post: 'DEC' } };
  const a = { odds: { liquid: true, kind: 'ladder', tail: { p: 0.6 } }, say: { post: 'A' } };
  const b = { odds: { liquid: true, kind: 'ladder', tail: { p: 0.1 } }, say: { post: 'B' } };
  const thin = { odds: { liquid: false, kind: 'ladder', tail: { p: 0.01 } }, say: { post: 'THIN' } };
  assert.equal(pickOddsLine([a, b, thin, dec]), 'DEC');
  assert.equal(pickOddsLine([a, b, thin, dec], { skipDecision: true }), 'B', 'most surprising liquid print');
  assert.equal(pickOddsLine([thin]), null);
  assert.equal(countryOf('usd'), 'US'); assert.equal(countryOf('XXX'), null);
  console.log('eventOdds pick: ok');
}
{
  const { deskOddsText } = await import('./eventOdds.js');
  assert.equal(deskOddsText({ kind: 'ladder', liquid: true, tick: 0.1, unit: '%', middle: -0.146, range80: [-0.269, -0.017], tail: { side: 'low', p: 0.73 } }), 'middle -0.15, 80% range -0.3 to 0.0; a print this low or lower: 73%');
  assert.match(deskOddsText({ kind: 'decision', liquid: false, buckets: [{ key: 'hike25', p: 0.97 }, { key: 'hold', p: 0.03 }], delivered: { key: 'hike25', p: 0.97 } }), /^a quarter-point hike 97%, no change 3%; delivered: a quarter-point hike \(97%\) \(thin market, low weight\)$/);
  console.log('eventOdds desk: ok');
}
{
  const { oddsBars, summarize, seriesFor } = await import('./eventOdds.js');
  const L = [[-0.3, '0.995', '0.999'], [-0.2, '0.94', '0.96'], [-0.1, '0.73', '0.77'], [0.0, '0.38', '0.42'], [0.1, '0.09', '0.11'], [0.2, '0.01', '0.03'], [0.3, '0.001', '0.003']]
    .map(([k, bid, ask]) => ({ strike: k, strikeType: 'greater', bid, ask, volume: 3000 }));
  const bars = oddsBars(summarize(L, seriesFor({ country: 'US', event: 'CPI m/m' }), { actual: -0.1, consensus: 0.0 }));
  assert.equal(bars[0].label, '-0.2%', 'the <1% edge (≤-0.3) is trimmed');
  assert.deepEqual(bars.filter(b => b.printed).map(b => b.label), ['-0.1%']);
  assert.deepEqual(bars.filter(b => b.consensus).map(b => b.label), ['0.0%']);
  const dec = oddsBars({ kind: 'decision', buckets: [{ key: 'hike25', p: 0.97, won: true }, { key: 'hold', p: 0.03, won: false }] });
  assert.deepEqual(dec.map(b => b.label), ['No change', 'Hike 25bp']); assert.equal(dec[1].printed, true);
  console.log('eventOdds bars: ok');
}

{
  const { pickReleased, pickAhead, aheadScript } = await import('./eventOdds.js');
  const ev = [
    { phase: 'released', odds: { liquid: true, kind: 'ladder', tail: { p: 0.3 } }, id: 'a' },
    { phase: 'released', odds: { liquid: true, kind: 'ladder', tail: { p: 0.08 } }, id: 'b' },
    { phase: 'released', odds: { liquid: false, kind: 'ladder', tail: { p: 0.01 } }, id: 'thin' },
    { phase: 'upcoming', odds: { liquid: true, kind: 'ladder', volume: 5000 }, say: { pre: 'The prediction markets put the middle of the range for CPI at 0.3 percent.' }, id: 'u1' },
    { phase: 'upcoming', odds: { liquid: true, kind: 'decision', volume: 2000 }, say: { pre: 'On the prediction markets, no change from the Fed is 95 percent likely.' }, id: 'u2' },
    { phase: 'upcoming', odds: { liquid: true, kind: 'ladder', volume: 9000 }, say: null, id: 'u3' },
  ];
  assert.equal(pickReleased(ev).id, 'b', 'most surprising liquid print; thin never plays');
  assert.equal(pickReleased(ev, e => e.id === 'a').id, 'a');
  assert.equal(pickReleased([...ev, { phase: 'released', odds: { liquid: true, kind: 'decision', delivered: 'hold' }, id: 'd' }]).id, 'd', 'a decision first');
  assert.deepEqual(pickAhead(ev).map(e => e.id), ['u2', 'u1'], 'decision first; no spoken line, no play');
  assert.equal(aheadScript(pickAhead(ev)), 'On the prediction markets, no change from the Fed is 95 percent likely. They put the middle of the range for CPI at 0.3 percent.');
  assert.equal(aheadScript([]), null);
  console.log('eventOdds picks: ok');
}
