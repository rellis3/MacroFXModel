// scripts/server_split/route_order.mjs: every route and middleware server.js registers, in registration order, with
// each `mountX(app, …)` call opened up into the routes of the js/ file that exports mountX (plans/SERVER_SPLIT_PLAN.md).
// A server.js split step is a pure move only if this list is byte-identical before and after.
//
//   node scripts/server_split/route_order.mjs > after.txt
//   node scripts/server_split/route_order.mjs --rev HEAD > before.txt      (reads server.js and js/ from a commit)
//
// Static: it reads the text, so it lists routes and `app.use` in the order they appear, which for code at the top
// level (and in mount bodies run at boot) is the order Express registers them.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const i = process.argv.indexOf('--rev'), rev = i > 0 ? process.argv[i + 1] : null;
const read = f => (rev ? execFileSync('git', ['show', `${rev}:${f}`], { encoding: 'utf8', maxBuffer: 1 << 28 }) : fs.readFileSync(f, 'utf8'));
const jsFiles = (rev ? execFileSync('git', ['ls-tree', '--name-only', rev, 'js/'], { encoding: 'utf8' }).split('\n') : fs.readdirSync('js').map(f => `js/${f}`))
  .filter(f => /^js\/[^/]+\.m?js$/.test(f) && !f.includes('.test.'));
const exporter = new Map();
for (const f of jsFiles) { const t = read(f); for (const m of t.matchAll(/export\s+(?:async\s+)?function\s+(mount[\w$]*)\s*\(/g)) exporter.set(m[1], { f, t }); }

const ROUTE = /\bapp\.(get|post|put|delete|patch|all|use)\(\s*(?:(['"`])([^'"`]*)\2)?/;
const out = [];
function walk(text, file, depth, seen) {
  text.split('\n').forEach((l, n) => {
    const code = l.replace(/\r$/, '');
    if (/^\s*(\/\/|\*)/.test(code)) return;
    const r = ROUTE.exec(code);
    if (r) out.push(`${r[1].toUpperCase()} ${r[3] ?? '(fn)'}`);
    const m = /^\s*(?:await\s+)?(mount[\w$]*)\(\s*app\b/.exec(code);
    if (m && exporter.has(m[1]) && depth < 3 && !seen.has(m[1])) {
      const { f, t } = exporter.get(m[1]);
      const start = t.search(new RegExp(`export\\s+(?:async\\s+)?function\\s+${m[1]}\\s*\\(`));
      walk(bodyOf(t, start), f, depth + 1, new Set([...seen, m[1]]));
    }
  });
}
// the text of the function that starts at `start`, by brace depth (strings and comments are rare enough in the
// openings of mount functions that a plain count is right; a mismatch shows as a diff, never as a silent pass)
function bodyOf(t, start) {
  const open = t.indexOf('{', t.indexOf(')', start));
  let d = 0, k = open;
  for (; k < t.length; k++) { if (t[k] === '{') d++; else if (t[k] === '}' && --d === 0) break; }
  return t.slice(open + 1, k);
}
walk(read('server.js'), 'server.js', 0, new Set());
process.stdout.write(out.join('\n') + '\n');
