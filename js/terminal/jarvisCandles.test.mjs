import test from 'node:test';
import assert from 'node:assert/strict';
import { candleRows, candleLayout, candleBox, boardSummary, topMovers, deskCalls, deskTally, evTally, callWord, ROWS, CAP } from './jarvisCandles.js';
import { buildScenes, spoken, readSeconds } from './showCore.js';
import { MARKET_KEYS } from './jarvisMarkets.js';

const vol = { NQ: { oc: 1.2, oh: 1.3, ol: 0.4, forecast: { oc_median: 0.6 } }, GOLD: { oc: -0.5, oh: 0.1, ol: 0.9, forecast: { oc_median: 1 } }, EURUSD: { oc: 0.02, oh: 0.1, ol: 0.1, forecast: { oc_median: 0.3 } }, BAD: { oc: 1 } };
const bias = { NQ: { dir: 'BEARISH', strength: 3 }, GOLD: { dir: 'BULLISH', strength: 1 } };
// the desk's book (the morning run) and a London-open update that turns gold from long to short: the board must show the CURRENT card, never the engine
const RUN = { ok: true, date: '2026-11-19', head: { ok: true, book: { instruments: { NQ: { rating: 'LONG', size: 0.5, conviction: 'medium', why: 'Earnings.' }, GOLD: { rating: 'LONG', size: 0.4, why: 'Real yields.' }, EURUSD: { rating: 'FLAT', size: 0, why: 'No edge.' } } } } };
const UPD = { ok: true, date: '2026-11-19', slots: { london: { at: '2026-11-19T08:07:00Z', changes: [{ instrument: 'GOLD', to: 'SHORT', size: 0.2, why: 'Dollar bid.' }] } },
  live: { NQ: { rating: 'LONG', size: 0.5, from: 'book' }, GOLD: { rating: 'SHORT', size: 0.2, from: 'london', was: 'LONG', why: 'Dollar bid.' }, EURUSD: { rating: 'FLAT', size: 0, from: 'book' } } };
const DESK = deskCalls(RUN, UPD).calls;

test('candleRows: size is in the market\'s own usual move; green up, red down, quiet when small; wicks clip; no noise = left out', () => {
  const r = candleRows(vol, bias), by = Object.fromEntries(r.map(x => [x.key, x]));
  assert.equal(r.length, 3); assert.equal(by.NQ.tone, 'up'); assert.equal(by.GOLD.tone, 'dn'); assert.equal(by.EURUSD.tone, 'quiet');
  assert.equal(by.NQ.body, 2); assert.ok(by.NQ.hi <= CAP && by.GOLD.lo >= -CAP);
  assert.equal(candleRows({ NQ: { oc: 9, oh: 9, ol: 0, forecast: { oc_median: 0.5 } } })[0].body, CAP);   // a huge move is clipped at three usual moves
  assert.equal(by.NQ.call, null, 'no desk book passed: no direction at all, the engine never stands in'); assert.ok(!r.some(x => x.haveCall));
  assert.equal(by.NQ.ev, -1); assert.equal(by.GOLD.ev, 1); assert.equal(by.EURUSD.ev, null, 'the engine is kept only as evidence');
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
test('deskCalls: the book\'s CURRENT card (session updates applied, later slots win); no run = no calls; an update for another day is ignored', () => {
  assert.equal(DESK.GOLD.rating, 'SHORT'); assert.equal(DESK.GOLD.size, 0.2); assert.equal(DESK.GOLD.source, 'session update'); assert.equal(DESK.GOLD.was, 'LONG');
  assert.equal(DESK.NQ.dir, 1); assert.equal(DESK.EURUSD.dir, 0); assert.equal(DESK.NQ.source, 'book');
  assert.deepEqual(deskCalls(null).calls, {}); assert.deepEqual(deskCalls({ ok: false }).calls, {});
  assert.equal(deskCalls(RUN, { ...UPD, date: '2026-11-18' }).calls.GOLD.rating, 'LONG', "yesterday's update does not move today's book");
  assert.equal(deskCalls({ ok: true, date: '2026-11-19', head: { ratings: { NQ: 'SHORT' } } }).calls.NQ.dir, -1, 'the ratings-only summary still gives the call');
});
test('candleRows with the desk: the direction is the desk\'s; the engine is evidence against it', () => {
  const r = candleRows(vol, bias, DESK), by = Object.fromEntries(r.map(x => [x.key, x]));
  assert.equal(by.GOLD.call, -1, 'the London-open update (short), not the morning long and not the engine (bullish)'); assert.equal(by.GOLD.callSrc, 'session update');
  assert.equal(by.GOLD.evRel, 'disagrees'); assert.equal(by.NQ.call, 1); assert.equal(by.NQ.evRel, 'disagrees'); assert.equal(by.EURUSD.evRel, 'no read');
  assert.equal(callWord(by.GOLD), 'short 0.2'); assert.equal(callWord(by.EURUSD), 'flat'); assert.equal(callWord({ haveCall: false }), 'no card');
  const s = boardSummary(r); assert.deepEqual([s.long, s.short, s.flat, s.haveCall, s.updated], [1, 1, 1, 3, 1]);
  assert.equal(deskTally(s), 'desk long 1, short 1, flat 1'); assert.equal(evTally(s), 'bias engine agrees on 0 of 2');
  assert.equal(deskTally(boardSummary(candleRows(vol, bias))), '', 'no book, no tally');
});
test('boardSummary and topMovers: tallies and ordering', () => {
  const r = candleRows(vol, bias), s = boardSummary(r);
  assert.deepEqual([s.up, s.dn, s.quiet, s.long, s.short, s.flat, s.haveCall], [1, 1, 1, 0, 0, 0, 0]);
  assert.equal(topMovers(r, 2)[0].key, 'NQ'); assert.ok(topMovers(r).every(m => m.tone !== 'quiet'));
});
test('buildScenes: a full morning has the wake, movers, candles, the desk\'s calls, chain, ahead and close scenes; the calls are the desk\'s, the engine only evidence; thin data still builds', () => {
  const r = candleRows(vol, bias, DESK), full = buildScenes({ now: new Date('2026-11-19T07:30:00Z'), movers: topMovers(r), board: boardSummary(r), chain: { holding: 1, broken: 2, quiet: 30, headline: '2 of 3 testable links broken.' }, events: ['US CPI at 1:30', 'Fed speakers'] });
  assert.deepEqual(full.map(s => s.id), ['wake', 'movers', 'candles', 'lean', 'chain', 'ahead', 'close']);
  const calls = full.find(s => s.id === 'lean'); assert.equal(calls.title, "The desk's calls");
  assert.equal(calls.text, "Over each candle, the desk's own call from its book: long on 1, short on 1, flat on 1. One call was changed at the session update. As evidence only, the bias engine agrees with the desk on 0 of 2.");
  assert.doesNotMatch(calls.text, /engine leans|bullish|bearish/i); assert.ok(full[0].text.startsWith('Good morning'));
  assert.ok(!buildScenes({ now: new Date('2026-11-19T07:30:00Z'), movers: topMovers(r), board: boardSummary(candleRows(vol, bias)) }).some(s => s.id === 'lean'), 'no desk book: no direction scene, the engine never stands in');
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
  const r = candleRows(vol, bias), inp = { now: new Date('2026-11-19T07:30:00Z'), movers: topMovers(r), board: boardSummary(r), chain: { holding: 1, broken: 1, quiet: 1, headline: 'x' }, events: ['CPI'] };
  const quick = buildScenes(inp), full = buildScenes({ ...inp, mode: 'full' });
  assert.ok(quick.every(s => QUICK_IDS.has(s.id)) && !quick.some(s => s.id === 'zz-long'));
  assert.ok(full.some(s => s.id === 'zz-long') && full.length > quick.length);
  assert.ok(quick.reduce((n, s) => n + s.text.split(/\s+/).length, 0) < 220, 'the morning brief should stay short');
});

test('the morning brief flies the chain in 3D (chainfly) instead of the skyline blocks when it exists; the book line never says "not reviewed" unless some were not', async () => {
  const { registerShowScene } = await import('./showCore.js'); const { bookScript } = await import('./jarvisBookCore.js');
  registerShowScene({ id: 'chainfly', after: 'chain', build: () => ({ title: 'Fly', view: 'chainfly', text: 'a fly-through of the chain' }) });
  const r = candleRows(vol, bias), inp = { now: new Date('2026-11-19T07:30:00Z'), movers: topMovers(r), board: boardSummary(r), chain: { holding: 1, broken: 1, quiet: 1, headline: 'x' } };
  const ids = buildScenes(inp).map(s => s.id); assert.ok(ids.includes('chainfly') && !ids.includes('chain'), ids.join());
  assert.ok(buildScenes({ ...inp, mode: 'full' }).map(s => s.id).includes('chain'), 'the full tour keeps the skyline scene too');
  const row = (k, state, call = 0) => ({ key: k, state, call, conv: null, h: 0.35 });
  const none = bookScript({ rows: [row('NQ', 'long', 1), row('GOLD', 'neutral'), row('WTI', 'neutral')] }), some = bookScript({ rows: [row('NQ', 'long', 1), row('GOLD', 'neutral'), row('WTI', 'unreviewed')] });
  assert.ok(!/not (yet )?reviewed/.test(none), none); assert.ok(/1 were simply not reviewed/.test(some), some);
});
