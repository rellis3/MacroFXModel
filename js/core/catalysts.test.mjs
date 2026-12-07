// node js/core/catalysts.test.mjs: catalysts by window, meeting reads, the typical surprise (js/core/catalysts.js).
import assert from 'node:assert/strict';
import * as C from './catalysts.js';
import { checkEnvelope } from './registry.js';

assert.deepEqual(C.sessions('2026-12-05', 3), ['2026-12-07', '2026-12-08', '2026-12-09'], 'a Saturday starts on Monday');
assert.equal(C.sessions('2026-12-07', 20).length, 20);

// meeting reads: priced to move -> a hold surprises; priced to hold -> a move surprises; between -> live
const firm = C.meetingRead({ date: '2026-12-09', stepBp: 27.1, cumBp: 27.1 }, 'USD');
assert.match(firm.priced, /priced to hike/); assert.equal(firm.holdSurpriseBp, -27.1); assert.match(firm.surprise, /dovish by 27.1bp/);
const hold = C.meetingRead({ date: '2026-12-08', stepBp: -0.7 }, 'AUD');
assert.match(hold.priced, /priced to hold/); assert.match(hold.surprise, /25bp cut would surprise by 24.3bp/);
const live = C.meetingRead({ date: '2026-12-18', stepBp: 18.1 }, 'JPY');
assert.match(live.priced, /^live/); assert.match(live.surprise, /either outcome/);

// typical surprise: median |actual - consensus| and the 1 z size, same units only
const t = C.typicalSurprise({ 'US|cpi m/m': [0.1, 0.2, 0.1, 0.1, 0.0].map((d, i) => ({ actual: `${(0.3 + d).toFixed(1)}%`, estimate: '0.3%', z: d / 0.15 })), 'US|bad': [{ actual: '1K', estimate: '1%', z: 1 }] });
assert.deepEqual(t['US|cpi m/m'], { typical: 0.1, oneZ: 0.15, unit: '%', n: 5 });
assert.equal(t['US|bad'], undefined);

// the envelope: windows from the London date, past events dropped, meetings from the strips
const ms = s => Date.parse(s);
const eventCalendar = { asOf: '2026-12-06T22:00:00Z', data: { events: [
  { country: 'US', event: 'CPI m/m', impact: 'high', ms: ms('2026-12-10T13:30:00Z'), estimate: '0.2%', prev: '0.3%' },
  { country: 'EU', event: 'ECB President Speaks', impact: 'high', ms: ms('2026-12-07T13:30:00Z') },
  { country: 'US', event: 'Old print', impact: 'high', ms: ms('2026-12-04T13:30:00Z') },
  { country: 'US', event: 'Low thing', impact: 'low', ms: ms('2026-12-08T13:30:00Z') }] } };
const cbPricing = { asOf: '2026-12-06T07:30:00Z', data: { banks: { USD: { meetings: [{ date: '2026-12-09', stepBp: 27.1, cumBp: 27.1 }, { date: '2027-03-17', stepBp: 18 }] }, EUR: { meetings: [{ date: '2026-12-17', stepBp: 22 }] } } } };
const env = C.coreStore({ eventCalendar, cbPricing, surpriseHistory: { 'US|cpi m/m': [0.1, 0.2, 0.1, 0.1].map(d => ({ actual: `${(0.2 + d).toFixed(1)}%`, estimate: '0.2%', z: d / 0.15 })) } }, { now: ms('2026-12-07T00:15:00Z'), today: '2026-12-07' });
assert.deepEqual(checkEnvelope(env), []);
assert.deepEqual(env.data.events.map(e => [e.event, e.window]), [['ECB President Speaks', 'd1'], ['CPI m/m', 'd5']]);
assert.equal(env.data.events[0].kind, 'cb-talk');
assert.match(env.data.events[1].read, /consensus 0.2% \(prev 0.3%\); typical miss 0.1pp/);
assert.deepEqual(env.data.meetings.map(m => [m.bank, m.window]), [['Fed', 'd5'], ['ECB', 'd20']], 'March is past 20 sessions');
assert.equal(env.data.byCcy.USD.d5.meeting.bank, 'Fed'); assert.equal(env.data.byCcy.USD.d1.meeting, null);
assert.match(env.data.headline, /^Today: EUR ECB President Speaks/);
console.log('catalysts: ok');
