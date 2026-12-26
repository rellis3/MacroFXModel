// node js/terminal/signalShade.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sessionDate, dailyBars, runsOf, sayOf, alphaOf, isOn } from './signalShade.js';
const T = s => Date.parse(s) / 1000;
// a daily candle opening Sunday 17:00 New York is Monday's, winter and summer; an afternoon bar is its own day's
assert.equal(sessionDate(T('2026-12-20T22:00:00Z')), '2026-12-21'); assert.equal(sessionDate(T('2026-07-05T21:00:00Z')), '2026-07-06');
assert.equal(sessionDate(T('2026-12-21T21:00:00Z')), '2026-12-21'); assert.equal(sessionDate(T('2026-12-21T22:00:00Z')), '2026-12-22');
assert.equal(dailyBars([{ time: T('2026-12-20T22:00:00Z'), close: 1 }])[0].time, T('2026-12-21T00:00:00Z'));
// runs: same colour joins, a noise day or a day with no reading breaks it
const D = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'], bars = D.map(d => ({ time: T(d + 'T00:00:00Z') })), by = new Map([['2026-12-14', ['2026-12-14', 0.6, 1]], ['2026-12-15', ['2026-12-15', 0.6, 1]], ['2026-12-16', ['2026-12-16', 0.1, -1]], ['2026-12-17', ['2026-12-17', 0.6, 2]]]);
assert.deepEqual(runsOf(bars, by, true), [{ from: bars[0].time, to: bars[1].time, lead: 1, a: alphaOf(0.6) }, { from: bars[3].time, to: bars[3].time, lead: 2, a: alphaOf(0.6) }]);
// a holiday inside the history keeps the colour before it; after the last reading nothing is drawn
const hol = new Map([[D[0], [D[0], 0.6, 1]], [D[2], [D[2], 0.6, 1]]]); assert.deepEqual(runsOf(bars, hol, true), [{ from: bars[0].time, to: bars[2].time, lead: 1, a: alphaOf(0.6) }]);
assert.ok(alphaOf(0.9) > alphaOf(0.3)); assert.equal(isOn(null), false, 'off until switched on');
assert.equal(sayOf(['2026-12-17', 0.6, 1]), '17 Dec 2026: signal ÷ noise 1.5, driver-led, the dollar led'); assert.match(sayOf(['2026-12-16', 0.1, -1]), /0\.1, mostly noise$/);
// both desk charts carry it
const page = fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8'), tabs = fs.readFileSync(new URL('./terminalTabs.js', import.meta.url), 'utf8');
for (const s of [page, tabs]) { assert.match(s, /mountShade\(/); assert.match(s, /\.attach\(/); }
console.log('signal shade: ok');
