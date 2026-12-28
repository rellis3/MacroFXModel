// node js/yieldSpreadLive.test.mjs
import assert from 'node:assert/strict';
import { weekdaysHeld, spreadSince, nextForeignDate, buildRows, returnPct } from './yieldSpreadLive.js';

assert.equal(weekdaysHeld('2026-12-16', '2026-12-28'), 8);
assert.equal(weekdaysHeld('2026-12-28', '2026-12-28'), 0);

const h = [{ date: '2026-12-14', spread: 1 }, { date: '2026-12-15', spread: 2 }, { date: '2026-12-16', spread: 2 }];
assert.deepEqual(spreadSince(h), { date: '2026-12-15', atLeast: false });
assert.deepEqual(spreadSince(h.slice(1)), { date: '2026-12-15', atLeast: true });
assert.equal(spreadSince([{ date: '2026-12-14', z: 1 }]), null);          // plan written before spreads were stored

assert.equal(nextForeignDate('2026-11-01', 45, '2026-12-28'), '2027-01-15');   // Nov already counts, Dec is next
assert.equal(nextForeignDate('2026-12-01', 45, '2026-12-28'), '2027-01-15');   // Dec published but still lagged

const sig = (label, z, prev, inverted) => ({ label, z, inverted, history: [{ date: 'a', z: prev }, { date: 'b', z }] });
const { rows } = buildRows({ signals: { a: sig('AUDUSD', -1.7, -1.8, true), b: sig('USDJPY', -0.9, -0.8, false), c: sig('EURUSD', 2.4, 2, true), d: sig('USDCAD', -1.6, -1.7, false), e: { label: 'USDCHF', z: null } } },
  { positions: { USDCAD: { dir: 'SHORT', entryDate: '2026-12-16' } }, closed: [] }, '2026-12-28');
const by = Object.fromEntries(rows.map(r => [r.label, r]));
assert.equal(rows[0].label, 'USDCAD');
assert.deepEqual(['USDCAD', 'EURUSD', 'AUDUSD', 'USDJPY', 'USDCHF'].map(k => by[k].state), ['open', 'trigger', 'near', 'quiet', 'none']);
assert.deepEqual([by.AUDUSD.dir, by.EURUSD.dir, by.USDJPY.dir], ['LONG', 'SHORT', 'SHORT']);
assert.deepEqual([by.AUDUSD.moving, by.USDJPY.moving], ['fading', 'rising']);
const st = buildRows({ signals: { g: sig('GBPUSD', -2.3, -2.4, true) } }, { stopped: { GBPUSD: { dir: 'LONG' } } }, '2026-12-28').rows[0];
assert.equal(st.state, 'stopped');                                          // past the line, but no new trade is due
assert.equal(returnPct('SHORT', 100, 99), 1);
console.log('yieldSpreadLive: all passed');
