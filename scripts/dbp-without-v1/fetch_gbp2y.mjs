// dbp-without-v1: GBP 2y history for the engine's policy proxy. The live engine's GBP source (js/yield2y.js fetchUk2y,
// since 2026-12-03) is the BoE GLC nominal spot curve at 2y, but its archive read keeps only the 2025-to-present
// workbook. This reads the SAME archive zip's earlier workbooks (same parser, parseGlcSpotRows) and merges them under the
// fetched series. Public, read-only.   BEB_INP=<dir> node scripts/dbp-without-v1/fetch_gbp2y.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { BOE_GLC_ARCHIVE_URL, parseGlcSpotRows, pickGlcSpotSheet } from '../../js/yield2y.js';
import { readEntry, listEntries } from '../../js/zipRead.js';
const out = process.env.BEB_INP;
const XL = createRequire(import.meta.url)('xlsx');
const r = await fetch(BOE_GLC_ARCHIVE_URL, { headers: { 'User-Agent': 'Mozilla/5.0 (research script)' }, signal: AbortSignal.timeout(600_000) });
if (!r.ok) throw new Error(`HTTP ${r.status}`);
const buf = Buffer.from(await r.arrayBuffer());
const names = listEntries(buf).map(e => e.name ?? e.fileName ?? e);
console.log('entries', names);
let pts = [];
for (const n of names.filter(n => /GLC Nominal daily data/i.test(String(n)))) {
  const data = readEntry(buf, String(n)).data;
  const wb = XL.read(data, { type: 'buffer', bookSheets: true }), sh = pickGlcSpotSheet(wb.SheetNames);
  const rows = XL.utils.sheet_to_json(XL.read(data, { type: 'buffer', sheets: [sh] }).Sheets[sh], { header: 1, raw: true, defval: null });
  const p = parseGlcSpotRows(rows); console.log(n, p.length, p[0]?.date, p.at(-1)?.date); pts.push(...p);
}
const cur = JSON.parse(fs.readFileSync(`${out}/y2_GBP.json`, 'utf8')).points;
const first = cur[0]?.date ?? '9999';
const m = new Map(); for (const p of pts.filter(p => p.date >= '2009-01-01' && p.date < first)) m.set(p.date, p);
const all = [...[...m.values()].sort((a, b) => (a.date < b.date ? -1 : 1)), ...cur];
fs.writeFileSync(`${out}/y2_GBP.json`, JSON.stringify({ ccy: 'GBP', fetchedAt: new Date().toISOString(), note: 'BoE GLC nominal spot 2y: archive workbooks + live fetch', points: all }));
console.log('GBP', all.length, all[0]?.date, all.at(-1)?.date);
