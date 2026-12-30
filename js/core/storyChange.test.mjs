import test from 'node:test'; import assert from 'node:assert/strict';
import { changesFor, eventsAhead, nameOf, words } from './storyChange.js';
const now = Date.parse('2027-01-04T08:00:00Z'), H = 36e5, ev = (ccy, event, h, o = {}) => ({ ccy, currency: ccy, event, tier: 1, ms: now + h * H, certainty: 'confirmed', ...o });
test('one row per currency and minute, named after the most watched print; past, small and far events left out', () => {
  const r = eventsAhead([ev('USD', 'Unemployment Rate', 5), ev('USD', 'Non-Farm Employment Change', 5), ev('USD', 'ISM Services PMI', -1), ev('USD', 'Factory Orders', 6, { tier: 2 }), ev('USD', 'CPI y/y', 24 * 11), ev('JPY', 'CPI y/y', 7)], ['USD', 'EUR'], now);
  assert.equal(r.length, 1); assert.equal(nameOf(r[0].event, 'USD'), 'US jobs report');
});
test('a release asks the bias again with a surprise the rules can read; the side follows what is good for the currency', () => {
  const seen = [], ask = (o, rates) => { const x = o.sz.data.releases[0]; seen.push(x && { side: Math.sign(x.zPit), a: +x.actual }); return !x ? { lean: 'none', clear: false } : { lean: x.zPit > 0 ? 'down' : 'up', clear: false }; };
  const c = changesFor('EURUSD', { now, cal: [ev('USD', 'Unemployment Claims', 5)], sz: { data: { releases: [] } } }, ask);
  assert.equal(c.items[0].good.text, 'turns to a lean down'); assert.equal(c.items[0].bad.text, 'turns to a lean up'); assert.ok(seen.slice(1).every(Boolean)); assert.equal(Math.sign(seen[1].a), -Math.sign(seen[2].a)); assert.equal(c.items[0].good.moves, true);
});
test('a decision moves the rates fact; minutes never claim a change; an event that changes nothing is named as such', () => {
  const ask = (o, rates) => ({ lean: rates?.side === 1 ? 'up' : 'none', clear: false }), c = changesFor('EURUSD', { now, cal: [ev('EUR', 'Main Refinancing Rate', 5), ev('USD', 'FOMC Meeting Minutes', 9), ev('USD', 'CPI m/m', 20)], sz: { data: { releases: [] } } }, ask);
  assert.deepEqual(c.items.map(i => i.name), ['Euro area rate decision']); assert.deepEqual(c.still, ['the Fed minutes', 'US inflation (CPI)']); assert.equal(changesFor('GOLD', { now, cal: [] }, ask), null);
});
test('words: a flip, a firming and no change', () => { const f = { lean: 'up', clear: true }; assert.equal(words(f, { lean: 'up', clear: false }).text, 'still leans up, but the facts no longer all agree'); assert.equal(words(f, f).moves, false); assert.equal(words(f, { lean: 'mixed', clear: false }).text, 'turns mixed'); });
