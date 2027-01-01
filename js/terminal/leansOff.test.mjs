// The up/down leans and calls are off the main pages (owner, 2027-01-01) and whole in Record. Run: node js/terminal/leansOff.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leansOn, withoutLeans } from './leansOff.js';
import { biasLine, biasHtml } from './macroBiasCard.js';
import { dueHtml } from './morningLetter.js';
import { planLine } from './pairPlanCore.js';
const src = f => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const row = { id: 'EURUSD', name: 'EUR/USD', lean: 'down', clear: true, for: [], against: ['rates favour the dollar'], neither: [], matters: { word: 'a lot', pct: 79, text: '79% of its daily moves went with these, mostly the dollar' }, crowd: null };
const env = { ok: true, data: { frozenAt: '2027-01-04T08:00:00Z', rows: [row], ahead: {} } };
const LEAN = /\blean(s|ed|ing)?\b|\blong\b|\bshort\b|\bthe call\b|\bno call\b/i;

test('off: Pair keeps what drives the market and loses which way it leans', () => {
  assert.equal(leansOn(), false);
  const t = biasLine(env, 'EURUSD'); assert.match(t, /79%/); assert.doesNotMatch(t, LEAN);
  const p = planLine({ inst: 'EURUSD', card: { call: 'SHORT' }, bias: row, m: null, rows: [], events: [], now: Date.now() });
  assert.ok(!p.parts.some(x => x.key === 'call')); assert.doesNotMatch(p.parts.map(x => x.text).join(' '), LEAN);
});
test('off: the releases list says what is due and nothing about turning a lean', () => {
  const now = Date.parse('2027-01-04T08:00:00Z'), t = dueHtml([{ tier: 1, ms: now + 3600e3, ccy: 'USD', event: 'ISM' }], null, now);
  assert.match(t, /What is due</); assert.match(t, /ISM/); assert.doesNotMatch(t, LEAN); assert.doesNotMatch(t, /turn any pair/);
});
test('off: Changed drops the desk\'s opinions and keeps the facts', () => assert.deepEqual(withoutLeans([{ kind: 'card' }, { kind: 'bias' }, { kind: 'stress' }, { kind: 'chain' }]).map(x => x.kind), ['stress', 'chain']));
test('nothing is lost: the board is still built, and Record draws it', () => {
  assert.match(biasHtml(env), /leans down/);
  const r = src('./recordBoardView.js'); assert.match(r, /leansNow\(\)/); assert.match(r, /biasHtml\(env/); assert.match(r, /core\/macro-bias'/);
});
test('the page\'s own script reads the same switch, before it draws', () => {
  const h = src('../../desk-terminal.html'); assert.ok(h.indexOf('js/terminal/leansOff.js') > 0 && h.indexOf('js/terminal/leansOff.js') < h.indexOf('js/terminal/liveLayer.js')); assert.ok((h.match(/deskLeansOn\?\.\(\) /g) ?? []).length >= 4);
});
