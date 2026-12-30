// js/terminal/callOfRecord.test.mjs: the one call per market (the kept bias system's, owner 2026-12-22) and the one evidence wording.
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

// ── the call of record is the kept bias system's (owner 2026-12-22) ──
// rows as /api/core/bias-call serves them (js/core/biasCall.js callFor): a validated long, an untested short, a flat, an uncovered market, a stale row
const ROWS = {
  EURUSD: { market: 'EURUSD', call: 'LONG', label: 'STRONG BULLISH', bias: 'BULLISH', strength: 'STRONG', score: 1.12, evidence: { tag: 'V', text: 'Validated rule firing: 2y yield-gap shock, 53.1% out of sample (FX 2005-15; later years not confirmed). Not a trade signal.' }, topLayers: [{ name: 'Rates and policy', contribution: 1.0 }, { name: 'Dollar', contribution: 0.12 }], changed: true, stale: false, staleWhy: null, why: 'Rates and policy and Dollar lean bullish' },
  GOLD: { market: 'GOLD', call: 'SHORT', label: 'LEAN BEARISH', bias: 'BEARISH', strength: 'LEAN', score: -0.21, evidence: { tag: 'U', text: 'Lean from untested inputs only: no measured edge.' }, topLayers: [{ name: 'Dollar', contribution: -0.15 }], changed: false, stale: false, staleWhy: null, why: 'Dollar lean bearish' },
  NZDUSD: { market: 'NZDUSD', call: 'FLAT', label: 'NEUTRAL', bias: 'NEUTRAL', strength: null, score: 0.04, evidence: { tag: '-', text: 'No view.' }, topLayers: [], changed: false, stale: false, staleWhy: null, why: 'no layer leans far enough either way' },
  BTCUSD: { market: 'BTCUSD', call: 'NO VIEW', label: 'NO VIEW', bias: null, strength: null, score: null, evidence: { tag: '-', text: 'No view.' }, topLayers: [], changed: false, stale: false, staleWhy: null, why: 'not covered by the bias system yet' },
  USDJPY: { market: 'USDJPY', call: 'SHORT', label: 'BEARISH', bias: 'BEARISH', strength: 'FIRM', score: -0.4, evidence: { tag: 'U', text: 'Lean from untested inputs only: no measured edge. 2y yield-gap shock not counted: yield data 6 business days old.' }, topLayers: [{ name: 'Risk and credit', contribution: -0.3 }], changed: false, stale: true, staleWhy: 'a validated vote was not cast: its data is 6 business days old', why: 'Risk and credit lean bearish' },
};
const ENV = { ok: true, dataset: 'bias-call', data: { calls: ROWS } };
// the desk run's PUBLIC cards (js/deskPublic.js): commentary and the day's lines; EURUSD's desk disagrees; GOLD has no commentary; SUGAR is a market the kept system did not list
const DESK = {
  EURUSD: { rating: 'LONG', call: 'LONG', commentary: true, explains: 'The 2y gap moved 14bp in the euro\'s favour on rates_cb. More detail follows.', agrees: false, agreeWhy: 'cot_positioning: specs are at a 3-year long.', wouldChange: 'US CPI above 0.4% m/m at 13:30.', timing: 'US CPI 13:30 London.', levels: { open: 1.1 } },
  GOLD: { rating: 'SHORT', call: 'SHORT', commentary: false, explains: '', why: '' },
  SUGAR: { rating: 'FLAT', call: 'NO VIEW', commentary: true, explains: 'Thin tape; nothing on the calendar.' },
};

test('publicCards: every card\'s call is the kept system\'s row, with the desk\'s text as commentary and never a conviction, a size or a plan', () => {
  const C = R.publicCards(DESK, ENV);
  assert.deepEqual(Object.keys(C).sort(), ['BTCUSD', 'EURUSD', 'GOLD', 'NZDUSD', 'SUGAR', 'USDJPY']);
  // covered, validated
  assert.equal(C.EURUSD.call, 'LONG'); assert.equal(C.EURUSD.rating, 'LONG'); assert.equal(C.EURUSD.label, 'STRONG BULLISH'); assert.equal(C.EURUSD.grade, 'validated rule'); assert.equal(C.EURUSD.tag, 'V');
  assert.equal(C.EURUSD.score, 1.12); assert.equal(C.EURUSD.changed, true); assert.deepEqual(C.EURUSD.topLayers.map(l => l.name), ['Rates and policy', 'Dollar']);
  assert.equal(C.EURUSD.agrees, false); assert.equal(C.EURUSD.wouldChange, 'US CPI above 0.4% m/m at 13:30.'); assert.deepEqual(C.EURUSD.levels, { open: 1.1 });
  for (const c of Object.values(C)) for (const k of ['conviction', 'size', 'plan', 'sizeBeforeCap', 'held', 'update']) assert.ok(!(k in c), `no ${k} on a card`);
  // covered, untested, no commentary
  assert.equal(C.GOLD.call, 'SHORT'); assert.equal(C.GOLD.grade, 'untested lean'); assert.equal(C.GOLD.commentary, false);
  // flat, uncovered (NO VIEW with the reason), stale
  assert.equal(C.NZDUSD.call, 'FLAT'); assert.equal(C.NZDUSD.rating, 'FLAT'); assert.equal(C.NZDUSD.grade, 'no view');
  assert.equal(C.BTCUSD.call, 'NO VIEW'); assert.equal(C.BTCUSD.rating, 'FLAT'); assert.equal(C.BTCUSD.callWhy, 'not covered by the bias system yet');
  assert.equal(C.USDJPY.stale, true); assert.match(C.USDJPY.staleWhy, /6 business days old/);
  // a market the desk has and the kept system does not list: NO VIEW, with the desk's commentary kept
  assert.equal(C.SUGAR.call, 'NO VIEW'); assert.equal(C.SUGAR.commentary, true);
  // with no desk run at all the cards are still there: the kept calls, no commentary
  const bare = R.publicCards({}, ENV); assert.equal(Object.keys(bare).length, 5); assert.equal(bare.EURUSD.call, 'LONG'); assert.equal(bare.EURUSD.commentary, false);
});

test('the feed failed: every card reads "call unavailable", never the desk\'s rating', () => {
  // the desk book here still carries an OLD-shape rating: it must not come through
  const old = { EURUSD: { rating: 'STRONG_SHORT', conviction: 'high', size: 1.2, why: 'The desk argues short.' }, GOLD: { rating: 'LONG', size: 0.5, why: 'x' } };
  for (const env of [null, undefined, { ok: false, error: 'boom' }, { ok: true, data: { calls: {} } }, { ok: true }]) {
    const C = R.publicCards(old, env);
    assert.equal(C.EURUSD.call, 'UNAVAILABLE'); assert.equal(C.EURUSD.rating, 'REVIEW'); assert.equal(C.EURUSD.label, 'call unavailable'); assert.equal(C.EURUSD.grade, null); assert.equal(C.EURUSD.score, null);
    assert.equal(R.callWord(R.callOf('EURUSD', C.EURUSD)), 'call unavailable'); assert.equal(R.callOf('EURUSD', C.EURUSD).dir, null);
    assert.match(R.gradeChip(C.EURUSD), /call unavailable/); assert.match(R.callChip(C.GOLD), /call unavailable/);
    assert.equal(R.publicCards({ EURUSD: { commentary: true, explains: 'x', agrees: true } }, env).EURUSD.agrees, null, 'no call, so nothing to agree with');
    assert.doesNotMatch(JSON.stringify(C), /STRONG_SHORT|"conviction"|"size"/);
  }
  // an old-shape desk card under a GOOD feed takes the kept call; its why is shown as commentary, its rating never
  const C = R.publicCards(old, ENV); assert.equal(C.EURUSD.call, 'LONG'); assert.equal(C.EURUSD.rating, 'LONG'); assert.equal(C.EURUSD.explains, 'The desk argues short.');
});

test('callOf: the call, its direction, read, grade and reason; no conviction and no size; a card that is not from the kept system is not a call', () => {
  const C = R.publicCards(DESK, ENV), k = R.callOf('EURUSD', C.EURUSD);
  assert.equal(k.call, 'LONG'); assert.equal(k.dir, 1); assert.equal(k.source, 'bias system'); assert.equal(k.label, 'STRONG BULLISH'); assert.equal(k.grade, 'validated rule'); assert.equal(k.tag, 'V');
  assert.equal(k.conviction, null); assert.equal(k.size, null); assert.equal(k.changed, true); assert.equal(k.commentary.agrees, false);
  assert.equal(R.callOf('NZDUSD', C.NZDUSD).dir, 0); assert.equal(R.callOf('BTCUSD', C.BTCUSD).dir, null); assert.equal(R.callOf('GOLD', C.GOLD).commentary, null);
  assert.equal(R.callOf('X', null), null);
  assert.equal(R.callOf('EURUSD', { rating: 'STRONG_SHORT', conviction: 'high', size: 1 }), null, 'a desk-run card of the old shape is never the call of record');
  assert.equal(R.callOf('EURUSD', { rating: 'LONG' }), null);
  assert.deepEqual(['EURUSD', 'GOLD', 'NZDUSD', 'BTCUSD'].map(n => R.callWord(R.callOf(n, C[n]))), ['long', 'short', 'flat', 'no view']);
  assert.equal(R.callWord(null), 'no card');
  assert.deepEqual(R.callOfCcy(-1.5), { dir: -1, bias: -1.5, source: 'desk commentary' }); assert.equal(R.callOfCcy(null), null);
});

test('ranking: validated first, then untested leans, then no view; inside each by |score|; the leans counted validated against untested', () => {
  const C = R.publicCards(DESK, ENV);
  assert.deepEqual(R.rankCards(C).map(e => e[0]), ['EURUSD', 'USDJPY', 'GOLD', 'NZDUSD', 'BTCUSD', 'SUGAR']);
  const t = R.tallyCalls(C);
  assert.deepEqual(t.long, { n: 1, validated: 1, untested: 0, names: ['EURUSD'] }); assert.deepEqual(t.short, { n: 2, validated: 0, untested: 2, names: ['USDJPY', 'GOLD'] });
  assert.deepEqual([t.flat, t.noView, t.unavailable], [1, 2, 0]);
  assert.equal(R.tallyWord(t.short), '0 validated, 2 untested'); assert.equal(R.tallyWord({ n: 0 }), 'none');
  assert.equal(R.tallyCalls(R.publicCards({ EURUSD: {} }, null)).unavailable, 1);
});

test('the grade chip is words on the card (no hover needed), and the lines under the call say the evidence, the layers, changed and stale', () => {
  const C = R.publicCards(DESK, ENV);
  assert.match(R.gradeChip(C.EURUSD), />validated rule<\/span>$/); assert.match(R.gradeChip(C.EURUSD), /class="chip ev-grade gold"/); assert.match(R.gradeChip(C.EURUSD), /title="Validated rule firing: 2y yield-gap shock, 53\.1%/);
  assert.match(R.gradeChip(C.GOLD), />untested lean<\/span>$/); assert.doesNotMatch(R.gradeChip(C.GOLD), /gold/);
  assert.match(R.gradeChip(C.NZDUSD), />no call<\/span>$/, 'a flat call is not "no view": they are different calls (2026-12-28)'); assert.match(R.gradeChip(C.BTCUSD), />no view<\/span>$/); assert.match(R.gradeChip(C.BTCUSD), /not covered by the bias system yet/);
  assert.match(R.callChip(C.EURUSD), /class="chip up" data-call="LONG"[^>]*>▲ LONG</); assert.match(R.callChip(C.BTCUSD), />NO VIEW</); assert.doesNotMatch(R.callChip(C.BTCUSD), /chip (up|dn)/);
  const L = R.callLines(C.EURUSD).map(l => l.k); assert.deepEqual(L, ['call', 'evidence', 'layers', 'changed']);
  assert.equal(R.layersText(C.EURUSD), 'Rates and policy +1 · Dollar +0.12');
  assert.deepEqual(R.callLines(C.USDJPY).map(l => l.k), ['call', 'evidence', 'layers', 'stale']); assert.match(R.callLinesHtml(C.USDJPY), /Stale: a validated vote was not cast/);
  assert.deepEqual(R.callLines(C.BTCUSD), [{ k: 'call', text: 'No view: not covered by the bias system yet' }]);
  assert.match(R.callLinesHtml(R.publicCards({ GOLD: {} }, null).GOLD), /call unavailable: the bias system did not answer/);
});

test('desk commentary: labelled, with agree / disagree, what would change it and timing; "no commentary today" when there is none', () => {
  const C = R.publicCards(DESK, ENV), full = R.commentaryHtml(C.EURUSD, { full: true }), face = R.commentaryHtml(C.EURUSD);
  assert.match(full, />Desk commentary<\/span>/); assert.match(full, /evidence against/); assert.match(full, /More detail follows\./); assert.match(full, /What would change it:<\/b> US CPI above/); assert.match(full, /Timing:<\/b> US CPI 13:30/);
  assert.match(face, /in the euro&#39;s favour on rates_cb\.|in the euro's favour on rates_cb\./); assert.doesNotMatch(face, /More detail follows/);
  assert.match(face, /Strongest evidence against:<\/b> cot_positioning/, 'evidence against the call is said on the card face');
  assert.match(R.commentaryHtml(C.GOLD), /data-commentary="none"[^>]*>.*no commentary today/);
  assert.equal(R.commentaryHtml(null), '');
});

test('the desk\'s session updates never change a kept-system card (currentCard leaves it alone)', () => {
  const C = R.publicCards(DESK, ENV), live = { EURUSD: { rating: 'STRONG_SHORT', size: 1, from: 'london', was: 'LONG', why: 'the desk flipped' } };
  assert.equal(R.currentCard(C.EURUSD, live.EURUSD), C.EURUSD); assert.equal(R.currentCards(C, live).EURUSD.rating, 'LONG');
  // the old behaviour stays for the desk's own paper cards (no `call` on them)
  const cur = R.currentCards(BOOK, liveView({ instruments: BOOK }, UPD), UPD.slots);
  assert.equal(cur.EURUSD.rating, 'FLAT'); assert.equal(cur.EURUSD.update.was, 'SHORT'); assert.equal(BOOK.EURUSD.rating, 'SHORT', 'the morning book is not edited');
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
  const row = R.evidenceRow('bias engine', -1, 'JPY −0.71', { call: long });
  assert.match(row, /^<span class="chip ev-row ev-disagrees gold" data-ev="disagrees"/);
  assert.match(row, /the market's call is the kept bias system's/);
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
test('commentary written for a call that has since changed never names the earlier side', () => {
  const row = { call: 'FLAT', label: 'LEAN BEARISH', evidence: { tag: 'U' } }, desk = { call: 'SHORT', commentary: true, explains: 'The site calls SHORT with a BEARISH read. The 2-year gap narrowed 5 basis points.', agrees: true, agreeWhy: 'Rates back the short.', wouldChange: 'A close above 2 would kill it.', timing: 'Core PCE is at 13:30 London.' };
  const c = R.publicCard('EURNZD', row, desk, true), h = R.commentaryHtml(c, { full: true });
  assert.equal(c.explains, 'The 2-year gap narrowed 5 basis points.'); assert.equal(c.agrees, null); assert.equal(c.wouldChange, ''); assert.equal(c.timing, 'Core PCE is at 13:30 London.'); assert.match(h, /has changed since this morning/); assert.doesNotMatch(h, /SHORT|BEARISH/);
  const same = R.publicCard('EURNZD', { ...row, call: 'SHORT' }, desk, true); assert.match(same.explains, /calls SHORT/); assert.equal(same.callMoved, false);
  assert.match(R.commentaryHtml(R.publicCard('X', row, { call: 'SHORT', commentary: true, explains: 'SHORT it is.' }, true)), /has changed since/);
});

// 2026-12-25: a call the engine only tracks (zero risk) says "watch only" on the card; other calls do not
{
  const R = globalThis.callOfRecord, row = { call: 'LONG', label: 'LEAN BULLISH', score: 0.5, evidence: { tag: 'U', text: 'Untested.' }, callWhy: 'x' };
  const w = R.publicCard('NQ', { ...row, watchOnly: true }, null, true), n = R.publicCard('GOLD', { ...row, watchOnly: false }, null, true);
  assert.match(R.gradeChip(w), /watch only/); assert.doesNotMatch(R.gradeChip(n), /watch only/);
  assert.ok(R.callLines(w).some(l => l.k === 'watch')); assert.equal(R.callOf('NQ', w).watchOnly, true);
  assert.equal(R.publicCard('NQ', { ...row, call: 'FLAT', watchOnly: true }, null, true).watchOnly, false, 'a flat market is not a watched call');
}

// 2026-12-29: the day forecast printed the desk run's own ratings ("view SHORT" on EUR/USD) beside the site's FLAT call. One call per market.
test('dayWhy: a desk-run view tag never reaches the day forecast, and a position named in words is flagged', () => {
  const a = R.dayWhy('Base case: nothing to move off the ladder (view SHORT); two-sided risk argues for a split.');
  assert.equal(a.text, 'Base case: nothing to move off the ladder; two-sided risk argues for a split.'); assert.equal(a.deskBook, false);
  assert.equal(R.dayWhy('the ladder (view FLAT) stands').text, 'the ladder stands');
  assert.equal(R.dayWhy("the desk's six index longs ride the same factor").deskBook, true);
  assert.equal(R.dayWhy("the desk's single short-CHF carry wedge").deskBook, true);
  assert.equal(R.dayWhy('dealers are short gamma and the long end sold off').deskBook, false);
  assert.deepEqual(R.dayWhy(null), { text: '', deskBook: false });
});

test('2026-12-30: a stored count headline is counted again from the live calls; a headline in words is left alone', () => {
  const B = globalThis.callOfRecord.bookHeadline, flat = { A: { call: 'NO CALL' }, B: { call: 'NO CALL' } }, h = '1 of 51 markets carry a call this morning; none on a validated rule.';
  assert.equal(B(h, flat, '06:52 on 29 Dec').text, 'No market carries a call now (2 read). When this book was written (06:52 on 29 Dec), 1 did.');
  assert.match(B(h, { A: { call: 'LONG', rating: 'LONG', tag: 'U' }, B: { call: 'NO CALL' } }, '').text, /^1 of 2 markets carries a call now; none on a validated rule\.$/);
  assert.deepEqual(B('Dollar up, stocks flat', flat, ''), { text: 'Dollar up, stocks flat', count: false });
});
