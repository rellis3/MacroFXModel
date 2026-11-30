// js/classAudio.js against a fake R2: Range passes through as a 206, conditional requests come back 304/200, a bad
// range is a 416, a missing object 404s, a local file falls through to express.static, odd slugs never reach R2.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import express from 'express';
import { makeClassAudioHandler, CLASS_AUDIO_RE } from './classAudio.js';

const BODY = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
const ETAG = '"abc123"';
const calls = [];
const store = {
  async headObject(key) { return key.endsWith('/gone.m4a') ? null : { ContentLength: BODY.length, ETag: ETAG }; },
  async getObjectStream(key, o) {
    calls.push({ key, ...o });
    if (key.endsWith('/gone.m4a')) return null;
    if (o.ifNoneMatch === ETAG) return { status: 304 };
    if (o.ifMatch && o.ifMatch !== ETAG) return { status: 412 };
    if (!o.range) return { Body: Readable.from([BODY]), ContentLength: BODY.length, ETag: ETAG };
    let [, a, b] = /^bytes=(\d*)-(\d*)$/.exec(o.range);
    let s = a === '' ? BODY.length - Number(b) : Number(a), e = a === '' || b === '' ? BODY.length - 1 : Math.min(Number(b), BODY.length - 1);
    if (s >= BODY.length) return { status: 416 };
    return { Body: Readable.from([BODY.subarray(s, e + 1)]), ContentLength: e - s + 1, ContentRange: `bytes ${s}-${e}/${BODY.length}`, ETag: ETAG };
  },
};
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'classaudio-'));
fs.mkdirSync(path.join(root, 'theory-lab', 'class', 'audio'), { recursive: true });
fs.writeFileSync(path.join(root, 'theory-lab', 'class', 'audio', 'local-one.m4a'), 'x');

const app = express();
app.get(CLASS_AUDIO_RE, makeClassAudioHandler({ root, ...store }));
app.use((req, res) => res.status(299).send('static'));
const srv = app.listen(0);
await new Promise(r => srv.once('listening', r));
const base = `http://127.0.0.1:${srv.address().port}/theory-lab/class/audio/`;
const get = async (p, headers = {}, method = 'GET') => { const r = await fetch(base + p, { headers, method }); return { r, b: Buffer.from(await r.arrayBuffer()) }; };
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

try {
  let { r, b } = await get('ito-lemma.m4a', { Range: 'bytes=0-1' });
  ok(r.status === 206 && r.headers.get('content-range') === 'bytes 0-1/5000' && r.headers.get('content-length') === '2' && b.equals(BODY.subarray(0, 2)), 'Safari probe bytes=0-1 is a 206');
  ok(r.headers.get('accept-ranges') === 'bytes' && r.headers.get('content-type') === 'audio/mp4' && r.headers.get('etag') === ETAG, '206 headers');
  ok(/no-cache/.test(r.headers.get('cache-control')), 'revalidates (a class can be re-narrated under the same name)');
  ({ r, b } = await get('ito-lemma.m4a', { Range: 'bytes=-100' }));
  ok(r.status === 206 && b.equals(BODY.subarray(4900)), 'suffix range');
  ({ r, b } = await get('ito-lemma.m4a'));
  ok(r.status === 200 && b.equals(BODY) && r.headers.get('content-length') === '5000', 'whole file');
  ({ r, b } = await get('ito-lemma.m4a', { Range: 'bytes=0-1,4-5' }));
  ok(r.status === 200 && b.equals(BODY), 'several ranges: whole file');
  ({ r } = await get('ito-lemma.m4a', { 'If-None-Match': ETAG }));
  ok(r.status === 304, 'If-None-Match hit is a 304');
  ({ r, b } = await get('ito-lemma.m4a', { Range: 'bytes=0-9', 'If-Range': '"old"' }));
  ok(r.status === 200 && b.equals(BODY), 'stale If-Range: whole file');
  ({ r } = await get('ito-lemma.m4a', { Range: 'bytes=9999-' }));
  ok(r.status === 416 && r.headers.get('content-range') === 'bytes */5000', 'unsatisfiable range is a 416');
  ({ r, b } = await get('ito-lemma.m4a', {}, 'HEAD'));
  ok(r.status === 200 && r.headers.get('content-length') === '5000' && r.headers.get('accept-ranges') === 'bytes', 'HEAD');
  ({ r } = await get('gone.m4a'));
  ok(r.status === 404, 'missing in R2: 404');
  ({ r } = await get('local-one.m4a'));
  ok(r.status === 299, 'local file: falls through to express.static');
  const before = calls.length;
  for (const p of ['..%2f..%2fserver.m4a', 'Ito.m4a', 'a.b.m4a']) { ({ r } = await get(p)); ok(r.status === 299, `${p} never reaches R2`); }
  ok(calls.length === before, 'no R2 call for refused slugs');
  ok(calls.every(c => /^theory-lab\/class\/audio\/[a-z0-9-]+\.m4a$/.test(c.key)), 'R2 keys are theory-lab/class/audio/<slug>.m4a');
} finally {
  srv.close();
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(`classAudio: ${n} checks passed`);
