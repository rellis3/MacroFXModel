import test from 'node:test'; import assert from 'node:assert/strict';
import { oiRefreshBasis } from './oi.js';

const inst = { pair: 'XAU/USD', spot: 3546, futures: 3556.6, basis: 10.6, basisAt: 1000, callWall: 3989.4, putWall: 3489.4, maxPain: 3809.4 };
const quote = q => { globalThis.fetch = async () => ({ ok: true, json: async () => ({ ok: true, kind: 'future', spot: 3546, ...q }) }); };
const real = globalThis.fetch;
test('a gap read from two different minutes never moves the levels (gold, 2026-12-30: -9.8 stored against a steady +10.6)', async () => {
  quote({ price: 3536.2, aligned: false }); const r = await oiRefreshBasis(inst);
  assert.equal(r.changed, false); assert.equal(r.quoted, true); assert.equal(r.unaligned, true); assert.equal(r.inst.basis, 10.6); assert.equal(r.inst.basisAt, 1000); assert.equal(r.inst.callWall, 3989.4);
});
test('a CFD standing in for the future does not set the gap to zero', async () => { quote({ price: 3546, kind: 'cfd' }); assert.equal((await oiRefreshBasis(inst)).inst.basis, 10.6); });
test('a same-minute reading still moves them, and an entry with no gap takes what there is', async () => {
  quote({ price: 3558, aligned: true }); const r = await oiRefreshBasis(inst); assert.equal(r.changed, true); assert.ok(Math.abs(r.inst.basis - 12) < 1e-9); assert.ok(Math.abs(r.inst.callWall - 3988) < 1e-6);
  quote({ price: 3557, aligned: false }); assert.ok(Math.abs((await oiRefreshBasis({ ...inst, basis: undefined })).inst.basis - 11) < 1e-9);
  globalThis.fetch = real;
});
