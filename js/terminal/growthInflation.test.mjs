// node --test js/terminal/growthInflation.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { read, say, growthInflationHtml } from './growthInflation.js';
const rb = { quadrant: { growth: 'down', inflation: 'up', name: 'Stagflation', basis: 'nowcasts', why: 'growth below trend (GDPNow 0.8%), inflation at or above the 2.5% line (core CPI nowcast 2.9% annualised)' } };
const reg = (g, i) => ({ now: { scores: { growth: g, inflation: i } }, history: Array.from({ length: 60 }, (_, k) => ({ m: `${2022 + Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`, regime: k % 2 ? 'reflation' : 'goldilocks' })) });
test('one sentence holds both answers: where growth and inflation are, and which way each is heading', () => {
  assert.equal(say(read(rb, reg(0.003, 0.481))), 'US growth is below its trend and inflation is above its target. Lately growth is flat and inflation is rising, so the mix is not getting better.');
  assert.match(say(read(rb, reg(0.4, -0.3))), /growth is picking up while inflation is falling, so the mix is getting better\.$/); assert.match(say(read(rb, reg(-0.4, -0.3))), /growth is fading and inflation is falling\.$/);
  assert.equal(say(read(rb, null)), 'US growth is below its trend and inflation is above its target.'); assert.equal(read({ quadrant: null }, null), null);
});
test('the card: the reasons, 48 months, no blanks; nothing when the levels are missing', () => {
  const h = growthInflationHtml(rb, reg(0.003, 0.481)); assert.match(h, /GDPNow 0\.8%/); assert.match(h, /core CPI nowcast 2\.9% annualised/); assert.equal((h.match(/<i style="background:[^"]*" title/g) ?? []).length, 48); assert.doesNotMatch(h, /undefined|NaN|null/); assert.equal(growthInflationHtml({}, reg(0, 0)), ''); assert.doesNotMatch(growthInflationHtml(rb, null), /undefined|NaN/);
});
