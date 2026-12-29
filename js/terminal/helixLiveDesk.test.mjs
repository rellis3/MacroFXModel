// node js/terminal/helixLiveDesk.test.mjs: Helix Live's desk half: the record quoted on air matches the Evidence Book, events fire once, every line is description only.
import assert from 'node:assert/strict';
import { DESK_EVIDENCE, shownVerdict } from '../deskEvidence.js';
import * as D from './helixLiveDesk.js';
const BANNED = /\b(buy|sell|long|short|should|must|target|will|likely|bullish|bearish|upside|downside|watch for|look for|next stop|breakout|opportunit(y|ies)|entry)\b/i;
const by = new Map(DESK_EVIDENCE.map(e => [e.id, e]));
for (const [k, r] of Object.entries(D.RECORD)) for (const [id, v] of Object.entries(r.ids)) { assert.ok(by.has(id), `${k}: ${id} is not in the Evidence Book`); assert.equal(shownVerdict(by.get(id)).word, v, `${k}: the book's verdict on ${id} has changed, so the line on air must too`); }
assert.match(by.get('oi-profile-lines-s1').result, /48\.7%.*48\.5%/);
const T = Date.UTC(2026, 11, 23, 9, 30), MIN = 60e3, m = (last, o = {}) => ({ last, vwap: 100, z: (last - 100) / 1, adr: 10, used: 0.5, sigma: 1, ema: { fast: 1, slow: 1, side: 'above', cross: { at: T - 5 * 3600e3, dir: 'up' } }, levels: [['pdh', 'prior day high', 104], ['poc', 'prior day POC', 101], ['asiah', 'Asia high', 104.2]].map(([kind, label, price]) => ({ key: `${kind}:${price}`, kind, label, price, dist: (price - last) / 10 })), ...o });
const scan = (o, x) => ({ ok: true, markets: { NQ: m(o, x), EURUSD: m(100.5) } }), oi = { pairs: [{ pair: 'NAS100_USD', spot: 100, pcRatio: 1.2, maxPain: 98, levels: [{ price: 104.1, type: 'call_wall', tier: 'strong' }, { price: 96, type: 'put_wall' }, { price: 98, type: 'max_pain' }] }] };
const L = D.levelsFor('NQ', scan(100.2), oi); assert.ok(L.some(l => l.fam === 'oi')); // 2026-12-29: an option level carries its book (the fixture's level has no expiry or main wall on its row, so it reads "one expiry"); it was the bare "call wall"
assert.deepEqual(L.find(l => l.kind === 'pdh').with.sort(), ['Asia high', 'large call strike (one expiry)']);
{ const p = { dte: 2, callWall: 28261.66, putWall: 27761.66, gamma: { switchPrice: 27585.2 } }, lab = l => D.oiLevelLabel(p, l, Date.UTC(2026, 11, 29, 9));
  assert.equal(lab({ type: 'gamma_flip', price: 28021.7, dte: 2 }), 'gamma flip of the 2-day expiry (strike by strike)');
  assert.equal(lab({ type: 'call_wall', price: 28261.66, dte: 2 }), 'main call wall (2-day expiry)'); assert.equal(lab({ type: 'call_wall', price: 27961.66, dte: 2 }), 'large call strike (2-day expiry)');
  assert.equal(lab({ type: 'call_wall', price: 28011.6, dte: 0 }), "call wall of today's expiry"); assert.equal(lab({ type: 'max_pain', price: 27511, dte: 2 }), 'max pain (2-day expiry)');
  assert.deepEqual(D.oiLevelBook(p, { type: 'gamma_flip', price: 28021.7 }), { what: "the whole book's gamma sign change", price: 27585.2 }); assert.equal(D.oiLevelBook(p, { type: 'call_wall', price: 28261.66 }), null); } assert.equal(D.levelsFor('ZZ', scan(1), oi).length, 0);
// a turning price is told from the side price came from: "moves above resistance", never "moves above support" (2026-12-29)
{ const l = { label: 'support', kind: 'turn', price: 1.43556, tests: 3, dist: 0.1, with: [], fam: 'level' }, say = (kind, dir) => D.deskLine({ id: 'x', kind, fam: 'level', pri: 50, at: T, inst: 'USDCAD', data: { l, dir } }).headline;
  assert.match(say('through', 'above'), /moves above resistance at/); assert.match(say('through', 'below'), /moves below support at/); assert.match(say('near'), /closing in on support at/); }
// first pass silent; then each event once
let r = D.detectScan(null, scan(102.5), oi, {}, T); assert.deepEqual(r.events, []);
r = D.detectScan(null, scan(100.2), oi, {}, T); const p1 = scan(100.2), p2 = scan(102.4); let q = D.detectScan(p1, p2, oi, r.seen, T + MIN);
assert.deepEqual(q.events.map(e => e.kind).sort(), ['stretch', 'through']); assert.deepEqual(D.detectScan(p2, p2, oi, q.seen, T + 2 * MIN).events, []);
let h = D.detectScan(p2, scan(99.9), oi, q.seen, T + 3 * MIN); assert.ok(h.events.some(e => e.kind === 'home'));
assert.deepEqual(D.detectScan(p1, scan(97.6), oi, r.seen, T + MIN).events.filter(e => e.kind === 'home'), [], 'a jump through VWAP to a deep stretch is not a return');
let nr = D.detectScan(scan(102.9), scan(103.7), oi, q.seen, T + 3 * MIN); assert.ok(nr.events.some(e => e.kind === 'near'));
{ const at = pr => ({ pairs: [{ pair: 'NAS100_USD', levels: [{ price: pr, type: 'call_wall' }] }] }), bare = v => { const z = scan(v); z.markets.NQ.levels = []; return z; }; const a = D.detectScan(bare(100.9), bare(101.1), at(101), {}, T); assert.equal(a.events.filter(e => e.fam === 'oi').length, 1); assert.equal(D.detectScan(bare(101.1), bare(100.9), at(101.02), a.seen, T + 4 * MIN).events.filter(e => e.kind === 'through').length, 0, 'the same wall a few points along is not a new alert'); }
const x = D.detectScan(p2, scan(102.4, { ema: { fast: 1, slow: 2, side: 'below', cross: { at: T + 3 * MIN, dir: 'down' } } }), oi, q.seen, T + 4 * MIN); assert.deepEqual(x.events.map(e => e.kind), ['ema']);
const st = (pct, open = true) => ({ open, stocks: [{ sym: 'NVDA', name: 'Nvidia', pct, idx: ['NDX'], spark: [1, 2], news: [{ ms: T, title: 'Nvidia ships a chip', link: 'https://x.test' }] }, ...['A', 'B', 'C', 'D', 'E'].map((s, i) => ({ sym: s, name: s, pct: i - 2, spark: [] }))], sectors: ['V', 'W', 'X', 'Y', 'Z'].map((s, i) => ({ sym: s, name: s, pct: i - 2 })) });
const s1 = D.detectStocks(st(1), st(-3.4), {}, T); assert.equal(s1.events.length, 1); assert.deepEqual(D.detectStocks(st(-3.4), st(-3.5), s1.seen, T + MIN).events, []); assert.deepEqual(D.detectStocks(st(1), st(-9, false), {}, T).events, [], 'a closed market is not moving'); assert.deepEqual(D.detectStocks(null, st(-9), {}, T).events, []);
const lines = [...q.events, ...h.events, ...nr.events, ...x.events, ...s1.events, { id: 's', at: T, kind: 'stretch', fam: 'vwap', pri: 1, inst: 'GOLD', data: { z: -3.1, side: 'below', vwap: 3600 } }].map(D.deskLine);
for (const l of lines) { const t = `${l.kicker} ${l.headline} ${l.kind === 'stock' ? '' : l.sub} ${l.say} ${l.record ?? ''}`; assert.ok(l.say && l.headline); assert.ok(!/undefined|NaN|null/.test(t), t); assert.ok(!BANNED.test(t), t); if (l.kind !== 'stock') assert.ok(l.record, `${l.kind} carries the desk's record`); }
assert.match(D.vwapRecord('GOLD', T), /34%/); assert.ok(!/random walk/.test(D.vwapRecord('GOLD', T)), 'the 16% random walk assumed constant volatility: gone');
{ const r = D.vwapRecord('GOLD', T, { 30: 0.001, 60: 0.004, 120: 0.08, 240: null }); assert.match(r, /under 1% within 1 hour, 8% within 2 hours\. That comes from a model with no pull toward VWAP, fitted to past data\./); assert.ok(!/4 hours/.test(r), 'a horizon past the close is not quoted'); assert.ok(!BANNED.test(r)); assert.equal(D.backText(null), ''); }
 assert.match(D.vwapRecord('GOLD', Date.UTC(2026, 11, 23, 15)), /New York hours 20%/);
 assert.match(D.vwapRecord('GOLD', Date.UTC(2026, 11, 23, 20)), /20%/, 'four hours left: the study still applies');
 for (const [hh, mm] of [[20, 1], [21, 30], [23, 59]]) assert.equal(D.vwapRecord('GOLD', Date.UTC(2026, 11, 23, hh, mm)), D.RECORD.vwap.text, 'under four hours left in the UTC day: no share is quoted');
 assert.equal(D.vwapRecord('NQ', T), D.RECORD.vwap.text);
// the programme: every screen builds, in order, and an empty desk gives none
const live = (last, chg, pct) => ({ last, open: last - chg, chgPct: pct, nowU: pct, path: [1, 2, 3] }), keys = Object.values(D.BOARDS).flatMap(b => b.keys);
const X = { snap: { markets: Object.fromEntries(keys.map((k, i) => [k, live(100 + i, i - 5, (i - 5) / 10)])), ccy: ['EUR', 'USD', 'JPY', 'GBP'].map((c, i) => ({ ccy: c, score: 1 - i })), tape: { label: 'mixed' } }, scan: { markets: { ...scan(102.4).markets, GOLD: m(99) } }, oi, stocks: st(2), news: [{ ms: T - MIN, title: 'A headline', tier: 1, source: 'R', touches: ['USD'] }], events: [{ ms: T + 30 * MIN, country: 'USD', impact: 'High', event: 'CPI' }], rel: { ms: T + 3 * 3600e3, active: false, lead: { ccy: 'USD', event: 'CPI m/m', estimate: '0.3%', prev: '0.2%' }, others: [], history: [], cases: [], size: null, reactions: [], horizons: [1, 5, 15, 60], caveat: 'x' }, score: [{ kind: 'near', label: 'Close to a level', n: 40, days: 14, bigger: 61, cont: 48, nc: 40, thin: false }], earn: { rows: [{ name: 'Nike', date: '2026-12-23', when: 'after the close' }] }, now: T };
for (const [id] of D.RUN) { const s = D.segment(id, X); assert.ok(s, id); assert.equal(s.seg, id); const t = `${s.kicker} ${s.headline} ${s.sub} ${s.say} ${s.record ?? ''}`; assert.ok(!/undefined|NaN|null/.test(t), t); if (!['news', 'stocks'].includes(s.seg)) assert.ok(!BANNED.test(t), t); }
for (const [id] of D.RUN) assert.equal(D.segment(id, { now: T }), null, id);
const five = Array.from({ length: 5 }, (_, i) => ({ ms: T - i * MIN, title: `h${i}`, tier: 1 })); assert.deepEqual(D.segment('news', { ...X, news: five, turn: 1 }).data.rows.map(r => r.title), ['h4', 'h0', 'h1', 'h2'], 'a page of headlines is always full'); assert.equal(D.segment('news', { ...X, turn: 3 }).data.rows.length, 1);
assert.match(D.segment('stocks', { ...X, stocks: st(2, false) }).kicker, /LAST SESSION/);
const nw = D.segment('now', X); assert.equal(nw.data.tiles.length, 6); assert.ok(nw.data.tiles.every(t => t.big && t.small && D.RUN.some(r => r[0] === t.seg)));
assert.deepEqual(D.showName(Date.UTC(2026, 11, 23, 14, 0)), ['Wall Street', 'Opens']); assert.equal(D.showName(Date.UTC(2026, 11, 26, 12))[0], 'The Weekend');
for (const bad of [null, {}, { markets: { NQ: null } }, { markets: { NQ: {} } }]) assert.doesNotThrow(() => { D.detectScan(bad?.markets?.NQ === null ? null : bad, bad?.markets?.NQ === null ? {} : bad ?? {}, null, {}, T); });
assert.equal(D.segment('score', { ...X, score: [] }), null); assert.match(D.segment('score', { ...X, score: [], pinned: 'score' }).headline, /still filling/); assert.equal(D.segment('news', { ...X, news: [{ ms: T, title: 'other', tier: 3 }] }).data.rows[0].title, 'other');
console.log('helix live desk: ok');
