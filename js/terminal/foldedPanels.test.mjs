import test from 'node:test'; import assert from 'node:assert/strict';
import { PANELS, TODAY_FOLDS, isShut, barHtml, listHtml } from './foldedPanels.js';
import { SURFACES } from './tabRegistry.js';

test('every folded, moved or retired panel is a registered surface and carries its date, its reason and the request it came from', () => {
  const ids = new Set(SURFACES.map(s => s.id));
  for (const p of PANELS) { assert.ok(ids.has(p.surface), p.surface); assert.match(p.date, /^\d{4}-\d{2}-\d{2}$/); assert.ok(p.why.length > 20 && p.asked.length > 10 && p.title && p.tab && p.hash); assert.ok(['folded', 'peek', 'moved', 'retired'].includes(p.state)); }
  assert.equal(new Set(PANELS.map(p => p.surface)).size, PANELS.length);
});
test('a listed panel starts shut, the reader\'s own choice is kept, and an unlisted panel is never shut', () => {
  const s = TODAY_FOLDS[0].surface;
  assert.equal(isShut(s, {}), true); assert.equal(isShut(s, { [s]: 'open' }), false); assert.equal(isShut(s, { [s]: 'shut' }), true); assert.equal(isShut('panel.ov.morningboard', {}), false);
  assert.match(barHtml(TODAY_FOLDS[0], true), /aria-expanded="false"/); assert.match(barHtml(TODAY_FOLDS[0], false), /aria-expanded="true"/);
});
test('the Access page list names every panel and says that nothing is deleted', () => {
  const h = listHtml(); for (const p of PANELS) assert.ok(h.includes(p.title.replace(/'/g, '&#39;')), p.title);
  assert.match(h, /Nothing here is deleted/); assert.match(h, /No panel has been retired yet/);
});
