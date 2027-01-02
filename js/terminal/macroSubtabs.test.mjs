// The Macro tab's five sections (js/terminal/macroSubtabs.js): every Macro surface sits in exactly one section, the page draws it in THAT section,
// the pure helpers (hash, pills, which section opens, which feeds a section still needs) behave, and no feed that another tab reads became lazy.
//   node --test js/terminal/macroSubtabs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MACRO_SUBS, MACRO_CHILD_SURFACES, MOVED_OUT, MERGED_INTO_LEAD, CALENDAR_FOLD, SUB_IDS, ALL_BLOCKS, BLOCK_SUB, SUB_FEEDS, visibleSubs, parseHash, hashFor, pickSub, pillsHtml, stepSub, missingFeeds, subOfBlock } from './macroSubtabs.js';
import { SURFACE_IDS, surfaceById } from './tabRegistry.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const html = fs.readFileSync(path.join(ROOT, 'desk-terminal.html'), 'utf8');

test('every panel.macro.* surface is a block in exactly one section (or a child of one)', () => {
  const registered = SURFACE_IDS.filter(id => id.startsWith('panel.macro.'));
  for (const id of registered) {
    if (MACRO_CHILD_SURFACES.includes(id)) continue;
    if (MOVED_OUT[id]) { assert.ok(!ALL_BLOCKS.includes(id)); assert.ok(html.includes(`go: '${MOVED_OUT[id]}'`), `${id} left Macro without a button to where it went`); continue; }
    assert.ok(ALL_BLOCKS.includes(id), `${id} is registered but sits in no Macro section: add it to MACRO_SUBS in js/terminal/macroSubtabs.js`);
  }
  for (const b of ALL_BLOCKS) assert.ok(surfaceById(b), `${b} is in a Macro section but not in the registry (js/terminal/tabRegistry.js)`);
  assert.equal(new Set(ALL_BLOCKS).size, ALL_BLOCKS.length, 'a block is listed in two sections');
  assert.equal(ALL_BLOCKS.length, registered.length - MACRO_CHILD_SURFACES.length - Object.keys(MOVED_OUT).length);
});

test('the page draws each block in the section that lists it', () => {
  const src = html.slice(html.indexOf('function mxSection(sub)'), html.indexOf('function paintMacro()'));
  const BOARD_KEY = { 'panel.macro.creditliq': "more('credit-liquidity')", 'panel.macro.curve': "more('curve-board')", 'panel.macro.regime': "more('regime-board')", 'panel.macro.vol': "more('vol-board')", 'panel.macro.livelayer': "more('live-layer')", 'panel.macro.releases': "more('releases-board')", 'panel.macro.fedyields': 'fedYieldsHtml' };
  for (const s of MACRO_SUBS) {
    // 2026-12-30 (site map 2.14 to 2.16): the Economy, Credit and Markets branches run over several lines now, so a branch is read from its own "if" to the next one
    const at = src.indexOf(`if (sub === '${s.id}')`), next = at < 0 ? -1 : src.indexOf('if (sub === ', at + 12), line = at < 0 ? null : src.slice(at, next < 0 ? src.length : next);
    assert.ok(line, `mxSection has no branch for '${s.id}'`);
    for (const b of s.blocks) {
      // 2026-12-29: some boards are now handed fold lines, more('curve-board', { ... }), so the closing bracket is left off the needle
      // 2026-12-30 (site map 2.12): the rate cycle's line is drawn inside the summary card (mxBankSummary reads its switch), so it has no sf() of its own on the line
      if (MERGED_INTO_LEAD.includes(b)) { assert.ok(html.includes("on('ratecycle') && wr?.ok"), 'the summary card draws the rate cycle line, behind its own switch'); continue; }
      const needle = (BOARD_KEY[b] ?? `sf('${b}'`).replace(/^(more\('[a-z-]+')\)$/, '$1');
      assert.ok(line.includes(needle), `${b} should be drawn in the '${s.id}' section (looked for ${needle})`);
    }
  }
  // and nothing is drawn in a section that does not list it
  for (const m of src.matchAll(/sf\('(panel\.macro\.[a-z]+)'/g)) assert.ok(ALL_BLOCKS.includes(m[1]), `${m[1]} drawn but not in macroSubtabs.js`);
});

test('the lazy feeds are not also page-load feeds, and nothing another tab or map layer reads went lazy', () => {
  const loadAt = html.indexOf('async function loadEnrich()');
  const eager = html.slice(loadAt, html.indexOf('function slot(sec, id)'));
  for (const f of Object.values(SUB_FEEDS).flat()) assert.ok(!eager.includes(`'${f}'`), `${f} is a section feed AND on the page-load list`);
  // the Overview map layers and the other tabs read these: they must stay on the page-load list
  for (const f of ['world-rates', 'fed-path', 'global-yields', 'bank-credit', 'world-stress']) assert.ok(eager.includes(`'${f}'`), `${f} must stay on the page-load list (map layers read it)`);
  for (const f of ['fair-value', 'cb-board', 'macro-engines-board']) assert.ok(eager.includes(`'${f}'`), `${f} must stay loaded on page load (js/terminal/mapLayers.js reads it)`);
  const lazy = Object.values(SUB_FEEDS).flat();
  assert.equal(new Set(lazy).size, lazy.length, 'a feed is listed under two sections');
  for (const sub of SUB_IDS) assert.ok(SUB_FEEDS[sub], `${sub} has no feed list (use [] if it needs none)`);
});

test('hash: #macro/rates, #macro/rates/fedyields, #macro/fedyields, junk', () => {
  assert.deepEqual(parseHash('#macro/rates'), { sub: 'rates', block: null });
  assert.deepEqual(parseHash('#macro/rates/fedyields'), { sub: 'policy', block: 'panel.macro.fedyields' }, 'a block named under its old section still lands on the block (its section now)');
  assert.deepEqual(parseHash('#macro/fedyields'), { sub: 'policy', block: 'panel.macro.fedyields' });
  assert.deepEqual(parseHash('#macro'), { sub: null, block: null });
  assert.equal(parseHash('#pair=EURUSD'), null);
  assert.equal(parseHash(''), null);
  assert.deepEqual(parseHash('#macro/nonsense'), { sub: null, block: null });
  assert.equal(hashFor('credit'), '#macro/credit');
  // the Bias engine section was removed 2026-12-22 (one bias on the site): an old link or a remembered choice falls back to the first section
  assert.deepEqual(parseHash('#macro/engine'), { sub: null, block: null });
  assert.deepEqual(parseHash('#macro/biasengine'), { sub: null, block: null });
  assert.equal(pickSub({ hash: '#macro/engine', saved: 'engine' }), 'policy');
  assert.ok(!SUB_IDS.includes('engine'));
  assert.equal(hashFor('policy', 'panel.macro.fedyields'), '#macro/policy/fedyields');
  for (const s of MACRO_SUBS) assert.equal(parseHash(hashFor(s.id)).sub, s.id);
  for (const b of ALL_BLOCKS) assert.deepEqual(parseHash(hashFor(BLOCK_SUB[b], b)), { sub: BLOCK_SUB[b], block: b });
});

test('which section opens: the hash, else the remembered one, else the first visible; never a hidden one', () => {
  const all = SUB_IDS;
  assert.equal(pickSub({ hash: '#macro/economy', saved: 'credit', visible: all }), 'economy');
  assert.equal(pickSub({ hash: '', saved: 'credit', visible: all }), 'credit');
  assert.equal(pickSub({ hash: '', saved: '', visible: all }), 'policy');
  assert.equal(pickSub({ hash: '#macro/economy', saved: 'credit', visible: ['policy', 'credit'] }), 'credit', 'a hidden section in the hash falls back');
  assert.equal(pickSub({ hash: '', saved: 'nope', visible: ['rates'] }), 'rates');
  assert.equal(pickSub({ hash: '', saved: '', visible: [] }), null);
});

test('a section whose blocks are all switched off is hidden; one on block keeps it', () => {
  const off = new Set(MACRO_SUBS.find(s => s.id === 'economy').blocks);
  assert.ok(!visibleSubs(id => !off.has(id)).includes('economy'));
  assert.deepEqual(visibleSubs(() => true), SUB_IDS);
  const oneOn = id => id === 'panel.macro.gpr';
  assert.deepEqual(visibleSubs(oneOn), ['markets']);
  assert.deepEqual(visibleSubs(() => false), []);
});

test('pills: a tablist with the active one selected and keyboard stepping that wraps', () => {
  const h = pillsHtml('rates');
  assert.match(h, /role="tablist"/);
  assert.equal((h.match(/role="tab"/g) ?? []).length, SUB_IDS.length);
  assert.ok(!h.includes('data-msub="engine"'), 'the Bias engine section is gone');
  assert.match(h, /data-msub="rates"[^>]*>/);
  assert.match(h, /id="msubtab-rates" aria-selected="true"/);
  assert.match(h, /id="msubtab-policy" aria-selected="false"/);
  assert.ok(!pillsHtml('rates', ['policy', 'rates']).includes('data-msub="credit"'));
  assert.equal(stepSub('policy', 1), 'rates');
  assert.equal(stepSub('markets', 1), 'policy');
  assert.equal(stepSub('policy', -1), 'markets');
  assert.equal(stepSub('rates', 1, ['rates']), 'rates');
  assert.equal(stepSub('x', 1, []), null);
  assert.match(pillsHtml('policy'), /Credit &amp; liquidity/, 'labels are escaped');
});

test('feeds a section still needs, and block lookup by short id', () => {
  assert.deepEqual(missingFeeds('rates', {}), [...SUB_FEEDS.rates, 'rates-board']);
  assert.deepEqual(missingFeeds('rates', { 'curve-board': { ok: false } }), ['term-premium', 'rates-extra', 'real-yields', 'rates-board'], 'since 2026-12-29 the section leads with the curve part of the rates board, a feed it shares with Rates & central banks');
  assert.deepEqual(missingFeeds('policy', { 'speech-drift': {}, 'policy-extra': {} }), ['rates-board', 'cb-path/boe', 'cb-pricing', 'taylor-board', 'term-premium', 'real-yields'], 'the Fed path board also reads the term premium, and the bank table the protected-bond yields (SUB_FEEDS_ALSO)');
  assert.deepEqual(missingFeeds('credit', { 'funding-read': null }).includes('funding-read?spark=0'), false, 'a failed feed (null) is landed, not missing');
  assert.equal(subOfBlock('fedyields'), 'policy');
  assert.equal(subOfBlock('cbsummary'), 'policy');
  assert.equal(subOfBlock('panel.macro.gpr'), 'markets');
  assert.equal(subOfBlock('nothing'), null);
});

test('the shell keeps what the Macro tab needs: pills row, tabpanel, hash and remembered section, openMacroBoard, phone-safe pill row', () => {
  for (const needle of ['id="msubs"', 'id="msub" role="tabpanel"', 'globalThis.openMacroBoard', "localStorage.getItem('deskMacroSub')", "localStorage.setItem('deskMacroSub'", "addEventListener('hashchange'", '.msub-pills{flex-wrap:nowrap;overflow-x:auto']) {
    assert.ok(html.includes(needle), `desk-terminal.html lost: ${needle}`);
  }
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(html.slice(html.indexOf('.msub-pills{'), html.indexOf('.msub-pills{') + 400)), 'the pill CSS must use theme tokens only');
});

test('Rates & central banks: the central-bank boards in one section, the summary row first', () => {
  const pol = MACRO_SUBS.find(s => s.id === 'policy');
  assert.equal(pol.label, 'Rates & central banks');
  assert.equal(pol.blocks[0], 'panel.macro.cbsummary', 'the summary row per bank leads');
  for (const b of ['cbcards', 'cbboard', 'cbfutures', 'ratediff', 'pathdiff', 'fedyields', 'boepath', 'ratecycle']) assert.equal(subOfBlock(b), 'policy', `${b} sits in Rates & central banks`);
  // 2026-12-29: the rates board carries the curve and the 10-year gaps, so it leads Curve & yields; its two Fed-path cards stay in this section, inside the Fed path fold
  assert.equal(subOfBlock('ratesboard'), 'rates');
  // on the page every board of the section is folded (a fold per block, the summary excepted)
  const src = html.slice(html.indexOf('function mxSection(sub)'), html.indexOf('function paintMacro()'));
  const line = src.split('\n').find(l => l.includes("sub === 'policy'"));
  // 2026-12-30 (site map 2.12): the rate cycle is a line of the summary card, and the speakers, the speech drift and FOMC day share one calendar fold
  assert.ok(line.includes(`fd('${CALENDAR_FOLD.id}'`), 'the central-bank calendar is one fold');
  for (const b of pol.blocks.slice(1).filter(x => !MERGED_INTO_LEAD.includes(x) && !CALENDAR_FOLD.blocks.includes(x))) assert.ok(line.includes(`fd('${b.replace('panel.macro.', '')}'`), `${b} is folded`);
  assert.ok(line.includes("fd('pathdiff', 'The priced policy path, pair by pair', paper('panel.macro.pathdiff'))"), 'the pair-by-pair path gaps are folded like the rest (owner, 2026-12-30: details behind folds)');
  assert.ok(line.indexOf("sf('panel.macro.pathdiff'") < line.indexOf("sf('panel.macro.cbpricing'"), 'the pair path gaps come straight after the summary');
});

test('folds: closed by default, remembered as a sorted list, junk storage is none open, an empty board draws no fold', async () => {
  const { foldHtml, parseFolds, nextFolds, FOLD_LS } = await import('./macroSubtabs.js');
  assert.equal(FOLD_LS, 'deskMacroFolds:v1');
  assert.deepEqual([...parseFolds(null)], []);
  assert.deepEqual([...parseFolds('not json')], []);
  assert.deepEqual([...parseFolds('{"a":1}')], []);
  assert.deepEqual([...parseFolds('["cbcards", 3, "<x>"]')], ['cbcards']);
  assert.deepEqual(nextFolds(new Set(['b']), 'a', true), ['a', 'b']);
  assert.deepEqual(nextFolds(['a', 'b'], 'a', false), ['b']);
  const closed = foldHtml('cbcards', 'The eight cards', '<div class="card">x</div>');
  assert.match(closed, /<details class="card mx-fold" data-fold="cbcards"><summary/);
  assert.ok(!/ open/.test(closed.slice(0, closed.indexOf('<summary'))), 'closed by default');
  assert.match(foldHtml('cbcards', 'T', 'x', new Set(['cbcards'])), /data-fold="cbcards" open>/);
  assert.equal(foldHtml('cbcards', 'T', '  '), '');
  assert.match(foldHtml('a', 'Rates & <b>', 'x'), /Rates &amp; &lt;b&gt;/);
});

test('a fold bar carries a one-line preview when it is given one (2026-12-29)', async () => {
  const { foldHtml } = await import('./macroSubtabs.js');
  assert.match(foldHtml('cbcards', 'The eight cards', '<div>x</div>', new Set(), 'Fed 4.00–4.25% · ECB 2.75% <b>'), /<span class="lbl">The eight cards<\/span><span class="mx-fold-p">Fed 4\.00–4\.25% · ECB 2\.75% &lt;b&gt;<\/span><\/summary>/);
  assert.doesNotMatch(foldHtml('cbcards', 'T', 'x'), /mx-fold-p/);
});

test('a fold that is open by default stores the exception, that the reader shut it (2026-12-29)', async () => {
  const { foldHtml, foldKey, nextFolds } = await import('./macroSubtabs.js');
  assert.equal(foldKey('realyields', true), 'realyields.shut');
  assert.equal(foldKey('jgb'), 'jgb');
  const draw = open => foldHtml('realyields', 'T', 'x', new Set(open), '', { openByDefault: true });
  assert.match(draw([]), /data-default="open" open>/);
  assert.doesNotMatch(draw(nextFolds([], foldKey('realyields', true), true)), / open>/);
});

test('fold lines: a feed that has not landed gives no line, a landed one gives its reading and date, never NaN (2026-12-29)', async () => {
  const { foldLines, FOLD_LINE_IDS } = await import('./macroFoldLines.js');
  assert.ok(FOLD_LINE_IDS.length > 15);
  assert.deepEqual(Object.values(foldLines({}, {})).filter(Boolean), []);
  const E = { 'rates-board': { slopes: [{ k: '2s10s', bp: 61, asOf: '2026-12-28' }] }, 'term-premium': { ok: true, value: 0.72, chg20d: null, pctile5y: 91 } };
  const l = foldLines(E, {});
  assert.match(l.usslopes, /ten years pays 0\.61 points more than two.*28 Dec/);
  assert.match(l.termprem, /0\.72% of the 10-year/);
  for (const v of Object.values(l)) assert.doesNotMatch(String(v), /NaN|undefined|null/);
});
