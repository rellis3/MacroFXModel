// node --test js/terminal/keepFolds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { keepFolds } from './keepFolds.js';
const fold = (surface, summary, open = false, data = {}) => ({ open, dataset: data, closest: () => ({ dataset: { surface } }), querySelector: () => ({ textContent: summary }) });
const host = ds => ({ ds, querySelectorAll() { return this.ds; } });
test('an opened fold is open again after the redraw, though its preview figures moved', () => {
  const h = host([fold('a', 'Research: 60 sessions', true), fold('a', 'Method'), fold('b', 'Method', true)]);
  keepFolds(h, () => { h.ds = [fold('a', 'Research: 61 sessions'), fold('a', 'Method'), fold('b', 'Method')]; });
  assert.deepEqual(h.ds.map(d => d.open), [true, false, true]);
});
test('a fold that opens by itself stays shut once the reader shut it; a new fold keeps its own state', () => {
  const h = host([fold('a', 'Notes', false)]);
  keepFolds(h, () => { h.ds = [fold('a', 'Notes', true), fold('a', 'New', true)]; });
  assert.deepEqual(h.ds.map(d => d.open), [false, true]);
});
test('two folds of one name on one board are told apart, and the first draw changes nothing', () => {
  const h = host([fold('a', 'More'), fold('a', 'More', true)]);
  keepFolds(h, () => { h.ds = [fold('a', 'More'), fold('a', 'More')]; });
  assert.deepEqual(h.ds.map(d => d.open), [false, true]);
  const e = host([]); keepFolds(e, () => { e.ds = [fold('a', 'More', true)]; }); assert.equal(e.ds[0].open, true);
});
