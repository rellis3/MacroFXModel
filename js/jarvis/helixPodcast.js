// js/jarvis/helixPodcast.js: the server end of the H.E.L.I.X. PODCAST, the audio-first programme (daily, weekly deep dive, release flash). The laptop builds the audio
// (jarvis_broadcast/podcast_build.py: no browser, ffmpeg only) from what these routes hand it, then uploads it through POST /api/helix/podcast/episode (js/jarvis/helixBroadcast.js).
//
//   POST /api/helix/podcast/script?kind=daily|weekly|flash[&model=0][&fresh=1][&releaseKey=&releaseCcy=&releaseMs=&releaseName=]
//        -> { ok, segments: [{ speaker, text, chapter }], chapters, factPack, gate: { ok, violations }, model }
//        The FACT PACK is built from the public desk routes (js/jarvis/helixPodcastData.js) and the Helix scorecard in R2; ONE model call (task 'helix-podcast', routed by the
//        owner's AI models page, DeepSeek by default) rewrites it as a two-voice dialogue; the FACT GATE (pure code) checks every number and phrase; one retry with the
//        violations, then the template. A model failure goes straight to the template (paid-API rule). model=0 never calls a model. Cached per kind and London day.
//   GET  /api/helix/podcast/voice/info   which voices speak (Edge neural by default: en-GB-RyanNeural host, en-GB-LibbyNeural analyst; ElevenLabs when two voice ids are set)
//   POST /api/helix/podcast/voice        { text, speaker: HOST|ANALYST, provider?: 'edge' } -> audio/mpeg, through the same voice code as /api/jarvis/voice (js/jarvis/jarvisVoice.js)
//
// AUTH: the owner's session, or the laptop's X-Auth-Token matching KV_WRITE_SECRET or HELIX_PODCAST_SECRET (either may be set; HELIX_PODCAST_SECRET leaves the other laptop
// pushes open). Never open: the script route can spend money. Description only, like the rest of Helix.
import { buildFactPack, scriptFor, KINDS, wordCount } from './helixPodcastCore.js';
import { gatherInputs, traderReadFrom } from './helixPodcastData.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';
import { cleanForSpeech, cacheKey, capCheck, AudioCache } from './voiceCore.js';
import { pushOk } from './helixBroadcast.js';

export const MODEL_DAY_CAP = 6;               // model calls a London day across every kind (a daily, a weekly, two flashes, each with its one retry)
export const SCRIPT_TTL_MS = 3 * 3600e3;
export const EDGE_HOST = 'en-GB-RyanNeural', EDGE_ANALYST = 'en-GB-LibbyNeural';      // 2026-11-28: Sonia sounded synthetic -> Libby. Andrew + Ava (US multilingual) sound most natural but failed every request the same afternoon, so not the default (HELIX_POD_VOICE_HOST / _ANALYST override)

/** The two voices from the environment: { provider: 'edge' | 'eleven', HOST, ANALYST, dailyChars }. ElevenLabs only with its key AND both voice ids. */
export function podcastVoices(env = {}) {
  const host = String(env.HELIX_POD_VOICE_HOST || EDGE_HOST), analyst = String(env.HELIX_POD_VOICE_ANALYST || EDGE_ANALYST);
  const eh = String(env.HELIX_POD_ELEVEN_HOST ?? '').trim(), ea = String(env.HELIX_POD_ELEVEN_ANALYST ?? '').trim();
  const cap = Number(env.HELIX_POD_ELEVEN_DAILY_CHARS);
  const eleven = !!String(env.ELEVENLABS_API_KEY ?? '').trim() && /^[A-Za-z0-9]{8,40}$/.test(eh) && /^[A-Za-z0-9]{8,40}$/.test(ea) && String(env.JARVIS_VOICE ?? '').toLowerCase() !== 'off';
  return { provider: eleven ? 'eleven' : 'edge', HOST: { edge: host, eleven: eleven ? eh : null }, ANALYST: { edge: analyst, eleven: eleven ? ea : null }, dailyChars: Number.isFinite(cap) && cap >= 0 ? cap : 30_000, rate: Math.max(0.8, Math.min(1.3, Number(env.HELIX_POD_RATE) || 1)) };
}

/** May this request use the podcast routes? The owner's session, or a matching push token. */
export function podAuthOk(header, env = process.env) {
  const tok = String(header ?? '');
  if (!tok) return false;
  return [env.KV_WRITE_SECRET, env.HELIX_PODCAST_SECRET].some(s => String(s ?? '').length >= 12 && pushOk(tok, String(s), false));
}

/** The release a flash is about, from the query (the laptop passes what /api/helix/special-due gave it). */
export function releaseFromQuery(q = {}) {
  const ms = Number(q.releaseMs), key = String(q.releaseKey ?? '').slice(0, 80);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return { key: key || null, ccy: /^[A-Z]{3}$/.test(String(q.releaseCcy ?? '')) ? String(q.releaseCcy) : null, ms, name: String(q.releaseName ?? 'the release').replace(/[^\w\s/&().,'-]/g, ' ').slice(0, 80) };
}

export async function mount(app, deps) {
  const { express, ownerOnly, londonDate } = deps;
  const auth = (req, res, next) => (podAuthOk(req.get('X-Auth-Token')) ? next() : ownerOnly(req, res, next));
  const day = () => (londonDate ? londonDate(Date.now()) : new Date().toISOString().slice(0, 10));
  const scripts = new Map();                     // `${kind}|${day}|${releaseKey}|${useModel}` -> { at, out }; at most 8
  let calls = { date: null, n: 0 };
  const building = new Map();

  async function build(kind, useModel, release) {
    const nowMs = Date.now();
    const { raw, errors } = await gatherInputs(p => deps.selfJson(p), { concurrency: 3 });
    const tr = traderReadFrom(raw, nowMs);
    const scorecard = deps.r2?.configured?.() ? await deps.r2.getJSON('helix/scores/_summary.json').catch(() => null) : null;
    const pack = buildFactPack({ kind, nowMs, raw, tr, scorecard, evidence: DESK_EVIDENCE, release });
    pack.feedErrors = errors;
    const d = day(); if (calls.date !== d) calls = { date: d, n: 0 };
    const allowed = useModel && typeof deps.callModel === 'function' && calls.n + 2 <= MODEL_DAY_CAP;
    // every call is counted BEFORE it is sent (a failed call can still bill)
    const callModel = allowed ? async args => { calls.n++; return deps.callModel(args); } : null;
    const out = await scriptFor(pack, { callModel, parseJson: deps.parseModelJson, useModel: allowed });
    if (useModel && !allowed) out.model.reason = calls.n + 2 > MODEL_DAY_CAP ? `the podcast's model budget for today (${MODEL_DAY_CAP} calls) is used` : out.model.reason;
    out.words = wordCount(out.segments);
    return out;
  }

  app.post('/api/helix/podcast/script', auth, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const kind = String(req.query.kind ?? 'daily').toLowerCase(); if (!KINDS[kind]) return res.status(400).json({ ok: false, error: 'kind must be daily, weekly or flash' });
    const useModel = req.query.model !== '0', release = kind === 'flash' ? releaseFromQuery(req.query) : null;
    if (kind === 'flash' && !release) return res.status(400).json({ ok: false, error: 'a flash needs releaseMs (and releaseKey, releaseCcy, releaseName)' });
    const key = `${kind}|${day()}|${release?.key ?? ''}|${useModel ? 1 : 0}`, hit = scripts.get(key);
    if (hit && req.query.fresh !== '1' && Date.now() - hit.at < SCRIPT_TTL_MS) return res.json({ ok: true, cached: true, ...hit.out });
    try {
      if (!building.has(key)) building.set(key, build(kind, useModel, release).finally(() => building.delete(key)));
      const out = await building.get(key);
      scripts.set(key, { at: Date.now(), out }); while (scripts.size > 8) scripts.delete(scripts.keys().next().value);
      res.json({ ok: true, cached: false, ...out });
    } catch (e) { res.status(500).json({ ok: false, error: String(e?.message ?? e).slice(0, 200) }); }
  });

  // ── the two voices ──
  const cache = new AudioCache({ maxItems: 260, maxBytes: 40 * 1024 * 1024 }), inflight = new Map();
  let cap = { date: null, used: 0 }, elevenOffOn = null, lastErr = null;
  let voiceMod = null; const voice = async () => (voiceMod ??= await import('./jarvisVoice.js'));
  app.get('/api/helix/podcast/voice/info', auth, (_req, res) => {
    const v = podcastVoices(process.env), d = day(), used = cap.date === d ? cap.used : 0;
    res.set('Cache-Control', 'no-store');
    res.json({ ok: true, provider: v.provider === 'eleven' && elevenOffOn !== d ? 'eleven' : 'edge', voices: { HOST: v.HOST, ANALYST: v.ANALYST }, rate: v.rate, eleven: v.provider === 'eleven' ? { usedToday: used, dailyChars: v.dailyChars, left: Math.max(0, v.dailyChars - used), off: elevenOffOn === d } : null, cached: cache.size, lastError: lastErr });
  });
  app.post('/api/helix/podcast/voice', auth, express.json({ limit: '16kb' }), async (req, res) => {
    const v = podcastVoices(process.env), who = req.body?.speaker === 'ANALYST' ? 'ANALYST' : 'HOST', d = day();
    const text = cleanForSpeech(req.body?.text); if (!text) return res.status(400).json({ ok: false, error: 'no text to speak' });
    // ElevenLabs is PAID: one failure switches it off for the rest of the London day (no retries), and the laptop asks for one provider for the whole episode
    const eleven = v.provider === 'eleven' && req.body?.provider !== 'edge' && elevenOffOn !== d;
    const order = eleven ? [{ name: 'eleven', voice: v[who].eleven }, { name: 'edge', voice: v[who].edge }] : [{ name: 'edge', voice: v[who].edge }];
    const send = hit => { res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Helix-Voice': `${hit.provider}:${hit.voice}` }); res.send(hit.buf); };
    for (const o of order) { const hit = cache.get(cacheKey(o.name, o.voice, v.rate, text)); if (hit) return send(hit); }
    const id = cacheKey(order[0].name, order[0].voice, v.rate, text);
    try {
      if (!inflight.has(id)) inflight.set(id, (async () => {
        const m = await voice();
        for (const o of order) {
          try {
            let buf;
            if (o.name === 'eleven') {
              const c = capCheck(cap, d, text.length, v.dailyChars); cap = c.state;
              if (!c.ok) { lastErr = `ElevenLabs podcast cap of ${v.dailyChars} characters reached`; continue; }
              cap = { ...cap, used: cap.used + text.length };          // counted before the call: a failed call can still bill
              buf = await m.elevenSpeak(text, { voice: o.voice, model: process.env.JARVIS_ELEVEN_MODEL || 'eleven_multilingual_v2' }, process.env.ELEVENLABS_API_KEY, { speed: v.rate });
            } else buf = await m.edgeSpeak(text, o.voice, v.rate);
            const hit = { buf, provider: o.name, voice: o.voice }; cache.set(cacheKey(o.name, o.voice, v.rate, text), hit); return hit;
          } catch (e) { lastErr = `${o.name}: ${String(e?.message ?? e).slice(0, 160)}`; if (o.name === 'eleven') elevenOffOn = d; console.warn('[helixPodcast] voice', lastErr); }
        }
        return null;
      })().finally(() => setTimeout(() => inflight.delete(id), 0)));
      const hit = await inflight.get(id);
      if (!hit) return res.status(502).json({ ok: false, error: lastErr ?? 'no voice available' });
      send(hit);
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
}
