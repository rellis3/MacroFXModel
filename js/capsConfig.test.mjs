// Run: node --test js/capsConfig.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeCaps, viewCaps, normaliseCaps } from './capsConfig.js';
const body = () => ({ fx: { oiPipCap: 10 }, gold: { confluencePips: 20 }, nas100: { oiPipCap: 200 }, spx500: { oiPipCap: 40 }, kalman5m: { lookback: 40 },
  confluencePriceMode: 'lowest', clusterMerge: true, slMaxAtrMult: 0.5, zoneWindowAtrMult: 6, maxZones: 20, enableZscoreConviction: true, volBookRebuild: false, levelEngineBotEnabled: true });
const DEF = { fx: { oiPipCap: 10, pivPipCap: 8 }, gold: { confluencePips: 20 }, nas100: { oiPipCap: 200 }, confluencePriceMode: 'midpoint', clusterMerge: true, slMaxAtrMult: 0.5, enableZscoreConviction: false, volBookRebuild: false, levelEngineBotEnabled: false, updatedAt: null };

test('everything the form sends is kept and comes back', () => {
  const { caps } = mergeCaps(null, body()), v = viewCaps(JSON.parse(JSON.stringify(caps)), DEF);
  for (const k of ['spx500', 'kalman5m', 'zoneWindowAtrMult', 'maxZones', 'confluencePriceMode', 'levelEngineBotEnabled']) assert.deepEqual(v[k], body()[k], k);
  assert.equal(v.fx.pivPipCap, 8);
});
test('a save keeps what the form does not own', () => {
  const { caps } = mergeCaps({ atlasBooksRebuild: false, de30: { oiPipCap: 50 }, fx: { mergeFactor: 1 } }, body());
  assert.equal(caps.atlasBooksRebuild, false); assert.deepEqual(caps.de30, { oiPipCap: 50 }); assert.equal(caps.fx.mergeFactor, 1);
});
test('gold: save and read ten times and the window is still 20', () => {
  let s = null;
  for (let i = 0; i < 10; i++) { const v = viewCaps(s, DEF); s = JSON.parse(JSON.stringify(mergeCaps(s, { ...body(), gold: v.gold }).caps)); }
  assert.equal(viewCaps(s, DEF).gold.confluencePips, 20);
});
test('an unstamped record saved after the pip fix is already in dollars; an older one is rescaled once', () => {
  assert.equal(normaliseCaps({ gold: { confluencePips: 20 }, updatedAt: '2026-11-30T12:34:34Z' }).gold.confluencePips, 20);
  assert.equal(normaliseCaps({ gold: { confluencePips: 200 }, updatedAt: '2026-08-01T00:00:00Z' }).gold.confluencePips, 20);
  assert.equal(normaliseCaps(normaliseCaps({ gold: { confluencePips: 200 } })).gold.confluencePips, 20);
});
test('bad input is refused, not stored', () => {
  assert.ok(mergeCaps(null, {}).error); assert.ok(mergeCaps(null, { ...body(), us30: { oiPipCap: 0 } }).error); assert.ok(mergeCaps(null, { ...body(), fx: { a: null } }).error);
});
