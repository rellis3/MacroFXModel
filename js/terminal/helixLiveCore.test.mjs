// node js/terminal/helixLiveCore.test.mjs: HELIX LIVE's pure half. What counts as news between two polls, the lines it reads, and the rule that
// every template line is description only.
import assert from 'node:assert/strict';
import * as H from './helixLiveCore.js';

const T0 = Date.UTC(2026, 11, 22, 14, 0), MIN = 60_000;
const mkt = (nowU, o = {}) => ({ last: 1.1 + nowU * 0.004, open: 1.1, hi: 1.1 + Math.max(nowU, 0.2) * 0.004, lo: 1.1 - 0.001, at: T0, chgPct: +(nowU * 0.36).toFixed(3), nowU, highU: Math.max(nowU, 0.2), lowU: -0.25,
  pos: 0.6, touched: [], dayType: Math.abs(nowU) > 0.6 ? (nowU > 0 ? 'trend up' : 'trend down') : 'range', u: 0.004, spanUsed: 0.4 + Math.abs(nowU) / 2, path: [1.1, 1.1004, 1.1 + nowU * 0.004], pathT: [T0 - 30 * MIN, T0 - 15 * MIN, T0], ...o });
const snap = (o = {}) => ({ ok: true, date: '2026-12-22', at: new Date(T0).toISOString(),
  markets: { EURUSD: mkt(0.4), GBPUSD: mkt(0.2), USDJPY: mkt(-0.3), GOLD: mkt(0.7), NQ: mkt(-0.2), ...(o.markets ?? {}) },
  ccy: o.ccy ?? [{ ccy: 'EUR', score: 0.5 }, { ccy: 'GBP', score: 0.3 }, { ccy: 'USD', score: -0.1 }, { ccy: 'JPY', score: -0.4 }],
  tape: o.tape ?? { score: 0.1, label: 'mixed', legs: { equities: -0.2, havens: -0.1, commodityFx: 0.1, gold: 0.7 }, since: new Date(T0 - 90 * MIN).toISOString() },
  reactions: o.reactions ?? [] });

// ── the first poll says nothing, and marks the day so far as seen ──
{
  const a = snap({ markets: { GOLD: mkt(1.6, { touched: ['up p50', 'up p75'] }) }, reactions: [{ ccy: 'USD', event: 'CPI m/m', ms: T0 - 60 * MIN, actual: '0.4%', estimate: '0.3%', z: 1.2, m15: -0.3, m60: null }] });
  const r = H.detect(null, a, {}, T0);
  assert.deepEqual(r.events, [], 'the channel opens on the present, not on a replay of the morning');
  for (const k of ['cross|GOLD|up|1', 'cross|GOLD|up|1.5', 'line|GOLD|up p50', 'line|GOLD|up p75', 'rel|USD|CPI m/m|' + (T0 - 60 * MIN)]) assert.ok(k in r.seen, k);
  // the same payload again: still nothing
  assert.deepEqual(H.detect(a, a, r.seen, T0 + MIN).events, []);
}

// ── a crossing is said once, at the highest rung passed, and again only after the market has come back near the open ──
{
  let s = H.detect(null, snap(), {}, T0).seen, prev = snap();
  let next = snap({ markets: { EURUSD: mkt(1.7) } }), r = H.detect(prev, next, s, T0 + MIN);
  assert.equal(r.events.length, 1); assert.equal(r.events[0].kind, 'cross'); assert.equal(r.events[0].data.level, 1.5); assert.equal(r.events[0].data.side, 'up'); assert.equal(r.events[0].pri, H.PRI.cross1);
  s = r.seen; prev = next; next = snap({ markets: { EURUSD: mkt(0.95) } });
  assert.deepEqual(H.detect(prev, next, s, T0 + 2 * MIN).events, [], 'slipping back under the rung is not news');
  r = H.detect(next, snap({ markets: { EURUSD: mkt(1.2) } }), s, T0 + 3 * MIN); assert.deepEqual(r.events, [], 'and re-crossing a rung already said is not said again');
  r = H.detect(prev, snap({ markets: { EURUSD: mkt(2.1) } }), s, T0 + 4 * MIN);
  assert.equal(r.events.length, 1); assert.equal(r.events[0].data.level, 2); assert.equal(r.events[0].pri, H.PRI.cross2);
  s = r.seen;
  r = H.detect(prev, snap({ markets: { EURUSD: mkt(0.3) } }), s, T0 + 9 * MIN);
  assert.equal(r.events.length, 1); assert.equal(r.events[0].kind, 'back'); assert.equal(r.events[0].data.peak, 2);
  assert.ok(!Object.keys(r.seen).some(k => k.startsWith('cross|EURUSD|up')), 'the side is cleared');
  const again = H.detect(snap({ markets: { EURUSD: mkt(0.3) } }), snap({ markets: { EURUSD: mkt(1.05) } }), r.seen, T0 + 30 * MIN);
  assert.equal(again.events[0]?.kind, 'cross'); assert.equal(again.events[0].data.level, 1);
  // the down side is its own side
  const dn = H.detect(snap(), snap({ markets: { USDJPY: mkt(-1.1) } }), H.detect(null, snap(), {}, T0).seen, T0 + MIN);
  assert.equal(dn.events[0].data.side, 'down');
}

// ── lines, releases and their follow-ups, the tape, the currency ranking ──
{
  const s0 = H.detect(null, snap(), {}, T0).seen;
  const rel = { ccy: 'USD', event: 'Non-Farm Payrolls', ms: T0 + MIN, actual: '210K', estimate: '180K', z: 0.9, m15: null, m60: null };
  let r = H.detect(snap(), snap({ markets: { GOLD: mkt(0.9, { touched: ['up p50'] }) }, reactions: [rel], tape: { score: 0.4, label: 'risk-on', legs: { equities: 0.5 } },
    ccy: [{ ccy: 'USD', score: 0.6 }, { ccy: 'EUR', score: 0.2 }, { ccy: 'GBP', score: 0 }, { ccy: 'JPY', score: -0.5 }] }), s0, T0 + MIN);
  const kinds = r.events.map(e => e.kind).sort();
  assert.deepEqual(kinds, ['ccy', 'line', 'release', 'tape']);
  assert.deepEqual(H.rankEvents(r.events).map(e => e.kind), ['release', 'tape', 'line', 'ccy']);
  // the 15-minute follow-up arrives later, once; the ranking is not repeated inside twenty minutes
  const later = snap({ markets: { GOLD: mkt(0.9, { touched: ['up p50'] }) }, reactions: [{ ...rel, m15: 0.45 }], tape: { score: 0.4, label: 'risk-on', legs: { equities: 0.5 } },
    ccy: [{ ccy: 'EUR', score: 0.6 }, { ccy: 'USD', score: 0.2 }, { ccy: 'GBP', score: 0 }, { ccy: 'JPY', score: -0.5 }] });
  const prevOn = snap({ tape: { score: 0.4, label: 'risk-on', legs: { equities: 0.5 } }, ccy: [{ ccy: 'USD', score: 0.6 }, { ccy: 'EUR', score: 0.2 }, { ccy: 'GBP', score: 0 }, { ccy: 'JPY', score: -0.5 }] });
  const r2 = H.detect(prevOn, later, r.seen, T0 + 16 * MIN);
  assert.deepEqual(r2.events.map(e => e.kind), ['follow']); assert.equal(r2.events[0].data.mins, 15);
  assert.deepEqual(H.detect(later, later, r2.seen, T0 + 17 * MIN).events, []);
  const r3 = H.detect(prevOn, later, r2.seen, T0 + 40 * MIN); assert.deepEqual(r3.events.map(e => e.kind), ['ccy'], 'after twenty minutes a change of leader is said again');
}

// ── the wire: tier 1 and 2 only, each once, the first poll silent except for a headline minutes old ──
{
  const items = [{ ms: T0 - 120 * MIN, title: 'Old tier one', tier: 1, source: 'Reuters' }, { ms: T0 - 3 * MIN, title: 'Fed’s Powell: policy is restrictive', tier: 3, read: { tier: 1, impact: { USD: 1 }, why: 'context' }, touches: ['USD'], source: 'Fed' },
    { ms: T0 - 2 * MIN, title: 'A tier three note', tier: 3 }];
  const r = H.detectNews(items, {}, T0, { first: true });
  assert.deepEqual(r.events.map(e => e.data.title), ['Fed’s Powell: policy is restrictive']); assert.equal(r.events[0].pri, H.PRI.news1); assert.deepEqual(r.events[0].data.keys, ['USD']);
  assert.equal(Object.keys(r.seen).length, 3);
  const r2 = H.detectNews([...items, { ms: T0 + MIN, title: 'ECB sources: no rush', tier: 2, touches: ['EUR'] }], r.seen, T0 + 2 * MIN);
  assert.deepEqual(r2.events.map(e => e.data.title), ['ECB sources: no rush']); assert.equal(r2.events[0].pri, H.PRI.news2);
  assert.deepEqual(H.detectNews(items, r2.seen, T0 + 3 * MIN).events, []);
}

// ── the lines: every kind has a headline and a spoken line, and no template line advises or predicts ──
const BANNED = /\b(buy|sell|long|short|should|must|target|expect(s|ed)?|will|likely|bullish|bearish|upside|downside|watch for|look for|next stop|breakout|opportunit(y|ies)|trade)\b/i;
{
  const s = snap({ markets: { EURUSD: mkt(1.7, { touched: ['up p50', 'up p75'] }), USDJPY: mkt(-2.2) }, reactions: [{ ccy: 'USD', event: 'CPI m/m', ms: T0, actual: '0.4%', estimate: '0.3%', z: 1.2, m15: -0.4, m60: 0.02 }] });
  const evs = [
    { id: 'a', at: T0, kind: 'cross', pri: 55, inst: 'EURUSD', data: { side: 'up', level: 1.5, nowU: 1.7, chgPct: 0.61 } },
    { id: 'b', at: T0, kind: 'cross', pri: 80, inst: 'USDJPY', data: { side: 'down', level: 2, nowU: -2.2, chgPct: -0.8 } },
    { id: 'c', at: T0, kind: 'back', pri: 30, inst: 'GOLD', data: { side: 'up', peak: 1, nowU: 0.3 } },
    { id: 'd', at: T0, kind: 'line', pri: 60, inst: 'EURUSD', data: { line: 'up p75', nowU: 1.7 } },
    { id: 'e', at: T0, kind: 'line', pri: 60, inst: 'NQ', data: { line: 'down p90', nowU: -2 } },
    { id: 'f', at: T0, kind: 'release', pri: 100, ccy: 'USD', data: s.reactions[0] },
    { id: 'f2', at: T0, kind: 'release', pri: 100, ccy: 'GBP', data: { ccy: 'GBP', event: 'Retail Sales', ms: T0, actual: null, estimate: null, z: null } },
    { id: 'g', at: T0, kind: 'follow', pri: 65, ccy: 'USD', data: { ...s.reactions[0], mins: 15, move: -0.4 } },
    { id: 'h', at: T0, kind: 'follow', pri: 60, ccy: 'USD', data: { ...s.reactions[0], mins: 60, move: 0.02 } },
    { id: 'i', at: T0, kind: 'tape', pri: 70, data: { from: 'mixed', to: 'risk-off', legs: { equities: -0.6, havens: 0.5, commodityFx: -0.3, gold: 0.2 } } },
    { id: 'j', at: T0, kind: 'ccy', pri: 40, data: { top: 'JPY', bot: 'AUD', wasTop: 'EUR', wasBot: 'AUD', rows: [{ ccy: 'JPY', score: 0.8 }, { ccy: 'AUD', score: -0.7 }] } },
  ];
  for (const e of evs) {
    const l = H.lineFor(e, s);
    assert.ok(l && l.kicker && l.headline && l.say, e.kind);
    assert.ok(!/undefined|NaN|null/.test(`${l.headline} ${l.sub} ${l.say}`), `${e.id}: ${l.headline} | ${l.sub} | ${l.say}`);
    assert.ok(!BANNED.test(`${l.headline} ${l.sub} ${l.say}`), `${e.id} reads as advice or a forecast: ${l.say}`);
    assert.match(l.say, /[.!?]$/);
  }
  assert.equal(H.lineFor(evs[0], s).focus, 'EURUSD');
  assert.equal(H.lineFor(evs[5], s).focus, 'USDJPY', 'a dollar release cuts to the dollar pair that has moved most');
  assert.match(H.lineFor(evs[3], s).say, /one day in four/); assert.match(H.lineFor(evs[4], s).say, /one day in ten/);
  assert.match(H.lineFor(evs[8], s).say, /little changed/);
  assert.match(H.lineFor(evs[6], s).say, /not on file/);
  // a headline is read as written, with its source and what it bears on, and nothing about which way
  const n = H.lineFor({ id: 'n', at: T0, kind: 'news', pri: 90, data: { title: 'BoJ’s Ueda: will act if needed', source: 'Reuters', tier: 1, keys: ['JPY', 'EQUITIES'], why: 'x' } }, s);
  assert.equal(n.headline, 'BoJ’s Ueda: will act if needed'); assert.equal(n.focus, 'USDJPY'); assert.match(n.say, /^BoJ’s Ueda: will act if needed\. From Reuters\. It bears on the yen and equities\.$/);
  assert.equal(H.lineFor({ kind: 'nope', data: {} }, s), null);
}

// ── idle segments, the backlog, the ticker, the chart, the queue ──
{
  const s = snap({ markets: { GOLD: mkt(1.4, { touched: ['up p50'] }) }, reactions: [{ ccy: 'USD', event: 'CPI m/m', ms: T0 - 30 * MIN, actual: '0.4%', estimate: '0.3%' }] });
  const news = [{ ms: T0 - 20 * MIN, title: 'A tier one line', tier: 1, touches: ['USD'] }, { ms: T0 - 20 * 3600e3, title: 'Stale', tier: 1 }];
  const seg = H.segments(s, { news, now: T0 });
  assert.deepEqual(seg.map(x => x.id), ['idle|movers', 'idle|range', 'idle|shape', 'idle|ccy', 'idle|tape', 'idle|wire']);
  assert.equal(seg[0].focus, 'GOLD');
  for (const x of seg) { assert.ok(x.say && x.headline); assert.ok(!/undefined|NaN/.test(`${x.headline} ${x.sub} ${x.say}`), x.say); if (x.id !== 'idle|wire') assert.ok(!BANNED.test(`${x.headline} ${x.sub} ${x.say}`), x.say); }
  assert.deepEqual(H.segments({}, { now: T0 }), []); assert.deepEqual(H.segments(null), []);
  const bl = H.backlog(s, news, T0);
  assert.deepEqual(bl.map(b => b.kicker).sort(), ['EARLIER', 'EARLIER · DATA', 'EARLIER · HEADLINE']);
  assert.equal(H.ticker(s).length, 5); assert.match(H.ticker(s).find(t => t.key === 'GOLD').text, /^Gold \+1\.40u \+0\.50%$/);
  const c = H.chartOf(s.markets.GOLD); assert.equal(c.pts.length, 3); assert.ok(c.yMax >= 1.4); assert.equal(H.chartOf({ open: 1, u: 0, path: [1, 2] }), null); assert.equal(H.chartOf(null), null);
  // the queue: breaking before idle, stale items dropped unsaid
  const q = [{ id: 1, pri: 0, at: T0, queuedAt: T0 }, { id: 2, pri: 55, at: T0, queuedAt: T0 }, { id: 3, pri: 100, at: T0 - 20 * MIN, queuedAt: T0 - 20 * MIN }, { id: 4, pri: 90, at: T0, queuedAt: T0 }];
  const n = H.nextUp(q, T0 + MIN); assert.equal(n.item.id, 4); assert.deepEqual(n.rest.map(x => x.id), [2, 1]);
  assert.equal(H.nextUp([], T0).item, null);
  assert.equal(H.sessionLabel(Date.UTC(2026, 11, 22, 9, 0)), 'London'); assert.equal(H.sessionLabel(Date.UTC(2026, 11, 22, 15, 0)), 'New York'); assert.equal(H.sessionLabel(Date.UTC(2026, 11, 19, 12, 0)), 'Weekend');
}

// ── candles in u, and the calendar strip ──
{
  const m = mkt(0.5), bars = [0, 1, 2, 3].map(i => ({ time: (T0 - 20 * MIN + i * 5 * MIN) / 1000, open: 1.1 + i * 0.001, high: 1.1 + i * 0.001 + 0.002, low: 1.1 + i * 0.001 - 0.001, close: 1.1 + i * 0.001 + 0.001 }));
  const c = H.candlesOf([{ time: (T0 - 300 * MIN) / 1000, open: 1, high: 1, low: 1, close: 1 }, ...bars], m);
  assert.equal(c.cs.length, 4, 'bars before the day shown are dropped'); assert.ok(Math.abs(c.cs[0].o) < 1e-9); assert.ok(Math.abs(c.cs[0].h - 0.5) < 1e-9); assert.ok(c.yMax >= c.hiU);
  assert.equal(H.candlesOf(bars.slice(0, 2), m), null); assert.equal(H.candlesOf(bars, { open: 1, u: 0 }), null); assert.equal(H.candlesOf(null, m), null);
  assert.equal(H.fmtPx(1.08512), '1.08512'); assert.equal(H.fmtPx(154.2), '154.20'); assert.equal(H.fmtPx(21034.56), '21034.6'); assert.equal(H.fmtPx(null), '–');
  const ev = [{ ms: T0 + 30 * MIN, country: 'USD', impact: 'High', event: 'CPI m/m' }, { ms: T0 + 10 * MIN, country: 'EUR', impact: 'Low', event: 'Minor' }, { ms: T0 - MIN, country: 'GBP', impact: 'High', event: 'Past' },
    { ms: T0 + 200 * MIN, country: 'CAD', impact: 'high', event: 'BoC Rate Decision' }, { ms: T0 + 60 * 3600e3, country: 'JPY', impact: 'High', event: 'Too far' }];
  const up = H.comingUp(ev, T0); assert.deepEqual(up.map(e => e.name), ['CPI m/m', 'BoC Rate Decision']); assert.equal(up[0].inMin, 30);
  assert.deepEqual(H.comingUp([{ ms: T0 + MIN, country: 'EUR', impact: 'Medium', event: 'PMI' }], T0).map(e => e.name), ['PMI'], 'medium when nothing high is due');
  assert.deepEqual(H.comingUp(null, T0), []); assert.deepEqual(H.comingUp({ ok: false }, T0), []);
  const a = H.aheadSegment(ev, T0); assert.match(a.say, /USD CPI m\/m at 14 30 London time, in 30 minutes/); assert.ok(!BANNED.test(`${a.headline} ${a.say}`)); assert.equal(H.aheadSegment([], T0), null);
  assert.equal(H.inWords(0), 'now'); assert.equal(H.inWords(1), 'in 1 minute'); assert.equal(H.inWords(200), 'in 3 hours');
}

// ── nothing here throws on an empty or broken payload ──
for (const bad of [null, {}, { markets: null }, { markets: { X: null } }, { markets: { X: {} }, ccy: [{}], reactions: [{}] }]) {
  assert.doesNotThrow(() => { H.detect(bad, bad, {}, T0); H.detect(null, bad, {}, T0); H.segments(bad, { now: T0 }); H.backlog(bad, [], T0); H.ticker(bad); });
}
console.log('helix live core: ok');

// 2026-12-29: Helix Live named whoever sat first and last; the Currencies board names an end only past its noise floor (the core's `clear`)
{ // ccyEnds names an end of the currency ranking only when the core marks it clear
  const { ccyEnds } = await import('./helixLiveCore.js');
  const rows = [{ ccy: 'CHF', score: 1.7, clear: false }, { ccy: 'CAD', score: 1 }, { ccy: 'EUR', score: 0 }, { ccy: 'USD', score: -2, clear: true }];
  assert.deepEqual(ccyEnds(rows), { top: null, bot: 'USD', text: 'no clear leader; USD weakest' });
  assert.equal(ccyEnds([{ ccy: 'AUD', score: 2, clear: true }, { ccy: 'JPY', score: -2, clear: true }]).text, 'AUD strongest, JPY weakest');
  assert.equal(ccyEnds([{ ccy: 'AUD', score: 2 }, { ccy: 'JPY', score: -2 }]).text, 'AUD strongest, JPY weakest', 'an older payload with no flag names both');
}
