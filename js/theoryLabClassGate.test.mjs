// Theory Lab classes (theory-lab/class.html) are admin-only unless HIDE_CLASS_EDUCATION=0 (server.js). This checks the
// server's own regexes against the real pages: hiding strips every class link and card, the micro-UI strip does not
// eat the class block, the 404 rule covers the page and its files (and nothing else), and every class has its lesson link.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
const lit = name => {
  const m = server.match(new RegExp(`const ${name} = (\\/.+\\/[gimsuy]*);`));
  assert.ok(m, `${name} not found in server.js`);
  return eval(m[1]);   // a regex literal copied from server.js
};
const CLASS_BLOCK_RE = lit('CLASS_BLOCK_RE'), CLASS_PAGE_RE = lit('CLASS_PAGE_RE'), MICRO_CALLOUT_RE = lit('MICRO_CALLOUT_RE');
let n = 0;
const ok = (c, msg) => { assert.ok(c, msg); n++; };

ok(/HIDE_CLASS_EDUCATION = \(process\.env\.HIDE_CLASS_EDUCATION \?\? '1'\) !== '0'/.test(server), 'classes default to hidden');
ok(/if \(HIDE_CLASS_EDUCATION && !isAdmin\) html = html\.replace\(CLASS_BLOCK_RE, ''\)/.test(server), 'pages strip class blocks for non-admins');
ok(server.indexOf('if (HIDE_CLASS_EDUCATION) {') < server.indexOf('if (HIDE_DESK_EDUCATION) {\r\n  app.get(EDU_HTML_PAGE_RE') ||
   server.indexOf('if (HIDE_CLASS_EDUCATION) {') < server.indexOf('if (HIDE_DESK_EDUCATION) {\n  app.get(EDU_HTML_PAGE_RE'), 'class 404 registered before the desk page handler');

for (const p of ['/theory-lab/class.html', '/theory-lab/class/ito-lemma.json', '/theory-lab/class/ito-lemma.timing.json', '/theory-lab/class/audio/ito-lemma.m4a', '/theory-lab/class/index.json'])
  ok(CLASS_PAGE_RE.test(p), `404 rule covers ${p}`);
for (const p of ['/theory-lab/classroom.html', '/theory-lab/lessons/class-notes.html', '/theory-lab/assets/class.js', '/theory-lab/index.html'])
  ok(!CLASS_PAGE_RE.test(p), `404 rule leaves ${p} alone`);

const strip = h => h.replace(MICRO_CALLOUT_RE, '').replace(CLASS_BLOCK_RE, '');
const index = fs.readFileSync(path.join(ROOT, 'theory-lab', 'index.html'), 'utf8');
ok(/class\.html/.test(index), 'start page links the classes for admins');
ok(!/class\.html/.test(strip(index)), 'start page has no class link once stripped');

const cdir = path.join(ROOT, 'theory-lab', 'class');
// the published list (build_class.py / publish_classes.py write it); drafts still being written are not in it yet
const classes = JSON.parse(fs.readFileSync(path.join(cdir, 'index.json'), 'utf8')).classes.map(c => c.slug + '.json');
ok(classes.length > 0, 'at least one class');
for (const f of classes) {
  const c = JSON.parse(fs.readFileSync(path.join(cdir, f), 'utf8'));
  const html = fs.readFileSync(path.join(ROOT, 'theory-lab', c.lesson), 'utf8');
  ok(html.includes(`class.html?l=${c.slug}`), `${c.lesson} links its class (run build_class.py --links-only)`);
  ok(html.replace(MICRO_CALLOUT_RE, '').includes(`class.html?l=${c.slug}`), `${c.lesson}: the micro strip leaves the class link`);
  ok(!strip(html).includes('class.html'), `${c.lesson}: no class link once stripped`);
}
for (const f of fs.readdirSync(path.join(ROOT, 'theory-lab', 'lessons'))) {
  if (!f.endsWith('.html')) continue;
  const html = fs.readFileSync(path.join(ROOT, 'theory-lab', 'lessons', f), 'utf8');
  if (!html.includes('class.html')) continue;
  ok(!html.replace(CLASS_BLOCK_RE, '').includes('class.html'), `lessons/${f}: every class link sits inside CLASS markers`);
}
console.log(`theoryLabClassGate: ${n} checks passed`);
