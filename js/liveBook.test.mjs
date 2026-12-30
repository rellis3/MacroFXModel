import test from 'node:test';
import assert from 'node:assert/strict';
import { liveBook, finishedWords } from './liveBook.js';
import { oiBookLegs } from './oi.js';
import { levelsOf, mainNow, namedAt } from './optionLevels.js';
import { placeExpiries, freshExpiries } from './terminal/optionsView.js';

const CAP = Date.parse('2026-12-29T06:45:00Z'), DAY = Date.parse('2026-12-29T09:00:00Z'), NIGHT = Date.parse('2026-12-30T03:00:00Z');
const strikes = [90, 95, 100, 105, 110];
const book = { savedAtMs: CAP, spot: 100, dte: 28, primaryExpiry: { code: 'OGG7', dte: 28 }, callWall: { strike: 105 }, putWall: { strike: 95 }, maxPain: 100, gexProfile: [{ strike: 100, netGex: 1 }],
  dayExpiry: { code: 'G5TZ6', dte: 0 }, expiryBasis: { ok: true, cols: [{ code: 'G5TZ6', expiry: '2026-12-29' }, { code: 'OGG7', expiry: '2027-01-26' }] },
  perExpiry: [0, 28].map((dte, i) => ({ dte, code: ['G5TZ6', 'OGG7'][i], iv: 0.2, strikes: strikes.map(strike => ({ strike, callOI: 10, putOI: 10 })) })) };

test('the day\'s expiry is in the book while it trades, and out of it once it has stopped', () => {
  const a = liveBook('XAU/USD', book, DAY), b = liveBook('XAU/USD', book, NIGHT);
  assert.equal(a.finished.length, 0); assert.equal(finishedWords(a), ''); assert.equal(a.dte, 28);
  assert.deepEqual(b.finished, [{ code: 'G5TZ6', expiry: '2026-12-29' }]); assert.equal(b.dayExpiry, null);
  assert.equal(finishedWords(b), 'The 29 Dec expiry has stopped trading and is left out.');
  assert.deepEqual(b.perExpiry.map(e => [e.code, e.dte]), [['OGG7', 27]], 'and days are counted from today');
  assert.equal(b.dte, 27); assert.equal(b.maxPain, 100, 'the main expiry still trades: its levels stay');
  assert.deepEqual(b.legsNow([{ dte: 0, code: 'G5TZ6', oi: 5 }, { dte: 28, code: 'OGG7', oi: 7 }]), [{ dte: 27, code: 'OGG7', oi: 7 }]);
});
test('a main expiry that has stopped trading takes its own walls, flips and max pain with it', () => {
  const b = liveBook('XAU/USD', { ...book, dte: 0, primaryExpiry: { code: 'G5TZ6', dte: 0 } }, NIGHT);
  assert.equal(b.mainGone, '2026-12-29'); assert.equal(b.maxPain, null); assert.equal(b.callWall, null); assert.deepEqual(b.gexProfile, []);
});
test('a book with no capture time is left as it is, and the stored entry is never changed', () => {
  const e = { spot: 1, dte: 0 }; assert.equal(liveBook('EUR/USD', e, NIGHT), e);
  const before = JSON.stringify(book); liveBook('XAU/USD', book, NIGHT); assert.equal(JSON.stringify(book), before);
  assert.equal(typeof oiBookLegs, 'function');
});
test('the one level list drops a finished expiry by the same rule, and names a second put wall apart from the headline one', () => {
  const m = { key: 'XAU/USD', savedAt: new Date(CAP).toISOString(), dte: 28, expiry: 'OGG7', levels: [{ kind: 'call_wall', book: 'day', code: 'G5TZ6', dte: 0, price: 101 }, { kind: 'put_wall', book: 'main', code: 'OGG7', dte: 28, price: 95, headline: true }, { kind: 'put_wall', book: 'main', code: 'OGG7', dte: 28, price: 90, headline: false }] };
  assert.equal(levelsOf(m, { now: DAY }).length, 3); assert.deepEqual(levelsOf(m, { now: NIGHT }).map(l => [l.price, l.dte]), [[95, 27], [90, 27]]);
  assert.equal(levelsOf(m, { now: NIGHT, all: true }).length, 3); assert.equal(mainNow(m, NIGHT).dte, 27);
  assert.match(namedAt(levelsOf(m, { now: NIGHT })[1], 100).short, /another put wall/i);
});
test('The path takes CME\'s date for a gold weekday code, so the finished one leaves it too', () => {
  const sm = { ok: true, inst: 'GOLD', expiries: [{ code: 'G5TZ6', date: '2026-12-29', expiry: '2026-12-30' }, { code: 'OGG7', date: '2026-12-29', expiry: '2027-01-26' }] };
  const f = freshExpiries(placeExpiries(sm, { savedAtMs: CAP, expiryBasis: { ok: false, cols: book.expiryBasis.cols } }), { now: NIGHT });
  assert.deepEqual(f.expiries.map(e => e.code), ['OGG7']); assert.deepEqual(f.gone, ['2026-12-29']);
});
