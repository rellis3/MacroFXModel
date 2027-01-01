// js/terminal/eventMovesCore.js + eventMovesView.js: event implied moves against past release moves (Calendar tab, /api/event-moves).
// Fixture: the production inputs of 2026-11-29 (tests/fixtures/event_moves/2026-11-29_inputs.json: the eco-grid's upcoming rows, calendar-ahead, the release
// study rows trimmed to |move| at +60 / +240 min, and the laptop's IBKR options pull of 2026-11-28).   node --test js/terminal/eventMoves.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEventMoves, upcomingEvents, realised, implied, ratioOf, quantile, weekdaysBetween, spans, cellText, MED_NORMAL } from './eventMovesCore.js';
import { panelHtml, cellMap } from './eventMovesView.js';
import { cardHtml, defaultFilters } from './ecoGridView.js';

const FIX = JSON.parse(fs.readFileSync(new URL('../../tests/fixtures/event_moves/2026-11-29_inputs.json', import.meta.url), 'utf8'));
const NOW = Date.parse(FIX.capturedAt);
const B = buildEventMoves({ events: [...FIX.eco, ...FIX.ahead], history: FIX.history, skew: FIX.skew, now: NOW, historyAsOf: FIX.historyAsOf });
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b} (±${tol})`);

test('the arithmetic: quantiles, weekdays to expiry, whether an expiry spans a release', () => {
  assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5); near(quantile([0, 10], 0.8), 8, 1e-12); assert.equal(quantile([], 0.5), null);
  assert.equal(weekdaysBetween('2026-11-28', '2026-12-04'), 5);   // Sat pull -> Mon..Fri
  assert.equal(weekdaysBetween('2026-11-27', '2026-11-27'), 0);
  const nfp = Date.parse('2026-12-04T13:30:00Z');
  assert.equal(spans('20261204', nfp), true);                     // same day, release before 14:00 UTC
  assert.equal(spans('20261204', Date.parse('2026-12-04T15:00:00Z')), false);
  assert.equal(spans('20261203', nfp), false); assert.equal(spans('20261211', nfp), true);
});

test('only the window\'s high-impact releases, one per country and minute (NFP, earnings and the jobless rate are one event)', () => {
  const evs = upcomingEvents([...FIX.eco, ...FIX.ahead], NOW);
  assert.ok(evs.every(e => e.ms > NOW && e.ms <= NOW + 7 * 864e5));
  const us = evs.find(e => e.country === 'US' && e.at === '2026-12-04T13:30:00.000Z');
  assert.ok(us); assert.equal(us.family, 'NFP'); assert.equal(us.events.length, 3);
  const ca = evs.find(e => e.country === 'CA' && e.at === '2026-12-04T13:30:00.000Z');
  assert.ok(ca && ca.family === 'CAJOBS', 'Canadian jobs at the same minute is its own event, in its own family (CAJOBS since 2026-12-05)');
  const ueda = evs.find(e => /Ueda/.test(e.events[0]));
  assert.ok(ueda.speech && ueda.family === null, 'a BoJ speech is not the BoJ decision family');
  assert.ok(!evs.some(e => e.ms > Date.parse('2026-12-06T23:20:00Z')), 'the RBA decision on 8 Dec is past the 7-day window');
});

test('realised: |move| at +60 and +240 min after past releases of the family, median and p80 with n', () => {
  const r = realised(FIX.history, 'NFP', 'eurusd', NOW);
  const xs = FIX.history.filter(x => x.family === 'NFP' && x.M?.eurusd && Number.isFinite(x.M.eurusd.m240)).map(x => Math.abs(x.M.eurusd.m240));
  assert.equal(r.session.n, xs.length); assert.ok(r.session.n >= 20);
  near(r.session.med, quantile(xs, 0.5), 0.0006); near(r.session.p80, quantile(xs, 0.8), 0.0006);
  assert.ok(r.hour.n >= 20); assert.ok(r.session.p80 >= r.session.med);
  assert.equal(realised(FIX.history, 'NFP', 'eurusd', Date.parse('2024-01-01')), null, 'nothing before the record starts: no row');
  assert.equal(realised(FIX.history, 'GDP', 'eurusd', NOW), null);
});

test('implied: the shortest tenor spanning the release, sigma*sqrt(days/365) with the release day 1/k of it', () => {
  const nfp = Date.parse('2026-12-04T13:30:00Z'), i = implied(FIX.skew, 'eurusd', nfp), eur = FIX.skew.rows.find(r => r.id === 'EUR').tenors['1w'];
  assert.equal(i.tenor, '1w'); assert.equal(i.k, 5); assert.equal(i.share, '1/5'); assert.equal(i.premium, null, 'FX holds only the 1w: no quiet baseline');
  near(i.move, eur.atm * Math.sqrt(eur.days / 365 / 5), 0.001);
  // NQ holds the 1w and the 1m: the release day carries what the 1w has left after four quiet days at the 1m's per-day variance
  const q = implied(FIX.skew, 'nq', nfp), t = FIX.skew.rows.find(r => r.id === 'NQ').tenors;
  const V = (t['1w'].atm / 100) ** 2 * t['1w'].days / 365, kL = weekdaysBetween(FIX.skew.asOf.slice(0, 10), `${t['1m'].expiry.slice(0, 4)}-${t['1m'].expiry.slice(4, 6)}-${t['1m'].expiry.slice(6, 8)}`);
  const vL = (t['1m'].atm / 100) ** 2 * t['1m'].days / 365 / kL;
  near(q.move, Math.sqrt(V - 4 * vL) * 100, 0.001); assert.equal(q.premium.baseline, '1m'); assert.ok(q.premium.ratio > 1);
  assert.equal(implied(FIX.skew, 'nzdusd', nfp), null, 'no NZD option held');
  assert.equal(implied(FIX.skew, 'eurusd', Date.parse('2026-12-09T19:00:00Z')), null, 'a release after the only (1w) expiry: no options read');
  assert.equal(implied(FIX.skew, 'nq', Date.parse('2026-12-09T19:00:00Z')).tenor, '1m', 'past the 1w, the next tenor that spans it');
  assert.equal(implied(null, 'eurusd', nfp), null);
});

test('the ratio is like for like: the median |move| of a normal with that sigma over the realised median', () => {
  const r = ratioOf({ move: 0.4 }, { session: { med: 0.27 } });
  near(r.x, (0.4 * MED_NORMAL) / 0.27, 0.006); assert.equal(r.text, 'options price 1.0× the typical move');
  assert.equal(ratioOf(null, { session: { med: 0.2 } }), null); assert.equal(ratioOf({ move: 0.4 }, null), null);
});

test('the board on the fixture: NFP has both numbers; Canadian, Australian and Swiss releases say "no release history held"; a market with no option says "no options read"', () => {
  const nfp = B.events.find(e => e.family === 'NFP');
  assert.deepEqual(nfp.markets.map(m => m.market), ['eurusd', 'usdjpy', 'nq']);
  for (const m of nfp.markets) { assert.ok(m.implied && m.realised && m.ratio, m.market); assert.match(m.text, /implied ±\d\.\d\d% .* past session median \d\.\d\d%, p80 \d\.\d\d% \(n \d+\) · options price \d\.\d× the typical move$/); }
  for (const e of B.events.filter(x => ['CA', 'AU', 'CH'].includes(x.country) && !x.family)) {   // the jobs reports have families since 2026-12-05 (CAJOBS, AUJOBS)
    assert.ok(e.note, e.events[0]);
    for (const m of e.markets) { assert.equal(m.realised, null); assert.match(m.text, /no release history held/); }
  }
  assert.match(cellText({ label: 'X', implied: null, realised: { session: { med: 0.2, p80: 0.5, n: 9 } }, ratio: null }, null), /^X no options read · past median 0\.20% · p80 0\.50% \(n 9\)$/);
  // a speech is not a big release: the 1w expiry of 4 Dec holds NFP alone, so the Nasdaq's event premium stands
  assert.equal(nfp.markets[1].implied.sharedWith, 0); assert.equal(nfp.markets[0].implied.sharedWith, 0); assert.ok(nfp.markets[2].implied.premium.eventDayMove > 0);
  // Swiss CPI on the 2nd: its expiry also holds the US jobs report, and says so
  assert.deepEqual(B.events.find(e => e.country === 'CH').markets[0].implied.others.map(o => o.country), ['US']);
  assert.equal(B.sources.options.asOf, FIX.skew.asOf);
});

test('an option that also covers other big releases gives none of them its premium (8 Jan 2027: a month of EUR/USD premium went to the jobs report, 2.3 times)', () => {
  const now = Date.parse('2027-01-01T22:00:00Z'), hi = (country, event, at) => ({ country, event, impact: 'high', ms: Date.parse(at), status: 'upcoming' });
  const skew = { ok: true, asOf: '2026-12-31T17:45:00Z', rows: [{ id: 'EUR', pair: 'EURUSD', tenors: { '1m': { expiry: '20270129', days: 29, atm: 7.5 }, '3m': { expiry: '20270331', days: 90, atm: 6.5 } } }] }, nfp = hi('US', 'Nonfarm Payrolls', '2027-01-08T13:30:00Z');
  const of = ev => buildEventMoves({ events: ev, skew, now }).events.find(e => e.ms === nfp.ms).markets.find(m => m.market === 'eurusd').implied;
  const alone = of([nfp]), crowd = of([nfp, hi('US', 'CPI m/m', '2027-01-13T13:30:00Z'), { ...hi('US', 'Federal Funds Rate', '2027-01-27T19:00:00Z'), kind: 'decision' }, hi('JP', 'BOJ Policy Rate', '2027-01-22T03:00:00Z')]);
  assert.ok(alone.premium.eventDayMove > alone.uniformMove); assert.equal(alone.sharedWith, 0);
  assert.equal(crowd.premium, null); assert.equal(crowd.move, crowd.uniformMove); assert.deepEqual(crowd.others.map(o => o.event), ['CPI m/m', 'Federal Funds Rate'], 'the Bank of Japan does not move EUR/USD');
  const h = panelHtml(buildEventMoves({ events: [nfp, hi('US', 'CPI m/m', '2027-01-13T13:30:00Z')], skew, now })); assert.match(h, /No option covers this day alone: this one also spans US CPI m\/m \(13 Jan\)/);
});

test('the view: a column on upcoming high-impact grid rows, and the week\'s panel', () => {
  const cells = cellMap(B), nfp = B.events.find(e => e.family === 'NFP');
  for (const k of nfp.rowKeys) assert.equal(cells.get(k).text, nfp.cell);
  const grid = { ok: true, rows: FIX.eco.map(r => ({ ...r, ms: r.ms })), counts: {}, sources: {}, countries: ['US'] };
  const f = defaultFilters(); f.status = 'upcoming';
  const h = cardHtml(grid, f, { moves: cells });
  assert.match(h, /Implied vs past move/); assert.match(h, /colspan="11"/);
  assert.ok(h.includes(nfp.cell.replace('×', '×')));
  const plain = cardHtml(grid, f, {});
  assert.ok(!/Implied vs past move/.test(plain) && /colspan="10"/.test(plain), 'without the moves the grid is as before');
  const p = panelHtml(B);
  assert.match(p, /data-surface="panel\.cal\.eventmoves"/); assert.match(p, /not in this study/); assert.ok(!/no release history held/.test(p), 'the calendar above may hold a half-hour figure'); assert.match(p, /Event implied moves/);
  assert.equal(panelHtml(null), ''); assert.match(panelHtml({ ok: false, error: 'x' }), /not available: x/);
});
