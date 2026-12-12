#!/usr/bin/env node
/**
 * Build backfill/surprise_hole_fill.json: the surprise store's 2025-04..2026-09 hole, ForexFactory-named, from Nasdaq's calendar
 * (js/surpriseHoleFill.js says why this source and how names are matched). Run offline; the server merges the file once (server.js _holeFillRun).
 *
 *   node scripts/build_surprise_hole_fill.mjs --nasdaq-dir <dir> [--store <file>]
 *
 * <dir> holds Nasdaq's daily lists as fetched, one file per ?date= (YYYY-MM-DD.json, the body of
 * https://api.nasdaq.com/api/calendar/economicevents?date=YYYY-MM-DD), from a few months before the hole (2024-10-01) to its end. The lists are NOT committed (about
 * 15 MB). The file's mtime is taken as the fetch instant: Nasdaq's clock is Eastern at the offset of the FETCH (js/calendarFeed.js parseNasdaq).
 *
 * Before writing, the mapping is checked: (A) over the ForexFactory archive's last months (first list..2025-04-04) against the archive's own
 * prints, and (B, with --store = a saved GET /api/econ-surprise?history=1) over the tracked calendar_events_nasdaq.csv (2026-07-03 on) against
 * the live store's prints. A series is kept when A (or, where A finds fewer than 2 prints, A and B together) finds at least 2 of its prints and
 * the actual agrees on 90% or more of them. The CSV
 * is used only for check B: it drops units ("-0.1" for "-0.1%", "1.9325e+10" for "19.33B"), so the stored rows take the lists' own text.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { parseNasdaq } from '../js/calendarFeed.js';
import { holeRows, MAP, HOLE } from '../js/surpriseHoleFill.js';
import { parseCalNumber, seriesKey } from '../js/econSurprise.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'backfill', 'surprise_hole_fill.json');
const ARCHIVE = path.join(ROOT, 'backfill', 'surprise_backfill.json');
const CSV = path.join(ROOT, 'calendar_events_nasdaq.csv');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const dir = arg('--nasdaq-dir');
if (!dir || !fs.existsSync(dir)) { console.error('usage: node scripts/build_surprise_hole_fill.mjs --nasdaq-dir <dir of YYYY-MM-DD.json>'); process.exit(1); }

// 1. Nasdaq rows: the fetched lists (the fill), and the tracked CSV (check B only)
const parsed = [];
const files = fs.readdirSync(dir).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
for (const f of files) {
  const p = path.join(dir, f);
  try { parsed.push(...parseNasdaq(JSON.parse(fs.readFileSync(p, 'utf8')), f.slice(0, 10), { fetchMs: fs.statSync(p).mtimeMs })); } catch (e) { console.warn(`skip ${f}: ${e.message}`); }
}
function* csvRows(text) {
  let i = 0, field = '', row = [], q = false;
  while (i < text.length) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue; } q = false; i++; continue; } field += c; i++; continue; }
    if (c === '"') { q = true; i++; continue; }
    if (c === ',') { row.push(field); field = ''; i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { row.push(field); yield row; row = []; field = ''; i++; continue; }
    field += c; i++;
  }
  if (field.length || row.length) { row.push(field); yield row; }
}
const csvParsed = [];
if (fs.existsSync(CSV)) {
  const it = csvRows(fs.readFileSync(CSV, 'latin1')); const h = it.next().value; const col = Object.fromEntries(h.map((x, i) => [x.trim(), i]));
  for (const r of it) {
    const dt = String(r[col.datetime_raw] ?? '').trim(); if (dt.length < 16) continue;   // date-only rows are holidays / untimed
    const ms = Date.parse(dt.replace(' ', 'T') + 'Z'); if (!Number.isFinite(ms)) continue;
    csvParsed.push({ ms, country: String(r[col.country] ?? '').trim(), event: String(r[col.event] ?? '').trim(), raw: { actual: r[col.actual] ?? null, consensus: r[col.consensus] ?? null, previous: r[col.previous] ?? null } });
  }
}
console.log(`Nasdaq rows: ${parsed.length} from ${files.length} lists (${files[0] ?? '-'} .. ${files.at(-1) ?? '-'}); ${csvParsed.length} CSV rows for check B`);

// 2. the archive: impact per series, and the check
const pack = JSON.parse(fs.readFileSync(ARCHIVE, 'utf8'));
const archive = pack.rows.map(a => Object.fromEntries(pack.cols.map((c, i) => [c, a[i]])));
const impact = new Map(); for (const r of archive) impact.set(seriesKey(r), r.impact);
const impactOf = (c, ff) => impact.get(seriesKey({ country: c, event: ff })) ?? 'high';
const num = v => /^\s*-?[\d.]+e[+-]?\d+\s*$/i.test(String(v ?? '')) ? Number(v) : parseCalNumber(v);   // the CSV writes some values in e-notation
// equal, or for levels (|v| >= 1000: '8.10M' against Nasdaq's '8.098M') within the archive's rounding, 0.5%
const same = (a, b) => { const x = num(a), y = num(b); return x != null && y != null && Math.abs(x - y) <= 1e-9 + Math.abs(y) * (Math.abs(y) >= 1000 ? 0.005 : 1e-6); };
const check = (rows, refs, since) => {
  const out = new Map();
  for (const [c, ff] of MAP) out.set(seriesKey({ country: c, event: ff }), { n: 0, matched: 0, actual: 0, consensus: 0 });
  for (const a of refs.filter(r => r.ms >= since)) {
    const s = out.get(seriesKey(a)); if (!s) continue;
    s.n++;
    const m = rows.find(r => seriesKey(r) === seriesKey(a) && Math.abs(r.ms - a.ms) <= 36 * 3600e3); if (!m) continue;
    s.matched++; if (same(m.actual, a.actual)) s.actual++; if (same(m.estimate, a.estimate)) s.consensus++;
  }
  return out;
};
// at least 2 prints found, the actual equal on 90% or more of them. A alone decides once it has 2 prints: B's reference is the live store, which
// has its own faults (2026-12-12: US PPI m/m 1.3% on both 2026-10-15 and 2026-11-13, Nasdaq 0.3% on 11-13; the shifted payrolls), and the CSV's
// e-notation levels ('1.221e+06') break the pair-by-size rule; B is the fallback for series the archive's last months do not carry.
const pass = (a, b) => {
  const [m, e] = (a?.matched ?? 0) >= 2 ? [a.matched, a.actual] : [(a?.matched ?? 0) + (b?.matched ?? 0), (a?.actual ?? 0) + (b?.actual ?? 0)];
  return m >= 2 && e / m >= 0.9;
};
const A_FROM = files[0]?.slice(0, 10) ?? '2025-01-02';   // the first list = New York's previous day
const c1 = check(holeRows(parsed, { from: A_FROM, to: '2025-04-05', impactOf }), archive, Date.parse(A_FROM + 'T00:00:00Z'));
// --store <file>: GET /api/econ-surprise?history=1 saved to a file (read-only route); its ForexFactory-named rows from 2026-07 are the second check
const storeFile = arg('--store');
let c2 = null;
if (storeFile) {
  const series = JSON.parse(fs.readFileSync(storeFile, 'utf8')).series ?? {};
  const refs = Object.entries(series).flatMap(([k, v]) => v.map(x => ({ country: k.split('|')[0], event: k.slice(k.indexOf('|') + 1), ms: x.ms, actual: x.actual, estimate: x.estimate })));
  c2 = check(holeRows(csvParsed, { from: '2026-07-01', to: '2027-01-01', impactOf }), refs, Date.parse('2026-07-01T00:00:00Z'));
}
const keep = new Set(), report = {};
console.log(`\nCheck: prints in the reference / found / actual equal / consensus equal. A = ForexFactory archive ${A_FROM}..2025-04-04; B = live store 2026-07..`);
for (const k of [...c1.keys()].sort()) {
  const a = c1.get(k), b = c2?.get(k), ok = pass(a, b);
  if (ok) keep.add(k);
  report[k] = { archive: a, ...(b ? { store: b } : {}), kept: ok };
  const f = s => s ? `${String(s.n).padStart(3)} ${String(s.matched).padStart(3)} ${String(s.actual).padStart(3)} ${String(s.consensus).padStart(3)}` : '      -        ';
  console.log(`  ${ok ? 'keep' : 'DROP'}  ${k.padEnd(44)} A ${f(a)}   B ${f(b)}`);
}

// 3. the hole
const rows = holeRows(parsed, { from: HOLE.from, to: HOLE.to, impactOf }).filter(r => keep.has(seriesKey(r)));
const COLS = ['country', 'event', 'impact', 'ms', 'estimate', 'prev', 'actual', 'src'];
const body = rows.map(r => COLS.map(c => r[c] ?? null));
const version = crypto.createHash('sha1').update(JSON.stringify(body)).digest('hex').slice(0, 12);
const out = {
  source: `Nasdaq economic calendar daily lists ${files[0]?.slice(0, 10) ?? '-'}..${files.at(-1)?.slice(0, 10) ?? '-'} + calendar_events_nasdaq.csv; ForexFactory names (js/surpriseHoleFill.js MAP)`,
  version, builtAt: new Date().toISOString(), from: HOLE.from, to: HOLE.to, count: rows.length, check: report, cols: COLS, rows: body,
};
fs.writeFileSync(OUT, JSON.stringify(out));
const months = new Map(); for (const r of rows) { const k = seriesKey(r); if (!months.has(k)) months.set(k, new Set()); months.get(k).add(r.time.slice(0, 7)); }
console.log(`\nwrote ${rows.length} prints, ${months.size} series, ${[...months.values()].reduce((a, s) => a + s.size, 0)} series-months -> ${path.relative(ROOT, OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB, version ${version})`);
for (const [k, s] of [...months].sort()) console.log(`  ${k.padEnd(44)} ${String(s.size).padStart(2)} months  ${[...s].sort()[0]}..${[...s].sort().at(-1)}`);
