// js/calendarRerun.test.mjs: Monday's forecast is made again at the weekend once the new week's calendar is out (plans/DATA_SPEC.md fault 39). Run: node js/calendarRerun.test.mjs
import assert from 'node:assert/strict';
import { calendarRerunDue } from './volForecastScheduler.js';
const old = [{ ms: Date.parse('2026-12-30T15:00:00Z') }], next = [{ ms: Date.parse('2027-01-04T15:00:00Z') }], at = s => Date.parse(s);
const f = known => ({ session_date: '2027-01-04', instruments: {}, meta: known === undefined ? {} : { calendar_known: known } });
assert.equal(calendarRerunDue(f(false), at('2027-01-02T12:00:00Z'), old), false, 'the new file is not out: wait');
assert.equal(calendarRerunDue(f(false), at('2027-01-03T12:00:00Z'), next), true, 'it is out: make it again');
assert.equal(calendarRerunDue(f(true), at('2027-01-03T12:00:00Z'), next), false, 'already counted');
assert.equal(calendarRerunDue(f(undefined), at('2027-01-02T12:00:00Z'), old), true, 'made by the older code, which called an unread day clear');
assert.equal(calendarRerunDue(f(false), at('2027-01-03T21:30:00Z'), next), false, 'not once the week is about to open');
assert.equal(calendarRerunDue(f(false), at('2027-01-01T23:30:00Z'), next), false, 'never on a weekday');
assert.equal(calendarRerunDue({ session_date: '2027-01-01', instruments: {}, meta: {} }, at('2027-01-03T12:00:00Z'), next), false, 'never a session that is over');
console.log('calendarRerun: ok'); process.exit(0);
