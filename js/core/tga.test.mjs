// node js/core/tga.test.mjs: the TGA core dataset (js/core/tga.js): three definitions, kept apart, converted once.
import assert from 'node:assert/strict';
import { TGA, KINDS, toBn, loadTga, asMap, seriesOf, sameWednesday, coreStore } from './tga.js';
import { checkEnvelope } from './registry.js';

assert.deepEqual(KINDS, ['weekAverage', 'wednesdayLevel', 'dailyClose']);
assert.equal(TGA.weekAverage.id, 'WTREGEN'); assert.equal(TGA.wednesdayLevel.id, 'WDTGAL'); assert.equal(TGA.dailyClose.source, 'treasury-dts');
// labels are distinct and say which one
assert.equal(new Set(KINDS.map(k => TGA[k].label)).size, 3);
assert.match(TGA.weekAverage.label, /week average/); assert.match(TGA.wednesdayLevel.label, /Wednesday level/); assert.match(TGA.dailyClose.label, /daily closing balance/);

// conversion: exactly the readers' arithmetic (FRED x 1e-3, the feed's fred(id, 1e-3); the DTS already $bn)
for (const v of [867519, 823025, 944665, 962700, 1, 123456789]) assert.equal(toBn('wednesdayLevel', v), v * 1e-3);
assert.equal(toBn('dailyClose', 805.5), 805.5);

// loadTga: FRED kinds through fetchFred(id, from), the DTS through fetchDts(from); ascending; non-finite dropped
const calls = [];
const fetchFred = async (id, from) => { calls.push([id, from]); return new Map([['2026-12-09', 823025], ['2026-12-02', 944665], ['2026-11-25', NaN]]); };
const fetchDts = async from => { calls.push(['dts', from]); return new Map([['2026-12-08', 820.1], ['2026-12-09', 823.025], ['2026-12-10', 805.5]]); };
const wl = await loadTga('wednesdayLevel', { from: '2026-01-01', fetchFred, fetchDts });
assert.deepEqual(wl, [{ date: '2026-12-02', value: 944665 * 1e-3 }, { date: '2026-12-09', value: 823025 * 1e-3 }]);
assert.deepEqual(calls[0], ['WDTGAL', '2026-01-01']);
const dc = await loadTga('dailyClose', { from: '2026-01-01', fetchFred, fetchDts });
assert.deepEqual(calls[1], ['dts', '2026-01-01']); assert.equal(dc.length, 3);
assert.deepEqual(asMap(dc), new Map([['2026-12-08', 820.1], ['2026-12-09', 823.025], ['2026-12-10', 805.5]]));
await assert.rejects(() => loadTga('nope', { fetchFred }), /not a TGA definition/);
await assert.rejects(() => loadTga('dailyClose', { fetchFred }), /no fetcher/);

// the store: three series side by side on the latest common Wednesday
const wk = [{ date: '2026-12-02', value: 962.7 }, { date: '2026-12-09', value: 867.519 }];
const series = { weekAverage: wk, wednesdayLevel: wl, dailyClose: dc };
const w = sameWednesday(series);
assert.deepEqual(w, { date: '2026-12-09', weekAverage: 867.5, wednesdayLevel: 823, dailyClose: 823, weekAverageMinusLevel: 44.5, dailyCloseMinusLevel: 0 });
const env = coreStore({ series }, Date.parse('2026-12-11T12:00:00Z'));
assert.deepEqual(checkEnvelope(env), []);
assert.equal(env.data.series.weekAverage.last.value, 867.5); assert.equal(env.data.series.dailyClose.last.value, 805.5);
assert.equal(env.data.series.wednesdayLevel.label, TGA.wednesdayLevel.label);
assert.equal(env.quality.counts.fail, 0);
// a $M value read as $bn is withheld, not served
const bad = coreStore({ series: { ...series, dailyClose: [{ date: '2026-12-10', value: 805500 }] } }, Date.parse('2026-12-11T12:00:00Z'));
assert.equal(bad.data.series.dailyClose.last, null); assert.match(bad.data.series.dailyClose.withheld, /units/);
// a missing definition says so
const miss = coreStore({ series: { weekAverage: wk }, errors: { dailyClose: 'DTS down' } }, Date.parse('2026-12-11T12:00:00Z'));
assert.equal(miss.data.series.dailyClose.missing, 'DTS down'); assert.ok(miss.notes.some(n => /dailyClose not loaded: DTS down/.test(n)));
assert.equal(seriesOf('weekAverage', []).last, null);
console.log('core tga: ok');
