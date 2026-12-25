// js/jarvis/helixPodcast.js: the server end of the H.E.L.I.X. PODCAST, the audio-first programme (daily, weekly deep dive, release flash). The laptop builds the audio
// (jarvis_broadcast/podcast_build.py: no browser, ffmpeg only) from what these routes hand it, then uploads it through POST /api/helix/podcast/episode (js/jarvis/helixBroadcast.js).
//
//   POST /api/helix/podcast/script?kind=daily|weekly|flash[&model=0][&fresh=1][&releaseKey=&releaseCcy=&releaseMs=&releaseName=]
//        -> { ok, segments: [{ speaker, text, chapter }], chapters, factPack, gate: { ok, violations }, model }
//        The FACT PACK is built from the public desk routes (js/jarvis/helixPodcastData.js) and the Helix scorecard in R2; ONE model call (task 'helix-podcast', routed by the
//        owner's AI models page, DeepSeek by default) rewrites it as a two-voice dialogue; the FACT GATE (pure code) checks every number and phrase; one retry with the
//        violations, then the template. A model failure goes straight to the template (paid-API rule). model=0 never calls a model. Cached per kind and London day.
//        A WEEKLY also gets the "Last week we said…" look-back (js/jarvis/helixPodcastLookback.js): the last PUBLISHED weekly's forward items (R2 helix/podcast/forward/<id>.json,
//        1-14 days back; Episode 1's bundled seed when R2 has none) checked against the same inputs, the running record (forward/_record.json) updated, and this episode's own
//        forward items stored as forward/<today>-podcast-weekly.json (published: false until its MP3 is uploaded, js/jarvis/helixBroadcast.js). The reply carries them as `forward`.
//   POST /api/helix/podcast/forward?id=<episodeId>   { episodeId, builtAt, items } -> R2 forward/<id>.json as published (the seed route: Episode 1's items, or a re-upload)
//   GET  /api/helix/podcast/voice/info   which voices speak (Edge neural by default: en-US-AndrewMultilingualNeural host, en-US-AvaMultilingualNeural analyst, each falling back to en-GB-RyanNeural / en-GB-LibbyNeural; ElevenLabs when two voice ids are set)
//   POST /api/helix/podcast/voice        { text, speaker: HOST|ANALYST, provider?: 'edge' } -> audio/mpeg, through the same voice code as /api/jarvis/voice (js/jarvis/jarvisVoice.js)
//
// AUTH: the owner's session, or the laptop's X-Auth-Token matching KV_WRITE_SECRET or HELIX_PODCAST_SECRET (either may be set; HELIX_PODCAST_SECRET leaves the other laptop
// pushes open). Never open: the script route can spend money. Description only, like the rest of Helix.
import { readForWrite } from './readForWrite.js';
import { buildFactPack, scriptFor, KINDS, SHOW_KINDS, wordCount, flashDesc, splitGlossary, TAUGHT_KEY, TAUGHT_PENDING, TERMS_MISSED_KEY, podEpisodeId, speakable, chaptersOf, factGate, CHAPTERS } from './helixPodcastCore.js';
import * as RW from './helixPodcastRewrite.js';
import { missingContext } from './helixStoryCore.js';
import { podcastScript, listenerLine } from './helixListenerCore.js';
import * as SH from './helixPodcastShows.js';
import { matchEvidence } from './paperRank.js';
import { pickAhead } from '../eventOdds.js';
import { readFile, readdir } from 'node:fs/promises';
import { gatherInputs, traderReadFrom } from './helixPodcastData.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';
import { cleanForSpeech, cacheKey, capCheck, AudioCache } from './voiceCore.js';
import { pushOk } from './helixBroadcast.js';
import { prepareWeekly, forwardItems, cleanForward, historyWanted, R2_FORWARD, RECORD_KEY } from './helixPodcastLookback.js';
import { SEED_FORWARD } from './helixPodcastSeed.js';
import { factsPrompt, factLines, correctScript, correctionNote, consistencyRecord } from './helixConsistency.js';

export const POLISH_DAY_CAP = 40;             // the conversation pass: one cheap call per chapter (about 9 for a weekly), counted apart from the script calls
export const MODEL_DAY_CAP = 12;              // model calls a London day across every kind (a weekly or a show, a preview, two flashes, each with its one retry; 6 -> 12 with the themed shows, 2026-12-12)
export const SCRIPT_TTL_MS = 3 * 3600e3;
export const REWRITE_LATE_MS = 14 * 60e3;       // no rewrite once the script itself took this long (the laptop waits at most 25 minutes for the script)
export const EDGE_HOST = 'en-US-AndrewMultilingualNeural', EDGE_ANALYST = 'en-US-AvaMultilingualNeural';   // 2026-12-02 owner picked these by ear over Ryan + Libby (more natural). They fail now and then, so each line is tried 3 times, then the fallback below
export const EDGE_HOST_FALLBACK = 'en-GB-RyanNeural', EDGE_ANALYST_FALLBACK = 'en-GB-LibbyNeural';

/** The two voices from the environment: { provider: 'edge' | 'eleven', HOST, ANALYST, dailyChars }. ElevenLabs only with its key AND both voice ids. */
export function podcastVoices(env = {}) {
  const host = String(env.HELIX_POD_VOICE_HOST || EDGE_HOST), analyst = String(env.HELIX_POD_VOICE_ANALYST || EDGE_ANALYST);
  const hostFb = String(env.HELIX_POD_VOICE_HOST_FALLBACK || EDGE_HOST_FALLBACK), analystFb = String(env.HELIX_POD_VOICE_ANALYST_FALLBACK || EDGE_ANALYST_FALLBACK);
  const eh = String(env.HELIX_POD_ELEVEN_HOST ?? '').trim(), ea = String(env.HELIX_POD_ELEVEN_ANALYST ?? '').trim();
  const cap = Number(env.HELIX_POD_ELEVEN_DAILY_CHARS);
  const eleven = !!String(env.ELEVENLABS_API_KEY ?? '').trim() && /^[A-Za-z0-9]{8,40}$/.test(eh) && /^[A-Za-z0-9]{8,40}$/.test(ea) && String(env.JARVIS_VOICE ?? '').toLowerCase() !== 'off';
  return { provider: eleven ? 'eleven' : 'edge', HOST: { edge: host, edgeFallback: hostFb === host ? null : hostFb, eleven: eleven ? eh : null }, ANALYST: { edge: analyst, edgeFallback: analystFb === analyst ? null : analystFb, eleven: eleven ? ea : null }, dailyChars: Number.isFinite(cap) && cap >= 0 ? cap : 30_000, rate: Math.max(0.8, Math.min(1.3, Number(env.HELIX_POD_RATE) || 1)) };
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

const isoBack = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
/** The last PUBLISHED weekly's forward items before `today` (London ISO): R2 forward/<day>-podcast-weekly.json 1-14 days back, else a bundled seed in that window. */
export async function loadPrior(today, getJSON, seeds = SEED_FORWARD) {
  for (let n = 1; n <= 14; n++) {
    const id = `${isoBack(today, n)}-podcast-weekly`;
    const j = getJSON ? await getJSON(`${R2_FORWARD}${id}.json`).catch(() => null) : null;
    if (j?.published) { const c = cleanForward(j); if (c?.items?.length) return { ...c, source: 'r2' }; }
  }
  const s = (seeds ?? []).filter(x => x?.episodeId && x.episodeId.slice(0, 10) < today && x.episodeId.slice(0, 10) >= isoBack(today, 14)).sort((a, b) => (a.episodeId < b.episodeId ? 1 : -1))[0];
  const c = s ? cleanForward(s) : null;
  return c?.items?.length ? { ...c, source: 'seed' } : null;
}

// the repo files the themed shows read (deployed with the app): Theory Lab classes, the learning paths, the market-stats tables, the research board
const ROOT = new URL('../../', import.meta.url);
const readText = rel => readFile(new URL(rel, ROOT), 'utf8');
const readJ = async rel => JSON.parse(await readText(rel));
const nextIso = iso => new Date(Date.parse(`${iso}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);

export async function mount(app, deps) {
  const { express, ownerOnly, londonDate } = deps;
  const auth = (req, res, next) => (podAuthOk(req.get('X-Auth-Token')) ? next() : ownerOnly(req, res, next));
  const day = () => (londonDate ? londonDate(Date.now()) : new Date().toISOString().slice(0, 10));
  const scripts = new Map();                     // `${kind}|${day}|${releaseKey}|${useModel}` -> { at, out }; at most 8
  let calls = { date: null, n: 0 }, polishCalls = { date: null, n: 0 };
  const building = new Map();

  // THE THEMED SHOWS (2026-12-12): the source of this episode, its fact pack, then the same model call and gate as every podcast. Never the template: a show
  // is published only from a model script (the laptop gets ok:false and a failure note). Returns { skip, reason } when there is nothing to make (no big
  // release tomorrow, a quiet research week).
  async function showSource(kind, nowMs, today, state) {
    const ev = DESK_EVIDENCE;
    if (kind === 'lesson') {
      const files = (await readdir(new URL('theory-lab/class/', ROOT))).filter(f => f.endsWith('.json') && !f.endsWith('.timing.json')).map(f => f.slice(0, -5));
      const order0 = SH.pathOrder(await readText('theory-lab/assets/paths-data.js').catch(() => ''));
      const order = [...order0.filter(x => files.includes(x)), ...files.filter(x => !order0.includes(x)).sort()];
      let st = state;
      for (let k = 0; k < 40; k++) {
        const id = SH.pickNext(order, st, today); if (!id) break;
        const cls = await readJ(`theory-lab/class/${id}.json`).catch(() => null);
        if (cls && SH.lessonUsable(cls).ok) return { pick: id, pack: SH.lessonPack({ cls, evidence: ev, nowMs }) };
        st = SH.markPicked(st, `0000-skip-${String(k).padStart(2, '0')}`, id);
      }
      return { skip: true, reason: 'no Theory Lab class is usable' };
    }
    if (kind === 'howitworks') {
      const id = SH.pickNext(SH.HOW_TOPICS.map(t => t.id), state, today), topic = SH.HOW_TOPICS.find(t => t.id === id);
      const cls = topic?.lesson ? await readJ(`theory-lab/class/${topic.lesson}.json`).catch(() => null) : null;
      return { pick: id, pack: SH.howPack({ topic, cls, evidence: ev, nowMs }) };
    }
    if (kind === 'teardown') {
      let lib = null; try { lib = await deps.kv?.get?.('research_pod_papers'); if (typeof lib === 'string') lib = JSON.parse(lib); if (typeof lib === 'string') lib = JSON.parse(lib); } catch { lib = null; }
      if (!Array.isArray(lib)) return { skip: true, reason: 'the paper library could not be read' };
      const id = SH.pickNext(SH.paperOrder(lib), state, today), paper = lib.find(x => String(x?.id) === id);
      lib = null;
      if (!paper) return { skip: true, reason: 'no paper in the library is usable' };
      const ourTests = matchEvidence(ev, `${paper.title} ${paper.notes?.claim ?? ''}`, 3);
      return { pick: id, pack: SH.teardownPack({ paper, ourTests, nowMs }) };
    }
    if (kind === 'profile') {
      const have = (await readdir(new URL('analysis/output/market-stats/web/', ROOT)).catch(() => [])).map(f => f.replace(/\.json$/, ''));
      const id = SH.pickNext(SH.PROFILE_ORDER.filter(m => have.includes(m)), state, today); if (!id) return { skip: true, reason: 'no market-stats table is held' };
      const table = await readJ(`analysis/output/market-stats/web/${id}.json`);
      const [core, cot] = await Promise.all([deps.selfJson('/api/core/cb-pricing').catch(() => null), deps.selfJson('/api/cot-state').catch(() => null)]);
      return { pick: id, pack: SH.profilePack({ inst: id, table, core, cot, evidenceHits: matchEvidence(ev, `${id} ${SH.MARKET_SAY[id] ?? ''}`, 3), nowMs }) };
    }
    if (kind === 'preview') {
      const tomorrow = nextIso(today), events = await deps.selfJson('/api/events').catch(() => null);
      const groups = SH.bigReleasesOn(events, tomorrow);
      if (!groups.length) return { skip: true, reason: `no big release on ${tomorrow}` };
      const history = {};
      for (const g of groups) { const e = g.rows[0]; try { const j = await deps.selfJson(`/api/release-history?country=${encodeURIComponent(g.country)}&event=${encodeURIComponent(e.event)}&n=4`); if (j?.found && Array.isArray(j.rows)) history[`${g.country}|${e.event}`] = j.rows.slice(0, 4); } catch { /* said without it */ } }
      const [rr, core, odds, rel] = await Promise.all([deps.selfJson('/api/release-reactions').catch(() => null), deps.selfJson('/api/core/cb-pricing').catch(() => null), deps.selfJson('/api/event-odds').catch(() => null), deps.selfJson('/api/release-layer1').catch(() => null)]);
      const ctry = new Set(groups.map(g => g.country)), lon = ms => SH.londonDate(ms);
      const oddsPre = pickAhead(odds?.events ?? [], e => ctry.has(e.country) && lon(e.ms) === tomorrow, 2).map(b => b.say.pre);
      const book = await (await import('../core/releaseBook.js')).loadBook().catch(() => null);
      const pack = SH.previewPack({ groups, history, rr, core, oddsPre, evidence: ev, relRows: Array.isArray(rel?.rows) ? rel.rows : [], book, nowMs });
      return pack ? { pick: pack.topic.id, pack } : { skip: true, reason: 'nothing to preview' };
    }
    if (kind === 'diary') {
      const board = await readJ('analysis/output/research-board/board.json').catch(() => null);
      const pack = board ? SH.diaryPack({ board, today, nowMs }) : null;
      return pack ? { pick: today, pack } : { skip: true, reason: board ? 'nothing moved on the research board this week' : 'the research board could not be read' };
    }
    return { skip: true, reason: `unknown show ${kind}` };
  }
  // THE CHECKS (2026-12-19, owner yes): the morning story's context rules (pure code), the claims check (one call) and the listener (two calls) run on every
  // model-written script, stored at R2 helix/checks/podcast/<episode>.json and graded (a RED script sends the owner one Telegram line, server.js _hcAlert; the
  // Sunday review reads the stored record). They never stop a show.
  // THE ONE REWRITE (owner, 2026-12-21; js/jarvis/helixPodcastRewrite.js): when context is missing or the listener only partly got it, the writer gets ONE call
  // with the script and the targeted fixes; the rewrite passes the fact gate and the same checks, and the script with fewer problems is the one recorded. This
  // runs BEFORE the laptop gets the script (it waits a few minutes more). Never a second rewrite; a flash keeps the old after-the-fact checks (no time to spare).
  async function runChecks(out, kind, episodeId, stories, rules) {
    const sc = podcastScript(out, { kind, stories }), checks = { mode: 'shadow', at: new Date().toISOString(), episodeId, audience: 'learner' };      // the podcast is for learners (owner, 2026-12-19)
    checks.context = missingContext(sc.text, rules);
    checks.rules = rules.map(r => r.id);
    const chapters = []; for (const sg of out.segments) { const c = sg.chapter ?? 'script', last = chapters.at(-1); if (last && last[0] === c) last[1] += ` ${sg.speaker}: ${sg.text}`; else chapters.push([c, `${sg.speaker}: ${sg.text}`]); }
    const [claims, listener] = await Promise.all([
      typeof deps.publishedClaims === 'function' ? deps.publishedClaims({ what: `the Helix podcast (${kind}), four hosts in conversation`, parts: chapters, rules, facts: out.factPack?.facts ?? null, label: `helix-podcast-claims:${episodeId}` }).catch(e => ({ error: String(e?.message ?? e).slice(0, 200) })) : null,
      typeof deps.listen === 'function' ? deps.listen({ what: `the Helix podcast (${kind})`, text: sc.text, intended: sc.intended, label: `helix-listener:podcast:${episodeId}`, audience: 'learner' }) : null]);
    checks.claims = claims ? { items: claims.items ?? [], error: claims.error ?? null } : null;
    checks.listener = listener;
    checks.would = [checks.context.length && `missing context: ${checks.context.map(x => x.topic).join(', ')}`, (claims?.items ?? []).some(x => x.severity === 'high') && 'a high-severity claim',
      listener?.judged?.misled === 'serious' && 'the listener was seriously misled'].filter(Boolean);
    return checks;
  }
  async function checkScript(out, kind, episodeId, { stories = null, pack = null, callModel = null, startedMs = Date.now(), rewrite = true } = {}) {
    if (!out?.model?.used || !Array.isArray(out.segments) || !out.segments.length) return;
    let rules = []; try { rules = typeof deps.contextRules === 'function' ? await deps.contextRules() : []; } catch { rules = []; }
    let checks = await runChecks(out, kind, episodeId, stories, rules);
    const need = RW.needsRewrite(checks), rw = { v: RW.REWRITE_VERSION, wanted: need.go, triggers: need.why, tried: false };
    if (need.go) {
      if (!rewrite) rw.skipped = 'not for this kind (a flash goes out at once)';
      else if (!pack || typeof callModel !== 'function') rw.skipped = "the podcast's model budget for today is used";
      else if (Date.now() - startedMs > REWRITE_LATE_MS) rw.skipped = `the script took over ${REWRITE_LATE_MS / 60e3} minutes already`;
      else {
        const fixes = RW.rewriteFixes(checks, rules), p = RW.rewritePrompt(out.segments, pack, fixes);
        rw.tried = true; rw.fixes = fixes;
        let reply = null;
        try { reply = await callModel({ task: 'helix-podcast', system: p.system, prompt: p.prompt, maxTokens: p.maxTokens, label: `helix-podcast-rewrite:${kind}` }); }
        catch (e) { rw.error = `model failed: ${String(e?.message ?? e).slice(0, 160)}`; }
        const acc = reply ? RW.acceptRewrite(out.segments, reply, pack, deps.parseModelJson) : null;
        if (acc && !acc.ok) { rw.rejected = acc.why; if (acc.violations) rw.violations = acc.violations; if (acc.reverted?.length) rw.edits = { applied: acc.applied ?? 0, reverted: acc.reverted }; }
        if (acc?.ok) {
          const alt = { ...out, segments: speakable(acc.segs) };
          const after = await runChecks(alt, kind, episodeId, stories, rules);
          const pick = RW.pickBetter(checks, after);
          rw.edits = { applied: acc.applied, reverted: acc.reverted ?? [] };
          Object.assign(rw, { pick: pick.pick, why: pick.why, before: pick.before, after: pick.after, wordsBefore: wordCount(out.segments), wordsAfter: wordCount(alt.segments) });
          if (pick.pick === 'rewrite') {
            rw.original = out.segments;
            out.segments = alt.segments; out.chapters = chaptersOf(alt.segments); out.words = wordCount(alt.segments); out.gate = factGate(alt.segments, pack);
            out.model = { ...out.model, rewritten: true };
            checks = after;
          } else rw.rewriteSegments = alt.segments;
        }
      }
    }
    checks.rewrite = rw;
    // THE TERM BANK LEARNS FROM THE MISSES (2026-12-21): a "known" term a learner still got lost on is explained in full next time (its taught date is cleared),
    // and a lost term the bank does not cover yet is kept in R2 helix/podcast/terms_missed.json for the bank to grow (the Sunday review lists it).
    const lt = RW.lostTerms(checks, out.factPack?.known ?? pack?.known ?? []);
    checks.terms = lt;
    out.checks = checks;
    console.log(`[helixPodcast] ${episodeId} checks: ${checks.would.length ? `would stop: ${checks.would.join('; ')}` : 'clean'}; ${listenerLine(checks.listener)}; rewrite: ${rw.pick ?? rw.skipped ?? rw.rejected ?? rw.error ?? (need.go ? '?' : 'not needed')}`);
    const r2 = deps.r2?.configured?.() ? deps.r2 : null;
    if (r2) await r2.putJSON(`helix/checks/podcast/${episodeId}.json`, checks).catch(e => console.warn('[helixPodcast] checks store', e?.message));
    if (r2 && (lt.relearn.length || lt.missed.length)) await noteLostTerms(r2, episodeId, lt).catch(e => console.warn('[helixPodcast] term bank', e?.message));
    if (typeof deps.checksDone === 'function') await deps.checksDone({ id: episodeId, date: episodeId.slice(0, 10), kind, what: `podcast ${kind}${rw.pick === 'rewrite' ? ' (after one rewrite)' : ''}`, audience: 'learner', rec: checks }).catch(e => console.warn('[helixPodcast] checks alert', e?.message));
  }
  async function noteLostTerms(r2, episodeId, { relearn, missed }) {
    if (relearn.length) {
      const t = (await readForWrite(r2, TAUGHT_KEY)) ?? { terms: {} };
      const terms = { ...(t.terms ?? {}) }; for (const k of relearn) delete terms[k];
      await r2.putJSON(TAUGHT_KEY, { ...t, terms });
    }
    if (missed.length) {
      const m = (await readForWrite(r2, TERMS_MISSED_KEY)) ?? { items: [] };
      const at = new Date().toISOString(), items = [...(m.items ?? []), ...missed.map(x => ({ ...x, episodeId, at }))].slice(-200);
      await r2.putJSON(TERMS_MISSED_KEY, { items });
    }
  }
  // the one rewrite's model call, counted in the day's script budget (a failed call can still bill)
  const rewriteModel = () => (typeof deps.callModel === 'function' && calls.n + 1 <= MODEL_DAY_CAP ? async args => { calls.n++; return deps.callModel(args); } : null);
  const checkSafely = (p) => p.catch(e => console.warn('[helixPodcast] checks', e?.message));

  // QUOTE THE CORE (2026-12-23): the writer gets the same facts block as every Helix writer, and its figures join the numbers the fact gate allows. The shows that TEACH
  // (a mechanism, a lesson, a paper, the week on the research board) say nothing about today's markets and use made-up examples ("say the rate is 5 percent"), so they
  // are given no facts and only checked on record, never edited.
  const TEACHES = new Set(['howitworks', 'lesson', 'teardown', 'diary']);
  const coreOf = async kind => { try { return !TEACHES.has(kind) && typeof deps.coreFacts === 'function' ? await deps.coreFacts() : null; } catch { return null; } };
  const giveCore = (pack, facts) => { if (!facts) return; pack.core = factsPrompt(facts, { published: true }); pack.allow = [...(pack.allow ?? []), ...factLines(facts)]; };
  // THE ONE CONSISTENCY CHECK over the finished script, before it is returned or stored: a wrong figure is corrected, any other contradicting sentence taken out, and the
  // owner told in one line. It never stops an episode.
  async function coreCheck(out, kind, id, facts0 = null) {
    try {
      if (!Array.isArray(out?.segments) || !out.segments.length || typeof deps.coreFacts !== 'function') return;
      const facts = facts0 ?? await deps.coreFacts(), r = correctScript(out.segments, facts, { past: [CHAPTERS.argument, CHAPTERS.lookback], skip: kind === 'flash' ? ['policy-rate'] : [] }), rec = { ...consistencyRecord(r, new Date().toISOString()), causes: r.causes, checked: !!facts };
      if (TEACHES.has(kind)) { out.consistency = { ...rec, corrected: [], removed: [], onRecordOnly: true }; return; }
      out.consistency = rec;
      if (!r.changed) return;
      out.segments = r.segments; out.chapters = chaptersOf(r.segments); out.words = wordCount(r.segments);
      const note = correctionNote(r, `Helix podcast ${id}`, 'The episode goes out.'); console.warn(`[helixPodcast] ${note.split('\n')[0]}`);
      if (typeof deps.consistencyNote === 'function') Promise.resolve(deps.consistencyNote(note)).catch(() => {});
    } catch (e) { out.consistency = { checked: false, error: String(e?.message ?? e).slice(0, 160) }; }
  }

  async function buildShow(kind, useModel) {
    const nowMs = Date.now(), today = day(), r2 = deps.r2?.configured?.() ? deps.r2 : null;
    const state = r2 ? await r2.getJSON(SH.SHOW_STATE_KEY(kind)).catch(() => null) : null;
    const src = await showSource(kind, nowMs, today, state);
    if (src.skip) return { skip: true, reason: src.reason };
    const pack = src.pack, facts = await coreOf(kind); giveCore(pack, facts);
    const taught = r2 ? (await r2.getJSON(TAUGHT_KEY).catch(() => null))?.terms ?? {} : {};
    { const sp = splitGlossary(pack.glossary, taught, today); pack.glossary = sp.explain; pack.known = sp.known; }
    const d = today; if (calls.date !== d) calls = { date: d, n: 0 };
    const allowed = useModel && typeof deps.callModel === 'function' && calls.n + 2 <= MODEL_DAY_CAP;
    const callModel = allowed ? async args => { calls.n++; return deps.callModel(args); } : null;
    if (polishCalls.date !== d) polishCalls = { date: d, n: 0 };
    const polishModel = allowed ? async args => { if (polishCalls.n >= POLISH_DAY_CAP) throw new Error(`the conversation pass budget for today (${POLISH_DAY_CAP} calls) is used`); polishCalls.n++; return deps.callModel(args); } : null;
    const out = await scriptFor(pack, { callModel, parseJson: deps.parseModelJson, useModel: allowed, polishModel });
    if (useModel && !allowed) out.model.reason = calls.n + 2 > MODEL_DAY_CAP ? `the podcast's model budget for today (${MODEL_DAY_CAP} calls) is used` : out.model.reason;
    out.words = wordCount(out.segments);
    out.taught = { explain: pack.glossary.map(g => g.term), known: pack.known ?? [] };
    out.topic = pack.topic; out.episodeTitle = pack.episodeTitle; out.desc = pack.desc;
    if (!out.model?.used) return { refuse: `no model script (${out.model?.reason ?? 'unknown'}); a show is never published from the template`, model: out.model };
    await checkSafely(checkScript(out, kind, podEpisodeId(kind, today), { pack, callModel: useModel ? rewriteModel() : null, startedMs: nowMs }));      // awaited: the one rewrite happens before recording
    await coreCheck(out, kind, podEpisodeId(kind, today), facts);      // after the rewrite, so what is recorded is what was checked
    if (r2) {
      await r2.putJSON(SH.SHOW_STATE_KEY(kind), SH.markPicked(state, today, src.pick)).catch(e => console.warn('[helixPodcast] show state', e?.message));
      await r2.putJSON(`${TAUGHT_PENDING}${podEpisodeId(kind, today)}.json`, { terms: out.taught.explain, at: new Date().toISOString() }).catch(e => console.warn('[helixPodcast] taught pending', e?.message));
    }
    return out;
  }

  async function build(kind, useModel, release) {
    if (SHOW_KINDS.has(kind)) return buildShow(kind, useModel);
    const nowMs = Date.now();
    const { raw, errors } = await gatherInputs(p => deps.selfJson(p), { concurrency: 3 });
    const tr = traderReadFrom(raw, nowMs);
    const scorecard = deps.r2?.configured?.() ? await deps.r2.getJSON('helix/scores/_summary.json').catch(() => null) : null;
    // the weekly look-back: last published weekly's items checked against today's inputs (a failure here leaves the episode without the segment, never without a script)
    let wk = null; const episodeId = `${day()}-podcast-weekly`, r2 = deps.r2?.configured?.() ? deps.r2 : null;
    if (kind === 'weekly') {
      try {
        const prior = await loadPrior(day(), r2 ? k => r2.getJSON(k) : null);
        const record = r2 ? await r2.getJSON(RECORD_KEY).catch(() => null) : null, history = {};
        for (const h of historyWanted(prior?.items, nowMs)) {
          try { const j = await deps.selfJson(`/api/release-history?country=${encodeURIComponent(h.country)}&event=${encodeURIComponent(h.event)}&n=4`); if (j?.found && Array.isArray(j.rows)) history[`${h.country}|${h.event}`] = j.rows.slice(0, 4); } catch { /* not scored: could not check */ }
        }
        wk = { prior, ...prepareWeekly({ raw, tr, nowMs, prior, record, history, episodeId }) };
      } catch (e) { console.warn('[helixPodcast] look-back', e?.message ?? e); wk = null; }
    }
    // the pre-air fact check (helix/factcheck/_pre.json, written by js/helixMemoryRoutes.js): disputed numbers are kept out of the pack. Older than six hours = not used.
    let disputed = null; try { const fc = deps.r2?.configured?.() ? await deps.r2.getJSON('helix/factcheck/_pre.json').catch(() => null) : null; if (fc && Date.now() - Date.parse(fc.at) < 6 * 3600e3) disputed = fc.disputed ?? null; } catch { disputed = null; }
    // THE RELEASE SNAPSHOT (flash): what printed and how gold, the Nasdaq and the currency moved after it, measured now (js/jarvis/releaseSnapCore.js); optional
    let snap = null;
    if (kind === 'flash' && release?.ms && release?.ccy) { try { const j = await deps.selfJson(`/api/helix/release-snapshot?ms=${release.ms}&ccy=${release.ccy}&name=${encodeURIComponent(release.name ?? '')}`); snap = j?.ok ? j : null; } catch { snap = null; } }
    // THE WEEK'S ARGUMENT (weekly): the stored morning stories of the last seven days (GET /api/helix/story?date=), oldest first; optional
    let stories = null;
    if (kind === 'weekly') {
      const dates = Array.from({ length: 7 }, (_, i) => new Date(nowMs - (7 - i) * 864e5).toISOString().slice(0, 10));
      stories = (await Promise.all(dates.map(d => deps.selfJson(`/api/helix/story?date=${d}`).then(j => (j?.ok && j.story ? { date: d, story: j.story } : null)).catch(() => null)))).filter(Boolean);
    }
    const pack = buildFactPack({ kind, nowMs, raw, tr, scorecard, evidence: DESK_EVIDENCE, release, lookback: wk?.lookback ?? null, weekRanges: wk?.ranges ?? null, disputed, snap, stories });
    // terms explained in a recent published episode are used, not defined again (the glossary's numbers stay allowed: pack.allow is built from the full list)
    const taught = r2 ? (await r2.getJSON(TAUGHT_KEY).catch(() => null))?.terms ?? {} : {};
    { const sp = splitGlossary(pack.glossary, taught, day()); pack.glossary = sp.explain; pack.known = sp.known; }
    pack.feedErrors = errors;
    const facts = await coreOf(kind); giveCore(pack, facts);
    const d = day(); if (calls.date !== d) calls = { date: d, n: 0 };
    const allowed = useModel && typeof deps.callModel === 'function' && calls.n + 2 <= MODEL_DAY_CAP;
    // every call is counted BEFORE it is sent (a failed call can still bill)
    const callModel = allowed ? async args => { calls.n++; return deps.callModel(args); } : null;
    if (polishCalls.date !== d) polishCalls = { date: d, n: 0 };
    const polishModel = allowed ? async args => { if (polishCalls.n >= POLISH_DAY_CAP) throw new Error(`the conversation pass budget for today (${POLISH_DAY_CAP} calls) is used`); polishCalls.n++; return deps.callModel(args); } : null;
    const out = await scriptFor(pack, { callModel, parseJson: deps.parseModelJson, useModel: allowed, polishModel });
    if (useModel && !allowed) out.model.reason = calls.n + 2 > MODEL_DAY_CAP ? `the podcast's model budget for today (${MODEL_DAY_CAP} calls) is used` : out.model.reason;
    out.words = wordCount(out.segments);
    out.taught = { explain: pack.glossary.map(g => g.term), known: pack.known ?? [] };
    // what this episode explains is recorded only when it is PUBLISHED (helixBroadcast.js), so a failed build never counts as taught
    if (r2) await r2.putJSON(`${TAUGHT_PENDING}${podEpisodeId(kind, day(), release)}.json`, { terms: out.taught.explain, at: new Date().toISOString() }).catch(e => console.warn('[helixPodcast] taught pending', e?.message));
    if (kind === 'flash') out.desc = flashDesc(pack);      // what came out and how markets moved: shown under the title on both podcast pages
    if (kind === 'weekly') {
      out.forward = { episodeId, builtAt: pack.builtAt, kind: 'weekly', items: forwardItems(pack) };
      out.lookback = { prior: wk?.prior?.episodeId ?? null, source: wk?.prior?.source ?? null, results: wk?.results ?? [], picks: wk?.lookback?.picks ?? [] };
      if (r2) {
        // this episode's items wait as unpublished until its MP3 is uploaded; a test build never becomes "last week" (loadPrior reads published files only)
        const old = await r2.getJSON(`${R2_FORWARD}${episodeId}.json`).catch(() => null);
        await r2.putJSON(`${R2_FORWARD}${episodeId}.json`, { ...out.forward, published: !!old?.published }).catch(e => console.warn('[helixPodcast] forward store', e?.message));
        if (wk?.record && wk.results?.length) await r2.putJSON(RECORD_KEY, wk.record).catch(e => console.warn('[helixPodcast] record store', e?.message));
      }
    }
    const chk = checkSafely(checkScript(out, kind, podEpisodeId(kind, day(), release), { stories, pack, callModel: useModel ? rewriteModel() : null, startedMs: nowMs, rewrite: kind !== 'flash' }));
    if (kind !== 'flash') await chk;      // a flash goes out at once and is checked after the fact; the others wait for the one rewrite
    await coreCheck(out, kind, podEpisodeId(kind, day(), release), facts);      // the last thing before it is returned (no model call)
    return out;
  }

  app.post('/api/helix/podcast/script', auth, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const kind = String(req.query.kind ?? 'daily').toLowerCase(); if (!KINDS[kind]) return res.status(400).json({ ok: false, error: `kind must be one of ${Object.keys(KINDS).join(', ')}` });
    const useModel = req.query.model !== '0', release = kind === 'flash' ? releaseFromQuery(req.query) : null;
    if (kind === 'flash' && !release) return res.status(400).json({ ok: false, error: 'a flash needs releaseMs (and releaseKey, releaseCcy, releaseName)' });
    const key = `${kind}|${day()}|${release?.key ?? ''}|${useModel ? 1 : 0}`, hit = scripts.get(key);
    if (hit && req.query.fresh !== '1' && Date.now() - hit.at < SCRIPT_TTL_MS) return res.json({ ok: true, cached: true, ...hit.out });
    try {
      if (!building.has(key)) building.set(key, build(kind, useModel, release).finally(() => building.delete(key)));
      const out = await building.get(key);
      if (out?.skip) return res.json({ ok: false, skip: true, reason: out.reason });                 // nothing to make today: the laptop exits quietly
      if (out?.refuse) return res.status(502).json({ ok: false, error: out.refuse, model: out.model });  // never cached: the next run may get a model script
      scripts.set(key, { at: Date.now(), out }); while (scripts.size > 8) scripts.delete(scripts.keys().next().value);
      res.json({ ok: true, cached: false, ...out });
    } catch (e) { res.status(500).json({ ok: false, error: String(e?.message ?? e).slice(0, 200) }); }
  });

  // the forward items of an episode, as PUBLISHED (the seed route: Episode 1's items from scripts/helix_podcast_forward_seed.mjs, or a re-upload). Push-auth or owner.
  app.post('/api/helix/podcast/forward', auth, express.json({ limit: '64kb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!deps.r2?.configured?.()) return res.status(503).json({ ok: false, error: 'R2 is not configured on the server' });
    const fw = cleanForward({ ...(req.body ?? {}), episodeId: String(req.query.id ?? req.body?.episodeId ?? '') });
    if (!fw || !fw.items.length) return res.status(400).json({ ok: false, error: 'needs ?id=<YYYY-MM-DD-podcast-...> and a body { builtAt, items: [...] } with known item kinds' });
    try { await deps.r2.putJSON(`${R2_FORWARD}${fw.episodeId}.json`, { ...fw, published: true }); res.status(201).json({ ok: true, key: `${R2_FORWARD}${fw.episodeId}.json`, items: fw.items.length }); }
    catch (e) { res.status(500).json({ ok: false, error: String(e?.message ?? e).slice(0, 200) }); }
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
    // Edge: the chosen voice up to 3 times (the Multilingual voices drop a request now and then), then the fallback voice
    // the laptop sends fallback:false until its last attempt, so a burst of refusals is waited out in the chosen voice rather than one line in another voice
    const edges = [{ name: 'edge', voice: v[who].edge, tries: 3 }, ...(v[who].edgeFallback && req.body?.fallback !== false ? [{ name: 'edge', voice: v[who].edgeFallback, tries: 2 }] : [])];
    const order = eleven ? [{ name: 'eleven', voice: v[who].eleven }, ...edges] : edges;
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
            } else {
              for (let k = 0; k < (o.tries ?? 1); k++) {
                try { buf = await m.edgeSpeak(text, o.voice, v.rate); break; }
                catch (e) { if (k + 1 >= (o.tries ?? 1)) throw e; await new Promise(r => setTimeout(r, 1500 * (k + 1))); }
              }
            }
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
