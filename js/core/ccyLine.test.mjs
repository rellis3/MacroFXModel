import test from 'node:test';
import assert from 'node:assert/strict';
import { ccyLines, lastSurprise, CCYS8 } from './ccyLine.js';
import { linesHtml, deskWord } from '../terminal/ccyLineView.js';
import { ccyLineChecks } from '../jarvis/morningPanelsCheck.js';

const now = Date.parse('2026-12-30T07:30:00Z'), ms = Date.parse('2026-12-22T07:00:00Z');
const rel = (ccy, event, o = {}) => ({ ccy, event, ms, actual: '0.6%', estimate: '0.7%', beat: 'below', zPit: -1.3, ...o });
const strength = { ok: true, horizons: { TODAY: { available: true, words: 'today', scores: [{ ccy: 'GBP', score: 1, rank: 1 }, { ccy: 'EUR', score: -1, rank: 2 }] } } };
const rr = { data: { ccys: { GBP: { pricing: { nextBp: 13.5, nextMeeting: '2027-02-04', asOf: '2026-12-17' }, gap: { ok: true, bp: -32.7, date: '2026-12-17', chg: { d20: { bp: -24.1, fromDate: '2026-11-18' } } }, policy: { rate: 4, asOf: '2026-12-24' } }, NZD: { pricing: { nextBp: null, nextMeeting: '2027-02-10', why: 'no market pricing source' }, gap: { ok: false, why: 'no 2y series held for NZD' } } } } };
const cot = { data: { markets: { GBP: { pct: 3, net: -1667, reportDate: '2026-12-21' }, EUR: { pct: 0, net: -80125, reportDate: '2026-12-21' } } } };

test('the last surprise: newest with a forecast, the bigger miss of two at one minute, and no z that contradicts the miss', () => {
  const R = [rel('GBP', 'speech', { ms: ms + 9e6, estimate: null }), rel('GBP', 'current account', { zPit: 0.2, actual: '-14.0B', estimate: '-20.1B', beat: 'above' }), rel('GBP', 'final gdp q/q')];
  assert.equal(lastSurprise(R, 'GBP').event, 'final gdp q/q'); assert.equal(lastSurprise(R, 'EUR'), null);
  assert.equal(lastSurprise([rel('CAD', 'house prices', { zPit: 0.45 })], 'CAD').z, null);
});
test('eight lines, strongest first, each figure copied from its owner', () => {
  const x = ccyLines({ strength, rr, sz: { data: { releases: [] } }, cot, desk: { GBP: -1 } }); assert.equal(x.rows.length, CCYS8.length); assert.equal(x.rows[0].ccy, 'GBP');
  const g = x.rows[0]; assert.equal(g.gap.bp, -32.7); assert.equal(g.gap.d20, -24.1); assert.equal(g.next.bp, 13.5); assert.equal(g.cot.pct, 3); assert.equal(g.desk, -1);
  assert.ok(x.rows.find(r => r.ccy === 'USD').gap.usd); assert.equal(x.rows.find(r => r.ccy === 'NZD').gap.bp, null);
});
test('a paused curve is dated, a missing figure says so, and the desk word is the cards', () => {
  const h = linesHtml({ strength, rr, sz: { data: { releases: [rel('GBP', 'gdp q/q')] } }, cot, policy: { GBP: { text: '4%', asOf: '2026-12-24' } }, desk: { GBP: -1 }, now });
  assert.match(h, /17 Dec, publisher paused/); assert.match(h, /\+14bp<\/b> priced, curve of 17 Dec/); assert.match(h, /10 Feb: no pricing held/); assert.match(h, />GDP q\/q</); assert.match(h, />lowest</); assert.doesNotMatch(h, /NaN|undefined/);
  assert.match(linesHtml({ now }), /loading/); assert.match(linesHtml({ rr: null, sz: null, cot: null, now }), /Did not answer/);
  assert.deepEqual([2, 1, 0, -1, -2, null].map(deskWord), ['Strong bullish', 'Bullish', 'Neutral', 'Bearish', 'Strong bearish', 'No ruling']);
});
test('the live check holds the z against the calendar', () => {
  const sz = { data: { releases: [rel('GBP', 'gdp q/q')] } }, cal = { data: { rows: [{ ccy: 'GBP', ms, actual: '0.6%', estimate: '0.7%', z: -1.3 }] } };
  assert.equal(ccyLineChecks({ sz, cal, rr, pr: { rates: { GBP: { rate: 4, asOf: '2026-12-24' } } } }).same.length, 2); assert.equal(ccyLineChecks({}).same.length, 0);
});
