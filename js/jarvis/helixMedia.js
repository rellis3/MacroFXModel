// js/jarvis/helixMedia.js: the server end of the MEDIA section (the desk terminal's Media tab and Helix's MEDIA panel, js/terminal/mediaView.js). Owner only.
//
//   GET  /api/helix/media               owner only: every H.E.L.I.X. video (the R2 archive helix/media/videos.json with the KV published list folded in) and the
//                                       podcast episodes (R2 helix/podcast/index.json) with their MP3 addresses, and the feed's address. Folding writes the archive
//                                       only when the published list holds a video it has not seen.
//   POST /api/helix/broadcasts/backfill { items: [{ videoId, title, part, at, seconds? }] } -> the uploads from before the published list existed go into the archive.
//                                       Auth: the laptop-push convention (X-Auth-Token = KV_WRITE_SECRET, fails closed when the secret is unset) or the owner's login.
//                                       It NEVER sends a Telegram note and never touches the published list (whose dedupe and day caps belong to the notes).
//   POST /api/helix/media/hide { id | ids, hidden?: false }  owner only: take a video out of (or back into) the Media list (R2 helix/media/hidden.json).
// Description only: titles, parts, lengths and dates. Unlisted videos stay unlisted: the ids are only served to the owner.
import { readStore, KV_KEY } from './helixBroadcastCore.js';
import { pushOk, feedKey } from './helixBroadcast.js';
import { HIDDEN_KEY, readHidden, ARCHIVE_KEY, readArchive, publishedVideos, mergeVideos, validateBackfill, podcastRows } from './helixMediaCore.js';
import { dayScore, londonDate } from '../terminal/mediaCore.js';
import { podcastSchedule, SHOWS } from './helixPodcastPublic.js';
import { readForWrite } from './readForWrite.js';
const SHOW_LINES = { ...SHOWS, 'podcast-diary': { line: 'The private research diary: what moved on the research board this week, the verdicts, and what is next.' } };

export async function mount(app, deps) {
  const { express, kv } = deps;
  const r2 = deps.r2;
  let chain = Promise.resolve();                                   // one archive read-modify-write at a time
  const withArchive = fn => (chain = chain.catch(() => {}).then(async () => {      // one failure never blocks the next
    const raw = await readForWrite(r2, ARCHIVE_KEY);
    const r = await fn(readArchive(raw));
    if (r?.write) await r2.putJSON(ARCHIVE_KEY, { v: 1, updatedAt: new Date().toISOString(), videos: r.videos });
    return r;
  }));
  const r2On = () => !!r2?.configured?.();
  // each video card's day score (helix/scores/<date>.json + helix/factcheck/<date>.json): one compact row per London day, cached (a past day for good, today 10 minutes), at most 90 days
  const dayScores = new Map();
  async function scoresFor(videos) {
    const today = londonDate(new Date().toISOString()), dates = [...new Set(videos.map(v => londonDate(v.at)).filter(Boolean))].slice(0, 30), out = {};
    for (const d of dates) {
      const hit = dayScores.get(d);
      if (hit && (hit.past || Date.now() - hit.at < 10 * 60e3)) { if (hit.v) out[d] = hit.v; continue; }      // a day read once it was past is settled
      const [s, f] = await Promise.all([r2.getJSON(`helix/scores/${d}.json`).catch(() => null), r2.getJSON(`helix/factcheck/${d}.json`).catch(() => null)]);
      const v = dayScore(s, f); dayScores.delete(d); dayScores.set(d, { at: Date.now(), past: d < today, v });
      while (dayScores.size > 90) dayScores.delete(dayScores.keys().next().value);
      if (v) out[d] = v;
    }
    return out;
  }

  app.get('/api/helix/media', deps.ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const pub = publishedVideos(readStore(await kv.get(KV_KEY)).items);
      const fk = feedKey(), feedBase = fk ? `/api/helix/podcast/${fk}` : null;
      if (!r2On()) return res.json({ ok: true, videos: mergeVideos([], pub).videos, podcasts: [], podcastSchedule: podcastSchedule({ withPrivate: true }), podcastFeed: feedBase && `${feedBase}/feed.xml`, archive: false });
      let archiveOk = true;
      const r = await withArchive(a => { const m = mergeVideos(a, pub); return { ...m, write: m.added > 0 }; }).catch(e => { archiveOk = false; console.warn('[helixMedia]', e.message); return mergeVideos([], pub); });      // the archive could not be read: show the published list, write nothing
      const idx = await r2.getJSON('helix/podcast/index.json').catch(() => null);
      const hidden = new Set(readHidden(await r2.getJSON(HIDDEN_KEY).catch(() => null)));
      const videos = r.videos.filter(v => !hidden.has(v.id));
      let scores = {}; try { scores = await scoresFor(videos); } catch (e) { scores = {}; }
      res.json({ ok: true, videos, hiddenCount: hidden.size, podcasts: podcastRows(idx?.episodes, feedBase, SHOW_LINES), podcastSchedule: podcastSchedule({ withPrivate: true }), podcastFeed: feedBase && `${feedBase}/feed.xml`, archive: archiveOk, scores });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  // HIDE / UNHIDE (owner only): a video taken out of the Media list (a mistake upload, a bad run). The YouTube video itself is untouched; deleting it there is a
  // separate, manual step. Kept as a list (R2 helix/media/hidden.json) because the published list is folded back into the archive on every read.
  app.post('/api/helix/media/hide', express.json({ limit: '8kb' }), deps.ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!r2On()) return res.status(503).json({ ok: false, error: 'R2 is not configured on the server' });
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : [req.body?.id]).map(x => String(x ?? '').trim()).filter(x => /^[A-Za-z0-9_-]{11}$/.test(x));
    if (!ids.length) return res.status(400).json({ ok: false, error: 'id (or ids) must be 11-character YouTube ids' });
    try {
      const cur = new Set(readHidden(await readForWrite(r2, HIDDEN_KEY)));
      for (const id of ids) { if (req.body?.hidden === false) cur.delete(id); else cur.add(id); }
      await r2.putJSON(HIDDEN_KEY, { v: 1, updatedAt: new Date().toISOString(), ids: [...cur] });
      res.json({ ok: true, hidden: [...cur] });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  const pushOrOwner = (req, res, next) => (pushOk(req.get('X-Auth-Token'), String(process.env.KV_WRITE_SECRET ?? ''), false) ? next() : deps.ownerOnly(req, res, next));
  app.post('/api/helix/broadcasts/backfill', express.json({ limit: '128kb' }), pushOrOwner, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!r2On()) return res.status(503).json({ ok: false, error: 'R2 is not configured on the server' });
    const v = validateBackfill(req.body); if (!v.ok) return res.status(400).json(v);
    try {
      const r = await withArchive(a => { const m = mergeVideos(a, v.items); return { ...m, write: m.added > 0 }; });
      res.json({ ok: true, added: r.added, duplicates: r.duplicates, rejected: v.rejected, total: r.videos.length });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
}
