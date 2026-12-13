import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SECTIONS, COMPANION, ENGINE_TOOLS, labelOf, sectionOf, itemsFor, activeSection } from './jarvisNav.js';

test('sections: six, unique ids, every item belongs to exactly one section, every section has a home that is one of its items', () => {
  assert.equal(SECTIONS.length, 6); assert.equal(new Set(SECTIONS.map(s => s.id)).size, 6);
  const seen = new Set();
  for (const s of SECTIONS) {
    assert.ok(s.label && s.hint && s.items.length >= 2, s.id);
    assert.ok(s.items.some(i => i[0] === s.home[0] && i[1] === s.home[1]), `${s.id}: home must be one of its items`);
    for (const [k, id, label] of s.items) { const key = `${k}:${id}`; assert.ok(!seen.has(key), `${key} appears in two sections`); seen.add(key); assert.ok(label && label === label.toUpperCase(), key); }
  }
});
// GUARD (2026-12-13): derived from the shipped module list, not hand-kept. A view registered in a file listed in
// MODULE_FILES but absent from the menu is built and unreachable: that is how 'multiverse', 'mvscore', 'odds' and
// 'expiries' all shipped with no way to open them. Covers the `const ID = '...'` convention, which is every current view.
test('GUARD: every module the HUD loads is reachable from the menu (derived from MODULE_FILES, never a hand-kept list)', () => {
  const dir = new URL('.', import.meta.url);
  const nav = fs.readFileSync(new URL('jarvisNav.js', dir), 'utf8');
  const mods = fs.readFileSync(new URL('jarvisModules.js', dir), 'utf8');
  const stranded = [];
  for (const [, f] of mods.matchAll(/'\.\/(jarvis[A-Za-z0-9]+\.js)'/g)) {
    const p = new URL(f, dir);
    if (!fs.existsSync(p)) continue;
    const src = fs.readFileSync(p, 'utf8');
    const m = src.match(/const ID = '([a-z0-9]+)'/);
    if (!m || !src.includes('registerJarvisModule')) continue;
    if (!nav.includes(`['view', '${m[1]}'`) && !nav.includes(`['tool', '${m[1]}'`)) stranded.push(`${f} registers '${m[1]}' but no menu item opens it`);
  }
  assert.deepEqual(stranded, [], stranded.join('; '));
});

// GUARD (2026-12-13): every HUD module PARSES as an ES module. These files are loaded by dynamic import at runtime,
// so they are in no page's static graph (js/browserModuleGraph.contract.test.mjs walks those) and no test imports them:
// a syntax error in one shipped green and killed only that view in the browser. `node --check` on a .js in this package
// checks it as CommonJS and lets `export`-shaped mistakes through, so this parses them as real ES modules instead.
// One child process for the whole list (about half a second); one per file took fourteen seconds of every pre-push.
test('GUARD: every module the HUD loads parses as an ES module', () => {
  const dir = new URL('.', import.meta.url);
  const mods = fs.readFileSync(new URL('jarvisModules.js', dir), 'utf8');
  const files = [...mods.matchAll(/'\.\/(jarvis[A-Za-z0-9]+\.js)'/g)].map(m => fileURLToPath(new URL(m[1], dir))).filter(f => fs.existsSync(f));
  const code = "const vm = require('node:vm'), fs = require('node:fs'); const out = [];"
    + " for (const f of process.argv.slice(1)) { try { new vm.SourceTextModule(fs.readFileSync(f, 'utf8'), { identifier: f }); } catch (e) { out.push(`${f}: ${e.message}`); } }"
    + " console.log(JSON.stringify(out));";
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '-e', code, '--', ...files], { encoding: 'utf8' });
  assert.equal(r.status, 0, `the parse check did not run: ${r.stderr}`);
  const broken = JSON.parse(r.stdout.trim() || '[]').map(x => x.split(/[\\/]/).slice(-2).join('/'));
  assert.ok(files.length > 20, `expected the HUD's module list, found ${files.length}`);
  assert.deepEqual(broken, [], broken.join('; '));
});

test('every picture and panel the HUD ships is reachable from some section', () => {
  const views = ['globe', 'candles', 'bubbles', 'skyline', 'orbit', 'session', 'wx', 'net', 'chainfly', 'yields', 'ccy', 'vol', 'gamma', 'book'];
  const tools = ['broadcast', 'news', 'film', 'media', 'markets', 'radar', 'brief', 'precedent', 'ask', 'explain', 'papers', 'alerts', 'system'];
  for (const v of views) assert.ok(sectionOf('view', v), `view ${v} has no section`);
  for (const t of tools) assert.ok(sectionOf('tool', t), `tool ${t} has no section`);
});
test('WATCH holds ONE morning programme: the broadcast; SHOW is an engine with no button that still lands in WATCH', () => {
  const w = SECTIONS.find(s => s.id === 'watch');
  assert.deepEqual(w.home, ['tool', 'broadcast']); assert.equal(labelOf('tool', 'broadcast'), 'MORNING SHOW');
  assert.equal(sectionOf('tool', 'show'), null, 'no second morning-show button');
  assert.equal(w.items.filter(i => /MORNING/.test(i[2])).length, 1);
  assert.equal(ENGINE_TOOLS.show, 'watch'); assert.equal(activeSection('show', 'candles').id, 'watch', 'the NEWSLETTER playing through SHOW keeps WATCH lit');
});
test('companions point at real panels; labelOf and sectionOf agree; itemsFor leaves out what is not registered', () => {
  for (const [v, t] of Object.entries(COMPANION)) { assert.ok(sectionOf('view', v), v); if (t) assert.ok(sectionOf('tool', t), `${v} companion ${t}`); }
  assert.equal(labelOf('view', 'candles'), 'MARKET BOARD'); assert.equal(sectionOf('view', 'candles').id, 'markets'); assert.equal(labelOf('view', 'nope'), null);
  const mk = SECTIONS.find(s => s.id === 'markets'), only = itemsFor(mk, (k, id) => id === 'candles' || id === 'markets');
  assert.deepEqual(only.map(x => x.id), ['candles', 'markets']);
});
test('activeSection: an open panel wins, otherwise the picture decides; unknown falls back to Markets', () => {
  assert.equal(activeSection('ask', 'candles').id, 'ask'); assert.equal(activeSection('chain', 'yields').id, 'macro'); assert.equal(activeSection(null, 'gamma').id, 'pos'); assert.equal(activeSection('chain', 'zzz').id, 'markets');
  assert.equal(activeSection('markets', 'yields').id, 'markets');
});
