// The Options tab's export panel (js/terminal/optionsExport.js), ported from OI Lab v2's header buttons.
//   node --test js/terminal/optionsExport.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXPORTS, EXPORT_IDS, exportById, exportHtml, optionsHtml, routeFor, defaultOptions, OPTIONS, EXPORT_NOTE, SCOPE_WORDS } from './optionsExport.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('every paste has a route, a scope word and an indicator', () => {
  assert.equal(new Set(EXPORT_IDS).size, EXPORTS.length, 'duplicate export id');
  for (const e of EXPORTS) {
    assert.ok(SCOPE_WORDS[e.scope], `${e.id} has an unknown scope ${e.scope}`);
    assert.ok(e.indicator && e.title && e.what, `${e.id} is missing its words`);
    const r = routeFor(e.id, { pair: 'NAS100_USD' });
    assert.ok(typeof r === 'string' && r.startsWith('/api/'), `${e.id} has no route`);
  }
  assert.equal(routeFor('nope'), null);
  assert.equal(exportById('nope'), null);
  assert.equal(exportById('tiers').id, 'tiers');
});

test('the per-market pastes need a market and say so by returning null', () => {
  assert.equal(routeFor('profile', { pair: null }), null);
  assert.ok(routeFor('profile', { pair: 'XAU/USD' }).includes('pair=XAU%2FUSD'), 'the pair must be encoded');
  // the whole-book pastes do not depend on the market on screen
  for (const id of ['profile-core', 'profile-all', 'profile-books', 'tiers', 'sr-zones', 'levels']) {
    assert.ok(routeFor(id, { pair: null }), `${id} should not need a market`);
  }
});

test('ROUTES MATCH THE PAGE THEY WERE PORTED FROM', () => {
  // Four of the seven are not the shape their name suggests, and a first draft of this file guessed all four wrong
  // (an `all=` flag instead of pair=core/all, and /api/oi-levels for a paste that /api/vol-forecast/zones serves).
  // This pins them to oi-dashboard-v2.html so they cannot drift back.
  const page = fs.readFileSync(path.join(ROOT, 'oi-dashboard-v2.html'), 'utf8');
  const base = r => r.split('?')[0];
  for (const id of EXPORT_IDS) {
    const b = base(routeFor(id, { pair: 'X' }));
    assert.ok(page.includes(b), `${id}: ${b} is not a route oi-dashboard-v2.html calls`);
  }
  assert.ok(page.includes('pair=core&books=all'), 'the every-expiry-book paste shape changed on the page');
  assert.ok(page.includes("'/api/vol-forecast/zones?reach=1'"), 'the levels paste shape changed on the page');
});

test('the options change the query, and default to today + lean', () => {
  const d = defaultOptions();
  assert.deepEqual(d, { today: true, futures: false, lean: true });
  assert.match(routeFor('tiers', { opts: d }), /mode=today/);
  assert.match(routeFor('tiers', { opts: d }), /lean=1/);
  assert.match(routeFor('tiers', { opts: { ...d, today: false } }), /mode=full/);
  assert.match(routeFor('levels', { opts: { ...d, futures: true } }), /terms=futures/);
  assert.doesNotMatch(routeFor('levels', { opts: { ...d, lean: false } }), /lean=1/);
});

test('the panel lists every paste, with one button each', () => {
  const h = exportHtml();
  assert.equal((h.match(/data-export=/g) ?? []).length, EXPORTS.length);
  assert.equal((h.match(/data-exopt=/g) ?? []).length, OPTIONS.length);
  for (const e of EXPORTS) assert.ok(h.includes(`data-export="${e.id}"`), `${e.id} has no button`);
  assert.ok(h.includes(EXPORT_NOTE), 'the placebo caveat must be on the panel');
  assert.match(h, /takes 10–20 s/, 'the slow pastes must say they are slow');
});

test('a busy paste disables only its own button', () => {
  const h = exportHtml({ busy: 'tiers' });
  assert.match(h, /data-export="tiers" disabled/);
  assert.equal((h.match(/disabled/g) ?? []).length, 1);
  assert.match(h, /Building…/);
});

test('option pills reflect state', () => {
  const h = optionsHtml({ today: false, futures: true, lean: true });
  assert.match(h, /data-exopt="futures"[^>]*aria-pressed="true"/);
  assert.match(h, /data-exopt="today"[^>]*aria-pressed="false"/);
});

test('html is escaped and has no stray template holes', () => {
  const h = exportHtml();
  assert.doesNotMatch(h, /undefined|NaN|\[object/);
  assert.doesNotMatch(h, /<script/);
});
