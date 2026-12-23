// node js/core/lineTouch.test.mjs
import assert from 'node:assert/strict';
import * as L from './lineTouch.js';
import { checkEnvelope } from './registry.js';
const NOW = Date.parse('2026-12-23T06:46:00Z');
const row = (time, o = {}) => ({ time, key: 'C-50', fam: 'close', q: 'p50', side: -1, level: 1.1, p: 0.12, p_old: 0.37, pw: [0.6, 0.3, 0.1], late: false, ...o });
const eng = (markets, at = '2026-12-23T06:45:30Z') => ({ session: '2026-12-23', lastRun: { at }, markets });
const e = L.coreStore(eng({ EURUSD: { rows: [row('2026-12-23T03:00:00Z', { p: 0.9 }), row('2026-12-23T05:49:00Z')], ret: [] }, GOLD: { rows: [row('2026-12-23T05:40:00Z')], ret: [] },
  NQ: { rows: [], ret: [row('2026-12-23T06:30:00Z', { fam: 'proj', q: 'p75', side: 1, key: 'PH75' })] }, PLATINUM: { rows: [row('2026-12-23T06:40:00Z', { fam: 'open', key: 'open' })], ret: [] }, WTI: { rows: [row('2026-12-23T06:40:00Z', { late: true })], ret: [] } }), NOW);
assert.deepEqual(checkEnvelope(e), []); assert.equal(e.stale, false);
assert.equal(e.data.markets.EURUSD.line, 'Touched the lower close line (median) at 05:49: 12% chance the hour after it is a big one (usual 37%)');
assert.equal(e.data.markets.GOLD, undefined, 'over an hour old: its odds have run out');
assert.equal(e.data.markets.WTI, undefined, 'odds first available after the touch are not shown');
assert.match(e.data.markets.NQ.line, /^Touched the projected high \(75th\) at 06:30/); assert.equal(e.data.markets.NQ.from, 'outside');
assert.match(e.data.markets.PLATINUM.line, /run 4 to 7 points high/);
// the which-way odds never leave the engine
assert.ok(!/"pw"|"thr"|"rej"|through|rejected/.test(JSON.stringify(e)));
assert.equal(L.coreStore(eng({ EURUSD: { rows: [row('2026-12-23T06:40:00Z', { p: 1.4 })] } }), NOW).data.n, 0, 'odds outside 0 to 1 are withheld');
assert.equal(L.coreStore(eng({}, '2026-12-23T05:00:00Z'), NOW).stale, true); assert.equal(L.coreStore(eng({}, '2026-12-23T05:00:00Z'), NOW, { open: false }).stale, false);
const none = L.coreStore(null, NOW); assert.equal(none.ok, false); assert.deepEqual(checkEnvelope(none), []);
console.log('core line-touch: ok');
