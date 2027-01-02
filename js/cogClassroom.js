// js/cogClassroom.js: the temporary "COG Classroom" page, a private link for C.OG to watch the first three COG hub classes (owner, 2027-01-02).
//
//   /cog-classroom/<key>/                       the page: three cards
//   /cog-classroom/<key>/class.html?l=<slug>    the ordinary class player, without the site's menus
//   /cog-classroom/<key>/class/<slug>.json      (and .timing.json, and audio/<slug>.m4a) for those three classes only
//
// No sign-in: the key in the address is the lock. This repo is public, so only the key's SHA-256 is here; the key itself is never committed or logged.
// Everything else under the path, a wrong key, and any visit after EXPIRES is the same plain 404. The COG classes stay owner only everywhere else
// (js/learnClasses.js). To close it early set OPEN to false; once it has expired, delete this file, its test and its one line in server.js.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const OPEN = true;
export const EXPIRES = '2027-02-02T00:00:00Z';
export const KEY_SHA256 = '5b9dde14a5cb5c68a333b7d75cd7eec2e4eb00efead0dfcdfb3a05921fb47154';
export const CLASSES = [
  { slug: 'cog-why-macro-comes-first', title: 'Why macro comes first', text: 'Noise, costs, and why you test an idea before you trade it.' },
  { slug: 'cog-what-moves-markets', title: 'What moves markets, and in what order', text: 'Five markets, each an input to the next, and why only the surprise moves them.' },
  { slug: 'cog-the-fed-and-liquidity', title: 'The Fed and liquidity, with the sums', text: 'How the Fed holds its rate in a range, the futures odds by hand, and where the cash sits.' },
];
export const COG_CLASSROOM_RE = /^\/cog-classroom(?:\/|$)/;

export function keyOk(key, sha = KEY_SHA256) {
  const got = crypto.createHash('sha256').update(String(key)).digest();
  return crypto.timingSafeEqual(got, Buffer.from(sha, 'hex'));
}
export const isOpen = (now = Date.now()) => OPEN && now < Date.parse(EXPIRES);

/** What an address asks for: { key, kind: 'home' | 'bare' | 'player' | 'script' | 'timing' | 'audio', slug }, or null. */
export function parse(p) {
  const m = /^\/cog-classroom\/([A-Za-z0-9_-]{20,64})(\/.*)?$/.exec(p); if (!m) return null;
  const key = m[1], rest = m[2];
  if (!rest) return { key, kind: 'bare' };
  if (rest === '/') return { key, kind: 'home' };
  if (rest === '/class.html') return { key, kind: 'player' };
  const f = /^\/class\/(audio\/)?([a-z0-9-]+)(\.timing\.json|\.json|\.m4a)$/.exec(rest);
  if (!f || !!f[1] !== (f[3] === '.m4a') || !CLASSES.some(c => c.slug === f[2])) return null;
  return { key, kind: f[1] ? 'audio' : f[3] === '.json' ? 'script' : 'timing', slug: f[2] };
}

/** The class player with the links into the rest of the site taken out: a guest would only meet a sign-in page behind them. */
export function guestPlayer(html) {
  return html
    .replace(/<!-- DESK:(?:START|END) -->/g, '')
    .replace(/<div class="tl-crumb cl-crumb">[\s\S]*?<\/div>/, '<div class="tl-crumb cl-crumb"><a href="./">← COG Classroom</a></div>')
    .replace(/<a id="cl-lesson"[^>]*>[\s\S]*?<\/a>/, '<a id="cl-lesson" style="display:none"></a>')   // class.js sets its address, so the element stays
    .replace(/\s*<script src="assets\/topbar\.js[^>]*><\/script>/, '')
    .replace('Theory Lab · Class', 'COG Classroom')
    .replace('<title>Class — Theory Lab</title>', '<title>COG Classroom</title>')
    .replace(/(href|src)="assets\//g, '$1="/theory-lab/assets/');
}

export function homePage(minutes = {}) {
  const cards = CLASSES.map((c, i) => `      <a class="tl-card" href="class.html?l=${c.slug}">
        <div class="tl-card-num">Class ${i + 1}${minutes[c.slug] ? ` · ${minutes[c.slug]} min` : ''}</div>
        <h3>${c.title}</h3>
        <p>${c.text}</p>
      </a>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title>COG Classroom</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/theory-lab/assets/theory.css">
</head>
<body>
<div id="page">
  <div class="tl-hub-hero">
    <div class="tl-kicker">A private preview</div>
    <h1>COG Classroom</h1>
    <p>The first three lessons of C.OG's macro course, talked through by a computer voice while the pictures draw themselves. Best watched in order, with the sound on.</p>
  </div>
  <div class="tl-cat">
    <div class="tl-grid">
${cards}
    </div>
  </div>
  <p style="color:var(--text3);font-size:13px;margin-top:28px">The scripts are our own words, built on the course. Where a class says "we tested it", that is our own test, not the course's. Some pictures have a slider to try.</p>
</div>
</body>
</html>
`;
}

export function makeCogClassroom({ root, audio, now = Date.now, sha = KEY_SHA256 }) {
  const dir = path.join(root, 'theory-lab'), read = f => fs.promises.readFile(path.join(dir, f), 'utf8');
  return async function cogClassroom(req, res, next) {
    res.set({ 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' });
    const gone = () => res.status(404).type('html').send('<!doctype html><title>Not Found</title><p>Not found.</p>');
    try {
      const a = isOpen(now()) ? parse(req.path) : null;
      if (!a || !keyOk(a.key, sha)) return gone();
      if (a.kind === 'bare') return res.redirect(302, `/cog-classroom/${a.key}/`);
      if (a.kind === 'home') {
        const ix = JSON.parse(await read('class/index.json'));
        return res.type('html').send(homePage(Object.fromEntries(ix.classes.map(c => [c.slug, c.minutes]))));
      }
      if (a.kind === 'player') return res.type('html').send(guestPlayer(await read('class.html')));
      if (a.kind === 'script') { const { sources, ...cls } = JSON.parse(await read(`class/${a.slug}.json`)); return res.json(cls); }   // the sources name our own files
      if (a.kind === 'timing') return res.json(JSON.parse(await read(`class/${a.slug}.timing.json`)));
      const file = path.join(dir, 'class', 'audio', `${a.slug}.m4a`);
      if (fs.existsSync(file)) return res.sendFile(file, { cacheControl: false });
      req.url = `/theory-lab/class/audio/${a.slug}.m4a`;   // the ordinary narration route (js/classAudio.js), from R2
      return audio(req, res, gone);
    } catch (e) { next(e); }
  };
}
