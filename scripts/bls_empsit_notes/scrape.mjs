#!/usr/bin/env node
/**
 * The notes of every BLS Employment Situation release since 2008 (js/empsitNotes.js), from the Internet Archive's copies of
 * bls.gov (bls.gov refuses automated fetches). Writes backfill/bls_empsit_notes.json, which the server reads for the jobs
 * read's history (US reports flagged for hurricanes, strikes, shutdowns, benchmarks). One request every 3 s, resumable:
 * a release already in the output file is not fetched again.
 *
 *   node scripts/bls_empsit_notes/scrape.mjs            (run at below-normal priority: CLAUDE.md)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEmpsit, NOTES_VERSION } from '../../js/empsitNotes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'backfill', 'bls_empsit_notes.json');
// the release texts, kept locally (data/ is not tracked) so a parser change re-reads them without the network: --reparse
const CACHE = path.join(ROOT, 'data', 'bls_empsit_text');
fs.mkdirSync(CACHE, { recursive: true });
const REPARSE = process.argv.includes('--reparse');
const UA = { 'User-Agent': 'macro-research-script/1.0' };
const WB = u => `https://web.archive.org/web/2026id_/${u}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(60_000) }); if (r.ok) return r.text(); if (r.status === 404) return null; } catch { /* retried */ }
    await sleep(10_000 * (i + 1));
  }
  return null;
}

const out = !REPARSE && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { version: NOTES_VERSION, source: 'bls.gov Employment Situation via web.archive.org', releases: {} };
const list = await get(WB('https://www.bls.gov/bls/news-release/empsit.htm'));
if (!list) { console.error('could not read the release list'); process.exit(1); }
const files = [...new Set([...list.matchAll(/archives\/empsit_(\d{8})\.htm/g)].map(m => m[1]))]
  .map(d => ({ file: d, date: `${d.slice(4)}-${d.slice(0, 2)}-${d.slice(2, 4)}` })).sort((a, b) => (a.date < b.date ? -1 : 1));
console.log(`${files.length} releases listed, ${Object.keys(out.releases).length} already read`);
let n = 0;
for (const f of files) {
  if (out.releases[f.date]) continue;
  const cached = path.join(CACHE, `empsit_${f.file}.txt`);
  let html = fs.existsSync(cached) ? fs.readFileSync(cached, 'utf8') : null;
  const fetched = !html;
  if (fetched) { html = await get(WB(`https://www.bls.gov/news.release/archives/empsit_${f.file}.htm`)); if (html) fs.writeFileSync(cached, html); }
  const p = html ? parseEmpsit(html) : null;
  out.releases[f.date] = p && (p.headline || p.boxes.length || p.revision) ? { month: p.month, headline: p.headline, boxes: p.boxes, effects: p.effects, revision: p.revision, tags: p.tags, distortion: p.distortion, method: p.method }
    : { missing: true };
  if (p && p.releaseDate && p.releaseDate !== f.date) out.releases[f.date].dateMismatch = p.releaseDate;
  if (++n % 10 === 0) { out.builtAt = new Date().toISOString(); fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); console.log(`${f.date} (${n} read)`); }
  if (fetched) await sleep(3000);
}
out.builtAt = new Date().toISOString();
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
const R = Object.values(out.releases);
console.log(`done: ${R.length} releases, ${R.filter(r => r.missing).length} missing, ${R.filter(r => r.distortion).length} with a one-off, ${R.filter(r => r.method).length} with a method change`);
