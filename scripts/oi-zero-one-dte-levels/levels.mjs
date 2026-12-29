// oi-zero-one-dte-levels, stage 1: the levels of the book made ONLY of options expiring today or tomorrow, per market-day, with their placebo lines.
// Built by the live code (buildOIEntry -> oiBookLegs), so each expiry sits on its own future with its real days to expiry. No price data is read here.
//   node scripts/oi-zero-one-dte-levels/levels.mjs <rawDir> <forecast.json> <out.jsonl>
// forecast.json: { "<FK>": { "YYYY-MM-DD": vol_annual_pct } } (scripts/oi-zero-one-dte-levels/pull_forecast.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { buildOIEntry, oiBookLegs, oiCalcMaxPain, oiExpiryBasis } from '../../js/oi.js';
import { bookExpiry, isExpired, expiryCutoffMs, londonDate } from '../../js/optionExpiry.js';
import { gammaStateOf } from '../../js/gammaState.js';

const [rawDir, fcFile, outFile] = process.argv.slice(2);
export const FK = { 'EUR/USD': 'eurusd', 'GBP/USD': 'gbpusd', 'USD/JPY': 'usdjpy', 'AUD/USD': 'audusd', 'XAU/USD': 'gold', 'USD/CAD': 'usdcad', 'USD/CHF': 'usdchf',
  NAS100_USD: 'nq', US30_USD: 'us30', SPX500_USD: 'spx500', US2000_USD: 'us2000' };
const CLASS = k => (/XAU/.test(k) ? 'gold' : /_USD$/.test(k) && !/\//.test(k) ? 'index' : 'fx');
const WINDOW = 2.5, MERGE = 0.05, PLACEBO = [-0.5, -0.25, 0.25, 0.5], CLEAR = 0.10;
const fc = JSON.parse(fs.readFileSync(fcFile, 'utf8'));
const _hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const _wd = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short' });
const quiet = async fn => { const w = console.warn, l = console.log; console.warn = console.log = () => {}; try { return await fn(); } finally { console.warn = w; console.log = l; } };

const dates = fs.readdirSync(rawDir).map(f => f.match(/^oi_raw_(\d{4}-\d{2}-\d{2})\.json$/)?.[1]).filter(Boolean).sort();
const out = fs.createWriteStream(outFile);
const drop = {}, bump = k => { drop[k] = (drop[k] || 0) + 1; };
let rows = 0; const prevSig = {};   // market -> { code: "calls|puts" } of the previous proper weekday capture
const sigOf = l => l.calls.join(',') + '|' + l.puts.join(',');
for (const date of dates) {
  const day = JSON.parse(fs.readFileSync(path.join(rawDir, `oi_raw_${date}.json`), 'utf8'));
  for (const [sk, cap] of Object.entries(day)) {
    if (!FK[sk]) continue;
    if (!cap?.rawOI || !Number.isFinite(cap.savedAtMs) || !(cap.spot > 0)) { bump('no capture'); continue; }
    if (londonDate(cap.savedAtMs) !== date) { bump('saved on another London date'); continue; }
    if (['Sat', 'Sun'].includes(_wd.format(cap.savedAtMs))) { bump('weekend'); continue; }
    if (+_hm.format(cap.savedAtMs).slice(0, 2) >= 12) { bump('saved after 12:00 London'); continue; }
    const va = fc[FK[sk]]?.[date]; if (!(va > 0)) { bump('no forecast'); continue; }
    let inst = null;
    try { inst = (await quiet(() => buildOIEntry({ pair: sk, rawOI: cap.rawOI, rawChg: cap.rawChg || '', rawVol: cap.rawVol || '', rawIV: cap.rawIV || '', rawIVTerm: cap.rawIVTerm || '',
      // minOI 1 (A1): the default 20 dropped every strike under 20 lots from each expiry before the legs were summed, a floor the prereg does not have
      dteRaw: Number.isFinite(cap.dte) ? cap.dte : NaN, spotRaw: cap.spot, futuresRaw: Number.isFinite(cap.futures) ? cap.futures : NaN, manualFutures: Number.isFinite(cap.futures), skipLiveQuote: true, minOI: 1 })))?.inst; } catch { inst = null; }
    if (!inst?.spot) { bump('entry did not build'); continue; }
    // A1: buildOIEntry stamps the entry with the RUN time and works out a futures carry at that time. Left in, the placing of each expiry on its future was
    // done as if the capture were taken today: the 7-11 Dec FX captures (book on March, stored gap still December's) were placed 0.9 to 2.5 sigma out.
    // The capture time goes in and the run-time carry comes out, so a capture that cannot say which future its quote was on is dropped, as September's were.
    inst.pair = sk; inst.savedAtMs = cap.savedAtMs; inst.basisAt = cap.savedAtMs; inst.basisAtMs = cap.savedAtMs; delete inst.basisCarry; delete inst.expiryBasis;
    const eb = oiExpiryBasis(inst);
    if (!eb?.ok) { bump('expiries could not be placed on their futures'); continue; }
    const book = oiBookLegs(inst); if (!book?.legs?.length) { bump('no legs'); continue; }
    if (book.legs.some(l => !l.und)) { bump('no per-expiry table (book fell back to one expiry)'); continue; }   // A1: 4 US30 rows were the primary expiry's profile, not a 0-1 day book
    // A1, the stale-book rule as registered: a table whose open interest repeats the previous weekday capture's. The first version compared the whole pasted text,
    // whose header (days-to-expiry labels, the futures price) changes every day, so it never fired. Compared here per expiry code, calls and puts by strike.
    const sig = Object.fromEntries(book.legs.filter(l => l.code).map(l => [l.code, sigOf(l)])), prev = prevSig[sk]; prevSig[sk] = sig;
    const spot = inst.spot, sigma = va / 100 / Math.sqrt(252) * spot;
    // the legs expiring on D (0 day) or D+1 (1 day), by their real expiry date; a leg already stopped at the capture time is gone
    const near = [];
    for (const l of book.legs) {
      const x = Number.isFinite(l.dte) ? bookExpiry(date, l.dte, l.code) : null; if (!x) continue;
      const dd = Math.round((Date.parse(x + 'T00:00:00Z') - Date.parse(date + 'T00:00:00Z')) / 864e5);
      if (dd !== 0 && dd !== 1) continue;
      if (isExpired(x, sk, cap.savedAtMs, l.code)) continue;
      const cutMs = expiryCutoffMs(x, sk, l.code);
      // A1: the prereg leaves out index options that settle in the morning of D (the quarterlies, 08:30 Chicago); the first version kept them because they
      // had not stopped by the 06:45 capture. An index expiry of D that stops before 20:00 London is the morning-settled one (weeklies stop at 21:00).
      if (CLASS(sk) === 'index' && dd === 0 && Number.isFinite(cutMs) && +_hm.format(cutMs).slice(0, 2) < 20) continue;
      near.push({ ...l, dd, expiry: x, cutMs });
    }
    if (!near.length) { bump('no 0-1 day expiry'); continue; }
    if (prev && near.every(l => l.code && prev[l.code] === sigOf(l))) { bump('stale book (every 0-1 day expiry repeats the previous weekday capture)'); continue; }
    const build = legs => {
      const m = new Map();
      for (const l of legs) l.strikes.forEach((k, i) => { if (!(Math.abs(k - spot) <= WINDOW * sigma)) return; const key = k.toPrecision(10), r = m.get(key) || { k, c: 0, p: 0 }; r.c += l.calls[i] || 0; r.p += l.puts[i] || 0; m.set(key, r); });
      const R = [...m.values()].sort((a, b) => a.k - b.k); if (!R.length) return [];
      const top = (rows, f) => rows.reduce((b, r) => (f(r) > (b ? f(b) : 0) ? r : b), null);
      const lv = [];
      const cw = top(R.filter(r => r.k >= spot), r => r.c); if (cw) lv.push({ type: 'cw', price: cw.k, oi: cw.c });
      const pw = top(R.filter(r => r.k <= spot), r => r.p); if (pw) lv.push({ type: 'pw', price: pw.k, oi: pw.p });
      const big = top(R, r => r.c + r.p); if (big) lv.push({ type: 'big', price: big.k, oi: big.c + big.p });
      // max pain over the WHOLE book of these legs (every strike, not the window), kept only if it lands in the window
      const all = new Map(); for (const l of legs) l.strikes.forEach((k, i) => { const key = k.toPrecision(10), r = all.get(key) || { k, c: 0, p: 0 }; r.c += l.calls[i] || 0; r.p += l.puts[i] || 0; all.set(key, r); });
      const A = [...all.values()].sort((a, b) => a.k - b.k);
      if (A.length >= 2) { const mp = oiCalcMaxPain(A.map(r => r.k), A.map(r => r.c), A.map(r => r.p));
        if (Number.isFinite(mp) && Math.abs(mp - spot) <= WINDOW * sigma) { const at = A.find(r => r.k === mp); lv.push({ type: 'mp', price: mp, oi: at ? at.c + at.p : 0 }); } }
      return lv;
    };
    const sites = (lv, floor) => {
      const s = [];
      for (const l of lv.filter(x => x.oi >= floor).sort((a, b) => a.price - b.price)) {
        const last = s.at(-1);
        if (last && Math.abs(l.price - last.price) <= MERGE * sigma) { last.members.push(l); last.price = last.members.reduce((t, x) => t + x.price, 0) / last.members.length; }
        else s.push({ price: l.price, members: [l] });
      }
      return s.map(x => ({ price: x.price, types: [...new Set(x.members.map(m => m.type))], oi: Math.max(...x.members.map(m => m.oi)) }));
    };
    const lvAll = build(near), lv0 = build(near.filter(l => l.dd === 0)), lv1 = build(near.filter(l => l.dd === 1));
    // A1: a placebo is kept clear of EVERY real 0-1 day site of the market-day (the prereg's words): the no-floor sites of the whole book and of each day's legs.
    // The first version cleared each set only against its own sites, so a placebo could sit on a real level of another set or of one under the 50 floor.
    const every = [...sites(lvAll, 1), ...sites(lv0, 1), ...sites(lv1, 1)];
    const withPlacebo = S => S.map(s => ({ ...s, placebo: PLACEBO.map(u => ({ u, price: s.price + u * sigma })).filter(q => every.every(r => Math.abs(q.price - r.price) > CLEAR * sigma)) }));
    const cut0 = near.filter(l => l.dd === 0).map(l => l.cutMs).filter(Number.isFinite);
    let gamma = null; try { gamma = gammaStateOf(sk, inst, { now: cap.savedAtMs })?.state ?? null; } catch { gamma = null; }
    const row = { date, sk, cls: CLASS(sk), savedAtMs: cap.savedAtMs, spot, sigma, volAnnual: va, gamma,
      legs: near.map(l => ({ code: l.code, dd: l.dd, expiry: l.expiry, cutMs: l.cutMs, oi: l.calls.reduce((a, b) => a + b, 0) + l.puts.reduce((a, b) => a + b, 0) })),
      cut0Ms: cut0.length ? Math.max(...cut0) : null,
      sets: { main: withPlacebo(sites(lvAll, 50)), floor0: withPlacebo(sites(lvAll, 1)), floor200: withPlacebo(sites(lvAll, 200)), d0: withPlacebo(sites(lv0, 50)), d1: withPlacebo(sites(lv1, 50)) } };
    if (!row.sets.main.length) bump('0-1 day book has no level of 50 contracts or more (kept for the no-floor sensitivity)');
    out.write(JSON.stringify(row) + '\n'); rows++;
  }
}
out.end();
console.log(JSON.stringify({ days: dates.length, rows, drop }, null, 1));
