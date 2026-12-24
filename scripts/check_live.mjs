// node scripts/check_live.mjs [--no-wait]: after a push to main, wait until this commit is the one running, then ask the live site for its own check after publishing
// (js/core/publishedCheck.js, GET /api/core/published-check). Exit 0 = CLEAN, 1 = faults, 2 = could not check. Read only.
import { execSync } from 'node:child_process';
const B = process.env.JARVIS_SITE ?? 'https://macrofxmodel-production.up.railway.app', sleep = ms => new Promise(r => setTimeout(r, ms));
const get = async p => { const r = await fetch(B + p, { signal: AbortSignal.timeout(120_000) }); if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`); return r.json(); };
const want = execSync('git rev-parse origin/main', { encoding: 'utf8' }).trim(), t0 = Date.now();
if (!process.argv.includes('--no-wait')) {
  let sha = null;
  while (Date.now() - t0 < 15 * 60_000) { try { sha = (await get('/api/version')).sha; } catch { sha = null; } if (sha === want) break; await sleep(15_000); }
  if (sha !== want) { console.log(`NOT CHECKED: after 15 minutes the site runs ${String(sha).slice(0, 9)}, not ${want.slice(0, 9)}`); process.exit(2); }
  console.log(`running ${want.slice(0, 9)}; giving its start-up work 3 minutes`); await sleep(180_000);
}
try {
  const r = await get('/api/core/published-check'), all = [...r.page, ...r.readers, ...(r.missing ? [r.missing] : [])];
  console.log(`issue ${r.issue?.id ?? 'none'} (its words held against the core: ${r.issue?.textChecked ? 'yes' : 'no, written over 90 minutes ago'}); ${Object.keys(r.core).length} numbers on ${r.routes.length} routes`);
  for (const x of all) console.log(`  FAULT ${x.text}`);
  console.log(all.length ? `${all.length} FAULT(S)` : 'CLEAN'); process.exitCode = all.length ? 1 : 0;
} catch (e) { console.log(`NOT CHECKED: ${e.message}`); process.exitCode = 2; }
