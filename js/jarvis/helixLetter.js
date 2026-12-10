// js/jarvis/helixLetter.js: THE HELIX LETTER's server half (owner 2026-12-10). The broadcast builds each edition at air time (js/jarvis/helixLetterCore.js buildEdition,
// called from js/terminal/jarvisModBroadcast.js with the programme's own inputs and plan) and posts it here; the paper is read on letter.html (this app, and the standalone
// site's /letter, which proxies the two public routes below, like the podcast).
//
//   POST /api/helix/letter                    owner only: one edition { date, part, ... } -> R2 helix/letter/<date>-<part>.json, and the index helix/letter/index.json
//   GET  /api/helix/letter/public/index       no auth: the editions, newest first [{ id, date, part, title, headline, builtAt, sections, markets }] (cached 60 s)
//   GET  /api/helix/letter/public/<id>        no auth: one edition (id = YYYY-MM-DD-morning | YYYY-MM-DD-evening), with the programme's YouTube video when it is up
//                                             (video: { id, title, seconds }: the same part on the same London day from the media archive; the owner asked for the
//                                             video in the paper, so an unlisted video's id is shown to the paper's readers)
//
// Shared with a small group of friends like the podcast: noindex on every reply, no analytics. Public-safe by construction (validEdition refuses a desk call field;
// buildEdition drops trade-instruction sentences). Description and education only.
import { validEdition, indexEntry, videoFor } from './helixLetterCore.js';
import { ARCHIVE_KEY, HIDDEN_KEY, readArchive, readHidden, publishedVideos, mergeVideos } from './helixMediaCore.js';
import { readStore, KV_KEY } from './helixBroadcastCore.js';
import { londonDate } from '../terminal/mediaCore.js';

const INDEX_KEY = 'helix/letter/index.json', KEEP = 400, LIST_TTL = 60_000, ED_TTL = 10 * 60_000;
const NOINDEX = 'noindex, nofollow, noarchive';

export async function mount(app, deps) {
  const { ownerOnly, r2, kv } = deps;
  const r2On = () => !!r2?.configured?.();
  let list = null; const eds = new Map();

  app.post('/api/helix/letter', ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const v = validEdition(req.body); if (!v.ok) return res.status(400).json(v);
      if (!r2On()) return res.json({ ok: false, error: 'R2 not configured' });
      const e = { ...req.body, id: v.id };
      await r2.putJSON(`helix/letter/${v.id}.json`, e);
      const idx = (await r2.getJSON(INDEX_KEY).catch(() => null)) ?? { editions: [] };
      const editions = [indexEntry(e), ...(idx.editions ?? []).filter(x => x.id !== v.id)].sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, KEEP);
      await r2.putJSON(INDEX_KEY, { v: 1, updatedAt: new Date().toISOString(), editions });
      list = null; eds.delete(v.id);
      res.json({ ok: true, id: v.id, editions: editions.length });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  app.get('/api/helix/letter/public/index', async (_req, res) => {
    res.set({ 'Cache-Control': 'public, max-age=60', 'X-Robots-Tag': NOINDEX });
    try {
      if (!list || Date.now() - list.at > LIST_TTL) { const idx = r2On() ? await r2.getJSON(INDEX_KEY).catch(() => null) : null; list = { at: Date.now(), editions: idx?.editions ?? [] }; }
      res.json({ ok: true, editions: list.editions });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  app.get('/api/helix/letter/public/:id', async (req, res) => {
    res.set({ 'Cache-Control': 'public, max-age=120', 'X-Robots-Tag': NOINDEX });
    const id = String(req.params.id ?? ''); if (!/^\d{4}-\d{2}-\d{2}-(morning|evening)$/.test(id)) return res.status(400).json({ ok: false, error: 'id = YYYY-MM-DD-morning | YYYY-MM-DD-evening' });
    try {
      const hit = eds.get(id);
      if (hit && Date.now() - hit.at < ED_TTL) return res.json({ ok: true, edition: hit.e });
      const e = r2On() ? await r2.getJSON(`helix/letter/${id}.json`).catch(() => null) : null;
      if (!e) return res.status(404).json({ ok: false, error: 'no such edition' });
      if (!e.video) {      // the video goes up after the paper is written: matched at read time (archive + the published list, minus hidden)
        try {
          const [arc, hid, pub] = await Promise.all([r2.getJSON(ARCHIVE_KEY).catch(() => null), r2.getJSON(HIDDEN_KEY).catch(() => null), kv?.get ? kv.get(KV_KEY).catch(() => null) : null]);
          e.video = videoFor(mergeVideos(readArchive(arc), publishedVideos(readStore(pub).items)).videos, e.date, e.part, new Set(readHidden(hid)), londonDate);
        } catch (err) { e.video = null; }
      }
      eds.set(id, { at: Date.now(), e }); if (eds.size > 20) eds.delete(eds.keys().next().value);
      res.json({ ok: true, edition: e });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
}
