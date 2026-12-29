// cog-standalone/server.test.mjs: the standalone site's strict allow-list and the podcast proxies, against a stub main app (no network, no env secrets).
// Run: node --test cog-standalone/server.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import express from 'express';

const require = createRequire(import.meta.url);
const MP3 = Buffer.alloc(5000, 3); MP3[0] = 0x49; MP3[1] = 0x44; MP3[2] = 0x33;
let up, site, base, seen = [];

before(async () => {
  const main = express();
  main.use((req, _res, next) => { seen.push(req.path); next(); });
  main.get('/api/helix/podcast/public/episodes', (_q, res) => res.json({ ok: true, episodes: [
    { id: '2026-11-27-podcast-weekly', title: 'Weekly', part: 'podcast-weekly', label: 'Weekly deep-dive', seconds: 900, at: '2026-11-27T10:00:00Z', chapters: [{ title: 'Open', start: 0 }], secret: 'x', transcript: true },
    { id: '../bad', title: 'bad', at: '2026-11-27T10:00:00Z' },
  ], schedule: [{ part: 'podcast-weekly', label: 'Weekly deep-dive', day: 7, time: '18:50', secret: 'x' }, { part: 'podcast-diary', label: 'Research diary', day: 3, time: '19:30', private: true }] }));
  main.get('/api/helix/podcast/public/feed.xml', (_q, res) => res.type('application/rss+xml').send(
    '<?xml version="1.0"?><rss><channel><link>https://coghostorical-volitility-production.up.railway.app/podcast</link><itunes:block>Yes</itunes:block>'
    + '<itunes:image href="https://coghostorical-volitility-production.up.railway.app/podcast/cover.png"/>'
    + '<item><enclosure url="https://coghostorical-volitility-production.up.railway.app/api/podcast/2026-11-27-podcast-weekly.mp3" length="5000" type="audio/mpeg"/></item></channel></rss>'));
  main.get('/api/helix/podcast/public/transcript/:id', (req, res) => (req.params.id === '2026-11-27-podcast-weekly'
    ? res.json({ ok: true, id: req.params.id, cues: [{ t: 4, s: 'Sophie', x: 'Welcome.', secret: 'x' }, { t: 'bad', s: 'Tom', x: 'dropped' }, { t: 6.5, s: 'Tom', x: 'Thanks.' }] }) : res.status(404).json({ ok: false })));
  main.get('/api/helix/podcast/public/:file', (req, res) => {
    if (req.params.file !== '2026-11-27-podcast-weekly.mp3') return res.status(404).end();
    res.set({ 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' });
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.get('range') || '');
    if (m) { const s = +m[1], e = m[2] ? Math.min(+m[2], MP3.length - 1) : MP3.length - 1; if (s >= MP3.length) return res.status(416).set('Content-Range', `bytes */${MP3.length}`).end(); return res.status(206).set('Content-Range', `bytes ${s}-${e}/${MP3.length}`).send(MP3.subarray(s, e + 1)); }
    res.send(MP3);
  });
  main.get('/api/helix/letter/public/index', (_q, res) => res.json({ ok: true, editions: [{ id: '2026-12-11-morning', date: '2026-12-11', part: 'morning', title: 'THE HELIX LETTER' }] }));
  main.get('/api/helix/letter/public/:id', (req, res) => (req.params.id === '2026-12-11-morning' ? res.json({ ok: true, edition: { id: '2026-12-11-morning', date: '2026-12-11', part: 'morning', sections: [] } }) : res.status(404).json({ ok: false })));
  main.use((req, res) => res.status(418).send('upstream should never see this'));
  up = await new Promise(r => { const s = main.listen(0, '127.0.0.1', () => r(s)); });
  process.env.MAIN_APP_URL = `http://127.0.0.1:${up.address().port}`;
  const { app } = require('./server.js');
  site = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  base = `http://127.0.0.1:${site.address().port}`;
});
after(() => { site?.close(); up?.close(); });

test('the allow-list: only the listed paths answer, everything else 404s and never reaches the main app', async () => {
  for (const p of ['/', '/cog-replay.html', '/api/config', '/robots.txt', '/podcast', '/podcast/', '/podcast?ep=2026-11-27-podcast-weekly&t=30', '/podcast/cover.svg', '/podcast/cover.png', '/privacy']) {
    const r = await fetch(base + p); assert.equal(r.status, 200, p); await r.arrayBuffer();
  }
  seen = [];
  for (const p of ['/podcast.html', '/podcast/x', '/api/podcast', '/api/podcast/hide', '/api/helix/podcast/public/episodes', '/api/helix/media', '/server.js', '/package.json',
    '/api/podcast/..%2F..%2Fapi%2Fhelix%2Fmedia', '/api/podcast/abc.mp3', '/api/podcast/2026-11-27-podcast-weekly.wav', '/index.html', '/desk-terminal.html']) {
    const r = await fetch(base + p); assert.equal(r.status, 404, p); await r.arrayBuffer();
  }
  assert.ok(seen.every(p => p.startsWith('/api/helix/podcast/public/')), `upstream saw ${seen.join(', ')}`);
  seen = [];
  for (const p of ['/letter.html', '/api/letter', '/api/letter/../x', '/api/letter/2026-12-11-noon', '/api/helix/letter/public/index']) { const r = await fetch(base + p); assert.equal(r.status, 404, p); await r.arrayBuffer(); }
  assert.deepEqual(seen, [], 'a bad letter path never reaches the main app');
  const post = await fetch(`${base}/api/podcast/episodes`, { method: 'POST' }); assert.equal(post.status, 404); await post.arrayBuffer();
});

test('noindex: robots.txt, the meta tag and X-Robots-Tag on the page, list, feed and MP3', async () => {
  assert.match(await (await fetch(`${base}/robots.txt`)).text(), /Disallow: \/podcast\nDisallow: \/api\/podcast/);
  const page = await fetch(`${base}/podcast`); assert.match(page.headers.get('x-robots-tag'), /noindex/);
  const html = await page.text(); assert.ok(html.includes('<meta name="robots" content="noindex,nofollow">') && html.includes('Description only: not advice.'));
  assert.ok(!/<script[^>]+src=/i.test(html), 'no external scripts');
  for (const p of ['/api/podcast/episodes', '/api/podcast/feed.xml', '/api/podcast/2026-11-27-podcast-weekly.mp3']) {
    const r = await fetch(base + p); assert.match(r.headers.get('x-robots-tag') || '', /noindex/, p); await r.arrayBuffer();
  }
});

test('episodes are proxied and re-checked (only known fields, bad ids dropped)', async () => {
  const j = await (await fetch(`${base}/api/podcast/episodes`)).json();
  assert.equal(j.episodes.length, 1); assert.equal(j.episodes[0].secret, undefined); assert.deepEqual(j.episodes[0].chapters, [{ title: 'Open', start: 0 }]);
  assert.deepEqual(j.schedule, [{ part: 'podcast-weekly', label: 'Weekly deep-dive', day: 7, time: '18:50' }], 'the schedule goes out, a private show does not');
});

test('the transcript with speakers is proxied and re-checked; an episode without one, or a bad id, is 404', async () => {
  const j = await (await fetch(`${base}/api/podcast/episodes`)).json(); assert.equal(j.episodes[0].transcript, true);
  const r = await fetch(`${base}/api/podcast/transcript/2026-11-27-podcast-weekly`); assert.equal(r.status, 200); assert.match(r.headers.get('x-robots-tag'), /noindex/);
  assert.deepEqual((await r.json()).cues, [{ t: 4, s: 'Sophie', x: 'Welcome.' }, { t: 6.5, s: 'Tom', x: 'Thanks.' }]);
  for (const p of ['/api/podcast/transcript/2026-11-20-podcast-daily', '/api/podcast/transcript/..%2Fx', '/api/podcast/transcript']) { const m = await fetch(base + p); assert.equal(m.status, 404, p); await m.arrayBuffer(); }
});

test('the feed: enclosure, page and cover addresses rewritten to this host; itunes:block kept', async () => {
  const xml = await (await fetch(`${base}/api/podcast/feed.xml`)).text();
  assert.ok(xml.includes(`url="${base}/api/podcast/2026-11-27-podcast-weekly.mp3"`), xml);
  assert.ok(xml.includes(`<link>${base}/podcast</link>`) && xml.includes(`href="${base}/podcast/cover.png"`));
  assert.ok(!xml.includes('coghostorical') && xml.includes('<itunes:block>Yes</itunes:block>'));
});

test('the MP3 streams with Range passed through: 200, 206, 416, download header', async () => {
  const full = await fetch(`${base}/api/podcast/2026-11-27-podcast-weekly.mp3`); assert.equal(full.status, 200);
  assert.equal(full.headers.get('content-type'), 'audio/mpeg'); assert.equal((await full.arrayBuffer()).byteLength, 5000);
  const part = await fetch(`${base}/api/podcast/2026-11-27-podcast-weekly.mp3`, { headers: { Range: 'bytes=100-199' } });
  assert.equal(part.status, 206); assert.equal(part.headers.get('content-range'), 'bytes 100-199/5000'); assert.equal((await part.arrayBuffer()).byteLength, 100);
  const bad = await fetch(`${base}/api/podcast/2026-11-27-podcast-weekly.mp3`, { headers: { Range: 'bytes=9000-' } });
  assert.equal(bad.status, 416); assert.equal(bad.headers.get('content-range'), 'bytes */5000'); await bad.arrayBuffer();
  const dl = await fetch(`${base}/api/podcast/2026-11-27-podcast-weekly.mp3?download=1`); assert.match(dl.headers.get('content-disposition'), /attachment/); await dl.arrayBuffer();
  const missing = await fetch(`${base}/api/podcast/2026-11-20-podcast-daily.mp3`); assert.equal(missing.status, 404); await missing.arrayBuffer();
});

test('THE HELIX LETTER: /letter is the main app\'s page with the proxy base set, noindex; the index and an edition are proxied; a missing one is 404', async () => {
  const fs = await import('node:fs'); const path = await import('node:path'); const { fileURLToPath } = await import('node:url'); const here = path.dirname(fileURLToPath(import.meta.url));
  assert.equal(fs.readFileSync(path.join(here, 'letter.html'), 'utf8'), fs.readFileSync(path.join(here, '..', 'letter.html'), 'utf8'), 'cog-standalone/letter.html must be a copy of letter.html (cp letter.html cog-standalone/)');
  const page = await fetch(`${base}/letter`); assert.equal(page.status, 200); assert.match(page.headers.get('x-robots-tag'), /noindex/);
  const html = await page.text(); assert.ok(html.includes("window.LETTER_API='/api/letter'") && html.includes('noindex'), 'proxy base injected');
  assert.ok(!/<script[^>]+src=/i.test(html), 'no external scripts');
  const idx = await (await fetch(`${base}/api/letter/index`)).json(); assert.equal(idx.editions[0].id, '2026-12-11-morning');
  const ed = await fetch(`${base}/api/letter/2026-12-11-morning`); assert.equal(ed.status, 200); assert.equal((await ed.json()).edition.part, 'morning');
  const miss = await fetch(`${base}/api/letter/2026-12-12-evening`); assert.equal(miss.status, 404); await miss.arrayBuffer();
  assert.match(await (await fetch(`${base}/robots.txt`)).text(), /Disallow: \/letter/);
});

test('LETTER READERS: one count per visitor per day (same browser twice = one reader, two opens); bots and link previews not counted; no cookie', async () => {
  const { readersToday } = require('./server.js');
  const open = async ua => { const r = await fetch(`${base}/letter`, { headers: { 'user-agent': ua, 'x-forwarded-for': '203.0.113.9' } }); await r.text(); assert.equal(r.headers.get('set-cookie'), null); };
  await open('Mozilla/5.0 test-a'); await new Promise(r => setTimeout(r, 20));
  const a = readersToday();
  await open('Mozilla/5.0 test-a'); await open('TelegramBot (like TwitterBot)'); await open('Mozilla/5.0 test-b'); await new Promise(r => setTimeout(r, 20));
  const b = readersToday();
  assert.equal(b.readers - a.readers, 1); assert.equal(b.opens - a.opens, 2);
  assert.match(await (await fetch(`${base}/privacy`)).text(), /different visitors open the Letter each day/);
});
