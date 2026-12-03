import assert from 'node:assert/strict';
import { parseForexFactory, parseNasdaq, upcoming, printed, calendarHealth, num,
         FAMILIES, familyOf, annotate, watchKeys, surpriseWords, etClockToUtcMs } from './calendarFeed.js';

let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const NOW = Date.UTC(2026, 8, 23, 12, 0);

t('ForexFactory rows keep their impact rating, which is the only reason to use it', () => {
  const rows = parseForexFactory([
    { title: 'Employment Change', country: 'AUD', date: '2026-09-24T01:30:00+00:00', impact: 'High', forecast: '20K', previous: '15K' },
    { title: 'Flash PMI', country: 'EUR', date: '2026-09-24T08:00:00+00:00', impact: 'Medium' },
    { title: 'Bank Holiday', country: 'JPY', date: '2026-09-25T00:00:00+00:00', impact: 'Holiday' },
  ]);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].rank, 3); assert.equal(rows[1].rank, 2); assert.equal(rows[2].rank, 0);
  assert.equal(rows[0].ccy, 'AUD');
  assert.equal(rows[0].forecast, '20K');
});

t('a row with an unreadable date is dropped, not defaulted to now', () => {
  const rows = parseForexFactory([
    { title: 'Good', country: 'USD', date: '2026-09-24T12:00:00+00:00', impact: 'High' },
    { title: 'Bad', country: 'USD', date: 'sometime tuesday', impact: 'High' },
    { title: 'Missing', country: 'USD', impact: 'High' },
  ]);
  assert.deepEqual(rows.map(r => r.event), ['Good'],
    'a release at the wrong time is worse than a missing one, because it gets trusted');
});

t('Nasdaq rows carry actual vs consensus, and the surprise is their difference', () => {
  const rows = parseNasdaq({ data: { rows: [
    { gmt: '01:00', country: 'Singapore', eventName: 'Core CPI', actual: '2.20%', consensus: '2.00%', previous: '1.90%' },
    { gmt: '13:30', country: 'United States', eventName: 'Jobless Claims', actual: '206K', consensus: '210K', previous: '203K' },
  ] } }, '2026-09-24');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].actual, 2.2); assert.equal(rows[0].consensus, 2.0);
  assert.ok(Math.abs(rows[0].surprise - 0.2) < 1e-9);
  // 206K is not a bare number: it is left unscored rather than mangled into 206
  assert.equal(rows[1].actual, null);
  assert.equal(rows[1].surprise, null);
  assert.equal(rows[1].raw.actual, '206K', 'but the raw string is kept for display');
});

t('the Nasdaq list for date D is New York date D-1 (live feed, 2026-10-16)', () => {
  const rows = parseNasdaq({ data: { rows: [
    { gmt: '06:00', country: 'United States', eventName: 'NFIB Small Business Optimism', actual: '97.9' },   // a Tuesday release
    { gmt: '21:30', country: 'Australia', eventName: 'Employment Change', actual: '20K' },
  ] } }, '2026-10-14');
  assert.equal(new Date(rows[0].ms).toISOString(), '2026-10-13T10:00:00.000Z');   // Tue 06:00 New York (EDT)
  assert.equal(new Date(rows[1].ms).toISOString(), '2026-10-14T01:30:00.000Z');   // overnight print still on D
});

t('numbers parse with their unit, and anything ambiguous returns null', () => {
  assert.equal(num('2.20%'), 2.2); assert.equal(num('-0.20%'), -0.2);
  assert.equal(num('55.7'), 55.7); assert.equal(num('1,234'), 1234);
  for (const bad of ['', null, undefined, '206K', '1.2-3.4', 'n/a', '—']) assert.equal(num(bad), null, `${bad} should not parse`);
});

t('upcoming keeps high impact only, drops the past, and groups by day', () => {
  const ff = parseForexFactory([
    { title: 'Past', country: 'USD', date: '2026-09-20T12:00:00+00:00', impact: 'High' },
    { title: 'Soon', country: 'CHF', date: '2026-09-24T07:30:00+00:00', impact: 'High' },
    { title: 'Soon', country: 'CHF', date: '2026-09-24T07:30:00+00:00', impact: 'High' },   // the feed does this
    { title: 'Low impact', country: 'EUR', date: '2026-09-24T09:00:00+00:00', impact: 'Low' },
    { title: 'Later', country: 'USD', date: '2026-09-28T12:30:00+00:00', impact: 'High' },
    { title: 'Too far', country: 'USD', date: '2026-11-01T12:30:00+00:00', impact: 'High' },
  ]);
  const days = upcoming(ff, NOW, { days: 7, minRank: 3 });
  assert.deepEqual(days.map(d => d.date), ['2026-09-24', '2026-09-28']);
  assert.equal(days[0].n, 1, 'the duplicate is collapsed');
  assert.equal(days[0].imminent, true);
  assert.equal(days[1].imminent, false);
});

t('printed ranks by the size of the surprise, and keeps the unscored', () => {
  const rows = parseNasdaq({ data: { rows: [
    { gmt: '09:00', country: 'US', eventName: 'Small miss', actual: '1.1', consensus: '1.0' },
    { gmt: '10:00', country: 'US', eventName: 'Big miss', actual: '3.0', consensus: '1.0' },
    { gmt: '11:00', country: 'US', eventName: 'No consensus', actual: '5.0', consensus: '' },
    { gmt: '12:00', country: 'US', eventName: 'Not out yet', actual: '', consensus: '2.0' },
  ] } }, '2026-09-23');
  const p = printed(rows);
  assert.equal(p.n, 3, 'only released rows count');
  assert.equal(p.scored, 2);
  assert.deepEqual(p.rows.map(r => r.event), ['Big miss', 'Small miss', 'No consensus'],
    'biggest surprise first, unscored last rather than dropped');
});

t('both feeds silent is BAD, and says UNKNOWN rather than clear', () => {
  assert.equal(calendarHealth(null, null).state, 'bad');
  assert.match(calendarHealth(null, null).detail, /UNKNOWN, not clear/);
  assert.equal(calendarHealth([], []).state, 'bad');
  assert.match(calendarHealth([], []).detail, /UNKNOWN, not clear/);
  // one working is a warning, both working is fine
  assert.equal(calendarHealth([{}], []).state, 'warn');
  assert.equal(calendarHealth([], [{}]).state, 'warn');
  assert.equal(calendarHealth([{}, {}], [{}]).state, 'ok');
});

t('garbage in never throws', () => {
  for (const bad of [null, undefined, {}, 'nope', 42]) {
    assert.doesNotThrow(() => parseForexFactory(bad));
    assert.doesNotThrow(() => parseNasdaq(bad, '2026-09-23'));
    assert.doesNotThrow(() => upcoming(bad, NOW));
    assert.doesNotThrow(() => printed(bad));
  }
  assert.deepEqual(parseForexFactory(null), []);
  assert.deepEqual(parseNasdaq(null, null), []);
});

// ── What to watch when it prints ─────────────────────────────────────────────
t('a release maps onto the tiles that carry it, with the mechanism named', () => {
  const f = familyOf('US CPI y/y');
  assert.equal(f.family, 'CPI');
  assert.ok(f.keys.includes('bei') && f.keys.includes('tips'), 'inflation lands on both halves of a yield');
  assert.ok(f.why.length > 40, 'the mechanism is named, not just the tiles');
  assert.equal(familyOf('Non-Farm Employment Change').family, 'Payrolls');
  assert.equal(familyOf('Unemployment Rate').family, 'Payrolls');
  assert.equal(familyOf('SNB Monetary Policy Assessment').family, 'Central bank');
  assert.equal(familyOf('BOE Gov Bailey Speaks').family, 'Speech');
  assert.equal(familyOf('Richmond Manufacturing Index').family, 'Growth');
  assert.equal(familyOf('Crude Oil Inventories').family, 'Energy');
  assert.equal(familyOf('Building Permits').family, 'Housing');
});

t('nothing here says which way anything goes', () => {
  const txt = JSON.stringify(FAMILIES.map(f => [f.family, f.why, f.keys]));
  assert.doesNotMatch(txt, /\b(will (rise|fall)|expect .* to (rise|fall)|bullish|bearish|buy|sell)\b/i);
});

t('a release the map does not know is kept, not dropped', () => {
  assert.equal(familyOf('Leading Indicators'), null);
  const rows = annotate([{ event: 'US CPI m/m' }, { event: 'Leading Indicators' }]);
  assert.equal(rows.length, 2, 'the unmatched release still happens, so it is still shown');
  assert.equal(rows[1].family, null);
  assert.deepEqual(rows[1].keys, []);
  assert.equal(rows[1].why, null);
  assert.equal(annotate(null).length, 0);
  assert.equal(annotate('nope').length, 0);
});

t('annotate does not mutate the feed it is given', () => {
  const src = [{ event: 'US CPI m/m' }];
  annotate(src);
  assert.equal('family' in src[0], false, 'two panels must be able to annotate the same feed');
});

t('the week points at the tiles its releases actually land on', () => {
  const groups = [
    { date: '2026-09-24', events: [{ event: 'CPI y/y' }, { event: 'Core CPI m/m' }] },
    { date: '2026-09-25', events: [{ event: 'BOE Gov Bailey Speaks' }] },
  ];
  const w = watchKeys(groups, { limit: 3 });
  // the front end is cited by BOTH the inflation prints and the speech, so it tops the
  // list on 3 — which is the honest answer: it is the tile most of the week lands on
  assert.equal(w[0].key, 'us2y');
  assert.equal(w[0].count, 3);
  assert.equal(w.find(x => x.key === 'bei').count, 2, 'and breakevens carry both CPI prints');
  assert.equal(w.length, 3, 'the limit is respected');
  assert.equal(watchKeys([]).length, 0);
  assert.equal(watchKeys(null).length, 0);
  assert.equal(watchKeys([{ date: 'x', events: [{ event: 'Leading Indicators' }] }]).length, 0,
    'an unclassified release points at nothing rather than at everything');
});

t('a surprise is described as bigger or smaller, never as better or worse', () => {
  assert.match(surpriseWords({ released: true, surprise: 24, raw: { consensus: '-33' } }), /24 above the -33 expected/);
  assert.match(surpriseWords({ released: true, surprise: -0.5, consensus: -16 }), /0\.5 below/);
  assert.match(surpriseWords({ released: true, surprise: 0 }), /exactly on consensus/);
  assert.match(surpriseWords({ released: true, surprise: null, consensus: null }), /no consensus to score it against/);
  assert.match(surpriseWords({ released: false }), /has not printed/);
  for (const r of [{ released: true, surprise: 24 }, { released: true, surprise: -24 }])
    assert.doesNotMatch(surpriseWords(r), /\b(beat|missed|better|worse|good|bad|hot|cool)\b/i);
});

// ── the field is called gmt and it is NOT gmt ───────────────────────────────
// Verified against a release whose time is known: the US flash PMI prints 09:45 in New
// York, 13:45 UTC, and this feed reports gmt "09:45". Reading it as UTC put every
// printed row four or five hours early, silently, on both pages that show it.
t('the Eastern clock is converted to UTC, in both halves of the year', () => {
  assert.equal(new Date(etClockToUtcMs('2026-09-24', '09', '45')).toISOString(), '2026-09-24T13:45:00.000Z');
  assert.equal(new Date(etClockToUtcMs('2026-01-15', '08', '30')).toISOString(), '2026-01-15T13:30:00.000Z',
    'EST is five hours, EDT is four — the offset is read at the instant, not assumed');
});

// The row's DATE is UTC while its clock is Eastern, so an Australian release at 01:30
// UTC is filed under that date with gmt 21:30 — the previous evening in New York.
t('a release is pulled onto the UTC date the row is filed under', () => {
  assert.equal(new Date(etClockToUtcMs('2026-09-24', '21', '30')).toISOString(), '2026-09-24T01:30:00.000Z',
    'naive conversion would have put it a day late and dropped it off the panel');
  assert.equal(etClockToUtcMs('nonsense', '09', '45'), null);
});

t('a parsed day carries the corrected instants end to end', () => {
  const rows = parseNasdaq({ data: { rows: [
    { gmt: '09:45', country: 'United States', eventName: 'S&P Global Manufacturing PMI', actual: '57.0', consensus: '53.6' },
    { gmt: '21:30', country: 'Australia', eventName: 'Employment Change', actual: '39.5K', consensus: '21.5K' },
  ] } }, '2026-09-24');
  assert.equal(rows.length, 2);
  const us = rows.find(r => r.country === 'United States');
  // list 09-24 is New York 09-23 (verified live 2026-10-16: list 10-16 held Thursday's claims and Philly Fed,
  // list 10-17 Friday's industrial production): the PMI printed 09:45 New York on the 23rd
  assert.equal(new Date(us.ms).toISOString(), '2026-09-23T13:45:00.000Z');
  assert.equal(us.surprise, 3.4);
  const au = rows.find(r => r.country === 'Australia');
  assert.equal(new Date(au.ms).toISOString(), '2026-09-24T01:30:00.000Z');
  assert.equal(au.released, true, 'it printed, even though "39.5K" is not a scorable number');
  assert.equal(au.surprise, null, 'and printed is not the same as scorable');
  assert.equal(au.raw.actual, '39.5K', 'the raw value is kept so the panel can still show it');
});

t('printed and scorable are kept apart', () => {
  const rows = parseNasdaq({ data: { rows: [
    { gmt: '10:00', country: 'X', eventName: 'Headcount', actual: '39.5K', consensus: '21.5K' },
    { gmt: '10:00', country: 'Y', eventName: 'Not out yet', actual: '', consensus: '2.0%' },
    { gmt: '10:00', country: 'Z', eventName: 'No consensus', actual: '1.4%', consensus: ' ' },
  ] } }, '2026-09-24');
  const [a, b, c] = ['X', 'Y', 'Z'].map(k => rows.find(r => r.country === k));
  assert.equal(a.released, true); assert.equal(a.surprise, null);
  assert.equal(b.released, false, 'an empty actual has not printed');
  assert.equal(c.released, true); assert.equal(c.surprise, null, 'nobody had a number to be surprised against');
  assert.equal(printed(rows).n, 2, 'two printed');
  assert.equal(printed(rows).scored, 0, 'none scorable');
});

t('parseNasdaq: "&nbsp;" in actual means not released yet, a real figure means released', () => {
  const rows = [{ gmt: '08:30', country: 'United States', eventName: 'Retail Sales', actual: '&nbsp;', consensus: '0.3%', previous: '0.1%' },
    { gmt: '08:30', country: 'United States', eventName: 'CPI', actual: '0.4%', consensus: '0.3%', previous: '0.2%' },
    { gmt: '09:30', country: 'Japan', eventName: 'Trade', actual: ' ', consensus: ' ', previous: '1' }];
  const out = parseNasdaq({ data: { rows } }, '2026-10-28');
  assert.equal(out.find(x => x.event === 'Retail Sales').released, false);
  assert.equal(out.find(x => x.event === 'CPI').released, true);
  assert.equal(out.find(x => x.event === 'Trade').released, false);
});

// Nasdaq's clock is Eastern at the FETCH day's offset (2026-12-03). Fixtures across DST, both ways.
t('fetched in SUMMER (EDT) for a WINTER release: the clock is read with the fetch day\'s -4h', () => {
  // US CPI 2026-01-13 08:30 EST = 13:30 UTC. Fetched in EDT, Nasdaq shows 09:30 (13:30 - 4h); list ?date=2026-01-14 is NY 01-13
  const rows = parseNasdaq({ data: { rows: [
    { gmt: '09:30', country: 'United States', eventName: 'CPI', actual: '0.3%', consensus: '0.3%' },
    { gmt: '21:30', country: 'Australia', eventName: 'Employment Change', actual: '20K' },   // 02:30 AEDT-day print at 01:30 UTC on 01-14
  ] } }, '2026-01-14', { fetchMs: Date.UTC(2026, 6, 20, 12) });
  assert.equal(new Date(rows.find(r => r.country === 'United States').ms).toISOString(), '2026-01-13T13:30:00.000Z');
  assert.equal(new Date(rows.find(r => r.country === 'Australia').ms).toISOString(), '2026-01-14T01:30:00.000Z');
  // the old reading (release day's own -5h) put it at 14:30: the 1 h copy
  assert.equal(new Date(parseNasdaq({ data: { rows: [{ gmt: '09:30', country: 'United States', eventName: 'CPI', actual: '0.3%' }] } }, '2026-01-14')[0].ms).toISOString(), '2026-01-13T14:30:00.000Z');
});
t('fetched in WINTER (EST) for a SUMMER release: the clock is read with the fetch day\'s -5h (UK claimant count 2026-07-21)', () => {
  // true 06:00 UTC; fetched 2026-11-28 (EST) Nasdaq shows 01:00 on NY 07-21 (list ?date=2026-07-22)
  const rows = parseNasdaq({ data: { rows: [{ gmt: '01:00', country: 'United Kingdom', eventName: 'Claimant Count Change', actual: '20K', consensus: '25K' }] } },
    '2026-07-22', { fetchMs: Date.UTC(2026, 10, 28, 15) });
  assert.equal(new Date(rows[0].ms).toISOString(), '2026-07-21T06:00:00.000Z');
  assert.deepEqual(rows[0].fetch, { at: '2026-11-28T15:00:00.000Z', date: '2026-07-22' }, 'the fetch log rides on the row');
});
t('same side of DST: the fetch offset gives the same instant as before (live calendar pages unchanged)', () => {
  const fixture = { data: { rows: [
    { gmt: '09:45', country: 'United States', eventName: 'S&P Global Manufacturing PMI', actual: '57.0', consensus: '53.6' },
    { gmt: '21:30', country: 'Australia', eventName: 'Employment Change', actual: '39.5K' },
    { gmt: '00:00', country: 'Japan', eventName: 'Holiday', actual: '' },
  ] } };
  for (const [d, fetchMs] of [['2026-09-24', Date.UTC(2026, 8, 23, 14)], ['2026-12-03', Date.UTC(2026, 11, 3, 10)], ['2026-03-05', Date.UTC(2026, 2, 4, 20)]]) {
    const a = parseNasdaq(fixture, d), b = parseNasdaq(fixture, d, { fetchMs });
    assert.deepEqual(b.map(r => r.ms), a.map(r => r.ms), d);
    assert.ok(b.every(r => r.fetch?.date === d) && a.every(r => !('fetch' in r)), 'no fetch log without fetchMs');
  }
});

console.log(`calendarFeed: ${n} groups, all passed`);

// the New York offset is whole minutes, so a Nasdaq row read with fetchMs sits on its minute (2026-12-03: 13:45:00.345)
{
  const { etOffsetMs } = await import('./calendarFeed.js');
  for (const ms of [Date.parse('2026-12-03T09:00:00.655Z'), Date.parse('2026-07-01T12:34:56.789Z')]) assert.ok(etOffsetMs(ms) % 60_000 === 0);
  assert.equal(etOffsetMs(Date.parse('2026-12-03T09:00:00.655Z')), -5 * 3600e3);
  const rows = parseNasdaq({ data: { rows: [{ gmt: '09:45', country: 'Canada', eventName: 'BoC Interest Rate Decision', actual: '2.50%', consensus: '2.50%', previous: '2.25%' }] } }, '2026-10-29', { fetchMs: Date.parse('2026-12-03T09:00:00.655Z') });
  assert.ok(rows[0].ms % 60_000 === 0);
  console.log('calendarFeed: whole-minute offset ok');
}
