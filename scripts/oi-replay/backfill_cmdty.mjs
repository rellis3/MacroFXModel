// OI Replay, commodity backfill (2026-12-07). The server keeps commodity OI (oi_store_cmdty) as today's snapshot only, and from 2026-12-07 archives each day as
// KV oi_raw_cmdty_<date> (server.js _snapshotOICmdtyRaw). The days before that exist only on this laptop: the nightly secondary sweep's files in
// oi_recon/out/<date>/quikstrike_secondary/<STEM>_raw*.tsv. This writes each of those days in the archive's own shape (js/oiRawArchive via _oiHistoryRaw:
// rawOI/rawChg/rawVol/rawIV/rawIVTerm + capture spot/futures/basis/dte/savedAtMs), so the OI Replay rebuilds them with the live code.
//   spot      = the OANDA M5 close at the sweep's capture time (what the ingest's live quote was, give or take minutes); fetched from /api/ohlc-range
//   futures   = null: buildOIEntry takes the settlement from the ladder's own header, exactly as an ingest with no typed futures does
// Never overwrites: a day the archive already holds (server-written or an earlier run) is left alone. Days on or after the server's start are skipped.
//   node scripts/oi-replay/backfill_cmdty.mjs            dry run (prints what it would write)
//   node scripts/oi-replay/backfill_cmdty.mjs --write
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { OI_PRODUCT_SPEC } from '../../js/oi.js';
import { replayOiDay } from '../../js/oiReplay.js';

const ROOT = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/%20/g, ' ');
const BASE = 'https://macrofxmodel-production.up.railway.app';
const WRITE = process.argv.includes('--write');
const SERVER_FROM = '2026-12-07';   // the server archives this day onwards itself
const OUT = join(ROOT, 'oi_recon/out');
const STEMS = Object.fromEntries(Object.keys(OI_PRODUCT_SPEC).map(k => [k.replace(/\//g, '_'), k]));
const quiet = async fn => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return await fn(); } finally { console.log = l; console.warn = w; } };

const dirs = readdirSync(OUT).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d < SERVER_FROM && existsSync(join(OUT, d, 'quikstrike_secondary'))).sort();
console.log(`${dirs.length} capture days ${dirs[0]} → ${dirs.at(-1)}`);

// capture time per day: the last sweep's stamp (asof.json "updated", else the newest sweep_*.json name)
const capTime = d => {
  const dir = join(OUT, d, 'quikstrike_secondary');
  let s = null; try { s = JSON.parse(readFileSync(join(dir, 'asof.json'), 'utf8')).updated; } catch { /* */ }
  if (!s) s = readdirSync(dir).filter(f => /^sweep_\d{8}T\d{6}Z\.json$/.test(f)).sort().at(-1)?.slice(6, 22);
  const m = s && s.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
};

// OANDA M5 bars per product over the whole span, once
const bars = {};
const from = dirs[0], to = dirs.at(-1);
// month by month with retries: OANDA times out (HTTP 504) on a two-month M5 request now and then, and an empty answer must not read as "no price"
const months = []; for (let a = from; a <= to;) { const e = new Date(Math.min(Date.parse(to), Date.parse(a) + 29 * 864e5)).toISOString().slice(0, 10); months.push([a, e]); a = new Date(Date.parse(e) + 864e5).toISOString().slice(0, 10); }
for (const [stem, sym] of Object.entries(STEMS)) {
  const oa = OI_PRODUCT_SPEC[sym].oanda; bars[stem] = [];
  for (const [a, e] of months) {
    let v = null;
    for (let k = 0; k < 4 && !v; k++) { try { const j = await (await fetch(`${BASE}/api/ohlc-range?symbol=${oa}&from=${a}&to=${e}&granularity=M5`)).json(); if (j.values?.length) v = j.values; } catch { /* retry */ } if (!v) await new Promise(r => setTimeout(r, 3000)); }
    if (!v) { console.error(`${sym} ${a}..${e}: no candles after 4 tries — stopping, nothing written`); process.exit(1); }
    bars[stem].push(...v.map(c => [c.t * 1000, +c.close]));
  }
  console.log(`${sym.padEnd(11)} ${bars[stem].length} M5 bars`);
}
// the last close at or before the capture; a weekend capture (Saturday morning) takes Friday's close, so look back up to 60 hours
const spotAt = (stem, ms) => { const b = bars[stem]; let best = null; for (const x of b) { if (x[0] > ms) break; best = x; } return best && ms - best[0] <= 60 * 3600e3 ? best[1] : null; };

const rd = (dir, stem, box) => { try { const t = readFileSync(join(dir, `${stem}_${box}.tsv`), 'utf8'); return t.trim() ? t : null; } catch { return null; } };
let wrote = 0, skipped = 0;
for (const d of dirs) {
  const have = await (await fetch(`${BASE}/api/kv/get?key=oi_raw_cmdty_${d}`)).json().catch(() => null);
  if (have && !have.miss && have.data && Object.keys(have.data).length) { console.log(d, 'already archived — left alone'); skipped++; continue; }
  const dir = join(OUT, d, 'quikstrike_secondary'), t = capTime(d);
  const day = {}, notes = [];
  for (const [stem, sym] of Object.entries(STEMS)) {
    const rawOI = rd(dir, stem, 'rawOI'); if (!rawOI) continue;
    const spot = t ? spotAt(stem, t) : null;
    if (!(spot > 0)) { notes.push(`${sym}: no OANDA price at capture`); continue; }
    const e = { rawOI, rawChg: rd(dir, stem, 'rawChg'), rawVol: rd(dir, stem, 'rawVol'), rawIV: rd(dir, stem, 'rawIV'), rawIVTerm: rd(dir, stem, 'rawIVTerm'),
      spot, futures: null, basis: null, dte: null, savedAtMs: t };
    // build it once with the replay's own code: a day that will not build is not archived
    const r = await quiet(() => replayOiDay(e, { sym, sigmaPct: null }));
    if (r.error) { notes.push(`${sym}: ${r.error}`); continue; }
    if (Math.abs(r.spot / spot - 1) > 1e-6) { notes.push(`${sym}: spot moved in the build`); continue; }
    day[sym] = e;
    notes.push(`${sym} ${r.lines.length}`);
  }
  console.log(d, new Date(t).toISOString().slice(11, 16), Object.keys(day).length, 'markets ·', notes.join(' · '));
  if (!WRITE || !Object.keys(day).length) continue;
  const res = await fetch(`${BASE}/api/kv/set`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: `oi_raw_cmdty_${d}`, data: day, timestamp: Date.now() }) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.ok === false) { console.error(d, 'WRITE FAILED', res.status, JSON.stringify(out)); process.exit(1); }
  wrote++;
}
console.log(WRITE ? `wrote ${wrote} days, ${skipped} already there` : `dry run: ${dirs.length - skipped} days would be written (re-run with --write)`);
