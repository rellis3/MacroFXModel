// js/optionLevels.test.mjs: one name, one book, one price per option level. Run: node js/optionLevels.test.mjs
import assert from 'node:assert/strict';
import { levelName, namedAt, levelsOf, levelOf, profileLineName, bookWords, rrSite, rrSide, groupId } from './optionLevels.js';

assert.equal(levelName({ kind: 'call_wall', book: 'main', code: 'OGG7', dte: 28 }), 'Call wall · main expiry OGG7, 28d');
assert.equal(levelName({ kind: 'max_pain', book: 'day', dte: 0 }), "Max pain · today's expiry"); assert.equal(bookWords('day', { dte: 3 }), 'nearest expiry 3d');
assert.equal(levelName({ kind: 'gamma_switch', book: 'whole' }), 'Gamma sign change · whole book');
// put open interest above the price is not a put wall: the Chart tab drew the euro's this way
const put = { kind: 'put_wall', book: 'main', code: 'EUUF7', dte: 10, price: 1.0715 };
assert.equal(namedAt(put, 1.067).short, 'Put OI above price'); assert.equal(namedAt(put, 1.08).short, 'Put wall'); assert.equal(namedAt({ ...put, kind: 'call_wall' }, 1.08).short, 'Call OI below price');
// a reply from before the list existed still gives the headline levels from the same fields; a withheld book gives none
const old = { expiry: 'OGG7', dte: 28, callWall: 3787, putWall: 3587, maxPain: 3817, gammaFlip: 3620, gexFlip: 3643, gamma: { state: 'short', switchPrice: 3633.6 } };
assert.deepEqual(levelsOf(old).filter(l => l.headline).map(l => l.price), [3633.6, 3787, 3587, 3817]); assert.deepEqual(levelsOf({ ...old, withheld: 'too few' }), []);
assert.equal(levelOf({ levels: [{ kind: 'max_pain', book: 'day', price: 1 }] }, 'max_pain', 'day').price, 1); assert.equal(levelOf(old, 'max_pain', 'day'), null);
// a Profile line is named for its own book, not the group's: its zero gamma is the three-day book's, its max pain and re-priced flip the main expiry's
assert.equal(profileLineName('call_wall', { rank: 1, group: '8–45DTE' }).name, 'Call gamma wall 1 · 8–45d expiries'); assert.match(profileLineName('zero_gamma', { group: 'd8_45' }).name, /re-priced · expiries within 3 days/);
assert.match(profileLineName('gex_flip', { group: 'd8_45' }).name, /re-priced · main expiry/); assert.match(profileLineName('gex_flip', { group: 'd8_45', hidden: true }).name, /strike by strike · 8–45d/);
assert.equal(groupId('8–45d'), 'd8_45'); assert.equal(groupId('46+d'), 'd46p'); assert.equal(groupId('x'), null);
// one sign for the risk reversal: call vol minus put vol
assert.equal(rrSite(2.35), -2.35); assert.equal(rrSite(null), null); assert.ok(Object.is(rrSite(0), 0)); assert.match(rrSide(-2.35), /Puts/); assert.match(rrSide(1), /Calls/);
console.log('ok js/optionLevels.test.mjs');
