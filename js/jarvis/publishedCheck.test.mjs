// node --test js/jarvis/publishedCheck.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPage, checkReaders, missingIssue, toTell, readerParts } from './publishedCheck.js';

const held = { series: { vix: { points: [['2026-12-22', 17.35], ['2026-12-23', 15.68], ['2026-12-24', 14]] } } };
const issue = (lastDate, last, more = {}) => ({ id: '2026-12-24-morning', date: '2026-12-24', editor: { headline: 'A quiet day', chapters: { pos: { title: 'Calm', text: 'Quiet.' } } },
  sections: [{ id: 'pos', items: [{ id: 'a', text: 'Old words of 2026-12-22.', figure: { label: 'closes of 23 December' } }] }], charts: { series: { vix: { name: 'VIX', last, lastDate } } }, ...more });

test('the 24 December fault: a chart a day behind its caption is found, and an up-to-date one passes', () => {
  const bad = checkPage(issue('2026-12-22', 17.35), { held }); assert.deepEqual(bad.map(x => x.id), ['chart:vix']); assert.match(bad[0].text, /17\.35 .*15\.68/);
  assert.deepEqual(checkPage(issue('2026-12-23', 15.68), { held }), []);
  assert.deepEqual(checkPage(issue('2026-12-23', 15.68), {}), [], 'no core reading: nothing is claimed');
});
test('the reader sees the Editor\'s chapter, not the plain text under it; a plain issue and a raw date are faults', () => {
  assert.ok(!readerParts(issue('2026-12-23', 15.68)).some(p => /Old words/.test(p[1])));
  const plain = checkPage(issue('2026-12-23', 15.68, { editor: null }), { held }).map(x => x.id); assert.deepEqual(plain, ['plain', 'date:scene pos']);
});
test('a route behind the core, or with another figure for the same day, is found; one ahead or within rounding is not', () => {
  const core = { vix: { date: '2026-12-23', value: 15.68 } }, f = v => checkReaders(core, { '/api/x': { vix: v, other: { date: '2020-01-01', value: 1 } } }).map(x => x.id);
  assert.deepEqual(f({ date: '2026-12-22', value: 17.35 }), ['behind:/api/x:vix']); assert.deepEqual(f({ date: '2026-12-23', value: 17.35 }), ['differs:/api/x:vix']);
  assert.deepEqual(f({ date: '2026-12-23', value: 15.67 }), []); assert.deepEqual(f({ date: '2026-12-24', value: 14 }), []); assert.deepEqual(f(null), []);
});
test('a missing issue: late on a weekday only', () => {
  const at = (h, m, dow = 4) => missingIssue(['2026-12-23-evening'], { date: '2026-12-24', min: h * 60 + m, dow })?.id ?? null;
  assert.equal(at(8, 30), null); assert.equal(at(9, 0), 'missing:2026-12-24-morning'); assert.equal(at(21, 30), null); assert.equal(at(22, 20), 'missing:2026-12-24-evening'); assert.equal(at(9, 0, 6), null);
});
test('a page fault is told at once and once; a route only when it has been behind for hours', () => {
  const page = [{ id: 'chart:vix', text: 't' }], readers = [{ id: 'behind:/api/x:vix', text: 'r' }], H = 3600e3, at = (now, prev, r = readers) => toTell({ page, readers: r, day: 'd1', scope: 'p1', now }, prev);
  const a = at(0); assert.deepEqual(a.due.map(x => x.id), ['p1:chart:vix']); const b = at(2 * H, a.next); assert.deepEqual(b.due, []);
  const c = at(8 * H, b.next); assert.deepEqual(c.due.map(x => x.id), ['behind:/api/x:vix']); assert.deepEqual(at(9 * H, c.next).due, []);
  assert.deepEqual(at(8 * H, at(4 * H, b.next, []).next).due, [], 'it caught up in between: the clock starts again');
});

test('a weekly reader (the week map): held against the core as of its Friday, never against the week still running; behind only a full week on', async () => {
  const { checkWeekly } = await import('./publishedCheck.js');
  const points = { vix: [['2026-12-23', 15.68], ['2026-12-24', 14.82], ['2026-12-28', 16.4]], tips: [['2026-12-24', 2.87]], us10y: [['2026-12-24', 5.04], ['2026-12-28', 5.1]] }, keys = ['vix', 'tips', 'us10y'];
  const f = s => checkWeekly(s, points, keys).map(x => x.id);
  assert.deepEqual(f({ vix: { latest: { date: '2026-12-25', value: 14.82 } }, real: { latest: { date: '2026-12-25', value: 2.87 } }, dxy: { latest: { date: '2026-12-25', value: 125 } } }), [], "Monday's print is not the map's to hold yet");
  assert.deepEqual(f({ vix: { latest: { date: '2026-12-25', value: 15.68 } } }), ['differs:/api/weekmap:vix'], 'the Friday figure is not the last print before it');
  assert.deepEqual(f({ us10y: { latest: { date: '2026-12-18', value: 4.98 } } }), ['behind:/api/weekmap:us10y']);
  assert.match(checkWeekly({ vix: { latest: { date: '2026-12-25', value: 15.68 } } }, points, keys)[0].text, /serves vix 15\.68 for the week of 2026-12-25; the core holds 14\.82 of 2026-12-24/);
  assert.deepEqual(checkWeekly(null, points, keys), []); assert.deepEqual(f({ vix: { latest: { date: '2026-12-25', value: 1 } } , x: null }).length, 1);
});

test('checkSame: one quantity served by several routes must agree on day and value; checkRules reports a broken rule', async () => {
  const { checkSame, checkRules } = await import('./publishedCheck.js');
  const g = (items, o = {}) => [{ key: 'move', label: 'The MOVE index', tol: 0.05, ...o, items }];
  assert.deepEqual(checkSame(g([{ route: '/a', value: 89.19, date: '2026-12-28' }, { route: '/b', value: 89.2, date: '2026-12-28' }])), []);
  assert.match(checkSame(g([{ route: '/a', value: 89.68, date: '2026-12-28' }, { route: '/b', value: 82.73, date: '2026-12-24' }]))[0].id, /^dates:move$/);
  const d = checkSame(g([{ route: '/a', value: 89.68, date: '2026-12-28' }, { route: '/b', value: 89.19, date: '2026-12-28' }]))[0];
  assert.equal(d.id, 'differs:move'); assert.match(d.text, /\/a 89\.68 of 2026-12-28; \/b 89\.19/);
  assert.deepEqual(checkSame(g([{ route: '/a', value: 3787.19 }, { route: '/b', value: 3787.49 }], { pctTol: 0.0005 })), [], 'a share-of-value tolerance for prices');
  assert.equal(checkSame(g([{ route: '/a', value: 3787.19 }, { route: '/b', value: 3597.5 }], { pctTol: 0.0005 })).length, 1);
  assert.deepEqual(checkSame(g([{ route: '/a', value: 1 }, { route: '/b', value: null }])), [], 'a route with no value is not compared');
  assert.deepEqual(checkRules([{ id: 'x', ok: true, text: 't' }, { id: 'y', ok: null, text: 'u' }, { id: 'z', ok: false, text: 'broken' }]), [{ id: 'rule:z', text: 'broken' }]);
});

test('currencyGroups: a country figure served by two routes is compared for the same period only; tone by meeting, the 12-month path by pricing pull', async () => {
  const { currencyGroups, checkSame } = await import('./publishedCheck.js');
  const at = '2026-12-29T07:30:04.000Z', mk = (bp, y, tone) => currencyGroups({
    cpi: { byCcy: { CHF: { dims: { headlineLevel: { latestYoy: 1.48, latestDate: '2026-11-01' } } }, GBP: { dims: { headlineLevel: { latestYoy: 3.6, latestDate: '2026-12-16' } } } } },
    levels: { data: { ccys: { CHF: { cpiHeadline: { value: y, date: '2026-11-01' } }, GBP: { cpiHeadline: { value: 3.8, date: '2026-10-01' } } } } },
    tone: { banks: [{ ccy: 'CAD', read: { score: 0.45, date: '2026-12-09' } }] }, scorecard: { cbSentiment: { CAD: { score: tone, meetingDate: '2026-12-09' } } },
    priced: { rows: [{ ccy: 'AUD', market: { m12: { bp: -46.5, date: '2027-12-14' }, source: { asOf: at } } }] }, pricing: { data: { banks: [{ ccy: 'AUD', m12: { bp, date: '2027-12-14' }, source: { asOf: '2026-12-29T07:30:04Z' } }] } } });
  const ok = mk(-46.5, 1.48, 0.45); assert.deepEqual(ok.map(g => g.key).sort(), ['cpi:CHF', 'path12:AUD', 'tone:CAD'], 'the UK figures are for different periods, so they are not compared'); assert.deepEqual(checkSame(ok), []);
  assert.deepEqual(checkSame(mk(-40, 1.4, 0.6)).map(f => f.id).sort(), ['differs:cpi:CHF', 'differs:path12:AUD', 'differs:tone:CAD']);
  assert.deepEqual(currencyGroups(), []);
});

test('the calendar against itself: one row a release, one number a print', async () => {
  const { calendarChecks, checkSame } = await import('./publishedCheck.js'), ms = Date.UTC(2026, 11, 27, 23, 50), now = ms + 864e5;
  const row = (event, status, more = {}) => ({ key: `JP|${event.toLowerCase()}|${ms / 6e4}`, country: 'JP', event, kind: 'release', impact: 'low', ms, status, prev: '1.7%', ...more });
  const run = rows => calendarChecks({ cal: { rows }, now }).rules[0].ok;
  assert.equal(run([row('Retail Sales y/y', 'awaiting'), row('Retail Sales', 'released', { actual: '2.2%' })]), false, 'the 29 December fault');
  assert.equal(run([row('CPI m/m', 'released', { actual: '0.1%' }), row('CPI y/y', 'awaiting')]), true, 'two measures of one release are two rows');
  const k = row('Retail Sales', 'released', { actual: '2.2%' }), log = [{ ...k, surprise: { diff: 0.3 } }];
  assert.deepEqual(checkSame(calendarChecks({ cal: { rows: [k] }, surprises: log, reactions: [{ ...k, surprise: { diff: 0.3, actual: '2.2%' } }], now }).same), []);
  assert.equal(checkSame(calendarChecks({ cal: { rows: [k] }, surprises: log, reactions: [{ ...k, surprise: { diff: -0.3, actual: '2.2%' } }], now }).same).length, 1);
});
