// js/core/shownCalls.test.mjs: the record of the shown calls follows forge/SHOWN_CALL_FORWARD_PREREG.md.   node js/core/shownCalls.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as S from './shownCalls.js';
const row = (px, over = {}) => ({ sym: 'EUR_USD', sigmaPct: 0.5, bid: px - 0.0001, ask: px + 0.0001, finL: -0.02, finS: 0.01, ...over });
const shown = (calls, engine = 'e1') => ({ ok: true, engine, calls }), LONG = { c: 'LONG', t: 'U' }, FLAT = { c: 'FLAT', t: '-' };
const read = (px, calls, engine) => ({ at: 'x', shown: shown(calls, engine), rows: { EURUSD: row(px) } }), pm = px => ({ rows: { EURUSD: row(px) } });
const near = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) < t, `${a} against ${b}`);

test('weekday steps skip the weekend', () => { assert.equal(S.weekdayAfter('2027-01-01', 1), '2027-01-04'); assert.equal(S.weekdayAfter('2027-01-06', 5), '2027-01-13'); });
test('a long buys the ask and sells the bid, a short the reverse; an unchanged price loses the spread', () => {
  const a = row(1.1), b = row(1.1), L = S.netOf('LONG', a, b, 0), Sh = S.netOf('SHORT', a, b, 0);
  near(L.pct, (1.0999 / 1.1001 - 1) * 100); near(Sh.pct, -(1.1001 / 1.0999 - 1) * 100); assert.ok(L.pct < 0 && Sh.pct < 0); near(L.sigma, L.pct / 0.5); near(L.cost, -L.sigma);
});
test('financing is charged by calendar night, at the stored rate or 3% a year', () => {
  const a = row(1.1), z = S.netOf('LONG', a, a, 0).pct; near(S.netOf('LONG', a, a, 7).pct - z, 7 * -0.02 / 365 * 100);
  const n = row(1.1, { finL: null }), y = S.netOf('LONG', n, n, 7); near(y.pct - z, 7 * -0.03 / 365 * 100); assert.ok(y.finAssumed);
});
test('no quote or no day size: no score', () => { assert.equal(S.netOf('LONG', row(1.1, { bid: null }), row(1.1), 0), null); assert.equal(S.netOf('LONG', row(1.1, { sigmaPct: null }), row(1.1), 0), null); });
test('stale, shut and one-sided quotes are refused', () => {
  const now = Date.parse('2027-01-04T08:01:00Z'), p = (i, o) => ({ instrument: i, time: '2027-01-04T08:00:00Z', bids: [{ price: '1' }], asks: [{ price: '1.1' }], ...o });
  assert.deepEqual(Object.keys(S.quotesOf([p('A'), p('B', { tradeable: false }), p('C', { time: '2027-01-04T07:00:00Z' }), p('D', { bids: [] })], now)), ['A']);
});
test('mornings without a call are counted, not scored; a missed read is a gap; days before the first shown read do not exist', () => {
  const g = S.gradeShown([{ date: '2026-12-31', am: { rows: {} }, pm: null }, { date: '2027-01-04', am: read(1.1, { EURUSD: FLAT }), pm: pm(1.2) }, { date: '2027-01-06', am: read(1.1, { EURUSD: LONG }), pm: pm(1.11) }], { today: '2027-01-07' });
  assert.equal(g.started, '2027-01-04'); assert.deepEqual([g.mornings.recorded, g.mornings.withCall, g.mornings.noCall, g.mornings.notRecorded], [2, 1, 1, 1]);
  assert.equal(g.horizons.day.mornings, 1); assert.equal(g.horizons.day.calls, 1); assert.equal(g.horizons.five.mornings, 0); assert.equal(g.horizons.five.waiting, 1);
  assert.equal(g.horizons.day.verdict.word, 'few'); assert.match(g.horizons.day.verdict.text, /1 of 60/); assert.equal(g.horizons.day.verdict.ci, undefined);
});
test('five sessions: the read five weekdays on, or one of the next two; after that it is not marked', () => {
  const base = { date: '2027-01-04', am: read(1.1, { EURUSD: LONG }), pm: pm(1.1) }, none = { at: 'x', shown: shown({ EURUSD: FLAT }), rows: { EURUSD: { sym: 'EUR_USD', sigmaPct: 0.5 } } };
  const five = (extra, today) => S.gradeShown([base, ...extra], { today }).horizons.five;
  assert.equal(five([{ date: '2027-01-11', am: read(1.12, { EURUSD: FLAT }), pm: null }], '2027-01-11').mornings, 1);
  const w = five([{ date: '2027-01-11', am: none }, { date: '2027-01-12', am: read(1.12, { EURUSD: FLAT }) }], '2027-01-12'); assert.equal(w.mornings, 1); near(w.meanPct, +(((1.1199 / 1.1001 - 1) * 100) + 8 * -0.02 / 365 * 100).toFixed(3), 1e-9);
  const x = five([{ date: '2027-01-11', am: none }], '2027-01-14'); assert.equal(x.mornings, 0); assert.equal(x.notMarked, 1); assert.equal(x.waiting, 0);
});
test('always long is scored on the same rows, so a long call equals it and a short does not', () => {
  const g = c => S.gradeShown([{ date: '2027-01-04', am: read(1.1, { EURUSD: { c, t: 'V' } }), pm: pm(1.12) }], { today: '2027-01-05' }).horizons.day; assert.equal(g('LONG').mean, g('LONG').long); assert.ok(g('SHORT').mean < 0 && g('SHORT').long > 0);
});
test('a new engine version restarts the count and keeps the earlier stretch by name', () => {
  const g = S.gradeShown([{ date: '2027-01-04', am: read(1.1, { EURUSD: LONG }, 'e1'), pm: pm(1.1) }, { date: '2027-01-05', am: read(1.1, { EURUSD: LONG }, 'e2'), pm: pm(1.1) }], { today: '2027-01-06' });
  assert.equal(g.started, '2027-01-05'); assert.equal(g.mornings.recorded, 1); assert.deepEqual(g.earlier, [{ engine: 'e1', from: '2027-01-04', to: '2027-01-04', mornings: 1 }]);
});
test('the words come only at the two looks', () => {
  const days = (n, f, l = () => 0) => Array.from({ length: n }, (_, i) => ({ net: f(i), long: l(i) })), w = i => ((i * 7919) % 13 - 6) / 10;
  assert.equal(S.verdictOf(days(59, () => -1), '2027-06-01').word, 'few');
  assert.equal(S.verdictOf(days(60, i => -1 + w(i)), '2027-06-01').word, 'losing');
  assert.equal(S.verdictOf(days(249, i => 1 + w(i)), '2027-06-01').word, 'counting');          // a good run is never called early
  assert.equal(S.verdictOf(days(250, i => 1 + w(i)), '2028-01-01').word, 'good'); assert.equal(S.verdictOf(days(250, i => 1 + w(i), i => 1 + w(i)), '2028-01-01').word, 'open');   // no better than always long
  assert.equal(S.verdictOf(days(250, i => -1 + w(i)), '2028-01-01').word, 'bad'); assert.equal(S.verdictOf(days(250, i => w(i) / 40), '2028-01-01').word, 'null');
  assert.equal(S.verdictOf(days(70, i => 5 * w(i)), '2028-07-01').word, 'open');
});
test('the numbers are the prereg\'s', () => {
  const p = readFileSync(new URL('../../forge/SHOWN_CALL_FORWARD_PREREG.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  assert.match(p, /first 60 scored mornings/); assert.match(p, /first 250 scored mornings, or those held on 2028-06-30/); assert.match(p, /block 5 mornings, B 4000/); assert.match(p, /3% a year/); assert.match(p, /at most two weekdays later/);
  assert.deepEqual([S.RULES.few, S.RULES.full, S.RULES.end, S.RULES.block, S.RULES.B, S.RULES.finDefault, S.RULES.late, S.RULES.seed], [60, 250, '2028-06-30', 5, 4000, -0.03, 2, 20261230]);
});
test('the freeze keeps the call as shown, and says when there was none to keep', () => {
  const f = S.freezeShown({ ok: true, version: 'v', data: { source: { swingBookVersion: 'e' }, calls: { NQ: { call: 'SHORT', evidence: { tag: 'U' }, watchOnly: true }, WHEAT: { call: 'NO VIEW', evidence: { tag: '-' } } } } }, 0);
  assert.deepEqual(f.calls, { NQ: { c: 'SHORT', t: 'U', w: 1 }, WHEAT: { c: 'NO VIEW', t: '-' } }); assert.equal(f.engine, 'e'); assert.equal(S.freezeShown(null, 0).ok, false);
});
