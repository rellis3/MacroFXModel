import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from './deskBiasReview.js';

const card = (market, dir, conviction, by = 'ai-accept', extra = {}) => ({
  market, date: '2026-11-17',
  call: { dir, conviction, by, invalidation: dir === 'NEUTRAL' ? null : 4135.2 },
  system: { dir: extra.sysDir ?? dir, conviction: extra.sysConv ?? conviction, rule: 'macro and structure agree; W1 agrees' },
  ai: by.startsWith('ai') ? { decision: by === 'ai-override' ? 'OVERRIDE' : 'ACCEPT', reason: 'Macro and D1 agree; no tier-1 release pending.' } : null,
  invalidation: { level: 4135.2, basis: 'last confirmed D1 swing high (2026-11-12)' },
  layers: {
    event: { state: 'CLEAR', pending: [], laterToday: extra.later ?? [], previous: [] },
    regime: { risk: 'off', R: -0.6, vol: 'normal', volPct1y: 55, smile: 'left: risk-off, USD as haven', role: 1 },
    macro: { score: -0.42, side: -1, drivers: [{ key: 'policy', leg: 'USD', label: 'Policy path', contrib: -0.3 }, { key: 'data', label: 'Data momentum', contrib: -0.1 }, { key: 'x', label: 'third', contrib: 0.05 }] },
    structure: { w1: -1, d1: -1, h4: 1, swingHigh: { level: 4135.2, date: '2026-11-12' }, swingLow: { level: 3990.5, date: '2026-11-05' }, bos: 0, side: -1, price: 4050 },
    positioning: { crowded: true, crowdedSide: 1, readings: ['crowded long'] },
    range: { p50Pct: 1.21, p75Pct: 1.6, p50: 49.1, p75: 64.9, usedOfP50: 0.4, sigmaDay: 0.011 },
  },
});

test('weekly review: wrong calls with the layer that pointed the wrong way, override helped or hurt, an event after the call', () => {
  const recs = [
    { date: '2026-11-09', markets: { GOLD: card('GOLD', 'BEARISH', 3) } },   // outside the 7 days
    { date: '2026-11-16', markets: { GOLD: card('GOLD', 'BEARISH', 3, 'ai-accept', { later: [{ ccy: 'USD', event: 'Fed Chair speaks' }] }), EURUSD: card('EURUSD', 'BULLISH', 2, 'ai-override', { sysDir: 'BEARISH' }), NQ: card('NQ', 'NEUTRAL', null, 'system') } },
    { date: '2026-11-17', markets: { GOLD: card('GOLD', 'BEARISH', 2), USDJPY: card('USDJPY', 'BULLISH', 2, 'ai-override', { sysDir: 'NEUTRAL' }) } },
  ];
  const out = { 'GOLD|2026-11-09': { d21: { y: 1, ret: 0.01 } }, 'GOLD|2026-11-16': { d21: { y: 1, ret: 0.004 } }, 'EURUSD|2026-11-16': { d21: { y: 0, ret: -0.002 } }, 'NQ|2026-11-16': { d21: { y: 1, ret: 0.01 } },
    'GOLD|2026-11-17': { d21: { y: 0, ret: -0.003 } }, 'USDJPY|2026-11-17': { d21: { y: 1, ret: 0.002 } } };
  const R = V.weeklyReview(recs, out, { endDate: '2026-11-17' });
  assert.equal(R.from, '2026-11-11'); assert.equal(R.calls, 4); assert.equal(R.right, 2); assert.equal(R.wrong, 2);
  assert.deepEqual(R.overrides, { n: 2, helped: 1, hurt: 1, same: 0 });
  assert.deepEqual(R.rows.map(r => `${r.date} ${r.market}`), ['2026-11-16 EURUSD', '2026-11-16 GOLD']);
  const g = R.rows.find(r => r.market === 'GOLD');
  assert.deepEqual(g.wrongLayers, ['macro', 'structure', 'W1 trend', 'D1 trend', 'regime', 'positioning (contrarian)']); assert.deepEqual(g.rightLayers, ['H4 trend'], 'the layer that pointed the way the market moved'); assert.deepEqual(g.eventAfter, ['USD Fed Chair speaks']); assert.equal(g.override, null);
  assert.equal(R.rows.find(r => r.market === 'EURUSD').override, 'hurt');
  assert.equal(V.weeklyReview([], {}).rows.length, 0);
});
