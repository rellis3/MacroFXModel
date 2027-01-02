// node --test js/terminal/tabsPlain.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { newsSay, check, unusualSay, monitorSay, recordSay, bookSay, newsHtml } from './tabsPlain.js';
const now = Date.parse('2026-12-31T07:05:00Z'), h = (title, tier = 1, hrs = 2) => ({ title, ms: now - hrs * 36e5, tier: 2, read: { tier } });
const T = x => x.rows.map(r => `${r.k}: ${r.text}`).join('\n');
const M = { BRENT: { chgPct: 2.4, nowU: 2.2 }, COPPER: { chgPct: 14.4, nowU: 15.4 }, GOLD: { chgPct: 1.4, nowU: 1.9 }, SPX500: { chgPct: -0.3, nowU: -0.6 }, SILVER: { chgPct: 4.7, nowU: 3.4 }, AUDUSD: { chgPct: 0.4, nowU: 1.2 } };
const news = [h('Oil prices jump 4% as Houthi threats and Iran strike risk revive supply fears'), h('Reaction to US imposing import tariffs on refined copper'), h('Fed officials see more rate hikes ahead, minutes show', 1, 12), h('Gold falls on hawkish Fed Minutes', 2, 8)];
test('News: the three stories, the biggest move first, each with how it usually works and whether prices agree', () => {
  const x = newsSay({ news, live: { markets: M }, today: { CAD: 0.6, JPY: 0.5, USD: -0.1 }, now }); assert.deepEqual(x.rows.map(r => r.k), ['Copper', 'Oil', 'The Fed', 'Also moving']);
  const t = T(x); assert.match(t, /import tax.*weaker reason than usual/); assert.match(t, /the Canadian dollar is up, as usual, but the yen is up, so something else/); assert.match(t, /Today US shares are down, as usual, but gold is up/); assert.match(t, /Silver \(\+4\.7%\)/i); assert.doesNotMatch(t.split('Also moving')[1].split('No headline')[0], /copper|gold|AUD/i);
});
test('News: a shut market is not called today', () => { const t = T(newsSay({ news: [...news.map(x => ({ ...x, ms: x.ms - 12 * 36e5 })), h('Iran agrees ceasefire talks')], live: { open: false, date: '2026-12-30', markets: M }, now })); assert.doesNotMatch(t, /today/i); assert.match(t, /on Wednesday/); assert.match(t, /^Since the close: New while the markets have been shut, so no price has answered yet: \u201CIran agrees/); });
test('News: no story without its price move, none from headlines that disagree, nothing from an empty wire', () => {
  assert.equal(newsSay({ news: [], live: { markets: M }, now }), null);
  const x = newsSay({ news: [h('Oil slips'), h('Fed rate cuts in view'), h('Fed officials back more rate hikes'), h('Fed rate cuts next year'), h('Hawkish Fed holds firm')], live: { markets: { BRENT: { chgPct: 0.2, nowU: 0.1 } } }, now }); assert.deepEqual(x.rows.map(r => r.k), ['The story']);
  assert.match(newsHtml({ news: [h('<b>x</b> Fed')], live: {}, now }), /&lt;b&gt;/);
});
test('check says so when nothing moved, or when all of it runs the other way', () => {
  assert.equal(check([{ n: 'the dollar', want: 1, got: 0 }, { n: 'gold', want: -1, got: 0 }]), 'Today the dollar and gold have hardly moved.');
  assert.match(check([{ n: 'gold', want: -1, got: 1 }]), /other way round: gold is up/); assert.match(check([{ n: 'gold', want: -1, got: -1 }]), /what we see: gold is down/);
});
const row = (key, score, side, last = 5, o = {}) => ({ key, label: key, score, years: 6, last, level: side ? { pct: side === 'high' ? 0.98 : 0.02, side } : null, driver: { id: side ? 'level' : 'm5' }, moves: { 5: { chg: -0.08, text: '-8.49%' } }, ...o });
const quiet = Array.from({ length: 12 }, (_, i) => row(`q${i}`, 0.3, null));
test('Insight: high yields are one story with the dollar beside them; the rest is counted', () => {
  const t = T(unusualSay({ rows: [row('us10y', 0.96, 'high', 5.06), row('us30y', 0.98, 'high'), row('ccc', 0.96, 'high', 13, { years: 3 }), row('oil', 0.955), row('dxyIce', 0.84, 'high'), ...quiet] }));
  assert.match(t, /highest in 6 years: the 10-year pays 5\.06%/); assert.match(t, /dollar is high as well/); assert.match(t, /riskiest company debt is close to its highest in 3 years; oil has had an unusually big fall over 5 trading days \(\u22128\.49%\)/); assert.match(t, /13 of the 17/);
  assert.match(T(unusualSay({ rows: quiet })), /Nothing on this board/); assert.equal(unusualSay({ rows: [] }), null);
});
test('Monitor: only the reader\'s own list, moves and room', () => {
  const t = T(monitorSay(['EURUSD', 'AUDUSD', 'NOPE'], { EURUSD: { chgPct: -0.1, nowU: -0.4, rangeUsed: 0.32 }, AUDUSD: { chgPct: 0.36, nowU: 1.2, rangeUsed: 0.65 }, GOLD: { chgPct: 5, nowU: 5, rangeUsed: 2 } }));
  assert.match(t, /has moved further/); assert.match(t, /the most \(65%\).*the least \(32%\)/); assert.doesNotMatch(t, /gold/i); assert.equal(monitorSay([], {}), null);
});
test('Analytics: counted days only, and too early under 120', () => {
  const r = (S, control, counts = true) => ({ score: { S, control, counts } }), t = T(recordSay({ rows: [r(9, 9, false), r(1, 0.5), r(-0.5, 0), r(1, 0), r(1, 0), r(0.5, 0)] }));
  assert.match(t, /ahead by about 3\.0 normal day's moves in total over 5 days, with 4 winning/); assert.match(t, /too early/); assert.equal(recordSay({ rows: [] }), null);
});
test('Book: the ranking is only spoken of when it has loaded; a flat score is called flat', () => {
  const reg = { now: { scores: { growth: 0.003, inflation: 0.48 } } }, a = bookSay({ reg }); assert.equal(a.rows.length, 1); assert.match(T(a), /growth is flat and inflation is picking up/);
  assert.match(T(bookSay({ reg, hist: { meanRho: 0.07, rhoN: 30 } })), /about as well as chance/); assert.equal(bookSay({}), null);
});
test('never a call to trade', () => assert.doesNotMatch(fs.readFileSync(new URL('./tabsPlain.js', import.meta.url), 'utf8').replace(/\/\/.*/g, ''), /\b(buy|sell|go long|go short|signal)\b/i));
test('gold up against the Fed story is explained only when the headlines carry a fight, and each story has a short form for Today', async () => {
  const { newsSay } = await import('./tabsPlain.js'), now = Date.parse('2026-12-31T09:00:00Z'), H = (title, tier = 1) => ({ title, ms: now - 36e5, tier, source: 'x' }), fed = [H('Fed officials backed more aggressive rate hikes'), H('Hawkish Fed minutes lift the dollar')], live = { markets: { GOLD: { chgPct: 1.1, nowU: 1.5 }, SPX500: { chgPct: -0.4, nowU: -0.9 } } };
  const a = newsSay({ now, live, today: { USD: 1.2 }, news: [...fed, H('Oil prices jump as Houthi threats revive supply fears')] }).rows.find(r => r.k === 'The Fed'), b = newsSay({ now, live, today: { USD: 1.2 }, news: fed }).rows.find(r => r.k === 'The Fed');
  assert.match(a.text, /may be the stronger pull/); assert.match(a.short, /Gold is up anyway: it usually gains when fighting/); assert.doesNotMatch(b.text, /fighting/); assert.match(b.short, /which is unusual/);
});
test('News: an attack being weighed is named when two headlines say so, never from one', () => {
  const a = h('Oil prices climb as Trump weighs new strikes on Iran'), b = h('Oil Prices Jump 6% After Trump Weighs Restarting Iran Attacks'), o = { live: { markets: M }, today: {}, now };
  const t = T(newsSay({ ...o, news: [a, b] })); assert.match(t, /Trump is weighing new strikes on Iran/);
  assert.doesNotMatch(T(newsSay({ ...o, news: [a] })), /is weighing/);
});
test('Monitor: dollar pairs that all went one way are one story, with the yield beside them only when it points that way', () => {
  const m = c => ({ chgPct: c, nowU: c * 4, rangeUsed: 1 }), L = { EURUSD: m(-0.5), GBPUSD: m(-0.3), USDJPY: m(0.3), GOLD: m(1.6) }, ids = Object.keys(L);
  assert.match(T(monitorSay(ids, L, 15)), /3 of the 3 dollar pairs here are the same move: the dollar up\. The US 2-year yield rose 0\.15 points that day/); assert.doesNotMatch(T(monitorSay(ids, L, -15)), /2-year/); assert.doesNotMatch(T(monitorSay(['GOLD', 'EURUSD'], L)), /same move/);
});
