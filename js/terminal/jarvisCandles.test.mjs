import test from 'node:test';
import assert from 'node:assert/strict';
import { candleRows, candleLayout, candleBox, boardSummary, topMovers, deskCalls, deskTally, callWord, ROWS, CAP } from './jarvisCandles.js';
import { buildScenes, spoken, readSeconds } from './showCore.js';
import { MARKET_KEYS } from './jarvisMarkets.js';

const vol = { NQ: { oc: 1.2, oh: 1.3, ol: 0.4, forecast: { oc_median: 0.6 } }, GOLD: { oc: -0.5, oh: 0.1, ol: 0.9, forecast: { oc_median: 1 } }, EURUSD: { oc: 0.02, oh: 0.1, ol: 0.1, forecast: { oc_median: 0.3 } }, BAD: { oc: 1 } };
import * as JC from './jarvisCandles.js';
// the PUBLIC desk run (/api/desk-run, js/deskPublic.js: each card's call is the kept bias system's) and a London-open update in which the DESK's own side
// turned gold from long to short: the board shows the kept system's call, and the desk's session update never changes it (owner 2026-12-22)
const pc = (call, extra = {}) => ({ rating: call === 'NO VIEW' ? 'FLAT' : call, call, label: call, grade: call === 'LONG' || call === 'SHORT' ? 'untested lean' : 'no view', evidence: { tag: call === 'LONG' || call === 'SHORT' ? 'U' : '-', text: '' }, ...extra });
const RUN = { ok: true, date: '2026-11-19', publicVersion: 'desk-public-1', head: { ok: true, book: { instruments: { NQ: pc('LONG', { why: 'Earnings.' }), GOLD: pc('SHORT', { why: 'Real yields.' }), EURUSD: pc('FLAT', { why: 'No edge.' }), BTCUSD: pc('NO VIEW') } } } };
// the desk's own cards in the old shape: never a call of record
const OWN = { ok: true, date: '2026-11-19', head: { ok: true, book: { instruments: { NQ: { rating: 'STRONG_SHORT', size: 0.5, conviction: 'medium', why: 'x' } } } } };
const UPD = { ok: true, date: '2026-11-19', slots: { london: { at: '2026-11-19T08:07:00Z', changes: [{ instrument: 'GOLD', to: 'SHORT', size: 0.2, why: 'Dollar bid.' }] } },
  live: { NQ: { rating: 'LONG', size: 0.5, from: 'book' }, GOLD: { rating: 'LONG', size: 0.2, from: 'london', was: 'SHORT', why: 'Dollar bid.' }, EURUSD: { rating: 'FLAT', size: 0, from: 'book' } } };
const DESK = deskCalls(RUN, UPD).calls;

test('candleRows: size is in the market\'s own usual move; green up, red down, quiet when small; wicks clip; no noise = left out', () => {
  const r = candleRows(vol), by = Object.fromEntries(r.map(x => [x.key, x]));
  assert.equal(r.length, 3); assert.equal(by.NQ.tone, 'up'); assert.equal(by.GOLD.tone, 'dn'); assert.equal(by.EURUSD.tone, 'quiet');
  assert.equal(by.NQ.body, 2); assert.ok(by.NQ.hi <= CAP && by.GOLD.lo >= -CAP);
  assert.equal(candleRows({ NQ: { oc: 9, oh: 9, ol: 0, forecast: { oc_median: 0.5 } } })[0].body, CAP);   // a huge move is clipped at three usual moves
  assert.equal(by.NQ.call, null, 'no desk book passed: no direction at all, the engine never stands in'); assert.ok(!r.some(x => x.haveCall));
  assert.ok(!('ev' in by.NQ) && !('evRel' in by.NQ) && !('evStrength' in by.NQ), 'no bias-engine read on a row (2026-12-22, one bias)'); assert.equal(JC.evTally, undefined);
  assert.ok(!('lean' in by.NQ) && !('haveLean' in by.NQ), 'no engine direction field survives on a row');
  assert.deepEqual(candleRows({ X: { oc: 1, oh: 1, ol: 1, forecast: { oc_median: 0 } } }, {}), []);
});
test('candleLayout: every market of every row gets a place, rows are centred and ordered front to back, nothing overlaps', () => {
  const l = candleLayout(MARKET_KEYS), keys = Object.keys(l);
  assert.equal(keys.length, MARKET_KEYS.length); assert.equal(ROWS.flatMap(r => r[1]).length, MARKET_KEYS.length);
  const pts = Object.values(l); for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) > 0.15, 'two candles stand on the same spot');
  assert.ok(l.EURUSD.z < l.NQ.z && l.NQ.z < l.WTI.z);
});
test('candleBox: green rises from the floor, red hangs below it, the wick spans low to high', () => {
  const up = candleBox({ body: 2, hi: 2.5, lo: -0.2 }, { x: 0, z: 0 }), dn = candleBox({ body: -1, hi: 0.1, lo: -1.4 }, { x: 0, z: 0 });
  assert.ok(Math.min(...up.pts.map(p => p[1])) >= 0 && Math.max(...up.pts.map(p => p[1])) > 0.5);
  assert.ok(Math.max(...dn.pts.map(p => p[1])) <= 0 && Math.min(...dn.pts.map(p => p[1])) < -0.2);
  assert.ok(up.wick[1][1] > up.wick[0][1]); assert.equal(up.pts.length, 8);
});
test('deskCalls: the kept bias system\'s call from the public run; the desk\'s session update never changes it; no run = no calls; the desk\'s own cards are never a call', () => {
  assert.equal(DESK.GOLD.call, 'SHORT', 'the desk update wanted long: the call stays the kept system\'s'); assert.equal(DESK.GOLD.size, null); assert.equal(DESK.GOLD.source, 'bias system'); assert.equal(DESK.GOLD.was, null);
  assert.equal(DESK.NQ.dir, 1); assert.equal(DESK.EURUSD.dir, 0); assert.equal(DESK.BTCUSD.dir, null);
  assert.deepEqual(deskCalls(null).calls, {}); assert.deepEqual(deskCalls({ ok: false }).calls, {});
  assert.deepEqual(deskCalls(OWN).calls, {}, 'a run in the desk\'s own shape gives no call of record');
  assert.equal(deskCalls({ ok: true, date: '2026-11-19', publicVersion: 'desk-public-1', head: { ratings: { NQ: 'SHORT' } } }).calls.NQ.dir, -1, 'the ratings-only summary of the public run still gives the call');
  assert.deepEqual(deskCalls({ ok: true, date: '2026-11-19', head: { ratings: { NQ: 'SHORT' } } }).calls, {}, 'a summary that is not marked public is not read');
});
test('candleRows with the desk: the direction is the desk\'s, and nothing else is on the row', () => {
  const r = candleRows(vol, DESK), by = Object.fromEntries(r.map(x => [x.key, x]));
  assert.equal(by.GOLD.call, -1, 'the kept system\'s short, not the desk update\'s long'); assert.equal(by.GOLD.callSrc, 'bias system'); assert.equal(by.GOLD.grade, 'untested lean');
  assert.equal(by.NQ.call, 1);
  assert.equal(callWord(by.GOLD), 'short'); assert.equal(callWord(by.EURUSD), 'flat'); assert.equal(callWord({ haveCall: false }), 'no card');
  const s = boardSummary(r); assert.deepEqual([s.long, s.short, s.flat, s.haveCall, s.updated], [1, 1, 1, 3, 0]);
  assert.equal(deskTally(s), 'calls long 1, short 1, flat 1'); assert.ok(!('ev' in s));
  assert.equal(deskTally(boardSummary(candleRows(vol))), '', 'no book, no tally');
});
test('boardSummary and topMovers: tallies and ordering', () => {
  const r = candleRows(vol), s = boardSummary(r);
  assert.deepEqual([s.up, s.dn, s.quiet, s.long, s.short, s.flat, s.haveCall], [1, 1, 1, 0, 0, 0, 0]);
  assert.equal(topMovers(r, 2)[0].key, 'NQ'); assert.ok(topMovers(r).every(m => m.tone !== 'quiet'));
});
test('buildScenes: a full morning has the wake, movers, candles, the desk\'s calls, chain, ahead and close scenes; the calls are the desk\'s and the bias engine is never said; thin data still builds', () => {
  const r = candleRows(vol, DESK), full = buildScenes({ now: new Date('2026-11-19T07:30:00Z'), movers: topMovers(r), board: boardSummary(r), chain: { holding: 1, broken: 2, quiet: 30, headline: '2 of 3 testable links broken.' }, events: ['US CPI at 1:30', 'Fed speakers'] });
  assert.deepEqual(full.map(s => s.id), ['wake', 'movers', 'candles', 'lean', 'chain', 'ahead', 'close']);
  const calls = full.find(s => s.id === 'lean'); assert.equal(calls.title, 'The calls');
  assert.equal(calls.text, "Over each candle, the site's one call, from its bias system: long on 1, short on 1, flat on 1.");
  assert.doesNotMatch(calls.text, /engine|bullish|bearish/i); assert.ok(full[0].text.startsWith('Good morning'));
  assert.ok(!buildScenes({ now: new Date('2026-11-19T07:30:00Z'), movers: topMovers(r), board: boardSummary(candleRows(vol)) }).some(s => s.id === 'lean'), 'no desk book: no direction scene, the engine never stands in');
  assert.ok(full.every(s => s.text.length > 10 && s.view));
  const thin = buildScenes({}); assert.deepEqual(thin.map(s => s.id), ['wake', 'close']);
});
test('spoken and readSeconds: plain words for markets; reading time scales with length', () => {
  assert.equal(spoken('NQ'), 'Nasdaq'); assert.equal(spoken('EURUSD'), 'the euro against the dollar');   // plain spoken names, owner yes 2026-12-12 (ba6e1367)
  assert.ok(readSeconds('one two three four five six seven eight nine ten') > readSeconds('hi')); assert.ok(readSeconds('') >= 2);
});

test('buildScenes: the default is the short morning brief; the full tour keeps every scene; the brief only holds the quick ids', async () => {
  const { QUICK_IDS, registerShowScene } = await import('./showCore.js');
  registerShowScene({ id: 'zz-long', after: 'candles', build: () => ({ title: 'Long', view: 'globe', text: 'a long scene that only the full tour plays' }) });
  const r = candleRows(vol), inp = { now: new Date('2026-11-19T07:30:00Z'), movers: topMovers(r), board: boardSummary(r), chain: { holding: 1, broken: 1, quiet: 1, headline: 'x' }, events: ['CPI'] };
  const quick = buildScenes(inp), full = buildScenes({ ...inp, mode: 'full' });
  assert.ok(quick.every(s => QUICK_IDS.has(s.id)) && !quick.some(s => s.id === 'zz-long'));
  assert.ok(full.some(s => s.id === 'zz-long') && full.length > quick.length);
  assert.ok(quick.reduce((n, s) => n + s.text.split(/\s+/).length, 0) < 220, 'the morning brief should stay short');
});

test('the morning brief flies the chain in 3D (chainfly) instead of the skyline blocks when it exists; the book line never says "not reviewed" unless some were not', async () => {
  const { registerShowScene } = await import('./showCore.js'); const { bookScript } = await import('./jarvisBookCore.js');
  registerShowScene({ id: 'chainfly', after: 'chain', build: () => ({ title: 'Fly', view: 'chainfly', text: 'a fly-through of the chain' }) });
  const r = candleRows(vol), inp = { now: new Date('2026-11-19T07:30:00Z'), movers: topMovers(r), board: boardSummary(r), chain: { holding: 1, broken: 1, quiet: 1, headline: 'x' } };
  const ids = buildScenes(inp).map(s => s.id); assert.ok(ids.includes('chainfly') && !ids.includes('chain'), ids.join());
  assert.ok(buildScenes({ ...inp, mode: 'full' }).map(s => s.id).includes('chain'), 'the full tour keeps the skyline scene too');
  const row = (k, state, call = 0) => ({ key: k, state, call, conv: null, h: 0.35 });
  const none = bookScript({ rows: [row('NQ', 'long', 1), row('GOLD', 'neutral'), row('WTI', 'neutral')] }), some = bookScript({ rows: [row('NQ', 'long', 1), row('GOLD', 'neutral'), row('WTI', 'unreviewed')] });
  assert.ok(!/not (yet )?reviewed/.test(none), none); assert.ok(/1 were simply not reviewed/.test(some), some);
});
