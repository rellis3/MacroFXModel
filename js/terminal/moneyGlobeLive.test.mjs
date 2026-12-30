import test from 'node:test';
import assert from 'node:assert/strict';
import { unit, landDots, subsolar, sunFacing, dotLight, CENTRES, openCentres, CCY_HOME, strengthSpots, liveLine, flowRate, arrival, heroFor } from './moneyGlobeLive.js';
import { LAND } from './jarvisLand.js';
import { PLACES, llVec } from './moneyGlobeCore.js';

test('unit vectors match the globe\'s own axes', () => {
  for (const [la, lo] of [[0, 0], [51.5, -0.1], [-33.9, 151.2], [90, 0]]) { const a = unit(la, lo), b = llVec(la, lo, 1); for (let i = 0; i < 3; i++) assert.ok(Math.abs(a[i] - b[i]) < 1e-9, `${la},${lo}`); }
});
test('land dots: on land and not at sea, evenly spread, and nothing from an empty outline', () => {
  const d = landDots(LAND, 2), has = (la, lo, tol = 2.5) => { for (let i = 0; i < d.length; i += 2) if (Math.abs(d[i] - la) <= tol && Math.abs(d[i + 1] - lo) <= tol) return true; return false; };
  assert.ok(d.length / 2 > 1500 && d.length / 2 < 6000, `${d.length / 2} dots`);
  assert.ok(has(48, 2), 'France'); assert.ok(has(40, -100), 'the US plains'); assert.ok(has(-25, 135), 'Australia'); assert.ok(has(35, 105), 'China'); assert.ok(has(-10, -55), 'Brazil');
  assert.ok(!has(0, -30, 4), 'mid-Atlantic'); assert.ok(!has(-40, -120, 6), 'south Pacific'); assert.ok(!has(30, -150, 6), 'north Pacific');
  for (let i = 0; i < d.length; i += 2) assert.ok(d[i] >= -84 && d[i] <= 84 && d[i + 1] >= -180 && d[i + 1] <= 180);
  assert.deepEqual(landDots([], 2), []); assert.deepEqual(landDots(null), []); assert.deepEqual(landDots(LAND, 0), []);
});
test('the sun: overhead near Greenwich at noon UTC, south in December, north in June; day and night follow it', () => {
  const dec = subsolar(Date.UTC(2026, 11, 21, 12, 0)), jun = subsolar(Date.UTC(2026, 5, 21, 12, 0));
  assert.ok(Math.abs(dec.lon) < 0.01 && dec.lat < -23 && dec.lat > -23.5, JSON.stringify(dec)); assert.ok(jun.lat > 23 && jun.lat < 23.5);
  assert.equal(subsolar(Date.UTC(2026, 11, 21, 0, 0)).lon, 180); assert.equal(subsolar(Date.UTC(2026, 11, 21, 18, 0)).lon, -90);
  assert.ok(sunFacing(51.5, 0, dec) > 0, 'London at noon is in daylight'); assert.ok(sunFacing(35.7, 139.7, dec) < 0, 'Tokyo at 21:00 is dark'); assert.ok(sunFacing(80, 0, dec) < 0, 'polar night');
  assert.ok(dotLight(1) > 0.99 && dotLight(-1) < 0.25 && dotLight(0) > 0.5 && dotLight(0) < 0.7);
});
test('the four centres: open 08:00 to 17:00 local on a weekday, shut at the weekend', () => {
  const at = (d, h, m = 0) => Object.fromEntries(openCentres(Date.UTC(2026, 11, d, h, m)).map(c => [c.id, c.open]));
  assert.deepEqual(at(16, 14), { sydney: false, tokyo: false, london: true, newyork: true });        // Wed 14:00 London = 09:00 New York
  assert.deepEqual(at(16, 12, 59), { sydney: false, tokyo: false, london: true, newyork: false });   // 07:59 New York
  assert.deepEqual(at(16, 1), { sydney: true, tokyo: true, london: false, newyork: false });         // Wed 12:00 Sydney, 10:00 Tokyo
  assert.deepEqual(at(19, 14), { sydney: false, tokyo: false, london: false, newyork: false });      // Saturday
  assert.equal(openCentres(0).length, CENTRES.length);
});
test('currency strength: one glow per currency at its home, strongest first, flat inside a quarter of a normal move', () => {
  for (const code of Object.values(CCY_HOME)) assert.ok(PLACES[code], code);
  const core = { data: { ccys: { USD: { today: { score: 1.23 } }, JPY: { today: { score: -0.9 } }, EUR: { today: { score: 0.1 } }, GBP: { today: { score: 3.5 } }, CHF: { today: {} }, XXX: { today: { score: 9 } } } } };
  const s = strengthSpots(core);
  assert.deepEqual(s.map(x => [x.ccy, x.tone]), [['GBP', 'up'], ['USD', 'up'], ['EUR', 'flat'], ['JPY', 'dn']]);
  assert.equal(s[0].size, 1); assert.equal(s[1].code, 'US'); assert.ok(Math.abs(s[1].lat - 38.9) < 0.01);
  assert.deepEqual(strengthSpots(null), []); assert.deepEqual(strengthSpots({ data: {} }), []);
});
test('the live line says who is open and who is strong, and says so when it cannot', () => {
  const c = [{ name: 'London', open: true }, { name: 'New York', open: true }, { name: 'Tokyo', open: false }];
  assert.equal(liveLine(c, strengthSpots({ data: { ccys: { USD: { today: { score: 1.2 } }, JPY: { today: { score: -0.94 } } } } })), '● open now: London, New York  ·  by price since 00:00 London: strongest USD +1.2×, weakest JPY −0.9×');   // typical moves (×), labelled σ until 2026-12-22; numbers unchanged
  // the core's noise-floor rule: a first place inside the floor is not named
  assert.match(liveLine(c, strengthSpots({ data: { windows: { today: { lead: { leader: null, laggard: 'JPY' } } }, ccys: { USD: { today: { score: 1.2 } }, EUR: { today: { score: 1.19 } }, JPY: { today: { score: -0.94 } } } } })), /no clear leader, weakest JPY −0\.9×$/);
  assert.match(liveLine([{ name: 'Tokyo', open: false }], []), /none of the four centres.*no reading since 00:00 London yet/);
  // 2026-12-30: "not available" stood for a read still on its way and for one that failed
  assert.match(liveLine([], [], 'reading'), /reading today's currency strength/); assert.match(liveLine([], [], 'failed'), /did not answer, asking again/);
  assert.match(liveLine(c, strengthSpots({ data: { ccys: { USD: { today: { score: 0.1 } }, JPY: { today: { score: -0.1 } } } } })), /inside a quarter of a typical move/);
});
test('flow: a bigger arc runs faster; an end glows as a particle reaches it', () => {
  assert.equal(flowRate(0), 0.55); assert.ok(Math.abs(flowRate(1) - 2.15) < 1e-9); assert.equal(flowRate(9), flowRate(1)); assert.equal(flowRate(NaN), 0.55); assert.ok(flowRate(0.5) > flowRate(0.2));
  assert.equal(arrival(0), 1); assert.ok(arrival(0.5) < 0.02); assert.equal(arrival(-1), 1);
});
test('the headline of each mode, and none when its data is missing', () => {
  assert.deepEqual(heroFor('rates', { ok: true, summary: { cutting: 3, n: 38 } }), { value: '3 of 38', label: 'central banks cut over three months' });
  // 2026-12-30: the larger side leads: "3 of 38 central banks cut" stood over a quarter in which 21 raised
  assert.deepEqual(heroFor('rates', { ok: true, summary: { cutting: 3, hiking: 21, n: 38 } }), { value: '21 of 38', label: 'central banks raised rates over three months; 3 cut' });
  assert.deepEqual(heroFor('credit', null, { ok: true, usdG: 13.04, quarter: '2026-Q2' }), { value: '+13.0%', label: 'world cross-border dollar credit, a year to 2026-Q2' });
  assert.deepEqual(heroFor('gaps', null, null, { ok: true, widest: { gap: 34.5, from: 'JP', to: 'TR' } }), { value: '34.50pp', label: 'the widest policy-rate gap: JP to TR' });
  assert.equal(heroFor('rates', { ok: false }), null); assert.equal(heroFor('credit', null, { ok: true }), null); assert.equal(heroFor('gaps', null, null, { ok: false }), null);
});
