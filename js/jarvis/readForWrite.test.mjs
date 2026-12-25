// node js/jarvis/readForWrite.test.mjs: a failed storage read must never be saved back as an empty list, and must never un-hide an episode.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readForWrite } from './readForWrite.js';
import { mount as mountMedia } from './helixMedia.js';
import { mount as mountPublic } from './helixPodcastPublic.js';

let n = 0;
assert.equal(await readForWrite({ getJSON: async () => null }, 'k'), null, 'a missing object is null');
assert.deepEqual(await readForWrite({ getJSON: async () => { if (++n < 3) throw new Error('blip'); return { a: 1 }; } }, 'k', { waitMs: 0 }), { a: 1 }, 'a blip is retried');
await assert.rejects(readForWrite({ getJSON: async () => { throw new Error('down'); } }, 'k', { waitMs: 0 }), /could not be read, so it was not changed: down/);

const fakeApp = () => { const r = {}; const add = m => (p, ...h) => { r[`${m} ${p}`] = h.at(-1); }; return { r, get: add('GET'), post: add('POST'), use() {} }; };
const call = async (h, req = {}) => { const out = { code: 200 }; const res = { set: () => res, status: c => { out.code = c; return res; }, json: b => { out.body = b; return res; }, send: b => { out.body = b; return res; }, end: () => res }; await h({ get: () => '', params: {}, query: {}, headers: {}, ...req }, res); return out; };
const express = { json: () => (_q, _s, next) => next?.(), raw: () => () => {} };

// the video archive: down -> nothing written, the published list still shows; back up -> works again (one failure does not block the chain)
let down = true; const puts = [];
const kv = { get: async () => JSON.stringify({ items: [{ id: 'abcdefghijk', kind: 'video', part: 'morning', title: 'T', url: 'https://youtu.be/abcdefghijk', at: '2026-12-24T07:00:00Z' }] }) };
const r2 = { configured: () => true, getJSON: async k => { if (down) throw new Error('down'); return k.endsWith('videos.json') ? { videos: [{ id: 'lmnopqrstuv', part: 'evening', title: 'Old', at: '2026-12-01T21:00:00Z' }] } : null; }, putJSON: async (k, v) => { puts.push([k, v]); } };
const a = fakeApp(); await mountMedia(a, { express, kv, r2, ownerOnly: () => {} });
let m = await call(a.r['GET /api/helix/media']);
assert.equal(puts.length, 0, 'a failed archive read writes nothing'); assert.equal(m.code, 200); assert.equal(m.body.archive, false);
down = false; m = await call(a.r['GET /api/helix/media']);
assert.ok(m.body.videos.some(v => v.id === 'lmnopqrstuv'), 'the old archive is still there afterwards');
for (const [, v] of puts) if (v.videos) assert.ok(v.videos.some(x => x.id === 'lmnopqrstuv'), 'and is kept in what is written');

// the public podcast list: a hidden list that cannot be read serves an error, not every episode
const p = fakeApp(), eps = { episodes: [{ id: '2026-12-20-podcast-weekly', part: 'podcast-weekly', title: 'W', seconds: 600, at: '2026-12-20T09:00:00Z' }] };
await mountPublic(p, { express, ownerOnly: () => {}, r2: { configured: () => true, getJSON: async k => { if (/hidden/.test(k)) throw new Error('down'); return eps; } } });
const e = await call(p.r['GET /api/helix/podcast/public/episodes']); assert.equal(e.code, 500); assert.ok(!e.body.episodes);

// no list in the media code is read with a swallowed error and then rewritten
for (const f of ['helixMedia', 'helixLetter', 'helixBroadcast', 'helixPodcast', 'helixPodcastPublic']) {
  const s = readFileSync(new URL(`./${f}.js`, import.meta.url), 'utf8');
  for (const m2 of s.matchAll(/getJSON\((\w+|`[^`]+`)\)\.catch\(\(\) => null\)\)[^\n]*\n(?:[^\n]*\n){0,3}?[^\n]*putJSON\(\1,/g)) assert.fail(`${f}: ${m2[1]} is read with a swallowed error, then written`);
}
console.log('readForWrite ok');
