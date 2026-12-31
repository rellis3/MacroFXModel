#!/usr/bin/env node
// scripts/build_site_maps.mjs: the page map and the API map, generated from the code (owner, 2026-12-31: "build the page map and retire
// the site map", and the same for the API "including what data it shares and how, like a YAML Swagger, so future analysis can see what's
// available fast"). Nothing here is hand-kept: re-run it and both maps follow the code.
//
//   node scripts/build_site_maps.mjs          writes PAGE_MAP.md, API_MAP.md, MODULE_MAP.md, DATA_MAP.md, docs/openapi.yaml and js/siteMapData.json (the pop-up's data)
//   node scripts/build_site_maps.mjs --check  prints the counts only
//
// Sources, all read, none edited:
//   routes      every app.get/post/... in server.js and the js/ route modules (path, method, file:line, the comment above it)
//   layer       js/core/catalogue.js CATALOGUE, js/core/engines.js ENGINES, js/core/registry.js DATASETS (dataset name, shape, module, source)
//   words       the dataset / engine name, else the old API Map pop-up's description (archived), else the comment above the route
//   readers     every '/api/...' string in the pages and js modules, matched to a route
//   pages       root *.html: <title>, meta description, else the retired Site Map's line (plans/archive/SITE_MAP_2026-11-22.md), else the old
//               pop-up's (plans/archive/SITE_API_MAP_POPUP_2026-12-31.js.txt);
//               standing from js/pageVerdicts.js (GONE, and the menu's Null / Retired lists in js/commandHub.js); the menu each page is in;
//               the information families (js/infoMap.js FAMILIES) and their Evidence Book verdicts (js/deskEvidence.js)
//   terminal    the Desk Terminal's surfaces (js/terminal/tabRegistry.js SURFACES)
// Pure apart from reading files and one `git log` pass for page dates. Never fails a push.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const rd = p => { try { return readFileSync(join(ROOT, p), 'utf8'); } catch { return ''; } };
const imp = p => import(pathToFileURL(join(ROOT, p)).href);
const git = a => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
const today = new Date().toISOString().slice(0, 10);
const one = s => String(s ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s = one(s)).length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
const md = s => String(s ?? '').replace(/\|/g, '\\|');

const files = git(['ls-files']).split('\n').filter(Boolean);
const SKIP = /(^|\/)(node_modules|scratchpad|archive|output|worktrees)\//;
const jsFiles = files.filter(f => /\.(m?js)$/.test(f) && !/\.test\.m?js$/.test(f) && !SKIP.test(f));
const pages = files.filter(f => /^[^/]+\.html$/.test(f)).sort();

// ---------- core metadata ----------
const { CATALOGUE, LAYER_NAMES } = await imp('js/core/catalogue.js');
const { ENGINES, NO_SWEEP } = await imp('js/core/engines.js');
const { DATASETS, ENVELOPE, ENVELOPE_OPTIONAL, WRAPPED_ROUTE, GLOBAL_ROUTES } = await imp('js/core/registry.js');
const { GONE, pageStandings } = await imp('js/pageVerdicts.js');
const { FAMILIES } = await imp('js/infoMap.js');
const { DESK_EVIDENCE } = await imp('js/deskEvidence.js');
const { SURFACES } = await imp('js/terminal/tabRegistry.js');

const meta = new Map();   // path -> { layer, name, shape, module, builtOn, cadenceH, kind }
const put = (p, o) => meta.set(p, { ...(meta.get(p) ?? {}), ...Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== '')) });
for (const [p, l] of Object.entries(CATALOGUE)) put(p, { layer: l });
for (const p of GLOBAL_ROUTES) put(p, { name: 'Core helper route (belongs to no one dataset)' });
for (const [k, e] of Object.entries(ENGINES)) put(e.path, { layer: e.layer, name: e.name, cadenceH: e.cadenceH, kind: 'engine', engineKey: k, wrapped: !NO_SWEEP.has(k) });
for (const [k, d] of Object.entries(DATASETS)) for (const [role, p] of Object.entries(d.routes ?? {})) {
  if (typeof p !== 'string') continue;
  put(p, { layer: d.layer, name: role === 'core' ? d.name : `${d.name} (${role})`, shape: d.shape, module: d.module, builtOn: d.builtOn, kind: 'dataset', dataset: k, status: d.status });
}

// ---------- the API Map modal's words (hand-written in its day; used only as a description source) ----------
const modal = new Map();
const POPUP_OLD = rd('plans/archive/SITE_API_MAP_POPUP_2026-12-31.js.txt') || rd('js/siteApiMap.js');   // the hand-kept pop-up's words, archived 2026-12-31
for (const m of POPUP_OLD.matchAll(/am-method[^>]*>(\w+)<\/span><span class="am-path">([^<]+)<\/span><span class="am-desc">([^<]*)</g)) modal.set(`${m[1]} ${m[2].trim()}`, one(m[3]));

// ---------- routes ----------
const RX = /\b(?:app|router|r|api)\.(get|post|put|delete|patch|all)\(\s*(['"`])(\/api\/[^'"`]+)\2/g;
const routes = new Map();   // "GET /api/x" -> route
for (const f of ['server.js', ...jsFiles.filter(f => f !== 'server.js')]) {
  const src = rd(f); if (!src.includes('/api/') || !/\.(get|post|put|delete|patch|all)\(/.test(src)) continue;
  const lines = src.split('\n');
  const starts = []; { let o = 0; for (const l of lines) { starts.push(o); o += l.length + 1; } }
  const lineAt = idx => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= idx) lo = m; else hi = m - 1; } return lo; };
  // a local helper that registers a route (const route = (path, ...) => app.get(path, ...)) counts as app.get for each call to it
  const helpers = [...src.matchAll(/(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*\(\s*([A-Za-z_$][\w$]*)[^)]*\)\s*=>\s*(?:app|router)\.(get|post|put|delete|patch|all)\(\s*\2\b/g)];
  const found = [...src.matchAll(RX)];
  for (const [, name, , verb] of helpers) for (const m of src.matchAll(new RegExp(`\\b${name.replace(/\$/g, '\\$')}\\(\\s*(['"\`])(\\/api\\/[^'"\`]+)\\1`, 'g'))) found.push(Object.assign([m[0], verb, m[1], m[2]], { index: m.index }));
  for (const m of found) {
    const method = m[1].toUpperCase(), path = m[3].split('?')[0];
    if (path.includes('${')) continue;
    const key = `${method} ${path}`; if (routes.has(key)) continue;
    const ln = lineAt(m.index);
    let note = '';
    const tail = /\/\/\s*(.+)$/.exec(lines[ln].slice(lines[ln].indexOf(m[3]) + m[3].length));
    const above = []; for (let i = ln - 1; i >= 0 && i >= ln - 4 && /^\s*(\/\/|\*|\/\*)/.test(lines[i]); i--) above.unshift(lines[i].replace(/^\s*(\/\/+|\/\*+|\*\/?)\s?/, ''));
    note = one(above.join(' ')) || one(tail?.[1]);
    routes.set(key, { method, path, file: f, line: ln + 1, note });
  }
}

// the Cloudflare worker answers some /api/ paths itself, before they reach the server (if (path === '/api/x'))
{
  const src = rd('_worker.js'); const lines = src.split('\n');
  lines.forEach((l, i) => { for (const m of l.matchAll(/path\s*===\s*['"](\/api\/[^'"]+)['"]/g)) { const key = `ALL ${m[1]}`; if (![...routes.keys()].some(k => k.endsWith(' ' + m[1]))) routes.set(key, { method: 'ALL', path: m[1], file: '_worker.js', line: i + 1, note: one(/\/\/\s*(.+)$/.exec(l)?.[1]) || 'Answered by the Cloudflare worker (_worker.js) before the request reaches the server' }); } });
}

// ---------- readers: '/api/...' strings in pages and modules ----------
const matcherOf = list => {
  const exact = new Map(), params = [];
  for (const p of list) {
    if (p.includes(':') || p.includes('*')) params.push([new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/:[A-Za-z_]\w*\\\?|:[A-Za-z_]\w*/g, '[^/]+') + '/?$'), p]);
    else exact.set(p, p);
  }
  return s => exact.get(s) ?? exact.get(s.replace(/\/$/, '')) ?? params.find(([rx]) => rx.test(s))?.[1] ?? null;
};
const allPaths = [...new Set([...routes.values()].map(r => r.path))].filter(p => !/^\/api\/(\*|:[A-Za-z_]\w*)$/.test(p));   // a catch-all would match every call
const match = matcherOf(allPaths);
const LIT = /\/api\/[A-Za-z0-9_\-./:${}]+/g;
const callsOf = new Map();   // file -> Set(route path)
for (const f of [...pages, ...jsFiles]) {
  if (f === 'server.js' || /Routes\.m?js$/.test(f)) continue;
  const src = rd(f); if (!src.includes('/api/')) continue;
  const set = new Set();
  for (const m of src.matchAll(LIT)) {
    const s = m[0].replace(/\$\{[^}]*\}?/g, 'X').replace(/[.]+$/, '').split('?')[0];
    const hit = match(s) ?? match(s.replace(/\/X.*$/, '')) ?? null;
    if (hit) set.add(hit);
  }
  if (set.size) callsOf.set(f, set);
}
const readersOf = new Map();
for (const [f, set] of callsOf) for (const p of set) { if (!readersOf.has(p)) readersOf.set(p, new Set()); readersOf.get(p).add(f); }

// ---------- pages ----------
const hubSrc = rd('js/commandHub.js');
const standing = pageStandings(hubSrc);
const menuOf = new Map(); { let menu = ''; for (const l of hubSrc.split('\n')) { const d = /id="chubDD(\w+)"/.exec(l); if (d) menu = d[1]; for (const m of l.matchAll(/data-href="([^"#?]+\.html)"/g)) if (!menuOf.has(m[1])) menuOf.set(m[1], menu); } }
const oldSite = new Map(); for (const m of rd('plans/archive/SITE_MAP_2026-11-22.md').matchAll(/^\|\s*`?\[?([\w.\-]+\.html)\]?[^|]*\|\s*([^|]+?)\s*\|/gm)) if (!oldSite.has(m[1])) oldSite.set(m[1], one(m[2]));
for (const m of rd('MD files/SITE_MAP.md').matchAll(/^\|\s*`?\[?([\w.\-]+\.html)\]?[^|]*\|\s*([^|]+?)\s*\|/gm)) if (!oldSite.has(m[1])) oldSite.set(m[1], one(m[2]));
const modalPage = new Map(); for (const m of POPUP_OLD.matchAll(/class="sm-item" href="([^"#?]+\.html)"[^>]*>\s*<span class="sm-item-name">([^<]*)<\/span>\s*<span class="sm-item-desc">([^<]*)</g)) if (!modalPage.has(m[1])) modalPage.set(m[1], { name: one(m[2]), desc: one(m[3]) });
const evById = new Map(DESK_EVIDENCE.map(e => [e.id, e]));
const famOf = new Map(); for (const fam of FAMILIES) for (const p of fam.pages ?? []) { if (!famOf.has(p)) famOf.set(p, []); famOf.get(p).push(fam); }
const lastChange = new Map(); {
  const log = git(['log', '--since=400.days', '--format=@%ad', '--date=short', '--name-only', '--', '*.html']);
  let d = ''; for (const l of log.split('\n')) { if (l.startsWith('@')) d = l.slice(1); else if (l && !l.includes('/') && !lastChange.has(l)) lastChange.set(l, d); }
}
// a page's own scripts, two levels deep (script src, ES imports, dynamic imports)
const depsOf = (f, src) => {
  const base = posix.dirname(f), out = new Set();
  for (const m of src.matchAll(/(?:src=|from\s+|import\()\s*['"]([^'"]+\.m?js)['"]/g)) { const p = posix.normalize(m[1].startsWith('/') ? m[1].slice(1) : posix.join(base, m[1])); if (existsSync(join(ROOT, p))) out.add(p); }
  return out;
};
const pageRows = pages.map(f => {
  const src = rd(f);
  const title = one(/<title>([^<]*)<\/title>/i.exec(src)?.[1]) || f;
  const desc = one(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i.exec(src)?.[1]) || oldSite.get(f) || modalPage.get(f)?.desc || one(/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(src)?.[1]);
  const seen = new Set([f]), q = [...depsOf(f, src)], apis = new Set(callsOf.get(f) ?? []);
  for (let depth = 0; depth < 2 && q.length; depth++) { const next = []; for (const d of q) { if (seen.has(d)) continue; seen.add(d); for (const p of callsOf.get(d) ?? []) apis.add(p); for (const n of depsOf(d, rd(d))) next.push(n); } q.splice(0, q.length, ...next); }
  const st = standing.get(f);
  const fams = famOf.get(f) ?? [];
  const ev = [...new Set(fams.flatMap(x => x.evidence ?? []))].map(id => evById.get(id)).filter(Boolean);
  const verdicts = {}; for (const e of ev) { const v = String(e.verdict ?? e.status ?? '').toLowerCase(); if (v) verdicts[v] = (verdicts[v] ?? 0) + 1; }
  const state = st ? (st.standing === 'null' ? 'no edge' : 'retired') : (f === 'desk-terminal.html' ? 'live (front door)' : menuOf.has(f) ? 'live' : 'not in a menu');
  return { f, title, desc, state, note: st?.note ?? '', successor: st?.successor?.href ?? st?.successor?.name ?? '', menu: menuOf.get(f) ?? '', apis: [...apis].sort(), fams: fams.map(x => x.name), verdicts, last: lastChange.get(f) ?? 'over 400 days' };
});

// ---------- outputs ----------
const layerOf = p => meta.get(p)?.layer ?? null;
const routeRows = [...routes.values()].map(r => {
  const m = meta.get(r.path) ?? {};
  const words = m.name || modal.get(`${r.method} ${r.path}`) || r.note || '';
  const readers = [...(readersOf.get(r.path) ?? [])].sort();
  return { ...r, layer: m.layer ?? null, words, shape: m.shape ?? '', module: m.module ?? '', builtOn: m.builtOn ?? '', cadenceH: m.cadenceH ?? null, kind: m.kind ?? '', readers };
}).sort((a, b) => (a.layer ?? 9) - (b.layer ?? 9) || a.path.localeCompare(b.path) || a.method.localeCompare(b.method));

const counts = { routes: routeRows.length, get: routeRows.filter(r => r.method === 'GET').length, datasets: Object.keys(DATASETS).length, engines: Object.keys(ENGINES).length,
  pages: pageRows.length, live: pageRows.filter(p => p.state.startsWith('live')).length, retired: pageRows.filter(p => p.state === 'retired').length, noEdge: pageRows.filter(p => p.state === 'no edge').length, orphan: pageRows.filter(p => p.state === 'not in a menu').length, gone: Object.keys(GONE).length, surfaces: SURFACES.length };
if (CHECK) { console.log(JSON.stringify(counts)); process.exit(0); }

const short = arr => arr.length > 6 ? `${arr.slice(0, 6).join(', ')} +${arr.length - 6}` : arr.join(', ');
const readerPages = r => r.readers.filter(x => x.endsWith('.html')), readerMods = r => r.readers.filter(x => !x.endsWith('.html'));

// API_MAP.md
{
  const o = [];
  o.push('# API map', '', `Generated by \`node scripts/build_site_maps.mjs\` on ${today} from the code. Do not edit by hand. The same data as OpenAPI YAML: \`docs/openapi.yaml\`.`, '');
  o.push(`${counts.routes} routes (${counts.get} GET). Production base URL: https://macrofxmodel-production.up.railway.app. \`/api/*\` is read without a login (a desk login is limited by \`js/deskAccess.js\`).`, '');
  o.push('**Start here for analysis: the core.** Layer 1 to 3 routes are the data the site holds. Read data through the core when it is there (root `CLAUDE.md`, "Build on the core"):', '');
  o.push(`- \`/api/core/registry\`: every core dataset, its shape and its module, live. \`/api/core/catalogue\`: every route and its layer. \`${WRAPPED_ROUTE}\`: any engine below in the core envelope.`);
  o.push('- Every core answer comes in one envelope: ' + Object.entries(ENVELOPE).map(([k, v]) => `\`${k}\` (${v})`).join(', ') + '. Optional: ' + Object.entries(ENVELOPE_OPTIONAL).map(([k, v]) => `\`${k}\` ${v}`).join('; ') + '.', '');
  o.push('"Read by" counts the pages and modules that name the route in their code (a string match). "Every" = cadence in hours.', '');
  o.push('## Core datasets (what the data is, and its shape)', '', '| Dataset | Layer | Route | What it is | Shape | Built on |', '|---|---|---|---|---|---|');
  for (const [k, d] of Object.entries(DATASETS)) o.push(`| \`${k}\` | ${d.layer} | ${Object.values(d.routes ?? {}).filter(x => typeof x === 'string').map(x => `\`${x}\``).join(' ')} | ${md(cut(d.name, 80))} | ${md(cut(d.shape, 260))} | ${md(cut(d.builtOn, 160))} |`);
  o.push('');
  for (const L of [1, 2, 3, 4, 5, 6, null, 0]) {
    const rows = routeRows.filter(r => r.layer === L); if (!rows.length) continue;
    o.push(`## ${L === null ? 'No layer: actions (POST and others), core helpers and GET routes not yet in the catalogue' : `Layer ${L}: ${LAYER_NAMES[L]}`} (${rows.length})`, '');
    if (L === 0) { o.push(rows.map(r => `\`${r.method} ${r.path}\``).join(', '), ''); continue; }
    o.push('| Method | Route | What it serves | Every | Read by | Code |', '|---|---|---|---|---|---|');
    for (const r of rows) o.push(`| ${r.method} | \`${r.path}\` | ${md(cut(r.words, 180)) || '(no description in code yet)'} | ${r.cadenceH ?? ''} | ${md(short([...readerPages(r), ...readerMods(r)]))} | ${r.file}:${r.line} |`);
    o.push('');
  }
  writeFileSync(join(ROOT, 'API_MAP.md'), o.join('\n'));
}

// docs/openapi.yaml (OpenAPI 3.0; every string JSON-quoted so the YAML is always valid)
{
  const q = s => JSON.stringify(String(s ?? ''));
  const o = ['openapi: 3.0.3', 'info:', `  title: ${q('MacroFXModel API')}`, `  version: ${q(today)}`,
    `  description: ${q('Generated by node scripts/build_site_maps.mjs from the code; do not edit by hand. x-layer is the core layer (0 ops, 1 core data, 2 fundamentals, 3 derived engines, 4 decisions, 5 narrative, 6 views). Core routes answer in one envelope: ' + Object.keys(ENVELOPE).join(', ') + '.')}`,
    'servers:', `  - url: ${q('https://macrofxmodel-production.up.railway.app')}`, 'tags:'];
  for (const [l, n] of Object.entries(LAYER_NAMES)) o.push(`  - name: ${q(`L${l} ${n}`)}`);
  o.push(`  - name: ${q('no layer')}`, 'paths:');
  const byPath = new Map(); for (const r of routeRows) { if (!byPath.has(r.path)) byPath.set(r.path, []); byPath.get(r.path).push(r); }
  for (const [p, rs] of [...byPath].sort((a, b) => a[0].localeCompare(b[0]))) {
    const params = [...p.matchAll(/:([A-Za-z_]\w*)/g)].map(m => m[1]);
    o.push(`  ${q(p.replace(/:([A-Za-z_]\w*)\??/g, '{$1}'))}:`);
    for (const r of rs) {
      const method = r.method === 'ALL' ? 'get' : r.method.toLowerCase();
      o.push(`    ${method}:`, `      tags: [${q(r.layer == null ? 'no layer' : `L${r.layer} ${LAYER_NAMES[r.layer]}`)}]`, `      summary: ${q(cut(r.words, 200) || r.path)}`);
      const desc = [r.note && r.note !== r.words ? r.note : '', r.builtOn ? `Built on: ${r.builtOn}` : ''].filter(Boolean).join(' ');
      if (desc) o.push(`      description: ${q(cut(desc, 900))}`);
      o.push(`      x-layer: ${r.layer ?? 'null'}`, `      x-code: ${q(`${r.file}:${r.line}`)}`);
      if (r.module) o.push(`      x-module: ${q(r.module)}`);
      if (r.cadenceH != null) o.push(`      x-cadence-hours: ${r.cadenceH}`);
      if (r.readers.length) o.push(`      x-read-by: [${r.readers.slice(0, 40).map(q).join(', ')}]`);
      if (params.length) { o.push('      parameters:'); for (const n of params) o.push(`        - name: ${q(n)}`, '          in: path', '          required: true', '          schema: { type: string }'); }
      o.push('      responses:', `        "200":`, `          description: ${q(r.shape ? `JSON. Shape: ${r.shape}` : 'JSON')}`);
    }
  }
  mkdirSync(join(ROOT, 'docs'), { recursive: true });
  writeFileSync(join(ROOT, 'docs/openapi.yaml'), o.join('\n') + '\n');
}

// PAGE_MAP.md
{
  const o = [];
  o.push('# Page map', '', `Generated by \`node scripts/build_site_maps.mjs\` on ${today} from the code. Do not edit by hand: give a page a \`<meta name="description">\` to change its line, and move it between menus in \`js/commandHub.js\` to change its standing.`, '');
  o.push(`${counts.pages} pages at the root: ${counts.live} live in a menu, ${counts.retired} retired, ${counts.noEdge} with no edge found (the menu's Null list), ${counts.orphan} in no menu. ${counts.gone} old addresses forward to a replacement. The site opens on \`desk-terminal.html\`; its ${counts.surfaces} tabs and panels are listed at the end. Lessons (\`theory-lab/\`, \`education/\`) are not listed here. For what data each route serves: \`API_MAP.md\`.`, '');
  o.push('"Information" is the Info map families the page draws (`js/infoMap.js`); "Evidence" counts the Evidence Book verdicts on those families. "Reads" is the /api routes named in the page and its scripts, two levels deep.', '');
  const groups = [['Live', p => p.state.startsWith('live')], ['In no menu', p => p.state === 'not in a menu'], ['No edge found', p => p.state === 'no edge'], ['Retired', p => p.state === 'retired']];
  for (const [g, fn] of groups) {
    const rows = pageRows.filter(fn); if (!rows.length) continue;
    o.push(`## ${g} (${rows.length})`, '', '| Page | What it shows | Menu | Information | Evidence | Reads | Changed |', '|---|---|---|---|---|---|---|');
    for (const p of rows) {
      const what = [cut(p.desc || p.title, 200), p.note ? `(${cut(p.note, 80)})` : '', p.successor ? `Now: ${p.successor}` : ''].filter(Boolean).join(' ');
      o.push(`| \`${p.f}\` | ${md(what)} | ${p.menu} | ${md(short(p.fams))} | ${Object.entries(p.verdicts).map(([k, v]) => `${v} ${k}`).join(', ')} | ${md(short(p.apis))} | ${p.last} |`);
    }
    o.push('');
  }
  o.push(`## Old addresses that forward (${counts.gone})`, '', Object.entries(GONE).map(([a, b]) => `\`${a}\` → \`${b}\``).join(', '), '');
  o.push(`## Desk Terminal tabs and panels (${counts.surfaces})`, '', 'From `js/terminal/tabRegistry.js`. "Hidden" is why a desk login does not see it by default (trade, cost, internal, P&L, preview).', '', '| Id | Kind | Label | Group | Hidden |', '|---|---|---|---|---|');
  for (const s of SURFACES) o.push(`| \`${s.id}\` | ${s.kind} | ${md(one(s.label))} | ${md(s.group ?? '')} | ${s.hidden ?? ''} |`);
  writeFileSync(join(ROOT, 'PAGE_MAP.md'), o.join('\n') + '\n');
}
// js/siteMapData.json: what the in-app Site Map / API Map pop-up draws (js/siteApiMap.js fetches it on first open).
{
  const name = p => modalPage.get(p.f)?.name || p.title;
  const data = {
    generated: today, note: 'Generated by node scripts/build_site_maps.mjs; do not edit by hand.',
    layers: LAYER_NAMES,
    pages: pageRows.map(p => ({ f: p.f, name: cut(name(p), 70), desc: cut(p.desc, 220), state: p.state, menu: p.menu, note: cut(p.note, 90), now: p.successor || '' })),
    gone: GONE,
    routes: routeRows.map(r => ({ m: r.method, p: r.path, l: r.layer, w: cut(r.words, 170), by: r.readers.filter(x => x.endsWith('.html')).slice(0, 4), n: r.readers.length })),
  };
  const { generated, ...rest } = data;   // the date on a line of its own, so the nightly job can ignore a date-only change
  writeFileSync(join(ROOT, 'js/siteMapData.json'), `{"generated":${JSON.stringify(generated)},\n${JSON.stringify(rest).slice(1)}\n`);
}
// MODULE_MAP.md: every code module (js/ and pylego/), what it does, what it exports, what imports it, the routes it serves and the
// pages that load it (owner, 2026-12-31: "build the module map"). Words: the module's own header comment, else its row in the retired
// hand-kept registry (plans/archive/LEGO_MODULES_2026-11-01.md), else none.
{
  const LEGO = rd('plans/archive/LEGO_MODULES_2026-11-01.md') || rd('MD files/LEGO_MODULES.md');
  const legoWhat = new Map();
  for (const m of LEGO.matchAll(/^\|\s*\*\*([^*|]+)\*\*[^|]*\|\s*`((?:js|pylego)\/[^`]+?\.(?:m?js|py))`[^|]*\|\s*([^|]+)\|/gm)) if (!legoWhat.has(m[2])) legoWhat.set(m[2], `${one(m[1])}: ${one(m[3])}`);
  const pyFiles = files.filter(f => /^pylego\/[^/]+\.py$/.test(f) && !/_test\.py$|^pylego\/test_/.test(f));
  const TESTKIT = /\.(fixtures?|e2e|before)\.mjs$/;   // test helpers: fixtures, browser checks, before/after samples
  const mods = [...jsFiles.filter(f => f !== 'server.js' && f.startsWith('js/') && !TESTKIT.test(f)), ...pyFiles].sort();
  const testkit = jsFiles.filter(f => TESTKIT.test(f)).sort();
  const TQ = '"""';
  const headerOf = (f, src) => {
    let t = '';
    if (f.endsWith('.py')) { const a = src.indexOf(TQ); const b = a >= 0 ? src.indexOf(TQ, a + 3) : -1; t = a >= 0 && a < 400 && b > a ? src.slice(a + 3, b) : (/^((?:#[^\n]*\n)+)/.exec(src)?.[1] ?? '').replace(/^#+\s?/gm, ' '); }
    else {
      const CM = /^\s*((?:\/\/[^\n]*\n\s*)+|\/\*[\s\S]*?\*\/)/;
      let m = CM.exec(src.replace(/^#!.*\n/, ''));
      // a header that sits just after the import lines counts too, unless it is a section rule (// ── ...)
      if (!m) { const rest = src.replace(/^#!.*\n/, '').replace(/^(?:\s*import\b[^;]*;[^\n]*\n)+/, ''); const m2 = CM.exec(rest); if (m2 && !/^\s*(\/\/|\/\*+)\s*[─━=-]/.test(m2[1])) m = m2; }
      t = m ? m[1].replace(/^\s*(\/\/+|\/\*+|\*\/?)\s?/gm, ' ') : '';
    }
    t = one(t).replace(/^[\w./-]+\.(m?js|py)\s*[:—–-]+\s*/, '');
    const first = /^(.{20,240}?[.!?])(\s|$)/.exec(t)?.[1] ?? t;
    return cut(first, 240);
  };
  const exportsOf = (f, src) => {
    const out = new Set();
    if (f.endsWith('.py')) { for (const m of src.matchAll(/^(?:def|class)\s+([A-Za-z]\w*)/gm)) out.add(m[1]); }
    else {
      for (const m of src.matchAll(/^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)) out.add(m[1]);
      for (const m of src.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const n of m[1].split(',')) { const k = n.trim().split(/\s+as\s+/).pop(); if (k) out.add(k); }
      if (/^export\s+default\b/m.test(src) && !out.size) out.add('default');
      if (!out.size && /module\.exports|window\.\w+\s*=/.test(src)) out.add('(script: sets globals)');
    }
    return [...out];
  };
  const importers = new Map(); const addImp = (to, from) => { if (to === from) return; if (!importers.has(to)) importers.set(to, new Set()); importers.get(to).add(from); };
  for (const f of [...jsFiles, ...files.filter(x => x.endsWith('.html') && !SKIP.test(x)), 'server.js', ...files.filter(x => /^(scripts|analysis)\/.*\.m?js$/.test(x) && !SKIP.test(x))]) {
    const src = rd(f); if (!src) continue;
    for (const d of depsOf(f, src)) addImp(d, f);
    for (const m of src.matchAll(/new\s+Worker\(\s*(?:new URL\()?['"]([^'"]+\.m?js)['"]/g)) { const p = posix.normalize(m[1].startsWith('/') ? m[1].slice(1) : posix.join(posix.dirname(f), m[1])); addImp(p, f); }
  }
  for (const f of files.filter(x => x.endsWith('.py') && !SKIP.test(x))) {
    const src = rd(f); if (!src.includes('pylego')) continue;
    for (const m of src.matchAll(/(?:from\s+pylego(?:\.(\w+))?\s+import\s+([\w, ]+)|import\s+pylego\.(\w+))/g)) {
      const names = m[1] ? [m[1]] : m[3] ? [m[3]] : m[2].split(',').map(x => x.trim());
      for (const n of names) if (n) addImp(`pylego/${n}.py`, f);
    }
  }
  const pagesUsing = new Map();
  for (const pg of pages) { const seen = new Set(), q = [...depsOf(pg, rd(pg))]; for (let depth = 0; depth < 3 && q.length; depth++) { const next = []; for (const d of q) { if (seen.has(d)) continue; seen.add(d); if (!pagesUsing.has(d)) pagesUsing.set(d, new Set()); pagesUsing.get(d).add(pg); for (const n of depsOf(d, rd(d))) next.push(n); } q.splice(0, q.length, ...next); } }
  const routesIn = new Map(); for (const r of routes.values()) { if (!routesIn.has(r.file)) routesIn.set(r.file, []); routesIn.get(r.file).push(`${r.method === 'GET' ? '' : r.method + ' '}${r.path}`); }
  const datasetOf = new Map(Object.entries(DATASETS).filter(([, d]) => d.module).map(([k, d]) => [d.module, `${k} (layer ${d.layer})`]));
  const rows = mods.map(f => {
    const src = rd(f);
    const vendor = /^js\/vendor\/([^/]+)/.exec(f);
    return { f, what: headerOf(f, src) || cut(legoWhat.get(f), 240) || (vendor ? `Third-party library file (${vendor[1]}), copied in unchanged: not our code, do not edit.` : ''), ex: exportsOf(f, src), imp: [...(importers.get(f) ?? [])].sort(), pg: [...(pagesUsing.get(f) ?? [])].sort(), routes: routesIn.get(f) ?? [], core: datasetOf.get(f) ?? '', lines: src.split('\n').length };
  });
  // a module loaded by a name built in code (a view registry, `import(`./js/terminal/${name}.js`)`) still appears by its bare name somewhere
  const named = new Map();   // bare word -> up to two files that contain it (so a module's mention of itself does not count)
  for (const f of [...jsFiles, ...pages, 'server.js', 'start.sh', ...files.filter(x => /^(scripts|analysis)\/.*\.(m?js|py)$|\.py$/.test(x) && !SKIP.test(x))]) for (const w of new Set(rd(f).match(/[\w-]{3,}/g) ?? [])) { const a = named.get(w); if (!a) named.set(w, [f]); else if (a.length < 2 && a[0] !== f) a.push(f); }
  const stem = f => f.split('/').pop().replace(/\.(m?js|py)$/, '');
  const namedElsewhere = f => (named.get(stem(f)) ?? []).some(x => x !== f);
  const testImp = new Map();   // module -> the tests that import it (a module only tests use is listed apart from the unused)
  for (const t of files.filter(x => /\.test\.m?js$/.test(x) && !SKIP.test(x))) for (const d of depsOf(t, rd(t))) { if (!testImp.has(d)) testImp.set(d, []); testImp.get(d).push(t); }
  const noLive = rows.filter(r => !r.imp.length && !r.pg.length && !r.routes.length && !namedElsewhere(r.f));
  const testOnly = noLive.filter(r => testImp.has(r.f));
  const unused = noLive.filter(r => !testImp.has(r.f));
  const folderOf = f => f.startsWith('pylego/') ? 'pylego' : f.split('/').length > 2 ? f.split('/').slice(0, 2).join('/') : 'js (top level)';
  const groups = new Map(); for (const r of rows) { const g = folderOf(r.f); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); }
  const order = [...groups.keys()].sort((a, b) => (a === 'js/core' ? -1 : b === 'js/core' ? 1 : 0) || a.localeCompare(b));
  const o = [];
  o.push('# Module map', '', `Generated by \`node scripts/build_site_maps.mjs\` on ${today} from the code. Do not edit by hand: a module's line is the first sentence of its own header comment, so write that sentence well.`, '');
  o.push(`${rows.length} modules: ${rows.length - pyFiles.length} in \`js/\`, ${pyFiles.length} in \`pylego/\` (tests and test helpers left out). Start with \`js/core\` (the layered core, root \`CLAUDE.md\`). At the end: ${testOnly.length} used only by their tests, ${testkit.length} test helpers, and ${unused.length} that nothing found loads (a text search, so a candidate to check, not proof it is dead). Pages: \`PAGE_MAP.md\`. Routes and data shapes: \`API_MAP.md\`.`, '');
  o.push('"Imported by" is every file that imports or loads it (server.js, pages, modules, scripts). "Core" names the core dataset the module is.', '');
  for (const g of order) {
    const rs = groups.get(g);
    o.push(`## ${g} (${rs.length})`, '', '| Module | What it does | Exports | Imported by | Serves | Core | Lines |', '|---|---|---|---|---|---|---|');
    for (const r of rs) o.push(`| \`${r.f}\` | ${md(r.what) || '(no header comment)'} | ${md(short(r.ex))} | ${md(short(r.imp))} | ${md(short(r.routes))} | ${md(r.core)} | ${r.lines} |`);
    o.push('');
  }
  o.push(`## Used only by tests (${testOnly.length})`, '', 'No page, route or module loads these; only their tests do. Candidates to retire, with their tests, on the owner\'s yes.', '', testOnly.map(r => `\`${r.f}\` (${testImp.get(r.f).map(t => `\`${t}\``).join(', ')})`).join(', ') || 'None.', '');
  o.push(`## Test helpers (${testkit.length})`, '', 'Fixtures, browser checks and before/after samples that tests read; not modules the site loads.', '', testkit.map(f => `\`${f}\``).join(', '), '');
  o.push(`## Nothing found that loads them (${unused.length})`, '', 'Candidates to check before anyone calls them dead: some are test fixtures, and a module can be loaded by a computed path, a laptop task or a script outside the repo.', '', unused.map(r => `\`${r.f}\``).join(', '), '');
  writeFileSync(join(ROOT, 'MODULE_MAP.md'), o.join('\n') + '\n');
  counts.modules = rows.length; counts.unused = unused.length; counts.testOnly = testOnly.length; counts.noWords = rows.filter(r => !r.what).length;
}
// DATA_MAP.md: where each piece of data lives, what fills it and who reads it (owner, 2026-12-31: "Yes" to a data map). Built from the
// registries the in-app Data Map already uses (js/dataFeeds.js feeds, js/storeRegistry.js permanent KV stores, js/dataCatalogue.js series)
// plus a text scan of the code for local data folders and R2 locations. Schemas, loaders and traps stay in the data-rules skill.
{
  const { FEEDS, FEED_CATEGORIES } = await imp('js/dataFeeds.js');
  const { STORES } = await imp('js/storeRegistry.js');
  const SERIES = (await imp('js/dataCatalogue.js')).CATALOGUE;
  const RULES = ['sources', 'loaders', 'instruments', 'faults-log', 'lookahead-and-oos'].map(n => rd(`.claude/skills/data-rules/references/${n}.md`)).join('\n');
  const codeFiles = files.filter(f => /\.(m?js|py|sh)$/.test(f) && !SKIP.test(f) && !/\.test\.m?js$|_test\.py$|(^|\/)test_[^/]*\.py$/.test(f));
  const site = f => f === 'server.js' || f.startsWith('js/') || f === '_worker.js' || /^[^/]+\.html$/.test(f);
  const WRITE = /writeFile|to_parquet|to_csv|\.write\(|open\([^)]*['"][wa]b?['"]|upload|put_object|r2Put|mkdir|savez?|dump\(/i;
  // local folders: a path literal that starts at one of the data roots (not part of a longer path or a URL)
  const LROOT = /(?:^|['"`(\s=,])((?:VolRangeForecaster\/data|oi_research_book\/data|AnalogML\/data|portfolioBacktest\/cache|analysis\/surfaces|data)\/)([A-Za-z0-9_ -]*[A-Za-z0-9_-])?/g;
  const PYJOIN = /['"](data|cache)['"]\s*\)?\s*\/\s*['"]([A-Za-z0-9_-]+)['"]/g;
  const local = new Map();
  const addL = (dir, f, line) => { if (!local.has(dir)) local.set(dir, { read: new Set(), write: new Set() }); local.get(dir)[WRITE.test(line) ? 'write' : 'read'].add(f); };
  // R2: a key or prefix literal on a line that talks to R2 (or a *PREFIX constant in a file that does)
  const r2 = new Map(); const addR = (k, f) => { if (!r2.has(k)) r2.set(k, new Set()); r2.get(k).add(f); };
  const TOP = new Set(files.map(f => f.split('/')[0]));
  const GENERIC = new Set(['forward', 'archive', 'helix', 'shadow', 'research', 'state', 'vendor_private', 'theory-lab', 'analogml', 'multiverse']);
  const NOT_R2 = /^(https?|api|js|node|application|text|image|audio|video|font|data|scripts|analysis|plans|forge|docs|education|v\d+|[a-z]{1,2})$/;
  for (const f of codeFiles) {
    const src = rd(f); if (!src) continue;
    const r2File = /\br2|R2_|R2[A-Z]/.test(src);
    for (const line of src.split('\n')) {
      if (line.length > 500) continue;
      for (const m of line.matchAll(LROOT)) {
        const root = m[1].slice(0, -1); let sub = m[2] ?? '';
        if (root === 'data' && /\/data\/$/.test(line.slice(0, m.index + m[0].length).slice(-6)) && m[0][0] === '/') continue;
        const after = line.slice(m.index + m[0].length, m.index + m[0].length + 1);
        if (sub && (after === '.' || after === '$' || after === '{') && root !== 'analysis/surfaces') sub = after === '.' ? '' : sub + '*';
        addL(sub ? `${root}/${sub.trim()}` : root, f, line);
      }
      for (const m of line.matchAll(PYJOIN)) addL(`${m[1] === 'cache' ? 'portfolioBacktest/cache' : 'data'}/${m[2]}`, f, line);
      const pc = /\b([A-Za-z0-9_]*(?:PREFIX|PFX|R2)[A-Za-z_]*)\s*=\s*['"`]([a-z][a-z0-9_.-]*(?:\/[a-z0-9_.-]+)*\/?)['"`]/.exec(line);
      if (pc && !/KV|COOKIE|CACHE|SYNC|LOG_PREFIX|CHUNK|FULL_PREFIX|RELEASE|BUCKET|ENDPOINT/i.test(pc[1]) && !/[_]$/.test(pc[2]) && !/\.(json|gz|csv|parquet)$/.test(pc[2]) && (r2File || pc[2].includes('/'))) { const seg = pc[2].replace(/\/$/, '').split('/'); addR(GENERIC.has(seg[0]) && seg[1] ? `${seg[0]}/${seg[1]}/` : `${seg[0]}/`, f); }
      if (!r2File || !/r2|PREFIX|PFX|_KEY\b/i.test(line)) continue;
      for (const m of line.matchAll(/['"`]([a-z][a-z0-9_-]{1,40})\/([a-z0-9_-]{2,40}\/)?/g)) {
        if (NOT_R2.test(m[1]) || (TOP.has(m[1]) && !GENERIC.has(m[1]))) continue;
        addR(GENERIC.has(m[1]) && m[2] ? `${m[1]}/${m[2]}` : `${m[1]}/`, f);
      }
    }
  }
  const merge = (from, to) => { const a = local.get(from); if (!a) return; if (!local.has(to)) local.set(to, { read: new Set(), write: new Set() }); const b = local.get(to); for (const k of ['read', 'write']) for (const f of a[k]) b[k].add(f); local.delete(from); };
  for (const k of [...local.keys()]) if (/_$/.test(k)) merge(k, k + '*');
  for (const k of [...local.keys()]) if (/^data\/(m1|m1_long|session_stats)$/.test(k) && local.has('VolRangeForecaster/' + k)) merge(k, 'VolRangeForecaster/' + k);   // the bare 'data/m1' string is VolRangeForecaster's, joined to its folder in code
  // a relative 'data/x' used only inside one project folder is that folder's own data/x
  for (const k of [...local.keys()]) if (/^data\//.test(k)) { const u = local.get(k); const tops = new Set([...u.read, ...u.write].map(f => f.split('/')[0])); const t = [...tops][0]; if (tops.size === 1 && t && files.some(f => f.startsWith(`${t}/data/`) || f.startsWith(`${t}/${k}`))) merge(k, `${t}/${k}`); }
  const under = dir => files.filter(f => f.startsWith(dir.replace(/\*$/, '') + (dir.endsWith('*') ? '' : '/'))).length;
  // a name under analysis/surfaces that is a committed file stem (SKEW_FADE_RESULTS.md), not a folder, belongs to the folder itself
  for (const k of [...local.keys()]) if (k.startsWith('analysis/surfaces/') && !under(k) && files.some(f => f.startsWith(k + '.') || f.startsWith(k + '_'))) merge(k, 'analysis/surfaces');
  const tracked = under;
  const inRules = dir => RULES.includes(dir.replace(/\*$/, ''));
  const list = s => short([...s].sort());
  const o = [];
  o.push('# Data map', '', `Generated by \`node scripts/build_site_maps.mjs\` on ${today} from the code. Do not edit by hand. What each dataset means, its schema, how to load it and its known traps: the \`data-rules\` skill (\`.claude/skills/data-rules/references/sources.md\` first). What the core serves and in what shape: \`API_MAP.md\`. Which code does what: \`MODULE_MAP.md\`.`, '');
  o.push('Where to start:', '',
    '- **Price history for research** (M1, bid/ask, index bars): the local folders below, mainly `VolRangeForecaster/data/m1` and `data/m1_bidask`. Load through the loaders in `data-rules` (`loaders.md`), never a fresh OANDA pull written back to R2.',
    '- **A live number on the site**: the live feeds table, then `API_MAP.md` for the route and shape. Research reads the core route (`/api/core/*`) when the core holds it.',
    '- **A macro or vol series** (FRED, Cboe, CME): `js/dataCatalogue.js` has one row per series with why, trap and evidence; the counts are below.',
    '- **A record a job keeps** (forward tests, model outputs, bot state): the permanent KV stores table. Health of each: the in-app 🗄 Data Map and `/api/data-health`.', '');
  // local folders
  const lrows = [...local].map(([dir, u]) => ({ dir, ...u, n: u.read.size + u.write.size, t: tracked(dir) })).sort((a, b) => b.n - a.n || a.dir.localeCompare(b.dir));
  o.push(`## Data folders on disk (${lrows.length})`, '', 'Every data folder a script or module names, most-used first. "In git" counts the files committed; 0 means the folder lives on the laptop only (gitignored) and a cloud session will not have it unless a script fetches it. "Writes" and "reads" come from a text match on the line that names the folder, so treat them as a guide. "Rules" = the data-rules skill describes it.', '',
    '| Folder | In git | Rules | Writes (by text match) | Reads | Site code reads it |', '|---|---|---|---|---|---|');
  for (const r of lrows) o.push(`| \`${md(r.dir)}\` | ${r.t || 'laptop only'} | ${inRules(r.dir) ? 'yes' : ''} | ${md(list(r.write))} | ${md(list(r.read))} | ${[...r.read, ...r.write].some(site) ? 'yes' : ''} |`);
  o.push('');
  // R2
  const rrows = [...r2].sort((a, b) => a[0].localeCompare(b[0]));
  o.push(`## R2 locations named in code (${rrows.length})`, '', 'Key prefixes in the R2 bucket that code reads or writes, found on lines that talk to R2. A prefix built from a variable shows under the constant\'s value where the constant is a plain string. Listing the bucket itself needs the R2 keys: `scripts/r2_download.py` and `pylego/r2.py`.', '',
    '| Prefix | Code that uses it |', '|---|---|');
  for (const [k, s] of rrows) o.push(`| \`${md(k)}\` | ${md(list(s))} |`);
  o.push('');
  // live feeds
  const hand = FEEDS.filter(f => !String(f.id).startsWith('store:'));
  const cat = new Map(FEED_CATEGORIES.map(c => [c.id, c.label]));
  o.push(`## Live feeds (${hand.length})`, '', 'From `js/dataFeeds.js`: every pipeline the live site runs on. "Stored in" says where it lands (memory, KV, R2, file); memory is emptied by every deploy.', '');
  for (const c of [...new Set(hand.map(f => f.category))].sort((a, b) => FEED_CATEGORIES.findIndex(x => x.id === a) - FEED_CATEGORIES.findIndex(x => x.id === b))) {
    o.push(`### ${cat.get(c) ?? c}`, '', '| Feed | Provider | What it is for | Refresh | Stored in | Routes |', '|---|---|---|---|---|---|');
    for (const f of hand.filter(x => x.category === c)) o.push(`| ${md(cut(f.name, 80))}${f.retired ? ' (retired)' : ''} | ${md(cut(f.provider, 60))} | ${md(cut(f.purpose, 160))} | ${md(cut(f.refresh, 120))} | ${md(cut(f.store, 100))} | ${md(short(f.endpoints ?? []))} |`);
    o.push('');
  }
  // KV stores
  const srows = Object.entries(STORES).sort((a, b) => a[0].localeCompare(b[0]));
  const status = s => s.retired ? 'retired' : s.onRequest ? 'on request' : s.kind === 'config' || s.kind === 'secret' ? '' : `within ${s.cadenceDays} day${s.cadenceDays === 1 ? '' : 's'}`;
  o.push(`## Permanent KV stores (${srows.length})`, '', 'From `js/storeRegistry.js`: every KV key that survives a deploy. record = a job rewrites it on a schedule; log = appended when something happens; state = a bot or engine\'s working state; config = settings someone entered; secret = never read. "Expected" is how often it should be written.', '',
    '| Key | Kind | What it is | Expected |', '|---|---|---|---|');
  for (const [k, s] of srows) o.push(`| \`${md(k)}\` | ${s.kind} | ${md(cut(s.label, 180))} | ${status(s)} |`);
  o.push('');
  // series
  const byG = new Map(); for (const s of SERIES) byG.set(s.group, (byG.get(s.group) ?? 0) + 1);
  o.push(`## Series catalogue (${SERIES.length})`, '', 'From `js/dataCatalogue.js`: one row per FRED, Cboe, CME and other series id, with why the desk reads it, its trap and the evidence on it. By group: ' + [...byG].map(([g, n]) => `${g} ${n}`).join(', ') + `. ${SERIES.filter(s => s.trap).length} carry a trap; ${SERIES.filter(s => !s.evidence?.length).length} have no evidence entry yet.`, '');
  writeFileSync(join(ROOT, 'DATA_MAP.md'), o.join('\n') + '\n');
  Object.assign(counts, { dFolders: lrows.length, dLaptop: lrows.filter(r => !r.t).length, dR2: rrows.length, dFeeds: hand.length, dStores: srows.length, dSeries: SERIES.length });
}
console.log(`DATA_MAP.md: ${counts.dFolders} data folders (${counts.dLaptop} laptop only), ${counts.dR2} R2 prefixes, ${counts.dFeeds} live feeds, ${counts.dStores} permanent KV stores, ${counts.dSeries} catalogued series`);
console.log(`PAGE_MAP.md: ${counts.pages} pages (${counts.live} live, ${counts.retired} retired, ${counts.noEdge} no edge, ${counts.orphan} in no menu), ${counts.surfaces} terminal surfaces`);
console.log(`MODULE_MAP.md: ${counts.modules} modules (${counts.noWords} with no header comment, ${counts.unused} with nothing found that loads them, ${counts.testOnly} used only by tests)`);
console.log(`API_MAP.md + docs/openapi.yaml: ${counts.routes} routes (${counts.get} GET), ${counts.datasets} core datasets, ${counts.engines} engines`);
