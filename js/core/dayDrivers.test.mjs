// node js/core/dayDrivers.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build, coreStore, yieldsOf, LINKS, BARS } from './dayDrivers.js';
const src = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
assert.match(src('../terminal/fxMorningCore.js'), /STRONG = 0\.95, FIRM = 0\.45/, 'the words strong and firm are the site\'s own'); assert.match(src('./dayDrivers.js'), /FIRM = 0\.45, STRONG = 0\.95/);

const D = []; for (let t = Date.parse('2026-06-01T12:00:00Z'); D.length < 152; t += 864e5) if (![0, 6].includes(new Date(t).getUTCDay())) D.push(new Date(t).toISOString().slice(0, 10));
const day = D.at(-1), wob = (i, a) => Math.sin(i * 2.1) * 1.4 * a, pct = (a, end) => { let v = 100; return D.map((date, i) => ({ date, value: (v = i ? v * (1 + (i === D.length - 1 ? end : wob(i, a)) / 100) : v) })); }, add = (b, a, end) => D.map((date, i) => ({ date, value: b + Math.sin(i * 2.1) * a + (i === D.length - 1 ? end : 0) }));
const moves = { COPPER: 9.5, BRENT: 4.9, GOLD: 1.5, SPX500: -1.1, AUDUSD: 0, EURUSD: -0.5, USDJPY: 0.3, GBPUSD: -0.3, USDCAD: 0.3, USDSEK: 0.6, USDCHF: 0.6 }, size = k => (k === 'COPPER' ? 1.5 : k === 'BRENT' ? 3 : k.length === 6 && k !== 'COPPER' ? 0.35 : 1);
const inp = (o = {}) => ({ day, live: { date: day, markets: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, { chgPct: v, last: 100 }])) }, scores: { USD: 2.1, AUD: 2.07, JPY: -0.1, CHF: -2, CAD: 0.1, EUR: -1.4 },
  why: { USD: { helping: [] }, AUD: { helping: ['metals'] } }, y2: add(4.8, 0.03, 0.15), y10: add(5, 0.03, 0.15), vix: add(16, 1, 0.9), series: Object.fromEntries(BARS.map(k => [k, pct(size(k), moves[k])])), releases: [], cal: [],
  headlines: [{ title: 'Trump imposes 15% tariff on refined copper imports', ms: Date.parse(`${day}T05:00:00Z`), source: 'X', tier: 1 }], ...o });

const d = build(inp()), R = Object.fromEntries(d.rows.map(r => [r.id, r]));
assert.equal(d.rows[0].id, 'copper'); for (let i = 1; i < d.rows.length; i++) assert.ok(Math.abs(d.rows[i - 1].z) >= Math.abs(d.rows[i].z), 'most unusual first'); assert.match(d.lead, /^Most unusual today against the past year: copper, \d\.\d times its usual day, then /);
// two yields, one move, one row
assert.equal(d.rows.filter(r => /yield/i.test(r.name)).length, 1); assert.match(R.yields.text, /^\+0\.1\d points$/); assert.match(R.yields.level, /2-year .*10-year/);
// fits: moved the usual way, the other way, hardly moved; 'loose' when the currency's own reason does not take it
const f = (r, k) => r.fits.find(x => x.k === k); assert.equal(f(R.copper, 'AUD').st, 'yes'); assert.equal(f(R.copper, 'AUD').loose, undefined); assert.equal(f(R.copper, 'SPX500').st, 'no'); assert.equal(f(R.yields, 'USD').st, 'yes'); assert.equal(f(R.yields, 'USD').loose, true); assert.equal(f(R.yields, 'GOLD').st, 'no'); assert.equal(f(R.yields, 'JPY').st, 'flat'); assert.equal(f(R.shares, 'CHF').st, 'no');
// the tax is named, the day is a shock, and the month is given without it
assert.equal(R.copper.shock, true); assert.ok(R.copper.month.all > R.copper.month.without + 8); assert.match(R.copper.note, /tax/); assert.equal(d.shocks.COPPER.length, 1); assert.deepEqual(d.links['copper-audusd'].hit, [day]); assert.equal(R.oil.cause, null, 'no headline names oil, so none is offered');
// yields: official, else the futures' estimate, else the old figure, dated, unranked and last
const old = { y2: inp().y2.slice(0, -1), y10: inp().y10.slice(0, -1) }, est = build(inp({ ...old, bonds: { ZT: { bp: 12 }, ZN: { bp: 10 } } })).rows.find(r => r.id === 'yields'); assert.equal(est.est, true); assert.equal(est.text, '+0.12 points'); assert.match(est.level, /estimated/);
const late = build(inp(old)).rows.at(-1); assert.equal(late.id, 'yields'); assert.equal(late.old, true); assert.equal(late.date, D.at(-2)); assert.deepEqual(late.fits, []); assert.ok(!/yields/.test(build(inp(old)).lead)); assert.equal(yieldsOf({}, day), null);
assert.equal(yieldsOf({ y2: inp().y2, y10: old.y10 }, day).y10, null, 'a ten-year of another day is not printed beside the two-year');
// a release counts only when the calendar calls it a main one
const ms = Date.parse(`${day}T13:30:00Z`), rel = [{ ccy: 'USD', event: 'nonfarm payrolls', ms, z: -2.4, actual: '-6K', estimate: '92K' }]; assert.ok(!build(inp({ releases: rel })).rows.some(r => r.id === 'release'));
const r = build(inp({ releases: rel, cal: [{ tier: 1, ccy: 'USD', ms }] })).rows.find(x => x.id === 'release'); assert.equal(r.dir, -1); assert.equal(f(r, 'USD').st, 'no');
// a still day says so, and nothing here forecasts
const still = build(inp({ live: { markets: Object.fromEntries(Object.keys(moves).map(k => [k, { chgPct: 0.01, last: 100 }])) }, y2: add(4.8, 0.03, 0), y10: add(5, 0.03, 0), vix: add(16, 1, 0) })); assert.match(still.lead, /No driver stood out/);
for (const L of Object.values(LINKS)) { assert.match(L.why, /usually/); assert.doesNotMatch(L.why, /\b(will|signals?|buy|sell)\b/); }
const e = coreStore(inp()); assert.equal(e.ok, true); assert.equal(e.dataset, 'day-drivers'); assert.equal(e.quality.status, 'pass'); assert.equal(coreStore(inp(old)).quality.status, 'warn'); assert.equal(coreStore({ day }).ok, false);
console.log('dayDrivers: ok');
