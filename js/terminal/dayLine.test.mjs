import test from 'node:test'; import assert from 'node:assert/strict';
import { dayLanes, dayLineHtml, laneSay, orderSay, sharpest } from './dayLine.js';
const t0 = Date.parse('2026-12-31T00:00:00Z'), Q = 9e5, T = Array.from({ length: 48 }, (_, n) => t0 + n * Q), at = (h, m = 0) => t0 + h * 36e5 + m * 6e4;
const mk = (open, f) => { const path = T.map((_, n) => open * (1 + f(n) / 100)); return { open, path, pathT: T, last: path.at(-1), at: T.at(-1), chgPct: f(47) }; }, step = (n0, size) => n => (n < n0 ? 0 : n < n0 + 4 ? size * (n - n0 + 1) / 4 : size), flat = () => 0;
const markets = { BRENT: mk(80, step(8, 4)), COPPER: mk(5, step(9, 9)), GOLD: mk(3500, flat), SPX500: mk(7000, step(30, -1)) };
const news = [{ title: 'Weather stays cold', ms: at(0, 10), source: 'X', tier: 3 }, { title: 'Oil prices jump as Iran strike risk revives supply fears - Reuters', ms: at(2, 30), source: 'Reuters', tier: 1, link: 'https://x.test/a' }, { title: 'Crude heads for worst annual loss', ms: at(2, 40), source: 'X', tier: 1 }, { title: 'US stocks rally', ms: at(8), source: 'X', tier: 1 }, { title: 'Gold <b>quiet</b>', ms: at(5), source: 'X', tier: 2, link: 'javascript:alert(1)' }];
const i = { live: { markets, date: '2026-12-31', open: true }, news, now: at(12), bonds: null };
test('each market keeps its own clock: the sharpest hour is found, and a market that did not move has none', () => {
  const x = dayLanes(i), L = Object.fromEntries(x.lanes.map(l => [l.k, l])); assert.deepEqual(Object.keys(L), ['oil', 'copper', 'gold', 'shares']);
  assert.equal(L.oil.sharp.from, at(1, 45)); assert.ok(Math.abs(L.oil.sharp.d - 4) < 1e-6); assert.equal(L.gold.sharp, null); assert.equal(laneSay(L.gold).w, 'It hardly moved.'); assert.equal(L.shares.sharp.d < 0, true);
  assert.match(orderSay(x), /^Oil and copper made their sharpest move first, around 01:45; then US shares \(07:15\)\. Oil and copper moving in the same hour often means/);
});
test('the quoted headline is about that market and that hour: not a yearly one, not one telling the opposite move', () => {
  const x = dayLanes(i), L = Object.fromEntries(x.lanes.map(l => [l.k, l])); assert.match(laneSay(L.oil).h.q, /^Oil prices jump/); assert.equal(L.shares.head, null, 'a rally headline is not set beside a fall'); assert.equal(L.copper.head, null);
});
test('a bad link is never a link, nothing unsafe is printed, and too little data draws nothing', () => {
  const h = dayLineHtml(i); assert.doesNotMatch(h, /javascript:|<b>quiet|undefined|NaN/); assert.match(h, /href="https:\/\/x\.test\/a"/); assert.match(h, /Nothing on our wire named it around then/); assert.match(dayLineHtml({ ...i, news: news.slice(1).filter(x => x.ms > at(6)) }), /We no longer hold the headlines from that hour/);
  assert.equal(dayLineHtml({ ...i, live: null }), ''); assert.equal(dayLineHtml({ ...i, live: { ...i.live, markets: { BRENT: markets.BRENT } } }), ''); assert.equal(sharpest([]), null);
});
