// The frame for technical engines (js/core/technical.js) and the engines in it: every engine fits the contract, the feed is honest about time, a restart changes nothing.
import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as T from './technical.js';
import { structureOf } from './techStructure.js'; import { levelsOf } from './techRoom.js';
import { swingsOf, dailySigmas, tradingDay } from './swings.js';
import { checkEnvelope, DATASETS, SHARED_MODULES } from './registry.js';
import { checkState, dayRecord, indexRow } from './stateContract.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

// ── every engine, including any added later ──
const ledger = new Map(DESK_EVIDENCE.map(x => [x.id, String(x.verdict).toLowerCase()])), seed = JSON.parse(fs.readFileSync(new URL('./technicalSeed.json', import.meta.url), 'utf8'));
assert.equal(new Set(T.ENGINES.map(e => e.id)).size, T.ENGINES.length);
for (const e of T.ENGINES) {
  assert.deepEqual(T.checkEngine(e), []); assert.ok(DATASETS[e.id], `${e.id} needs its entry in js/core/registry.js`);
  for (const v of e.evidence) assert.equal(ledger.get(v.id), v.verdict, `${e.id}: ${v.id} in the Evidence Book`);
  for (const r of e.reads ?? []) assert.ok(DATASETS[r], `${e.id} reads ${r}, which is not a core dataset`);
}
assert.equal(Object.keys(seed.markets).length, 34);
for (const [k, m] of Object.entries(seed.markets)) assert.ok(T.fits(m), `${k}: the seed lacks a bar engine at its current stateVersion. Run: python scripts/technical/build_seed.py`);
assert.ok(T.checkEngine({ id: 'x', kind: 'bars' }).length > 5);

// ── the feed: made-up minutes, 60 days ──
let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; let p = 100; const bars = [], t0 = Date.parse('2026-05-04T00:00Z') / 1000;
for (let i = 0; i < 60 * 1440; i++) { const t = t0 + i * 60, w = new Date(t * 1000).getUTCDay(); if (w === 6 || w === 0) continue; const o = p; p *= 1 + (rnd() - .5) * .0016; bars.push({ t, h: Math.max(o, p) * 1.0001, l: Math.min(o, p) * .9999, c: p }); }
const run = bs => { const m = T.newMarket(); T.feedBars(m, bs); return m; }, whole = run(bars), S = 'tech-structure';
{ // the same swings as the swing function given the whole history at once
  const days = []; for (const b of bars) { const d = tradingDay(b.t), q = days.at(-1); if (q?.day === d) { q.n++; q.close = b.c; } else days.push({ day: d, n: 1, close: b.c }); }
  const sg = dailySigmas(days), sizes = Object.keys(whole.eng[S].s).map(Number), { swings } = swingsOf(bars, t => sg.get(tradingDay(t)), sizes); let n = 0;
  sizes.forEach((z, i) => { const got = whole.eng[S].s[z].done; n += got.length; assert.deepEqual(got, swings[i].slice(-got.length).map(({ size, ...w }) => w), `size ${z}`); });
  assert.ok(n > 12, `swings compared: ${n}`); }
{ // saved and restored, in uneven pieces, with overlap and repeats: the same book
  let m = T.newMarket(), i = 0; while (i < bars.length) { const k = i + 1 + Math.floor(rnd() * 900); m = JSON.parse(JSON.stringify(m)); T.feedBars(m, bars.slice(Math.max(0, i - 30), k)); i = k; } assert.deepEqual(m, JSON.parse(JSON.stringify(whole))); }
{ // no hindsight: the state at a bar does not depend on later bars, and the day's volatility does not depend on the day
  const k = 40000, a = run(bars.slice(0, k)), day = tradingDay(bars[k].t), b = run(bars.slice(0, k)), first = bars.findIndex(x => tradingDay(x.t) === day);
  T.feedBars(b, bars.slice(k, k + 5000).map(x => ({ t: x.t, h: x.h * 3, l: x.l * 3, c: x.c * 3 }))); assert.deepEqual(run(bars.slice(0, k)), a);
  const c = run(bars.slice(0, first + 1)), d = run(bars.slice(0, k)); assert.equal(c.sigma, d.sigma); }
assert.equal(T.feedBars(whole, [{ t: whole.last + 60, h: 1, l: 2, c: 1 }, { t: whole.last + 60, h: NaN, l: 1, c: 1 }]), 0, 'a broken bar is refused');

// ── the book: a market on an old engine version restarts from the seed, the rest keep theirs ──
{ const good = structuredClone(seed.markets.GOLD); good.last += 600; const old = structuredClone(seed.markets.NQ); old.eng[S].v = 0;
  const b = T.startBook({ v: 1, at: 'x', markets: { GOLD: good, NQ: old } }, seed); assert.deepEqual([b.from.GOLD, b.from.NQ, b.from.EURUSD], ['saved', 'seed', 'seed']); assert.equal(b.markets.GOLD.last, good.last);
  assert.equal(Object.keys(T.startBook(null, seed).markets).length, 34); b.markets.EURUSD.last = 1; assert.notEqual(seed.markets.EURUSD.last, 1); }

// ── the answers ──
const now = whole.last * 1000 + 120e3, today = new Date(now).toISOString().slice(0, 10), book = { at: new Date(now - 60e3).toISOString(), markets: { GOLD: whole, NQ: T.newMarket() } };
const st = T.coreStore(T.byId('structure'), { book, index: [{ date: '2026-07-01', items: { GOLD: 'nothing' } }] }, now, today);
assert.deepEqual(checkEnvelope(st), []); assert.deepEqual(checkState(st.data), []); assert.equal(st.stale, false);
const g = st.data.items[0], nq = st.data.items[1]; assert.ok(T.byId(S).words.includes(g.state)); assert.equal(g.components.length, 5); assert.equal(nq.state, null); assert.equal(st.quality.status, 'fail');
assert.equal(g.changed.from, 'nothing'); assert.equal(indexRow(dayRecord(st, today, now)).items.GOLD, g.state); for (const c of g.components.filter(c => c.held)) assert.ok(c.value >= 0 && c.value <= 100 && c.leg.confirmed === false);
assert.equal(/already gone past the last/.test(g.line), !!g.components[2].passed && g.components[2].state !== g.components[2].leg.dir);
const w = (side, price) => ({ side, price });
assert.deepEqual([[w('low', 1), w('high', 5), w('low', 2), w('high', 6)], [w('low', 2), w('high', 6), w('low', 1), w('high', 5)], [w('low', 2), w('high', 5), w('low', 1), w('high', 6)], [w('low', 1), w('high', 5), w('low', 2)]].map(structureOf), ['up', 'down', 'mixed', null]);
assert.match(T.coreStore(T.byId('structure'), { book: { ...book, at: new Date(now - 3600e3).toISOString() } }, now, today).staleWhy, /60 minutes ago/);
assert.equal(T.coreStore(T.byId('structure'), {}, now, today).ok, false);

const px = whole.close, inputs = { GOLD: { sigmaPct: 1, range: { used: 1.2, open: px * .999, high: px * 1.004, low: px * .996, at: new Date(now).toISOString() }, refs: { dayOpen: px * .999, prior: { pdh: px * 1.006, pdl: px * .99 } }, conf: { levels: [{ price: px * 1.005, source: 'swing_fib' }, { price: px * 1.008, source: 'pivots' }] }, swings: g.components } };
const rm = T.coreStore(T.byId('room'), { book: { ...book, markets: { GOLD: whole } }, inputs }, now, today, { londonMin: 13 * 60 }), it = rm.data.items[0], c = Object.fromEntries(it.components.map(x => [x.id, x]));
assert.deepEqual(checkEnvelope(rm), []); assert.deepEqual(checkState(rm.data), []); assert.equal(it.state, 'past-normal-day'); assert.equal(c.range.value, 120); assert.ok(c.highIn.value > 0 && c.highIn.value <= 100);
assert.ok(c.levels.above.length && c.levels.above.every((l, i, a) => l.price > px && l.touchPct >= 0 && l.touchPct <= 100 && (!i || l.distanceDays >= a[i - 1].distanceDays)));
assert.ok(!levelsOf(inputs.GOLD, 780).some(l => /fib/i.test(l.family)), 'a swing fib is never listed as a level');
{ const e = T.coreStore(T.byId('room'), { book: { ...book, markets: { GOLD: whole } } }, now, today, { londonMin: 780 }); assert.deepEqual(checkState(e.data), []); assert.equal(e.data.items[0].state, null); assert.ok(e.data.items[0].components.every(x => !x.held && x.why)); }

{ const e = T.coreStore(T.byId('room'), { book: { ...book, markets: { GOLD: whole } }, inputs }, now + 2 * 3600e3, today, { londonMin: 780 }).data.items[0].components; assert.deepEqual(e.map(x => x.held), [true, false, false, false]); assert.match(e[3].why, /shut or on a break/); }

// ── the board: side by side, no total ──
const bd = T.board({ [S]: st, 'tech-room': rm }, now); assert.deepEqual(checkEnvelope(bd), []); assert.deepEqual(Object.keys(bd.data.markets.GOLD.reads), T.ENGINES.map(e => e.id)); assert.ok(!/score|total|agree/i.test(Object.keys(bd.data.markets.GOLD).join()));
assert.ok(SHARED_MODULES.includes('js/core/techStructure.js'));

// ── one of many: a third engine needs only its own object. Same feed, same bars, and the first engine's state does not move. ──
{ const COUNT = { id: 'tech-count', version: 'c1', kind: 'bars', stateVersion: 1, name: 'Count', question: 'How many up minutes today?', words: ['few', 'many'], evidence: [{ id: 'x', verdict: 'null' }], falsifier: 'The count differs from the bars it was given.', init: () => ({ n: 0 }), step: s => { s.n++; }, read: s => ({ state: s.n > 9 ? 'many' : 'few', components: [], line: String(s.n) }) };
  const all = [...T.ENGINES, COUNT], m = T.newMarket(all); assert.deepEqual(T.checkEngine(COUNT), []); const n = T.feedBars(m, bars, all); assert.equal(m.eng['tech-count'].s.n, n); assert.deepEqual(m.eng[S], whole.eng[S]); assert.equal(T.fits(whole, all), false); }
console.log('technical frame: ok');
