// scripts/server_split/candidates.mjs: which runs of server.js sections can move next (plans/SERVER_SPLIT_PLAN.md).
// A section is movable when nothing else in server.js uses a name it declares at the top level, it has no background
// job (svcInterval), no line changed in the last 14 days and no Desk Terminal commit in the last 30.
//   git blame --line-porcelain server.js | grep -E "^(committer-time|summary) " > blame.txt
//   node scripts/server_split/candidates.mjs blame.txt
import fs from 'node:fs';
const blame = fs.readFileSync(process.argv[2], 'utf8').split('\n');
const t = [], sm = [];
for (let i = 0; i + 1 < blame.length; i += 2) { t.push(+blame[i].split(' ')[1]); sm.push(blame[i + 1].slice(8)); }
const L = fs.readFileSync('server.js', 'utf8').split('\n');
if (t.length !== L.length && t.length !== L.length - 1) { console.error(`blame has ${t.length} lines, server.js ${L.length}: rebuild blame.txt`); process.exit(2); }
const heads = [0]; L.forEach((l, i) => { if (i && l.startsWith('// ── ')) heads.push(i); });
const now = Date.now() / 1000, all = L.join('\n');
const secs = heads.map((a, k) => {
  const b = k + 1 < heads.length ? heads[k + 1] : L.length;
  const body = L.slice(a, b);
  const names = new Set();
  for (const l of body) { const m = /^(?:export\s+)?(?:async\s+)?(?:function\*?\s+([\w$]+)|(?:const|let|var|class)\s+([\w$]+))/.exec(l); if (m) names.add(m[1] || m[2]); }
  const rest = [...L.slice(0, a), ...L.slice(b)].join('\n').replace(/\.\.\./g, ' , ');   // `...name` is a use of name
  const usedElsewhere = [...names].filter(n => new RegExp(`(?<![.\\w$])${n.replace(/\$/g, '\\$')}\\b`).test(rest));
  let newest = 0, desk = 0;
  for (let i = a; i < b; i++) { if (t[i] > newest) newest = t[i]; if (/desk|terminal/i.test(sm[i] || '') && now - t[i] < 30 * 86400) desk++; }
  const text = body.join('\n');
  return { line: a + 1, end: b, lines: b - a, title: L[a].replace(/^\/\/ ──\s*/, '').replace(/[─\s\r]+$/, '').slice(0, 70),
    routes: (text.match(/\bapp\.(get|post|put|delete|patch|all)\(/g) || []).length, jobs: (text.match(/svcInterval\(/g) || []).length,
    uses: (text.match(/\bapp\.use\(/g) || []).length, age: Math.round((now - newest) / 86400), desk, usedElsewhere };
});
const ok = s => s.line > 1 && !s.usedElsewhere.length && !s.jobs && !s.uses && s.age >= 14 && !s.desk;
const runs = []; let cur = null;
for (const s of secs) { if (ok(s)) { if (!cur) runs.push(cur = []); cur.push(s); } else cur = null; }
runs.sort((x, y) => y.reduce((a, s) => a + s.lines, 0) - x.reduce((a, s) => a + s.lines, 0));
for (const r of runs.slice(0, Number(process.argv[3] || 15))) {
  const n = r.reduce((a, s) => a + s.lines, 0);
  console.log(`${n} lines, ${r.length} sections, ${r.reduce((a, s) => a + s.routes, 0)} routes, newest ${Math.min(...r.map(s => s.age))}d: lines ${r[0].line}-${r[r.length - 1].end}`);
  console.log(`   from "${r[0].title}"\n   to next "${secs[secs.indexOf(r[r.length - 1]) + 1]?.title}"`);
}
