import test from 'node:test';
import assert from 'node:assert/strict';
import { stripOf, largestOf, headlineOf, asiaOf, STRIP } from './overnight.js';
import { stripHtml } from '../terminal/overnightView.js';

const now = Date.parse('2026-12-30T07:30:00Z'), at = now - 30e3, date = '2026-12-30';
const mk = (last, open, nowU) => ({ last, open, at, chgPct: (last / open - 1) * 100, nowU });
const markets = { SPX500: mk(7400, 7425, -0.8), NQ: mk(27800, 27957, -1.1), GOLD: mk(3545, 3603, -2.1), WTI: mk(79, 80.4, -1.7), BTCUSD: mk(48000, 48962, -1), DE30: { ...mk(26533, 26520, 0.1), at: Date.parse('2026-12-29T20:59:00Z') },
  EURUSD: mk(1.0627, 1.0673), USDJPY: mk(155.2, 155), GBPUSD: mk(1.262, 1.267), USDCHF: mk(0.905, 0.901), USDCAD: mk(1.42, 1.414), USDSEK: mk(10.57, 10.51) };
const ml = { ok: true, date, at: new Date(at).toISOString(), open: true, markets };
const ll = { yields: { refAt: '2026-12-29T22:00:00Z', rows: [{ key: 'us10y', implied: 5.09, deltaBp: 2.1, asOf: '2026-12-30T07:29:00Z', closed: false }] } };
const refs = { data: { date, instruments: { GOLD: { date, partial: { asia0006: false }, asia0006: { high: 3617, low: 3590 } } } } };

test('eight tiles in order, each with its own start', () => {
  const T = stripOf({ ml, ll, refs, now }); assert.deepEqual(T.map(t => t.id), STRIP.map(s => s[0]));
  const of = id => T.find(t => t.id === id); assert.equal(of('US10Y').chg, 2.1); assert.equal(of('US10Y').from, Date.parse('2026-12-29T22:00:00Z')); assert.ok(of('DXY').ok);
  assert.equal(of('GOLD').asia.where, 'below it'); assert.equal(of('SPX500').asia, null);
  assert.equal(of('DE30').chg, null, 'a price from before 00:00 is not a move since 00:00');
});
test('a shut bond market shows no move, not a zero', () => {
  const y = { yields: { ...ll.yields, rows: [{ ...ll.yields.rows[0], deltaBp: 0, asOf: '2026-12-29T22:00:00Z', closed: true }] } }, t = stripOf({ ml, ll: y, refs, now }).find(x => x.id === 'US10Y'); assert.equal(t.chg, null); assert.ok(t.shut);
});
test('an Asia range of another day is not used', () => { assert.equal(asiaOf(refs, 'GOLD', 3545, '2026-12-31'), null); });
test('the largest is measured in typical moves', () => { assert.equal(largestOf(stripOf({ ml, ll, refs, now })).id, 'GOLD'); assert.equal(largestOf([]), null); });
test("the headline is the engine's credited cause or a reason", () => {
  const top = { id: 'GOLD' }, mv = (causes, s = { mode: 'today', date }) => ({ ok: true, session: s, movers: [{ id: 'GOLD', chance: 0.4, causes }] }), c = { text: 'x', time: '02:10', timing: 'at the move', against: false };
  assert.deepEqual(headlineOf(top, mv([c]), date).cause, { text: 'x', time: '02:10', timing: 'at the move', chance: 0.4 });
  assert.equal(headlineOf(top, mv([{ ...c, against: true }]), date).cause, null); assert.equal(headlineOf(top, mv([{ ...c, timing: 'earlier in the session' }]), date).cause, null);
  assert.match(headlineOf(top, mv([c], { mode: 'last', date: '2026-12-29' }), date).why, /last full day \(2026-12-29\)/);
  assert.match(headlineOf({ id: 'WTI' }, mv([c]), date).why, /ten largest/); assert.equal(headlineOf(top, undefined, date).why, null); assert.match(headlineOf(top, null, date).why, /did not answer/);
});
test('the strip in words', () => {
  const h = stripHtml({ ml, ll, refs, moved: null, now }); assert.match(h, /since the .*22:00 bond close/); assert.match(h, /Gold<\/b> moved most for its size of the markets here: −1\.61%, 2\.1 times/); assert.match(h, /Asia 3,590 to 3,617, now below it/); assert.doesNotMatch(h, /NaN|undefined/);
  assert.match(stripHtml({ ml: null }), /Loading/);
});
