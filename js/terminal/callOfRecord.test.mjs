// js/terminal/callOfRecord.test.mjs: the one call per market (book + session updates) and the one evidence wording.
//   node --test js/terminal/callOfRecord.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import './callOfRecord.js';
import { liveView } from '../deskUpdate.js';

const R = globalThis.callOfRecord;
const BOOK = { EURUSD: { rating: 'SHORT', size: 0.4, conviction: 'low', why: 'EUR -1 vs USD +2. More.' }, GOLD: { rating: 'SHORT', size: 0.3, why: 'Dollar leg.' }, NZDUSD: { rating: 'FLAT', size: 0, why: 'No edge: the rate gap and the trend disagree. Wait.' } };
const UPD = { slots: { london: { at: '2026-11-27T08:07:10.145Z', changes: [{ instrument: 'EURUSD', to: 'FLAT', size: 0, why: 'Spanish CPI undershoot.' }, { instrument: 'GOLD', to: 'SHORT', size: 0.15, why: 'Halved.' }] } } };

test('it is a classic script: runs with no module system and sets globalThis.callOfRecord', () => {
  const g = {}; g.globalThis = g;
  vm.runInNewContext(fs.readFileSync(new URL('./callOfRecord.js', import.meta.url), 'utf8'), g);
  assert.equal(typeof g.callOfRecord.callOf, 'function');
});

test('the current card: the morning book with the session updates applied, the morning never edited', () => {
  const live = liveView({ instruments: BOOK }, UPD), cur = R.currentCards(BOOK, live, UPD.slots);
  assert.equal(cur.EURUSD.rating, 'FLAT'); assert.equal(cur.EURUSD.size, 0);
  assert.deepEqual(cur.EURUSD.update, { slot: 'london', label: 'London open update', at: '2026-11-27T08:07:10.145Z', was: 'SHORT', wasSize: 0.4, why: 'Spanish CPI undershoot.' });
  assert.equal(cur.GOLD.size, 0.15); assert.equal(cur.GOLD.update.was, 'SHORT');
  assert.equal(cur.NZDUSD, BOOK.NZDUSD, 'an unchanged card is the book card itself');
  assert.equal(BOOK.EURUSD.rating, 'SHORT', 'the morning book is not edited');
  assert.equal(R.currentCard(BOOK.EURUSD, { rating: 'SHORT', size: 0.4, from: 'book' }), BOOK.EURUSD);
  assert.equal(R.currentCard(null, live.EURUSD), null);
  assert.deepEqual(R.currentCards(BOOK, null), BOOK);
});

test('callOf: rating, direction, size, since and source', () => {
  const cur = R.currentCards(BOOK, liveView({ instruments: BOOK }, UPD), UPD.slots);
  const k = R.callOf('EURUSD', cur.EURUSD);
  assert.equal(k.rating, 'FLAT'); assert.equal(k.dir, 0); assert.equal(k.source, 'session update'); assert.equal(k.since, '2026-11-27T08:07:10.145Z'); assert.equal(k.was, 'SHORT');
  const b = R.callOf('NZDUSD', cur.NZDUSD);
  assert.equal(b.source, 'book'); assert.equal(b.dir, 0); assert.match(b.why, /^No edge/);
  assert.equal(R.callOf('X', null), null);
  assert.equal(R.callWord(R.callOf('GOLD', cur.GOLD)), 'short 0.15');
  assert.equal(R.callWord(b), 'flat');
  assert.equal(R.sinceText(k, iso => iso.slice(11, 16)), 'updated 08:07, was short');
  assert.equal(R.sinceText(k), 'updated at the London open update, was short');
  assert.equal(R.sinceText(b), '');
  assert.deepEqual(R.callOfCcy(-1.5), { dir: -1, bias: -1.5, source: 'book' }); assert.equal(R.callOfCcy(null), null);
});

test('one evidence wording everywhere: agrees, disagrees, stands aside, leans (the book flat, with its reason), no read', () => {
  const long = { dir: 1, source: 'book', why: '' }, flat = { dir: 0, source: 'book', why: 'No edge: the rate gap and the trend disagree. Wait.' };
  assert.equal(R.evidenceText('bias engine', 1, 'JPY +0.71', { call: long }), 'bias engine: agrees (JPY +0.71)');
  assert.equal(R.evidenceText('bias engine', -1, 'JPY −0.71', { call: long }), 'bias engine: disagrees (JPY −0.71)');
  assert.equal(R.evidenceText('the process', 0, null, { call: long }), 'the process: stands aside');
  assert.equal(R.evidenceText('bias engine', 1, '', { call: flat }), 'bias engine: leans long; the book is flat because no edge: the rate gap and the trend disagree.');
  assert.equal(R.evidenceText('bias engine', 0, '', { call: flat }), 'bias engine: agrees');
  assert.equal(R.evidenceText('bias engine', null, 'x', { call: long }), 'bias engine: no read');
  assert.equal(R.evidenceText('Global Read', -1, 'weaker 56%', { call: null, up: 'stronger', down: 'weaker' }), 'Global Read: reads weaker (weaker 56%); the book has no call here');
  const row = R.evidenceRow('bias engine', -1, 'JPY −0.71', { call: { ...long, source: 'session update', label: 'London open update' } });
  assert.match(row, /^<span class="chip ev-row ev-disagrees gold" data-ev="disagrees"/);
  assert.match(row, /as updated at the London open update/);
  assert.doesNotMatch(R.evidenceRow('x', 1, '', { call: long }), /chip (up|dn)/, 'evidence never carries a direction colour');
  assert.match(R.evidenceRow('<x>', 1, '"q"', { call: long }), /&lt;x&gt;: agrees \(&quot;q&quot;\)/);
});

test('tally and its sentence', () => {
  const t = R.tally([[1, 1], [1, -1], [-1, 0], [0, 1], [null, 1], [1, null]]);
  assert.deepEqual(t, { agrees: 1, disagrees: 1, aside: 1, leans: 1, noRead: 2, total: 4 });
  assert.equal(R.tallyText('Bias engine', t, 'currencies'), 'Bias engine agrees with the book on 1 of 4 currencies (disagrees on 1, stands aside on 1, leans where the book is flat on 1)');
  assert.equal(R.tallyText('Bias engine', R.tally([])), 'Bias engine: no read against the book');
  assert.deepEqual([R.dirOf('BEARISH'), R.dirOf('STRONG_LONG'), R.dirOf(-0.2), R.dirOf('two-way'), R.dirOf(null), R.dirOf('?')], [-1, 1, -1, 0, null, null]);
});

test('the deep read (shared) is one evidence row against the current card, not a coloured lean of its own', async () => {
  const { analysisHtml } = await import('./assetAnalysisView.js');
  const r = { ok: true, analysis: { audience: 'shared', bias: 'bearish', headline: 'H', confidence: 'low', drivers: [], contradictions: [], gaps: [], watch: [], bull: '', bear: '' } };
  globalThis.deskCallOf = n => (n === 'EURUSD' ? { dir: 1, rating: 'LONG', source: 'session update', label: 'London open update', why: '' } : null);
  try {
    const h = analysisHtml(r, 'EURUSD');
    assert.match(h, /deep read: disagrees \(data leans bearish\)/); assert.doesNotMatch(h, /chip dn">data leans/);
    assert.match(analysisHtml(r, 'GBPUSD'), /deep read: reads short \(data leans bearish\); the book has no call here/);
    const own = analysisHtml({ ok: true, card: { rating: 'LONG', size: 1 }, analysis: { ...r.analysis, audience: 'desk', card: { agree: 'disagree' } } }, 'EURUSD');
    assert.match(own, /<span class="chip gold">disagrees with the card<\/span>/);
  } finally { delete globalThis.deskCallOf; }
});
