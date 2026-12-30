// js/terminal/overviewSections.test.mjs: the Overview pill row over the stand-in DOM (js/terminal/feelFakeDom.fixtures.mjs). It proves the wiring: the map is pinned above the
// pills for every section (with a fold control remembered per browser), only the open section's blocks are on screen, grids that hold only hidden blocks go too, a lone
// visible block takes the row, the choice is remembered, hash links and the hook work, a block off for the session never gets a section, and with the preview not mounted
// nothing changes. The Today-only placement of the glance block and the flag card is css (overview-sections.css, asserted in overviewSubtabs.test.mjs); here the page's attribute
// that css reads is checked. It does NOT prove the look (themes, phone width) or the feel in a real browser: scripts/overview-sections-check.mjs is for that.
// node --test js/terminal/overviewSections.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePage, makeWin, memStore } from './feelFakeDom.fixtures.mjs';
import { mountOverviewSections } from './overviewSections.js';
import { LS_KEY, HERO_LS, CALLS_SUB, CALLS_NOTE } from './overviewSubtabs.js';

const BLOCK = (id, body = '<div class="card">x</div>') => `<div class="sfc" data-surface="${id}">${body}</div>`;
// the real Overview's shape (2026-11-29 declutter): the glance wrapper and the flag card (drawn by their own modules, at the top), the headline, the desk's views, a two-column
// grid (regime | releases), a heading and the wire; then the "More on the day" fold holding the map and every other block (a column grid of four, #xo with the injected blocks)
const OVERVIEW = `<div class="rfs-compact" data-rfs-compact data-surface="panel.risk.strip">flags</div><div class="fl-host" data-surface="panel.ov.glance"><div class="fl-glance">glance</div></div>
${BLOCK('panel.ov.book')}${BLOCK('panel.ov.playbooks')}${BLOCK('panel.ov.movedwhy')}
<div class="grid g2" id="g-top">${BLOCK('panel.ov.regime')}${BLOCK('panel.ov.releases')}</div>
<div class="sec" id="h-news"><h2>News and events</h2></div>${BLOCK('panel.ov.wire')}
<div class="ov-more" id="ovmore"><button type="button" class="ov-more-btn" data-ovmore>More on the day</button><div class="ov-more-body" id="ovmorebody">${BLOCK('panel.ov.hero', '<div class="card hero"><div class="hhead"><span class="lbl">The desk\'s world · 2026-11-16</span><h2>USD strongest, NZD weakest</h2></div></div>')}${BLOCK('panel.ov.booktape')}${BLOCK('panel.ov.bookintel', '<div id="bkintel">book intel</div>')}
<div class="grid g2" id="g-col">${BLOCK('panel.ov.strength')}${BLOCK('panel.ov.exposure')}${BLOCK('panel.ov.record')}</div>
${BLOCK('panel.ov.week')}<div id="xo">${BLOCK('panel.ov.riskstate')}${BLOCK('panel.ov.em')}${BLOCK('panel.ov.alerts')}${BLOCK('panel.ov.ccystrength')}</div>${BLOCK('panel.ov.dayshape')}
${BLOCK('panel.ov.riskwarn')}</div></div>`;

function setup({ isOn = () => true, hash = '', saved = null, hero = null, phone = false } = {}) {
  const doc = makePage();
  doc.getElementById('overview').innerHTML = OVERVIEW;
  const store = memStore(); if (saved) store.setItem(LS_KEY, saved); if (hero) store.setItem(HERO_LS, JSON.stringify(hero));
  // the stand-in window gets a CustomEvent and a dispatchEvent that keeps what was sent, so the 'ovsection' event the source sends runs as it does in a browser
  const events = [];
  const win = makeWin(doc, { deskSurfaceOn: isOn, localStorage: store, location: { hash }, matchMedia: q => ({ matches: phone && /max-width: 700px/.test(q) }), history: { replaceState: (a, b, h) => { win.location.hash = h; } }, redrawn: 0,
    CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail ?? null; } }, dispatchEvent: e => { events.push([e.type, e.detail]); return true; } });
  win.redrawHero = () => { win.redrawn++; };
  const m = mountOverviewSections({ doc, win });
  const sec = doc.getElementById('overview');
  const cls = id => (sec.querySelector(`[data-surface="${id}"]`)?.attrs.class ?? '');
  const shown = id => !cls(id).split(/\s+/).includes('ovs-off');
  const open = () => [...sec.querySelectorAll('.sfc')].filter(e => shown(e.attrs['data-surface'])).map(e => e.attrs['data-surface']);
  return { doc, win, sec, m, store, shown, open, cls, events };
}
// Moving between sections the way a browser allows it. The css hides the row's own Calls pill, and on the calls section it hides the whole row (the stand-in DOM does not
// model css), so into and out of the calls section the tests use the page's hook; between the other three they click the pill.
const go = (t, id) => (id === CALLS_SUB || t.sec.attrs['data-ovs-sub'] === CALLS_SUB ? t.win.deskOverviewSections.show(id) : t.doc.fire('click', t.sec.querySelector(`.ovs-pills [data-ovsub="${id}"]`)));
const pressed = (sec, id) => sec.querySelector(`[data-ovsub="${id}"]`)?.attrs['aria-pressed'];
const kids = sec => sec.kids.filter(k => k.tag !== '#text');
const folded = sec => (sec.querySelector('[data-surface="panel.ov.hero"]').attrs.class ?? '').includes('ovs-folded');

test('the pill row follows the map in the page, offers all four sections, and Today is open showing only its blocks; the map is in no section', () => {
  const { sec, shown, open } = setup();
  // the map sits inside the More on the day fold: the fold bar goes right above it there, the pills right after the fold (the css order puts both on top)
  const body = sec.querySelector('#ovmorebody'), inner = kids(body).map(k => k.attrs.class ?? '');
  const iHero = kids(body).findIndex(k => k.attrs['data-surface'] === 'panel.ov.hero');
  assert.ok(inner[iHero - 1].includes('ovs-herobar'), 'the fold bar sits right above the map');
  const order = kids(sec).map(k => k.attrs.class ?? ''), iMore = kids(sec).findIndex(k => k.attrs.id === 'ovmore');
  assert.ok(order[iMore + 1].includes('ovs-pills'), 'the pills come right after the fold that holds the map');
  assert.deepEqual(sec.querySelectorAll('.ovs-pills [data-ovsub]').map(b => b.attrs['data-ovsub']), ['today', 'risk', 'desk'], 'three pills in the row (the link to the calls at the foot of Today is counted in its own test)');
  // 2026-12-30 (owner, site map change 2): the Overview's Currencies section is empty, so its pill is gone; this line pinned four pills before that date
  assert.deepEqual(sec.querySelectorAll('.ovs-pills [data-ovsub]').map(b => b.textContent), ['Today', 'Risk & markets', 'Calls']);
  assert.deepEqual(open().filter(id => id !== 'panel.ov.hero').sort(), ['panel.ov.movedwhy', 'panel.ov.regime', 'panel.ov.releases', 'panel.ov.wire', 'panel.ov.alerts'].sort());
  assert.equal(shown('panel.ov.hero'), true);
  assert.equal(shown('panel.ov.book'), false, 'the book is a call block: not on Today');
  assert.equal(shown('panel.ov.playbooks'), false);
  assert.equal(shown('panel.ov.week'), false);
  assert.equal(shown('panel.ov.strength'), false);
});

test('with sections on the Overview is a flex column and says which section is open (the css hides the glance and the flag card outside Today from that)', () => {
  const t = setup(), { sec, events } = t;
  assert.ok((sec.attrs.class ?? '').split(/\s+/).includes('ovs-on'));
  assert.equal(sec.attrs['data-ovs-sub'], 'today');
  go(t, 'risk');
  assert.equal(sec.attrs['data-ovs-sub'], 'risk');
  go(t, 'desk');
  assert.equal(sec.attrs['data-ovs-sub'], 'desk', 'the calls section keeps the address word desk (the css that hides the pill row there reads it)');
  // the window hears each change of the open section, once
  assert.deepEqual(events, [['ovsection', 'today'], ['ovsection', 'risk'], ['ovsection', 'desk']]);
  go(t, 'desk');
  assert.equal(events.length, 3, 'opening the section that is already open sends nothing');
  // the glance wrapper and the flag card are not touched by script: they are still in the page (css places and hides them)
  assert.ok(sec.querySelector('.fl-host') && sec.querySelector('.rfs-compact'));
  assert.ok(!(sec.querySelector('.fl-host').attrs.class ?? '').includes('ovs-'), 'no class is put on the glance wrapper by script');
});

test('the map is pinned for every section: never hidden by a section, on every pill', () => {
  const t = setup(), { sec, shown } = t;
  for (const id of ['today', 'risk', 'desk']) {
    go(t, id);
    assert.equal(sec.attrs['data-ovs-sub'], id);
    assert.equal(shown('panel.ov.hero'), true, `the map is on screen on ${id}`);
    assert.ok(sec.querySelector('.ovs-herobar'), 'the fold bar is there');
  }
});

test('the fold control: once opened, Fold shrinks the map to a slim strip with its title; Show brings it back and redraws it; one choice for Today and one for the other three', () => {
  assert.equal(folded(setup().sec), true, 'with no choice yet the map starts folded (review 2026-11-27)');
  const t = setup({ hero: { today: 'open', other: 'open' } }), { sec, doc, store, win } = t;   // an owner who opened it on both
  assert.equal(folded(sec), false);
  go(t, 'risk');
  assert.equal(folded(sec), false);
  doc.fire('click', sec.querySelector('[data-ovs-hero]'));
  assert.equal(folded(sec), true, 'folded on the other three');
  assert.deepEqual(JSON.parse(store.getItem(HERO_LS)), { today: 'open', other: 'folded' });
  const bar = sec.querySelector('.ovs-herobar');
  assert.match(bar.textContent, /USD strongest, NZD weakest/, 'the strip carries the map title');
  assert.match(bar.textContent, /Show map/);
  go(t, 'desk');
  assert.equal(folded(sec), true, 'the same choice on every one of the other three (the calls section is one of them)');
  go(t, 'today');
  assert.equal(folded(sec), false, 'Today keeps its own choice (open)');
  go(t, 'risk');
  assert.equal(folded(sec), true, 'still folded on the other three');
  doc.fire('click', sec.querySelector('[data-ovs-hero]'));
  assert.equal(folded(sec), false, 'Show map expands it again');
  win.flush();
  assert.ok(win.redrawn >= 1, 'it was hidden, so the map is drawn again at its real width');
  assert.deepEqual(JSON.parse(store.getItem(HERO_LS)), { today: 'open', other: 'open' });
});

test('the map starts folded on every section and device until the owner opens it; the choice is remembered on the next visit', () => {
  const a = setup({ phone: true });
  assert.equal(folded(a.sec), true, 'folded on Today too');
  assert.match(a.sec.querySelector('.ovs-herobar').textContent, /Show map/);
  a.doc.fire('click', a.sec.querySelector('[data-ovs-hero]'));   // the owner expands it
  assert.equal(folded(a.sec), false);
  const b = setup({ phone: true, saved: 'risk', hero: { other: 'open' } });   // the next visit
  assert.equal(folded(b.sec), false, 'the owner expanded it: it stays open');
  const c = setup({ phone: true, saved: 'risk', hero: {} });
  assert.equal(folded(c.sec), true);
  const d = setup({ phone: false, saved: 'risk', hero: { today: 'open' } });
  assert.equal(d.sec.attrs['data-ovs-sub'], 'risk');
  assert.equal(folded(d.sec), true, 'a Today choice does not change the other three');
  const e = setup({ phone: false, hash: '#overview/desk', hero: { today: 'open' } });
  assert.equal(e.sec.attrs['data-ovs-sub'], 'desk');
  assert.equal(folded(e.sec), true, 'nor the calls section');
});

test('choosing a section shows its blocks only, remembers it, and puts it in the address', () => {
  const { sec, win, store, open, doc } = setup();
  // 2026-12-30: this test chose the Currencies section before the section was emptied (site map change 2); it now chooses Risk & markets
  doc.fire('click', sec.querySelector('[data-ovsub="risk"]'));
  assert.deepEqual(open().filter(id => id !== 'panel.ov.hero').sort(), ['panel.ov.riskstate', 'panel.ov.em', 'panel.ov.dayshape'].sort(), 'the two merged strength pointers are in no section, so no section shows them');
  assert.equal(store.getItem(LS_KEY), 'risk');
  assert.equal(win.location.hash, '#overview/risk');
  assert.equal(pressed(sec, 'risk'), 'true');
  assert.equal(pressed(sec, 'today'), 'false');
  // the calls section holds every call block, and only those
  win.deskOverviewSections.show('desk');
  assert.deepEqual(open().filter(id => id !== 'panel.ov.hero').sort(), ['panel.ov.book', 'panel.ov.playbooks', 'panel.ov.exposure', 'panel.ov.booktape', 'panel.ov.week', 'panel.ov.riskwarn', 'panel.ov.bookintel', 'panel.ov.record'].sort());
  assert.equal(store.getItem(LS_KEY), 'desk');
  assert.equal(win.location.hash, '#overview/desk');
});

test('a grid that holds only hidden blocks is hidden; a grid left with one visible child takes the whole row', () => {
  const t = setup(), { sec } = t;
  assert.ok(sec.querySelector('#g-col').attrs.class.includes('ovs-off'));
  assert.ok(!sec.querySelector('#g-top').attrs.class.includes('ovs-solo'), 'regime beside releases: two columns on Today');
  assert.ok(!sec.querySelector('#g-top').attrs.class.includes('ovs-off'));
  // 2026-12-30: the lone-child case was the desk ranking on the Currencies section. That section is empty now; the same pointer asked for by its address is the lone child
  const s = setup({ hash: '#overview/strength' });
  assert.ok(s.sec.querySelector('#g-col').attrs.class.includes('ovs-solo'), 'only the ranking of that column is on screen: it takes the whole row');
  assert.ok(!s.sec.querySelector('#g-top').attrs.class.includes('ovs-off'), 'the address opens Today, so Today\'s own grid stays');
  go(t, 'desk');
  const col = sec.querySelector('#g-col').attrs.class;
  assert.ok(!col.includes('ovs-solo') && !col.includes('ovs-off'), 'exposure beside the record: two of that column belong to Calls, so it keeps its columns');
  go(t, 'risk');
  assert.ok(sec.querySelector('#g-top').attrs.class.includes('ovs-off'), 'nothing of the top grid belongs to Risk and markets');
  assert.ok(sec.querySelector('#g-col').attrs.class.includes('ovs-off'));
});

test('the heading Overview draws between blocks is hidden while sections are on', () => {
  const { sec } = setup();
  assert.ok(sec.querySelector('#h-news').attrs.class.includes('ovs-off'));
});

test('the remembered section opens on the next visit; a #overview/ address wins over it', () => {
  assert.equal(pressed(setup({ saved: 'risk' }).sec, 'risk'), 'true');
  const b = setup({ saved: 'risk', hash: '#overview/desk' });
  assert.equal(pressed(b.sec, 'desk'), 'true');
  assert.ok(b.shown('panel.ov.record') && b.shown('panel.ov.book') && !b.shown('panel.ov.regime') && !b.shown('panel.ov.riskstate'));
  // the calls section is the one exception: a new visit opens on the state of the world, never on the calls, though an address can still ask for them (as b did)
  const d = setup({ saved: 'desk' });
  assert.equal(pressed(d.sec, 'today'), 'true', 'a remembered calls section opens on Today');
  assert.ok(d.shown('panel.ov.regime') && !d.shown('panel.ov.book'));
  assert.equal(d.store.getItem(LS_KEY), 'desk', 'the stored choice is left as it was');
  const c = setup({ saved: 'news' });   // a browser that remembered the section that no longer exists
  assert.equal(pressed(c.sec, 'today'), 'true', 'a remembered section that is gone falls back to the first one');
});

test('a section whose blocks are all off for the session is not offered; with one section left there is no pill row, no fold bar and nothing is hidden', () => {
  const deskOff = new Set(['panel.ov.record', 'panel.ov.playbooks', 'panel.ov.alerts']);   // what a desk login does not get
  const a = setup({ isOn: id => !deskOff.has(id) });
  assert.equal(a.sec.querySelectorAll('.ovs-pills [data-ovsub]').length, 3, 'Calls keeps the book and book intelligence, so it is still offered (three sections since 2026-12-30)');
  const keep = new Set(['panel.ov.movedwhy', 'panel.ov.regime', 'panel.ov.releases', 'panel.ov.wire', 'panel.ov.hero']);   // Today's blocks and the pinned map only
  const b = setup({ isOn: id => keep.has(id) });
  assert.equal(b.sec.querySelectorAll('.ovs-pills').length, 0, 'one section: no row');
  assert.equal(b.sec.querySelectorAll('.ovs-herobar').length, 0, 'one section: no fold bar');
  assert.equal(b.sec.querySelectorAll('.ovs-note, .ovs-callslink').length, 0, 'one section: no calls line and no link to the calls');
  assert.ok([...b.sec.querySelectorAll('.sfc, .grid, .sec')].every(e => !(e.attrs.class ?? '').includes('ovs-')), 'one section: nothing carries a hiding class');
  assert.ok(!(b.sec.attrs.class ?? '').includes('ovs-on'), 'and the Overview is not turned into the flex column');
  const c = setup({ isOn: id => !['panel.ov.riskstate', 'panel.ov.em', 'panel.ov.dayshape'].includes(id) });
  assert.equal(c.sec.querySelector('[data-ovsub="risk"]'), null, 'Risk & markets is not offered when its blocks are off');
  assert.deepEqual(c.sec.querySelectorAll('.ovs-pills [data-ovsub]').map(x => x.attrs['data-ovsub']), ['today', 'desk']);
});

test('keys: arrows move along the pills on the row, Home and End jump, the arrow keys are consumed, and they never land on the calls (which have no pill on the row)', () => {
  const { sec, doc, open } = setup();
  const pill = id => sec.querySelector(`[data-ovsub="${id}"]`);
  doc.fire('keydown', pill('today'), { key: 'ArrowRight' });
  assert.equal(pressed(sec, 'risk'), 'true');
  doc.fire('keydown', pill('today'), { key: 'Home' });
  assert.equal(pressed(sec, 'today'), 'true');
  doc.fire('keydown', pill('today'), { key: 'End' });
  assert.equal(pressed(sec, 'risk'), 'true', 'End is the last pill on the row, not the calls');
  doc.fire('keydown', pill('risk'), { key: 'ArrowRight' });
  assert.equal(pressed(sec, 'today'), 'true', 'wraps past the calls');
  doc.fire('keydown', pill('today'), { key: 'Home' });
  assert.equal(pressed(sec, 'today'), 'true');
  const e = doc.fire('keydown', pill('today'), { key: 'ArrowLeft' });
  assert.equal(e.defaultPrevented, true);
  assert.equal(pressed(sec, 'risk'), 'true');
  assert.ok(open().includes('panel.ov.riskstate') && !open().includes('panel.ov.record'));
});

test('the hook: openOverviewSection takes a section id or a block id, and opens the Overview tab first', () => {
  const { win, sec, doc, open } = setup();
  const tab = doc.querySelector('#tabs [data-t="overview"]'); tab.attrs['aria-selected'] = 'false';
  assert.equal(win.openOverviewSection('news'), false, 'news is no longer a section');
  assert.equal(tab.attrs['aria-selected'], 'false', 'an unknown section does not open the tab');
  assert.equal(win.openOverviewSection('desk'), true);
  assert.equal(tab.attrs['aria-selected'], 'true', 'the tab was opened');
  assert.ok(open().includes('panel.ov.week'));
  // 2026-12-30: "Analyst read vs price read" is on the Currencies tab; the old names hand the reader to that tab and leave the Overview as it was
  const sent = []; win.openCurrency = (c, o) => { sent.push([c, o]); return true; };
  assert.equal(win.openOverviewSection('priceread'), true); assert.equal(win.openOverviewSection('currencies'), true);
  assert.deepEqual(sent, [[null, { block: 'panel.ov.priceread' }], [null, {}]]);
  assert.ok(open().includes('panel.ov.week'), 'the Overview section did not change');
  assert.equal(win.openOverviewSection('panel.ov.dayshape'), true);
  assert.ok(open().includes('panel.ov.dayshape'));
  assert.equal(win.openOverviewSection('nonsense'), false);
  assert.ok(sec.querySelector('.ovs-pills'));
});

test('applying twice changes nothing (so the mutation observer settles); destroy puts everything back', () => {
  const { sec, win, m } = setup();
  const classes = () => JSON.stringify([...sec.querySelectorAll('.sfc, .grid, .sec, .ovs-pills, .ovs-herobar, .ovs-note, .ovs-callslink')].map(e => e.attrs.class)) + sec.attrs.class + sec.attrs['data-ovs-sub'];
  const snapshot = classes();
  win.deskOverviewSections.show('today'); win.deskOverviewSections.show('today');
  assert.equal(classes(), snapshot);
  m.destroy();
  assert.equal(sec.querySelectorAll('.ovs-pills').length, 0);
  assert.equal(sec.querySelectorAll('.ovs-herobar').length, 0);
  assert.ok([...sec.querySelectorAll('.sfc, .grid, .sec')].every(e => !(e.attrs.class ?? '').includes('ovs-')));
  assert.ok(!(sec.attrs.class ?? '').includes('ovs-on'));
  assert.equal(sec.attrs['data-ovs-sub'], undefined);
});

test('with the preview not mounted the Overview is untouched: no pills, no fold bar, no classes', () => {
  const doc = makePage(); doc.getElementById('overview').innerHTML = OVERVIEW;
  const sec = doc.getElementById('overview');
  assert.equal(sec.querySelectorAll('.ovs-pills').length, 0);
  assert.equal(sec.querySelectorAll('.ovs-herobar').length, 0);
  assert.ok([...sec.querySelectorAll('.sfc')].every(e => !(e.attrs.class ?? '').includes('ovs-')));
});

test('a block the Workspace has moved into a tile is no longer inside #overview, so a section never hides it there', () => {
  const { sec, doc, win } = setup();
  const wire = sec.querySelector('[data-surface="panel.ov.wire"]');
  const tile = doc.createElement('div'); doc.body.appendChild(tile);
  wire.remove(); tile.appendChild(wire);   // the stand-in appendChild does not detach from the old parent, so detach first
  win.deskOverviewSections.show('today');
  assert.equal(sec.querySelector('[data-surface="panel.ov.wire"]'), null, 'it is outside #overview, so apply never touches it again');
});

test('the calls section says what it is: the experimental line sits right under the pill row there, and is absent on Today and the other sections', () => {
  const t = setup(), { sec } = t;
  assert.equal(sec.querySelectorAll('.ovs-note').length, 0, 'not on Today');
  go(t, CALLS_SUB);
  assert.equal(sec.querySelectorAll('.ovs-note').length, 1, 'on the calls section');
  const note = sec.querySelector('.ovs-note'), top = kids(sec);
  assert.ok(note.textContent.includes(CALLS_NOTE), 'it carries the wording kept in overviewSubtabs.js');
  assert.match(note.textContent, /experimental, unproven/);
  assert.ok((top[top.indexOf(note) - 1].attrs.class ?? '').includes('ovs-pills'), 'right after the pill row');
  go(t, CALLS_SUB); t.win.deskOverviewSections.show(CALLS_SUB);
  assert.equal(sec.querySelectorAll('.ovs-note').length, 1, 'drawn once, however often the section is applied');
  for (const id of ['risk', 'today']) {
    go(t, CALLS_SUB); go(t, id);
    assert.equal(sec.querySelectorAll('.ovs-note').length, 0, `gone on ${id}`);
  }
  assert.equal(setup({ hash: '#overview/desk' }).sec.querySelectorAll('.ovs-note').length, 1, 'opened straight on the calls address');
});

test('Today carries one way in to the calls: a card at the foot with a control for the calls section; absent on the calls section, on the other sections, and when the calls are not on offer', () => {
  const t = setup(), { sec, doc, open } = t;
  assert.equal(sec.querySelectorAll('.ovs-callslink').length, 1, 'on Today');
  const link = sec.querySelector('.ovs-callslink'), btn = link.querySelector(`[data-ovsub="${CALLS_SUB}"]`), top = kids(sec);
  assert.ok(btn, 'it holds a control that opens the calls section');
  assert.equal(btn.tag, 'button');
  assert.equal(top[top.length - 1], link, 'it is the last thing in the Overview');
  assert.match(link.textContent, /experimental, unproven/);
  doc.fire('click', btn);
  assert.equal(sec.attrs['data-ovs-sub'], CALLS_SUB, 'the control opens the calls section');
  assert.ok(open().includes('panel.ov.book') && !open().includes('panel.ov.regime'));
  assert.equal(sec.querySelectorAll('.ovs-callslink').length, 0, 'absent on the calls section');
  for (const id of ['risk']) { go(t, id); assert.equal(sec.querySelectorAll('.ovs-callslink').length, 0, `absent on ${id}`); }
  go(t, 'today'); t.win.deskOverviewSections.show('today');
  assert.equal(sec.querySelectorAll('.ovs-callslink').length, 1, 'back on Today, drawn once');
  // a session with every call block off: the calls section is not on offer, so Today does not point at it
  const calls = ['panel.ov.book', 'panel.ov.playbooks', 'panel.ov.sizesignals', 'panel.ov.exposure', 'panel.ov.booktape', 'panel.ov.week', 'panel.ov.riskwarn', 'panel.ov.bookintel', 'panel.ov.record'];
  const off = setup({ isOn: id => !calls.includes(id) });
  assert.equal(off.sec.attrs['data-ovs-sub'], 'today');
  assert.equal(off.sec.querySelectorAll('.ovs-callslink').length, 0);
  assert.equal(off.sec.querySelector(`[data-ovsub="${CALLS_SUB}"]`), null, 'no pill and no link for it');
});

// 2026-12-30 (owner, site map change 2: the Overview's own Currencies section empties and its pill goes)
test('the two merged strength pointers are in no section; an address shows one on Today until a pill is pressed; the old Currencies address opens the Currencies tab', () => {
  const t = setup();
  for (const id of ['today', 'risk', 'desk']) { go(t, id); assert.equal(t.shown('panel.ov.strength'), false, `desk ranking hidden on ${id}`); assert.equal(t.shown('panel.ov.ccystrength'), false, `price pointer hidden on ${id}`); }
  const a = setup({ hash: '#overview/ccystrength' });
  assert.equal(a.sec.attrs['data-ovs-sub'], 'today'); assert.equal(a.shown('panel.ov.ccystrength'), true, 'the pointer the address asked for'); assert.equal(a.shown('panel.ov.strength'), false, 'only that one');
  assert.ok(a.shown('panel.ov.movedwhy'), 'Today is otherwise as it was');
  go(a, 'risk'); go(a, 'today');
  assert.equal(a.shown('panel.ov.ccystrength'), false, 'a pill press ends it');
  const sent = [], doc = makePage(); doc.getElementById('overview').innerHTML = OVERVIEW;
  const win = makeWin(doc, { deskSurfaceOn: () => true, localStorage: memStore(), location: { hash: '#overview/currencies' }, matchMedia: () => ({ matches: false }), history: { replaceState: () => {} }, openCurrency: (c, o) => { sent.push([c, o]); return true; },
    CustomEvent: class { constructor(type) { this.type = type; } }, dispatchEvent: () => true });
  mountOverviewSections({ doc, win });
  assert.deepEqual(sent, [[null, {}]], 'the old section address hands the reader to the Currencies tab');
  assert.equal(doc.getElementById('overview').attrs['data-ovs-sub'], 'today', 'and the Overview itself opens on Today');
});
