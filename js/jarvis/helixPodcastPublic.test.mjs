// js/jarvis/helixPodcastPublic.test.mjs: the PUBLIC podcast routes on a mounted express app with a fake R2 (no network). Run: node --test js/jarvis/helixPodcastPublic.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { publicEpisodes, readHiddenIds, publicRss, PUBLIC_PARTS } from './helixPodcastPublic.js';
import { readChapters, validateEpisode, readTranscript } from './helixBroadcastCore.js';

const at = d => `2026-11-${d}T10:00:00.000Z`;
const EPISODES = [
  { id: '2026-11-27-podcast-weekly', part: 'podcast-weekly', title: 'Weekly deep-dive', seconds: 900, at: at(27), bytes: 4000, chapters: [{ title: 'Open', start: 0 }, { title: 'Rates', start: 61.2 }] },
  { id: '2026-11-26-podcast-flash-cpi', part: 'podcast-flash', title: 'CPI flash', seconds: 180, at: at(26), bytes: 4000 },
  { id: '2026-11-25-podcast-daily', part: 'podcast-daily', title: 'Daily', seconds: 500, at: at(25), bytes: 4000 },
  { id: '2026-11-22-weekly', part: 'weekly', title: 'Week in review', seconds: 600, at: at(22), bytes: 4000 },
  { id: '2026-11-23-weekahead', part: 'weekahead', title: 'Week ahead', seconds: 600, at: at(23), bytes: 4000 },
  { id: '2026-11-27-morning', part: 'morning', title: 'Morning briefing', seconds: 300, at: at(27), bytes: 4000 },
  { id: '2026-11-27-special-x', part: 'special', title: 'Special', seconds: 300, at: at(27), bytes: 4000 },
  { id: '2026-11-24-podcast-daily', part: 'podcast-daily', title: 'Hidden daily', seconds: 500, at: at(24), bytes: 4000 },
  { id: '2026-11-21-podcast-daily', part: 'podcast-daily', title: 'Media-hidden daily', seconds: 500, at: at(21), bytes: 4000 },
];
const MP3 = Buffer.alloc(4000, 7); MP3[0] = 0x49; MP3[1] = 0x44; MP3[2] = 0x33;

function fakeR2() {
  const json = new Map([
    ['helix/podcast/index.json', { episodes: EPISODES }],
    ['helix/podcast/hidden.json', { ids: ['2026-11-24-podcast-daily'] }],
    ['helix/media/hidden.json', { ids: ['pod-2026-11-21-podcast-daily', 'AbCdEfGhIjK'] }],
  ]);
  return { configured: () => true, getJSON: async k => json.get(k) ?? null, putJSON: async (k, v) => { json.set(k, v); }, getBuffer: async k => (/\.mp3$/.test(k) ? MP3 : null), json };
}

async function server({ owner = false } = {}) {
  process.env.HELIX_PODCAST_KEY = 'privatekey0123456789abcd';
  process.env.HELIX_PODCAST_PUBLIC_BASE = 'https://standalone.example';
  const app = express(), r2 = fakeR2();
  const deps = { express, r2, kv: { get: async () => null, put: async () => {} }, ownerOnly: (_q, res, next) => (owner ? next() : res.status(401).json({ ok: false })) };
  await (await import('./helixBroadcast.js')).mount(app, deps);          // the private routes first: /public/ must still reach the public ones
  await (await import('./helixPodcastPublic.js')).mount(app, deps);
  const s = await new Promise(r => { const x = app.listen(0, '127.0.0.1', () => r(x)); });
  return { base: `http://127.0.0.1:${s.address().port}`, close: () => s.close(), r2 };
}

test('the public filter: public parts only, both hidden lists honoured, newest first', () => {
  const hidden = new Set([...readHiddenIds({ ids: ['2026-11-24-podcast-daily'] }), ...readHiddenIds({ ids: ['pod-2026-11-21-podcast-daily'] })]);
  const rows = publicEpisodes(EPISODES, hidden);
  assert.deepEqual(rows.map(r => r.id), ['2026-11-27-podcast-weekly', '2026-11-26-podcast-flash-cpi', '2026-11-25-podcast-daily']);     // no video soundtrack, ever
  assert.ok(rows.every(r => PUBLIC_PARTS.includes(r.part) && r.label));
  assert.deepEqual(rows[0].chapters, [{ title: 'Open', start: 0 }, { title: 'Rates', start: 61.2 }]);
  assert.equal(rows[1].chapters, undefined);
  assert.equal(rows[1].label, 'Release flash');
});

test('chapters on upload are optional and tolerant', () => {
  assert.equal(readChapters(undefined), null);
  assert.equal(readChapters('not json'), null);
  assert.deepEqual(readChapters('[{"title":"B","start":30},{"title":"A","start":0,"end":30},{"title":"","start":5},{"title":"X","start":-1}]'), [{ title: 'A', start: 0, end: 30 }, { title: 'B', start: 30 }]);
  const v = validateEpisode({ id: '2026-11-27-podcast-daily', title: 'D', part: 'podcast-daily', chapters: '[{"title":"Open","start":0}]' }, 5000);
  assert.ok(v.ok); assert.deepEqual(v.ep.chapters, [{ title: 'Open', start: 0 }]);
  assert.equal(validateEpisode({ id: '2026-11-27-podcast-daily', title: 'D', part: 'podcast-daily', chapters: '{bad' }, 5000).ep.chapters, undefined);
});

test('routes: list, MP3 with Range 206/416, private parts and hidden ids 404, feed points at the standalone site, the private key never leaks', async () => {
  const s = await server();
  try {
    const r = await fetch(`${s.base}/api/helix/podcast/public/episodes`); assert.equal(r.status, 200);
    assert.match(r.headers.get('cache-control'), /public/);
    const j = await r.json(); assert.equal(j.episodes.length, 3); assert.ok(!JSON.stringify(j).includes('privatekey'));

    const full = await fetch(`${s.base}/api/helix/podcast/public/2026-11-27-podcast-weekly.mp3`); assert.equal(full.status, 200);
    assert.equal(full.headers.get('content-type'), 'audio/mpeg'); assert.match(full.headers.get('cache-control'), /public/); assert.equal((await full.arrayBuffer()).byteLength, 4000);
    const part = await fetch(`${s.base}/api/helix/podcast/public/2026-11-27-podcast-weekly.mp3`, { headers: { Range: 'bytes=0-99' } });
    assert.equal(part.status, 206); assert.equal(part.headers.get('content-range'), 'bytes 0-99/4000'); assert.equal((await part.arrayBuffer()).byteLength, 100);
    const bad = await fetch(`${s.base}/api/helix/podcast/public/2026-11-27-podcast-weekly.mp3`, { headers: { Range: 'bytes=5000-' } });
    assert.equal(bad.status, 416); assert.equal(bad.headers.get('content-range'), 'bytes */4000'); await bad.arrayBuffer();

    for (const id of ['2026-11-27-morning', '2026-11-27-special-x', '2026-11-22-weekly', '2026-11-23-weekahead', '2026-11-24-podcast-daily', '2026-11-21-podcast-daily', 'nope-not-there']) {
      const x = await fetch(`${s.base}/api/helix/podcast/public/${id}.mp3`); assert.equal(x.status, 404, id); await x.arrayBuffer();
    }
    const trav = await fetch(`${s.base}/api/helix/podcast/public/..%2Findex.json`); assert.equal(trav.status, 404); await trav.arrayBuffer();

    const f = await fetch(`${s.base}/api/helix/podcast/public/feed.xml`); assert.equal(f.status, 200);
    const xml = await f.text();
    assert.ok(xml.includes('<itunes:block>Yes</itunes:block>') && !xml.includes('privatekey'));      // friends only: never in a directory
    assert.match(f.headers.get('x-robots-tag'), /noindex/);
    assert.ok(xml.includes('Description only: not advice.'));
    const encl = [...xml.matchAll(/enclosure url="([^"]+)"/g)].map(m => m[1]);
    assert.equal(encl.length, 3); assert.ok(encl.every(u => u.startsWith('https://standalone.example/api/podcast/') && /\.mp3\?v=[a-z0-9]+$/.test(u)));
    assert.ok(!xml.includes('morning') && !xml.includes('weekahead') && !xml.includes('2026-11-22-weekly'));

    // the private feed still answers on its own key (the /public/ skip did not break it)
    const priv = await fetch(`${s.base}/api/helix/podcast/privatekey0123456789abcd/feed.xml`); assert.equal(priv.status, 200); await priv.text();
  } finally { s.close(); }
});

test('hide is owner only, and a hidden episode leaves the public list at once', async () => {
  const anon = await server();
  try {
    const r = await fetch(`${anon.base}/api/helix/podcast/hide`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: '2026-11-25-podcast-daily' }) });
    assert.equal(r.status, 401); await r.text();
  } finally { anon.close(); }
  const s = await server({ owner: true });
  try {
    await (await fetch(`${s.base}/api/helix/podcast/public/episodes`)).json();     // warm the cache first
    const r = await fetch(`${s.base}/api/helix/podcast/hide`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: '2026-11-25-podcast-daily' }) });
    assert.equal(r.status, 200); assert.ok((await r.json()).hidden.includes('2026-11-25-podcast-daily'));
    const j = await (await fetch(`${s.base}/api/helix/podcast/public/episodes`)).json();
    assert.ok(!j.episodes.some(e => e.id === '2026-11-25-podcast-daily'));
    const x = await fetch(`${s.base}/api/helix/podcast/public/2026-11-25-podcast-daily.mp3`); assert.equal(x.status, 404); await x.arrayBuffer();
    const back = await fetch(`${s.base}/api/helix/podcast/hide`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: '2026-11-25-podcast-daily', hidden: false }) });
    assert.ok(!(await back.json()).hidden.includes('2026-11-25-podcast-daily'));
  } finally { s.close(); }
});

test('the feed escapes titles', () => {
  const xml = publicRss([{ id: 'abcdef', part: 'podcast-daily', title: 'A <b> & "c"', at: at(1), seconds: 61 }], 'https://x.example/');
  assert.ok(xml.includes('A &lt;b&gt; &amp; &quot;c&quot;') && xml.includes('https://x.example/api/podcast/abcdef.mp3') && xml.includes('00:01:01'));
});

test('description and hosts: optional on upload, cleaned, carried to the list and the feed (2026-12-08)', () => {
  const v = validateEpisode({ id: '2026-12-08-podcast-profile-gold', title: 'Gold', part: 'podcast-profile', seconds: 886, desc: '  Why gold pays nothing,\n and what moves it.  ', hosts: 'Sophie, Tom,Hannah,Graham,<script>,Sophie' }, 5000);
  assert.ok(v.ok);
  assert.equal(v.ep.desc, 'Why gold pays nothing, and what moves it.');
  assert.deepEqual(v.ep.hosts, ['Sophie', 'Tom', 'Hannah', 'Graham']);
  const bare = validateEpisode({ id: '2026-12-08-podcast-daily', title: 'D', part: 'podcast-daily' }, 5000);
  assert.ok(bare.ok && !('desc' in bare.ep) && !('hosts' in bare.ep));
  assert.equal(validateEpisode({ id: '2026-12-08-x1', title: 'D', part: 'podcast-daily', desc: 'x'.repeat(900) }, 5000).ep.desc.length, 600);
  const rows = publicEpisodes([{ ...v.ep, at: at(21) }, { ...bare.ep, at: at(22) }]);
  const gold = rows.find(r => r.id === v.ep.id), daily = rows.find(r => r.id === bare.ep.id);
  assert.equal(gold.desc, v.ep.desc); assert.deepEqual(gold.hosts, v.ep.hosts);
  assert.ok(!('desc' in daily) && !('hosts' in daily));
  const xml = publicRss(rows, 'https://x.example');
  assert.ok(xml.includes('Why gold pays nothing, and what moves it. With Sophie (host), Tom (quant and mathematician), Hannah (macro strategist), Graham (sceptic and risk manager).'));
  assert.ok(!xml.includes('two voices'));
});

test('each show carries its own line and line-up (owner 2026-12-08)', async () => {
  const { publicShows, SHOWS, PEOPLE } = await import('./helixPodcastPublic.js');
  const shows = publicShows();
  for (const p of PUBLIC_PARTS) assert.ok(SHOWS[p]?.line, `show ${p} has a line`);
  for (const s of Object.values(SHOWS)) for (const n of s.hosts) assert.ok(PEOPLE[n], `${n} is a known person`);
  const how = shows.find(s => s.part === 'podcast-howitworks');
  assert.deepEqual(how.hosts.map(h => h.name), ['Sophie', 'Tom']);
  assert.equal(how.hosts[1].role, 'Quant and mathematician');
});

test('an episode names who is on it: its own cast (guests) as sent, else its hosts filled in with role and bio', () => {
  const g = validateEpisode({ id: '2026-12-09-podcast-teardown-x', title: 'T', part: 'podcast-teardown', audience: 'Quants',
    cast: JSON.stringify([{ name: 'Sophie' }, { name: 'Iris', role: 'Research director (agent)', bio: 'Sets the research questions in our lab.' }, { role: 'no name' }]) }, 5000);
  assert.ok(g.ok); assert.equal(g.ep.cast.length, 2); assert.equal(g.ep.audience, 'Quants');
  assert.equal(validateEpisode({ id: '2026-12-09-podcast-x2', title: 'T', part: 'podcast-teardown', cast: 'not json' }, 5000).ep.cast, undefined);
  const h = validateEpisode({ id: '2026-12-09-podcast-x3', title: 'T', part: 'podcast-profile', hosts: 'Sophie,Tom' }, 5000);
  const [r1, r2] = publicEpisodes([{ ...g.ep, at: at(23) }, { ...h.ep, at: at(24) }]);
  assert.deepEqual(r1.cast.map(c => c.name), ['Sophie', 'Tom']); assert.equal(r1.cast[1].role, 'Quant and mathematician');
  assert.equal(r2.cast[0].role, 'Host');                                   // filled from PEOPLE when sent by name only
  assert.equal(r2.cast[1].name, 'Iris'); assert.equal(r2.audience, 'Quants');
  assert.ok(publicRss([r2]).includes('Iris (research director (agent))') && publicRss([r2]).includes('For: Quants'));
});

// ── the release schedule (owner 2026-12-13): series and time only; the public one never lists the private diary; it matches the laptop tasks ──
test('the podcast schedule: public leaves out the diary, the owner sees it, and the times match setup_tasks.ps1', async () => {
  const { podcastSchedule, SCHEDULE } = await import('./helixPodcastPublic.js');
  const pub = podcastSchedule(), own = podcastSchedule({ withPrivate: true });
  assert.ok(!pub.some(r => r.part === 'podcast-diary'));
  assert.ok(own.some(r => r.part === 'podcast-diary' && r.private));
  for (const r of pub) assert.ok(PUBLIC_PARTS.includes(r.part), `${r.part} is a public show`);
  for (const r of own) assert.ok(r.label && (r.time || r.when));
  const { readFileSync } = await import('node:fs');
  const ps1 = readFileSync(new URL('../../jarvis_broadcast/setup_tasks.ps1', import.meta.url), 'utf8');
  const DAY = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const want = { 'podcast-profile': 'Profile', 'podcast-howitworks': 'How It Works', 'podcast-diary': 'Diary', 'podcast-teardown': 'Teardown', 'podcast-lesson': 'Lesson' };
  for (const r of SCHEDULE.filter(x => want[x.part])) {
    const line = ps1.split('\n').find(l => l.startsWith(`Add-HelixTask 'Helix Podcast ${want[r.part]}'`));
    assert.ok(line && line.includes(`'${DAY[r.day]}'`) && line.includes(`'${r.time}'`), `${r.part} ${DAY[r.day]} ${r.time} matches its laptop task`);
  }
  assert.match(ps1, /Helix Podcast Weekly\s+Sundays 18:50/);
  assert.match(ps1, /Helix Podcast Preview\s+Sun-Thu 17:45/);
});

// the Telegram note's link: the friends' player for a public show, the owner's desk terminal for a private one (owner, 16 Dec 2026)
{
  const { episodePage } = await import('./helixPodcastPublic.js'), { linkedEpisode } = await import('../terminal/mediaCore.js');
  const { default: A } = await import('node:assert/strict');
  const o = { publicBase: 'https://friends.example/', site: 'https://desk.example' };
  A.equal(episodePage({ id: '2026-12-15-podcast-howitworks', part: 'podcast-howitworks' }, o), 'https://friends.example/podcast?ep=2026-12-15-podcast-howitworks');
  const d = episodePage({ id: '2026-12-16-podcast-diary', part: 'podcast-diary' }, o);
  A.equal(d, 'https://desk.example/desk-terminal.html?ep=2026-12-16-podcast-diary#media');
  A.equal(linkedEpisode(new URL(d).search), '2026-12-16-podcast-diary');
  A.equal(linkedEpisode('?ep=<script>'), ''); A.equal(linkedEpisode(''), '');
}

test('the transcript with speakers: sent after the episode, marked on its row, served for public episodes only, and not overwritten without the owner (2026-12-29)', async () => {
  const v = readTranscript({ id: '2026-11-26-podcast-flash-cpi', cues: [{ t: 9.26, s: 'Tom', x: ' Second.\n' }, { t: 4, s: 'Sophie', x: 'First.' }, { t: -1, s: 'Tom', x: 'no' }, { t: 5, s: '<b>', x: 'no' }, { t: 6, s: 'Tom', x: '' }] });
  assert.deepEqual(v.cues, [{ t: 4, s: 'Sophie', x: 'First.' }, { t: 9.26, s: 'Tom', x: 'Second.' }]);
  assert.equal(readTranscript({ id: 'x', cues: [] }).ok, false); assert.equal(readTranscript({ id: '2026-11-26-podcast-flash-cpi', cues: [{ t: 1, s: 'Tom', x: 'one' }] }).ok, false);
  const s = await server();
  const post = body => fetch(`${s.base}/api/helix/podcast/transcript`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const cues = [{ t: 4, s: 'Sophie', x: 'First.' }, { t: 9.26, s: 'Tom', x: 'Second.' }];
  try {
    const none = await fetch(`${s.base}/api/helix/podcast/public/transcript/2026-11-26-podcast-flash-cpi`); assert.equal(none.status, 404); await none.arrayBuffer();
    const gone = await post({ id: '2026-11-01-podcast-weekly', cues }); assert.equal(gone.status, 404); await gone.arrayBuffer();
    const ok = await post({ id: '2026-11-26-podcast-flash-cpi', cues }); assert.equal(ok.status, 200); assert.equal((await ok.json()).cues, 2);
    const priv = await post({ id: '2026-11-27-morning', cues }); assert.equal(priv.status, 200); await priv.arrayBuffer();
    assert.deepEqual(s.r2.json.get('helix/podcast/transcript/2026-11-26-podcast-flash-cpi.json').cues, cues);
    const again = await post({ id: '2026-11-26-podcast-flash-cpi', cues: [{ t: 1, s: 'Tom', x: 'Vandal.' }, { t: 2, s: 'Tom', x: 'Vandal.' }] }); assert.equal(again.status, 409); await again.arrayBuffer();
  } finally { s.close(); }
  const s2 = await server();      // a fresh list (the public list is cached for a minute)
  try {
    const j = await (await fetch(`${s2.base}/api/helix/podcast/public/episodes`)).json();
    assert.equal(j.episodes.find(e => e.id === '2026-11-26-podcast-flash-cpi').transcript, true); assert.equal(j.episodes.find(e => e.id === '2026-11-27-podcast-weekly').transcript, undefined);
    s2.r2.json.set('helix/podcast/transcript/2026-11-26-podcast-flash-cpi.json', { cues }); s2.r2.json.set('helix/podcast/transcript/2026-11-27-morning.json', { cues });
    const r = await fetch(`${s2.base}/api/helix/podcast/public/transcript/2026-11-26-podcast-flash-cpi`); assert.equal(r.status, 200); assert.match(r.headers.get('x-robots-tag'), /noindex/);
    assert.deepEqual((await r.json()).cues, cues);
    for (const id of ['2026-11-27-morning', '2026-11-27-podcast-weekly', 'nope-not-there']) { const x = await fetch(`${s2.base}/api/helix/podcast/public/transcript/${id}`); assert.equal(x.status, 404, id); await x.arrayBuffer(); }
  } finally { s2.close(); }
});

test('a new description for a published episode: owner token only, the row keeps everything else (2026-12-31)', async () => {
  const old = process.env.HELIX_PODCAST_SECRET; process.env.HELIX_PODCAST_SECRET = 'describe-test-secret-1';
  const s = await server();
  const post = (body, tok) => fetch(`${s.base}/api/helix/podcast/describe`, { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { 'X-Auth-Token': tok } : {}) }, body: JSON.stringify(body) });
  const id = '2026-11-26-podcast-flash-cpi', desc = 'Paper Teardown: "A paper" (2020). Source: A One (2020), SSRN. SSRN 1234567. https://papers.ssrn.com/sol3/papers.cfm?abstract_id=1234567';
  try {
    const before = JSON.parse(JSON.stringify(s.r2.json.get('helix/podcast/index.json').episodes.find(e => e.id === id)));
    for (const tok of [null, 'wrong-token-entirely']) { const r = await post({ id, desc }, tok); assert.equal(r.status, 401); await r.arrayBuffer(); }
    const gone = await post({ id: '2026-11-01-podcast-weekly', desc }, 'describe-test-secret-1'); assert.equal(gone.status, 404); await gone.arrayBuffer();
    const bad = await post({ id, desc: 'short' }, 'describe-test-secret-1'); assert.equal(bad.status, 400); await bad.arrayBuffer();
    const ok = await post({ id, desc: ` ${desc}\n` }, 'describe-test-secret-1'); assert.equal(ok.status, 200); assert.equal((await ok.json()).desc, desc);
    const after = s.r2.json.get('helix/podcast/index.json').episodes.find(e => e.id === id);
    const { desc: now, ...rest } = after, { desc: _was, ...kept } = before; assert.deepEqual(rest, kept, 'only the description changed'); assert.equal(now, desc);
  } finally { s.close(); if (old === undefined) delete process.env.HELIX_PODCAST_SECRET; else process.env.HELIX_PODCAST_SECRET = old; }
});
