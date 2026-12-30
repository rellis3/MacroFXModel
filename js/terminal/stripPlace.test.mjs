// js/terminal/stripPlace.test.mjs: where the World stress line and the money globe bar sit (site map 2.1 and 2.22, approved change 4, 2026-12-30).
import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.__terminalFeelNoAutoStart = true;
const { placeFor, GLOBE_GROUPS, CSS, mountStripPlace } = await import('./stripPlace.js');
const { GROUPS } = await import('./tabGroupsCore.js');
const { PANELS } = await import('./foldedPanels.js');

test('on Today both bars are below the answer: the stress line under the pairs table, the globe bar at the foot', () => {
  assert.deepEqual(placeFor({ tab: 'overview', sub: 'today', group: 'today' }), { strip: 'answer', globe: 'foot' });
  // the Overview as one long page (sections off for this login) is Today too
  assert.deepEqual(placeFor({ tab: 'overview', sub: null, group: 'today' }), { strip: 'answer', globe: 'foot' });
});
test('on every other tab the stress line stays on top as one line, and the globe bar shows only on Rates and More', () => {
  for (const g of GROUPS) for (const p of g.tabs) {
    const [tab, view] = p.split('@'); if (tab === 'overview' && !view) continue;
    const w = placeFor({ tab, sub: tab === 'overview' ? view : null, group: g.id });
    assert.equal(w.strip, 'top', p); assert.equal(w.globe, GLOBE_GROUPS.includes(g.id) ? 'top' : 'off', p);
  }
  assert.deepEqual(placeFor({ tab: 'overview', sub: 'risk', group: 'today' }), { strip: 'top', globe: 'off' });
  // the groups named are real nav groups
  for (const id of GLOBE_GROUPS) assert.ok(GROUPS.some(g => g.id === id), id);
});
test('both moves are on the folded-panels list with the owner\'s request, and the styles use theme tokens only', () => {
  for (const id of ['widget.worldstress', 'widget.globe3d']) { const p = PANELS.find(x => x.surface === id); assert.ok(p, id); assert.equal(p.state, 'moved'); assert.match(p.asked, /Nov 2026|Dec 2026/); }
  assert.doesNotMatch(CSS, /#[0-9a-f]{3,8}\b|rgb\(\s*\d/i);
});
test('the two bars move into the Overview on Today, go home before it is rewritten and on another tab, and are never lost', () => {
  const mk = (id, attrs = {}) => { const e = { id, attrs, kids: [], parentNode: null, dataset: {}, classList: null,
    get nextSibling() { const k = this.parentNode?.kids ?? []; return k[k.indexOf(this) + 1] ?? null; },
    insertBefore(n, ref) { n.parentNode?.kids.splice(n.parentNode.kids.indexOf(n), 1); const i = ref ? this.kids.indexOf(ref) : -1; if (i < 0) this.kids.push(n); else this.kids.splice(i, 0, n); n.parentNode = this; return n; },
    appendChild(n) { return this.insertBefore(n, null); },
    querySelector(s) { return this.kids.find(k => s.includes(k.attrs['data-surface'] ?? '\u0000')) ?? null; } }; return e; };
  const main = mk('main'), ws = mk('wstrip'), g3 = mk('g3d'), ov = mk('overview'), fx = mk('', { 'data-surface': 'panel.ov.fxmorning' }), glance = mk('glance');
  for (const e of [ws, g3, ov]) main.appendChild(e); for (const e of [fx, glance]) ov.appendChild(e);
  const cls = new Set(), S = { tab: 'overview', group: 'today' };
  const doc = { getElementById: id => ({ overview: ov, wstrip: ws.parentNode ? ws : null, g3d: g3.parentNode ? g3 : null })[id] ?? null, head: { appendChild() {} }, createElement: () => ({}), addEventListener() {},
    querySelector: s => (s.startsWith('#tabs ') ? { dataset: { t: S.tab } } : s.startsWith('#tabsMerged ') ? { dataset: { g: S.group } } : null),
    body: { classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)) } } };
  const win = { addEventListener() {}, setTimeout: f => f(), MutationObserver: class { observe() {} } };
  assert.equal(mountStripPlace({ doc, win }), true);
  assert.deepEqual(ov.kids.map(k => k.id || 'answer'), ['answer', 'wstrip', 'glance', 'g3d']); assert.equal(cls.has('strips-thin'), false);
  win.deskStripsHome(); assert.deepEqual(main.kids.map(k => k.id), ['wstrip', 'g3d', 'overview']);
  win.deskStripPlace.place(); assert.deepEqual(ov.kids.map(k => k.id || 'answer'), ['answer', 'wstrip', 'glance', 'g3d']);
  S.tab = 'pair'; S.group = 'markets'; win.deskStripPlace.place();
  assert.deepEqual(main.kids.map(k => k.id), ['wstrip', 'g3d', 'overview']); assert.equal(cls.has('strips-thin'), true); assert.equal(cls.has('sp-globe-off'), true);
  S.tab = 'macro'; S.group = 'rates'; win.deskStripPlace.place(); assert.equal(cls.has('sp-globe-off'), false);
});
