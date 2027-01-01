import test from 'node:test';
import assert from 'node:assert/strict';
import { clash, priceOff, checkItems, titleClash, saysOf } from './newsCheck.js';

const c = { today: { USD: 0.9, EUR: 0, JPY: 0.1 }, live: { markets: { SPX500: { chgPct: -0.3 }, BRENT: { chgPct: 4.2 }, NZDUSD: { last: 0.5336 }, EURUSD: { last: 1.059 } } }, priced: { rows: [{ ccy: 'USD', market: { next: { prob: 0.6 } } }] } };

test('a note that says the dollar or oil went the other way is hidden, one that agrees stays', () => {
  assert.match(clash('Iran threat lifts haven demand; dollar and equities ease', c), /dollar down, and today it is up/);
  assert.match(clash('Euro falls under 1.0600 on oil weakness', c), /oil down/);
  assert.equal(clash('Dollar firms as yields rise', c), '');
  assert.equal(clash('Equities slip on tech', c), '');
  assert.equal(clash('The New Zealand dollar slips on weak data', c), '');
});
test('talk of rate cuts is hidden only while markets price a rise', () => {
  assert.ok(clash('Pushes back rate-cut expectations', c));
  assert.equal(clash('Pushes back rate-cut expectations', { ...c, priced: null }), '');
});
test('a flat market or a missing price hides nothing', () => {
  assert.equal(clash('Dollar eases', { today: { USD: 0.1 } }), '');
  assert.equal(clash('Dollar eases', {}), '');
  assert.equal(clash('', c), '');
});
test('a price nowhere near today is marked, and items are copied', () => {
  assert.equal(priceOff('New Zealand Dollar softens below 0.6500', c.live), true);
  assert.equal(priceOff('Euro holds near 1.0600', c.live), false);
  const a = [{ title: 'Kiwi slides below 0.6500', read: { why: 'Dollar eases' } }], b = checkItems(a, c);
  assert.equal(b[0].priceOff, true);
  assert.equal(b[0].read.why, '');
  assert.equal(a[0].read.why, 'Dollar eases');
  assert.equal(checkItems(a, null), a);
});
test('a note that says the opposite of its own headline is hidden, whatever the prices did', () => {
  const T = "US Dollar Nudges Higher Against Canada's Loonie on Rate Hike Expectations", N = 'Loonie firms as rate-hike expectations build; dollar edges up too.';
  assert.deepEqual(saysOf(T), { USD: 1, CAD: -1 }); assert.match(titleClash(T, N), /headline has CAD down and the note has it up/);
  const a = [{ title: T, read: { why: N } }]; assert.equal(checkItems(a, null)[0].read.why, ''); assert.equal(a[0].read.why, N);
  assert.match(titleClash('Oil falls as supply returns', 'Crude rises on Iran risk'), /OIL down/);
  for (const [t, n] of [['Dollar rises after Fed minutes', 'Dollar firms on hawkish minutes'], ['Canadian dollar falls with oil', 'US dollar gains on the loonie'], ['Stocks rise, then fall, in thin trade', 'Stocks fall late'], ['Gold steady', 'Gold up'], ['Fed minutes show split', 'Dollar eases'], ['EUR/USD falls below 1.06', 'Euro eases']]) assert.equal(titleClash(t, n), '', t);
});
test('every currency: the reader signed it one way, its note names it, and it has gone the other way today', () => {
  const words = { USD: 'dollar', EUR: 'euro', GBP: 'sterling', JPY: 'yen', CHF: 'franc', CAD: 'loonie', AUD: 'Aussie', NZD: 'kiwi' };
  for (const [k, w] of Object.entries(words)) for (const s of [1, -1]) {
    const it = v => checkItems([{ title: 'x', read: { impact: { [k]: s }, why: `Fears spur demand; safe assets and the ${w} in play.` } }], { today: { [k]: v }, live: {} })[0].read.why;
    assert.equal(it(-s), '', `${k} ${s}`); assert.notEqual(it(s), ''); assert.notEqual(it(-s * 0.3), '', 'a small move is not a clash');
  }
  const h = { title: 'Oil Prices Jump', read: { impact: { OIL: 2, GOLD: 1, USD: 1, CHF: 1 }, why: 'Renewed Iran strike talk lifts crude, bid for gold, dollar and franc.' } };
  assert.match(checkItems([h], { today: { USD: 1, CHF: -2 }, live: {} })[0].read.whyHidden, /CHF/);
  assert.equal(checkItems([{ title: 'x', read: { impact: { USD: 1 }, why: 'China data drags the Australian dollar.' } }], { today: { USD: -1 }, live: {} })[0].read.why, 'China data drags the Australian dollar.');
});
