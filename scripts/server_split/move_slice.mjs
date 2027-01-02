// scripts/server_split/move_slice.mjs: moves one run of server.js sections into js/<module>.js as mount<Area>(app, deps),
// unchanged (plans/SERVER_SPLIT_PLAN.md). The body is copied byte for byte and not re-indented (a re-indent would change
// multi-line template strings); the only edit is `import('./js/x.js')` -> `import('./x.js')`, the same file seen from js/.
// server.js gets one mount call where the slice stood, so every route registers in the same order.
//
//   node scripts/server_split/move_slice.mjs --from "<first header text>" --to "<header text after the slice>" \
//     --module researchBacktestRoutes --mount mountResearchBacktests --about "what the routes are" [--write]
//
// Refuses to write while server.js has uncommitted edits (another session at work). Without --write it prints the plan and the checks and changes nothing. It refuses when the slice reassigns a server.js
// name, uses a server.js `let` that is reassigned, reads a value declared after the slice, uses import.meta, top-level
// await or require, or uses a name it cannot place (freeNames `unknownReal`).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { analyse, unspread } from './freeNames.mjs';

const arg = k => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const WRITE = process.argv.includes('--write');
// line breaks (a stray \r from a list file) would end the // comment the text goes into and break server.js
const [fromText, toText, mod, mount, about] = ['from', 'to', 'module', 'mount', 'about'].map(arg).map(v => (v == null ? v : v.replace(/[\r\n\u2028\u2029]+/g, ' ').trim()));
if (!fromText || !toText || !mod || !mount || !about) { console.error('need --from --to --module --mount --about'); process.exit(2); }

const raw = fs.readFileSync('server.js', 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const L = raw.split('\n');
const find = t => { const hits = L.flatMap((l, i) => (l.startsWith('// ── ') && l.includes(t) ? [i] : [])); if (hits.length !== 1) { console.error(`header "${t}" found ${hits.length} times`); process.exit(2); } return hits[0]; };
const a = find(fromText), b = find(toText);             // 0-based: slice is lines a .. b-1
if (b <= a) { console.error('--to must come after --from'); process.exit(2); }
let end = b; while (end > a && L[end - 1].replace(/\r$/, '') === '') end--;   // leave the blank line(s) before the next header
const body = L.slice(a, end);
const rep = analyse(raw, a + 1, end);

const bodyText = body.join('\n');
const problems = [];
if (rep.assignedInSlice.length) problems.push(`slice assigns server.js names: ${rep.assignedInSlice}`);
if (rep.reassignedInServer.length) problems.push(`server.js reassigns: ${rep.reassignedInServer}`);
if (rep.declaredAfter.length) problems.push(`declared after the slice: ${rep.declaredAfter}`);
if (rep.unknownReal.length) problems.push(`names it cannot place: ${rep.unknownReal}`);
if (/import\.meta|\brequire\(|__filename/.test(bodyText)) problems.push('uses import.meta, require or __filename');
// __dirname is server.js's own constant (path of the repo root): passed in as a value it means the same thing
if (/\b__dirname\b/.test(bodyText) && !rep.needDep.some(d => d.n === '__dirname')) problems.push('uses __dirname that server.js does not declare');
if (body.some(l => /^(?:const|let|var)?\s*\S.*\bawait\b/.test(l) && !/^\s/.test(l) && !/^\/\//.test(l))) problems.push('possible top-level await');
// nothing left in server.js may use a name the slice declares at its top level (it would be out of scope after the move)
const restForUse = unspread([...L.slice(0, a), ...L.slice(end)].join('\n').replace(/^\s*\/\/.*$/gm, ''));
const topNames = body.flatMap(l => { const m = /^(?:export\s+)?(?:async\s+)?(?:function\*?\s+([\w$]+)|(?:const|let|var|class)\s+([\w$]+))/.exec(l); return m ? [m[1] || m[2]] : []; });
const usedOutside = topNames.filter(n => new RegExp(`(?<![.\\w$])${n.replace(/\$/g, '\\$')}\\b`).test(restForUse));
if (usedOutside.length) problems.push(`server.js still uses names the slice declares: ${usedOutside}`);
const dyn = [...bodyText.matchAll(/import\(\s*(['"`])([^'"`]+)\1/g)].map(m => m[2]);
if (dyn.some(s => !s.startsWith('./js/'))) problems.push(`dynamic import outside ./js/: ${dyn.filter(s => !s.startsWith('./js/'))}`);

// imports for the new module, grouped by specifier, same local names
const bySpec = new Map();
for (const i of rep.needImport) { if (!bySpec.has(i.spec)) bySpec.set(i.spec, []); bySpec.get(i.spec).push(i); }
const rel = s => (s.startsWith('./js/') ? './' + s.slice(5) : s.startsWith('./') ? '.' + s : s);
const importLines = [...bySpec].map(([spec, xs]) => {
  const def = xs.find(x => x.kind === 'default'), ns = xs.find(x => x.kind === 'ns'), named = xs.filter(x => x.kind === 'named');
  const parts = [];
  if (def) parts.push(def.n);
  if (ns) parts.push(`* as ${ns.n}`);
  if (named.length) parts.push(`{ ${named.map(x => (x.orig === x.n ? x.n : `${x.orig} as ${x.n}`)).join(', ')} }`);
  return `import ${parts.join(', ')} from '${rel(spec)}';`;
});
const deps = rep.needDep.map(d => d.n).filter(n => n !== 'app');
const title = body[0].replace(/^\/\/ ──\s*/, '').replace(/[─\s\r]+$/, '');
const moved = body.map(l => l.replace(/import\((\s*['"`])\.\/js\//g, 'import($1./'));
const out = [
  `// js/${mod}.js: ${about}. Moved unchanged from server.js on ${new Date().toISOString().slice(0, 10)} (plans/SERVER_SPLIT_PLAN.md);`,
  `// the body below is the old server.js text, not re-indented. server.js calls ${mount}() where the code stood.`,
  ...importLines,
  '',
  `export function ${mount}(app${deps.length ? `, { ${deps.join(', ')} }` : ''}) {`,
  ...moved.map(l => l.replace(/\r$/, '')),
  '}',
  '',
].join('\n');

// server.js: the mount call in place of the slice; drop import names only the slice used; import the new module
const restText = [...L.slice(0, a), ...L.slice(end)].join('\n');
const onlyHere = rep.needImport.filter(i => {
  const rx = new RegExp(`(?<![.\\w$])${i.n.replace(/\$/g, '\\$')}\\b`, 'g');
  const code = unspread(restText.replace(/^\s*\/\/.*$/gm, '').replace(/\/\/[^'"`\n]*$/gm, ''));
  return (code.match(rx) || []).length <= 1;            // the import itself
});
const mountLines = [`// ── ${title} … moved to js/${mod}.js (${about}) ──`, `${mount}(app${deps.length ? `, { ${deps.join(', ')} }` : ''});`];
let next = [...L.slice(0, a), ...mountLines.map(l => l + (eol === '\r\n' ? '\r' : '')), ...L.slice(end)];
const dropped = [];
for (let i = 0; i < next.length; i++) {
  const m = /^import\s+\{([^}]*)\}\s+from\s+(['"][^'"]+['"]);?(\s*\r?)$/.exec(next[i]);
  if (!m) continue;
  const names = m[1].split(',').map(s => s.trim()).filter(Boolean);
  const keep = names.filter(n => !onlyHere.some(o => o.n === n.split(/\s+as\s+/).pop().trim() && o.kind === 'named'));
  if (keep.length === names.length) continue;
  dropped.push(...names.filter(n => !keep.includes(n)));
  next[i] = keep.length ? next[i].replace(/\{[^}]*\}/, `{ ${keep.join(', ')} }`) : null;
}
next = next.filter(l => l !== null);
const lastImport = next.reduce((k, l, i) => (/^import\s/.test(l) ? i : k), -1);
next.splice(lastImport + 1, 0, `import { ${mount} } from './js/${mod}.js';` + (eol === '\r\n' ? '\r' : ''));

console.log(`slice: server.js lines ${a + 1}-${end} (${end - a} lines), "${title}" to the line before "${toText}"`);
console.log(`new module js/${mod}.js: ${importLines.length} import lines, deps: app${deps.length ? ', ' + deps.join(', ') : ''}`);
console.log(`dynamic imports rewritten: ${dyn.length}`);
console.log(`server.js imports dropped (only the slice used them): ${dropped.length}${dropped.length ? ' - ' + dropped.join(', ') : ''}`);
if (problems.length) { console.error('REFUSED:\n  ' + problems.join('\n  ')); process.exit(1); }
// Other sessions edit server.js in this same folder and write whole files: a move made on top of their unsaved edits is
// undone by their next save (2027-01-01, the first slice was overwritten four minutes after it was written). Move only
// when server.js matches the last commit, then commit and push the move at once.
let dirty = true; try { execFileSync('git', ['diff', '--quiet', 'HEAD', '--', 'server.js']); dirty = false; } catch {}
if (dirty && WRITE && !process.argv.includes('--allow-dirty')) { console.error('server.js has uncommitted edits (another session is working in it): wait until they are committed'); process.exit(1); }
if (fs.existsSync(`js/${mod}.js`)) { console.error(`js/${mod}.js exists already`); process.exit(1); }
if (!WRITE) { console.log('dry run: nothing written (add --write)'); process.exit(0); }
fs.writeFileSync(`js/${mod}.js`, out.replace(/\n/g, eol));
fs.writeFileSync('server.js', next.join('\n'));
// tests and scripts that read server.js as text read js/serverSource.js, which lists every moved module
const SS = 'js/serverSource.js', MARK = '  // move_slice.mjs adds new modules above this line';
const ss = fs.readFileSync(SS, 'utf8');
if (!ss.includes(MARK)) { console.error(`${SS}: marker line missing, add js/${mod}.js to SPLIT_MODULES by hand`); process.exit(1); }
if (!ss.includes(`'js/${mod}.js'`)) fs.writeFileSync(SS, ss.replace(MARK, `  'js/${mod}.js',\n${MARK}`));
console.log('written (and listed in js/serverSource.js)');
