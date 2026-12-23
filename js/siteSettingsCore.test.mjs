// Run: node --test js/siteSettingsCore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { toForm, fromForm, switchesOff } from './siteSettingsCore.js';
const live = { enabled: true, browserEnabled: false, serverEnabled: true, minGrade: 'A+', pairs: [], proxPips: { default: 5, 'XAU/USD': 0, NAS100_USD: 30 }, cooldownMin: 30, onlyAligned: true, flipCandles: 2,
  regimeChangeAlerts: false, suppressBlocked: false, macroContextAlerts: true, dailyToneAlerts: true, activeDays: [1, 2, 3, 4, 5], tgMaster: { fibAtlas: false }, vuManChu: 'info', pipBasis: 'canonical', pairCooldownMin: 240 };
test('load then save with no edits changes only the impossible gold distance', () => {
  const f = toForm(live), { cfg } = fromForm(live, f);
  assert.deepEqual(cfg, { ...live, proxPips: { ...live.proxPips, 'XAU/USD': 0.8 } });
  assert.equal(f.notes.length, 1);
});
test('fields the form does not show are kept', () => assert.equal(fromForm(live, toForm(live)).cfg.pairCooldownMin, 240));
test('an empty record gives the defaults and saves', () => { const f = toForm(); assert.equal(f.enabled, false); assert.ok(fromForm(null, f).cfg); });
test('zero, blank and text distances are refused', () => { for (const v of [0, '', 'x', -1]) { const f = toForm(live); f.prox.default = v; assert.ok(fromForm(live, f).error); } });
test('switches come from the server, unlisted ones stay', () => {
  assert.deepEqual(switchesOff({ a: false, old: false }, [{ key: 'a', switch: true }, { key: 'b', switch: false }]), { old: false, b: false });
});
