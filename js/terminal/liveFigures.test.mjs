import test from 'node:test'; import assert from 'node:assert/strict';
import { liveFacts, liveCheck, retailFault, nowcastFault, fedForm, trimCut, isDataLine, notesHtml } from './liveFigures.js';
import { against, againstHtml, orderOf, placeOf } from './ccyCardsLive.js';
import { stackHtml } from './scorecardView.js';

const sc = { cbSentiment: { GBP: { score: 0.35, meetingDate: '2026-12-17' }, AUD: { score: 0.55, meetingDate: '2026-12-08' }, USD: { score: 0.75, meetingDate: '2026-12-09' } }, ranked: [{ ccy: 'AUD', composite: -0.32 }] };
const F = liveFacts({ sc, policy: { USD: { rate: 4.125, lower: 4, upper: 4.25 } }, effr: { value: 4.14, date: '2026-12-24' },
  fx: { rows: [{ ccy: 'AUD', factors: {}, composite: { z: 0.03 } }, { ccy: 'USD', factors: { ratesMom: { z: 0.94 }, priceMom: { z: 1.65 }, carry: { z: 0.8 } }, composite: { z: 0.39 } }] },
  retail: { instruments: { USD_JPY: { latest: [Date.UTC(2026, 11, 29), 162.7, 65.6, 26, 39, 99, 80] } } },
  mb: { cells: { GBP: { gdp: { event: 'Final GDP q/q', actual: '0.6%', ms: Date.UTC(2026, 11, 22), cadence: 'quarterly' } }, USD: {} } },
  rr: { ccys: { USD: { y2: { chg: { d20: { bp: 16, fromDate: '2026-11-27', toDate: '2026-12-28' } } } } } }, nowcast: { cleveland: { month: '2026-12', cpi: 0.022, core: 0.241 } },
  rb: { frames: [{ id: 'quadrant', state: 'Stagflation', basis: 'nowcasts' }] }, ws: { tiles: [{ id: 'basis', detail: 'beyond -30bp: EUR -2.1bp, CHF -37.2bp' }] } });
const keys = (t, ccy = null) => liveCheck(t, F, { ccy }).notes.map(n => n.key);

test('retail: the share under water read as the share long is left out, with the reason; a true share stands', () => {
  const r = liveCheck('Speculators lean against the trend; retail is heavily short JPY (USD_JPY 99.4% long USD, i.e. short yen), but the book is descriptive only. Next.', F);
  assert.equal(r.text, 'Speculators lean against the trend. Next.'); assert.equal(r.removed.length, 1); assert.match(r.removed[0].why, /65\.6% long USD\/JPY.*under water/);
  assert.equal(retailFault('USD_JPY 66.3% long', F), null); assert.equal(retailFault('EUR_USD 99% long', F), null, 'a pair the page does not hold is not judged');
});
test('nowcast: month on month figures scaled by a hundred are left out, with or without the board', () => {
  const s = 'The Cleveland Fed nowcast for 2026-12 is CPI 2.2% and core 2.41%, up from -0.062% and 2.11% for 2026-11, and GDPNow for Q4 is 0.78%.';
  assert.match(nowcastFault(s, F), /month on month/); assert.match(nowcastFault(s, {}), /scaled/);
  assert.equal(nowcastFault('The Cleveland Fed nowcast is CPI 0.02% and core 0.24%, against -0.06% and 0.21%.', F), null);
  assert.equal(nowcastFault('The Cleveland Fed nowcast year on year is CPI 2.9%.', F), null, 'a stated year on year figure is another measure');
});
test('tone: the statement reader\'s word and older scores are dated by the site\'s own; the minutes are named as minutes; a speech is not judged', () => {
  assert.deepEqual(keys("BoE held at 4.00% (hawkishScore 0.35, HAWKISH). Speech drift: Mann scored 0.85 (delta +0.50)."), ['tone.GBP']);
  const m = liveCheck('RBA minutes (2026-12-08, hawkishScore -0.15, MIXED) note cuts.', F).notes[0].text; assert.match(m, /RBA statement tone HAWKISH 0\.55 \(8 Dec\), the text scores the minutes/);
  assert.deepEqual(keys('FOMC statement (hawkishScore 0.75, HAWKISH)'), []);
});
test('GDP, factors, the 2-year, the regime word and the basis are followed by the site\'s figure', () => {
  assert.deepEqual(keys('Quarterly GDP data describes Q3: GBP +0.74 q/q (z +1.41), JPY -0.19.'), ['gdp.GBP']);
  assert.deepEqual(keys('carry +0.80, ratesMom +0.79 and priceMom +1.65 in the scorecard', 'USD'), ['f.ratesMom']);
  assert.deepEqual(keys('RBA policy rate 4.85%; factor composite +0.24; macro scorecard -0.32.', 'AUD'), ['f.comp']);
  assert.deepEqual(keys('20-day change in US 2y is +11 bp'), ['us2y']);
  assert.deepEqual(keys('Regime is reflation (growth improving) for 3 months.'), ['quad']);
  assert.deepEqual(keys('the dollar basis reads CHF −38.9bp, EUR −3.2bp'), ['basis.CHF', 'basis.EUR']);
  assert.deepEqual(keys('the 2-year gap is 32.7bp'), []);
});
test('2026-12-30: the euro gap over 20 days is followed by the site\'s own; a figure that agrees, or names no window, is left alone', () => {
  const G = { gap20: { EUR: { bp: -11, from: '2026-11-30', to: '2026-12-29', estimated: true }, AUD: { bp: -22.7, from: '2026-11-24', to: '2026-12-23' } } };
  const n = t => liveCheck(t, G).notes;
  assert.match(n('The 2y gap moved 18.7bp further against EUR and EUR fell 2.43% in 20 days; the crowded short.')[0].text, /EUR 2-year gap to the US −11\.0bp over 20 trading sessions \(30 Nov to 29 Dec; the 29 Dec EUR yield is an estimate\)/);
  assert.equal(n('The 2y gap moved 11bp against EUR and EUR fell in 20 days.').length, 0); assert.equal(n('the RBA on hold while the 2y gap moved 18.7bp against AUD; next').length, 0);
});
test('2026-12-30: claims of rank are worked out from the policy rates', () => {
  const R = { policy: Object.fromEntries(Object.entries({ USD: 4.125, AUD: 4.85, GBP: 4, NZD: 3, CAD: 2.75, EUR: 2.75, JPY: 1.5, CHF: 0 }).map(([c, rate]) => [c, { rate }])) }, n = t => liveCheck(t, R).notes.map(x => x.text);
  assert.match(n('Policy rates: AUD 4.85, CHF 0.00 — AUD/USD/CAD/EUR are the highest-yielding G10 legs, CHF and JPY the lowest.')[0], /the 4 highest are AUD 4\.85%, USD 4\.13%, GBP 4\.00%, NZD 3\.00%/);
  assert.equal(n('AUD/USD/GBP are the highest-yielding legs.').length, 0); assert.equal(n('AUD, USD, GBP, NZD and CAD are the highest-yielding legs.').length, 0, 'a tie at the edge is not a fault');
  assert.match(n('JPY carries the widest gap to USD (−262 bp).')[0], /widest policy gap to the US is CHF's, −413bp; JPY's is −262bp|−412bp/);
  assert.equal(n('CHF sits at 0%, 412 bp below USD — the widest discount, standing still.').length, 0); assert.equal(n('JPY has the widest gap in 2-year yields (−296 bp).').length, 0, 'another measure');
  assert.equal(liveCheck('AUD/USD/CAD/EUR are the highest-yielding legs.', { policy: { USD: { rate: 4 } } }).notes.length, 0, 'not every rate held');
});
test('form: the Fed midpoint is written as its range, the effective rate is named, and nothing else is reworded', () => {
  assert.equal(fedForm('the 4.125% policy rate', F), 'the 4.00–4.25% (midpoint 4.125%) policy rate');
  assert.match(fedForm('a policy rate of 4.14% (gap +71bp)', F), /4\.14% \[the effective rate; the target range is 4\.00–4\.25%\]/);
  assert.equal(liveCheck('Michelle W. Bowman backed the hike. 14.125 stands.', F).text, 'Michelle W. Bowman backed the hike. 14.125 stands.');
});
test('a claim stored cut off ends on its last whole phrase; a short one is untouched', () => {
  const s = `${'x '.repeat(230)}the gap is narrowing as the BoJ hikes, which i`; assert.match(trimCut(s), /as the BoJ hikes …$/); assert.equal(trimCut('short, which i'), 'short, which i');
});
test('the fallback data line is named as data', () => { assert.ok(isDataLine('BoE policy rate 4%; 2-year yield 32.7bp below the US')); assert.ok(!isDataLine('The BoE policy rate 4% carries it.')); });
test('notesHtml escapes and counts', () => { assert.match(notesHtml([{ text: 'a<b' }], s => s.replace('<', '&lt;'), '11:42'), /data-live-figures="1".*11:42 London.*a&lt;b/); assert.equal(notesHtml([]), ''); });
test('no facts: nothing is withheld on a page figure', () => { const r = liveCheck('USD_JPY 99.4% long USD. BoE (hawkishScore 0.35, HAWKISH).', null); assert.equal(r.removed.length, 0); assert.equal(r.notes.length, 0); });

const P = { ok: true, horizons: { TODAY: { available: true, scores: ['AUD', 'GBP', 'USD', 'EUR', 'CAD', 'CHF', 'NZD', 'JPY'].map((ccy, i) => ({ ccy, score: 1.4 - i * 0.4 })) } } };
test('cards: price against the read only at the outer three places', () => {
  assert.ok(against(-1, placeOf(P, 'AUD'))); assert.ok(against(1, placeOf(P, 'JPY'))); assert.ok(!against(1, placeOf(P, 'AUD'))); assert.ok(!against(0, placeOf(P, 'AUD'))); assert.ok(!against(-1, placeOf(P, 'EUR')));
  assert.match(againstHtml(P, 'AUD', -1), /price against the read.*reads AUD lower; today it is 1st of 8/s); assert.equal(againstHtml(null, 'AUD', -1), '');
  assert.equal(orderOf(P, 'strength').AUD, 0); assert.equal(orderOf(P, 'desk'), null);
});
test('composite bar: one scale for both halves', () => {
  const f = s => ({ score: s, dims: ['x'] }), row = { ccy: 'USD', composite: 0.11, factors: { rates: f(0.3), inflation: f(0.3), growth: f(0.3), labour: f(0.3), demand: f(0.19), external: f(-0.71) } };
  const h = stackHtml(row, {}), w = [...h.matchAll(/msc-seg (p|n)" style="flex:0 0 ([\d.]+)%/g)].map(m => [m[1], +m[2]]);
  assert.equal(w.length, 6); const neg = w.find(x => x[0] === 'n')[1], pos = w.filter(x => x[0] === 'p').reduce((a, x) => a + x[1], 0);
  assert.ok(Math.abs(neg / pos - 0.71 / 1.39) < 0.01, 'the negative half is as long as its share, not the whole half');
});
