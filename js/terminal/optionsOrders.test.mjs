// The Options tab's level orders (js/terminal/optionsOrders.js), ported from OI Lab v2 card 00b.
//   node --test js/terminal/optionsOrders.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordersHtml, orderHtml, planKind, SHADOW_WARNING } from './optionsOrders.js';
import { SURFACES } from './tabRegistry.js';

const PLAN = {
  ok: true,
  evidence: 'Walls did not beat placebo levels; the forecast-line version averaged -0.03R after costs.',
  markets: [
    { pair: 'NAS100_USD', spot: 27852.3, regime: 'PIN',
      plan: { orders: [
        { side: 'sell', type: 'fade', level: 'call wall', entry: 28225.4, stop: 28300, target: 27900, targetName: 'gamma peak', distSigma: 1.2, rr: 2.1 },
        { side: 'buy', type: 'fade', level: 'put wall', entry: 27725.3, stop: 27650, target: 27850, targetName: 'spot', distSigma: 0.9, rr: 1.6 },
      ], skipped: [] } },
    { pair: 'XAU/USD', spot: 4118.5, regime: 'BREAKOUT',
      plan: { orders: [], skipped: [{ trigger: 'up', reason: 'beyond 1.5 sigma' }] } },
  ],
};

test('THE PANEL IS REGISTERED HIDDEN UNDER THE TRADE REASON', () => {
  const s = SURFACES.find(x => x.id === 'panel.opt.orders');
  assert.ok(s, 'panel.opt.orders is not registered');
  assert.equal(s.hidden, 'trade', 'it must be hidden for the trade reason, not shown by default');
  assert.equal(s.defaultVisible, false);
});

test('the shadow warning is above the orders, never below them', () => {
  const h = ordersHtml(PLAN);
  assert.ok(h.includes(SHADOW_WARNING));
  assert.ok(h.indexOf(SHADOW_WARNING) < h.indexOf('<table'), 'the warning must come before the table');
  assert.match(SHADOW_WARNING, /no better than placebo/);
  assert.match(SHADOW_WARNING, /0\.03R after costs/);
  assert.match(SHADOW_WARNING, /Shadow, not live/);
});

test("the server's own evidence line is printed as it comes", () => {
  const h = ordersHtml(PLAN);
  assert.ok(h.includes(PLAN.evidence), 'the evidence line was dropped or paraphrased');
});

test('an order carries entry, stop, target and R:R', () => {
  const h = orderHtml(PLAN.markets[0].plan.orders[0], 27852.3);
  assert.match(h, /SELL fade/);
  assert.match(h, /28225\.4/);
  assert.match(h, /stop 28300\.0/);
  assert.match(h, /target gamma peak/);
  assert.match(h, /R:R 2\.1/);
  assert.match(h, /1\.34% from spot/);
  assert.equal(orderHtml(null, 1), '');
});

test('the record\'s own input is never shown as a gamma state; the one state is printed beside it', () => {
  assert.equal(planKind({ regime: 'PIN' }), 'paper orders at the walls'); assert.equal(planKind({ regime: 'BREAKOUT' }), 'paper orders beyond the walls'); assert.equal(planKind(null), 'no paper orders');
  const h = ordersHtml(PLAN, { gammaFor: p => (p === 'NAS100_USD' ? { state: 'short', price: 27852.3 } : null) });
  assert.match(h, /dealers estimated short gamma at 27852\.3/); assert.equal((h.match(/(long|short) gamma/g) ?? []).length, 1);
  assert.doesNotMatch(h, /FADE|FOLLOW|PIN|BREAKOUT/);
});

test('a market with no order says so, and a skipped side says why', () => {
  const h = ordersHtml(PLAN);
  assert.match(h, /no order today/);
  assert.match(h, /no upper order: beyond 1\.5 sigma/);
});

test('bad payloads degrade to a sentence', () => {
  for (const bad of [null, undefined, {}, { ok: false, error: 'off' }, { ok: true, markets: [] }]) {
    const h = ordersHtml(bad);
    assert.equal(typeof h, 'string');
    assert.doesNotMatch(h, /NaN|undefined|\[object/);
  }
  assert.match(ordersHtml({ ok: false, error: 'off' }), /off/);
});

test('html is escaped', () => {
  const h = ordersHtml({ ok: true, evidence: '<b>x</b>', markets: [{ pair: '<script>', spot: 1, regime: 'PIN', plan: { orders: [] } }] });
  assert.doesNotMatch(h, /<script>|<b>x<\/b>/);
});
