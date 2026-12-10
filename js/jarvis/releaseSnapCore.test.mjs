// node js/jarvis/releaseSnapCore.test.mjs: the release snapshot (what printed and how markets moved after it) on synthetic 5-minute bars
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseReleaseKey, reactionOf, printsAt, printLine, valSay, marketLine, buildSnapshot, snapMarkets, sizeSay, snapPlan, withLivePrints } from './releaseSnapCore.js';

const MS = Date.parse('2026-12-04T13:30:00Z');
/** 5-minute bars over `days` weekdays before the release with a small regular wiggle, then the release day: flat until the print, a jump, a partial fade. */
function bars({ jump = 2, days = 25, wiggle = 0.05 } = {}) {
  const out = [];
  for (let t = MS - days * 864e5; t < MS + 90 * 60e3; t += 300e3) {
    const wd = new Date(t).getUTCDay(); if (wd === 0 || wd === 6) continue;
    const k = Math.round(t / 300e3);
    let c = 100 * (1 + (wiggle / 100) * Math.sin(k / 3));
    if (t >= MS) c = 100 * (1 + jump / 100) * (t >= MS + 40 * 60e3 ? 0.995 : 1);
    out.push({ t: t / 1000, o: c, h: c * 1.0005, l: c * 0.9995, c });
  }
  return out;
}

test('the release key gives the UTC minute and the currency', () => {
  assert.deepEqual(parseReleaseKey('2026-12-04|USD|13:30'), { ms: MS, ccy: 'USD' });
  assert.equal(parseReleaseKey('2026-12-04|USD'), null);
  assert.equal(parseReleaseKey(null), null);
});

test('a reaction: moves from the last close before the print, the peak, and the usual half hour from earlier weekdays', () => {
  const r = reactionOf(bars({ jump: 2 }), MS, MS + 70 * 60e3);
  const pre = 100 * (1 + 0.0005 * Math.sin(Math.round((MS - 300e3) / 300e3) / 3));
  assert.ok(Math.abs(r.pre - pre) < 1e-9);
  assert.ok(Math.abs(r.m5 - ((102 / pre) - 1) * 100) < 1e-9, 'first five minutes from the pre-print close');
  assert.ok(r.m30 > 1.5 && r.now < r.m30, 'the fade after 40 minutes shows in now');
  assert.ok(r.peak.pct > r.m5 && r.peak.min >= 5);
  assert.ok(r.usual30 > 0 && r.usual30 < 0.2 && r.usualN >= 5, 'the usual half hour comes from the quiet days before');
  assert.equal(r.nowMin, 70);
});

test('no bars before the print (market shut) or none after it: no reaction', () => {
  assert.equal(reactionOf(bars().filter(b => b.t * 1000 < MS - 60 * 60e3 || b.t * 1000 >= MS), MS, MS + 30 * 60e3), null);
  assert.equal(reactionOf(bars().filter(b => b.t * 1000 < MS), MS, MS + 30 * 60e3), null);
  assert.equal(reactionOf([], MS, MS + 60e3), null);
});

test('a horizon not reached yet is left out', () => {
  const r = reactionOf(bars(), MS, MS + 12 * 60e3);
  assert.ok(Number.isFinite(r.m5)); assert.equal(r.m15, null); assert.equal(r.m30, null);
});

test('prints at the release minute for the currency, the named release first', () => {
  const series = { 'US|unemployment rate': [{ ms: MS, actual: '4.0%', estimate: '4.1%' }], 'US|non-farm employment change': [{ ms: MS, actual: '-6K', estimate: '92K' }], 'CA|employment change': [{ ms: MS, actual: '24K', estimate: '19.2K' }], 'US|ism manufacturing pmi': [{ ms: MS - 864e5, actual: '55', estimate: '54' }] };
  const p = printsAt(series, MS, 'USD', 'non-farm employment change');
  assert.deepEqual(p.map(x => x.event), ['non-farm employment change', 'unemployment rate']);
  assert.equal(printLine(p), 'Payrolls came in at minus 6 thousand against 92 thousand expected. Alongside it, the unemployment rate at 4.0 percent against 4.1 percent expected.');
  assert.equal(printLine([]), null);
});

test('spoken values', () => {
  assert.equal(valSay('-6K'), 'minus 6 thousand'); assert.equal(valSay('92K'), '92 thousand'); assert.equal(valSay('7.74M'), '7.74 million');
  assert.equal(valSay('4.0%'), '4.0 percent'); assert.equal(valSay('−0.2%'), 'minus 0.2 percent'); assert.equal(valSay('55.4'), '55.4');
});

test('the market line says the first five minutes against the usual, the turn and the furthest point', () => {
  const r = { m5: 0.29, m15: 0.39, m30: -0.51, now: 0.31, nowMin: 63, peak: { pct: -0.54, min: 35 }, usual30: 0.092 };
  const t = marketLine('NQ', r);
  assert.match(t, /^In the first five minutes the Nasdaq jumped 0\.29 percent, about 3 times its usual half hour/);
  assert.match(t, /It had turned down 0\.51 percent after half an hour\./);
  assert.match(t, /Now, 63 minutes on, it is up 0\.31 percent\./);
  assert.equal(sizeSay(0.1, 0.1), 'about its usual half hour at this time of day');
  assert.equal(sizeSay(0.1, null), null);
});

test('the snapshot ranks the most unusual move first and notes another big release at the same minute', () => {
  const B = { GOLD: bars({ jump: 2 }), NQ: bars({ jump: 0.3 }), USDCAD: bars({ jump: -0.5, wiggle: 0.01 }) };
  const series = { 'CA|employment change': [{ ms: MS, actual: '24K', estimate: '19.2K' }], 'US|non-farm employment change': [{ ms: MS, actual: '-6K', estimate: '92K' }] };
  const s = buildSnapshot({ ms: MS, ccy: 'CAD', name: 'employment change', nowMs: MS + 60 * 60e3, bars: B, series });
  assert.deepEqual(snapMarkets('CAD'), ['GOLD', 'NQ', 'USDCAD']);
  assert.equal(s.order[0], 'USDCAD', 'the quiet pair with a big move ranks first');
  assert.match(s.printLine, /^In Canada, employment came in at 24 thousand against 19\.2 thousand expected\. In the US, payrolls came in at minus 6 thousand/);
  assert.match(s.shared, /^They came out at the same minute/);
  assert.deepEqual(s.ccys, ['CAD', 'USD']);
  assert.deepEqual(snapPlan({ ms: MS, ccy: 'CAD', series }).markets, ['GOLD', 'NQ', 'USDCAD', 'EURUSD', 'USDJPY'], 'every printing currency brings its dollar pairs');
  assert.equal(printsAt(series, MS, 'USD', "non-farm employment change, with canada's employment change")[0].main, true, 'a joined name still finds its release');
  assert.ok(s.lines.GOLD && s.lines.NQ);
  assert.equal(buildSnapshot({ ms: MS, ccy: 'USD', name: 'non-farm employment change', nowMs: MS + 60 * 60e3, bars: B, series: { 'US|non-farm employment change': series['US|non-farm employment change'] } }).shared, null);
});

test('the live tracker fills a print the surprise store does not have yet; a store row wins', () => {
  const ms = Date.parse('2026-12-09T19:00:00Z'), live = [{ country: 'US', event: 'Federal Funds Rate', ms, surprise: { actual: '4.25%', estimate: '4.25%' } }];
  const s = withLivePrints({}, live), p = printsAt(s, ms, 'USD', 'federal funds rate and fomc economic projections');
  assert.equal(p.length, 1); assert.equal(p[0].main, true);
  assert.equal(printLine(p), 'Federal funds rate came in at 4.25 percent against 4.25 percent expected.');
  const store = { 'US|federal funds rate': [{ ms, actual: '4.50%', estimate: '4.25%' }] };
  assert.equal(withLivePrints(store, live)['US|federal funds rate'].length, 1);
  assert.deepEqual(withLivePrints(null, [{ country: 'US', event: 'X', ms, surprise: { actual: null } }]), {});
});

test('pricedLine: priced against delivered for a decision, said plainly; nothing without a decision or pricing', async () => {
  const { pricedLine } = await import('./releaseSnapCore.js');
  const fed = [{ event: 'Federal Funds Rate', actual: '4.25%', estimate: '4.25%' }];
  assert.match(pricedLine(fed, 'USD', { stepBp: 23, probMove: 0.92 }), /^Going in, a quarter-point hike was 92 percent priced, and that is what the Fed delivered\. So the rate itself was not the news/);
  assert.match(pricedLine(fed, 'USD', { stepBp: 12, probMove: 0.48 }), /was only 48 percent priced, so even a decision in line/);
  assert.match(pricedLine([{ event: 'Federal Funds Rate', actual: '4.00%', estimate: '4.25%' }], 'USD', { stepBp: 23, probMove: 0.92 }), /delivered something else: that gap is the surprise/);
  assert.match(pricedLine([{ event: 'SNB Policy Rate', actual: '0.00%', estimate: '0.00%' }], 'CHF', { stepBp: 1, probMove: 0.04 }), /no change was close to certain, and that is what the Swiss National Bank delivered/);
  assert.equal(pricedLine([{ event: 'CPI m/m', actual: '0.3%', estimate: '0.2%' }], 'USD', { stepBp: 23, probMove: 0.92 }), null);
  assert.equal(pricedLine(fed, 'USD', null), null);
});

test('printLine: a rate decision is said the way a person would', async () => {
  const { printLine } = await import('./releaseSnapCore.js');
  assert.equal(printLine([{ event: 'snb policy rate', actual: '0.00%', estimate: '0.00%' }], 'CHF'), 'The Swiss National Bank set its policy rate at 0 percent, exactly as forecast.');
  assert.equal(printLine([{ event: 'federal funds rate', actual: '4.25%', estimate: '4.00%' }], 'USD'), 'The Fed set its policy rate at 4.25 percent, against 4 percent forecast.');
  assert.match(printLine([{ event: 'cpi m/m', actual: '0.3%', estimate: '0.2%' }], 'USD'), /^CPI on the month came in at 0\.3 percent/);
});
