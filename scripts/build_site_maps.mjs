#!/usr/bin/env node
// scripts/build_site_maps.mjs: the page map and the API map, generated from the code (owner, 2026-12-31: "build the page map and retire
// the site map", and the same for the API "including what data it shares and how, like a YAML Swagger, so future analysis can see what's
// available fast"). Nothing here is hand-kept: re-run it and both maps follow the code.
//
//   node scripts/build_site_maps.mjs          writes PAGE_MAP.md, API_MAP.md, docs/openapi.yaml and js/siteMapData.json (the in-app pop-up's data)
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
  for (const m of src.matchAll(RX)) {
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
console.log(`PAGE_MAP.md: ${counts.pages} pages (${counts.live} live, ${counts.retired} retired, ${counts.noEdge} no edge, ${counts.orphan} in no menu), ${counts.surfaces} terminal surfaces`);
console.log(`API_MAP.md + docs/openapi.yaml: ${counts.routes} routes (${counts.get} GET), ${counts.datasets} core datasets, ${counts.engines} engines`);
