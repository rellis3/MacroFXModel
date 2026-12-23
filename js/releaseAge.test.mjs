// node --test js/releaseAge.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { releaseAge, periodLabel, ageChipHtml } from './releaseAge.js';
const NOW = Date.parse('2026-12-23T12:00:00Z');
test('the period in words: month, quarter, release day', () => {
  assert.equal(periodLabel('2026-07-01'), 'Jul 2026'); assert.equal(periodLabel('2026-07-01', 'quarterly'), 'Q3 2026'); assert.equal(periodLabel('2026-12-16'), '16 Dec 2026'); assert.equal(periodLabel(null), '');
});
test('monthly: July read on 23 December has missed three releases and is behind; August two and is not', () => {
  const j = releaseAge('2026-07-01', 'monthly', NOW); assert.equal(j.missed, 3); assert.equal(j.behind, true); assert.equal(j.ageDays, 175);
  const a = releaseAge('2026-08-01', 'monthly', NOW); assert.equal(a.missed, 2); assert.equal(a.behind, false);
  assert.equal(releaseAge('2026-11-01', 'monthly', NOW).missed, 0);
});
test('the same date read quarterly is the newest quarter there is', () => {
  const q = releaseAge('2026-07-01', 'quarterly', NOW); assert.deepEqual([q.missed, q.behind], [0, false]);
  assert.equal(releaseAge('2025-04-01', 'quarterly', NOW).behind, true);
});
test('a release day has no lag of its own; an unknown cadence reads as monthly; no date gives null', () => {
  assert.equal(releaseAge('2026-12-16', 'monthly', NOW).missed, 0); assert.equal(releaseAge('2026-07-01', null, NOW).cadence, 'monthly'); assert.equal(releaseAge(undefined, 'monthly', NOW), null);
});
test('the chip says it in visible text, not only on hover', () => {
  assert.match(ageChipHtml('2026-07-01', 'monthly', NOW), />Jul 2026, behind<\/span>/); assert.match(ageChipHtml('2026-11-01', 'monthly', NOW), />Nov 2026<\/span>/); assert.equal(ageChipHtml(null, 'monthly', NOW), '');
});
