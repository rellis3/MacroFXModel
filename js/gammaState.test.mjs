// js/gammaState.test.mjs: the one gamma state (js/gammaState.js) and its words (js/gammaWords.js). Run: node js/gammaState.test.mjs
import assert from 'node:assert/strict';
import { gammaStateOf } from './gammaState.js';
import * as W from './gammaWords.js';
import { fullBookGex } from './fullBookGex.js';
import { oiBookLegs } from './oi.js';

const now = Date.parse('2026-12-23T10:00:00Z'), saved = Date.parse('2026-12-23T06:47:00Z');
// calls stacked at 110, puts at 90: long gamma near 110, short near 90
const raw = (fut, rows) => [`\tX\r\n${fut}\tX\r\n${fut}\tX\r\n${fut}`, 'STRIKE\tEWZ6\r\n8 DTE\tEW2F7\r\n16 DTE', '\t\tC\tP\tC\tP', ...rows.map(r => r.join('\t'))].join('\r\n');
const ROWS = [[90, 1, 900, 1, 700], [95, 5, 300, 5, 200], [100, 50, 50, 50, 50], [105, 300, 5, 200, 5], [110, 900, 1, 700, 1]];
const e = (o = {}) => ({ pair: 'SPX500_USD', spot: 108, futures: 108, basis: 0, oiAsOf: '2026-12-22', savedAtMs: saved, basisAt: Date.parse('2026-12-23T09:13:00Z'), rawOI: raw(108, ROWS),
  ivTermStructure: { points: [{ dte: 9, iv: 15 }, { dte: 17, iv: 15 }] }, minOI: 1, ...o });

const g = gammaStateOf('SPX500_USD', e(), { now });
assert.equal(g.state, 'long'); assert.equal(g.price, 108); assert.equal(g.bookDay, '2026-12-22'); assert.equal(g.capturedAt, saved); assert.equal(g.priceAt, Date.parse('2026-12-23T09:13:00Z'));
assert.ok(g.switchPrice > 95 && g.switchPrice < 105, String(g.switchPrice)); assert.equal(g.evidence.verdict, 'validated'); assert.equal(g.book.expiries, 2);
assert.ok(g.hedge1pct.up < 0 && g.hedge1pct.down > 0, 'long gamma sells a rise and buys a fall');
// the same definition at another price is the other state, never a second label
const lo = gammaStateOf('SPX500_USD', e(), { now, price: 92, priceAt: now });
assert.equal(lo.state, 'short'); assert.equal(lo.price, 92); assert.equal(lo.priceAt, now); assert.ok(lo.hedge1pct.up > 0 && lo.hedge1pct.down < 0);
// it is the full-book sign at that price
assert.equal(Math.sign(fullBookGex(oiBookLegs(e()).legs, 108, {}).gex), 1);
// the price has crossed since the capture: said, and the capture's sign for an inverted future is turned into pair terms
const mv = gammaStateOf('SPX500_USD', e({ fullBook: { gex: -5, flip: g.switchPrice } }), { now });
assert.equal(mv.atCapture, 'short'); assert.equal(mv.changedSinceCapture, true); assert.match(W.gammaMoved(mv), /read short gamma at the capture price/);
assert.equal(gammaStateOf('SPX500_USD', e({ fullBook: { gex: 5, flip: g.switchPrice }, cpSwapped: false }), { now }).changedSinceCapture, false);
// a contract roll since the capture: no read rather than a wrong sign
const roll = gammaStateOf('SPX500_USD', e({ fullBook: { gex: -5, flip: g.switchPrice - 10 } }), { now });
assert.equal(roll.state, null); assert.match(roll.why, /changed contract/);
// expired expiries leave the book; nothing left is no read; a missing book is no read; junk never throws
assert.equal(gammaStateOf('SPX500_USD', e(), { now: Date.parse('2027-01-04T10:00:00Z') }).state, null);
assert.match(gammaStateOf('X', { spot: 1 }).why, /no strike/); assert.equal(gammaStateOf('X', null).state, null);
// words: positional, both times, never an effect
const words = [W.gammaLine(g), W.gammaSwitch(g), W.gammaTimes(g), W.gammaMoved(mv), W.gammaLine(roll), ...Object.values(W.GAMMA_EVIDENCE).map(x => x.line + (x.quote ?? '')), W.DEALER_ASSUMPTION, W.GAMMA_DEFINITION].join(' ');
assert.match(W.gammaLine(g), /^dealers estimated long gamma at 108\.00$/); assert.match(W.gammaTimes(g), /22 Dec settlement, captured 23 Dec 06:47; price read 23 Dec 09:13/);
assert.doesNotMatch(words, /\b(calms?|speeds?|pins?|breakout|fade|follow|amplif\w*|damp\w*)\b/i);
// only the S&P may carry an effect statement
assert.deepEqual(Object.entries(W.GAMMA_EVIDENCE).filter(([, x]) => x.quote).map(([k]) => k), ['spx']);
assert.equal(W.gammaEvidenceOf('SPX500_USD').verdict, 'validated'); assert.equal(W.gammaEvidenceOf('NQ').verdict, 'underpowered'); assert.equal(W.gammaEvidenceOf('EUR/USD').verdict, 'null');
assert.equal(W.gammaEvidenceOf('US30_USD').verdict, 'untested'); assert.equal(W.gammaEvidenceOf('XAU/USD').verdict, 'underpowered');
assert.equal(W.gammaCode(g), 'PIN'); assert.equal(W.gammaCode(null), null); assert.equal(W.gammaShort(lo), 'short gamma');
console.log('gamma state: ok');
