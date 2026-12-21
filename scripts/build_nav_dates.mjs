// scripts/build_nav_dates.mjs: when each page was added and last changed, for the command strip's search (js/commandHub.js).
//
// Writes js/navDates.json: { generated, files: { "<path>": ["<added YYYY-MM-DD>", "<last changed YYYY-MM-DD>", "<the page's title>"] } } for every tracked .html file.
// The dates are git commit dates. One pass over the whole history, so it needs a full clone: on a shallow clone (a cloud session, a default
// CI checkout) the "added" date of an older page would be the edge of the clone, so the script refuses to write unless --allow-shallow is given.
// The server has no git history, which is why this is a committed file: .github/workflows/info-map-refresh.yml regenerates it nightly.
//
//   node scripts/build_nav_dates.mjs            write the file
//   node scripts/build_nav_dates.mjs --check    print what would change, write nothing
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'js', 'navDates.json');

/** Pure: `git log --format=@@%cs --name-only` output (newest first) -> { file: [added, changed] }. */
export function parseLog(out) {
  const files = {};
  for (const blk of String(out).split('@@').slice(1)) {
    const [d, ...rows] = blk.split(/\r?\n/);
    const date = d.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    for (const f of rows) {
      if (!f) continue;
      if (!files[f]) files[f] = [date, date];   // first seen walking back = the last change
      else files[f][0] = date;                  // each older commit moves "added" back
    }
  }
  return files;
}

const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'ignore'] });

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const shallow = git(['rev-parse', '--is-shallow-repository']).trim() === 'true';
  if (shallow && !process.argv.includes('--allow-shallow')) {
    console.error('[nav-dates] this clone is shallow, so "added" dates would be wrong. Run: git fetch --filter=blob:none --unshallow origin main');
    process.exit(1);
  }
  const all = parseLog(git(['log', '--format=@@%cs', '--name-only', '--no-renames', '--', '*.html']));
  const tracked = new Set(git(['ls-files', '*.html']).split(/\r?\n/).filter(Boolean));
  const titleOf = f => { try { const m = /<title>([^<]*)<\/title>/i.exec(fs.readFileSync(path.join(root, f), 'utf8').slice(0, 4000)); return m ? m[1].replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 120) : ''; } catch { return ''; } };
  const files = Object.fromEntries(Object.keys(all).filter(f => tracked.has(f)).sort().map(f => [f, [...all[f], titleOf(f)]]));
  const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { files: {} };
  const changed = Object.keys(files).filter(f => JSON.stringify(files[f]) !== JSON.stringify(prev.files?.[f])).length;
  console.log(`[nav-dates] ${Object.keys(files).length} pages, ${changed} changed since the stored file`);
  if (process.argv.includes('--check') || changed === 0 && Object.keys(prev.files ?? {}).length === Object.keys(files).length) process.exit(0);
  fs.writeFileSync(OUT, JSON.stringify({ generated: new Date().toISOString().slice(0, 10), files }) + '\n');
}
