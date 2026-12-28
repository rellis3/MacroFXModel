// Theory Lab practice index: every lesson's scenario drill in one file, for the mixed daily drill (practice.html).
//   node js/buildPracticeIndex.mjs          rebuild theory-lab/assets/practice-data.js, lesson-index.js (+ practice-admin.js)
//   node js/buildPracticeIndex.mjs --check  fail if either file is out of date (CI)
// Public lessons go in practice-data.js. Drills from admin-only lessons (action-*, institutional-*) go in
// practice-admin.js, which the server serves to the education admin only (like paths-admin.js).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'theory-lab');
const dir = path.join(root, 'lessons');
// Windows checkouts have CRLF: read every file as LF, so this writes the same bytes there as in CI.
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const pub = [], adm = [], lpub = {}, ladm = {};
// The level each lesson carries on the hub, as b, i or a: practice.html splits its drills by it.
const LV = Object.fromEntries(read(path.join(root, 'hub.html')).split('<a class="tl-card" ').slice(1).map(c => [(c.match(/href="lessons\/([a-z0-9-]+)\.html/) || [])[1], (c.match(/tl-diff-pill">(Beginner|Intermediate|Advanced)</) || [])[1]?.[0].toLowerCase()]));
const files = fs.readdirSync(dir).filter(f => f.endsWith('.html') && !f.includes('-micro')).sort();

// ── Prerequisites ─────────────────────────────────────────────────────────────
// Each lesson names its prerequisites in free text in .tl-meta ("Prereqs: A, B (helpful)"). Resolve the
// names to lesson slugs so lesson pages, the skill tree and practice.html can check them against your
// self-test scores. p = needed, h = helpful only. Names come from <a href> links, bare "slug.html",
// lesson titles, and the short names in ALIAS. "--report" prints what each line resolved to.
const ent = t => t.replace(/&amp;/g, '&').replace(/&rsquo;|&#8217;|’/g, "'").replace(/&ocirc;/g, 'ô').replace(/&mdash;|&#8212;/g, '—').replace(/&ndash;|&#8211;/g, '–').replace(/&nbsp;/g, ' ');
const norm = t => ent(t).toLowerCase().replace(/\s+/g, ' ').trim();
const ALIAS = {
  'bond pricing & ytm': 'bond-pricing-ytm', 'probability primer': 'primer-probability',
  'correlation & regression primer': 'primer-correlation-regression', 'returns & compounding primer': 'primer-returns-compounding',
  'black-scholes-merton': 'black-scholes', 'black-scholes': 'black-scholes', 'stationarity, acf/pacf': 'stationarity-acf-pacf',
  'pca & factor regimes': 'pca-factors', 'sharpe/sortino/calmar & the deflated sharpe ratio': 'sharpe-family-deflated',
  'hurst exponent & variance ratio test': 'hurst-variance-ratio', 'optimization basics': 'foundation-optimization-basics',
  "the fed's corridor": 'fed-corridor-iorb-srf-discount-window', 'the domino effect': 'domino-chain-cross-asset',
  'limit order books': 'limit-order-books', 'kalman filter & adaptive relationships': 'kalman-filter',
  'merton jump-diffusion model': 'merton-jump-diffusion', 'kelly criterion & position sizing': 'kelly-criterion',
  'second-order greeks': 'second-order-greeks', 'efficient market hypothesis': 'emh', 'emh lesson': 'emh',
  'regression diagnostics': 'regression-diagnostics', 'arima & var': 'arima-var', 'interest rate parity': 'interest-rate-parity',
  'bayesian inference': 'bayesian-inference', 'calculus for finance': 'calculus-for-finance', 'taylor rule': 'taylor-rule',
  'extreme value theory': 'extreme-value-theory', 'particle filter': 'particle-filter', 'heston model': 'heston-model',
  'ornstein-uhlenbeck & mean reversion': 'ou-mean-reversion',
};
const names = [];   // [normalised name, slug], longest first so "Conjugate Priors & Bayesian Updating" wins over "Bayesian"
const prereqRaw = {};
for (const f of files) {
  const s = read(path.join(dir, f)), slug = f.slice(0, -5);
  const t = norm(((s.match(/<h1 class="tl-title">([\s\S]*?)<\/h1>/) || [])[1] || '').replace(/<[^>]+>/g, ''));
  if (t) { names.push([t, slug]); if (t.startsWith('the ')) names.push([t.slice(4), slug]); }
  const m = s.match(/<div class="tl-meta">[\s\S]*?<span>Prereqs?:([\s\S]*?)<\/span>/);
  if (m) prereqRaw[slug] = m[1];
}
for (const [k, v] of Object.entries(ALIAS)) names.push([k, v]);
names.sort((a, b) => b[0].length - a[0].length);
const SOFT = /helpful|not required|loosely|familiarity/, SKIP = /deeper in/;
function resolvePrereqs(slug, raw) {
  // Mark every mention with its position: links first, then bare slug.html, then names in the remaining text.
  let txt = raw.replace(/<a [^>]*href="(?:\.\.\/lessons\/)?([a-z0-9-]+)\.html[^"]*"[^>]*>[\s\S]*?<\/a>/g, (_, sl) => '\u0001' + sl + '\u0002');
  txt = norm(txt.replace(/<[^>]+>/g, ''));
  txt = txt.replace(/\b([a-z0-9-]+)\.html(?: \([^)]*\))?/g, (_, sl) => '\u0001' + sl + '\u0002');
  // Replace names only in the plain text between markers, never inside a marker already placed.
  for (const [n, sl] of names) {
    txt = txt.split(/(\u0001[^\u0002]*\u0002)/).map(seg => seg[0] === '\u0001' ? seg : seg.split(n).join('\u0001' + sl + '\u0002')).join('');
  }
  // "X and Y help but aren't required": the whole line is a nice-to-have.
  const allSoft = /none required|aren't required|help but/.test(txt);
  const p = [], h = [], parts = txt.split('\u0001');
  for (let k = 1; k < parts.length; k++) {
    const [sl, after] = parts[k].split('\u0002');
    if (sl === slug || !files.includes(sl + '.html') || p.includes(sl) || h.includes(sl)) continue;
    const before = parts[k - 1].split('\u0002').pop();
    if (SKIP.test(before)) continue;
    (allSoft || SOFT.test(after) ? h : p).push(sl);
  }
  return { p, h };
}
const report = process.argv.includes('--report');
for (const f of files) {
  const s = read(path.join(dir, f)), slug = f.slice(0, -5);
  const admin = /^(action|institutional)-/.test(slug);
  const h1 = ((s.match(/<h1 class="tl-title">([\s\S]*?)<\/h1>/) || [])[1] || slug).replace(/<[^>]+>/g, '').trim();
  // Self-test size as a non-admin reader sees it, so practice.html can say "mastered" without fetching the lesson.
  const seen = admin ? s : s.replace(/<!-- DESK:START -->[\s\S]*?<!-- DESK:END -->/g, '');
  const entry = (admin ? ladm : lpub)[slug] = { t: h1, q: (seen.match(/<details class="tl-quiz"/g) || []).length };
  if (LV[slug]) entry.lv = LV[slug];   // b, i or a, from the hub's pill: the skill tree shows it
  if (prereqRaw[slug] != null) {
    // A public lesson never points at an admin-only one: the shared view would show a dead link.
    const ok = sl => admin || !/^(action|institutional)-/.test(sl), r = resolvePrereqs(slug, prereqRaw[slug]);
    const p = r.p.filter(ok), h = r.h.filter(ok);
    if (p.length) entry.p = p;
    if (h.length) entry.h = h;
    if (report) console.log(slug.padEnd(42), 'needs', JSON.stringify(p), 'helpful', JSON.stringify(h), '\n   ', norm(prereqRaw[slug].replace(/<[^>]+>/g, '')).slice(0, 150));
  }
  const m = s.match(/<div class="tl-drill"[\s\S]*?<div class="tl-drill-outcome">[\s\S]*?<\/div>\s*<\/div>/);
  if (!m) continue;
  const drill = m[0].replace(/<!-- DESK:START -->[\s\S]*?<!-- DESK:END -->/g, '').replace(/\n\s*/g, ' ');
  const date = (drill.match(/data-date="([^"]+)"/) || [])[1] || null;
  (admin ? adm : pub).push({ slug, title: h1, date, lv: LV[slug], html: drill });
}
const head = '/* Generated by js/buildPracticeIndex.mjs from the lessons\' own drills. Do not edit by hand. */\n';
const out = {
  'practice-data.js': head + 'window.TL_DRILLS = ' + JSON.stringify(pub) + ';\n',
  // Small on purpose: paths.html and practice.html load it for titles and self-test sizes ("mastered" needs both).
  'lesson-index.js': head + 'window.TL_LESSONS = ' + JSON.stringify(lpub) + ';\n',
  'practice-admin.js': head + '(window.TL_DRILLS = window.TL_DRILLS || []).push.apply(window.TL_DRILLS, ' + JSON.stringify(adm) + ');\n' +
    'Object.assign(window.TL_LESSONS = window.TL_LESSONS || {}, ' + JSON.stringify(ladm) + ');\n',
};
const check = process.argv.includes('--check'); let bad = 0;
// lesson-index.js: { slug: { t: title, q: self-test questions, p: [prerequisite slugs], h: [helpful slugs] } } for every public lesson; admin lessons are added by practice-admin.js.
for (const [name, txt] of Object.entries(out)) {
  const p = path.join(root, 'assets', name);
  if (check) { const cur = fs.existsSync(p) ? read(p) : ''; if (cur !== txt) { console.log(`  ✗ FAIL ${name} is out of date: run node js/buildPracticeIndex.mjs`); bad++; } }
  else fs.writeFileSync(p, txt);
}
console.log(`  ${pub.length} public drills, ${adm.length} admin drills` + (check ? (bad ? `\n\n${bad} FAILED` : '\n\nall passed') : ' written'));
process.exit(bad ? 1 : 0);
