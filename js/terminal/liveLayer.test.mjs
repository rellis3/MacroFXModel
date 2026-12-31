import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sparkSvg, assetHtml, ccyHtml, stripHtml } from './liveLayer.js';
import * as LL from './liveLayer.js';
import { readFileSync } from 'node:fs';

const m = { last: 208.64, open: 208.12, hi: 208.66, lo: 208.08, chgPct: 0.25, nowU: 0.9, highU: 0.93, lowU: -0.07, pos: 0.97, touched: ['up p50'], path: [208.1, 208.3, 208.64] };

test('sparkSvg: needs two points; coloured by the move', () => {
  assert.equal(sparkSvg([1]), '');
  assert.match(sparkSvg([1, 2], 1), /var\(--up\)/);
  assert.match(sparkSvg([2, 1], 2), /var\(--dn\)/);
});

test('assetHtml: the move in u, the range position, the lines hit', () => {
  const h = assetHtml(m, '2026-11-23T14:05:00Z');
  assert.match(h, /▲ \+0\.25%<\/b> <span class="muted">0\.9× a usual day/);
  assert.match(h, /97% up the day's range/);
  assert.match(h, /lines reached: usual high/);
  assert.equal(assetHtml(null), '');
  assert.match(assetHtml({ ...m, nowU: null }), /\+0\.25%/);   // no unit: the % move leads
});

test('the bias engine\'s hourly tilt is off the screens (2026-12-22, one bias): no tilt or what-moved row, and no poll of the V2 intraday route', () => {
  for (const k of ['tiltHtml', 'movedSince', 'movedHtml']) assert.equal(LL[k], undefined, k);
  assert.doesNotMatch(readFileSync(new URL('./liveLayer.js', import.meta.url), 'utf8'), /bias-engine/);
  assert.deepEqual(againstCall('LONG', { nowU: 0.4 }), []);
  assert.equal(againstCall('LONG', { nowU: -0.9 }).length, 1);
});

test('ccyHtml and stripHtml', () => {
  assert.match(ccyHtml({ ccy: 'GBP', score: 0.42, rank: 1, pairs: 5 }), /strongest/);
  assert.match(ccyHtml({ ccy: 'JPY', score: -0.4, rank: 8, pairs: 6 }), /weakest/);
  const s = stripHtml([{ ccy: 'GBP', score: 0.4, rank: 1, pairs: 5 }, { ccy: 'JPY', score: -0.6, rank: 2, pairs: 6 }]);
  assert.equal((s.match(/class="lv-bar"/g) ?? []).length, 2);
  assert.equal(stripHtml([]), '');
});

import { speedsHtml } from './liveLayer.js';
test('speedsHtml: live, set times and daily, each with its time', () => {
  const h = speedsHtml({ book: '2026-11-23T07:01:00Z', upd: { london: '2026-11-23T08:06:00Z' }, cot: '2026-11-18' }, '2026-11-23T14:05:00Z');
  assert.match(h, /every minute · last 14:05/);
  assert.doesNotMatch(h, /HOURLY|tilt/);
  assert.match(h, /London update 08:06/);
  assert.match(h, /report of 18 Nov/);
});

import { shapeHtml, ccysOf, againstCall, eventHtml, retailHtml, tapeChip, againstHtml, favsHtml, bookTapeHtml } from './liveLayer.js';
test('shapeHtml: where price sits in the range (no day-type word) and session ranges, the sessions worded from the core\'s one set', () => {
  const h = shapeHtml({ where: 'mid-range', sess: { asia: { loU: -0.1, hiU: 0.2 }, london: { loU: 0.1, hiU: 0.9 } } });
  assert.match(h, /<b>mid-range<\/b>/); assert.doesNotMatch(h, /trend|so far/);
  assert.match(h, /Asia 00:00-06:00, London 07:00-12:00, New York 12:00-midnight; 06:00-07:00 is in no session/);
  assert.match(h, /Asia −0\.10 to \+0\.20u · London \+0\.10 to \+0\.90u/);
  assert.equal(shapeHtml({}), '');
});
test('ccysOf and againstCall', () => {
  assert.deepEqual(ccysOf('GBPJPY'), ['GBP', 'JPY']);
  assert.deepEqual(ccysOf('DE30'), ['EUR']);
  assert.deepEqual(ccysOf('GOLD'), ['USD']);
  assert.deepEqual(againstCall('SHORT', { nowU: 0.9 }), ['the day is +0.90u from the open']);
  assert.equal(againstCall('SHORT', { nowU: 0.5 }).length, 0);
  assert.equal(againstCall('LONG', { nowU: 0.9 }).length, 0);
  assert.equal(againstCall('FLAT', { nowU: -3 }).length, 0);
});
test('eventHtml: the next event and the latest print with its reaction', () => {
  const now = Date.parse('2026-11-23T09:00:00Z');
  const h = eventHtml('GBPJPY', [{ country: 'GBP', event: 'Flash PMI', impact: 'High', ms: now + 42 * 60_000, estimate: '52.4' }, { country: 'USD', event: 'X', impact: 'High', ms: now + 60_000 }],
    [{ ccy: 'JPY', event: 'CPI', ms: now - 3600e3, actual: '2.1', estimate: '2.0', z: 0.8, m15: -0.3, m60: null }], now);
  assert.match(h, /GBP Flash PMI in 42m/);
  assert.match(h, /JPY CPI <b>2\.1<\/b> vs 2\.0/);
  assert.match(h, /−0\.30u<\/b> at 15m/);
  assert.equal(eventHtml('EURUSD', [], [], now), '');
});
test('retailHtml, tapeChip, againstHtml, favsHtml', () => {
  assert.match(retailHtml({ longPct: 79.4, d: -7.2, at: Date.parse('2026-11-23T14:00:00Z') }), /retail long <b>79%<\/b> \(−7\.2pp since 07:00\)/);
  // the header chip is the CORE risk word (2026-12-22): the tape's composite label is never the word; the equity leg sits beside it
  const tape = { label: 'mixed', score: 0.11, legs: { equities: -1.15, havens: -0.06, commodityFx: 0.57, gold: -0.3 }, equity: { u: -1.15, word: 'down', n: 4, of: 4 } };
  const risk = { direction: 'neutral', score: -0.12, issue: { date: '2026-12-22', issuedAt: '2026-12-22T05:31:00Z', live: false }, closesAsOf: '2026-12-21T23:59:00Z', components: [], alarm: null };
  const c = tapeChip(tape, { ok: true, level: 'CAUTION', active: 1, available: 6, flags: [{ label: 'VIX elevated', on: true, asOf: '2026-12-21' }] }, risk);
  assert.equal(c.text, 'risk: neutral R −0.12 · equities today −1.15u');   // 2026-12-29: the equity leg says it is today's
  assert.equal(c.cls, '');
  // 2026-12-29: the tooltip no longer names a source file; it reads "The site's one risk state"
  assert.match(c.title, /The site's one risk state/); assert.doesNotMatch(c.title, /\.js\b/); assert.match(c.title, /Core risk neutral; equities −1\.15u today; stress flags at caution/);
  assert.match(c.title, /live price tape's composite is a different measure.*reads mixed/);
  assert.equal(tapeChip(tape, null, { ...risk, direction: 'risk-off', score: -0.8 }).cls, 'dn');
  // no core: the chip says so and prints no other word in its place (never the tape's label)
  assert.equal(tapeChip(tape, null, null).text, 'risk –'); assert.equal(tapeChip(null).text, 'risk –');
  assert.match(tapeChip(tape, null, null).title, /No other risk word is shown/);
  assert.match(againstHtml([{ n: 'GBPJPY', label: 'GBPJPY short', why: ['x'] }], 41), /1 of 41/);
  assert.match(againstHtml([], 41), /not against any of the 41 calls that have a price today/); assert.equal(againstHtml([], 0), '', 'no prices, no sentence about the calls');
  assert.match(favsHtml([{ n: 'GBPJPY', call: 'SHORT', dir: -1, m: { nowU: 0.9, where: 'mid-range' }, against: ['x'], next: '' }]), /⚠ against/);
  assert.equal(favsHtml([]), '');
});

import { sigOf, sigDiff, replayAt, replayTimes } from './liveLayer.js';
test('since you last looked: the signature and its differences in words', () => {
  const a = sigOf({ touched: ['up p50'], where: 'mid-range', nowU: 0.2 }, { rating: 'SHORT' });
  const b = sigOf({ touched: ['up p50', 'up p75'], where: "near the high of the day's range", nowU: 1.2 }, { rating: 'SHORT' });
  assert.deepEqual(sigDiff(a, b), ['up p75 hit', 'day now against the call', "now near the high of the day's range"]);
  assert.deepEqual(sigDiff(a, a), []);
  assert.deepEqual(sigDiff(null, a), []);
});
test('replayAt: the moves and the currency strength at a time of a stored day', () => {
  const day = { markets: { GBPUSD: { open: 1.3, u: 0.004, path: [1.3, 1.304, 1.302], pathT: [0, 900000, 1800000] }, USDJPY: { open: 150, u: 0.5, path: [150, 149.5], pathT: [0, 900000] } } };
  assert.deepEqual(replayTimes(day), [0, 900000, 1800000]);
  const r = replayAt(day, 900000);
  assert.equal(r.markets.GBPUSD.nowU, 1);
  assert.equal(r.markets.USDJPY.nowU, -1);
  assert.equal(r.ccy[0].ccy, 'GBP');
  assert.equal(replayAt(day, -1).ccy.length, 0);
});

import { tapeOrder, tapeBits } from './liveLayer.js';
test('price tape: indices, gold and majors first; change in % and u', () => {
  assert.deepEqual(tapeOrder(['GBPJPY', 'EURUSD', 'NQ', 'AUDNZD', 'GOLD']), ['NQ', 'GOLD', 'EURUSD', 'AUDNZD', 'GBPJPY']);
  assert.deepEqual(tapeBits({ last: 1.09156, chgPct: 0.07, nowU: 0.21 }), { v: '1.09156', c: '▲0.07%', cls: 'up', u: '+0.21u' });
  assert.equal(tapeBits({ last: 208.6, chgPct: -0.4 }).cls, 'dn');
  assert.equal(tapeBits({}).c, '–');
});

test('bookTapeHtml: one row per card, range used, the move coloured by the call, the next release', () => {
  const now = Date.parse('2026-11-27T12:00:00Z');
  const h = bookTapeHtml([{ n: 'NQ', rating: 'SHORT', size: 0.5, m: { nowU: 1.31, rangeUsed: 1.04, touched: ['up p50'] }, against: ['the day is +1.31u from the open'], plan: '', next: { country: 'US', event: 'ISM Manufacturing PMI', ms: now + 2 * 864e5 + 3 * 3600e3 } },
    { n: 'USDCAD', rating: 'LONG', size: 1, m: { nowU: 0.08, rangeUsed: 0.74, touched: [] }, against: [], plan: '<span class="chip">⏳ waiting</span>', next: null }], { at: '2026-11-27T12:00:00Z', open: true, now, ru: { forecast: { date: '2026-11-27' }, check: { text: 'forecast check: median exceeded on 54% of 1,809 market-days (target 50%)' } } });
  assert.match(h, /range used = today's high minus low as a share of the forecast median day \(high-low\), forecast of 2026-11-27/); assert.match(h, /data-ru-check[^>]*>Forecast check: median exceeded on 54% of 1,809 market-days \(target 50%\)\./);
  assert.doesNotMatch(h, /p50 range|p50 span/, 'the old definition\'s wording is gone');
  assert.match(h, /The calls against the tape/); assert.match(h, /104%/); assert.match(h, /74%/); assert.match(h, /class="dn"[^>]*>\+1\.31u/, 'a move against a short is red');
  assert.match(h, />against</); assert.match(h, /ISM Manufacturing PMI <span class="muted">in 2d 3h/); assert.match(h, /none in 48h/); assert.match(h, /waiting/);
  assert.equal(bookTapeHtml([]), '');
  // a row from the kept bias system: the call with its evidence grade in words, no conviction and no size (owner 2026-12-22)
  const k = bookTapeHtml([{ n: 'GOLD', rating: 'LONG', grade: 'untested lean', size: null, conviction: null, m: null, against: [], plan: '', next: null }], { open: true, now });
  assert.match(k, />long<span class="muted"[^>]*> \(untested lean\)<\/span>/); assert.doesNotMatch(k, /conviction|title="size"/);
  assert.match(bookTapeHtml([{ n: 'X', rating: 'LONG', size: 1, m: null, against: [], plan: '', next: null }], { open: false }), /markets closed/);
});

test('callRiskHtml: the next release, a day against the call, and a day that has used its range (site review C10-097)', async () => {
  const { callRiskHtml } = await import('./liveLayer.js'), now = Date.parse('2026-12-29T20:00:00Z');
  const h = callRiskHtml([{ n: 'SILVER', next: { country: 'US', event: 'CPI', ms: now + 2 * 3600e3 }, against: ['the day is +0.91u from the open'], m: { rangeUsed: 1.47, nowU: 0.91 } }], now);
  assert.match(h, /SILVER: US CPI, due in 2h00/); assert.match(h, /going against the call, the day is \+0\.91u/); assert.match(h, /147% used, \+0\.91u since the open/);
  assert.equal(callRiskHtml([{ n: 'SILVER', next: null, against: [], m: { rangeUsed: 0.4 } }], now), '');
});
