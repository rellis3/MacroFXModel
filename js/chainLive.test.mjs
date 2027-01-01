// Synthetic tests for js/chainLive.js. No network, no clock.
//   node js/chainLive.test.mjs
import { marketReading, DOLLAR_BASKET, pctMove, dollarBasketPct, anchorAt, impliedYield, liveYieldMove, buildLiveNodes, mergeLive, officialYieldMove } from './chainLive.js';
import { zonedEpoch, cfdStale, YIELD_LEGS } from './yieldLegs.js';

let failures = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  ' + e : ''}`); if (!c) failures++; };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

console.log('[pctMove / dollar basket]');
{
  ok('pctMove is the percent move against the reference close', near(pctMove(101, 100), 1));
  ok('pctMove refuses a missing or non-positive price', pctMove(null, 100) === null && pctMove(100, 0) === null && pctMove(NaN, 1) === null);
  ok('basket weights are the DXY legs and sum to 92.2', near(DOLLAR_BASKET.reduce((a, b) => a + b.w, 0), 92.2));
  const flat = Object.fromEntries(DOLLAR_BASKET.map(b => [b.node, { price: 1, ref: 1 }]));
  ok('a flat board is a flat dollar', near(dollarBasketPct(flat), 0));
  const eurDown = { ...flat, eurusd: { price: 0.99, ref: 1 } };
  const exp = 57.6 * -Math.log(0.99) * 100 / 92.2;
  ok('EUR/USD -1% alone lifts the dollar by its 62.5% share', near(dollarBasketPct(eurDown), exp, 1e-9) && dollarBasketPct(eurDown) > 0.6 && dollarBasketPct(eurDown) < 0.65, String(dollarBasketPct(eurDown)));
  const jpyUp = { ...flat, usdjpy: { price: 1.01, ref: 1 } };
  ok('USD/JPY +1% lifts it too (the sign is the dollar side)', dollarBasketPct(jpyUp) > 0);
  ok('a missing leg means no basket, not a partial one', dollarBasketPct({ ...flat, gbpusd: null }) === null && dollarBasketPct({ eurusd: flat.eurusd }) === null);
}

console.log('[implied yield: anchor, reference, live]');
{
  // Two official prints; M5 CFD bars Thu -> Mon. The price path is built so every number is known by hand.
  const US_FIX = d => zonedEpoch(d, 15, 30, 'America/New_York');
  const official = [{ date: '2026-10-29', value: 4.00 }, { date: '2026-10-30', value: 4.05 }];
  const fixThu = US_FIX('2026-10-29'), fixFri = US_FIX('2026-10-30');
  const tRef = zonedEpoch('2026-10-30', 17, 0, 'America/New_York');          // Friday 17:00 NY: the daily close
  const now = zonedEpoch('2026-11-02', 10, 0, 'America/New_York');           // Monday 10:00 NY
  const step = 300, bars = [];
  // price: 100.0 up to the Thursday fix, 100.1 to the Friday fix, 100.2 to the Friday close, 100.4 after
  const px = t => (t < fixThu ? 100 : t < fixFri ? 100.1 : t < tRef ? 100.2 : 100.4);
  for (let t = fixThu - 6 * 3600; t <= now; t += step) bars.push({ t, o: px(t), h: px(t), l: px(t), c: px(t) });
  const D = 8;
  const mv = liveYieldMove({ bars, step, official, fix: US_FIX, D, pNow: 99.6, now, tRef });
  ok('a move comes back', mv != null);
  // anchors: Thursday fix price 100.0 -> 4.00 ; Friday fix price 100.1 -> 4.05 (the last bar before each fix)
  const anc = [{ t: fixThu, y: 4.00, p: 100.0 }, { t: fixFri, y: 4.05, p: 100.1 }];
  const yRef = 4.05 - 100 * Math.log(100.2 / 100.1) / D, yNow = 4.05 - 100 * Math.log(99.6 / 100.1) / D;
  ok('the reference is the Friday anchor moved to the 17:00 close', near(mv.ref, yRef, 1e-9), `${mv.ref} vs ${yRef}`);
  ok('now is the same anchor moved to the live price', near(mv.now, yNow, 1e-9), `${mv.now} vs ${yNow}`);
  ok('delta bp is the pure CFD move (the anchor cancels) through the duration', near(mv.deltaBp, -100 * Math.log(99.6 / 100.2) / D * 100, 1e-6), String(mv.deltaBp));
  ok('price down means yield up (positive bp)', mv.deltaBp > 0);
  ok('both ends used the Friday anchor', mv.anchorNow === fixFri && mv.anchorRef === fixFri);
  ok('anchorAt picks the latest anchor at or before the instant', anchorAt(anc, tRef).t === fixFri && anchorAt(anc, fixFri - 1).t === fixThu && anchorAt(anc, fixThu - 1) === null);
  ok('impliedYield at the anchor price is the official yield', near(impliedYield(anc, D, tRef, 100.1), 4.05));
  // a new official print landing between the reference and now moves the live end only
  const official2 = [...official, { date: '2026-11-02', value: 4.20 }];
  const fixMon = US_FIX('2026-11-02');
  const now2 = fixMon + 3600;
  const bars2 = []; for (let t = fixThu - 6 * 3600; t <= now2; t += step) bars2.push({ t, o: px(t), h: px(t), l: px(t), c: px(t) });
  const mv2 = liveYieldMove({ bars: bars2, step, official: official2, fix: US_FIX, D, pNow: 100.4, now: now2, tRef });
  ok('a newer official print re-anchors the live end', mv2.anchorNow === fixMon && mv2.anchorRef === fixFri);
  ok('no usable anchor -> null, not a guess', liveYieldMove({ bars, step, official: [{ date: '2026-01-02', value: 4 }], fix: US_FIX, D, pNow: 100, now, tRef }) === null);
}

console.log('[the live node map]');
{
  const m = (price, ref, extra = {}) => ({ price, ref, asOf: '2026-11-02T14:00:00Z', closed: false, ...extra });
  const markets = { gold: m(2000, 1950), eurusd: m(0.99, 1), usdjpy: m(150, 150), gbpusd: m(1.2, 1.2), usdcad: m(1.4, 1.4), oil: m(80, 80, { closed: true }) };
  const y = (deltaBp, now, ref) => ({ deltaBp, now, ref, asOf: '2026-11-02T14:00:00Z', closed: false });
  const yields = { us2y: y(3, 4.0, 3.97), us10y: y(-6, 4.2, 4.26), us30y: y(-8, 4.5, 4.58), bund10: y(-9, 2.5, 2.59) };
  const nodes = buildLiveNodes({ markets, yields, tipsLast: 1.9 });
  ok('market chips are percent moves with basis live', near(nodes.gold.delta, (2000 / 1950 - 1) * 100) && nodes.gold.basis === 'live' && nodes.gold.last === 2000);
  ok('the closed flag is carried', nodes.oil.closed === true && nodes.gold.closed === false);
  ok('yields are implied bp', nodes.us10y.delta === -6 && nodes.us10y.basis === 'implied' && nodes.us2y.delta === 3);
  ok('real yield = the 10Y implied move, breakevens flat, and says so', nodes.real.delta === -6 && /breakevens assumed flat/.test(nodes.real.basis) && near(nodes.real.last, 1.9 - 0.06));
  ok('Bund gap = Bund implied - UST implied, in bp', near(nodes.bundgap.delta, -9 - -6) && near(nodes.bundgap.last, 2.5 - 4.2) && nodes.bundgap.basis === 'implied');
  ok('the dollar is a basket and says so', nodes.dxy && nodes.dxy.basis === 'implied basket' && nodes.dxy.delta > 0);
  ok('nothing else is invented (no breakevens, credit, VIX, funding, gilt or JGB gap)', ['bei', 'hy', 'vix', 'funding', 'giltgap', 'jgbgap', 'ccc', 'move', 'crack', 'smh'].every(k => !(k in nodes)));
  const noBund = buildLiveNodes({ markets, yields: { us10y: yields.us10y } });
  ok('no Bund yield -> no gap (the page keeps its last print)', !('bundgap' in noBund) && 'real' in noBund);
  const noEur = buildLiveNodes({ markets: { ...markets, eurusd: null }, yields });
  ok('a missing FX leg -> no dollar basket', !('dxy' in noEur));
  const noUst = buildLiveNodes({ markets, yields: { bund10: yields.bund10 } });
  ok('no UST 10Y -> no real yield and no gap', !('real' in noUst) && !('bundgap' in noUst));

  console.log('[merge on the page]');
  const prints = { gold: { delta: -3.6, last: 1900, asOf: '2026-10-30' }, bei: { delta: 1, last: 2.3, asOf: '2026-10-30' }, hy: null, real: { delta: -4, last: 1.9, asOf: '2026-10-30' } };
  const merged = mergeLive(nodes, prints);
  ok('a live node replaces the print', merged.gold.basis === 'live' && merged.gold.delta > 0, JSON.stringify(merged.gold));
  ok('a node with no live price keeps its print, tagged last-print', merged.bei.basis === 'last-print' && merged.bei.delta === 1 && merged.bei.asOf === '2026-10-30');
  ok('a null print stays null (no data), not a fake', merged.hy === null);
  ok('the live real yield beats the last-print one', /implied/.test(merged.real.basis));
  ok('with no live data every node is a last print', Object.values(mergeLive({}, prints)).filter(Boolean).every(v => v.basis === 'last-print'));
}

console.log('[marketReading: the weekend anchor]');
{
  // OANDA daily candles open 17:00 New York: the last completed one opened Thu 22:00 UTC and closed Fri 22:00 UTC (winter); the one before opened Wed 22:00
  const T0 = Date.parse('2026-11-12T22:00:00Z') / 1000;                       // Thu 22:00 UTC, the open of the candle that closed Friday
  const d = [{ time: T0 - 86400, close: 100 }, { time: T0, close: 103 }];       // Wed-open candle closed 100 (Thu close); Thu-open candle closed 103 (Fri close)
  const FRI = T0 + 86400, lastM1 = { time: FRI - 60, close: 103.02 };           // Fri 21:59
  const SAT = FRI + 19 * 3600;
  const normal = marketReading(d, [lastM1], { frozen: false, nowS: SAT });
  ok('unfrozen, a shut market reads zero against its own close (the old behaviour, which today.html keeps)', near(pctMove(normal.price, normal.ref), 0.0194, 1e-3) && normal.closed === true && !normal.frozen);
  const fz = marketReading(d, [lastM1], { frozen: true, nowS: SAT });
  ok('frozen, the weekend reads the final session: the close before the last one to the last close', fz.frozen && fz.ref === 100 && fz.price === 103 && near(pctMove(fz.price, fz.ref), 3));
  ok('the window starts at the Thursday close and ends at the Friday close', fz.refOpen + 86400 === T0 && fz.endS === FRI);
  const mid = marketReading(d, [{ time: FRI - 120, close: 103.5 }], { frozen: true, nowS: FRI - 100 });
  ok('frozen but the market is still printing (last minute under 30 min old): normal live reading, so a market that trades on is never frozen', !mid.frozen && mid.closed === false && mid.ref === 103);
  ok('frozen with only one daily candle falls back to the normal reading, never a fake', !marketReading([d[1]], [lastM1], { frozen: true, nowS: SAT }).frozen);
  let threw = false; try { marketReading([], [lastM1], { frozen: true }); } catch { threw = true; }
  ok('no candles throws, as before', threw);
}

console.log('[bond CFD feed stopped: official closes only]');
{
  const fix = YIELD_LEGS.Y_US2.fix, official = [{ date: '2026-12-09', value: 3.50 }, { date: '2026-12-10', value: 3.47 }, { date: '2026-12-11', value: 3.52 }];
  const t = iso => Date.parse(iso) / 1000, fresh = [{ t: t('2026-12-11T19:15:00Z'), c: 100 }], dead = [{ t: t('2026-12-04T21:45:00Z'), c: 100 }];
  ok('cfdStale: bars to the last official date are fresh', cfdStale(official, fresh, 'USB02Y_USD') === null);
  const st = cfdStale(official, dead, 'USB02Y_USD');
  ok('cfdStale: a last bar 5 trading days before the last official date is stale and named', st?.instrument === 'USB02Y_USD' && st.lastBar === '2026-12-04T21:45:00.000Z', JSON.stringify(st));
  ok('cfdStale: no bars at all is stale', cfdStale(official, [], 'USB02Y_USD')?.lastBar === null);
  ok('cfdStale: 3 trading days behind is still allowed', cfdStale([{ date: '2026-12-09', value: 3.5 }], [{ t: t('2026-12-04T21:45:00Z') }], 'X') === null);
  // ref = Thu 2026-12-10 22:00 UTC (the last completed daily close), now = Fri 12-11 23:00 UTC (after the 12-11 fix)
  const tRef = t('2026-12-10T22:00:00Z'), now = t('2026-12-11T23:00:00Z');
  const mv = officialYieldMove({ official, fix, now, tRef, stale: st });
  ok('official move: now = the latest print, ref = the print in force at the reference', mv.now === 3.52 && mv.ref === 3.47 && mv.official === true, JSON.stringify(mv));
  ok('official move: delta is official minus official (two different prints)', near(mv.deltaBp, 5, 1e-9));
  ok('official move: the basis names the stop date', mv.basis === 'official close (bond CFD feed stopped 2026-12-04)');
  const same = officialYieldMove({ official, fix, now: t('2026-12-11T12:00:00Z'), tRef, stale: st });
  ok('official move: the same print at both ends gives no delta (not a measured 0 bp)', same.now === 3.47 && same.deltaBp === null);
  const nodes = buildLiveNodes({ markets: {}, yields: { us2y: mv, us10y: { ...mv, now: 4.1, ref: 4.12, deltaBp: -2 }, bund10: { ...mv, now: 2.6 } } });
  ok('node: the yield carries the official close and the basis, flagged official', nodes.us2y.last === 3.52 && nodes.us2y.official === true && /bond CFD feed stopped/.test(nodes.us2y.basis));
  ok('node: no implied real yield or Bund gap from official prints', !('real' in nodes) && !('bundgap' in nodes));
  const merged = mergeLive(nodes, { us2y: { delta: 5, last: 3.52, asOf: '2026-12-11' } });
  ok('page: an official node shows as a last print (not judged live), with the reason', merged.us2y.basis === 'last-print' && merged.us2y.delta === 5 && /feed stopped/.test(merged.us2y.note));
  ok('page: with no print of its own it keeps the official close, still last-print', merged.us10y.basis === 'last-print' && merged.us10y.last === 4.1);
}

{ // the final session of a shut market: a daily figure of that day is judged beside the prices; an older one stays a last print
  const m = mergeLive({ us2y: { official: true, delta: 15, last: 4.98, asOf: '2026-12-31T20:30:00Z', basis: 'official close' } }, { real: { delta: 11, last: 3.01, asOf: '2026-12-31' }, tp10: { delta: 0, last: 0.9, asOf: '2026-12-24' } }, { session: '2026-12-31' });
  ok('session close judged, older stays last print', m.us2y.basis === 'session close' && m.us2y.delta === 15 && m.real.basis === 'session close' && m.tp10.basis === 'last-print');
  ok('without a shut session nothing changes', mergeLive({}, { real: { delta: 11, asOf: '2026-12-31' } }).real.basis === 'last-print');
}
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
