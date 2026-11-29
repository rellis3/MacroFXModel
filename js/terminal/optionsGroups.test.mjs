// The Options tab's two sub-sections (js/terminal/optionsGroups.js): FX first, the equity-index boards one click away, nothing dropped.
//   node --test js/terminal/optionsGroups.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GROUP_IDS, DEFAULT_GROUP, PANELS, ALL_PANELS, shows, groupOf, isIndex, pickGroup, marketsFor, pickMarket, rowsFor, pillsHtml } from './optionsGroups.js';
import { SURFACE_IDS } from './tabRegistry.js';

test('the tab opens on FX; every Options panel is registered and shown in at least one sub-section', () => {
  assert.equal(DEFAULT_GROUP, 'fx');
  assert.deepEqual(GROUP_IDS, ['fx', 'index']);
  const reg = SURFACE_IDS.filter(id => id.startsWith('panel.opt.'));
  assert.deepEqual([...ALL_PANELS].sort(), [...reg].sort(), 'no Options panel is left out of both sub-sections');
  assert.equal(PANELS.fx[0], 'panel.opt.skew', 'FX opens on the risk reversals');
  assert.equal(PANELS.fx[1], 'panel.opt.lines');
  for (const id of ['panel.opt.vix', 'panel.opt.smile']) { assert.ok(!shows('fx', id), `${id} is index content`); assert.ok(shows('index', id)); }
  assert.ok(!shows('index', 'panel.opt.skew'));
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

test('pills: a tablist, the open one selected', () => {
  const h = pillsHtml('index');
  assert.match(h, /role="tablist"/);
  assert.match(h, /data-optgrp="index" aria-selected="true"/);
  assert.match(h, /data-optgrp="fx" aria-selected="false"/);
  assert.match(h, /Equity index options/);
});

test('the page draws the panels in the FX-first order and wires the sub-sections', () => {
  const src = fs.readFileSync(new URL('./terminalTabs.js', import.meta.url), 'utf8');
  const at = id => src.indexOf(`<div class="sfc" data-surface="${id}">`);
  const order = ['panel.opt.skew', 'panel.opt.lines', 'panel.opt.terrain', 'panel.opt.smile', 'panel.opt.path', 'panel.opt.putcall', 'panel.opt.dealers', 'panel.opt.vix'];
  for (let i = 1; i < order.length; i++) assert.ok(at(order[i - 1]) > 0 && at(order[i - 1]) < at(order[i]), `${order[i - 1]} before ${order[i]}`);
  assert.ok(src.includes('OG.pillsHtml(OG.DEFAULT_GROUP)') && src.includes('OG.shows(g, id)'));
});
