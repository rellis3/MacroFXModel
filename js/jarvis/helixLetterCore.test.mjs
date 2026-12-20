// node js/jarvis/helixLetterCore.test.mjs
import assert from 'node:assert/strict';
import { publicText, marketRows, sectionsFromPlan, buildEdition, validEdition, indexEntry, calendarRows, oddsRows, expiryBlock, weekdayStep, videoFor } from './helixLetterCore.js';

assert.equal(publicText('Gold rose 1 percent. The desk is long gold here. Dealers sell rallies near the strike.'), 'Gold rose 1 percent. Dealers sell rallies near the strike.', 'a desk call goes, a mechanism stays');
assert.equal(publicText('We are bullish. Yields fell.'), 'Yields fell.');

const rows = [{ key: 'gold', oc: 1.234, noise: 0.6, ratio: 2.06, hi: 2.3, lo: -0.4, tone: 'up', call: 1, ev: 0.3, haveCall: true }, { key: 'eurusd', oc: -0.1, noise: 0.3, ratio: -0.33, tone: 'quiet', call: -1 }];
const m = marketRows(rows, k => k.toUpperCase());
assert.deepEqual(m.map(x => x.key), ['gold', 'eurusd'], 'biggest against usual first');
assert.equal(m[0].name, 'GOLD'); assert.ok(!('call' in m[0]) && !('ev' in m[0]), 'never the desk call');

const items = [
  { kind: 'open', text: 'Good morning. This is Helix.' }, { kind: 'headline', text: 'Gold leads.' }, { kind: 'lead', text: 'First, gold rallied 1.2 percent. We are long gold.' },
  { kind: 'bumper', seg: { id: 'ahead', name: 'The Outlook' }, text: '' },
  { kind: 'scene', scene: { id: 'dayahead' }, title: 'Day ahead', view: 'dayahead', text: 'Two releases today.', figure: { value: '2', label: 'releases' } },
  { kind: 'bumper', seg: { id: 'empty', name: 'Empty' }, text: '' },
  { kind: 'close', text: 'That is the briefing.' },
];
const s = sectionsFromPlan(items);
assert.deepEqual(s.standfirst, ['Good morning. This is Helix.', 'Gold leads.']); assert.deepEqual(s.lead, ['First, gold rallied 1.2%.']);
assert.equal(s.sections.length, 1, 'an empty chapter is dropped'); assert.equal(s.sections[0].items[0].figure.value, '2');

const odds = { events: [{ country: 'US', event: 'CPI m/m', ms: Date.parse('2026-12-10T13:30:00Z'), phase: 'upcoming', odds: { liquid: true, kind: 'ladder', middle: 0.2, range80: [0.1, 0.3], buckets: [{ lo: 0.1, hi: 0.2, p: 0.4 }] }, say: { pre: 'The prediction markets put...' } }, { country: 'US', event: 'Claims', ms: Date.parse('2026-12-10T13:30:00Z'), odds: { liquid: false } }] };
const dateOf = ms => new Date(ms).toISOString().slice(0, 10);
assert.equal(oddsRows(odds, '2026-12-10', dateOf).length, 1, 'thin markets never published');
const exp = { ok: true, note: 'n', today: { date: '2026-12-10', list: [{ pair: 'EURUSD', k: 1.09, n: 1e9 }], say: 'Option expiries today...' }, spot: { EURUSD: 1.091 }, days: [{ date: '2026-12-10', pairs: { EURUSD: { strikes: [{ k: 1.09, n: 1e9 }] } } }] };
assert.equal(expiryBlock(exp).ladders.EURUSD.spot, 1.091); assert.equal(expiryBlock({ ok: false }), null);
assert.equal(calendarRows([{ time: '13:30', country: 'US', event: 'CPI', forecast: '0.2%' }])[0].forecast, '0.2%');

const e = buildEdition({ inp: { rows, board: { n: 2, up: 1, dn: 0, quiet: 1, long: 1, short: 1 }, events: [{ time: '13:30', country: 'US', event: 'CPI' }], story: { thesis: { headline: 'Gold leads', say: 'Gold rallied.' }, against: 'If yields rise.', stories: [{ title: 'Gold', say: 'Gold up.', figure: '1.2%' }] } }, items, part: 'morning', date: '2026-12-10', now: Date.parse('2026-12-10T07:05:00Z'), dateOf, extras: { odds, expiries: exp } });
assert.equal(e.id, '2026-12-10-morning'); assert.equal(e.markets.length, 2); assert.equal(e.odds.length, 1); assert.ok(e.expiries); assert.equal(e.story.stories[0].text, 'Gold up.');
assert.ok(!('long' in e.board), 'the board never carries the desk long/short count');
assert.deepEqual(validEdition(e), { ok: true, id: '2026-12-10-morning' });
assert.equal(validEdition({ ...e, markets: [{ key: 'x', call: 1 }] }).ok, false, 'a call field is refused');
assert.equal(validEdition({ ...e, part: 'noon' }).ok, false);
assert.equal(buildEdition({ inp: {}, items, part: 'evening', date: '2026-12-10', extras: { expiries: exp } }).expiries, null, "the evening never prints the day's expiries after they expired");
assert.equal(buildEdition({ inp: {}, items, part: 'evening', date: '2026-12-09', extras: { expiries: exp } }).expiries.when, 'next', "the evening prints tomorrow's");
assert.equal(weekdayStep('2026-12-11', 1), '2026-12-14'); assert.equal(weekdayStep('2026-12-14', -1), '2026-12-11');
// scorecard: printed releases (priced against printed); odds: the ones still ahead
const odds2 = { events: [{ ...odds.events[0], ms: Date.parse('2026-12-09T13:30:00Z'), odds: { ...odds.events[0].odds, actual: 0.3, tail: { side: 'high', p: 0.2 } } }, odds.events[0]] };
const ed2 = buildEdition({ inp: {}, items, part: 'morning', date: '2026-12-10', dateOf, extras: { odds: odds2 } });
assert.equal(ed2.scorecard.length, 1); assert.equal(ed2.scorecard[0].actual, 0.3); assert.equal(ed2.odds.length, 1);
assert.equal(buildEdition({ inp: {}, items, part: 'evening', date: '2026-12-09', dateOf, extras: { odds: odds2 } }).odds.length, 1, "the evening's odds are tomorrow's");
assert.equal(indexEntry(e).headline, 'Gold leads', 'the story headline heads the index');
// the video is matched at read time: same part, same London day, not hidden
const vids = [{ id: 'aaaaaaaaaaa', part: 'evening', at: '2026-12-10T21:31:00Z' }, { id: 'bbbbbbbbbbb', part: 'morning', at: '2026-12-10T07:40:00Z' }];
assert.equal(videoFor(vids, '2026-12-10', 'morning').id, 'bbbbbbbbbbb'); assert.equal(videoFor(vids, '2026-12-10', 'morning', new Set(['bbbbbbbbbbb'])), null); assert.equal(videoFor(vids, '2026-12-11', 'evening'), null);
console.log('helixLetterCore: ok');

// THE DATA PAGES AND THE DESK AWARDS (2026-12-11)
{
  const C2 = await import('./helixLetterCore.js');
  const pts = n => Array.from({ length: n }, (_, i) => [`2026-0${1 + Math.floor(i / 28)}-${String(1 + (i % 28)).padStart(2, '0')}`, 1 + (i % 5) * 0.1]);
  const a = pts(70); a.push(['2026-12-10', 5]);
  const rb = C2.rangesBlock({ markets: { AAA: a, BBB: [...pts(70), ['2026-12-10', 0.5]], CCC: [...pts(70), ['2026-12-10', 1.2]], SHORT: pts(10) } }, k => k.toLowerCase());
  assert.equal(rb.rows.length, 3, 'markets with under 30 days are left out');
  assert.equal(rb.rows[0].key, 'AAA'); assert.equal(rb.rows[0].record, 'widest'); assert.equal(rb.rows[0].rank, 100); assert.equal(rb.rows[0].name, 'aaa');
  assert.equal(rb.rows[2].record, 'narrowest'); assert.ok(rb.rows[2].streak < 0, 'below the median counts as a negative streak');
  const rt = C2.ratesBlock({ ok: true, rows: [{ ccy: 'USD', short: { value: 4.5, chg20bp: 10 }, long: { value: 4.8, chg20bp: 2 } }, { ccy: 'NZD', missing: true }] });
  assert.equal(rt.rows.length, 1); assert.equal(rt.rows[0].curve, 30);
  const md = [{ key: 'A', name: 'A', oc: 2, x: 3, hi: 3, lo: 0 }, { key: 'EURDKK', name: 'Peg', oc: 0, x: 0.01, hi: 0.1, lo: -0.1 }, { key: 'C', name: 'C', oc: 0.1, x: 0.2, hi: 1.5, lo: -1.2 }];
  const aw = C2.awardsOf(md, rb, rt), by = Object.fromEntries(aw.map(x => [x.id, x]));
  assert.equal(by.main.who, 'A'); assert.equal(by.nap.who, 'C', 'a pegged market never wins the nap'); assert.match(by.nap.rule, /pegged/);
  assert.equal(by.trip.who, 'C'); assert.equal(by.wide.award, 'Record Breaker'); assert.equal(by.yield.who, 'USD 2-year');
  assert.ok(!JSON.stringify(aw).match(/\b(buy|sell|long|short)\b/i), 'awards carry no trade words');
  console.log('helixLetterCore data pages: ok');
}

// the chain block (2026-12-11)
{
  const C3 = await import('./helixLetterCore.js');
  const ed = C3.buildEdition({ inp: { chain: { holding: 20, broken: 2, brokenShort: ['Yields → dollar', 'Oil → CAD'] } }, items: [{ kind: 'bumper', seg: { id: 'x', name: 'X' } }, { kind: 'scene', text: 'A line.' }], part: 'morning', date: '2026-12-11' });
  assert.deepEqual(ed.chain, { holding: 20, broken: 2, quiet: null, links: ['Yields → dollar', 'Oil → CAD'] });
  assert.equal(C3.buildEdition({ inp: {}, items: [], part: 'morning', date: '2026-12-11' }).chain, null);
  console.log('helixLetterCore chain: ok');
}

// edition order: the evening after the morning of the same day (a plain id sort put 'evening' first)
{
  const { newestFirst } = await import('./helixLetterCore.js');
  const l = ['2026-12-10-evening', '2026-12-11-morning', '2026-12-11-evening', '2026-12-10-morning'].map(id => ({ id })).sort(newestFirst).map(x => x.id);
  if (l.join() !== '2026-12-11-evening,2026-12-11-morning,2026-12-10-evening,2026-12-10-morning') throw new Error('edition order: ' + l.join());
  console.log('helixLetterCore order: ok');
}

// the weekly issue: the video's week block and scene texts, the Weekly Editor's words, and a valid edition dated its Saturday
{
  const { buildWeeklyEdition, validEdition, editionKey } = await import('./helixLetterCore.js');
  const blk = { ok: true, from: '2026-12-07', to: '2026-12-11', label: 'WEEK TO FRI 11 DEC', moves: [{ key: 'BRENT', oc: -6.3, moveX: 1.8, usualOc: 3.5, hi: 1, lo: -7 }, { key: 'USDCAD', oc: 1.2, moveX: 2.1, usualOc: 0.6, hi: 1.4, lo: -0.1 }],
    breadth: { n: 2, up: 1, dn: 1, flat: 0 }, days: [{ date: '2026-12-11', label: 'Fri 11 Dec', key: 'BRENT', oc: -5.4, x: 2.7, headline: 'Oil sinks' }], chain: { stillBroken: ['real yields → dollar'], broke: [], days: [{ date: '2026-12-11', holding: 19, broken: 6 }] } };
  const items = [{ kind: 'open', text: 'Good morning. This is Helix.' }, { kind: 'bumper', seg: { id: 'wkmoves', name: "The Week's Moves" } }, { kind: 'scene', title: 'Moves', text: 'Brent fell 6.3 percent over the week.' }];
  const ed = { headline: 'A week of calm news and busy prices', dek: 'D.', story: { title: 'T', text: 'S.' }, layers: [{ title: 'The Fed', expected: 'E', happened: 'H', reaction: 'R', told: 'X' }], puzzle: { title: 'P', text: 'Q' }, days: [{ day: 'Fri 11 Dec', text: 'Oil fell.' }] };
  const e = buildWeeklyEdition({ blk, items, ed, sat: '2026-12-12', label: k => k });
  if (e.id !== '2026-12-12-weekly' || e.part !== 'weekly' || !validEdition(e).ok) throw new Error('weekly edition invalid');
  if (e.markets[0].key !== 'USDCAD' || e.markets[0].x !== 2.1 || e.markets[1].x !== -1.8) throw new Error('weekly markets: signed multiple of a usual week, biggest first');
  if (e.sections[0].items[0].text !== 'Brent fell 6.3% over the week.') throw new Error('chapters from the video scene texts, printed: ' + e.sections[0].items[0].text);
  if (e.editor.three[0].expected !== 'E' || e.editor.three[0].text !== 'H R' || e.story.stories[0].text !== 'Oil fell.') throw new Error('weekly editor mapping');
  if (!(editionKey('2026-12-12-weekly') > editionKey('2026-12-11-evening'))) throw new Error('weekly sorts last');
  console.log('helixLetterCore weekly: ok');
}

// the week-ahead issue (owner 2026-12-13: every video has its issue): the Sunday video's block and scene texts, the week's calendar, dated its Sunday
{
  const { buildWeekAheadEdition, validEdition, editionKey, LETTER_PARTS } = await import('./helixLetterCore.js');
  const blk = { ok: true, from: '2026-12-14', to: '2026-12-18', label: 'WEEK AHEAD · 14–18 DEC',
    events: [{ date: '2026-12-15', day: 'Tue 15 Dec', time: '13:30', ccy: 'USD', event: 'Core PPI m/m', forecast: '0.2%', previous: '0.3%', tier1: true }, { date: '2026-12-17', day: 'Thu 17 Dec', time: '12:00', ccy: 'GBP', event: 'Official Bank Rate', cb: true }],
    top: [{ day: 'Thu 17 Dec', time: '12:00', ccy: 'GBP', event: 'Official Bank Rate', cb: true }] };
  const items = [{ kind: 'open', text: 'Good evening. This is Helix, with the week ahead.' }, { kind: 'bumper', seg: { id: 'wacal', name: 'The Calendar' } }, { kind: 'scene', title: 'Calendar', text: 'Twenty releases, 2 percent of them central banks.' }];
  const e = buildWeekAheadEdition({ blk, items, sun: '2026-12-13' });
  if (!LETTER_PARTS.includes('weekahead') || e.id !== '2026-12-13-weekahead' || !validEdition(e).ok) throw new Error('week-ahead edition invalid');
  if (e.calendar.length !== 2 || e.calendar[0].time !== 'Tue 13:30' || e.calendar[0].forecast !== '0.2%') throw new Error('week calendar: day and time, consensus: ' + JSON.stringify(e.calendar[0]));
  if (e.story.stories[0].text !== 'Thu 17 Dec at 12:00 UK time: a central-bank decision.' || e.sections[0].items[0].text !== 'Twenty releases, 2% of them central banks.') throw new Error('week-ahead story and chapters');
  if (/"(call|ev|desk(?:Call|View|Bias))"\s*:/.test(JSON.stringify(e))) throw new Error('no desk call in print');
  if (!(editionKey('2026-12-13-weekahead') > editionKey('2026-12-12-weekly'))) throw new Error('the week ahead sorts after Saturday');
  console.log('helixLetterCore week ahead: ok');
}

// the friends' site proxies only the ids it knows: every Letter part must pass (13 Dec 2026: the first week-ahead link 404'd there)
{
  const { LETTER_PARTS } = await import('./helixLetterCore.js');
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../cog-standalone/server.js', import.meta.url), 'utf8');
  const m = src.match(/const LETTER_ID = \/(.+)\/;/); if (!m) throw new Error('cog-standalone/server.js LETTER_ID not found');
  const re = new RegExp(m[1]);
  for (const p of LETTER_PARTS) if (!re.test(p === 'special' ? '2026-12-13-special-1330-usd' : `2026-12-13-${p}`)) throw new Error(`the friends' site refuses ${p} issues: add it to LETTER_ID in cog-standalone/server.js`);
  console.log('helixLetterCore friends-site ids: ok');
}

{ // the week-ahead issue carries the release scenarios: cases kept apart from the lines, the caveat once, trade words dropped
  const { scenariosBlock } = await import('./helixLetterCore.js');
  const cav = 'That is the first half hour only.';
  const b = scenariosBlock({ caveat: cav, version: 'core-rs-1', rows: [
    { kind: 'data', day: 'Friday', time: '13:30', ccy: 'CAD', event: 'Employment Change', direction: { label: 'USD/CAD' },
      cases: [{ case: 'hot', n: 16, up: 4, down: 12, text: 'After a print stronger than forecast, USD/CAD fell 12 times out of 16.' }],
      lines: ['The forecast is 10K.', 'After a print stronger than forecast, USD/CAD fell 12 times out of 16.', cav, 'Go long the loonie into it.'] },
    { kind: 'cb', day: 'Thursday', time: '12:00', ccy: 'GBP', event: 'Official Bank Rate', bank: 'the Bank of England', cases: [], lines: ['Economists expect 3.75%.'] },
    { kind: 'data', lines: [] }] });
  assert.equal(b.rows.length, 2);
  assert.deepEqual(b.rows[0].lines, ['The forecast is 10K.']);
  assert.equal(b.rows[0].cases[0].up, 4); assert.equal(b.rows[0].when, 'Fri 13:30'); assert.equal(b.caveat, cav);
  assert.equal(scenariosBlock(null), null);
  assert.equal(b.rows[1].story.title, 'The thermostat', 'a central bank gets the thermostat story');
  assert.ok(b.rows[0].story.text.length > 80); assert.equal(b.rows[0].chart, null, 'no pictures without a direction');
  const withChart = scenariosBlock({ caveat: cav, rows: [{ kind: 'data', ccy: 'USD', event: 'CPI m/m', family: 'CPI', lines: ['x.'], cases: [], direction: { unit: '%', label: 'EUR/USD', from: '2024-06-12', paths: { hot: [{ t: 0, med: 0 }], cold: [] }, points: [{ d: '2025-01-01', s: 0.1, m30: -0.2 }], recent: [{ d: '2025-01-01', side: 'hot', m30: -0.2, m240: -0.1 }] } }] });
  assert.equal(withChart.rows[0].story.title, 'Marbles in the playground'); assert.equal(withChart.rows[0].chart.points.length, 1); assert.equal(withChart.rows[0].chart.recent[0].side, 'hot');
}
{ // the release special issue (owner 2026-12-13): id from the release key, ordered between the morning and the evening, the video carried, the history on its own page
  const { buildSpecialEdition, specialId, editionKey, validEdition, indexEntry } = await import('./helixLetterCore.js');
  assert.equal(specialId('2026-12-18|USD|13:30'), '2026-12-18-special-1330-usd'); assert.equal(specialId('bad'), null);
  assert.ok(editionKey('2026-12-18-morning') < editionKey('2026-12-18-special-1330-usd') && editionKey('2026-12-18-special-1330-usd') < editionKey('2026-12-18-evening'));
  const snap = { ms: Date.parse('2026-12-18T13:30:00Z'), ccy: 'USD', prints: [{ event: 'Non-Farm Employment Change', actual: '120K', forecast: '55K', previous: '64K' }],
    printLine: 'Payrolls came in at 120 thousand against 55 thousand forecast.', order: ['USDJPY', 'GOLD'], markets: { USDJPY: { m30: 0.31 }, GOLD: { m30: -0.4 } },
    lines: { USDJPY: 'In the first five minutes dollar yen rose 0.3 percent.', GOLD: 'Gold fell 0.4 percent. The desk is long gold.' } };
  const sc = { kind: 'data', ccy: 'USD', event: 'Non-Farm Employment Change', lines: ['Since 2016, it has come in above forecast 60 times.', 'After a print stronger than forecast, USD/JPY rose in the first 30 minutes 11 times out of 16.', 'CAV'], cases: [{ case: 'hot', n: 16, up: 11, down: 5, text: 'After a print stronger than forecast, USD/JPY rose in the first 30 minutes 11 times out of 16.' }] };
  const e = buildSpecialEdition({ snap, sc, caveat: 'CAV', releaseKey: '2026-12-18|USD|13:30', video: { id: 'abcdefghijk', title: 'Payrolls special', seconds: 240 } });
  assert.equal(e.id, '2026-12-18-special-1330-usd'); assert.equal(e.part, 'special'); assert.equal(e.video.id, 'abcdefghijk');
  assert.ok(validEdition(e).ok); assert.equal(validEdition(e).id, e.id); assert.equal(indexEntry(e).id, e.id);
  assert.deepEqual(e.sections.map(x => x.id), ['print', 'reaction'], 'the history is on the Above or Below page, not repeated');
  assert.ok(!JSON.stringify(e).includes('desk is long'), 'a desk call never reaches the page');
  assert.equal(e.scenarios.rows[0].cases[0].up, 11); assert.equal(e.calendar[0].actual, '120K');
  assert.ok(!validEdition({ ...e, id: '2026-12-18-special' }).ok);
  assert.equal(buildSpecialEdition({ snap, releaseKey: 'x' }), null);
}
console.log('scenarios block ok');

// THE PLUMBING READ on the Letter's plumbing page (2026-12-19): the five steps ride with the gauges; no read, no block; a failed read is dropped
{
  const { plumbingBlock, plumbingReadBlock } = await import('./helixLetterCore.js');
  const fr = { ok: true, plumbing: { asOf: '2026-12-18', comparedWith: '2026-12-11', line: 'Plumbing: reserves flat; Fed adding.', evidence: 'Description only.', steps: [
    { id: 'amount', n: 1, question: 'How much cash is there?', state: 'flat', prev: 'flat', changed: false, text: 'Bank reserves $3.00tn.', teach: 't' },
    { id: 'through', n: 3, question: 'Is the cash getting through?', state: 'at the floor', prev: 'firm', changed: true, text: 'SOFR minus IORB +2bp.', teach: 't' }] } };
  const b = plumbingBlock({ asOf: '2026-12-18', items: [{ id: 'rrp', label: 'Reverse repo', unit: '$bn', value: 0.5 }] }, fr);
  assert.equal(b.items.length, 1); assert.equal(b.read.steps.length, 2); assert.equal(b.read.steps[1].prev, 'firm'); assert.equal(b.read.steps[1].changed, true);
  assert.equal(plumbingBlock(null, fr).read.comparedWith, '2026-12-11');        // the steps alone still make a page
  assert.equal(plumbingBlock({ items: [{ id: 'rrp', value: 0.5 }] }, null).read, null);
  assert.equal(plumbingReadBlock({ ok: false, plumbing: fr.plumbing }), null);
  assert.equal(plumbingBlock(null, null), null);
}
console.log('plumbing read block ok');
