// The Options tab's two sub-sections (js/terminal/optionsGroups.js): FX first, the equity-index boards one click away, nothing dropped.
//   node --test js/terminal/optionsGroups.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GROUP_IDS, DEFAULT_GROUP, PANELS, ALL_PANELS, shows, groupOf, isIndex, pickGroup, marketsFor, pickMarket, rowsFor, skewFor, pillsHtml } from './optionsGroups.js';
import { SURFACE_IDS } from './tabRegistry.js';
import { ALL_CARDS } from './optionsSections.js';
import { SKEW_TO_ID, idOf } from './optionsView.js';

test('the tab opens on FX; every Options panel is registered and shown in at least one sub-section', () => {
  assert.equal(DEFAULT_GROUP, 'fx');
  assert.deepEqual(GROUP_IDS, ['fx', 'index']);
  const reg = SURFACE_IDS.filter(id => id.startsWith('panel.opt.'));
  assert.deepEqual([...ALL_PANELS].sort(), [...reg].sort(), 'no Options panel is left out of both sub-sections');
  // ORDER is owned by js/terminal/optionsSections.js, not by this file: PANELS answers membership only.
  // Its own test asserts the gamma chart is first in the read section (owner 2026-12-17).
  assert.deepEqual([...PANELS.fx].sort(), [...new Set(PANELS.fx)].sort(), 'no panel listed twice under fx');
  assert.deepEqual([...PANELS.index].sort(), [...new Set(PANELS.index)].sort(), 'no panel listed twice under index');
  assert.ok(PANELS.fx.every(id => PANELS.index.includes(id)), 'the index class shows everything FX does, plus its own');
  for (const id of ['panel.opt.vix', 'panel.opt.smile']) { assert.ok(!shows('fx', id), `${id} is index content`); assert.ok(shows('index', id)); }
  assert.ok(shows('index', 'panel.opt.skew') && shows('fx', 'panel.opt.skew'), 'the skew board is in both, its rows cut to the sub-section');
});

test('markets split by group; the selector never ends up empty; the opening market', () => {
  const all = ['GOLD', 'NQ', 'SPX500', 'US30', 'EURUSD', 'WTI'];
  assert.ok(isIndex('spx500') && !isIndex('GOLD'));
  assert.equal(groupOf('NQ'), 'index'); assert.equal(groupOf('USDJPY'), 'fx');
  assert.deepEqual(marketsFor('fx', all), ['GOLD', 'EURUSD', 'WTI']);
  assert.deepEqual(marketsFor('index', all), ['NQ', 'SPX500', 'US30']);
  assert.deepEqual(marketsFor('index', ['GOLD']), ['GOLD'], 'no index book today: every market, never an empty selector');
  assert.equal(pickMarket('fx', all, 'NQ'), 'GOLD', 'a remembered index market does not open the FX section');
  assert.equal(pickMarket('fx', all, 'EURUSD'), 'EURUSD');
  assert.equal(pickMarket('index', all, 'GOLD'), 'SPX500');
  assert.equal(pickMarket('index', [], null), null);
  assert.equal(pickGroup('index'), 'index'); assert.equal(pickGroup('junk'), 'fx'); assert.equal(pickGroup(null), 'fx');
  assert.deepEqual(rowsFor('index', [{ p: 'NAS100_USD' }, { p: 'EUR/USD' }], r => (r.p === 'NAS100_USD' ? 'NQ' : 'EURUSD')), [{ p: 'NAS100_USD' }]);
});

test('the skew board under each pill keeps only that pill\'s markets: no NQ / ES rows under FX & commodity', () => {
  const sk = { ok: true, asOf: '2026-11-28', rows: ['EUR', 'JPY', 'GOLD', 'WTI', 'SILVER', 'NQ', 'ES'].map(id => ({ id, pair: id })) };
  const map = r => SKEW_TO_ID[r.id] ?? idOf(r.pair);
  const fx = skewFor('fx', sk, map), ix = skewFor('index', sk, map);
  assert.deepEqual(fx.rows.map(r => r.id), ['EUR', 'JPY', 'GOLD', 'WTI', 'SILVER']);
  assert.deepEqual(ix.rows.map(r => r.id), ['NQ', 'ES']);
  assert.equal(fx.asOf, '2026-11-28'); assert.equal(sk.rows.length, 7, 'the payload itself is not changed');
  assert.deepEqual(skewFor('fx', { ok: false, error: 'no pull' }), { ok: false, error: 'no pull' }); assert.equal(skewFor('fx', null), null);
  const src = fs.readFileSync(new URL('./terminalTabs.js', import.meta.url), 'utf8');
  assert.ok(src.includes("OG.skewFor(T.optGroup, E['options-skew'], r => OPV.SKEW_TO_ID[r.id] ?? OPV.idOf(r.pair))"), 'the tab draws the cut payload, mapped the same way as the market list');
  assert.match(fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8'), /function skewHtml\(skIn\) \{[^\n]*\n  const sk = skIn \?\? E\['options-skew'\];/);
});

test('pills: a tablist, the open one selected', () => {
  const h = pillsHtml('index');
  assert.match(h, /role="tablist"/);
  assert.match(h, /data-optgrp="index" aria-selected="true"/);
  assert.match(h, /data-optgrp="fx" aria-selected="false"/);
  assert.match(h, /Equity index options/);
});

test('the markup order follows SECTIONS, and both axes are wired', () => {
  const src = fs.readFileSync(new URL('./terminalTabs.js', import.meta.url), 'utf8');
  const at = id => src.indexOf(`<div class="sfc" data-surface="${id}">`);
  // ORDER IS OWNED BY js/terminal/optionsSections.js. This guard checks the markup against that file rather than
  // against a copy of it here, so there is nothing to keep in step by hand when a section gains a card.
  const order = ALL_CARDS;
  for (const id of order) assert.ok(at(id) > 0, `${id} is in a section but has no markup`);
  for (let i = 1; i < order.length; i++) assert.ok(at(order[i - 1]) < at(order[i]), `${order[i - 1]} must be drawn before ${order[i]}`);
  // both filters are applied: the section decides what is open, the market class what the open section may show
  assert.ok(src.includes('OG.pillsHtml(OG.DEFAULT_GROUP)'), 'the market-class pills are rendered');
  assert.ok(src.includes('OSE.navHtml('), 'the section nav is rendered');
  assert.match(src, /OSE\.shows\(T\.optSection, id, x => OG\.shows\(g, x\)\)/, 'a panel needs BOTH axes to be drawn');
});
