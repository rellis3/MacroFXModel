// js/core/dayDrivers.js: CORE BRAIN, layer 4. WHAT DROVE THE DAY, RANKED. US yields, the dollar, shares, oil, copper, gold, the fear gauge and the day's biggest release, by how unusual each
// one's move was for that market, and for each: what fits it, what does not, and the headline of the session beside it. Owner, 1 Jan 2027, panel review item 3.
//
// THE RANK   z = the day's move over a usual day for that market (the standard deviation of its daily moves in the year before: js/core/dayShock.js usualDay). A release ranks by its surprise z.
//            A figure from an earlier day is listed with its date and never ranked.
// THE FITS   a short fixed table (LINKS) of what usually goes with a rise in each driver. yes = it moved that way, no = the other way, flat = it hardly moved.
//            Currencies use the core strength score and the site's own words for it. 'loose' = it moved the usual way on the day, but js/core/reasonFit.js (through core ccy-why) finds the two
//            did not move at the same hours, so the currency's own sentence does not give it as the reason. This never claims more than that sentence does.
// "Usually goes with" is a habit of markets and the timing of a headline is not proof. It is a description of a day, not a forecast.
// Pure: no fetch, no clock. Tested in dayDrivers.test.mjs. Drawn by js/terminal/driversPicture.js.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { dxyFrom, DXY_WEIGHTS } from '../dxyIce.js';
import { usualDay, movesOf, causeOf, shocksOf, withAndWithout, linkWithout } from './dayShock.js';

export const DATASET = 'day-drivers', VERSION = 'day-drivers-1';
const fin = v => typeof v === 'number' && Number.isFinite(v), FIRM = 0.45, STRONG = 0.95, FLAT = 0.4, FLAT_BP = 3;   // FIRM and STRONG are js/terminal/fxMorningCore.js's (the test holds them level)
/** The markets whose closes this reads. */
export const BARS = Object.freeze(['BRENT', 'COPPER', 'GOLD', 'SPX500', 'EURUSD', 'USDJPY', 'GBPUSD', 'USDCAD', 'USDSEK', 'USDCHF', 'AUDUSD']);
const CCY = { USD: 'the dollar', JPY: 'the yen', CHF: 'the franc', CAD: 'the Canadian dollar', AUD: 'the Aussie', EUR: 'the euro', GBP: 'the pound', NZD: 'the kiwi' };
const MK = { GOLD: 'gold', SPX500: 'US shares', BRENT: 'oil', COPPER: 'copper', YIELDS: 'US yields' };
/** driver -> its name, why it matters, and what a RISE usually goes with: [target, +1 | -1, the ccy-why fact that tests the hours]. */
export const LINKS = Object.freeze({
  yields: { name: 'US yields', low: 'US yields', of: 'US2Y', why: 'Higher US yields usually lift the dollar and weigh on gold and shares.', to: [['USD', 1, 'bonds'], ['GOLD', -1], ['SPX500', -1], ['JPY', -1]] },
  dollar: { name: 'The dollar', low: 'the dollar', of: 'DXY', why: 'A stronger dollar usually goes with higher US yields, and weighs on gold and oil.', to: [['YIELDS', 1], ['GOLD', -1], ['BRENT', -1]] },
  shares: { name: 'US shares', low: 'US shares', of: 'SPX500', why: 'When shares fall, money usually moves to the yen and franc, and out of the Aussie.', to: [['JPY', -1, 'shares'], ['CHF', -1, 'shares'], ['AUD', 1, 'shares']] },
  oil: { name: 'Oil', low: 'oil', of: 'BRENT', why: 'Dearer oil usually helps Canada, which sells it, and hurts Japan, which buys it.', to: [['CAD', 1, 'oil'], ['JPY', -1, 'oilimp'], ['YIELDS', 1]] },
  copper: { name: 'Copper', low: 'copper', of: 'COPPER', why: 'Copper usually rises with world demand, which helps the Aussie and shares.', to: [['AUD', 1, 'metals'], ['SPX500', 1]] },
  gold: { name: 'Gold', low: 'gold', of: 'GOLD', why: 'Gold usually rises when US yields and the dollar fall.', to: [['YIELDS', -1], ['USD', -1]] },
  fear: { name: 'The fear gauge', low: 'the fear gauge', of: 'VIX', why: 'It rises when traders pay more to protect shares. The yen usually firms with it.', to: [['SPX500', -1], ['JPY', 1], ['AUD', -1]] },
});
const word = v => { const a = Math.abs(v); return a >= STRONG ? (v > 0 ? 'strong' : 'weak') : a >= FIRM ? (v > 0 ? 'firm' : 'soft') : 'flat'; };
const sign = v => (v > 0 ? '+' : v < 0 ? '−' : ''), pct = v => `${sign(v)}${Math.abs(v).toFixed(1)}%`, pts = bp => `${sign(bp)}${(Math.abs(bp) / 100).toFixed(2)} points`;

/** The dollar index from its six pairs' closes, on the days all six hold. */
export function dxyPoints(series) {
  const K = Object.keys(DXY_WEIGHTS), M = K.map(k => new Map((series?.[k.toUpperCase()] ?? []).map(p => [p.date, p.value])));
  return (series?.EURUSD ?? []).map(p => ({ date: p.date, value: dxyFrom(Object.fromEntries(K.map((k, i) => [k, M[i].get(p.date)]))) })).filter(p => fin(p.value));
}
/** The dollar index's move on the day, from the live layer's own pair moves. */
export const dxyMove = mk => { let s = 0; for (const [k, w] of Object.entries(DXY_WEIGHTS)) { const c = mk?.[k.toUpperCase()]?.chgPct; if (!fin(c)) return null; s += w * Math.log(1 + c / 100); } return (Math.exp(s) - 1) * 100; };
/** US yields on the day: the Treasury's own figures once they are out for it, else the bond futures' estimate, else the last official figure with its date. */
export function yieldsOf({ y2, y10, bonds }, day) {
  const last = y2?.at?.(-1), l10 = y10?.at?.(-1), d = p => (p?.length > 1 ? (p.at(-1).value - p.at(-2).value) * 100 : null), ten = l10 && l10.date === last?.date;
  if (last && last.date === day) return { bp2: d(y2), bp10: ten ? d(y10) : null, y2: last.value, y10: ten ? l10.value : null, date: day, official: true };
  const zt = bonds?.ZT?.bp, zn = bonds?.ZN?.bp; if (fin(zt)) return { bp2: zt, bp10: fin(zn) ? zn : null, y2: null, y10: null, date: day, official: false };
  return last ? { bp2: d(y2), bp10: ten ? d(y10) : null, y2: last.value, y10: ten ? l10.value : null, date: last.date, official: true, old: true } : null;
}
/**
 * i = { day, live: { markets }, scores { USD.. }, why (ccy-why rows), y2, y10 [{ date, value }], bonds { ZT, ZN }, vix [..], series { ID: [{ date, value }] } (closes), releases [], cal [], headlines [] }
 * -> { day, lead, rows[], shocks, moves, links }
 */
export function build(i) {
  const day = i.day, mk = i.live?.markets ?? {}, H = i.headlines ?? [], S = { ...i.series }; S.DXY = dxyPoints(S);
  // when the daily file does not hold the day on screen yet, the live layer's last price stands in for its close
  for (const k of ['BRENT', 'COPPER', 'GOLD', 'SPX500', 'AUDUSD']) { const p = S[k]; if (p?.length && p.at(-1).date < day && fin(mk[k]?.last)) S[k] = [...p, { date: day, value: mk[k].last }]; }
  const Y = yieldsOf(i, day), shocks = {}, moves = {}, sd = (p, d, unit) => usualDay(p ?? [], d, unit) ?? NaN;
  for (const [k, unit, p] of [['BRENT', 'pct', S.BRENT], ['COPPER', 'pct', S.COPPER], ['GOLD', 'pct', S.GOLD], ['SPX500', 'pct', S.SPX500], ['DXY', 'pct', S.DXY], ['US2Y', 'bp', i.y2], ['US10Y', 'bp', i.y10], ['VIX', 'pt', i.vix]]) {
    if (!p?.length) continue; const s = shocksOf(p, { market: k, unit, headlines: H }); if (s.length) shocks[k] = s; moves[k] = { unit, ...withAndWithout(p, s, { unit }) };
  }
  const links = S.COPPER?.length && S.AUDUSD?.length ? { 'copper-audusd': linkWithout(S.COPPER, S.AUDUSD, shocks.COPPER ?? []) } : {};
  const target = k => {
    if (CCY[k]) { const v = i.scores?.[k]; return fin(v) ? { name: CCY[k], dir: Math.abs(v) < FIRM ? 0 : Math.sign(v), says: word(v) } : null; }
    if (k === 'YIELDS') return !Y || Y.old || !fin(Y.bp2) ? null : { name: MK[k], dir: Math.abs(Y.bp2) < FLAT_BP ? 0 : Math.sign(Y.bp2), says: pts(Y.bp2) };
    const v = mk[k]?.chgPct, u = sd(S[k], day, 'pct'); return fin(v) ? { name: MK[k], dir: Math.abs(v) < (fin(u) ? u : 1) * FLAT ? 0 : Math.sign(v), says: pct(v) } : null;
  };
  const fitsOf = (to, dir) => (to ?? []).map(([k, s, fact]) => { const t = target(k), w = i.why?.[k]; if (!t || !dir) return null; const st = !t.dir ? 'flat' : t.dir === s * dir ? 'yes' : 'no';
    return { k, name: t.name, says: t.says, st, ...(st === 'yes' && fact && w && !(w.helping ?? []).includes(fact) ? { loose: true } : {}) }; }).filter(Boolean);
  const rows = [], add = (id, { move, unit, z, text, level = null, date = day, old = false, est = false }) => { const L = LINKS[id], dir = Math.sign(move ?? 0), sh = (shocks[L.of] ?? []).find(x => x.date === date);
    rows.push({ id, name: L.name, low: L.low, why: L.why, move, unit, text, level, z: fin(z) ? z : null, date, old, est, dir, fits: old ? [] : fitsOf(L.to, dir), cause: old ? null : causeOf(H, L.of, date, dir), shock: !!sh, month: sh ? moves[L.of]?.d20 ?? null : null }); };
  if (Y && fin(Y.bp2)) { const zs = [Y.bp2 / sd(i.y2, Y.date, 'bp'), fin(Y.bp10) ? Y.bp10 / sd(i.y10, Y.date, 'bp') : NaN].filter(fin);      // one move, so one row: the more unusual of the two sets its rank
    add('yields', { move: Y.bp2, unit: 'bp', z: zs.length ? zs.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)) : null, text: pts(Y.bp2), level: fin(Y.y2) ? `2-year ${Y.y2.toFixed(2)}%${fin(Y.y10) ? `, 10-year ${Y.y10.toFixed(2)}%` : ''}` : 'the 2-year, estimated from bond futures', date: Y.date, old: !!Y.old, est: !Y.official }); }
  const dx = dxyMove(mk); if (fin(dx)) add('dollar', { move: dx, unit: 'pct', z: dx / sd(S.DXY, day, 'pct'), text: pct(dx), level: 'against six currencies' });
  const lvl = { shares: () => 'the S&P 500', oil: p => `Brent $${p.toFixed(1)}`, gold: p => `$${Math.round(p).toLocaleString('en-GB')}`, copper: p => `$${p.toFixed(2)} a pound` };
  for (const id of ['shares', 'oil', 'copper', 'gold']) { const k = LINKS[id].of, v = mk[k]?.chgPct; if (fin(v)) add(id, { move: v, unit: 'pct', z: v / sd(S[k], day, 'pct'), text: pct(v), level: fin(mk[k].last) ? lvl[id](mk[k].last) : null }); }
  const vx = i.vix?.at?.(-1), vm = movesOf(i.vix ?? [], 'pt').at(-1); if (vx && vm) add('fear', { move: vm.move, unit: 'pt', z: vm.move / sd(i.vix, vm.date, 'pt'), text: `${sign(vm.move)}${Math.abs(vm.move).toFixed(1)} points`, level: `VIX ${vx.value.toFixed(1)}`, date: vm.date, old: vm.date !== day });
  // the day's biggest surprise, only from a release the calendar calls a main one
  const main = (i.cal ?? []).filter(r => r.tier === 1), lon = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  const rel = (i.releases ?? []).filter(r => fin(r.z) && fin(r.ms) && lon(r.ms) === day && main.some(c => c.ccy === r.ccy && Math.abs(c.ms - r.ms) < 6e5)).sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0];
  if (rel) { const dir = Math.abs(rel.z) < 0.5 ? 0 : Math.sign(rel.z), n = `${rel.ccy} ${rel.event}`; rows.push({ id: 'release', name: n, low: n, why: 'Data better than forecast usually lifts a currency, because it can mean higher interest rates.', move: rel.z, unit: 'z', text: `${rel.actual} against ${rel.estimate} expected`, level: null, z: rel.z, date: day, old: false, est: false, dir, fits: fitsOf([[rel.ccy, 1, 'data'], ...(rel.ccy === 'USD' ? [['YIELDS', 1]] : [])], dir), cause: null, shock: false, month: null }); }
  rows.sort((a, b) => a.old - b.old || Math.abs(b.z ?? 0) - Math.abs(a.z ?? 0));
  for (const r of rows) r.note = r.id === 'copper' && r.cause?.short && r.dir > 0 ? 'A US tax moved the price, so it says little about world demand.' : r.fits.length > 1 && r.fits.every(f => f.st !== 'yes') ? 'Nothing that usually goes with it did.' : null;
  const big = rows.filter(r => !r.old && fin(r.z) && Math.abs(r.z) >= 1), x = r => Math.abs(r.z).toFixed(1);
  const lead = !rows.some(r => !r.old && fin(r.z)) ? null : !big.length ? 'No driver stood out today: each moved less than its usual day.'
    : `Most unusual today against the past year: ${big[0].low}, ${x(big[0])} times its usual day${big[1] ? `, then ${big[1].low} (${x(big[1])})` : ''}${big[2] ? ` and ${big[2].low} (${x(big[2])})` : ''}.`;
  return { day, lead, rows, shocks, moves, links };
}
export const QUALITY = [
  { id: 'rows', what: 'at least three drivers have a move for the day', fail: 'there is nothing to rank' },
  { id: 'yields', what: 'US yields are held for the day on screen', warn: 'the yield row shows an earlier day and is not ranked' },
  { id: 'sources', what: 'every source answered', warn: 'one did not: its driver or its fits are missing' },
];
/** i as build() takes it, plus missing: [the sources that did not answer]. */
export function coreStore(i, { now = Date.now() } = {}) {
  const data = { ...build(i), missing: i.missing ?? [] }, n = data.rows.filter(r => !r.old && r.z != null).length, ok = n >= 3, y = data.rows.find(r => r.id === 'yields'), at = new Date(now).toISOString();
  const quality = Q.summarise({ drivers: Q.item([Q.rule('rows', ok, 'fail', `${n} drivers held for ${i.day}`), !y || y.old ? Q.rule('yields', false, 'warn', `US yields end on ${y?.date ?? 'no day'}`) : null, data.missing.length ? Q.rule('sources', false, 'warn', `did not answer: ${data.missing.join(', ')}`) : null]) }, { now });
  return envelope(DATASET, { ok, version: VERSION, builtAt: at, asOf: i.day ? `${i.day}T22:00:00.000Z` : at, stale: false, staleWhy: null, sources: ['market-live', 'core/ccy-strength', 'core/ccy-why', 'global-yields', 'bond-futures', 'fredhistory', 'core/surprise-z', 'core/event-calendar', 'desk-news'].map(p => ({ id: `/api/${p}`, label: p, asOf: null, ageH: null })),
    notes: ['Ranked by how unusual each move was for that market. What usually goes together, and a headline of the same session: not proof, and not a forecast.'], quality, data });
}
