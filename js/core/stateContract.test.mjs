// node js/core/stateContract.test.mjs
import assert from 'node:assert/strict';
import { stateData, checkState, disagreeing, recordKey, indexKey, inSaveWindow, dayRecord, indexRow, mergeIndex, lastChange, historySlice, SAVE } from './stateContract.js';

const comp = (id, state, extra = {}) => ({ id, name: id, held: true, value: 1, state, window: '20 daily closes', asOf: '2026-12-18T23:59:00.000Z', source: 's', ...extra });
const base = { words: ['risk-on', 'neutral', 'risk-off'], state: 'risk-off', score: -0.75, components: [comp('a', 'risk-off'), comp('b', 'risk-on'), comp('c', 'neutral')],
  evidence: [{ id: 'x', verdict: 'null' }], falsifier: 'equities and credit pulling opposite ways for several sessions', construction: 'market-prices' };

// a good block passes; disagree = components on the other pole
const d = stateData(base);
assert.deepEqual(checkState(d), []);
assert.deepEqual(d.disagree, ['b']);
assert.deepEqual(disagreeing('neutral', base.components), []);
assert.deepEqual(disagreeing(null, base.components), []);

// the contract refuses: a word off the list, a component without its window or as-of, no falsifier, an unknown construction
assert.throws(() => stateData({ ...base, state: 'panic' }), /not one of/);
assert.throws(() => stateData({ ...base, components: [comp('a', 'risk-off', { window: null })] }), /window/);
assert.throws(() => stateData({ ...base, components: [comp('a', 'risk-off', { asOf: null })] }), /asOf/);
assert.throws(() => stateData({ ...base, components: [{ id: 'a', name: 'a', held: false }] }), /says why/);
assert.throws(() => stateData({ ...base, falsifier: 'n/a' }), /falsifier/);
assert.throws(() => stateData({ ...base, construction: 'vibes' }), /construction/);
// withheld state (null) is allowed; a missing component with a reason is allowed
assert.equal(stateData({ ...base, state: null, components: [{ id: 'a', name: 'a', held: false, why: 'no data' }] }).state, null);

// keys
assert.equal(recordKey('state-risk', '2026-12-21'), 'core_state_risk_2026-12-21');
assert.equal(recordKey('state-flow-chain', '2026-12-21'), 'core_state_flow_chain_2026-12-21');
assert.equal(indexKey('state-risk'), 'core_state_risk_index');

// the save window (London time helper stubbed as UTC)
const lon = (date, h, m = 0) => Date.parse(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`);
assert.equal(inSaveWindow(lon('2026-12-21', 22, 29), '2026-12-21', lon), false);
assert.equal(inSaveWindow(lon('2026-12-21', 22, 30), '2026-12-21', lon), true);
assert.equal(inSaveWindow(lon('2026-12-21', 23, 29), '2026-12-21', lon), true);
assert.equal(inSaveWindow(lon('2026-12-21', 23, 30), '2026-12-21', lon), false);
assert.equal(SAVE.hour, 22);

// the day record and the index
const env = { dataset: 'state-risk', version: 'v1', asOf: '2026-12-18T23:59:00.000Z', stale: false, quality: { status: 'pass' }, data: { ...d, record: { alarm: 'CALM' } } };
const rec = dayRecord(env, '2026-12-21', lon('2026-12-21', 22, 31));
assert.equal(rec.state, 'risk-off'); assert.equal(rec.score, -0.75); assert.equal(rec.alarm, 'CALM'); assert.equal(rec.backfilled, false);
assert.deepEqual(rec.components[1], { id: 'b', value: 1, state: 'risk-on', asOf: '2026-12-18T23:59:00.000Z', held: true });
let idx = mergeIndex([], indexRow(rec));
idx = mergeIndex(idx, { date: '2026-12-18', state: 'neutral', score: 0 });
idx = mergeIndex(idx, { date: '2026-12-21', state: 'risk-off', score: -0.8 });   // replace, never duplicate
assert.deepEqual(idx.map(r => r.date), ['2026-12-18', '2026-12-21']);
assert.equal(idx[1].score, -0.8);

// last change: the first day of the current run
const rows = [{ date: '2026-12-14', state: 'risk-on' }, { date: '2026-12-15', state: 'neutral' }, { date: '2026-12-16', state: 'risk-off' }, { date: '2026-12-17', state: 'risk-off' }];
assert.deepEqual(lastChange(rows, '2026-12-18', 'risk-off'), { from: 'neutral', on: '2026-12-16' });
assert.deepEqual(lastChange(rows, '2026-12-18', 'neutral'), { from: 'risk-off', on: '2026-12-18' });
assert.equal(lastChange([{ date: '2026-12-17', state: 'risk-off' }], '2026-12-18', 'risk-off'), null);   // no change on record
assert.equal(lastChange([], '2026-12-18', 'risk-off'), null);
assert.equal(lastChange(rows, '2026-12-18', null), null);
assert.deepEqual(lastChange(rows, '2026-12-16', 'risk-off'), { from: 'neutral', on: '2026-12-16' });   // rows from today on are ignored

assert.deepEqual(historySlice(rows, '2026-12-15', '2026-12-16').map(r => r.date), ['2026-12-15', '2026-12-16']);
assert.equal(historySlice(rows, '', '').length, 4);
console.log('state contract: ok');
