// scripts/unused_findings.mjs: which VALIDATED findings does nothing live use? (owner 2026-12-23: a review found tested analysis sitting on pages nothing
// else reads; this is the standing check so it cannot build up unseen). REPORT ONLY: it always exits 0 and no build depends on what it lists.
//
//   node scripts/unused_findings.mjs            the list, families collapsed
//   node scripts/unused_findings.mjs --json     the same as JSON
//   node scripts/unused_findings.mjs --used     also where each used one is cited
//
// VALIDATED = the Evidence Book verdict is validated AND the code audit has not reopened it or left it untraced (js/evidenceAudit.js).
// USED = its id is written in the code (comments do not count) of a live reader: the desk terminal, today.html, a core dataset, Helix, the Ask agent, the
// newsletters or the server. A page of its own (atlas.html, daily-plan.html ...) is not a live reader: those are listed as "only on its own page".
// A family (the same study per instrument) is one line, and is used when any member is.
// WHAT IT CANNOT SEE: a finding whose NUMBER is live while its id is not written beside it (the vol clock may use a result without naming it), and panels that
// look findings up by market (evidenceFor) rather than by id. So a line here means "nobody cites it", which is the question, not "it is certainly wasted".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TOKENS = new Set(['eurusd', 'gbpusd', 'usdjpy', 'audusd', 'nzdusd', 'usdcad', 'usdchf', 'eurjpy', 'gbpjpy', 'audjpy', 'eurgbp', 'usdmxn', 'usdnok', 'usdsek', 'gold', 'silver', 'copper', 'platinum', 'palladium', 'wti', 'brent', 'oil', 'natgas', 'nq', 'nas100', 'spx', 'spx500', 'sp500',
  'es', 'gc', 'rty', 'ym', 'us30', 'dow', 'us2000', 'russell', 'de30', 'dax', 'uk100', 'ftse', 'btc', 'btcusd', 'eur', 'gbp', 'jpy', 'aud', 'nzd', 'cad', 'chf', 'usd', 'mxn', '6e', '6b', '6j', '6a', '6c', 'fx', 'idx', 'index', 'indices', 'metals', 'energy', '1d', '5d', '20d', 'xau', 'xag',
  'zb', 'zf', 'zn', 'zt', 'cl', 'ng', 'si', 'hg', 'pl', 'pa', 'corn', 'wheat', 'soybean', 'sugar', 'fut', 'cfd']);
const CCY = '(?:eur|gbp|jpy|aud|nzd|cad|chf|usd|nok|sek|mxn)', PAIR = new RegExp(`^${CCY}${CCY}$`);
/** "cboe-vol-range-ovx-wti-1d" -> "cboe-vol-range-ovx-*-*": the same study per instrument or horizon is one family. */
export const familyOf = id => String(id).split('-').map(t => (TOKENS.has(t.toLowerCase()) || PAIR.test(t.toLowerCase()) ? '*' : t)).filter((t, i, a) => t !== '*' || a[i - 1] !== '*').join('-');
/** The file's code without its comments (block, and // at a line's start or after a space: a URL's // follows a colon and stays). */
export const stripComments = s => String(s).replace(/<!--[\s\S]*?-->/g, ' ').replace(/(^|[^:'"`\\/])\/\*[\s\S]*?\*\//g, '$1 ').replace(/(^|[\s;{}(),])\/\/[^\n]*/g, '$1');

/** entries: the ledger; audit(id): 'stands' | 'resolved' | 'reopened' | 'unverified' | null; files: { live: { name: text }, own: { name: text } }. */
export function report(entries, audit, files) {
  const good = entries.filter(e => e.verdict === 'validated' && !e.deflated && !['reopened', 'unverified'].includes(audit(e.id)));
  const words = Object.fromEntries(['live', 'own'].map(k => [k, Object.entries(files[k]).map(([name, t]) => { const s = stripComments(t); return { name, ids: new Set(s.match(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+/g) ?? []), prefixes: [...s.matchAll(/`([a-z0-9]+(?:-[a-z0-9]+)*-)\$\{/g)].map(m => m[1]) }; })]));
  const where = (id, k) => words[k].filter(w => w.ids.has(id) || w.prefixes.some(p => p.split('-').length > 2 && id.startsWith(p))).map(w => w.name);
  const fam = new Map();
  for (const e of good) { const f = familyOf(e.id), g = fam.get(f) ?? { family: f, ids: [], live: new Set(), own: new Set(), claim: e.claim, date: e.date, domain: e.domain }; g.ids.push(e.id); where(e.id, 'live').forEach(x => g.live.add(x)); where(e.id, 'own').forEach(x => g.own.add(x)); fam.set(f, g); }
  const all = [...fam.values()].map(g => ({ ...g, live: [...g.live], own: [...g.own] })), by = (a, b) => a.domain.localeCompare(b.domain) || a.family.localeCompare(b.family);
  return { validated: good.length, families: all.length, used: all.filter(g => g.live.length).sort(by), ownPageOnly: all.filter(g => !g.live.length && g.own.length).sort(by), nowhere: all.filter(g => !g.live.length && !g.own.length).sort(by) };
}

/** The files read. LIVE: what the owner or Helix sees or hears each day. OWN: every other page at the top of the repo. */
export function readFiles(root) {
  const rd = f => fs.readFileSync(path.join(root, f), 'utf8'), walk = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(js|html)$/.test(e.name) ? [`${d}/${e.name}`] : []));
  const NOT = /(?:^js\/core\/(?:registry|catalogue)\.js|deskEvidence|evidenceAudit|infoMap|siteApiMap|feedCoverage|commandHub|volLayerResearch)/;   // the ledger, its copies and the indexes that list everything
  const live = [...walk('js/terminal'), ...walk('js/core'), ...walk('js/jarvis'), ...fs.readdirSync(path.join(root, 'js')).filter(f => /^(?:deskAsk|newsletter|helix|globalRead|desk(?:Watch|Alerts|Update)|rangePressure|volClock|liveLayer|marketLive|releasePlaybook|dayShape|stateLayers|dailyRead|stateRoutes).*\.js$/.test(f)).map(f => `js/${f}`), 'desk-terminal.html', 'today.html', 'server.js'].filter(f => !NOT.test(f) && fs.existsSync(path.join(root, f)));
  const own = fs.readdirSync(root).filter(f => /\.html$/.test(f) && !live.includes(f) && !/^(?:evidence|research|core-brain)/.test(f));
  return { live: Object.fromEntries(live.map(f => [f, rd(f)])), own: Object.fromEntries(own.map(f => [f, rd(f)])) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { DESK_EVIDENCE } = await import('../js/deskEvidence.js'), { auditStatus } = await import('../js/evidenceAudit.js');
  const r = report(DESK_EVIDENCE, auditStatus, readFiles(root));
  if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 1));
  else {
    const line = g => `  ${g.domain.padEnd(12)} ${g.family}${g.ids.length > 1 ? ` (${g.ids.length})` : ''}${g.own.length && !g.live.length ? `  [${g.own.join(', ')}]` : ''}\n               ${String(g.claim).slice(0, 170)}`;
    console.log(`${r.validated} validated entries (audit not against them) in ${r.families} families: ${r.used.length} cited by something live, ${r.ownPageOnly.length} only on a page of their own, ${r.nowhere.length} nowhere.\n`);
    console.log(`ONLY ON A PAGE OF THEIR OWN (${r.ownPageOnly.length})\n${r.ownPageOnly.map(line).join('\n')}\n`);
    console.log(`CITED NOWHERE (${r.nowhere.length})\n${r.nowhere.map(line).join('\n')}`);
    if (process.argv.includes('--used')) console.log(`\nUSED (${r.used.length})\n${r.used.map(g => `  ${g.family}: ${g.live.slice(0, 4).join(', ')}`).join('\n')}`);
  }
}
