// node js/terminal/fastDates.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { installFastDates } from './fastDates.js';
class D extends Date {} const own = {}; for (const k of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']) own[k] = Date.prototype[k];
for (const k in own) D.prototype[k] = own[k];
installFastDates(D.prototype);
const F = [undefined, {}, { timeZone: 'Europe/London' }, { hour: '2-digit', minute: '2-digit' }, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/New_York' }, { hour: '2-digit', hourCycle: 'h23', timeZone: 'UTC' },
  { weekday: 'long', timeZone: 'UTC' }, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/London' }, { day: 'numeric', month: 'short', year: 'numeric' }, { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' }, { timeZoneName: 'short', timeZone: 'Europe/London' }, { dateStyle: 'medium' }, { month: undefined, timeZone: 'UTC' }];
test('every format reads exactly as the browser writes it, summer and winter, midnight included', () => {
  for (const ms of [0, Date.parse('2027-01-01T00:00:00Z'), Date.parse('2026-07-15T23:30:45Z'), Date.parse('2026-10-25T01:30:00Z'), Date.parse('2026-12-31T12:05:09Z')]) for (const loc of ['en-GB', 'en-CA', 'en-US', undefined]) for (const o of F) for (const k in own) {
    if (k === 'toLocaleTimeString' && o?.dateStyle) continue;
    for (let i = 0; i < 2; i++) assert.equal(new D(ms)[k](loc, o), own[k].call(new Date(ms), loc, o), `${k} ${loc} ${JSON.stringify(o)}`);
  }
});
test('an invalid date, a bad option and a second install behave as before', () => {
  assert.equal(new D(NaN).toLocaleDateString('en-GB', { day: 'numeric' }), 'Invalid Date');
  assert.throws(() => new D(0).toLocaleTimeString('en-GB', { dateStyle: 'medium' }), TypeError);
  assert.throws(() => new D(0).toLocaleDateString('en-GB', { timeZone: 'No/Where' }), RangeError);
  assert.equal(installFastDates(D.prototype), false);
});
test('ten thousand reads of one format take a fraction of the browser\'s own time', () => {
  const o = { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/London' }, run = C => { const t = performance.now(); for (let i = 0; i < 10000; i++) new C(i * 6e4).toLocaleString('en-GB', o); return performance.now() - t; };
  run(D); assert.ok(run(D) * 3 < run(Date), 'the held formatter is at least three times quicker');
});
