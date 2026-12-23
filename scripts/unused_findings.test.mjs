// node scripts/unused_findings.test.mjs: the standing check's own rules. It never fails on WHAT is unused (report only), only if the check stops working.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { familyOf, stripComments, report, readFiles } from './unused_findings.mjs';
import { DESK_EVIDENCE } from '../js/deskEvidence.js';
import { auditStatus } from '../js/evidenceAudit.js';
assert.equal(familyOf('cboe-vol-range-ovx-wti-1d'), familyOf('cboe-vol-range-ovx-brent-5d')); assert.notEqual(familyOf('vix-inversion'), familyOf('vol-curve-front'));
assert.equal(stripComments("a('x-y'); // see z-w\n/* q-r */ b('https://a-b.c')").includes('z-w'), false); assert.ok(stripComments("b('https://a-b.c')").includes('a-b'));
const E = (id, o = {}) => ({ id, verdict: 'validated', domain: 'd', claim: 'c', date: '2026-01-01', ...o });
const r = report([E('one-two'), E('three-four-gold'), E('three-four-nq'), E('own-page'), E('gone-away'), E('was-reopened'), E('fell-down', { deflated: {} }), E('a-null', { verdict: 'null' })], id => (id === 'was-reopened' ? 'reopened' : 'stands'),
  { live: { 'x.js': "ev: 'one-two', b: 'three-four-nq' // gone-away" }, own: { 'p.html': "chip('own-page')" } });
assert.deepEqual([r.validated, r.used.map(g => g.family), r.ownPageOnly.map(g => g.ids[0]), r.nowhere.map(g => g.ids[0])], [5, ['one-two', 'three-four-*'], ['own-page'], ['gone-away']]);
const real = report(DESK_EVIDENCE, auditStatus, readFiles(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')));
assert.ok(real.validated > 50 && real.used.length > 5); assert.ok(real.used.some(g => g.ids.includes('vix-inversion')), 'the bigger-day signals are cited by the core');
console.log(`unused findings check: ok (${real.ownPageOnly.length} families only on a page of their own, ${real.nowhere.length} cited nowhere; run node scripts/unused_findings.mjs for the list)`);
