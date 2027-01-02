// node --test js/terminal/monitorCore.test.mjs: the Monitor's pure rules (list cleaning, change, age, next release, rows, sort, export table).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanItems, sanitizeStore, lastAndChange, ageOf, nextEventFor, deskCallOf, planDistance, impactOk, buildRows, sortRows, rowsToTable, fmtPrice, fmtPct, COLUMNS, inWords, eventCcys, STARTERS, isKnown } from './monitorCore.js';

test('starters are all known markets; cleanItems keeps known, upper-cased, de-duplicated', () => {
  for (const s of STARTERS) assert.ok(s.items.every(isKnown), s.name);
  assert.deepEqual(cleanItems(['eurusd', ' nq ', 'EURUSD', 'zzz', '']).items, ['EURUSD', 'NQ']);
  assert.deepEqual(cleanItems(['eurusd', 'zzz']).dropped, ['ZZZ']);
  assert.deepEqual(cleanItems('nope').items, []);
});
test('sanitizeStore drops bad names, starter names, empty lists and repeats', () => {
  const r = sanitizeStore({ lists: [{ name: 'A', items: ['NQ'] }, { name: 'a', items: ['GOLD'] }, { name: 'FX majors', items: ['NQ'] }, { name: 'E', items: ['zzz'] }, { name: '', items: ['NQ'] }] });
  assert.deepEqual(r.lists.map(l => l.name), ['A']);
});
test('change is against the close 24h before the latest bar; a forming last bar is used as the last price', () => {
  const bars = [{ time: 0, close: 100 }, { time: 43200, close: 101 }, { time: 86400, close: 102 }, { time: 90000, close: 105, forming: true }];
  const r = lastAndChange(bars);
  assert.equal(r.last, 105); assert.equal(r.at, 90000 * 1000);
  assert.ok(Math.abs(r.chgPct - 5) < 1e-9, 'reference = last bar at or before last.time - 86400 (the time-0 bar, 100)');
  assert.equal(lastAndChange([]).last, null);
  assert.equal(lastAndChange([{ time: 5, close: 1 }]).chgPct, null, 'no bar 24h back = no change, not zero');
});
test('age states: shut when closed, fresh under 10 minutes, amber under an hour, red after', () => {
  const now = 1e12;
  assert.equal(ageOf(now - 5 * 6e4, now, false).state, 'fresh');
  assert.equal(ageOf(now - 30 * 6e4, now, false).state, 'amber');
  assert.equal(ageOf(now - 120 * 6e4, now, false).state, 'red');
  assert.equal(ageOf(now - 120 * 6e4, now, true).state, 'shut');
  assert.equal(ageOf(null, now, false).state, 'none');
});
test('next release: both legs of a pair, USD for indices, high impact only, past ones skipped', () => {
  const now = Date.parse('2026-11-16T09:00:00Z');
  const ev = [{ country: 'JP', event: 'BoJ minutes', impact: 'High', ms: now + 36e5 }, { country: 'US', event: 'CPI', impact: 'High', ms: now + 5 * 36e5 }, { country: 'GB', event: 'GDP', impact: 'Low', ms: now + 60000 }, { country: 'GB', event: 'old', impact: 'High', ms: now - 36e5 }];
  assert.equal(nextEventFor('USDJPY', ev, now).label, 'BoJ minutes');
  assert.equal(nextEventFor('NQ', ev, now).label, 'CPI');
  assert.equal(nextEventFor('GBPAUD', ev, now), null);
  assert.deepEqual(eventCcys('EURUSD'), ['EUR', 'USD']); assert.deepEqual(eventCcys('GOLD'), ['USD']); assert.deepEqual(eventCcys('DE30'), ['EUR']); assert.deepEqual(eventCcys('UK100'), ['GBP']);
  assert.equal(inWords(now + 90 * 6e4, now), 'in 1h 30m'); assert.equal(inWords(now + (4 * 1440 + 17 * 60 + 40) * 6e4, now), 'in 4d 17h'); assert.equal(inWords(now + 10 * 6e4, now), 'in 10m');
});
test('the desk call is the book\'s own card (review 2026-11-27: USDCAD read "Two-way" while the book was B+ long)', () => {
  assert.deepEqual(deskCallOf({ rating: 'LONG', conviction: 'B+', size: 1 }), { word: 'Long', grade: 'B+', size: 1, sign: 1 });
  assert.deepEqual(deskCallOf({ rating: 'FLAT', conviction: 'C', size: 0 }), { word: 'Flat', grade: 'C', size: null, sign: 0 });
  assert.equal(deskCallOf(undefined), null, 'no card (NZDUSD on 27 Nov): no call, not a guess');
});
test('distance to entry and invalidation in u, from the plan check (the live USDCAD card of 27 Nov)', () => {
  const card = { rating: 'LONG', size: 1, planCheck: { ok: true, zone: [1.42255, 1.42416], invalid: 1.41837, u: 0.002635 } };
  const d = planDistance(card, 1.42680);
  assert.equal(d.entry.side, 'above'); assert.ok(Math.abs(d.entry.u - (1.4268 - 1.42416) / 0.002635) < 1e-9);
  assert.ok(Math.abs(d.invalid - (1.4268 - 1.41837) / 0.002635) < 1e-9);
  assert.equal(planDistance(card, 1.4230).entry.side, 'in');
  assert.ok(planDistance(card, 1.4180).invalid <= 0, 'through the invalidation');
  const short = { rating: 'SHORT', size: 0.3, planCheck: { ok: false, zone: [3594.87, 3613.2], invalid: 3613.2, u: 43.9 } };
  assert.ok(planDistance(short, 3650).invalid < 0); assert.equal(planDistance(short, 3650).ok, false);
  assert.equal(planDistance({ rating: 'FLAT' }, 1), null);
});
test('the release filter: headline releases skip regional and minor prints rated high', () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  const ev = [{ country: 'JP', event: 'Large Scale Retail Sales YoY', impact: 'High', ms: now + 36e5 }, { country: 'DE', event: 'Bavaria CPI', impact: 'High', ms: now + 2 * 36e5 },
    { country: 'US', event: 'ISM Manufacturing PMI', impact: 'High', ms: now + 3 * 36e5 }, { country: 'US', event: 'Construction Spending', impact: 'Medium', ms: now + 60000 }];
  assert.equal(nextEventFor('USDJPY', ev, now, 'high').label, 'Large Scale Retail Sales YoY');
  assert.equal(nextEventFor('USDJPY', ev, now, 'headline').label, 'ISM Manufacturing PMI');
  assert.equal(nextEventFor('EURUSD', ev, now, 'headline').label, 'ISM Manufacturing PMI');
  assert.equal(nextEventFor('NQ', ev, now, 'medium').label, 'Construction Spending');
  assert.equal(impactOk({ event: 'CPI', impact: 'Low' }, 'headline'), false);
});
const bars = t => ({ bars: [{ time: 0, close: 1.1 }, { time: 86400, close: 1.11 }], asOf: t });
test('buildRows joins the sources, shows nothing invented for a market a source does not cover', () => {
  const now = 86400 * 1000 + 5 * 6e4;
  const vc = { tiles: [{ sym: 'EURUSD', ratio: 1.2, tag: 'continue', clock: { mode: 'live', used: 0.73 } }] };
  // RANGE USED is the core's number (/api/core/range-used, 2026-12-22): while the market trades the row reads the core's row, the same number as the cards;
  // the vol clock's own live figure (0.73 here, another read of it) is never used, so two numbers cannot sit side by side
  const ru = { markets: { EURUSD: { used: 0.79, forecastDate: '2026-12-22', basis: 'hl_p50' }, GBPUSD: { used: null, why: 'the forecast does not cover this market' } } };
  const rows = buildRows({ items: ['EURUSD', 'GBPUSD'], bars: { EURUSD: bars(now), GBPUSD: bars(now) }, vc, ru, global: { cards: {} }, events: [], now, closed: false });
  assert.equal(rows[0].used, 0.79); assert.equal(rows[0].usedMode, 'live'); assert.deepEqual(rows[0].usedOf, { forecastDate: '2026-12-22', basis: 'hl_p50' });
  assert.equal(rows[0].ratio, 1.2); assert.equal(rows[0].tag, 'continue');
  assert.equal(rows[1].used, null); assert.equal(rows[1].ratio, null); assert.match(rows[1].why.used, /does not cover/);
  // no core rows: no figure (the vol clock's live number is not a fallback)
  assert.equal(buildRows({ items: ['EURUSD'], bars: { EURUSD: bars(now) }, vc, now, closed: false })[0].used, null);
  // shut market: the core's own row for the last session, marked as the last one, so Monitor and Pair say one figure (1 Jan 2027: 175% here, 147% there); the vol clock only where the core holds none
  const shut = buildRows({ items: ['EURUSD'], bars: { EURUSD: bars(now) }, vc: { tiles: [{ sym: 'EURUSD', ratio: 1.2, clock: { mode: 'last', used: 1.12, date: '2026-12-18' } }] }, ru, now, closed: true })[0];
  assert.equal(shut.used, 0.79); assert.equal(shut.usedMode, 'last'); assert.equal(shut.usedOf.forecastDate, '2026-12-22');
  const alone = buildRows({ items: ['EURUSD'], bars: { EURUSD: bars(now) }, vc: { tiles: [{ sym: 'EURUSD', ratio: 1.2, clock: { mode: 'last', used: 1.12, date: '2026-12-18' } }] }, now, closed: true })[0]; assert.equal(alone.used, 1.12); assert.equal(alone.usedOf.forecastDate, '2026-12-18');
  // the core's route did not answer: the live layer's copy of the same figure, never the older definition
  const down = buildRows({ items: ['EURUSD'], bars: { EURUSD: bars(now) }, vc: { tiles: [{ sym: 'EURUSD', ratio: 1.2, clock: { mode: 'last', used: 1.75, date: '2026-12-18' } }] }, live: { EURUSD: { last: 1.05, rangeUsed: 1.47, rangeUsedOf: { forecastDate: '2026-12-31', basis: 'qlike' } } }, now, closed: true })[0]; assert.equal(down.used, 1.47); assert.equal(down.usedOf.forecastDate, '2026-12-31');
  assert.ok(rows[0].chgPct > 0.9 && rows[0].chgPct < 0.92);
  assert.equal(buildRows({ items: ['NQ'], now: 1 })[0].last, null, 'no bars = no price');
});
test('sort puts empty values last in both directions and sorts text and numbers', () => {
  const rows = [{ inst: 'B', chgPct: 1, last: 2, used: null, ratio: null, age: { min: 3 } }, { inst: 'A', chgPct: -1, last: 1, used: 0.5, ratio: 1, age: { min: 1 } }, { inst: 'C', chgPct: null, last: 3, used: 0.9, ratio: 2, age: { min: 2 } }];
  assert.deepEqual(sortRows(rows, 'chg', 1).map(r => r.inst), ['A', 'B', 'C']);
  assert.deepEqual(sortRows(rows, 'chg', -1).map(r => r.inst), ['B', 'A', 'C']);
  assert.deepEqual(sortRows(rows, 'used', -1).map(r => r.inst), ['C', 'A', 'B']);
  assert.deepEqual(sortRows(rows, 'inst', 1).map(r => r.inst), ['A', 'B', 'C']);
  assert.equal(sortRows(rows, 'nope', 1).length, 3);
});
test('formatting and the export table carry the same columns as the screen', () => {
  assert.equal(fmtPrice(1.10216), '1.10216'); assert.equal(fmtPrice(25123.45), '25,123.5'); assert.equal(fmtPrice(null), '–');
  assert.equal(fmtPct(0.456), '+0.46%'); assert.equal(fmtPct(-1), '−1.00%');
  const rows = buildRows({ items: ['EURUSD'], bars: { EURUSD: bars(0) }, now: 86400000, closed: true });
  const t = rowsToTable(rows);
  assert.equal(t.head.length, COLUMNS.length); assert.equal(t.body[0].length, COLUMNS.length);
  // 2026-12-29: today's move from 00:00 London (the cards' figure) leads, and the 24-hour change says what it is
  const live = buildRows({ items: ['EURUSD'], bars: { EURUSD: bars(0) }, live: { EURUSD: { chgPct: -0.437, nowU: -2.24 } }, now: 86400000 }), tl = rowsToTable(live);
  assert.equal(tl.body[0][tl.head.indexOf('Since 00:00 London')], '−0.44% (−2.2u)'); assert.ok(tl.head.includes('Past 24h')); assert.equal(live[0].dayPct, -0.437);
  assert.equal(buildRows({ items: ['UK100'], bars: { UK100: { bars: [{ time: 86400 * 4, close: 5 }] } }, now: 86400000 * 4 })[0].why.chg, 'shut 24h ago');
});
test('every column has help words (the header tooltips and the command line read them)', () => { for (const c of COLUMNS) assert.ok(c.label && c.help.length > 20, c.id); });
test('one read per row: the price, the move, the 24-hour change and the age come from the live read (2026-12-30)', () => {
  const now = 1_800_000_000_000, sec = now / 1000, b = { bars: [{ time: sec - 90000, close: 1 }, { time: sec - 1800, close: 1.05, forming: true }], asOf: now - 4 * 60000 };
  const r = buildRows({ items: ['EURUSD'], bars: { EURUSD: b }, live: { EURUSD: { last: 1.1, at: now - 20000, chgPct: 0.4, nowU: 1 } }, now })[0];
  assert.equal(r.last, 1.1); assert.ok(Math.abs(r.chgPct - 10) < 1e-9); assert.equal(r.dayPct, 0.4); assert.equal(r.age.text, 'now');
  const bare = buildRows({ items: ['EURUSD'], bars: { EURUSD: b }, now })[0]; assert.equal(bare.last, 1.05); assert.ok(Math.abs(bare.chgPct - 5) < 1e-9);
});
{ // while shut, the finished session's own low is the nearest level below (2 Jan 2027: 1.05366 was missing between EUR/USD and its put wall)
  const { withSession } = await import('./monitorCore.js'), { nearestLevels } = await import('./cardTidy.js'), A = (await import('node:assert/strict')).default;
  const n = nearestLevels(withSession([{ price: 1.063, labels: ["yesterday's high"], kinds: ['ref'] }, { price: 1.0517, labels: ['Put wall'], kinds: ['oi'] }], { hi: 1.06109, lo: 1.05366 }, 'Thursday'), 1.05402);
  A.equal(n.below.labels[0], "Thursday's low"); A.equal(n.above.labels[0], "Thursday's high");
}
