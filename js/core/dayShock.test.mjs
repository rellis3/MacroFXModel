// node js/core/dayShock.test.mjs
import assert from 'node:assert/strict';
import { shocksOf, usualDay, withAndWithout, linkWithout, windowMove, sayShock, sayWithout, causeOf, movesOf, SHOCK_Z } from './dayShock.js';
// 120 weekdays; the market wobbles 1% a day, then jumps 9.5% on the last one
const D = []; for (let t = Date.parse('2026-07-01T12:00:00Z'); D.length < 120; t += 864e5) if (![0, 6].includes(new Date(t).getUTCDay())) D.push(new Date(t).toISOString().slice(0, 10));
const walk = f => { let v = 100; return D.map((date, i) => ({ date, value: (v = i ? v * (1 + f(i) / 100) : v) })); };
const last = D.at(-1), wob = i => Math.sin(i * 2.1) * 1.4 - 0.05, jump = walk(i => (i === D.length - 1 ? 9.5 : wob(i))), calm = walk(wob), mate = walk(i => wob(i) * 0.5);
const at = h => Date.parse(`${last}T0${h}:00:00Z`);
const H = [{ title: 'Copper miners rise as Trump announces tariffs', ms: at(3), source: 'Reuters', tier: 1 }, { title: 'US President Donald Trump imposes 15% tariff on refined copper imports - Reuters', ms: at(5), source: 'Finnhub/Reuters', tier: 1 }, { title: 'Gold slips', ms: at(4), tier: 1 }];

// found only beside a headline of that session about that market
const s = shocksOf(jump, { market: 'COPPER', headlines: H });
assert.equal(s.length, 1); assert.equal(s[0].date, last); assert.ok(s[0].z > SHOCK_Z); assert.match(s[0].cause.title, /^US President/); assert.equal(s[0].cause.short, 'a US import tax on copper'); assert.equal(s[0].cause.src, 'Reuters');
assert.deepEqual(shocksOf(jump, { market: 'COPPER', headlines: [H[2]] }), [], 'a headline about gold does not name copper');
assert.deepEqual(shocksOf(jump, { market: 'COPPER', headlines: H.map(h => ({ ...h, ms: h.ms - 3 * 864e5 })) }), [], 'an older headline does not name this day');
assert.equal(shocksOf(jump, { market: 'COPPER', all: true })[0].cause, null);
assert.deepEqual(shocksOf(calm, { market: 'COPPER', headlines: H, all: true }), [], 'an ordinary day is no shock');
// the day is not in its own yardstick, and a short history gives no verdict
assert.ok(Math.abs(usualDay(jump, last) - usualDay(calm, last)) < 1e-9); assert.equal(usualDay(jump.slice(-40), last), null); assert.deepEqual(shocksOf(jump.slice(-40), { market: 'COPPER', headlines: H }), []);
// the session starts at 22:00 the evening before
assert.ok(causeOf([{ title: 'US puts a tariff on copper', ms: Date.parse(`${D.at(-2)}T23:00:00Z`) }], 'COPPER', last)); assert.equal(causeOf([{ title: 'US puts a tariff on copper', ms: Date.parse(`${D.at(-2)}T21:00:00Z`) }], 'COPPER', last), null);

// the month with and without it: without the day the move is the calm market's for the other 19
const w = withAndWithout(jump, s), c19 = (calm.at(-2).value / calm.at(-21).value - 1) * 100;
assert.ok(Math.abs(w.d20.without - c19) < 1e-9); assert.ok(w.d20.all > w.d20.without + 9); assert.equal(w.d20.rests, true); assert.deepEqual(w.d20.hit, [last]); assert.equal(w.d60.n, 60);
const plain = withAndWithout(jump, []); assert.equal(plain.d20.all, plain.d20.without); assert.equal(plain.d20.rests, false); assert.equal(sayWithout(plain.d20), '');
assert.equal(windowMove(jump.slice(-10), 20), null, 'a window longer than the history is no figure');
// yields add up in basis points
const y = D.map((date, i) => ({ date, value: 4 + (i === D.length - 1 ? 0.15 : 0) + 0.01 * (i % 2) })); assert.ok(Math.abs(windowMove(y, 20, 'bp').move - 15) < 1.01);
// the link
const l = linkWithout(jump, mate, s), same = linkWithout(calm, mate, []);
assert.ok(same.all > 0.99); assert.ok(l.without > 0.99); assert.ok(l.all < 0.8); assert.equal(l.changed, true); assert.equal(same.changed, false); assert.equal(linkWithout(jump.slice(-10), mate, s).all, null);
// the words
assert.match(sayShock(s[0], 'Copper'), /^Copper \+9\.5% on \d+ \w+, \d+ usual days at once: a US import tax on copper$/); assert.match(sayWithout(w.d20), /^\+\d+\.\d% over 20 sessions, (but )?[+−]\d+\.\d% without /); assert.equal(sayShock(null), '');
assert.equal(movesOf([['2026-01-01', 1], ['2026-01-02', 2]])[0].move, 100, 'rows as [date, value] are read too');
assert.equal(causeOf([{ title: 'Canadian Dollar struggles after Fed', ms: at(3) }], 'DXY', last), null, 'the Canadian dollar is not the dollar'); assert.ok(causeOf([{ title: 'Dollar climbs on Fed path', ms: at(3) }], 'DXY', last, 1));
assert.equal(causeOf([{ title: 'Gold falls to one-month low', ms: at(3) }], 'GOLD', last, 1), null, 'a headline of a fall is not set beside a rise'); assert.ok(causeOf([{ title: 'Gold falls to one-month low', ms: at(3) }], 'GOLD', last, -1));
console.log('dayShock: ok');
