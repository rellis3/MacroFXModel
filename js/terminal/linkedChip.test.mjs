// js/terminal/linkedChip.test.mjs: the frame's linked-market chip, and the tabs that adopt the linked market (approved change 5, 2026-12-30).
import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.__terminalFeelNoAutoStart = true;
const { chipHtml, marketName, CSS } = await import('./linkedChip.js');
const { createSelection } = await import('./selectionCore.js');
const { linkedMarket } = await import('./pairPlanCore.js');
const { mountEcoGrid, filtersHtml, defaultFilters, CCY_COUNTRIES } = await import('./ecoGridView.js');

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('the chip names the linked market in plain words, opens its page and can clear it', () => {
  const h = chipHtml({ linked: true, inst: 'EURUSD' });
  assert.match(h, /Linked market: <b>EUR\/USD<\/b>/); assert.match(h, /data-lkm="open"/); assert.match(h, /data-lkm="clear"/); assert.match(h, /Calendar&#39;s filter \(EUR and USD\)/);
  assert.match(chipHtml({ linked: true, inst: 'GOLD' }), /Linked market: <b>Gold<\/b>/);
  assert.equal(marketName('USDJPY'), 'USD/JPY');
  // no code names, no API paths
  assert.doesNotMatch(h, /EURUSD|deskSel|\/api\//);
});
test('nothing linked draws nothing; the link switched off says so and offers to link again', () => {
  assert.equal(chipHtml(null), ''); assert.equal(chipHtml({ linked: true, inst: null }), '');
  const off = chipHtml({ linked: false, inst: 'EURUSD' }); assert.match(off, /market link off/); assert.match(off, /data-lkm="on"/); assert.doesNotMatch(off, /EUR\/USD/);
  assert.doesNotMatch(CSS, /#[0-9a-f]{3,8}\b(?![\w-])|rgb\(\s*\d/i);
});
test('clear drops the market and keeps the candle size; every listener is told', () => {
  const s = createSelection({ store: mem() }), seen = [];
  s.set({ inst: 'EURUSD', tf: '1h' }); s.subscribe(x => seen.push(x.changed.join()));
  assert.deepEqual(s.unset(['inst'], 'chip'), ['inst']); assert.deepEqual(s.get(), { tf: '1h' }); assert.deepEqual(seen, ['inst']);
  assert.deepEqual(s.unset(['inst']), []); assert.equal(seen.length, 1);
  assert.equal(linkedMarket({ deskSelection: s }), null);
});
test('the Calendar opens on the two currencies of the linked pair, says so, and gives the reader\'s own filter back', () => {
  const s = createSelection({ store: mem() }); s.set({ inst: 'EURUSD' });
  const was = globalThis.deskSelection; globalThis.deskSelection = s;
  try {
    const host = { innerHTML: '', addEventListener() {} }, g = mountEcoGrid(host);
    g.set({ ok: true, rows: [], countries: ['EU', 'JP', 'US'] });
    assert.match(host.innerHTML, /Showing EUR and USD: the two currencies of the linked market, EUR\/USD\. Press Any country for every release\./);
    assert.match(host.innerHTML, /data-eco-ctry="US" aria-pressed="true"/); assert.match(host.innerHTML, /data-eco-ctry="EU" aria-pressed="true"/); assert.match(host.innerHTML, /data-eco-ctry="JP" aria-pressed="false"/);
    // another pair pressed on Today moves the filter with it
    s.set({ inst: 'USDJPY' }, 'ui'); assert.match(host.innerHTML, /linked market, USD\/JPY/); assert.match(host.innerHTML, /data-eco-ctry="JP" aria-pressed="true"/); assert.match(host.innerHTML, /data-eco-ctry="EU" aria-pressed="false"/);
    // a market that is not a pair has no two currencies: the link's filter comes off
    s.set({ inst: 'GOLD' }, 'ui'); assert.doesNotMatch(host.innerHTML, /linked market/); assert.match(host.innerHTML, /data-eco-ctry="\*" aria-pressed="true"/);
    s.set({ inst: 'EURUSD' }, 'ui'); assert.match(host.innerHTML, /linked market, EUR\/USD/);
    // cleared from the frame's chip
    s.unset(['inst'], 'chip'); assert.doesNotMatch(host.innerHTML, /linked market/); assert.match(host.innerHTML, /data-eco-ctry="\*" aria-pressed="true"/);
  } finally { globalThis.deskSelection = was; }
  // with no link the filter row is as it was
  assert.doesNotMatch(filtersHtml({ countries: ['US'] }, defaultFilters()), /linked market/);
  assert.deepEqual(CCY_COUNTRIES.GBP, ['GB']); assert.ok(CCY_COUNTRIES.EUR.includes('EU'));
});
