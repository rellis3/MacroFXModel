// The Options tab's level orders (js/terminal/optionsOrders.js), ported from OI Lab v2 card 00b.
//   node --test js/terminal/optionsOrders.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordersHtml, orderHtml, planKind, SHADOW_WARNING, WALLS_NOTE } from './optionsOrders.js';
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
  assert.match(h, /target largest gamma strike/);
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

// site review 2026-12-28: "CALL WALL 1 3599.7" was the ENTRY printed beside the wall's name; nothing said whose walls these are; and the tab said every chart shows the picked market
test('the entry and the wall are two named prices, the walls carry their book, and the panel opens on the picked market', () => {
  const o = { side: 'buy', type: 'stop', entry: 3613.89, stop: 3600.3, target: 3636.63, level: 'CALL WALL 1', levelPrice: 3611.63, targetName: 'CALL WALL 2', rr: 1.7, distSigma: 0.4 };
  const h = orderHtml(o, 3596.9);
  assert.match(h, /BUY stop<\/b> entry <b>3613\.9<\/b>, just beyond call wall 1 by gamma at <b>3611\.6<\/b> <span class="muted">\(entry 0\.47% from spot, 0\.4σ\)/); assert.match(h, /target call wall 2 by gamma 3636\.6/);
  assert.match(orderHtml({ ...o, type: 'limit', entry: 3611.63 }, 3596.9), /entry <b>3611\.6<\/b>, at call wall 1 by gamma <span class="muted">\(entry/);
  const plan = { ok: true, date: '2026-12-28', markets: [{ pair: 'XAU_USD', spot: 3596.9, regime: 'BREAKOUT', book: '0–1 DTE', plan: { orders: [o] } }, { pair: 'EUR_USD', spot: 1.0669, regime: 'PIN', book: '8–45 DTE', plan: { orders: [] } }] };
  const one = ordersHtml(plan, { only: m => m.pair === 'XAU_USD', onlyName: 'Gold' });
  assert.match(one, /Showing Gold only\./); assert.match(one, /data-ord-all="1"[^>]*>Show all 2 markets/); assert.doesNotMatch(one, /EUR_USD/);
  assert.match(one, /walls from the 0–1-day expiries/); assert.ok(one.includes(WALLS_NOTE.replace(/'/g, '&#39;'))); assert.match(one, /Plan written for 2026-12-28\./);
  const all = ordersHtml(plan, { only: true, onlyName: 'Gold' });
  assert.match(all, /Showing all 2 markets\./); assert.match(all, /data-ord-all="0"[^>]*>Show Gold only/); assert.match(all, /EUR_USD/);
  const none = ordersHtml(plan, { only: () => false, onlyName: 'Wheat' });
  assert.match(none, /No textbook plan for Wheat today\./); assert.ok(none.includes(SHADOW_WARNING)); assert.match(none, /Show all 2 markets/);
  assert.match(WALLS_NOTE, /not the main-expiry walls/);
});

test('the scored plan is the stored one, the live redraw is named and kept apart (2026-12-29)', async () => {
  const { skipWords } = await import('./optionsOrders.js');
  const o = (side, entry) => ({ side, type: 'stop', entry, stop: entry - 10, target: entry + 20, level: 'PUT WALL 2', levelPrice: entry, targetName: 'x', rr: 2, distSigma: 0.4 });
  const live = [{ pair: 'XAU_USD', spot: 3559, regime: 'BREAKOUT', plan: { orders: [o('sell', 3537)] } }], kept = [{ pair: 'XAU_USD', spot: 3609, regime: 'BREAKOUT', plan: { orders: [o('buy', 3587)] } }];
  const h = ordersHtml({ ok: true, date: '2026-12-29', markets: live, drawnAt: Date.parse('2026-12-29T11:00:00Z'), record: { date: '2026-12-29', snapshotAt: '2026-12-29T07:02:00Z', markets: kept } });
  assert.match(h, /The scored plan\.<\/b> Written once at 07:02 London on 2026-12-29/); assert.ok(h.indexOf('3587.0') < h.indexOf('redrawn at the live price') && h.indexOf('redrawn at the live price') < h.indexOf('3537.0')); assert.match(h, /11:00 London \(not scored\)/);
  assert.match(ordersHtml({ ok: true, markets: live, record: { missed: 'no snapshot before the 08:00 London entry window', markets: [] } }), /No plan is being scored today/);
  assert.match(ordersHtml({ ok: true, markets: live, record: { date: 'd', markets: [] } }), /not written yet/); assert.match(ordersHtml({ ok: true, markets: live }), /could not be read here/);
  assert.match(ordersHtml({ ok: true, markets: live }, { withheldFor: () => 'only 41 contracts are open' }), /withheld on this tab \(only 41 contracts are open\)/);
  assert.equal(skipWords('CALL WALL 1 is 1.5σ away, beyond reach (1.5σ)'), "call wall 1 by gamma is just over 1.5σ away, past the plan's 1.5σ reach"); assert.doesNotMatch(skipWords('PUT WALL 1 is 2.1σ away, beyond reach (1.5σ)'), /just over/);
});
