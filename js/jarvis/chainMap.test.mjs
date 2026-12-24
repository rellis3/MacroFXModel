// js/jarvis/chainMap.test.mjs: the Letter's chain map (js/jarvis/chainMap.js).   node js/jarvis/chainMap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { chainMap, breakLine, chainPeriod, overWords, MAP_NAME } from './chainMap.js';
import { evaluateChain, summariseChain, CHAIN_NODES, CHAIN_LINKS, CHAIN_LAYOUT_TALL, CHAIN_LAYOUT_PAGE } from '../macroChain.js';
import { layoutScore } from '../chainLayout.js';
import { buildEdition, validEdition } from './helixLetterCore.js';
import { editorPack } from './helixEditorCore.js';

const v = (delta, asOf = '2026-12-22') => ({ delta, last: 1, asOf });
const VALS = { real: v(9), nq: v(8.4), spx: v(6.3), dxy: v(1.2), gold: v(-3), emdollar: v(1.6), copper: v(0.1), vix: v(-0.1), oil: v(6.8), xle: v(8) };
const links = evaluateChain(VALS, undefined, undefined, 5), sum = summariseChain(links, 5);

test('both layouts hold every chip once, with no crossing link and none under another chip', () => {
  for (const [L, cols, rows] of [[CHAIN_LAYOUT_TALL, 4, 10], [CHAIN_LAYOUT_PAGE, 6, 6]]) {
  assert.deepEqual(Object.keys(L).sort(), Object.keys(CHAIN_NODES).sort());
  const slots = Object.values(L); assert.equal(new Set(slots.map(String)).size, slots.length); assert.ok(slots.every(([c, r]) => c >= 0 && c < cols && r >= 0 && r < rows));
  const s = layoutScore(L, CHAIN_LINKS.map(l => l.id.split('-'))); assert.equal(s.cross, 0); assert.equal(s.hidden, 0);
  }
  for (const k of Object.keys(CHAIN_NODES)) assert.ok(MAP_NAME[k] && MAP_NAME[k].length <= 15, k);
});

test('the map repeats the desk\'s verdicts and names its window', () => {
  const m = chainMap(links, 5), n = s => m.links.filter(l => l.s === s).length;
  assert.equal(m.over, 'the last five sessions'); assert.equal(n('h'), sum.holding); assert.equal(n('b'), sum.broken); assert.equal(m.breaks.length, sum.broken);
  assert.ok(sum.broken >= 2); assert.equal(m.nodes.find(x => x.k === 'nq').v, '+8.4%'); assert.equal(m.nodes.find(x => x.k === 'copper').d, '');
  assert.deepEqual([m.nodes.find(x => x.k === 'emdollar').v, m.nodes.find(x => x.k === 'emdollar').d], ['weaker', 'dn'], 'the dollar index up = the currencies down');
  assert.equal(chainMap([], 5), null); assert.equal(chainMap(links, null), null); assert.equal(chainMap(null, 5), null);
});

test('a break is said in plain words, with both moves and the usual pattern', () => {
  const l = links.find(x => x.id === 'real-nq');
  assert.equal(breakLine(l), 'The US real yield rose 9 basis points and the Nasdaq rose 8.4%, to 22 December. Usually: higher real yields hit growth stocks hardest.');
  for (const b of chainMap(links, 5).breaks) assert.doesNotMatch(b.text, /\b(?:buy|sell|will|today)\b|undefined|null/);
});

test('counts over several sessions are never called today\'s', () => {
  const o = overWords(5);
  assert.equal(chainPeriod('Today 22 links are holding, 3 are broken.', o), 'Over the last five sessions, 22 links are holding, 3 are broken.');
  assert.equal(chainPeriod('Tonight 20 links are holding, 3 are broken and 10 are too quiet to judge.', o), 'Over the last five sessions, 20 links are holding, 3 are broken and 10 are too quiet to judge.');
  assert.equal(chainPeriod('Most links are holding today.', o), 'Most links are holding over the last five sessions.');
  assert.equal(chainPeriod('Gold is up today.', o), 'Gold is up today.'); assert.equal(chainPeriod('Today 22 links hold.', overWords(1)), 'Today 22 links hold.'); assert.equal(chainPeriod('Today 22 links hold.', null), 'Today 22 links hold.');
});

test('the edition carries the map; the Editor is given the period and the breaks, not the drawing', () => {
  const items = [{ kind: 'bumper', seg: { id: 'chain', name: 'The Chain' } }, { kind: 'scene', text: 'A line.' }];
  const e = buildEdition({ inp: { chain: { ...sum, win: 5, links } }, items, part: 'morning', date: '2026-12-24' });
  assert.equal(e.chain.over, 'the last five sessions'); assert.equal(e.chain.map.nodes.length > 20, true); assert.equal(validEdition(e).ok, true); assert.ok(JSON.stringify(e.chain).length < 12_000);
  const p = editorPack(e, null, null).chain; assert.equal(p.judged_over, 'the last five sessions'); assert.equal(p.map, undefined); assert.equal(p.breaks.length, sum.broken);
});
