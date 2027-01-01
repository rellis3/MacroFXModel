// node --test js/optionMorning.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { morningStrikes } from './optionMorning.js';
const D = '2027-01-04', id = (cp, K, d = '270104') => `ES${d}${cp}${String(K * 1000).padStart(8, '0')}`;
const book = (big = {}, g = 0.005) => Array.from({ length: 21 }, (_, i) => 6950 + i * 5).flatMap(K => ['C', 'P'].map(cp => [id(cp, K), 1, 1.1, 7, big[cp + K] ?? 10, 0.15, g, 1, 0]));
const snap = (hhmm, rows, px = 7000) => ({ t: `${D}T${hhmm}:00Z`, spot: px, rows });

test('the biggest put at or below the price and call at or above it, from contracts already open', () => {
  const m = morningStrikes([snap('14:15', book({ P6975: 5000, P7025: 9000, C7025: 4000, C6960: 8000 }))], { root: 'ES', date: D });
  assert.equal(m.put.K, 6975); assert.equal(m.put.oi, 5000); assert.equal(m.put.n, 7); assert.equal(m.call.K, 7025); assert.equal(m.lo, 6950); assert.equal(m.hi, 7050);
  assert.ok(Math.abs(m.put.size - 5000 * 0.005 * 50 * 7000 * 70) < 1); assert.ok(m.ratio > 1);
});
test('nothing stamped at or after the New York open is used', () => {
  const late = snap('14:30', book({ P6950: 99999 })), m = morningStrikes([snap('14:15', book({ P6975: 5000 })), late], { root: 'ES', date: D });
  assert.equal(m.put.K, 6975); assert.equal(m.t, Date.parse(`${D}T14:15:00Z`)); assert.equal(morningStrikes([late], { root: 'ES', date: D }), null);
  assert.equal(morningStrikes([{ t: '2027-07-06T13:35:00Z', spot: 7000, rows: book().map(r => [r[0].replace('270104', '270706'), ...r.slice(1)]) }], { root: 'ES', date: '2027-07-06' }), null, 'summer time');
});
test('a class missing its open interest in one snapshot is filled from the one before', () => {
  const m = morningStrikes([snap('14:00', book({ P6975: 5000 })), snap('14:15', book().map(r => r.with(4, 0)))], { root: 'ES', date: D });
  assert.equal(m.put.K, 6975); assert.equal(m.t, Date.parse(`${D}T14:15:00Z`));
});
test('no gamma from the feed: worked out from its volatility; another day, a thin book and other markets give nothing', () => {
  assert.equal(morningStrikes([snap('14:15', book({ P6995: 5000 }, 0))], { root: 'ES', date: D }).put.K, 6995);
  assert.equal(morningStrikes([snap('14:15', book())], { root: 'ES', date: '2027-01-05' }), null);
  assert.equal(morningStrikes([snap('14:15', book().slice(0, 10))], { root: 'ES', date: D }), null);
  assert.equal(morningStrikes([snap('14:15', book())], { root: 'GC', date: D }), null); assert.equal(morningStrikes(null, { root: 'ES', date: D }), null);
});
test('a snapshot with no gamma or volatility for most of the book is passed over for the one before', () => {
  const blank = book().map((r, i) => (i > 3 ? r.with(5, 0).with(6, 0) : r)), m = morningStrikes([snap('14:00', book({ P6975: 5000 })), snap('14:15', blank)], { root: 'ES', date: D });
  assert.equal(m.put.K, 6975); assert.equal(m.t, Date.parse(`${D}T14:00:00Z`)); assert.equal(morningStrikes([snap('14:15', blank)], { root: 'ES', date: D }), null);
});
