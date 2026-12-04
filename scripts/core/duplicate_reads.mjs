// scripts/core/duplicate_reads.mjs: WHERE IS THE SAME NUMBER WORKED OUT MORE THAN ONCE? (core brain step 3, owner 2026-12-04: "one true analysis")
// Static, read-only scan. For every analysis route (js/core/engines.js ENGINES + js/core/catalogue.js layer 1-6) it follows the handler's calls
// through server.js top-level functions and the js/ modules it imports, down to the raw reads: KV keys, R2 keys, FRED series, external hosts.
// A raw source reached by two or more DIFFERENT direct readers (the function or module that does the read) is worked out more than once:
// those are the places "one true analysis" breaks, and the first to move onto a core dataset. Nothing is fetched or changed.
// Run: node scripts/core/duplicate_reads.mjs [--json out.json] [--md out.md]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINES } from '../../js/core/engines.js';
import { CATALOGUE } from '../../js/core/catalogue.js';
import { DATASETS } from '../../js/core/registry.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');

// ── raw-read signatures ─────────────────────────────────────────────────────────────────────────────────────────────
const lit = s => s.replace(/\$\{[^}]*\}.*$/, '*');   // a template key keeps its fixed prefix: vol_forecast_${d} -> vol_forecast_*
const RAW = [
  [/\bkv\.(?:get|getJSON|hget|hgetall|lrange|zrange\w*|smembers|mget)\(\s*['`]([^'`]+)/g, m => `kv:${lit(m[1])}`],
  [/\b_?r2\w*Get\w*\(\s*['`]([^'`]+)/g, m => `r2:${lit(m[1])}`],
  [/\b_?r2ListKeys\(\s*['`]([^'`]+)/g, m => `r2:${lit(m[1])}*`],
  [/\b\w*[Ff]red\w*\(\s*['`]([A-Z][A-Z0-9_]{2,})['`]/g, m => `fred:${m[1]}`],
  [/[?&]series_id=([A-Z][A-Z0-9_]{2,})/g, m => `fred:${m[1]}`],
  [/fredgraph\.csv\?id=([A-Z][A-Z0-9_]{2,})/g, m => `fred:${m[1]}`],
  [/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi, m => `host:${m[1].toLowerCase()}`],
];
const IGNORE_HOST = /(^|\.)(macrofxmodel-production\.up\.railway\.app|localhost|127\.0\.0\.1|w3\.org|schema\.org|github\.com|claude\.ai|fonts\.\w+\.com|telegram\.org|t\.me|anthropic\.com|openai\.com|deepseek\.com|openrouter\.ai|elevenlabs\.io|example\.com|youtube\.com|x\.com|twitter\.com)$/;
function rawReads(src) {
  const out = new Set();
  for (const [rx, f] of RAW) for (const m of src.matchAll(rx)) { const k = f(m); if (k.startsWith('host:') && IGNORE_HOST.test(k.slice(5))) continue; out.add(k); }
  return out;
}

// ── server.js: top-level segments (functions, consts, routes) ─────────────────────────────────────────────────────────────
function segments(file) {
  const lines = rd(file).split(/\r?\n/), segs = [];
  let cur = null;
  const start = l => /^[A-Za-z_$]/.test(l) && !/^(else|catch|finally)\b/.test(l);
  lines.forEach((l, i) => {
    if (start(l)) { cur = { file, line: i + 1, text: [] }; segs.push(cur); }
    if (cur) cur.text.push(l);
  });
  for (const s of segs) {
    s.text = s.text.join('\n');
    const h = s.text.slice(0, 300);
    let m;
    if ((m = h.match(/^(?:export\s+)?(?:async\s+)?function\s*\*?\s*([\w$]+)/))) s.name = m[1];
    else if ((m = h.match(/^(?:export\s+)?(?:const|let|var)\s+([\w$]+)\s*=/))) s.name = m[1];
    else if ((m = h.match(/^(?:app|router)\.get\(\s*'(\/api\/[^']+)'/)) || (m = h.match(/^_mbRoute\(\s*'(\/api\/[^']+)'/))) s.route = m[1];
    else if ((m = h.match(/^import\s/))) s.imp = true;
  }
  return segs;
}
function importsOf(src, fromFile) {
  const map = new Map();   // local name -> module file
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(\.{1,2}\/[^']+)'/g)) {
    const file = path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), m[2]));
    for (const part of m[1].split(',')) { const p = part.trim(); if (!p) continue; const [a, b] = p.split(/\s+as\s+/); map.set((b ?? a).trim(), file); }
  }
  for (const m of src.matchAll(/import\s+([\w$]+)\s+from\s*'(\.{1,2}\/[^']+)'/g)) map.set(m[1], path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), m[2])));
  return map;
}
const tokens = s => new Set(s.match(/[A-Za-z_$][\w$]*/g) ?? []);

// modules: each file is one node (its raw reads + the modules it imports). Granularity = file.
const modCache = new Map();
function mod(file) {
  if (modCache.has(file)) return modCache.get(file);
  const node = { file, raw: new Set(), deps: new Set() };
  modCache.set(file, node);
  if (!fs.existsSync(path.join(root, file)) || !file.endsWith('.js')) return node;
  const src = rd(file);
  node.raw = rawReads(src);
  for (const f of new Set(importsOf(src, file).values())) node.deps.add(f);
  return node;
}

const SERVER = 'server.js';
const segs = segments(SERVER);
const serverImports = importsOf(rd(SERVER), SERVER);
const byName = new Map(segs.filter(s => s.name).map(s => [s.name, s]));
// routes registered inside js/*.js modules: the whole module is the reader
const moduleRoutes = new Map();
for (const f of fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js') && !f.includes('.test.'))) {
  const src = rd(`js/${f}`);
  for (const m of src.matchAll(/(?:\b(?:app|router)\.get\(\s*|_mbRoute\(\s*)'(\/api\/[^']+)'/g)) if (!moduleRoutes.has(m[1])) moduleRoutes.set(m[1], `js/${f}`);
}

// node ids: 'fn:<name>' (server.js segment) or 'mod:<file>'
const nodeInfo = new Map();
function node(id) {
  if (nodeInfo.has(id)) return nodeInfo.get(id);
  let n;
  if (id.startsWith('mod:')) { const m = mod(id.slice(4)); n = { raw: m.raw, deps: [...m.deps].map(f => `mod:${f}`) }; }
  else {
    const s = byName.get(id.slice(3));
    const toks = s ? tokens(s.text) : new Set();
    const deps = new Set();
    for (const t of toks) { if (t !== s?.name && byName.has(t)) deps.add(`fn:${t}`); if (serverImports.has(t)) deps.add(`mod:${serverImports.get(t)}`); }
    n = { raw: s ? rawReads(s.text) : new Set(), deps: [...deps] };
  }
  nodeInfo.set(id, n);
  return n;
}
// raw source -> set of direct readers, for everything reachable from a start set
function reach(startIds, maxNodes = 4000) {
  const seen = new Set(), q = [...startIds], hits = new Map();
  while (q.length && seen.size < maxNodes) {
    const id = q.shift(); if (seen.has(id)) continue; seen.add(id);
    const n = node(id);
    for (const r of n.raw) { if (!hits.has(r)) hits.set(r, new Set()); hits.get(r).add(id); }
    for (const d of n.deps) if (!seen.has(d)) q.push(d);
  }
  return hits;
}

// ── the analysis routes ──────────────────────────────────────────────────────────────────────────────────────────────
const routeLayer = new Map();
for (const [k, e] of Object.entries(ENGINES)) routeLayer.set(e.path, { layer: e.layer, engine: k });
for (const [p, l] of Object.entries(CATALOGUE)) if (l >= 1) routeLayer.set(p, { layer: l, engine: null });

const perRoute = new Map();   // route -> Map(raw -> Set(readers))
for (const [route] of routeLayer) {
  const seg = segs.find(s => s.route === route);
  let starts;
  if (seg) {
    const st = new Set();
    for (const t of tokens(seg.text)) { if (byName.has(t)) st.add(`fn:${t}`); if (serverImports.has(t)) st.add(`mod:${serverImports.get(t)}`); }
    const own = rawReads(seg.text);
    const hits = reach(st);
    for (const r of own) { if (!hits.has(r)) hits.set(r, new Set()); hits.get(r).add(`route:${route}`); }
    perRoute.set(route, hits);
    continue;
  }
  if (moduleRoutes.has(route)) { starts = [`mod:${moduleRoutes.get(route)}`]; perRoute.set(route, reach(starts)); continue; }
  perRoute.set(route, new Map());
}

// invert: raw -> { routes, readers }
const inv = new Map();
for (const [route, hits] of perRoute) for (const [raw, readers] of hits) {
  if (!inv.has(raw)) inv.set(raw, { routes: new Set(), readers: new Set() });
  const e = inv.get(raw); e.routes.add(route); for (const r of readers) e.readers.add(r);
}
// which raw sources a core dataset already holds (its module's reads)
const coreHeld = new Map();
for (const [k, d] of Object.entries(DATASETS)) if (!d.wrapped && d.module) for (const r of reach([`mod:${d.module}`]).keys()) { if (!coreHeld.has(r)) coreHeld.set(r, new Set()); coreHeld.get(r).add(k); }

const rows = [...inv.entries()].map(([raw, e]) => {
  const layers = [...new Set([...e.routes].map(r => routeLayer.get(r)?.layer))].sort();
  return { raw, readers: [...e.readers].sort(), nReaders: e.readers.size, routes: [...e.routes].sort(), nRoutes: e.routes.size, layers, core: [...(coreHeld.get(raw) ?? [])] };
}).filter(r => r.nReaders >= 2).sort((a, b) => b.nReaders - a.nReaders || b.nRoutes - a.nRoutes);

const totals = { analysisRoutes: routeLayer.size, traced: [...perRoute.values()].filter(h => h.size).length, rawSources: inv.size, duplicated: rows.length, duplicatedAndCoreHeld: rows.filter(r => r.core.length).length };
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify({ builtAt: new Date().toISOString(), totals, rows }, null, 1));
if (opt('--md')) {
  const md = [`# Duplicate raw reads (built ${new Date().toISOString().slice(0, 10)} by scripts/core/duplicate_reads.mjs)`, '',
    `${totals.analysisRoutes} analysis routes, ${totals.traced} traced to a raw read; ${totals.rawSources} raw sources; ${totals.duplicated} read by two or more separate pieces of code (${totals.duplicatedAndCoreHeld} of them already held by a core dataset).`, '',
    '| Raw source | Separate readers | Routes | Layers | Core dataset holds it |', '|---|---|---|---|---|',
    ...rows.map(r => `| \`${r.raw}\` | ${r.nReaders}: ${r.readers.slice(0, 8).map(x => x.replace(/^(fn|mod|route):/, '')).join(', ')}${r.nReaders > 8 ? ', …' : ''} | ${r.nRoutes} | ${r.layers.join(',')} | ${r.core.join(', ') || '—'} |`)];
  fs.writeFileSync(opt('--md'), md.join('\n') + '\n');
}
console.log(JSON.stringify(totals));
for (const r of rows.slice(0, 40)) console.log(`${String(r.nReaders).padStart(3)} readers ${String(r.nRoutes).padStart(4)} routes  L${r.layers.join('')}  ${r.raw}${r.core.length ? '  [core: ' + r.core.join(',') + ']' : ''}`);
