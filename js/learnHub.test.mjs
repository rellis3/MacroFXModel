// js/learnHub.test.mjs: node js/learnHub.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ITEMS, TRACKS, LEVELS, hubFor, cleanSwitches, isOn, itemAt, pagePath, isMainZone, assetsOf, learnerPage, switchable } from './learnHub.js';
const root = new URL('../', import.meta.url), read = f => { try { return fs.readFileSync(new URL('.' + f, root), 'utf8'); } catch { return null; } };
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const id = x => ITEMS.find(i => i.id === x);

t('every item is on a track, unique, and its page exists', () => {
  assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  for (const i of ITEMS) {
    assert.ok(TRACKS.some(x => x.id === i.track), i.id);
    if (!i.idea) assert.ok(i.href && Array.isArray(i.at), i.id);
    if (i.href) assert.ok(read(i.href) != null, `${i.id}: ${i.href} is missing`);
    if (i.at?.length) assert.equal(itemAt(i.href), i, `${i.id} does not cover its own page`);
  }
});
t('every item has a drawing on the page', () => { const h = read('/education-terminal.html'); for (const i of ITEMS.filter(i => i.card !== false)) assert.match(h, new RegExp(`\\n    ${i.art}: function`), i.art); });
t('every built item says how hard it is, and a learner is told', () => {
  for (const i of ITEMS) if (!i.idea && i.card !== false) assert.ok(LEVELS[i.level], i.id);
  for (const i of hubFor('learner', {}).items) assert.ok(Object.values(LEVELS).includes(i.level), i.id);
});
t('a learner starts with Theory Lab pages only, and never the owner notes', () => {
  const h = hubFor('learner', {});
  assert.ok(h.items.length >= 5 && h.items.every(i => i.href.startsWith('/theory-lab/')));
  assert.doesNotMatch(JSON.stringify(h), /"(?:lock|warn|on|idea)"/);
  assert.ok(!h.tracks.some(x => x.id === 'next'));
});
t('locked items and ideas never open for a learner, whatever is saved', () => {
  const all = Object.fromEntries(ITEMS.map(i => [i.id, true]));
  for (const i of hubFor('learner', all).items) assert.ok(switchable(id(i.id)));
  assert.equal(isOn(id('library'), all), false); assert.equal(isOn(id('idea-builder'), all), false);
});
t('the Theory Lab is one card; its locked projects keep their lock without one', () => {
  const o = hubFor('owner', {}).items; assert.equal(o.filter(i => i.href === '/theory-lab/index.html').length, 1);
  for (const p of ['cap-vol', 'cap-macro']) { assert.ok(!o.some(i => i.id === p)); assert.equal(isOn(id(p), { [p]: true }), false); assert.equal(itemAt(id(p).href)?.id, p); }
  // every page the lab's front page links to opens with the lab's switch, or has a card or rule of its own
  for (const m of read('/theory-lab/index.html').matchAll(/href="([a-z-]+\.html)/g)) assert.ok(itemAt('/theory-lab/' + m[1]), m[1]);
});
t('the three sets of lessons are rows under the Theory Lab card, for the owner only', () => {
  const lab = s => hubFor('owner', s).items.find(i => i.id === 'lab'); assert.deepEqual(lab({}).parts.map(p => [p.id, p.on, !!p.lock]), [['classes', true, false], ['own-lessons', false, true], ['institutional', false, true]]);
  assert.ok(!('parts' in hubFor('learner', {}).items[0])); assert.equal(cleanSwitches({ classes: false }).ok, true); assert.equal(cleanSwitches({ institutional: true }).ok, false); assert.equal(cleanSwitches({ 'own-lessons': true }).ok, false);
  assert.equal(isOn(id('classes'), {}), true); assert.equal(isOn(id('classes'), { classes: false }), false); assert.equal(isOn(id('classes'), { classes: true, lab: false }), false);
  for (const p of ['/theory-lab/class.html', '/theory-lab/class', '/theory-lab//class/theta-decay.json', '/theory-lab/class/audio/theta-decay.m4a']) assert.equal(itemAt(p)?.id, 'classes', p);
});
t('a saved switch wins over the default, both ways', () => {
  assert.equal(isOn(id('lab'), { lab: false }), false); assert.equal(isOn(id('desk-day'), { 'desk-day': true }), true); assert.equal(isOn(id('desk-day'), {}), false);
});
t('a bad POST is refused whole', () => {
  for (const b of [null, [], {}, { nope: true }, { library: true }, { 'idea-builder': true }, { lab: 'yes' }, { __proto__x: true }, { constructor: true }]) assert.equal(cleanSwitches(b).ok, false, JSON.stringify(b));
  assert.deepEqual(cleanSwitches({ lab: false }).clean, { lab: false });
});
t('one page, one answer, however it is spelled', () => {
  for (const p of ['/theory-lab/stories.html', '/theory-lab/stories', '//theory-lab//stories.html', '/theory-lab/%73tories.html', '/Theory-Lab/Stories.html']) assert.equal(itemAt(p)?.id, 'lab', p);
  assert.equal(itemAt('/theory-lab/')?.id, 'lab'); assert.equal(itemAt('/theory-lab/lessons/theta-decay-micro.html')?.id, 'lab');
  assert.equal(pagePath('/a/%2e%2e/b'), null); assert.equal(pagePath('/%zz'), null); assert.equal(itemAt('/index.html'), null);
});
t('the files a dashboard page loads are found, and nothing outside them', () => {
  for (const i of ITEMS.filter(isMainZone)) for (const f of assetsOf(i.at[0], read)) assert.doesNotMatch(f, /server|kv\.js|\.env|node_modules/, `${i.id}: ${f}`);
  assert.ok(assetsOf('/courtroom.html', read).has('/js/deskEvidence.js'));
});
t('the learner copy gets the frame once, before the last body tag', () => {
  const h = learnerPage('<body>x</body>', ['/education-terminal.html']); assert.match(h, /learnFrame\.js" data-open="\/education-terminal\.html" defer><\/script><\/body>$/);
});
t('the switches are kept for good in both stores', () => { for (const f of ['/kv.js', '/_worker.js']) assert.match(read(f), /'learn_hub_access_v1'/, f); });
console.log(`${n} passed`);
