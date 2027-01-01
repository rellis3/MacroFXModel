// node js/core/stateEngines.test.mjs: the four consolidation state engines (policy, liquidity, catalyst, vol), each against the contract and
// against the dataset it restates. Fixtures are in the registered shapes; the catalysts fixture is built by the real catalysts coreStore.
import assert from 'node:assert/strict';
import { checkEnvelope, envelope } from './registry.js';
import { checkState, dayRecord, indexRow } from './stateContract.js';
import * as P from './statePolicy.js';
import * as L from './stateLiquidity.js';
import * as C from './stateCatalyst.js';
import * as V from './stateVol.js';
import { coreStore as catalystsStore, meetingRead } from './catalysts.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

const now = Date.parse('2026-12-21T12:00:00Z'), today = '2026-12-21', iso = new Date(now).toISOString();
const env = (dataset, data, extra = {}) => envelope(dataset, { version: 'fx', builtAt: iso, asOf: iso, sources: [], data, quality: { status: 'pass', counts: { pass: 1, warn: 0, fail: 0 }, issues: [] }, ...extra });
const whole = e => { assert.deepEqual(checkEnvelope(e), []); assert.deepEqual(checkState(e.data), []); assert.equal(e.layer, 3); };

// every engine's evidence ids are real ledger entries with the ledger's verdict
const byId = new Map(DESK_EVIDENCE.map(x => [x.id, String(x.verdict).toLowerCase()]));
for (const m of [P, L, C, V]) for (const ev of m.EVIDENCE) assert.equal(byId.get(ev.id), ev.verdict, `${m.DATASET}: ${ev.id}`);

// ── policy ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const bank = (name, stepBp, m12) => ({ bank: name, policy: 4, status: 'priced', source: { asOf: iso }, next: { date: '2027-01-27', stepBp, prob: null, cumBp: stepBp }, m3: { bp: m12 / 4 }, m6: { bp: m12 / 2 }, m12: { bp: m12, w1Bp: 3 } });
const cbPricing = env('cb-pricing', { banks: { USD: bank('Fed', -22, -60), EUR: bank('ECB', -3, -10), GBP: bank('BoE', -12, -45), JPY: bank('BoJ', 20, 40), AUD: bank('RBA', 9, 30),
  CAD: { bank: 'BoC', policy: 3, status: 'calendar', source: { asOf: iso }, next: { date: '2027-01-20', stepBp: null, prob: null, cumBp: null }, m3: null, m6: null, m12: null } } });
const cbLanguage = env('cb-language', { banks: { fomc: { ccy: 'USD', bank: 'Fed', status: 'read', statement: { score: 0.2, stance: 'hawkish hold', publishedAt: '2026-12-16T19:00:00Z', meetingDate: '2026-12-16' }, change: { delta: 0.1 } },
  ecb: { ccy: 'EUR', bank: 'ECB', status: 'no_read', statement: null } } });
const yield2y = env('yield-2y', { ccys: { USD: { level: 3.61, date: '2026-12-18', chg1dBp: 2, chg5dBp: -6 }, EUR: { level: null, date: null } } });
const pe = P.coreStore({ cbPricing, cbLanguage, yield2y, index: [{ date: '2026-12-17', items: { USD: 'live-cut' } }, { date: '2026-12-18', items: { USD: 'priced-to-cut' } }] }, now, today);
whole(pe);
assert.equal(pe.data.state, null); assert.equal(pe.data.scope, 'per-item'); assert.equal(pe.data.items.length, 8);
const it = id => pe.data.items.find(i => i.id === id);
// the word is the catalysts rule, exactly: every priced bank agrees with meetingRead's own text
for (const ccy of ['USD', 'EUR', 'GBP', 'JPY', 'AUD']) {
  const r = meetingRead(cbPricing.data.banks[ccy].next, ccy), w = it(ccy).state;
  assert.equal(/^priced to hold/.test(r.priced), w === 'priced-to-hold', ccy);
  assert.equal(/^live/.test(r.priced), /^live-/.test(w), ccy);
  assert.equal(it(ccy).score, r.probOf25);
}
assert.deepEqual(['USD', 'EUR', 'GBP', 'JPY', 'AUD'].map(c => it(c).state), ['priced-to-cut', 'priced-to-hold', 'live-cut', 'priced-to-hike', 'live-hike']);
assert.equal(it('CAD').state, null);                                    // a meeting date with nothing priced: no word, and the component says why
assert.equal(it('CAD').components[0].held, false);
assert.equal(it('CHF').components[0].why, 'bank not in cb-pricing');
assert.equal(it('EUR').gapVsUsd12mBp, 50); assert.equal(it('USD').gapVsUsd12mBp, null);
assert.equal(it('USD').components.find(c => c.id === 'tone').value, 0.2);
assert.equal(it('EUR').components.find(c => c.id === 'tone').held, false);
assert.equal(it('USD').components.find(c => c.id === 'y2').chg5dBp, -6);
assert.equal(it('EUR').components.find(c => c.id === 'y2').held, false);
assert.deepEqual(it('USD').changed, { from: 'live-cut', on: '2026-12-18' });   // per-item change from the saved days
assert.deepEqual(indexRow(dayRecord(pe, today, now)).items.USD, 'priced-to-cut');
const p0 = P.coreStore({}, now, today); whole(p0); assert.equal(p0.ok, false); assert.equal(p0.quality.status, 'fail'); assert.ok(p0.data.items.every(i => i.state === null));

// ── liquidity ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const pillar = (id, score, state, trend, held = true) => ({ id, name: id, kind: 'conditions', held, score, state, trend, line: `${id} line`, asOf: held ? '2026-12-17' : null, inputs: [{ label: 'RRP', value: 12, unit: '$bn', asOf: '2026-12-18' }] });
const macroRegime = env('macro-regime', { pillars: [pillar('fc', 0.2, 'NEUTRAL', 'STEADY'), pillar('plumbing', -1, 'TIGHT', 'TIGHTENING'), pillar('banking', 1, 'EASY', 'STEADY')] });
const tga = env('tga', { series: { dailyClose: { last: { date: '2026-12-18', value: 812.4 }, prev: { date: '2026-12-17', value: 798 }, chg: 14.4 } } });
const le = L.coreStore({ macroRegime, tga, index: [{ date: '2026-12-18', state: 'NEUTRAL' }] }, now, today);
whole(le);
assert.equal(le.data.state, 'TIGHT'); assert.equal(le.data.score, -1); assert.equal(le.data.trend, 'TIGHTENING');   // the plumbing pillar, unchanged
assert.deepEqual(le.data.disagree, ['banking']);                        // banking EASY against a TIGHT headline
assert.equal(le.data.components[2].value, 812.4); assert.equal(le.data.components[2].chg, 14.4);
assert.deepEqual(le.data.changed, { from: 'NEUTRAL', on: today });
assert.equal(le.quality.status, 'pass');
assert.equal(dayRecord(le, today, now).banking, 'EASY');
const l1 = L.coreStore({ macroRegime: env('macro-regime', { pillars: [pillar('plumbing', null, 'NEUTRAL', null, false)] }), tga: null }, now, today);
whole(l1); assert.equal(l1.ok, false); assert.equal(l1.data.state, null); assert.equal(l1.quality.status, 'fail'); assert.equal(l1.data.components[2].why, 'core tga not held');

// ── catalyst: the fixture is the real catalysts dataset ───────────────────────────────────────────────────────────────
const at = (d, h) => Date.parse(`${d}T${h}:00Z`);
const cal = evs => ({ ok: true, asOf: iso, data: { events: evs.map(([country, event, impact, ms]) => ({ country, event, impact, ms, time: new Date(ms).toISOString(), estimate: '0.3%', prev: '0.2%', actual: null })) } });
const surpriseZ = env('surprise-z', { ccys: { USD: { score: 0.6, status: 'scored', n: 20, lastPrint: '2026-12-18T13:30:00Z' }, EUR: { score: null, status: 'none', lastPrint: null } }, releases: [] });
const mkCat = evs => catalystsStore({ eventCalendar: cal(evs), cbPricing, surprise: surpriseZ, surpriseHistory: {}, politicalRisk: null }, { now, today });
const busy = mkCat([['USD', 'CPI m/m', 'high', at(today, '13:30')], ['EUR', 'German Ifo', 'medium', at(today, '09:00')], ['GBP', 'CPI y/y', 'high', at('2026-12-23', '07:00')]]);
const ce = C.coreStore({ catalysts: busy, surpriseZ, index: [] }, now, today);
// releases after this week's file come from the event calendar: counted in the windows, never in today's word, and a rate decision is left to the meetings
{ const DAY = 864e5, row = (d, ccy, event, impact = 'high') => ({ ms: now + d * DAY, ccy, event, impact }), val = (e, id) => e.data.components.find(c => c.id === id).value;
  const base = C.coreStore({ catalysts: busy, surpriseZ, index: [] }, now, today), late = [3, 4, 5, 6, 7, 8, 9, 10].find(d => new Date(now + d * DAY).toISOString().slice(0, 10) > busy.data.calendarTo);
  const more = C.coreStore({ catalysts: busy, surpriseZ, index: [], ahead: [row(late, 'USD', 'Nonfarm Payrolls'), row(late, 'USD', 'Federal Funds Rate'), row(late, 'EUR', 'Trade Balance', 'low'), row(-1, 'USD', 'CPI m/m')] }, now, today);
  assert.equal(val(more, 'next20'), val(base, 'next20') + 1); assert.equal(val(more, 'today'), val(base, 'today')); assert.equal(more.data.state, base.data.state); }
whole(ce);
assert.equal(ce.data.state, 'release-today'); assert.equal(ce.quality.status === 'fail', false);
assert.equal(ce.data.components[0].value, 1); assert.equal(ce.data.components[1].value, 2);
const ci = id => ce.data.items.find(i => i.id === id);
assert.equal(ci('USD').state, 'release-today'); assert.equal(ci('GBP').state, 'quiet'); assert.equal(ci('EUR').state, 'quiet');   // a medium release is not a catalyst day
assert.equal(ci('USD').components.find(c => c.id === 'surprise').value, 0.6);
assert.equal(ci('EUR').components.find(c => c.id === 'surprise').held, false);
assert.equal(ci('GBP').components.find(c => c.id === 'next5').value, 1);
assert.equal(ce.data.headline, busy.data.headline);
const quiet = C.coreStore({ catalysts: mkCat([['EUR', 'German Ifo', 'medium', at(today, '09:00')]]), surpriseZ }, now, today);
whole(quiet); assert.equal(quiet.data.state, 'quiet'); assert.ok(/no high-impact catalyst/.test(quiet.data.headline));
// a decision today wins over a release today
const decDay = { ...cbPricing, data: { banks: { ...cbPricing.data.banks, USD: { ...cbPricing.data.banks.USD, meetings: [{ date: today, stepBp: -22, cumBp: -22 }] } } } };
const dec = catalystsStore({ eventCalendar: cal([['USD', 'CPI m/m', 'high', at(today, '13:30')]]), cbPricing: decDay, surprise: surpriseZ, surpriseHistory: {}, politicalRisk: null }, { now, today });
if (dec.data.meetings.some(m => m.window === 'd1')) { const de = C.coreStore({ catalysts: dec, surpriseZ }, now, today); assert.equal(de.data.state, 'decision-today'); assert.equal(de.data.items.find(i => i.id === 'USD').state, 'decision-today'); }
const c0 = C.coreStore({}, now, today); whole(c0); assert.equal(c0.ok, false); assert.equal(c0.data.state, null); assert.equal(c0.quality.status, 'fail');

// ── vol ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
const fc = (vol_pct, s) => ({ key: 'x', vol_annual: 9.1, vol_pct, vol_vov: 0.4, hl_median: 0.55, hl_75: 0.71, ladder: { sigma_daily_pct: s, sigma_used_pct: s, event_tag: null } });
const volForecast = env('vol-forecast', { sessionDate: today, instruments: { EURUSD: fc(34, 0.4), GOLD: fc(81, 0.9), NQ: fc(55, 1.1), GBPJPY: fc(12, 0.6) } });
const om = (key, extra = {}) => ({ key, pair: key, oiAsOf: '2026-12-18', spot: 1.05, maxPain: 1.05, callWall: 1.06, putWall: 1.04, gammaFlip: 1.045, regime: 'PIN', pcRatio: 0.9, dte: 12, atmIV: 6.8, riskReversal: -0.4, termShape: 'contango', expectedMove: { pct: 1.1 }, ...extra });
const oi = env('oi', { markets: { 'EUR/USD': om('EUR/USD'), 'XAU/USD': om('XAU/USD', { riskReversal: null }), NAS100_USD: om('NAS100_USD', { termShape: null }) } });
const ve = V.coreStore({ volForecast, oi }, now);
whole(ve);
assert.equal(ve.data.state, null); assert.equal(ve.data.wordsAssigned, false);
assert.ok(ve.data.items.every(i => i.state === null), 'no word is assigned by this version');
const vi = id => ve.data.items.find(i => i.id === id);
assert.equal(vi('EURUSD').lenses, 5); assert.equal(vi('GOLD').lenses, 4); assert.equal(vi('NQ').lenses, 4); assert.equal(vi('GBPJPY').lenses, 2);   // key mapping: GOLD = XAU/USD, NQ = NAS100_USD
assert.equal(vi('EURUSD').components.find(c => c.id === 'richCheap').value, 34);
assert.equal(vi('EURUSD').components.find(c => c.id === 'howMuch').value, 0.4);
assert.equal(vi('EURUSD').components.find(c => c.id === 'where').state, 'PIN');          // the OI store's own word, carried on the lens
assert.equal(vi('GBPJPY').components.find(c => c.id === 'where').why, 'market not in the OI store');
assert.equal(vi('GOLD').components.find(c => c.id === 'whichWay').held, false);
assert.ok(ve.data.items.every(i => i.components.every(c => c.window)));
const vNoOi = V.coreStore({ volForecast, oi: null }, now); whole(vNoOi); assert.equal(vNoOi.ok, true); assert.equal(vNoOi.quality.status, 'warn'); assert.equal(vNoOi.data.items[0].lenses, 2);
const v0 = V.coreStore({}, now); whole(v0); assert.equal(v0.ok, false); assert.equal(v0.quality.status, 'fail'); assert.deepEqual(v0.data.items, []);
console.log('state engines (policy, liquidity, catalyst, vol): ok');
