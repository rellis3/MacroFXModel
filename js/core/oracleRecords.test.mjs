// node js/core/oracleRecords.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from './oracleRecords.js';
import { buildLedger } from './oracleLedger.js';
const fwd = fs.readFileSync(new URL('../../cog-replication/FORWARD_LOG.md', import.meta.url), 'utf8');
assert.deepEqual(R.parseForwardLog(fwd).find(r => r.date === '2026-07-31'), { date: '2026-07-31', dir: 'LONG', written: 'loss' }); assert.ok(!R.parseForwardLog(fwd).some(r => r.date === '2026-07-30'), 'a day he did not trade is not a call');
const log = [{ date: '2026-07-21', entry: { action: 'TRADE', direction: 'SHORT', t: '14:26' }, outcome: { account_return_pct: -2.265, net_move_pct: -0.453, exit_reason: 'STOP' } }, { date: '2026-08-03', entry: { action: 'TRADE', direction: 'LONG' }, outcome: { account_return_pct: 3.1 } }, { date: '2026-08-04', entry: { action: 'NO_TRADE' } }, { date: '2026-08-05', entry: { action: 'TRADE', direction: 'LONG' } }, null];
const c = R.cogFromLog(log, fwd); assert.deepEqual(c.map(t => t.date), ['2026-08-05', '2026-08-03', '2026-07-31', '2026-07-21']); assert.equal(c[2].from, 'notes');
const all = R.records({ cog: c, release: [{ result: 'hit', modelResult: 'miss' }, { result: 'miss' }, { result: 'push' }, { result: null }], game: { n: 40, hits: 22, benchmark: { word: 'null', accuracy: 0.36 } }, fcard: { sessions: 20, daily: { ivadj: { n: 600, hl: [0.52, 0.27, 0.11] } } } }), by = Object.fromEntries(all.rows.map(r => [r.id, r]));
assert.deepEqual([by.cog.k, by.cog.n, by.cog.open, by.cog.thin], [1, 3, 1, true]); assert.equal(by.cog.bench, 0.586); assert.equal(by.cog.avg, 0.418); assert.deepEqual([by.release.k, by.release.n, by.release.push, by.release.open], [1, 2, 1, 1]); assert.deepEqual(by.release.model, { k: 0, n: 1 }); assert.equal(by.game.thin, false); assert.equal(by.forecast.n, 20, 'sessions, not market-days'); assert.equal(by.forecast.rate, 0.27); assert.deepEqual(all.missing, []);
assert.equal(R.records({}).rows.length, 0); assert.equal(R.records({}).missing.length, 4); assert.equal(R.records({ cog: [] }).rows[0].rate, null); assert.ok(R.wilson(5, 10).lo > 0.2 && R.wilson(5, 10).hi < 0.8);
// what the owner writes
const T = '2026-12-23', op = (d, o, k) => R.applyOp(d, o, { today: T, now: 'N', known: k });
assert.equal(op(null, { op: 'add', call: 'short' }).ok, false); assert.match(op(null, { op: 'add', call: 'Gold above 3700 by the date' }).error, /check-by/); assert.match(op(null, { op: 'add', call: 'Gold above 3700', checkBy: '2026-12-01' }).error, /passed/);
let d = op(null, { op: 'add', call: 'Gold above 3700', checkBy: '2027-01-15', level: '3620' }).doc; assert.equal(d.calls[0].speaker, 'You'); assert.equal(d.calls[0].date, T); assert.equal(op(d, { op: 'add', call: 'Gold above 3700', checkBy: '2027-01-15' }).ok, false);
const id = d.calls[0].id; assert.equal(op(d, { op: 'mark', id: 'zz', status: 'right' }, new Set([id])).ok, false); assert.equal(op(d, { op: 'mark', id, status: 'maybe' }).ok, false); d = op(d, { op: 'mark', id, status: 'right', note: 'hit 3710 on 9 Jan' }, new Set([id])).doc;
const L = buildLedger(R.applyMarks([...R.ownCalls(d.calls), { id: 'f', status: 'wrong', outcomeText: '**Wrong**', speakers: ['BD'], source: 'podcast' }], { ...d.marks, f: { status: 'right' } }), { today: T }); assert.equal(L.calls.find(q => q.id === id).status, 'right'); assert.equal(L.calls.find(q => q.id === 'f').status, 'wrong', 'the written outcome in the file wins');
assert.equal(op(d, { op: 'unmark', id }).doc.marks[id], undefined); assert.equal(op(d, { op: 'remove', id }).doc.calls.length, 0); assert.match(R.applyOp(d, { op: 'remove', id }, { today: '2026-12-24', now: 'N' }).error, /stands/); assert.equal(op(d, { op: 'remove', id: 'x' }).ok, false);
console.log('oracle records: ok');
