// js/terminal/overviewSubtabs.test.mjs: the Overview sections' rules (pure) and the guard that every Overview block sits in exactly one section.
// node --test js/terminal/overviewSubtabs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SURFACES, surfaceById } from './tabRegistry.js';
import { CALLS_SUB, CALLS_NOTE, subById, OV_SUBS, OV_NOT_BLOCKS, OV_PINNED, HERO_LS, heroFolded, heroGroup, TODAY_ONLY_EXTRAS, OV_MERGED, OV_MOVED, OV_GONE_ALIAS, ALL_BLOCKS, BLOCK_SUB, SUB_IDS, SURFACE, visibleSubs, parseHash, hashFor, pickSub, pillsHtml, stepSub, edgeSub, subOfBlock } from './overviewSubtabs.js';

test('every Overview surface is in exactly one section, or is one of the named non-blocks', () => {
  const ov = SURFACES.filter(s => s.id.startsWith('panel.ov.') || s.id === 'tab.overview').map(s => s.id);
  for (const id of ov) {
    const inSubs = OV_SUBS.filter(s => s.blocks.includes(id)).length;
    // 2026-12-30 (owner, site map change 2): the Overview's Currencies section emptied. Its two pointers are merged into Today's pairs table (OV_MERGED) and the price read is on
    // the Currencies tab (OV_MOVED); each is named in exactly one of those lists and in no section
    if (OV_MERGED.includes(id) || OV_MOVED[id]) { assert.equal(inSubs, 0, `${id} is merged or moved, so it is in no section`); assert.ok(!(OV_MERGED.includes(id) && OV_MOVED[id]), `${id} is in one list only`); }
    else if (OV_NOT_BLOCKS.includes(id) || OV_PINNED.includes(id)) assert.equal(inSubs, 0, `${id} is not a section block (named non-block, or pinned above the pills), so it is in no section`);
    else assert.equal(inSubs, 1, `${id} must be in exactly one section (overviewSubtabs.js); it is in ${inSubs}`);
  }
});
test('a section names only registered Overview surfaces, and none twice', () => {
  const seen = new Set();
  for (const b of ALL_BLOCKS) {
    assert.ok(surfaceById(b), `${b} is a registered surface`);
    assert.ok(b.startsWith('panel.ov.'), `${b} is an Overview block`);
    assert.ok(!seen.has(b), `${b} is in one section only`); seen.add(b);
  }
  assert.equal(ALL_BLOCKS.length, new Set(ALL_BLOCKS).size);
});
test('the sections are on for every login by default (owner, 2026-12-27: the new Today layout for everyone), still one switch; the section ids, aliases and labels are unique', () => {
  assert.equal(surfaceById(SURFACE)?.hidden ?? null, null);
  assert.equal(surfaceById(SURFACE)?.defaultVisible, true);
  assert.equal(new Set(SUB_IDS).size, SUB_IDS.length);
  assert.equal(new Set(OV_SUBS.map(s => s.alias)).size, OV_SUBS.length);
  assert.equal(new Set(OV_SUBS.map(s => s.label)).size, OV_SUBS.length);
  // 2026-12-30: three sections; 'currencies' was the second until the owner approved site map change 2 (its blocks are placed elsewhere, so its pill went)
  assert.deepEqual(SUB_IDS, ['today', 'risk', 'desk']);
  assert.deepEqual(OV_SUBS.map(s => s.alias), ['today', 'risk', 'desk']);
  assert.deepEqual(OV_SUBS.map(s => s.label), ['Today', 'Risk & markets', 'Calls']);
  assert.deepEqual(OV_MERGED, ['panel.ov.strength', 'panel.ov.ccystrength']); assert.deepEqual(OV_MOVED, { 'panel.ov.priceread': 'ccy' }); assert.deepEqual(OV_GONE_ALIAS, { currencies: 'ccy', priceread: 'ccy' });
  for (const id of [...OV_MERGED, ...Object.keys(OV_MOVED)]) assert.ok(surfaceById(id), `${id} keeps its surface id and its Access switch`);
  // the calls section keeps the old id and address word, so old #overview/desk links still land on it
  assert.equal(CALLS_SUB, 'desk'); assert.equal(subById(CALLS_SUB)?.label, 'Calls');
  assert.ok(typeof CALLS_NOTE === 'string' && CALLS_NOTE.trim().length > 20, 'the calls section has its one line of plain wording (shown by overviewSections.js)');
});
test('trade, P&L and internal blocks are only ever shown by a section when the registry already allows them: a section never un-hides anything', () => {
  // the blocks a desk login must not see stay hidden by the registry stylesheet (display:none !important on [data-surface]); a section only adds a class that HIDES
  const css = new URL('./overview-sections.css', import.meta.url);
  const text = (globalThis.process ? import('node:fs').then(m => m.readFileSync(css, 'utf8')) : Promise.resolve(''));
  return text.then(t => {
    const rest = t.replace(/\.ovs-pills[^}]*\}/g, '').replace(/\.ovs-herobar \{[^}]*\}/g, '').replace(/\.ovs-callslink \{[^}]*\}/g, '').replace(/#overview\.ovs-on:not\(\[hidden\]\) \{[^}]*\}/g, '').replace(/\.rfs-[^{]*\{[^}]*\}/g, '').replace(/\.ovs-foldbar \{[^}]*\}/g, '');
    assert.ok(!/display\s*:\s*(block|flex|grid)/.test(rest), 'the section css never sets display to a visible value on a block (only the flex column of #overview itself, not while it is hidden, and the widget\'s own pieces: the pills, the fold bar and the link to the calls)');
    assert.ok(/#overview\.ovs-on:not\(\[hidden\]\)/.test(t), 'the flex column never overrides the hidden attribute that switches tabs');
    assert.ok(/#overview \.sfc\.ovs-off/.test(t), 'the hiding class is scoped to #overview');
  });
});
test('visibleSubs: a section with every block off is not offered', () => {
  const off = new Set(['panel.ov.riskstate', 'panel.ov.em', 'panel.ov.dayshape']);
  assert.deepEqual(visibleSubs(id => !off.has(id)), ['today', 'desk']);
  const calls = new Set(subById(CALLS_SUB).blocks);
  assert.deepEqual(visibleSubs(id => !calls.has(id)), ['today', 'risk'], 'every call block off: the calls section is not offered');
  assert.deepEqual(visibleSubs(() => true), SUB_IDS);
  assert.deepEqual(visibleSubs(() => false), []);
  // a desk login: the trade/pnl/internal blocks are off; Calls keeps the rest of its blocks, Today keeps all but the alerts
  const desk = visibleSubs(id => !['panel.ov.record', 'panel.ov.playbooks', 'panel.ov.alerts'].includes(id));
  assert.deepEqual(desk, SUB_IDS);
  // narrowing to blocks that are on the page
  assert.deepEqual(visibleSubs(() => true, id => !off.has(id)), ['today', 'desk']);
});
test('parseHash and hashFor', () => {
  // 2026-12-30: these two addresses named the Currencies section and its price read; both now send the reader to the Currencies tab
  assert.deepEqual(parseHash('#overview/currencies'), { sub: null, block: null, tab: 'ccy' });
  assert.deepEqual(parseHash('#overview/priceread'), { sub: null, block: null, tab: 'ccy' });
  assert.deepEqual(parseHash('#overview/strength'), { sub: 'today', block: 'panel.ov.strength', merged: true }, 'a merged pointer opens on Today, shown only because the address asked');
  assert.deepEqual(parseHash('#overview/ccystrength'), { sub: 'today', block: 'panel.ov.ccystrength', merged: true });
  assert.deepEqual(parseHash('#overview'), { sub: null, block: null });
  assert.deepEqual(parseHash('#OVERVIEW/Risk'), { sub: 'risk', block: null });
  assert.equal(parseHash('#overview/nonsense').sub, null);
  assert.equal(parseHash('#macro/rates'), null);
  assert.equal(parseHash('#pair=GOLD'), null);
  assert.deepEqual(parseHash('#overview/desk'), { sub: 'desk', block: null });
  assert.deepEqual(parseHash('#overview/week'), { sub: 'desk', block: 'panel.ov.week' });
  assert.deepEqual(parseHash('#overview/news'), { sub: null, block: null }, 'news is no longer a section address');
  assert.equal(hashFor('desk'), '#overview/desk');
  assert.equal(hashFor('news'), '#overview/today', 'a section that is gone gets the default address');
  assert.equal(hashFor('x'), '#overview/today');
});
test('pickSub: the hash wins, then the saved one, then the first visible; always a visible section', () => {
  assert.equal(pickSub({ hash: '#overview/risk', saved: 'desk' }), 'risk');
  assert.equal(pickSub({ hash: '', saved: 'risk' }), 'risk');
  assert.equal(pickSub({ hash: '', saved: 'currencies' }), 'today', 'a browser that remembered the Currencies section (gone 2026-12-30) opens on Today');
  assert.equal(pickSub({ hash: '#overview/currencies', saved: '' }), 'today');
  assert.equal(pickSub({ hash: '', saved: 'desk' }), 'desk', 'the rule itself takes any visible remembered section (overviewSections.js drops a remembered calls section before it asks: overviewSections.test.mjs)');
  assert.equal(pickSub({ hash: '#overview/news', saved: 'news' }), 'today', 'the section that is gone, in the address or remembered, falls to the first visible');
  assert.equal(pickSub({ hash: '', saved: 'zzz' }), 'today');
  assert.equal(pickSub({ hash: '#overview/risk', saved: 'risk', visible: ['today', 'desk'] }), 'today');
  assert.equal(pickSub({ hash: '', saved: '', visible: [] }), null);
});
test('pillsHtml: one pill per visible section, the open one pressed; fewer than two sections means no row; labels escaped', () => {
  const h = pillsHtml('risk');
  for (const id of SUB_IDS) assert.ok(h.includes(`data-ovsub="${id}"`), id);
  assert.equal(h.match(/data-ovsub="/g).length, 3, 'three pills (four until 2026-12-30)');
  assert.ok(h.includes('>Calls</button>') && h.includes('>Risk &amp; markets</button>'), 'the labels, escaped');
  assert.ok(/data-ovsub="risk"[^>]*aria-pressed="true"/.test(h) || /aria-pressed="true"[^>]*>Risk/.test(h));
  assert.equal(pillsHtml('today', ['today']), '');
  assert.ok(h.includes('role="tablist"') && h.includes(`data-surface="${SURFACE}"`));
});
test('stepSub and edgeSub wrap and jump', () => {
  assert.equal(stepSub('today', -1), 'desk');
  assert.equal(stepSub('desk', 1), 'today');
  assert.equal(stepSub('today', 1, ['today', 'risk']), 'risk');
  assert.equal(stepSub('risk', 1), 'desk');
  assert.equal(stepSub('x', 1, []), null);
  assert.equal(edgeSub(false), 'today');
  assert.equal(edgeSub(true), 'desk');
});
test('subOfBlock accepts the full id or the short one', () => {
  assert.equal(subOfBlock('panel.ov.week'), 'desk');
  assert.equal(subOfBlock('week'), 'desk');
  assert.equal(subOfBlock('exposure'), 'desk', 'exposure is a call block, no longer under Currencies');
  assert.equal(subOfBlock('wire'), 'today', 'the wire is on Today since the 2026-11-29 declutter');
  assert.equal(subOfBlock('nope'), null);
  assert.equal(BLOCK_SUB['panel.ov.hero'], undefined, 'the map is pinned, not in a section'); assert.equal(BLOCK_SUB['panel.ov.book'], 'desk');
});

test('the map is pinned: in no section, named once; the section lists do not carry it', () => {
  assert.deepEqual(OV_PINNED, ['panel.ov.hero']);
  assert.ok(!ALL_BLOCKS.includes('panel.ov.hero'));
  assert.equal(surfaceById('panel.ov.hero')?.hidden ?? null, null, 'it keeps its own surface id and Access switch, shown by default');
  // 2026-12-30 (owner): Today opens on the currencies and pairs; the bigger-day signals moved here from the calls
  assert.deepEqual(OV_SUBS.find(s => s.id === 'today').blocks, ['panel.ov.fxmorning', 'panel.ov.morningboard', 'panel.ov.sizesignals', 'panel.ov.releases', 'panel.ov.movedwhy', 'panel.ov.overnight', 'panel.ov.ratesnight', 'panel.ov.regime', 'panel.ov.wire', 'panel.ov.alerts']);
  assert.equal(OV_SUBS.find(s => s.id === 'currencies'), undefined, '2026-12-30: this line pinned the Currencies section\'s three blocks; the section is empty and gone (OV_MERGED, OV_MOVED)');
  assert.deepEqual(OV_SUBS.find(s => s.id === 'risk').blocks, ['panel.ov.riskstate', 'panel.ov.em', 'panel.ov.dayshape']);
  // 2026-12-30: the record of the shown calls sits straight after the day's calls
  // 2026-12-30 (site map step 8): the one records table leads the calls section; the old list began with 'panel.ov.book'
  assert.deepEqual(OV_SUBS.find(s => s.id === 'desk').blocks, ['panel.ov.records', 'panel.ov.book', 'panel.ov.callrecord', 'panel.ov.playbooks', 'panel.ov.exposure', 'panel.ov.booktape', 'panel.ov.week', 'panel.ov.riskwarn', 'panel.ov.bookintel', 'panel.ov.record']);
});
test('the glance block and the flag-history card are Today-only: named, and hidden on the other three sections by css', async () => {
  assert.deepEqual(TODAY_ONLY_EXTRAS, ['.fl-host', '.rfs-compact']);
  const fs = await import('node:fs'), css = fs.readFileSync(new URL('./overview-sections.css', import.meta.url), 'utf8');
  for (const sel of TODAY_ONLY_EXTRAS) assert.ok(css.includes(`> ${sel}`), `${sel} is placed by the flex order rules`);
  assert.match(css, /:not\(\[data-ovs-sub="today"\]\) > \.fl-host/); assert.match(css, /:not\(\[data-ovs-sub="today"\]\) > \.rfs-compact/);
  assert.match(css, /order: 1; \}\s*\n#overview\.ovs-on > \.ovs-pills \{ order: 2/, 'the map is above the pills');
  assert.match(css, /\.fl-host \{ order: 3/); assert.match(css, /\.rfs-compact \{ order: 4/); assert.match(css, /#overview\.ovs-on > \*, #overview\.ovs-on > \.sfc > \* \{ order: 5/, "the registry wrappers are display: contents, so the order is set on their children");
});
test('heroFolded: folded by default on every section and device; the owner\'s own open or fold choice is kept, one for Today and one for the other three', () => {
  assert.equal(heroFolded('today', {}, false), true); assert.equal(heroFolded('today', {}, true), true);
  assert.equal(heroFolded('risk', {}, false), true); assert.equal(heroFolded('desk', {}, true), true);
  assert.equal(heroFolded('risk', { other: 'open' }, true), false, 'unless the owner expanded it');
  assert.equal(heroFolded('risk', { other: 'folded' }, false), true, 'or folded it themselves');
  assert.equal(heroFolded('desk', { other: 'open' }, false), false, 'the calls section is one of the other three');
  assert.deepEqual(SUB_IDS.map(heroGroup), ['today', 'other', 'other']);
  assert.equal(heroFolded('today', { other: 'open' }, true), true, 'the other three do not change Today'); assert.equal(heroFolded('today', { today: 'open' }, false), false);
  assert.equal(heroFolded('today', null, false), true, 'a missing choice object is safe');
});
