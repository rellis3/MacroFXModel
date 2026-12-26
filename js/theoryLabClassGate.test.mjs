// Theory Lab classes (theory-lab/class.html): the owner has them all; a learner has the Theory Lab set, cut (js/learnClasses.js), unless they are
// switched off (server.js). This checks the server's own regexes against the real pages: switching off strips every class link and card, the micro-UI
// strip does not eat the class block, the gate covers the page and its files (and nothing else), and every class has its lesson link.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLASS_AUDIO_RE } from './classAudio.js';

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

ok(/HIDE_CLASS_EDUCATION = \(process\.env\.HIDE_CLASS_EDUCATION \?\? '0'\) !== '0'/.test(server), 'HIDE_CLASS_EDUCATION=1 is the hard off switch');
ok(/if \(!isAdmin && _classesOff\(req\)\) html = html\.replace\(CLASS_BLOCK_RE, ''\)/.test(server), 'pages strip class blocks for a learner when classes are off');
const GATE = 'app.get(CLASS_PAGE_RE, async (req, res, next) => {', gateAt = server.indexOf(GATE), gate = server.slice(gateAt, server.indexOf('\n});', gateAt));
ok(gateAt > 0 && gateAt < server.indexOf('app.get(EDU_HTML_PAGE_RE'), 'class gate registered before the desk page handler');
ok(gate.includes('if (_classesOff(req)) return gone();') && gate.includes('if (!f || (f.slug && !_learnClasses.learnerMay(f.slug, _LEARN_CLASS_OPTS))) return gone();'), 'off, an unknown file and the private sets are all a 404');

for (const p of ['/theory-lab/class.html', '/theory-lab/class/ito-lemma.json', '/theory-lab/class/ito-lemma.timing.json', '/theory-lab/class/audio/ito-lemma.m4a', '/theory-lab/class/index.json'])
  ok(CLASS_PAGE_RE.test(p), `404 rule covers ${p}`);
for (const p of ['/theory-lab/classroom.html', '/theory-lab/lessons/class-notes.html', '/theory-lab/assets/class.js', '/theory-lab/index.html'])
  ok(!CLASS_PAGE_RE.test(p), `404 rule leaves ${p} alone`);

// The narration is streamed from R2 (js/classAudio.js), not the repo: its route must sit behind the class gate, and
// only plain slugs may reach R2.
const audioAt = server.indexOf('app.get(CLASS_AUDIO_RE, makeClassAudioHandler(');
ok(audioAt > 0 && gateAt > 0 && gateAt < audioAt, 'class audio route registered after the class gate (non-admins get the 404 first)');
ok(CLASS_AUDIO_RE.exec('/theory-lab/class/audio/ito-lemma.m4a')?.[1] === 'ito-lemma', 'audio route takes a plain slug');
for (const p of ['/theory-lab/class/audio/../server.m4a', '/theory-lab/class/audio/..%2fserver.m4a', '/theory-lab/class/audio/a/b.m4a',
                 '/theory-lab/class/audio/Ito.m4a', '/theory-lab/class/audio/-x.m4a', '/theory-lab/class/audio/x.m4a.bak'])
  ok(!CLASS_AUDIO_RE.test(p), `audio route refuses ${p}`);

const strip = h => h.replace(MICRO_CALLOUT_RE, '').replace(CLASS_BLOCK_RE, '');
const index = fs.readFileSync(path.join(ROOT, 'theory-lab', 'index.html'), 'utf8');
ok(/class\.html/.test(index), 'start page links the classes for admins');
ok(!/class\.html/.test(strip(index)), 'start page has no class link once stripped');

const cdir = path.join(ROOT, 'theory-lab', 'class');
// the published list (build_class.py / publish_classes.py write it); drafts still being written are not in it yet
const classes = JSON.parse(fs.readFileSync(path.join(cdir, 'index.json'), 'utf8')).classes.map(c => c.slug + '.json');
ok(classes.length > 0, 'at least one class');
// Narrated classes: the timing file must match the script (class.js plays the audio only when the hash matches), and
// the audio must be in R2 for that same timing. The .m4a files are not in git; scripts/upload_class_audio_r2.py
// uploads them and writes theory-lab/class/audio/manifest.json (slug -> bytes, sha256, md5, timing hash).
const fnv = text => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); };
const askKey = t => t.ask ? '\n?' + t.ask.q + '|' + (t.ask.wait == null ? 6 : t.ask.wait) : '';
const sayText = c => c.scenes.map(s => s.steps.map(t => (t.speak || t.say) + askKey(t)).join('\n')).join('\n\n');
const classJs = fs.readFileSync(path.join(ROOT, 'theory-lab', 'assets', 'class.js'), 'utf8');
ok(classJs.includes("A.src = 'class/audio/' + SLUG + '.m4a'"), 'class.js still asks for class/audio/<slug>.m4a (the R2-backed route)');
const audioManifest = JSON.parse(fs.readFileSync(path.join(cdir, 'audio', 'manifest.json'), 'utf8')).classes;
for (const f of classes) {
  const slug = f.slice(0, -5), tp = path.join(cdir, slug + '.timing.json');
  if (!fs.existsSync(tp)) continue;               // script only: browser voice until narrated
  const timing = JSON.parse(fs.readFileSync(tp, 'utf8')).hash;
  // A script edited after its narration is allowed (class.js falls back to the browser voice until it is re-narrated),
  // so a stale timing is reported, not failed. A matching one means class.js WILL play the file: it must be in R2.
  if (timing !== fnv(sayText(JSON.parse(fs.readFileSync(path.join(cdir, f), 'utf8'))))) {
    console.log(`  note ${slug}: timing is for an older script; browser voice until build_class.py re-narrates it`);
    continue;
  }
  const a = audioManifest[slug];
  ok(a && a.bytes > 0 && /^[0-9a-f]{64}$/.test(a.sha256), `${slug}: narration listed in audio/manifest.json (run scripts/upload_class_audio_r2.py)`);
  ok(a.timing === timing, `${slug}: the audio in R2 was rendered for this timing (re-upload after re-narrating)`);
}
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
