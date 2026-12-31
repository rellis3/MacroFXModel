// Currency strength (σ): the maths (ccyStrengthCore.js), the feed's two-layer cache (deskBoardRoutes.js makeStrengthFeed) and the board (terminal/ccyStrengthView.js).
//   node js/ccyStrengthCore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { CCYS, PAIRS, HORIZONS, priceAt, normalMoves, weekdayBars, fitStrength, buildStrength, describeStrength } from './ccyStrengthCore.js';
import { makeStrengthFeed } from './deskBoardRoutes.js';
import { boardHtml, geometry, stampHtml } from './terminal/ccyStrengthView.js';
import { fromCore } from './terminal/ccyStrengthRead.js';
import { coreStore as coreStrength } from './core/ccyStrength.js';

const H = 3600e3;
const NOW = Date.parse('2026-11-12T14:37:00Z');

// bars for every pair from a "true" strength vector: log price of base_quote = strength(base) - strength(quote), scaled by a pair's own size
function barsFrom(truth, { now = NOW, vol = 0.0004 } = {}) {
  const out = {};
  for (const pair of PAIRS) {
    const [b, q] = pair.split('_'), size = pair.includes('JPY') ? 3 : 1, mk = (step, n, mult) => Array.from({ length: n }, (_, i) => {
      const t = now - (n - i) * step; const ago = (now - t) / H;                   // hours before now
      // a slow random-looking walk (deterministic) plus the trend that makes today's move: strength builds linearly over the last 24h
      const trend = ((truth[b] ?? 0) - (truth[q] ?? 0)) * vol * 12 * Math.max(0, 1 - ago / 24) * mult;
      const wob = vol * 0.5 * Math.sin(i * 1.7 + pair.length) * mult;
      return { t, c: 1.1 * size * Math.exp(trend + wob) };
    });
    out[pair] = { m5: mk(300e3, 100, 1), h1: mk(H, 600, 1.5), d: mk(24 * H, 260, 4) };
  }
  return out;
}

test('priceAt takes the close of the last finished bar and refuses a stale one', () => {
  const bars = [{ t: 0, c: 1 }, { t: H, c: 2 }, { t: 2 * H, c: 3 }];
  assert.equal(priceAt(bars, H, 2 * H), 2, 'at 02:00 the bar that opened 01:00 has just closed');
  assert.equal(priceAt(bars, H, 2.5 * H), 2);
  assert.equal(priceAt(bars, H, 3 * H), 3);
  assert.equal(priceAt(bars, H, -1), null);
  assert.equal(priceAt(bars, H, 40 * H), null, 'nothing within a few bars: say nothing');
});

test('the fit recovers a known strength vector, sums to zero and keeps the order', () => {
  const truth = { USD: 1.2, EUR: -0.4, GBP: 0.1, JPY: -1.6, CHF: 0.3, CAD: 0.5, AUD: -0.2, NZD: 0.1 };
  const mean = Object.values(truth).reduce((a, b) => a + b, 0) / 8;
  const obs = PAIRS.map(p => { const [b, q] = p.split('_'); return { base: b, quote: q, raw: ((truth[b] - mean) - (truth[q] - mean)) * 0.001, sigma: 0.001 * (p.includes('JPY') ? 1.4 : 1) }; });
  const f = fitStrength(obs), by = Object.fromEntries(f.scores.map(s => [s.ccy, s.score]));
  assert.ok(Math.abs(f.scores.reduce((a, s) => a + s.score, 0)) < 0.05, 'sums to zero');
  const order = k => Object.entries(k).sort((a, b) => b[1] - a[1]).map(x => x[0]).join();
  assert.equal(order(by), order(truth));
  assert.ok(by.USD > 0 && by.JPY < 0);
  assert.equal(fitStrength(obs.slice(0, 5)), null, 'too few pairs: no fit rather than a fake one');
});

test('every currency is one number: triangle consistency holds (EURUSD move = EUR score - USD score on consistent prices)', () => {
  const truth = { USD: 0.8, EUR: -0.3, GBP: 0.2, JPY: -1, CHF: 0.1, CAD: 0.4, AUD: -0.1, NZD: -0.1 };
  const obs = PAIRS.map(p => { const [b, q] = p.split('_'); return { base: b, quote: q, raw: (truth[b] - truth[q]) * 0.001, sigma: 0.001 }; });
  const f = fitStrength(obs), by = Object.fromEntries(f.scores.map(s => [s.ccy, s.score]));
  assert.ok(Math.abs((by.EUR - by.USD) - (by.EUR - by.GBP) - (by.GBP - by.USD)) < 1e-9);
});

test('normal moves: the median absolute move at the horizon, from hourly bars (1H, 4H) and daily bars (1D, 1W)', () => {
  const h1 = Array.from({ length: 200 }, (_, i) => ({ t: i * H, c: 100 * Math.exp(0.001 * i) }));       // +0.1% every hour exactly
  const d = Array.from({ length: 170 }, (_, i) => i * 24 * H).filter(t => ![0, 6].includes(new Date(t).getUTCDay()))   // weekdays only (weekend stubs are dropped)
    .map((t, i) => ({ t, c: 100 * Math.exp(0.01 * i) }));                                              // +1% every session exactly
  const n = normalMoves(h1, d);
  assert.ok(Math.abs(n['1H'] - 0.001) < 1e-9 && Math.abs(n['4H'] - 0.004) < 1e-9);
  assert.ok(Math.abs(n['1D'] - 0.01) < 1e-9 && Math.abs(n['1W'] - 0.05) < 1e-9);
  assert.equal(normalMoves([], [])['1H'], null);
});

test('the payload: four horizons, eight scores each, leader and laggard, unit in percent, and the as-of is the last bar', () => {
  const truth = { USD: 1, EUR: -1, GBP: 0.5, JPY: -0.5, CHF: 0, CAD: 0.2, AUD: -0.2, NZD: 0 };
  const p = buildStrength({ bars: barsFrom(truth), now: NOW });
  assert.equal(p.ok, true);
  assert.deepEqual(Object.keys(p.horizons), HORIZONS.map(h => h.key));
  for (const k of ['1H', '4H', '1D', '1W']) {
    const h = p.horizons[k]; assert.equal(h.available, true, k); assert.equal(h.scores.length, 8); assert.equal(h.pairs, 28);
    assert.equal(h.scores[0].ccy, h.leader); assert.equal(h.scores.at(-1).ccy, h.laggard); assert.ok(h.unitPct > 0);
    assert.ok(h.scores.every((s, i) => s.rank === i + 1));
  }
  assert.equal(p.horizons['1D'].leader, 'USD'); assert.equal(p.horizons['1D'].laggard, 'EUR');
  assert.equal(p.asOf, new Date(NOW).toISOString(), 'the newest five-minute bar ends at now');
  assert.equal(p.closed, false);
});

test('a shut market is flagged and a flat window says so; too few pairs is reported, never faked', () => {
  const flat = Object.fromEntries(PAIRS.map(pr => [pr, { m5: Array.from({ length: 100 }, (_, i) => ({ t: NOW - 3 * 24 * H - (100 - i) * 300e3, c: 1.1 })), h1: Array.from({ length: 600 }, (_, i) => ({ t: NOW - 4 * 24 * H - (600 - i) * H, c: 1.1 + 0.001 * Math.sin(i) })), d: Array.from({ length: 260 }, (_, i) => ({ t: NOW - (260 - i) * 24 * H, c: 1.1 + 0.01 * Math.sin(i) })) }]));
  const p = buildStrength({ bars: flat, now: NOW });
  assert.equal(p.closed, true);
  const few = buildStrength({ bars: Object.fromEntries(PAIRS.slice(0, 6).map(k => [k, flat[k]])), now: NOW });
  assert.equal(few.horizons['1H'].available, false); assert.match(few.horizons['1H'].reason, /only \d+ of 28 pairs/);
  assert.equal(buildStrength({ bars: {} }).ok, false);
  assert.equal(p.horizons['1H'].available, true, 'a shut market is a flat window, not a missing one');
  assert.equal(p.horizons['1H'].flat, true);
  assert.match(describeStrength(p, '1H'), /has not moved over 1H/);
});

test('the footer is by rule: strongest vs weakest, the spread, whether one currency is doing the moving; ordering only', () => {
  const p = buildStrength({ bars: barsFrom({ USD: 1.5, EUR: -1.5, GBP: 0, JPY: 0, CHF: 0, CAD: 0, AUD: 0, NZD: 0 }), now: NOW });
  const s = describeStrength(p, '1D');
  assert.match(s, /^Strongest vs weakest on 1D: USD vs EUR \(\+\d+\.\d× and −\d+\.\d×, a \d+\.\d× spread, in typical moves\)\./);   // the unit named for what it is (2026-12-22)
  assert.doesNotMatch(s, /buy|sell|long|short|will|forecast/i);
  assert.equal(describeStrength(p, '2H'), null);
});

test('the feed keeps two layers: hourly and daily history every 15 minutes, five-minute bars every 50 seconds, one build serves every viewer', async () => {
  let calls = 0, t = NOW; const seen = { H1: 0, D: 0, M5: 0 };
  const truth = barsFrom({ USD: 1, EUR: -1, GBP: 0, JPY: 0, CHF: 0, CAD: 0, AUD: 0, NZD: 0 });
  const fetchCandles = async (pair, gran) => { calls++; seen[gran]++; const k = { H1: 'h1', D: 'd', M5: 'm5' }[gran]; return truth[pair][k].map(b => ({ time: new Date(b.t).toISOString(), complete: true, close: b.c })); };
  const feed = makeStrengthFeed(fetchCandles, { now: () => t });
  const [a, b] = await Promise.all([feed.get(), feed.get()]);
  assert.equal(calls, 28 * 3, 'two concurrent viewers, one refresh'); assert.equal(a.ok, true); assert.equal(b.ok, true);
  await feed.get(); assert.equal(calls, 84, 'inside 50 seconds nothing is fetched');
  t += 60e3; await feed.get(); assert.equal(seen.M5, 56); assert.equal(seen.H1, 28, 'a minute on: only the five-minute layer');
  t += 16 * 60e3; await feed.get(); assert.equal(seen.H1, 56); assert.equal(seen.D, 56);
});

// 2026-12-22 (one read): the board draws the CORE dataset (js/core/ccyStrength.js over this engine, through js/terminal/ccyStrengthRead.js), not the raw
// engine payload: today is the headline window, the four rolling windows are a switch on the same board, the unit is typical moves.
test('the board: one read (the core), today plus the four rolling windows on one switch, eight rows sorted by the window, ghost from the last refresh, tokens only', () => {
  const truth = { USD: 1, EUR: -1, GBP: 0.5, JPY: -0.5, CHF: 0, CAD: 0.2, AUD: -0.2, NZD: 0 };
  const core = b => fromCore(coreStrength(buildStrength({ bars: b, now: NOW }), NOW, { bars: b }));
  const raw = buildStrength({ bars: barsFrom(truth), now: NOW }), p = core(barsFrom(truth)), prev = core(barsFrom({ ...truth, USD: 0.2, EUR: 0 }));
  assert.deepEqual(p.horizons['1D'].scores.map(s => [s.ccy, s.score]), [...raw.horizons['1D'].scores].sort((a, b) => b.score - a.score).map(s => [s.ccy, s.score]), 'the core hands on the engine\'s scores unchanged');
  const html = boardHtml(p, '1D', prev);
  assert.equal((html.match(/data-cshz="/g) ?? []).length, 5);
  assert.match(html, /data-cshz="TODAY" aria-pressed="false"/); assert.match(html, /data-cshz="1D" aria-pressed="true"/); assert.match(html, /data-cshz="1H" aria-pressed="false"/);
  assert.equal((html.match(/data-ccy="/g) ?? []).length, 8);
  assert.match(html, /price-based, live/); assert.match(html, /1\.0 is an ordinary move/); assert.match(html, /<details class="cs-foot">.*data-cssay/s);
  assert.match(html, /data-cswin>1D window · not adjusted for time of day/);
  assert.match(html, /Strongest over the last 24 hours: USD at \+\d+\.\d×/);
  assert.ok(html.indexOf('data-ccy="USD"') < html.indexOf('data-ccy="EUR"'));
  assert.match(html, /class="cs-row cs-lead" data-ccy="USD" style="top:0px"/);
  const g = geometry(p.horizons['1D'], prev.horizons['1D']);
  assert.ok(g.rows.every(r => r.ghost != null), 'every row carries a ghost from the previous refresh');
  assert.equal(geometry(p.horizons['1D'], null).rows[0].ghost, null);
  assert.doesNotMatch(html, /#[0-9a-f]{3,6}\b|rgb\(/i);
  assert.match(html, /Unit: typical moves \(×\)/); assert.match(html, /1\.0× is about/); assert.match(html, /noise floor/);
  assert.match(stampHtml({ asOf: p.asOf, closed: true }), /market closed/);
  // with no window chosen the board opens on today (the headline) when the core has it, else on the first window that reads
  assert.match(boardHtml(p), p.horizons.TODAY.available ? /data-cshz="TODAY" aria-pressed="true"/ : /data-cshz="TODAY" aria-pressed="true"/);
});

test('loading, error and unavailable-window states', () => {
  assert.match(boardHtml(null), /Loading the price bars/);
  assert.match(boardHtml({ ok: false, error: 'no price bars yet' }), /no price bars yet.*No other strength read is shown in its place/);
  assert.match(boardHtml({ ok: true, asOf: null, horizons: { '1H': { available: false, reason: 'only 4 of 28 pairs had prices' } } }, '1H'), /only 4 of 28 pairs/);
});

test('over a weekend the windows anchor to the last price: 1H is the last hour of trading, 1W has its start, and the footer says so', () => {
  const CLOSE = Date.parse('2026-11-13T22:00:00Z'), SAT = Date.parse('2026-11-14T17:56:00Z');
  const truth = { USD: 1, EUR: -1, GBP: 0.5, JPY: -0.5, CHF: 0, CAD: 0.2, AUD: -0.2, NZD: 0 };
  // bars built so the strength was still building at the close: the last hour carries a real move
  const p = buildStrength({ bars: barsFrom(truth, { now: CLOSE }), now: SAT });
  assert.equal(p.ok, true); assert.equal(p.closed, true); assert.equal(p.anchored, true);
  assert.equal(p.asOf, new Date(CLOSE).toISOString());
  assert.match(p.closeLabel, /Fri 22:00 UTC \(London 22:00\)/);
  for (const k of ['1H', '4H', '1D', '1W']) {
    const h = p.horizons[k]; assert.equal(h.available, true, `${k} available (it was unavailable, or flat, when anchored to now)`);
    assert.equal(h.to, new Date(CLOSE).toISOString(), `${k} ends at the close`);
    assert.equal(h.from, new Date(CLOSE - HORIZONS.find(x => x.key === k).hours * H).toISOString(), `${k} starts that long before the close`);
  }
  assert.equal(p.horizons['1H'].flat, false, 'the last hour before the close is a real window, not an empty one');
  assert.equal(p.horizons['1D'].leader, 'USD');
  assert.match(describeStrength(p, '1H'), /the last 1H of trading before the close/);
  // the same bars read at the close itself (week open) are not anchored, and say nothing about it
  const live = buildStrength({ bars: barsFrom(truth, { now: CLOSE - 3600e3 }), now: CLOSE - 3600e3 + 60e3 });
  assert.equal(live.anchored, false); assert.equal(live.closeLabel, null);
  assert.doesNotMatch(describeStrength(live, '1H'), /before the close/);
});

test('at the Sunday reopen the board returns to now by itself', () => {
  const OPEN = Date.parse('2026-11-15T22:30:00Z');
  const p = buildStrength({ bars: barsFrom({ USD: 1, EUR: -1, GBP: 0, JPY: 0, CHF: 0, CAD: 0, AUD: 0, NZD: 0 }, { now: OPEN }), now: OPEN });
  assert.equal(p.closed, false); assert.equal(p.anchored, false);
  assert.equal(p.horizons['1H'].to, new Date(OPEN).toISOString());
  // one minute before the open the same bars (stale by days) stay anchored
  const SUN = Date.parse('2026-11-15T21:59:00Z');
  const q = buildStrength({ bars: barsFrom({ USD: 1, EUR: -1, GBP: 0, JPY: 0, CHF: 0, CAD: 0, AUD: 0, NZD: 0 }, { now: Date.parse('2026-11-13T22:00:00Z') }), now: SUN });
  assert.equal(q.anchored, true);
});

// ── Monday morning: a window that starts while the week is shut (found live 2026-11-16 09:12Z: 1D 'only 0 of 28 pairs had prices') ──
import { weeklyWindow } from './marketClock.js';
const MON = Date.parse('2026-11-16T09:12:00Z');
function weekendBars(now) {
  const w = weeklyWindow(now), shut = t => t >= w.close && t < w.open;
  const out = {}, all = barsFrom({ USD: 1, EUR: -1, GBP: 0, JPY: 0, CHF: 0, CAD: 0, AUD: 0, NZD: 0 }, { now });
  for (const [k, b] of Object.entries(all)) {
    // the real feed holds days of 5-minute bars: rebuild them from the last 72 hourly closes so a window can reach back to the Friday close
    const m5 = b.h1.slice(-72).flatMap(x => Array.from({ length: 12 }, (_, j) => ({ t: x.t + j * 300e3, c: x.c })));
    out[k] = { m5: m5.filter(x => !shut(x.t) && x.t + 300e3 <= now), h1: b.h1.filter(x => !shut(x.t)), d: b.d };
  }
  return out;
}
test('Monday morning: the 1D (and 4H, 1H) window that starts inside the weekend closure is anchored to the Friday close, not dropped', () => {
  const w = weeklyWindow(MON);
  const p = buildStrength({ bars: weekendBars(MON), now: MON });
  assert.ok(p.ok);
  for (const k of ['1H', '4H', '1D', '1W']) assert.equal(p.horizons[k].available, true, `${k} is available on Monday morning`);
  const d = p.horizons['1D'];
  assert.equal(d.from, new Date(w.close).toISOString(), 'the 1D window runs from the Friday close');
  assert.equal(d.sinceClose, true); assert.match(d.note, /since the (Friday|weekly) close/i);
  assert.match(describeStrength(p, '1D'), /since the Friday close/);
  assert.equal(p.horizons['1H'].sinceClose, undefined, 'a window that starts while the market is open is untouched');
  assert.ok(Date.parse(d.from) < MON - 24 * H + 1, 'the anchor is never later than the 24h start (nothing newer than the window start is used)');
});
test('a window that starts inside the closure uses no price from after that start (point in time)', () => {
  const bars = weekendBars(MON), w = weeklyWindow(MON);
  const p = buildStrength({ bars, now: MON });
  const lastBefore = bars.EUR_USD.h1.filter(x => x.t + H <= w.close).at(-1);
  assert.ok(lastBefore && lastBefore.t + H <= w.close, 'the Friday close price is the last bar finished by the close');
  assert.equal(p.horizons['1D'].pairs, 28);
});
test('Sunday open: 90 minutes after the reopen every window is available, anchored to the Friday close, and says so', () => {
  const SUN = weeklyWindow(MON).open + 90 * 60e3, w = weeklyWindow(SUN);
  const p = buildStrength({ bars: weekendBars(SUN), now: SUN });
  assert.ok(p.ok);
  for (const k of ['1H', '4H', '1D']) assert.equal(p.horizons[k].available, true, `${k} available`);
  for (const k of ['4H', '1D']) { assert.equal(p.horizons[k].sinceClose, true, `${k} says since the close`); assert.equal(p.horizons[k].from, new Date(w.close).toISOString()); }
  assert.equal(p.horizons['1H'].sinceClose, undefined, 'the 1H window starts after the reopen: untouched');
});
test('mid-week the windows are exactly as before (no anchor note)', () => {
  const p = buildStrength({ bars: barsFrom({ USD: 1, EUR: -1, GBP: 0, JPY: 0, CHF: 0, CAD: 0, AUD: 0, NZD: 0 }), now: NOW });
  for (const k of ['1H', '4H', '1D', '1W']) assert.equal(p.horizons[k].sinceClose, undefined);
});

// ── Monday 22:48 UTC (found live 2026-11-16 22:48Z: 1D "only 0 of 28 pairs"): the 1D window starts 48 minutes after the weekly reopen, before the first hourly bar finished ──
test('1D window that starts in the first two hours after the reopen is anchored to the Friday close (every week at Monday 22:00-24:00 UTC)', () => {
  const MONN = weeklyWindow(MON).open + 24 * H + 48 * 60e3, w = weeklyWindow(MONN);
  assert.ok(new Date(MONN).toISOString().startsWith('2026-11-16T22:48'), 'the case is Monday 22:48 UTC');
  const p = buildStrength({ bars: weekendBars(MONN), now: MONN });
  assert.ok(p.ok);
  const d = p.horizons['1D'];
  assert.equal(d.available, true, '1D available at Monday 22:48 UTC');
  assert.equal(d.sinceClose, true); assert.equal(d.from, new Date(w.close).toISOString());
  assert.equal(p.horizons['1D'].pairs, 28);
});
test('a window that starts three hours after the reopen is untouched (no anchor note)', () => {
  const T = weeklyWindow(MON).open + 3 * H + 24 * H, p = buildStrength({ bars: weekendBars(T), now: T });
  assert.equal(p.horizons['1D'].available, true);
  assert.equal(p.horizons['1D'].sinceClose, undefined, 'three hours after the reopen the 1D window has a price of its own');
});

// ── the session-anchored windows (core brain only; buildStrength does not call these) ──
import { usDst, ukDst, nyRollTs, fxDayOpenTs, londonOpenTs, londonMidnightTs, sessionProfile, varShare, buildAnchored, ANCHORS } from './ccyStrengthCore.js';
import { etToMs } from './marketCalendars.js';

test('the 17:00 New York roll and 08:00 London follow daylight time by rule (checked against Intl for 2026-2027, every day)', () => {
  const ldnHm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  for (let t = Date.parse('2026-01-02T12:00:00Z'); t < Date.parse('2027-12-30T12:00:00Z'); t += 24 * H) {
    const date = new Date(t).toISOString().slice(0, 10), five = etToMs(date, 17);
    assert.equal(nyRollTs(five), five, `17:00 New York on ${date}`);
    assert.equal(nyRollTs(five - 1), etToMs(new Date(t - 24 * H).toISOString().slice(0, 10), 17), `the minute before is the previous day's roll (${date})`);
    assert.equal(ldnHm.format(new Date(londonOpenTs(five))), '08:00', `08:00 London after the ${date} roll`);
  }
  assert.equal(usDst(Date.parse('2026-07-01T12:00:00Z')), true); assert.equal(usDst(Date.parse('2026-12-01T12:00:00Z')), false);
  assert.equal(ukDst(Date.parse('2026-07-01T12:00:00Z')), true); assert.equal(ukDst(Date.parse('2026-12-01T12:00:00Z')), false);
});

test('the FX day: weekdays from the 17:00 New York roll, the weekend belongs to Friday, Monday starts at the Sunday reopen', () => {
  assert.equal(new Date(fxDayOpenTs(Date.parse('2026-12-02T14:00:00Z'))).toISOString(), '2026-12-01T22:00:00.000Z', 'Wednesday afternoon: Tuesday 17:00 New York (winter)');
  assert.equal(new Date(fxDayOpenTs(Date.parse('2026-12-02T23:52:00Z'))).toISOString(), '2026-12-02T22:00:00.000Z', 'after the roll the new FX day has begun');
  assert.equal(new Date(fxDayOpenTs(Date.parse('2026-12-05T12:00:00Z'))).toISOString(), '2026-12-03T22:00:00.000Z', 'Saturday: Friday\'s FX day (opened Thursday 17:00)');
  assert.equal(new Date(fxDayOpenTs(Date.parse('2026-12-07T09:00:00Z'))).toISOString(), '2026-12-06T22:00:00.000Z', 'Monday: the Sunday reopen');
  assert.equal(new Date(fxDayOpenTs(Date.parse('2026-07-08T09:00:00Z'))).toISOString(), '2026-07-07T21:00:00.000Z', 'summer: 21:00 UTC');
  assert.equal(new Date(londonOpenTs(Date.parse('2026-12-01T22:00:00Z'))).toISOString(), '2026-12-02T08:00:00.000Z');
  assert.equal(new Date(londonOpenTs(Date.parse('2026-07-07T21:00:00Z'))).toISOString(), '2026-07-08T07:00:00.000Z');
  assert.equal(new Date(londonOpenTs(Date.parse('2026-03-16T21:00:00Z'))).toISOString(), '2026-03-17T08:00:00.000Z', 'US on daylight time, UK not yet: 08:00 London is 11 h after the roll');
});

test('00:00 London follows UK daylight time by rule (checked against Intl for 2026-2027, every hour)', () => {
  const ldn = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' });
  for (let t = Date.parse('2026-01-01T00:30:00Z'); t < Date.parse('2027-12-31T00:00:00Z'); t += 3 * H + 17 * 60e3) {
    const m = londonMidnightTs(t);
    assert.ok(m <= t && t - m < 25 * H, `within a London day before (25 h on the autumn change day) (${new Date(t).toISOString()})`);
    assert.match(ldn.format(new Date(m)), /00:00$/, `00:00 London (${new Date(t).toISOString()})`);
    assert.equal(ldn.format(new Date(m)).slice(0, 10), ldn.format(new Date(t)).slice(0, 10), `the same London date (${new Date(t).toISOString()})`);
  }
  assert.equal(new Date(londonMidnightTs(Date.parse('2026-07-08T09:00:00Z'))).toISOString(), '2026-07-07T23:00:00.000Z', 'summer: 23:00 UTC the day before');
  assert.equal(new Date(londonMidnightTs(Date.parse('2026-07-07T23:00:00Z'))).toISOString(), '2026-07-07T23:00:00.000Z', 'at the instant itself');
  assert.equal(new Date(londonMidnightTs(Date.parse('2026-12-02T23:59:00Z'))).toISOString(), '2026-12-02T00:00:00.000Z');
});

test('varShare: uniform profile is plain elapsed/24; a seasonal one weights the busy hours; capped at a full day', () => {
  const flat = Array(24).fill(1 / 24);
  assert.ok(Math.abs(varShare(flat, 0, 6) - 0.25) < 1e-12);
  assert.ok(Math.abs(varShare(flat, 10, 30) - 1) < 1e-12);
  const busy = Array.from({ length: 24 }, (_, k) => (k >= 10 && k < 19 ? 3 : 1)), tot = busy.reduce((a, b) => a + b, 0), sh = busy.map(x => x / tot);
  assert.ok(Math.abs(varShare(sh, 0, 1.5) - 1.5 / tot) < 1e-12, 'linear within the hour');
  assert.ok(varShare(sh, 10, 2) > 2 * varShare(sh, 0, 2), 'two London hours carry three times the variance of two Asian hours');
  assert.ok(Math.abs(varShare(sh, 22, 4) - (sh[22] + sh[23] + sh[0] + sh[1])) < 1e-12, 'wraps past the roll');
});

// hourly / five-minute / daily bars on real clock times: a seasonal wobble (big in London and New York hours, small in Asia), flat before `t0`, then a
// linear trend to `truth` by `now`. log price of base_quote = strength(base) − strength(quote).
function anchoredBars(truth, t0, now) {
  const out = {}, slot = t => Math.floor((t - nyRollTs(t)) / H), amp = t => (slot(t) >= 9 && slot(t) < 20 ? 3 : 1);
  for (const pair of PAIRS) {
    const [b, q] = pair.split('_'), size = pair.includes('JPY') ? 150 : 1.2, diff = (truth[b] ?? 0) - (truth[q] ?? 0);
    const px = (t, i, step) => size * Math.exp(0.0004 * amp(t) * Math.sin(i * 2.3 + pair.length) * Math.sqrt(step / H) + (t + step > t0 ? 0.002 * diff * Math.min(1, (t + step - t0) / (now - t0)) : 0));
    const mk = (step, n) => { const a = []; for (let t = Math.floor(now / step) * step - n * step, i = 0; t < now; t += step, i++) if (fxWeekOpenT(t)) a.push({ t, c: px(t, i, step) }); return a.filter(x => x.t + step <= now); };
    out[pair] = { m5: mk(300e3, 100), h1: mk(H, 900).slice(-600), d: mk(24 * H, 260) };
  }
  return out;
}
// the December weekly closure by arithmetic (Friday 22:00 UTC to Sunday 22:00 UTC): calling the Intl-based clock per synthetic bar is far too slow
const fxWeekOpenT = t => { const d = new Date(t), dow = d.getUTCDay(), h = d.getUTCHours(); return !(dow === 6 || (dow === 5 && h >= 22) || (dow === 0 && h < 22)); };

test('buildAnchored: the same fit since 17:00 New York and since 08:00 London, seasonal unit, ranks recovered', () => {
  const now = Date.parse('2026-12-02T14:00:00Z'), t0 = Date.parse('2026-12-02T08:00:00Z');
  const truth = { USD: 1, EUR: -1, GBP: 0.4, JPY: -0.6, CHF: 0, CAD: 0.2, AUD: -0.3, NZD: 0.3 };
  const p = buildAnchored({ bars: anchoredBars(truth, t0, now), now });
  assert.equal(p.ok, true); assert.equal(p.profile.basis, 'seasonal'); assert.equal(p.profile.pairs, 28);
  assert.ok(Math.abs(p.profile.share.reduce((a, b) => a + b, 0) - 1) < 1e-3);
  assert.ok(p.profile.share[12] > 2 * p.profile.share[3], 'a London hour carries more variance than an Asian hour');
  const fx = p.windows.FXDAY, ld = p.windows.LONDON;
  assert.equal(fx.available, true); assert.equal(fx.anchor, '2026-12-01T22:00:00.000Z'); assert.equal(fx.elapsedH, 16);
  assert.equal(ld.available, true); assert.equal(ld.anchor, '2026-12-02T08:00:00.000Z'); assert.equal(ld.elapsedH, 6);
  assert.ok(fx.varShare > ld.varShare && ld.varShare > 6 / 24, 'six London hours are more than a quarter of the day\'s variance');
  for (const w of [fx, ld]) {
    assert.equal(w.pairs, 28); assert.equal(w.unitBasis, 'seasonal');
    assert.deepEqual([w.leader, w.laggard], ['USD', 'EUR']);
    assert.ok(Math.abs(w.scores.reduce((a, s) => a + s.score, 0)) < 0.05, 'sums to zero');
  }
  assert.deepEqual(ANCHORS.map(a => a.key), ['FXDAY', 'LONDON', 'TODAY']);
  const td = p.windows.TODAY;
  assert.equal(td.available, true); assert.equal(td.anchor, '2026-12-02T00:00:00.000Z'); assert.equal(td.elapsedH, 14); assert.equal(td.unitBasis, 'seasonal');
  assert.deepEqual([td.leader, td.laggard], ['USD', 'EUR']);
  assert.ok(td.varShare < fx.varShare && td.varShare > ld.varShare, 'since midnight covers less of the day than since the roll, more than since 08:00');
});

test('buildAnchored: before 08:00 London the London window is not open yet; the FX day is', () => {
  const now = Date.parse('2026-12-02T05:00:00Z'), p = buildAnchored({ bars: anchoredBars({ USD: 1, EUR: -1 }, Date.parse('2026-12-01T22:00:00Z'), now), now });
  assert.equal(p.windows.FXDAY.available, true); assert.equal(p.windows.FXDAY.elapsedH, 7);
  assert.equal(p.windows.LONDON.available, false); assert.match(p.windows.LONDON.reason, /London has not opened yet/);
});

test('buildAnchored TODAY: between 22:00 and 00:00 London it still runs from 00:00 London, across the 17:00 New York roll', () => {
  const now = Date.parse('2026-12-02T23:00:00Z'), p = buildAnchored({ bars: anchoredBars({ GBP: 1, JPY: -1 }, Date.parse('2026-12-02T08:00:00Z'), now), now });
  assert.equal(p.windows.FXDAY.anchor, '2026-12-02T22:00:00.000Z', 'the FX day has rolled');
  const td = p.windows.TODAY;
  assert.equal(td.available, true); assert.equal(td.anchor, '2026-12-02T00:00:00.000Z'); assert.equal(td.elapsedH, 23); assert.ok(td.varShare > 0.9 && td.varShare <= 1);
  assert.deepEqual([td.leader, td.laggard], ['GBP', 'JPY']);
});

test('buildAnchored TODAY on a Sunday evening: 00:00 London fell in the closure, so the Friday close is the start price and the unit counts from the reopen', () => {
  const now = Date.parse('2026-12-06T23:30:00Z'), p = buildAnchored({ bars: anchoredBars({ JPY: 1, USD: -1 }, Date.parse('2026-12-06T22:00:00Z'), now), now });
  const td = p.windows.TODAY;
  assert.equal(td.available, true); assert.equal(td.anchor, '2026-12-06T00:00:00.000Z'); assert.equal(td.sinceClose, true); assert.match(td.note, /00:00 London fell inside the weekly closure/);
  assert.equal(td.leader, 'JPY');
  assert.ok(td.varShare < 0.15, `only the 90 minutes since the reopen count as variance time (${td.varShare})`);
});

test('buildAnchored: Monday morning runs from the Sunday reopen, with the Friday close as the start price', () => {
  const now = Date.parse('2026-12-07T06:00:00Z'), p = buildAnchored({ bars: anchoredBars({ JPY: 1, USD: -1 }, Date.parse('2026-12-06T22:00:00Z'), now), now });
  const fx = p.windows.FXDAY;
  assert.equal(fx.available, true); assert.equal(fx.anchor, '2026-12-06T22:00:00.000Z'); assert.equal(fx.sinceClose, true); assert.equal(fx.leader, 'JPY');
});

test('buildAnchored: no hourly history -> the window falls back to square-root-of-time, and says so; no bars -> not ok', () => {
  const now = Date.parse('2026-12-02T14:00:00Z'), bars = anchoredBars({ USD: 1, EUR: -1 }, Date.parse('2026-12-02T08:00:00Z'), now);
  for (const p of Object.keys(bars)) bars[p].h1 = bars[p].h1.slice(-40);   // too thin for the profile (and for the 08:00 price, which the 5-minute bars still hold)
  const p = buildAnchored({ bars, now });
  assert.equal(p.profile.basis, 'sqrt-time'); assert.equal(p.windows.LONDON.unitBasis, 'sqrt-time'); assert.equal(p.windows.LONDON.varShare, 0.25);
  assert.equal(buildAnchored({ bars: {}, now }).ok, false);
  assert.equal(sessionProfile({}), null);
});

test('the feed exposes its bars for the core without a second pull', async () => {
  let calls = 0;
  const feed = makeStrengthFeed(async () => { calls++; return [{ time: '2026-12-02T13:00:00Z', close: 1.1 }]; }, { now: () => Date.parse('2026-12-02T14:00:00Z') });
  await feed.get(); const n = calls, b = feed.bars();
  assert.equal(calls, n, 'bars() fetches nothing');
  assert.equal(Object.keys(b).length, 28); assert.equal(b.EUR_USD.h1[0].c, 1.1); assert.ok(Array.isArray(b.EUR_USD.m5) && Array.isArray(b.EUR_USD.d));
});

test('normal moves drop the Sunday stub bar of London-aligned daily bars (it shrank the 1D/1W unit and inflated every σ score)', () => {
  // weekdays move 1% a day; the Sunday stub (opens Sunday 00:00 London) moves 0.05%. With the stub kept the median daily move is pulled down.
  const d = []; let c = 1, t = Date.parse('2026-01-05T00:00:00Z');   // a Monday, GMT
  for (let i = 0; i < 300; i++, t += 864e5) { const wd = new Date(t).getUTCDay(); if (wd === 6) continue; c *= wd === 0 ? 1.0005 : (i % 2 ? 1.01 : 0.99); d.push({ t, c }); }
  assert.ok(d.some(b => new Date(b.t).getUTCDay() === 0), 'fixture has Sunday stubs');
  const kept = weekdayBars(d);
  assert.equal(kept.some(b => new Date(b.t).getUTCDay() === 0), false);
  const n = normalMoves([], d);
  assert.ok(n['1D'] > 0.009, `1D normal move ${n['1D']} should be the weekday ~1% move, not pulled toward the stub`);
  // BST: the London-midnight bar opens 23:00 UTC the day before; a Sunday-London bar opens Saturday 23:00 UTC and is still dropped, Monday's (Sunday 23:00 UTC) kept
  const bst = [{ t: Date.parse('2026-06-13T23:00:00Z'), c: 1 }, { t: Date.parse('2026-06-14T23:00:00Z'), c: 1 }];
  assert.deepEqual(weekdayBars(bst).map(b => b.t), [Date.parse('2026-06-14T23:00:00Z')]);
  // 17:00 New York alignment: the Sunday-evening bar is Monday's session and is kept
  assert.equal(weekdayBars([{ t: Date.parse('2026-06-14T21:00:00Z'), c: 1 }]).length, 1);
});
