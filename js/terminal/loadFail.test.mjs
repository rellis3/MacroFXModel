// node --test js/terminal/loadFail.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import './loadFail.js';
const L = globalThis.loadFail, now = Date.parse('2026-12-23T09:14:00Z');
test('what counts as a failed read', () => {
  for (const a of [null, undefined, { ok: false }, { error: 'HTTP 500' }, { status: 'error' }]) assert.equal(L.failed(a), true);
  for (const a of [{ ok: true }, { rows: [] }, [], { ok: false, error: 'owner only' }]) assert.equal(L.failed(a), false);
});
test('it says what, that it could not load, and when; the technical reason is only in the title', () => {
  assert.equal(L.text('COT table', now), 'COT table: could not load (09:14 London).');
  const h = L.html('Risk state', { error: 'HTTP 502 <x>' }, { now });
  assert.match(h, /data-load-failed="Risk state"/); assert.match(h, /could not load \(09:14 London\)/); assert.match(h, /title="HTTP 502 &lt;x&gt;"/); assert.doesNotMatch(h, /<x>/);
  assert.doesNotMatch(L.html('x', 'y', { now, inline: true }), /class="card"/);
});
