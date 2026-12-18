// The Options tab's two sub-sections (js/terminal/optionsGroups.js): FX first, the equity-index boards one click away, nothing dropped.
//   node --test js/terminal/optionsGroups.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GROUP_IDS, DEFAULT_GROUP, PANELS, ALL_PANELS, shows, groupOf, isIndex, pickGroup, marketsFor, pickMarket, rowsFor, skewFor, pillsHtml } from './optionsGroups.js';
import { SURFACE_IDS } from './tabRegistry.js';
import { SKEW_TO_ID, idOf } from './optionsView.js';

test('the tab opens on FX; every Options panel is registered and shown in at least one sub-section', () => {
  assert.equal(DEFAULT_GROUP, 'fx');
  assert.deepEqual(GROUP_IDS, ['fx', 'index']);
  const reg = SURFACE_IDS.filter(id => id.startsWith('panel.opt.'));
  assert.deepEqual([...ALL_PANELS].sort(), [...reg].sort(), 'no Options panel is left out of both sub-sections');
  assert.equal(PANELS.fx[0], 'panel.opt.gammalive', 'the live gamma chart is on top (owner 2026-12-17)');
  assert.equal(PANELS.index[0], 'panel.opt.gammalive');
  // the six-question read (2026-12-18) sits under the chart, not above it: the top spot is the owner's 2026-12-17 decision
  // and has not been revisited. If it is, move it in PANELS and in renderOptions' markup together.
  assert.equal(PANELS.fx[1], 'panel.opt.read', 'then the read');
  assert.equal(PANELS.index[1], 'panel.opt.read');
  assert.equal(PANELS.fx[2], 'panel.opt.skew', 'then the risk reversals');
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

test('the page draws the panels in the FX-first order and wires the sub-sections', () => {
  const src = fs.readFileSync(new URL('./terminalTabs.js', import.meta.url), 'utf8');
  const at = id => src.indexOf(`<div class="sfc" data-surface="${id}">`);
  const order = ['panel.opt.gammalive', 'panel.opt.skew', 'panel.opt.lines', 'panel.opt.terrain', 'panel.opt.smile', 'panel.opt.path', 'panel.opt.putcall', 'panel.opt.dealers', 'panel.opt.vix'];
  for (let i = 1; i < order.length; i++) assert.ok(at(order[i - 1]) > 0 && at(order[i - 1]) < at(order[i]), `${order[i - 1]} before ${order[i]}`);
  assert.ok(src.includes('OG.pillsHtml(OG.DEFAULT_GROUP)') && src.includes('OG.shows(g, id)'));
});
