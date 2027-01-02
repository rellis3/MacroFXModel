// Synthetic, no-network unit tests for the econ-calendar brick. Proves the
// ForexFactory → app-shape normalization: currency→country mapping, UTC time
// string, impact lowercasing, forecast/previous field renames, date sort, and
// bad-row dropping.
//
//   node js/econCalendar.test.mjs

import { normalizeForexFactory, normalizeFinnhub, msToCalTimeUTC, parseFFDate, CCY_TO_COUNTRY, refreshRows } from './econCalendar.js';

let failures = 0;
const ok = (name, cond, extra = '') => { console.log(`  ${cond ? '✓' : '✗ FAIL'} ${name}${extra ? '  ' + extra : ''}`); if (!cond) failures++; };

console.log('econCalendar brick');

// A CPI print at 13:30 US-Eastern (EDT, -04:00) == 17:30:00 UTC.
const ffRows = [
  { title: 'Core CPI m/m', country: 'USD', date: '2026-07-14T13:30:00-04:00', impact: 'High',   forecast: '0.3%', previous: '0.2%' },
  { title: 'CB Leading Index m/m', country: 'GBP', date: '2026-07-14T14:30:00-04:00', impact: 'Low', forecast: '', previous: '-0.1%' },
  { title: 'ECB President Speaks', country: 'EUR', date: '2026-07-15T08:00:00+00:00', impact: 'Medium', forecast: '', previous: '' },
  { title: 'Bank Holiday', country: 'JPY', date: 'not-a-date', impact: 'Holiday' },   // dropped: bad date
];

const norm = normalizeForexFactory(ffRows);

ok('drops unparseable-date rows', norm.length === 3, `got ${norm.length}`);
ok('currency USD → country US', norm[0].country === 'US', norm[0].country);
ok('currency GBP → country GB', norm[1].country === 'GB', norm[1].country);
ok('currency EUR → country EU', norm[2].country === 'EU', norm[2].country);
ok('impact lowercased', norm[0].impact === 'high' && norm[2].impact === 'medium');
ok('title → event', norm[0].event === 'Core CPI m/m');
ok('forecast → estimate', norm[0].estimate === '0.3%');
ok('previous → prev', norm[0].prev === '0.2%');
ok('empty forecast → null estimate', norm[1].estimate === null);
ok('time is UTC "YYYY-MM-DD HH:MM:SS"', norm[0].time === '2026-07-14 17:30:00', norm[0].time);
ok('ms matches the UTC instant', norm[0].ms === Date.parse('2026-07-14T17:30:00Z'), String(norm[0].ms));
ok('sorted ascending by ms', norm[0].ms <= norm[1].ms && norm[1].ms <= norm[2].ms);
ok('today.html can re-derive ms from time', new Date(norm[0].time.replace(' ', 'T') + 'Z').getTime() === norm[0].ms);

// Round-trip helper
ok('msToCalTimeUTC round-trips', msToCalTimeUTC(Date.parse('2026-07-14T17:30:00Z')) === '2026-07-14 17:30:00');
ok('parseFFDate handles Z suffix', parseFFDate('2026-07-15T08:00:00Z') === Date.parse('2026-07-15T08:00:00Z'));
ok('parseFFDate rejects junk', parseFFDate('nope') === null);

// Guards
ok('normalizeForexFactory([]) → []', Array.isArray(normalizeForexFactory([])) && normalizeForexFactory([]).length === 0);
ok('normalizeForexFactory(null) → []', normalizeForexFactory(null).length === 0);
ok('CCY_TO_COUNTRY covers the 8 majors + CNY', Object.keys(CCY_TO_COUNTRY).length === 9);

// Finnhub fallback normalization keeps its native shape (country codes already).
const fh = normalizeFinnhub([
  { country: 'US', event: 'NFP', impact: 'high', time: '2026-07-14 12:30:00', estimate: 150, prev: 140 },
  { country: 'JP', event: 'BoJ Rate', impact: 'high', time: 'bad', estimate: null },   // dropped
]);
ok('finnhub: keeps country code, drops bad time', fh.length === 1 && fh[0].country === 'US');
ok('finnhub: parses "YYYY-MM-DD HH:MM:SS" as UTC', fh[0].ms === Date.parse('2026-07-14T12:30:00Z'), String(fh[0].ms));

// ── fetchWeekEvents when ForexFactory refuses (2026-12-12): one shared pull, back-off, stale marking, the Nasdaq week ──────────────────────────
{
  const E = await import('./econCalendar.js'), C = await import('./core/calendarSources.js'), P = await import('./core/pull.js');
  const M = 60_000, realFetch = globalThis.fetch, realNow = Date.now;
  let t = Date.parse('2026-12-09T12:00:00Z');                                    // a Wednesday; the week is Sun 6 Dec 05:00Z ..
  const ffRows = (shiftDays = 0) => [{ title: 'Non-Farm Employment Change', country: 'USD', date: new Date(Date.parse('2026-12-11T08:30:00-05:00') + shiftDays * 864e5).toISOString(), impact: 'High', forecast: '50K', previous: '119K' },
    { title: 'CPI m/m', country: 'USD', date: new Date(Date.parse('2026-12-10T08:30:00-05:00') + shiftDays * 864e5).toISOString(), impact: 'High', forecast: '0.2%', previous: '0.3%' }];
  const nasRows = { '2026-12-10': [   // ?date=2026-12-10 is New York's Wednesday 9 Dec
    { gmt: '08:30', country: 'United States', eventName: 'Nonfarm Payrolls', actual: '64K', consensus: '50K', previous: '119K' },
    { gmt: '08:30', country: 'United States', eventName: 'OPEC Crude Oil Production Iraq (Barrel)', actual: '4.58M', consensus: ' ', previous: '4.40M' },
    { gmt: '09:00', country: 'Brazil', eventName: 'CPI', actual: '0.4%', consensus: '0.3%', previous: '0.2%' },
    { gmt: '10:00', country: 'United States', eventName: 'CPI', actual: '&nbsp;', consensus: '0.2%', previous: '0.3%' }] };
  let ff = { status: 429 }, nq = 200, fh = 403, n = { ff: 0, nq: 0, fh: 0 };
  const resp = (status, body, hdr = {}) => ({ ok: status < 400, status, headers: { get: k => hdr[k] ?? null }, json: async () => body, text: async () => JSON.stringify(body) });
  const fake = async url => {
    await new Promise(r => setTimeout(r, 5));
    if (url.includes('faireconomy')) { n.ff++; return ff.status === 200 ? resp(200, ff.rows) : resp(ff.status, {}, ff.hdr ?? {}); }
    if (url.includes('nasdaq')) { n.nq++; const d = new URL(url).searchParams.get('date'); return nq === 200 ? resp(200, { data: { rows: nasRows[d] ?? [] } }) : resp(nq, {}); }
    if (url.includes('finnhub')) { n.fh++; return resp(fh, {}); }
    return resp(404, {});
  };
  const reset = () => { P._resetForTest(); C._resetFfLastGood(); E._resetCache(); E.setImpactRowsProvider(null); n = { ff: 0, nq: 0, fh: 0 }; };
  Date.now = () => t; globalThis.fetch = fake;
  try {
    // 1. concurrent callers share one request
    reset(); ff = { status: 200, rows: ffRows() };
    const all = await Promise.all([1, 2, 3, 4, 5, 6].map(() => E.fetchWeekEvents({ now: t })));
    ok('concurrent callers: one ForexFactory pull', n.ff === 1, `pulls ${n.ff}`);
    ok('concurrent callers: every one gets the week', all.every(r => r.ok && r.source === 'forexfactory' && r.events.length === 2));

    // 2. stale marking: this week held, ForexFactory refuses -> the held week, ok false, stale, no Nasdaq asked
    t += 31 * M; ff = { status: 429, hdr: { 'retry-after': '120' } };
    let r = await E.fetchWeekEvents({ now: t, finnhubKey: 'K' });
    ok('refused with this week held: ok false, stale, same rows', r.ok === false && r.stale === true && r.events.length === 2, JSON.stringify({ ok: r.ok, stale: r.stale, n: r.events.length }));
    ok('stale error names the refusal and the age', /ForexFactory HTTP 429/.test(r.error) && /31 min old/.test(r.error), r.error);
    ok('a held ForexFactory week does not ask Nasdaq or Finnhub', n.nq === 0 && n.fh === 0, JSON.stringify(n));

    // 3. 429 then back-off: the next calls do not pull ForexFactory again until the wait ends
    t += 5 * M; r = await E.fetchWeekEvents({ now: t }); r = await E.fetchWeekEvents({ now: t + M });
    ok('429 then back-off: no second ForexFactory pull inside the wait', n.ff === 2, `pulls ${n.ff}`);
    ok('back-off error is reported', /backing off/.test(r.error), r.error);
    t += 21 * M; ff = { status: 200, rows: ffRows() }; r = await E.fetchWeekEvents({ now: t });
    ok('after the wait: pulled again, fresh', r.ok === true && r.stale !== true && n.ff === 3, `pulls ${n.ff}`);

    // 4. fallback to Nasdaq: nothing of this week held, ForexFactory refuses
    reset(); ff = { status: 429 };
    E.setImpactRowsProvider(async () => [{ country: 'US', event: 'Non-Farm Employment Change', impact: 'high', ms: Date.parse('2026-11-06T13:30:00Z') },
      { country: 'US', event: 'CPI m/m', impact: 'high', ms: Date.parse('2026-11-13T13:30:00Z') }]);
    r = await E.fetchWeekEvents({ now: t, finnhubKey: 'K' });
    ok('Nasdaq fallback: ok, source nasdaq', r.ok === true && r.source === 'nasdaq', JSON.stringify({ ok: r.ok, source: r.source, error: r.error }));
    ok('Nasdaq fallback: asked once per day of the week', n.nq === 7, `asked ${n.nq}`);
    ok('Nasdaq fallback: Finnhub not needed', n.fh === 0);
    const nfp = r.events.find(e => e.event === 'Nonfarm Payrolls');
    ok('Nasdaq rows: rated with ForexFactory\'s own impact', nfp?.impact === 'high' && nfp?.ratedAs === 'Non-Farm Employment Change', JSON.stringify(nfp));
    ok('Nasdaq rows: same shape (country code, time, ms, estimate, prev, actual), marked nasdaq',
      nfp?.country === 'US' && nfp.ms === Date.parse('2026-12-09T13:30:00Z') && nfp.time === '2026-12-09 13:30:00' && nfp.estimate === '50K' && nfp.prev === '119K' && nfp.actual === '64K' && nfp.source === 'nasdaq', JSON.stringify(nfp));
    const cpi = r.events.find(e => e.event === 'CPI');
    ok('Nasdaq rows: not yet printed -> actual null', cpi && cpi.actual === null && cpi.estimate === '0.2%', JSON.stringify(cpi));
    ok('Nasdaq rows: unrated and non-G10 releases left out', r.events.length === 2 && !r.events.some(e => /OPEC/.test(e.event)), String(r.events.length));
    ok('Nasdaq week is cached like a pull', (await E.fetchWeekEvents({ now: t + M })).source === 'nasdaq' && n.nq === 7);

    // 5. an earlier week held, every source down -> the old rows, stale, said to be an earlier week; Finnhub 403 not asked again
    reset(); ff = { status: 200, rows: ffRows(-7) }; await E.fetchWeekEvents({ now: t });
    t += 31 * M; ff = { status: 429 }; nq = 500;
    r = await E.fetchWeekEvents({ now: t, finnhubKey: 'K' });
    ok('all down, earlier week held: ok false, stale, rows kept', r.ok === false && r.stale === true && r.events.length === 2, JSON.stringify({ ok: r.ok, stale: r.stale }));
    ok('all down: says the rows are an earlier week', /earlier week/.test(r.error) && /Nasdaq calendar HTTP 500/.test(r.error) && /Finnhub HTTP 403/.test(r.error), r.error);
    const nq1 = n.nq; await E.fetchWeekEvents({ now: t + M, finnhubKey: 'K' });
    ok('all down: the failure is reused for a few minutes (Nasdaq not re-asked by every reader)', n.nq === nq1, `asked ${n.nq - nq1} more`);
    const fh1 = n.fh; t += 31 * M; await E.fetchWeekEvents({ now: t, finnhubKey: 'K' });
    ok('Finnhub 403: not asked again for a day', n.fh === fh1 && fh1 === 1, JSON.stringify(n));

    // 6. restart: a copy in the store fetched within the cache's life is served with no pull at all
    const mem = new Map(), store = { get: async k => mem.get(k) ?? null, put: async (k, v) => { mem.set(k, v); } };
    reset(); nq = 200; C.setFfStore(store); ff = { status: 200, rows: ffRows() };
    await E.fetchWeekEvents({ now: t }); await new Promise(res => setTimeout(res, 0));
    C._resetFfLastGood(); C.setFfStore(store); E._resetCache(); P._resetForTest(); n.ff = 0;   // the restart
    t += 10 * M; r = await E.fetchWeekEvents({ now: t });
    ok('restart within 30 min of a good pull: served from the store, no pull', r.ok && r.source === 'forexfactory' && r.events.length === 2 && n.ff === 0, `pulls ${n.ff}`);
  } finally { globalThis.fetch = realFetch; Date.now = realNow; P._resetForTest(); C._resetFfLastGood(); E._resetCache(); E.setImpactRowsProvider(null); }
}

// The hourly surprise refresh works from the held week when the feed refuses (validation 2026-12-11), and stops only when there is none.
{
  const held = [{ country: 'US', event: 'CPI m/m', ms: 1 }];
  const a = refreshRows({ ok: false, error: 'ForexFactory HTTP 429 (cooling down)', events: held });
  ok('refreshRows: ok:false with held rows -> the rows, flagged stale', a.events === held && /429/.test(a.stale));
  ok('refreshRows: ok:true -> the rows, not stale', refreshRows({ ok: true, events: held }).stale === null);
  let threw = null; try { refreshRows({ ok: false, error: 'down', events: [] }); } catch (e) { threw = e.message; }
  ok('refreshRows: ok:false and no rows -> throws as before', /calendar feed unavailable: down/.test(threw ?? ''), threw);
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nAll econCalendar tests passed');

// 2 Jan 2027: a file pulled on Friday night holds last week, so Monday is "not known", never "clear"
{ const { holdsDay } = await import('./econCalendar.js'), wk = ['2026-12-28T15:00:00Z', '2027-01-01T15:00:00Z'].map(t => ({ ms: Date.parse(t) })), nx = [{ ms: Date.parse('2027-01-04T15:00:00Z') }];
  const as = (await import('node:assert/strict')).default;
  as.equal(holdsDay(wk, '2027-01-04'), false); as.equal(holdsDay(wk, '2026-12-30'), true); as.equal(holdsDay(nx, '2027-01-04'), true); as.equal(holdsDay(nx, '2027-01-08'), true); as.equal(holdsDay([], '2027-01-04'), false); as.equal(holdsDay(null, 'x'), false); }
process.exit(failures ? 1 : 0);
