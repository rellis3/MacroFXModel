import test from 'node:test'; import assert from 'node:assert/strict';
import { plainLog, plainUnusual } from './helixLogPlain.js';
import { deskLine, oiLevelLabel } from './helixLiveDesk.js';
import { lineFor } from './helixLiveCore.js';
import { unusual } from './helixLiveProducer.js';

const CODES = /\bp(50|75|90)\b|\bV(AH|AL|WAP)\b|\bPOC\b|\bEMA\b|σ|\d[u]\b|strike by strike|Loonie|Aussie|Kiwi/;
test('every kind of alert the log lists comes out without a code', () => {
  const ev = (kind, data, inst = 'USDCAD') => ({ id: 'x', kind, inst, at: 0, data });
  const L = [lineFor(ev('cross', { side: 'up', level: 1 }), {}), lineFor(ev('cross', { side: 'down', level: 1.5 }), {}), lineFor(ev('back', { side: 'up', peak: 2 }), {}), ...['up p50', 'down p75', 'up p90'].map(line => lineFor(ev('line', { line }), {})),
    deskLine(ev('stretch', { z: 2.3, side: 'above', vwap: 1.4 })), deskLine(ev('home', { was: 2.1, vwap: 1.4 })), deskLine(ev('ema', { dir: 'up', at: 0 })),
    ...['prior day high', 'prior day low', 'prior day POC', 'prior day VAH', 'prior day VAL', 'Asia low'].map(label => deskLine(ev('near', { l: { kind: 'x', fam: 'level', label, price: 1.44, dist: 0.02 } }))),
    ...['gamma_flip', 'call_wall', 'put_wall', 'max_pain'].flatMap(type => [null, 0, 1, 8].map(dte => deskLine(ev('through', { dir: 'below', l: { kind: type, fam: 'oi', label: oiLevelLabel({ callWall: 5, putWall: 1.44 }, { type, dte, price: 1.44 }), price: 1.44, dist: 0 } }))))];
  assert.ok(L.length > 25);
  for (const x of L) { const p = plainLog(x.headline, x.kind); assert.doesNotMatch(p, CODES, p); assert.doesNotMatch(p, /[()]|undefined|expiry/, p); assert.match(p, /^USD\/CAD/, p); }
});
test('the sentences', () => {
  assert.equal(plainLog('Pound / Yen touches its upper p50 line'), 'GBP/JPY has reached its usual high for the day');
  assert.equal(plainLog('Franc / Yen more than 1u below the open'), "CHF/JPY is down by more than a normal day's move since midnight");
  assert.equal(plainLog('Loonie / Franc more than 1.5u above the open'), "CAD/CHF is up by more than 1.5 normal days' moves since midnight");
  assert.equal(plainLog('Russell 2000 moves below the gamma flip of the 1-day expiry (strike by strike) at 2636.4'), 'Russell 2000 has gone below the gamma flip of options that end in a day at 2636.4');
  assert.equal(plainLog('Nasdaq moves above the gamma flip of one expiry (strike by strike) at 27508.0'), 'Nasdaq has gone above the gamma flip of one set of options at 27508.0');
  assert.equal(plainLog('Gold is closing in on the large put strike (1-day expiry) at 3563.8'), 'Gold is close to a large put strike of options that end in a day at 3563.8');
});
test('a headline from the wire is left alone', () => {
  const h = 'Loonie more than 1u below the open'; assert.equal(plainLog(h, 'news'), h); assert.equal(plainLog('The Swiss franc is weakening: 5 markets at once', 'story'), 'The Swiss franc is weakening: 5 markets at once');
});
test('how unusual, as the producer writes it', () => {
  for (const rank of [{ rng: { more: 0, n: 18 } }, { rng: { more: 1, n: 18 } }, { z: { more: 0, n: 18 } }, { z: { more: 1, n: 18 } }]) { const t = unusual({ z: 2, rank }).text, p = plainUnusual(t); assert.notEqual(p, t); assert.doesNotMatch(p, /VWAP/); }
});
