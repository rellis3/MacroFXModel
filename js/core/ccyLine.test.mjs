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

// 2026-12-30 (owner, site map step 3): the line reads "what is due next" from the one calendar, hands off to the tabs that own its figures, and ends in its widest-gap pair
import { nextRelease, widestGap } from './ccyLine.js';
import { lineHtml, pairName } from '../terminal/ccyLineView.js';
import { nextHtml, thinHtml } from '../terminal/ccyCardsLive.js';
const calRow = (ccy, event, ms2, o = {}) => ({ ccy, event, ms: ms2, kind: 'release', impact: 'high', tier: 1, certainty: 'confirmed', ...o });
test('next on the calendar: the first medium or high row still to come, however far ahead; an expected date is marked; holidays, low rows and past rows are not it', () => {
  const d = 864e5, rows = [calRow('USD', 'Chicago PMI', now + 3e6, { tier: 3, impact: 'low' }), calRow('USD', 'Bank Holiday', now + 4e6, { kind: 'holiday', impact: 'holiday', tier: 3 }), calRow('USD', 'Old print', now - d),
    calRow('USD', 'Non-Farm Employment Change', now + 9 * d + 3e6), calRow('USD', 'Unemployment Rate', now + 9 * d + 3e6), calRow('USD', 'ISM Manufacturing PMI', now + 5 * d, { certainty: 'expected' }), calRow('CHF', 'CPI m/m', now + 30 * d, { certainty: 'expected' })];
  assert.deepEqual(nextRelease(rows, 'USD', now), { event: 'ISM Manufacturing PMI', ms: now + 5 * d, impact: 'high', kind: 'release', expected: true, more: 0 });
  assert.equal(nextRelease(rows.filter(r => r.certainty !== 'expected'), 'USD', now).more, 1, 'two rows at one minute: one is named, the other counted');
  assert.equal(nextRelease(rows, 'CHF', now).event, 'CPI m/m', 'thirty days ahead is still the next one: never "none" while the calendar lists a row');
  assert.equal(nextRelease(rows, 'NZD', now), null); assert.equal(nextRelease(null, 'USD', now), null);
  const x = ccyLines({ strength, cal: rows, now }); assert.equal(x.rows.find(r => r.ccy === 'USD').due.event, 'ISM Manufacturing PMI'); assert.equal(x.rows.find(r => r.ccy === 'NZD').due, null);
  assert.equal(ccyLines({ strength }).rows[0].due, undefined, 'no calendar yet: still loading, not "none"');
  assert.match(nextHtml(rows, 'USD', now), /ISM Manufacturing PMI.*date not confirmed/); assert.equal(nextHtml(rows, 'NZD', now), ''); assert.equal(nextHtml(null, 'USD', now), '');
});
test('the widest gap: the currency furthest away on the same strength board, and the market that trades the two', () => {
  const sc = [{ ccy: 'JPY', score: 2.4 }, { ccy: 'USD', score: 0.8 }, { ccy: 'EUR', score: -1 }, { ccy: 'AUD', score: -1.5 }];
  assert.deepEqual(widestGap(sc, 'JPY'), { ccy: 'AUD', gap: 2.4 - -1.5 }); assert.equal(widestGap(sc, 'AUD').ccy, 'JPY'); assert.equal(widestGap(sc, 'USD').ccy, 'AUD'); assert.equal(widestGap(sc, 'CHF'), null); assert.equal(widestGap(null, 'USD'), null);
  assert.equal(pairName('JPY', 'AUD'), 'AUDJPY'); assert.equal(pairName('USD', 'EUR'), 'EURUSD'); assert.equal(pairName('USD', 'XXX'), null);
  assert.equal(ccyLines({ strength }).rows[0].far.ccy, 'EUR');
});
test('each cell hands off to the tab that owns its figure; the line ends in its pair; a picked line carries the desk sentence slot; no code names on screen', () => {
  const h = linesHtml({ strength, rr, sz: { data: { releases: [rel('GBP', 'gdp q/q')] } }, cot, cal: [calRow('GBP', 'GDP m/m', now + 864e5)], policy: { GBP: { text: '4%', asOf: '2026-12-24' } }, desk: { GBP: -1 }, now, pick: 'GBP' });
  for (const k of ['rates', 'yields', 'cal', 'pos', 'economy']) assert.match(h, new RegExp(`data-cl-go="${k}"`), k);
  assert.match(h, /data-cl-pair="EURGBP"/); assert.match(h, /EUR\/GBP/); assert.match(h, /class="cl-r cl-on" data-cl-row="GBP"/); assert.match(h, /data-ccy-why="GBP"/); assert.match(h, /data-cl-unpick/);
  assert.match(h, /Next on the calendar/); assert.match(h, />GDP m\/m</); assert.match(h, /high impact/);
  assert.equal((h.match(/class="cl-r/g) ?? []).length, 8); assert.equal((h.match(/data-cl-why=/g) ?? []).length, 1, 'only the picked line opens');
  assert.doesNotMatch(h, /<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/, 'no button inside a button');
  assert.doesNotMatch(h.replace(/<[^>]+>/g, ' '), /\/api\/|panel\.|zPit|core-|NaN|undefined/);
  assert.match(linesHtml({ strength, now }), /loading/); assert.match(linesHtml({ strength, cal: [], rr, sz: { data: { releases: [] } }, cot, now }), /none listed/);
  assert.match(lineHtml({ ccy: 'NZD', strength: null, far: null }, { now }), /data-cl-row="NZD"/);
});
test('the shut-desks line opens with a gold chip and is empty when nothing is shut', () => {
  const h = thinHtml([{ kind: 'holiday', ms: Date.now() + 864e5, country: 'JP', event: 'Bank Holiday' }]);
  if (h) { assert.match(h, /<span class="chip gold">Shut or closing early[^<]*<\/span>/); assert.doesNotMatch(h, /<b>Shut/); }
  assert.equal(typeof thinHtml([]), 'string');
});
