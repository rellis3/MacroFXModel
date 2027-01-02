// js/terminal/pairPlanCore.test.mjs: the line the Pair page's first screen ends in, the linked-market chip, the hand-offs and the shared follow helper.
// node --test js/terminal/pairPlanCore.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planLine, planHtml, roomLeft, untouched, dueLine, linkedHtml, handoffs, handoffHtml, linkedMarket, followLinked, LABEL, CSS } from './pairPlanCore.js';
import { leadHtml } from './pairLead.js';
import { plainLines } from './fxMorningCore.js';
import { GROUPS } from './tabGroupsCore.js';
import { PANELS } from './foldedPanels.js';
import { setLeans } from './leansOff.js'; setLeans(true); /* the leans are off the main pages since 2027-01-01 (leansOff.js); this file checks they still work when switched on, and leansOff.test.mjs checks them off */

const now = Date.parse('2026-12-30T10:30:00Z');
const m = { last: 1.0610, open: 1.06276, hi: 1.06332, lo: 1.06058 };
const rows = [
  { price: 1.06857, labels: ['QLIKE high p90'], kinds: ['line'], traded: false }, { price: 1.06494, labels: ['QLIKE high p50'], kinds: ['line'], traded: false },
  { price: 1.06332, labels: ["today's high"], kinds: ['day'], traded: true }, { price: 1.06058, labels: ["today's low", 'QLIKE low p50'], kinds: ['day', 'line'], traded: true },
  { price: 1.05878, labels: ['QLIKE low p75'], kinds: ['line'], traded: false }, { price: 1.0590, labels: ['yesterday\'s forecast, low p50'], kinds: ['old'], traded: false },
];
const events = [{ cc: 'USD', event: 'FOMC Meeting Minutes', impact: 'High', ms: Date.parse('2026-12-30T19:00:00Z') }];

test('room left is the median day less today\'s range, and a day past its median says so', () => {
  const r = roomLeft(m, 0.482); assert.ok(Math.abs(r.day - 1.06276 * 0.00482) < 1e-9); assert.ok(Math.abs(r.left - (r.day - (m.hi - m.lo))) < 1e-9); assert.ok(r.share > 0.5 && r.share < 0.6);
  assert.equal(roomLeft({ ...m, hi: 1.07, lo: 1.06 }, 0.482).left, 0);
  assert.equal(roomLeft(m, null), null); assert.equal(roomLeft({ last: 1 }, 0.4), null);
});
test('the next level not traded yet is the page\'s one nearest level each side: never an older day\'s line, never one the day has traded', () => {
  const u = untouched(rows, m.last); assert.equal(u.above.price, 1.06494); assert.equal(u.below.price, 1.05878);
  assert.deepEqual(untouched(rows, null), { above: null, below: null });
});
test('the line: call or no call, room left, next untouched line, next release; a description and no instruction', () => {
  const p = planLine({ inst: 'EURUSD', name: 'EUR/USD', card: { call: 'FLAT' }, m, medianPct: 0.482, rows, events, now });
  assert.deepEqual(p.parts.map(x => x.key), ['call', 'room', 'line', 'event']);
  assert.match(p.text, /^No call today\. \d+% of a normal day's range has traded\. Half of all days go further than a normal day, so this is not a limit\. Next level not traded yet: above 1\.06494 \(usual high, \d+ pips away\); below 1\.05878 \(big-day low, \d+ pips away\)\. Next release: USD FOMC Meeting Minutes, Wed 30 Dec 19:00 London, in 8h 30m\.$/);
  assert.doesNotMatch(p.text, /\b(buy|sell|entry|stop|target|edge|promising|signal)\b/i);
  const h = planHtml(p); assert.match(h, /class="pp-line"/); assert.match(h, /a description, not a tested signal/); assert.equal((h.match(/class="pp-part/g) ?? []).length, 4);
  const long = planLine({ inst: 'NQ', card: { call: 'LONG', tag: 'U' }, m: null, rows: [], events: [], now });
  assert.match(long.text, /The site's call is LONG \(untested inputs\)/); assert.match(long.text, /needs a live price/); assert.match(long.text, /No medium or high-impact release/);
  assert.match(planLine({ inst: 'BTCUSD', card: null, m, medianPct: 2, rows: [], events, now, lineWhy: 'the QLIKE lines do not cover this market' }).text, /No card for this market today.*No forecast lines: the QLIKE lines do not cover this market/);
  assert.match(planLine({ inst: 'EURUSD', card: { call: 'FLAT' }, m: { ...m, hi: 1.07, lo: 1.06 }, medianPct: 0.482, rows, events, now }).text, /The median day is used up: \d+% of it/);
  assert.equal(planHtml(null), '');
});
test('due and just printed in one line', () => {
  assert.match(dueLine({ events, printed: { any: false }, ccys: ['EUR', 'USD'], now }), /^Due: USD FOMC Meeting Minutes, Wed 30 Dec 19:00 \(high impact, in 8h 30m\) · Printed in the last 24 hours: no high-impact release for EUR or USD$/);
  assert.match(dueLine({ events: [], printed: { any: true }, now }), /^Due: nothing of medium or high impact in the next 7 days · Printed in the last 24 hours: a high-impact release, shown below$/);
  assert.doesNotMatch(dueLine({ events, printed: null, now }), /Printed/);
});
test('the header says which market is linked, and what an unlinked page keeps', () => {
  assert.match(linkedHtml({ inst: 'EURUSD', name: 'EUR/USD', sel: { linked: true, inst: 'EURUSD' }, from: 'overview' }), /linked market: EUR\/USD, opened from Today</);
  assert.match(linkedHtml({ inst: 'EURUSD', name: 'EUR/USD', sel: { linked: true, inst: 'GOLD' } }), /\(the link holds GOLD\)/);
  assert.match(linkedHtml({ inst: 'EURUSD', sel: { linked: false, inst: null } }), /link off: this page keeps its own market/);
  assert.match(linkedHtml({ inst: 'EURUSD', name: 'EUR/USD', sel: null }), /^<span class="chip pp-link"[^>]*>market: EUR\/USD</);
  assert.match(linkedHtml({ inst: '<x>', sel: null }), /&lt;x&gt;/);
});
test('the hand-offs name a tab or a nav group that exists', () => {
  const xs = handoffs({ inst: 'EURUSD', name: 'EUR/USD', legs: ['EUR', 'USD'] }), groups = new Set(GROUPS.map(g => g.id)), tabs = new Set(GROUPS.flatMap(g => g.tabs.map(t => t.split('@')[0])));
  assert.deepEqual(xs.map(x => x.key), ['why', 'evidence', 'deep', 'due', 'record']); assert.equal(xs[0].label, 'Why: EUR and USD');
  for (const x of xs) assert.ok(x.go.startsWith('g:') ? groups.has(x.go.slice(2)) : tabs.has(x.go), x.go);
  assert.equal(handoffs({ inst: 'GOLD' })[0].label, 'Why: Currencies'); assert.equal((handoffHtml(xs).match(/data-pp-go=/g) ?? []).length, 5);
});
test('the shared helper: a tab reads the linked market and follows it, and an unlinked terminal is left alone', () => {
  let subs = [], state = { linked: true, inst: 'GOLD' };
  const win = { deskSelection: { linked: () => state.linked, get: () => ({ inst: state.inst }), subscribe: f => { subs.push(f); return () => { subs = subs.filter(x => x !== f); }; } } };
  assert.equal(linkedMarket(win), 'GOLD'); assert.equal(linkedMarket({}), null);
  const seen = [], off = followLinked(n => seen.push(n), { win, accepts: n => n !== 'NQ' });
  state.inst = 'EURUSD'; subs.forEach(f => f()); subs.forEach(f => f()); state.inst = 'NQ'; subs.forEach(f => f()); state.linked = false; state.inst = 'USDJPY'; subs.forEach(f => f());
  assert.deepEqual(seen, ['GOLD', 'EURUSD']); off(); assert.equal(subs.length, 0);
  assert.equal(typeof followLinked(() => {}, { win: {} }), 'function');
});
test('site map step 2 is wired: Pair is the first pill of Markets, the page draws the line and reads the one set of lines, and each move is on the Access list', () => {
  assert.deepEqual(GROUPS.find(g => g.id === 'markets').tabs.slice(0, 2), ['pair', 'kchart']);
  const t = readFileSync(new URL('./terminalTabs.js', import.meta.url), 'utf8');
  for (const k of ['data-pp-plan', 'PP.planLine(', 'PP.handoffHtml(', 'data-pp-linked', 'pairCard(n, c)', "id: 'pair.engine'", 'data-surface="panel.insight.reach"', "title: 'Due and just printed'", 'data-surface="panel.pair.surprises"']) assert.ok(t.includes(k), k);
  assert.ok(!t.includes('data-lv-ladder="${h(n)}"'), 'the separate Levels list is merged into the Morning sheet');
  for (const s of ['panel.insight.reach', 'tab.pair', 'panel.pair.surprises', 'panel.pair.driveshort', 'panel.deep.rates', 'panel.deep.opt']) assert.ok(PANELS.some(p => p.surface === s && p.date === '2026-12-30' && /Pair/.test(p.tab)), s);
  assert.doesNotMatch(CSS, /#[0-9a-f]{3,8}\b/i);
});
test('with no call the line and the tiles open on the macro bias; a call keeps its own words; forecast lines read in plain words', () => {
  const bias = { id: 'USDJPY', lean: 'up', for: ['rates'], against: [], matters: { word: 'a lot', pct: 62, text: 'About 62% of its moves went with macro' } }, flat = { call: 'FLAT', score: 0.1, topLayers: [{ name: 'Carry', contribution: 0.1 }] };
  assert.equal(planLine({ inst: 'USDJPY', card: flat, bias, now: 0 }).parts[0].text, 'Macro facts lean up');
  assert.match(planLine({ inst: 'USDJPY', card: { call: 'LONG' }, bias, now: 0 }).parts[0].text, /call is LONG/);
  const a = leadHtml({ inst: 'USDJPY', card: flat, bias, now: 0, callHtml: 'NOCALL' }); assert.match(a, /Macro lean/); assert.match(a, /Does macro drive it/); assert.doesNotMatch(a, /NOCALL|What drives it/);
  const b = leadHtml({ inst: 'USDJPY', card: { ...flat, call: 'LONG' }, bias, now: 0, callHtml: 'CALLCHIP' }); assert.match(b, /CALLCHIP/); assert.match(b, /What drives it/);
  assert.equal(plainLines('QLIKE high p50 · put wall'), 'usual high · put wall'); assert.equal(plainLines('up p50, down p90'), 'usual high, far low'); assert.equal(plainLines('main expiry put wall'), 'main expiry put wall');
});
