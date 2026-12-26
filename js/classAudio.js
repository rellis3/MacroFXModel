// Theory Lab Class narration: GET/HEAD /theory-lab/class/audio/<slug>.m4a.
//
// The audio is not in git or the Docker image (it passed 750 MB and broke a Railway image push, 2026-11-30). It lives
// in R2 under theory-lab/class/audio/<slug>.m4a, uploaded by scripts/upload_class_audio_r2.py, which also writes the
// committed theory-lab/class/audio/manifest.json. server.js registers this AFTER the class gate,
// so a learner asking for a class they may not have gets the gate's 404 and never reaches R2.
//
// A local file (local dev, or the narrator's worktree) wins: the handler passes to express.static, as before.
// Otherwise the object is STREAMED from R2, never buffered: the browser's Range header goes to R2 as is, so a seek
// fetches only that slice and the answer is a proper 206 (Content-Range, Accept-Ranges, Content-Length), which Safari
// needs before it will play at all. Cache-Control is no-cache with an ETag (R2's MD5): a class can be re-narrated
// under the same name, so the browser revalidates (a cheap 304) rather than trusting a stale copy.
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';

// Lower-case words joined by single hyphens, as every class slug is. Nothing else (dots, slashes, %2e) can match.
export const CLASS_AUDIO_RE = /^\/theory-lab\/class\/audio\/([a-z0-9]+(?:-[a-z0-9]+)*)\.m4a$/;
export const classAudioKey = slug => `theory-lab/class/audio/${slug}.m4a`;
const ONE_RANGE_RE = /^bytes=(\d*)-(\d*)$/;

const notFound = res => res.status(404).type('html').send('<!doctype html><title>Not Found</title><p>Not found.</p>');

export function makeClassAudioHandler({ root, getObjectStream, headObject, noteBytes = () => {} }) {
  const localDir = path.join(root, 'theory-lab', 'class', 'audio');
  return async function classAudio(req, res, next) {
    const m = CLASS_AUDIO_RE.exec(req.path);
    if (!m || m[1].length > 120) return next();
    const slug = m[1], key = classAudioKey(slug);
    if (fs.existsSync(path.join(localDir, slug + '.m4a'))) return next();   // local file: express.static, as before

    res.setHeader('Cache-Control', 'private, no-cache, no-transform');
    res.setHeader('Accept-Ranges', 'bytes');
    try {
      const inm = req.headers['if-none-match'];
      if (req.method === 'HEAD') {
        const h = await headObject(key);
        if (!h) return notFound(res);
        if (h.ETag) res.setHeader('ETag', h.ETag);
        if (inm && h.ETag && inm === h.ETag) return res.status(304).end();
        res.setHeader('Content-Type', 'audio/mp4');
        res.setHeader('Content-Length', String(h.ContentLength));
        if (h.LastModified) res.setHeader('Last-Modified', new Date(h.LastModified).toUTCString());
        return res.status(200).end();
      }

      // One range passes through; several ranges, or a malformed header, get the whole file (allowed by RFC 9110).
      const rh = String(req.headers.range || '').trim();
      const rm = ONE_RANGE_RE.exec(rh);
      const range = rm && (rm[1] || rm[2]) ? rh : undefined;
      // If-Range with an ETag: the range only stands if the file is still that version, otherwise send it all.
      const ifRange = req.headers['if-range'];
      const ifMatch = range && ifRange && /^"/.test(ifRange) ? ifRange : undefined;
      let r = await getObjectStream(key, { range, ifMatch, ifNoneMatch: inm });
      if (r?.status === 412) r = await getObjectStream(key, { ifNoneMatch: inm });
      if (!r) return notFound(res);
      if (r.status === 304) { if (inm) res.setHeader('ETag', inm); return res.status(304).end(); }
      if (r.status === 416) {
        const h = await headObject(key);
        res.setHeader('Content-Range', `bytes */${h ? h.ContentLength : '*'}`);
        return res.status(416).end();
      }

      res.status(r.ContentRange ? 206 : 200);
      res.setHeader('Content-Type', 'audio/mp4');
      if (r.ContentLength != null) res.setHeader('Content-Length', String(r.ContentLength));
      if (r.ContentRange) res.setHeader('Content-Range', r.ContentRange);
      if (r.ETag) res.setHeader('ETag', r.ETag);
      if (r.LastModified) res.setHeader('Last-Modified', new Date(r.LastModified).toUTCString());
      noteBytes('r2', 'theory-lab/class/audio/*', r.ContentLength || 0);
      pipeline(r.Body, res, err => {
        // A listener seeking or closing the tab aborts the response mid-stream: that is normal, not an error to log.
        if (err && err.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.warn(`[class-audio] ${slug}: ${err.message}`);
      });
    } catch (e) {
      console.warn(`[class-audio] ${slug}: ${e.message}`);
      if (!res.headersSent) res.status(502).type('text').send('Audio unavailable');
      else res.destroy();
    }
  };
}
