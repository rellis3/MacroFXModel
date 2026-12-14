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

// ── the undated half: political risk is carried, and kept out of everything that sizes a range ─────────────────────────
// Owner 2026-12-14: "all sorts of events which may impact the markets ... how can we make sure that data feeds into the
// analysis as info". It feeds in HERE, as `unscheduled`, and nowhere that changes a number a reader already relies on.
{
  const inputs = {
    eventCalendar: { asOf: '2026-12-14T00:00:00Z', data: { events: [{ ms: Date.parse('2026-12-15T13:30:00Z'), country: 'US', event: 'CPI m/m', impact: 'high', estimate: '0.2%' }] } },
    politicalRisk: { asOf: '2026-12-14T16:00:00Z', unscheduled: {
      line: 'Unscheduled risk, by what the crowd re-priced: Hormuz 35% on March 31. Prices, not forecasts: untested as a predictor of any of these markets.',
      crossCheck: 'Also re-priced, but held better by our own data: The Fed 81%, which core cb-pricing prices from futures.',
      nLive: 25, nMoved: 3,
      byMarket: { OIL: { moved: [{ key: 'h', say: 'Hormuz', p: 0.35, d7: -18.5, on: ['OIL'] }], standing: [] } },
      thresholds: { minD1: 3, minD7: 5 } },
      scheduled: { nVotes: 1, horizonDays: 900,
        line: 'Dated political risk, beyond the release window: France (126 days, by 2027-04-19): Marine Le Pen 42%, David Lisnard 36%, bears on EUR. The field is what a crowd pays, not a forecast, and nothing here says what a given winner would do to the market named.',
        votes: [{ key: 'fr', story: 'france', say: 'France', by: '2027-04-19', days: 126, on: ['EUR'],
          field: [{ name: 'Marine Le Pen', p: 0.424, d7: 5.1 }] }] } },
  };
  const env = C.coreStore(inputs, { now: Date.parse('2026-12-14T18:00:00Z'), today: '2026-12-14' });
  assert.deepEqual(checkEnvelope(env), []);
  assert.equal(env.data.unscheduled.nLive, 25, 'the board is carried through untouched');
  assert.equal(env.data.unscheduled.asOf, '2026-12-14T16:00:00Z');
  assert.match(env.data.headline, /Undated: Unscheduled risk/, 'and it reaches the headline the outlook reads');
  assert.match(env.data.headline, /untested as a predictor/, 'with the claim never upgraded on the way');
  assert.ok(env.sources.some(s => s.id === 'political-risk' && s.asOf), 'declared as a source');
  assert.equal(env.quality.byKey.unscheduled, 'pass');

  // it must NOT touch what sizes a range: the counts and byCcy come from dated events only
  const dated = C.coreStore({ eventCalendar: inputs.eventCalendar }, { now: Date.parse('2026-12-14T18:00:00Z'), today: '2026-12-14' });
  assert.deepEqual(env.data.byCcy, dated.data.byCcy, 'byCcy is identical with and without the political board');
  assert.deepEqual(env.data.events, dated.data.events, 'and so is the event list that drives the event-day multipliers');
  assert.equal(env.data.byCcy.USD.d5.high, 1, 'still just the CPI print');

  // THE DATED HALF (owner, 2026-12-14: "what about the presidential elections etc and the impact of those"). An election
  // is months out, so it is never inside the 20-session release window, and our own calendar holds no French vote at all.
  assert.equal(env.data.votes.nVotes, 1);
  assert.equal(env.data.votes.votes[0].days, 126, 'carried through untouched');
  assert.equal(env.data.votes.asOf, '2026-12-14T16:00:00Z');
  assert.match(env.data.headline, /Dated beyond the window: France in 126 days/, 'the outlook can see it coming');
  assert.equal(env.quality.byKey.votes, 'pass');
  // and it is outside the counts for exactly the same reason as the undated half: byCcy above is already asserted
  // identical to the no-board build, and that build carries this block too
  assert.ok(env.notes.some(n => /never a view on what a winner would do/.test(n)), 'the limit is written down, not implied');

  // with no board held it is null and the engine says so, rather than going quiet about it
  assert.equal(dated.data.unscheduled, null);
  assert.equal(dated.data.votes, null);
  assert.equal(dated.quality.byKey.votes, 'warn');
  assert.ok(!/Dated beyond the window/.test(dated.data.headline));
  assert.equal(dated.quality.byKey.unscheduled, 'warn', 'and the quality summary names it');
  assert.ok(!/Undated/.test(dated.data.headline));
}

console.log('catalysts: ok');
