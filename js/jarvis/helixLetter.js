// js/jarvis/helixLetter.js: THE HELIX LETTER's server half (owner 2026-12-10). The broadcast builds each edition at air time (js/jarvis/helixLetterCore.js buildEdition,
// called from js/terminal/jarvisModBroadcast.js with the programme's own inputs and plan) and posts it here; the paper is read on letter.html (this app, and the standalone
// site's /letter, which proxies the two public routes below, like the podcast).
//
//   POST /api/helix/letter                    owner only: one edition { date, part, ... } -> R2 helix/letter/<date>-<part>.json, and the index helix/letter/index.json
//   GET  /api/helix/letter/public/index       no auth: the editions, newest first [{ id, date, part, title, headline, builtAt, sections, markets }] (cached 60 s)
//   GET  /api/helix/letter/public/<id>        no auth: one edition (id = YYYY-MM-DD-morning | YYYY-MM-DD-evening), with the programme's YouTube video when it is up
//                                             (video: { id, title, seconds }: the same part on the same London day from the media archive; the owner asked for the
//                                             video in the paper, so an unlisted video's id is shown to the paper's readers)
//   THE EDITOR (owner 2026-12-11; js/jarvis/helixEditorCore.js): after each POST, ONE model call rewrites the paper's words for reading (guards in the core).
//   GET  /api/helix/letter/editor             owner only: the switch { mode: off | shadow | live } (KV helix_letter_editor_v1; default live since 2026-12-11) and today's calls
//   POST /api/helix/letter/editor             owner only: { mode } sets the switch
//   GET  /api/helix/letter/edit/<id>          owner only: the edit (R2 helix/letter/edit/<id>.json) beside the edition, for letter.html?editor=1
//   POST /api/helix/letter/edit/<id>          owner only: run the Editor again for one edition (same day cap; one try, no retry: the paid-API rule)
//   In 'live' mode the public edition carries e.editor (the surviving fields); in 'shadow' only the owner's compare view shows them.
//
// Shared with a small group of friends like the podcast: noindex on every reply, no analytics. Public-safe by construction (validEdition refuses a desk call field;
// buildEdition drops trade-instruction sentences). Description and education only.
import { readForWrite } from './readForWrite.js';
import { validEdition, indexEntry, videoFor, editionKey, newestFirst, buildWeeklyEdition, buildWeekAheadEdition, buildSpecialEdition, LETTER_PARTS } from './helixLetterCore.js';
import { dataScenario, cbScenario, CCY_COUNTRY as SC_COUNTRY, CAVEAT as SC_CAVEAT } from '../core/releaseScenarios.js';
import { loadBook } from '../core/releaseBook.js';
import { CB_RE } from './helixWeekCore.js';
import { planWeek } from '../terminal/weekProgrammeCore.js';
import { plainMarket, capStarts } from '../terminal/jarvisNames.js';
import { ARCHIVE_KEY, HIDDEN_KEY, readArchive, readHidden, publishedVideos, mergeVideos } from './helixMediaCore.js';
import { readStore, KV_KEY } from './helixBroadcastCore.js';
import { londonDate } from '../terminal/mediaCore.js';
import { editorPack, EDITOR_SYSTEM, editorPrompt, editPass, readingStats, EDITOR_VERSION } from './helixEditorCore.js';
import { gradeWatch, freshCharts } from './helixLetterData.js';
import { plainPrint } from './plainPrint.js';
import { chainPeriod } from './chainMap.js';
import { sinceLast } from './helixLetterLead.js';
import { correctFields, correctionNote, consistencyRecord } from './helixConsistency.js';
import { pushOk } from './helixBroadcast.js';
import { oneSnapshot } from './helixLetterSnapshot.js';

const INDEX_KEY = 'helix/letter/index.json', KEEP = 400, LIST_TTL = 60_000, ED_TTL = 10 * 60_000;
const NOINDEX = 'noindex, nofollow, noarchive';
const EDITOR_KV = 'helix_letter_editor_v1', EDITOR_DAY_CAP = 6, MODES = new Set(['off', 'shadow', 'live']);
const editKey = id => `helix/letter/edit/${id}.json`;
// the daily Editor (one model call) rewrites the morning and evening only; the weekly has its own Editor, the week ahead is printed from the programme's own words
const DAILY = x => x?.part === 'morning' || x?.part === 'evening';
const ID_RE = new RegExp(`^\\d{4}-\\d{2}-\\d{2}-(${LETTER_PARTS.map(p => (p === 'special' ? 'special-\\d{4}-[a-z]{3}' : p)).join('|')})$`);      // a special: YYYY-MM-DD-special-HHMM-ccy (helixLetterCore specialId)

export async function mount(app, deps) {
  const { ownerOnly, r2, kv } = deps;
  const r2On = () => !!r2?.configured?.();
  let list = null; const eds = new Map();
  const calls = { day: null, n: 0 }, running = new Set();
  const today = () => londonDate(Date.now());
  const readMode = async () => { try { const v = kv?.get ? await kv.get(EDITOR_KV) : null; const m = (typeof v === 'string' ? JSON.parse(v) : v)?.mode; return MODES.has(m) ? m : 'live'; } catch { return 'live'; } };      // owner 2026-12-11: "switch it on" (live unless the switch says otherwise)

  // THE ONE CONSISTENCY CHECK ON EVERY ISSUE BEFORE IT IS STORED (daily since 2026-12-22 as a report; since 2026-12-23 all five kinds, and corrected): a figure the core
  // holds is put right, any other contradicting sentence is replaced by the core's or taken out, and the owner gets one line. An issue is never held back. e is changed in
  // place; the words the programme spoke are the same scene texts, so a finding also means a scene has drifted and needs a fix. An error leaves the issue as it was.
  async function coreCheck(e, what, facts0 = null, skip = null) {
    try {
      const facts = facts0 ?? (typeof deps.coreFacts === 'function' ? await deps.coreFacts(e.date) : null);
      if (!facts) { e.consistency = { at: new Date().toISOString(), checked: false }; return; }
      const r = correctFields({ standfirst: e.standfirst, lead: e.lead, sections: e.sections, story: e.story }, facts, { skip, drop: ['id', 'view', 'figure', 'figLabel', 'name'] });
      e.consistency = { checked: true, ...consistencyRecord(r, new Date().toISOString()) };
      if (!r.changed) return;
      const v = r.value, some = a => (Array.isArray(a) ? a.filter(t => String(t ?? '').trim()) : a);
      const sections = (v.sections ?? []).map(s => ({ ...s, items: (s.items ?? []).filter(i => String(i?.text ?? '').trim()) })).filter(s => s.items.length);
      e.standfirst = some(v.standfirst); e.lead = some(v.lead); if (sections.length) e.sections = sections;      // never an issue with no sections: then they stay as written
      if (v.story) e.story = { ...v.story, stories: (v.story.stories ?? []).filter(x => x.title && x.text) };
      if (typeof deps.consistencyNote === 'function') Promise.resolve(deps.consistencyNote(correctionNote(r, what, 'The issue was published.'))).catch(() => {});
    } catch (err) { e.consistency = { at: new Date().toISOString(), checked: false, error: String(err?.message ?? err).slice(0, 160) }; }
  }
  // THE EDITOR: one call for one edition; never throws (a failure is stored as { ok: false, error } so the compare view says why)
  async function runEditor(e, prevEntry, { tries = 0 } = {}) {
    if (typeof deps.callModel !== 'function') return { ok: false, error: 'no model on this server' };
    if (running.has(e.id)) return { ok: false, error: 'already running for this edition' };
    if (calls.day !== today()) { calls.day = today(); calls.n = 0; }
    if (calls.n >= EDITOR_DAY_CAP) return { ok: false, error: `the editor's budget for today (${EDITOR_DAY_CAP} calls) is used` };
    calls.n++; running.add(e.id);
    // the last issue's watch levels, graded in code against this issue's Levels Map (the Editor is told, and the page prints the result)
    let graded = [], since = null;
    try { const pe = prevEntry?.id ? await r2.getJSON(editKey(prevEntry.id)).catch(() => null) : null; since = sinceLast(pe?.fields, prevEntry, e); graded = gradeWatch(pe?.fields?.three, e.levels).map(g => ({ ...g, from: prevEntry.id })); } catch { graded = []; }
    // QUOTE THE CORE (2026-12-22): the day's core facts go into the pack and guard what comes back; none (a read failed) = the Editor runs as before
    let facts = null; try { facts = typeof deps.coreFacts === 'function' ? await deps.coreFacts(e.date) : null; } catch { facts = null; }
    const t0 = Date.now(), pack = editorPack({ ...e, graded, since }, prevEntry, facts);
    let rec;
    try {
      // A NUMBER NEVER TRAVELS ALONE (2026-12-19): the morning story's context rules drop a field that raises funding, credit, positioning or currencies without its context
      let rules = []; try { rules = typeof deps.contextRules === 'function' ? await deps.contextRules() : []; } catch { rules = []; }
      const write = async prompt => {
        const reply = await deps.callModel({ task: 'helix-letter-editor', system: EDITOR_SYSTEM, prompt, maxTokens: 16000, label: `helix-letter-editor:${e.id}` });
        const out = deps.parseModelJson ? deps.parseModelJson(reply?.text ?? '') : JSON.parse(String(reply?.text ?? '').replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
        if (!out || typeof out !== 'object') throw new Error(`the editor returned no JSON (stop: ${reply?.stop_reason ?? '?'})`);
        return { out, model: reply?.model ?? null };
      };
      // THE CLAIMS CHECK (2026-12-19): one call over what survived; a high-severity finding is rewritten once, else taken out (editPass, 2026-12-23). A checker failure does not
      // block: it is stored, as for the story.
      const check = typeof deps.publishedClaims !== 'function' ? null : f => {
        const parts = [['headline', [f.headline, f.dek].filter(Boolean).join('. ')], ...(f.three ?? []).map((x, i) => [`three things ${i + 1}: ${x.title}`, `${x.text} ${x.watch ?? ''}`]),
          ['the story', f.story ? `${f.story.text} ${f.story.against ?? ''} ${(f.story.cards ?? []).map(c => `${c.title}: ${c.text}`).join(' ')}` : ''], ...Object.entries(f.chapters ?? {}).map(([id, c]) => [`chapter ${id}`, c.text]),
          ['follow-up', f.followUp?.answer ?? ''], ['word of the day', f.word?.text ?? ''], ['since the last issue', (f.since?.items ?? []).map(x => `${x.said} ${x.happened}`).join(' ')]];
        return deps.publishedClaims({ date: e.date, what: 'the Helix Letter\'s AI Editor text (headline, three things, story, chapters)', parts, rules, label: `helix-letter-claims:${e.id}` }).catch(err => ({ error: String(err?.message ?? err).slice(0, 200) }));
      };
      const p = await editPass({ pack, rules, facts, write, check }), r = p.r;
      if (r.fields.chapters?.chain?.text && e.chain?.over) r.fields.chapters.chain.text = chainPeriod(r.fields.chapters.chain.text, e.chain.over);      // its counts are not today's
      if (graded.length) r.fields.graded = graded;
      rec = { v: r.v, id: e.id, at: new Date().toISOString(), ms: Date.now() - t0, model: p.model, ok: r.ok, fields: r.fields, dropped: r.dropped, stats: readingStats(r.fields), raw: p.out, claims: p.claims ?? null, withheld: p.withheld, attempts: p.attempts, repaired: p.repaired, context: rules.map(x => ({ id: x.id, topic: x.topic })) };
    } catch (err) { rec = { v: 1, id: e.id, at: new Date().toISOString(), ms: Date.now() - t0, ok: false, error: String(err?.message ?? err).slice(0, 300) }; }
    finally { running.delete(e.id); }
    rec.tries = tries + 1;
    // NEVER SILENT (2026-12-23): the paper went out in its plain version that evening and nobody was told
    if (!rec.ok && typeof deps.consistencyNote === 'function') Promise.resolve(deps.consistencyNote(`Helix Letter ${e.id}: published in its plain version. The AI Editor's words were not used${rec.error ? ` because the call failed: ${rec.error}` : `, even after a rewrite. What the checks held back: ${rec.withheld}`}`.slice(0, 1200))).catch(() => {});
    try { await r2.putJSON(editKey(e.id), rec); } catch (err) { rec.storeError = err.message; }
    eds.delete(e.id);
    return rec;
  }
  // CATCH-UP: shortly after start-up, the newest edition gets its edit if it has none (or one from an older brief) (a deploy or a failed call between the POST and the editor). One call at most.
  setTimeout(async () => {
    try {
      if (!r2On() || (await readMode()) === 'off') return;
      const idx = await r2.getJSON(INDEX_KEY).catch(() => null), held = await deps.selfJson?.('/api/core/macro-series/points?keys=hy,ig,us2y,us10y,tips,bei,tp10,vix,dxy,sofr').catch(() => null);
      for (const top of (idx?.editions ?? []).filter(DAILY).sort(newestFirst).slice(0, 2)) {      // their charts first: a close that came in after the issue was built joins the line its caption speaks of
        const e = await r2.getJSON(`helix/letter/${top.id}.json`).catch(() => null), charts = e?.charts ? freshCharts(e.charts, held, e.date) : null;
        let dated = false; for (const it of (e?.sections ?? []).flatMap(s => s.items ?? [])) if (it.figure?.label && plainPrint(it.figure.label, e.date) !== it.figure.label) { it.figure.label = plainPrint(it.figure.label, e.date); dated = true; }
        if (dated || (charts && charts !== e.charts)) { await r2.putJSON(`helix/letter/${top.id}.json`, { ...e, charts: charts ?? e.charts }); eds.delete(top.id); console.log(`[helix-letter] ${top.id}: its charts and labels brought up to date`); }
      }
      for (const top of (idx?.editions ?? []).filter(DAILY).sort(newestFirst).slice(0, 2)) {      // the newest two: a morning and an evening
        const have = await r2.getJSON(editKey(top.id)).catch(() => null); if (have?.ok && (have.v ?? 1) >= EDITOR_VERSION) continue; if (have && !have.ok && (have.tries ?? 0) >= 2) continue;      // tried twice (up to four model calls): a restart does not pay again
             // an older brief's edit is written again once
        const e = await r2.getJSON(`helix/letter/${top.id}.json`).catch(() => null); if (!e) continue;
        const rec = await runEditor({ ...e, id: top.id }, await prevOf(top.id), { tries: have?.tries ?? 0 });
        if (!rec.ok && have?.ok) { await r2.putJSON(editKey(top.id), have).catch(() => {}); eds.delete(top.id); }      // a failed rewrite keeps the good edit
        console.log(`[helix-letter] editor catch-up ${top.id}: ${rec.ok ? 'ok' : rec.error ?? rec.withheld ?? 'too little survived the checks'}${rec.dropped?.length ? `, ${rec.dropped.length} sentences dropped: ${rec.dropped.slice(0, 5).map(d => `[${d.where}] ${d.why}: "${String(d.s ?? '').slice(0, 140)}"`).join(' | ')}` : ''}`);
      }
    } catch (err) { console.warn('[helix-letter] editor catch-up failed:', err.message); }
  }, 90_000).unref?.();
  // THE WEEKLY ISSUE (owner 2026-12-12): built here from the Week in Review's own block and scene texts (deps.helixWeek, planWeek) and the Weekly Editor's checked words,
  // stored and listed like any edition. Called by js/jarvis/helixBroadcast.js when the Weekly Editor has written the week (and by its Saturday tick as a catch-up).
  deps.letterWeekly = async ({ week, ed = null, cookie = '' } = {}) => {
    if (!r2On()) return { ok: false, error: 'R2 not configured' };
    if (!Array.isArray(week) || week.length < 5) return { ok: false, error: 'no week' };
    const sat = new Date(Date.parse(`${week[4]}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
    const blk = deps.helixWeek ? await deps.helixWeek(sat, cookie).catch(() => null) : null;
    if (!blk?.ok) return { ok: false, error: 'no week block' };
    let plan = null; try { plan = planWeek('weekly', blk, { have: () => true, hour: 9, short: false, date: null, look: false }); } catch (err) { plan = null; }      // look:false: the video's "on screen" lines stay out of print
    const items = (plan?.items ?? []).map(it => (typeof it?.text === 'string' ? { ...it, text: capStarts(it.text) } : it));
    const [cot, charts] = await Promise.all([deps.selfJson?.('/api/core/cot').catch(() => null), deps.selfJson?.('/api/core/macro-series/points?keys=hy,ig,us2y,us10y,tips,bei,tp10,vix,dxy,sofr').catch(() => null)]);
    const e = buildWeeklyEdition({ blk, items, ed, sat, label: k => { try { return plainMarket(k) || k; } catch { return k; } }, extras: { cot, charts, facts: blk.core ?? null } });
    if (blk.core) await coreCheck(e, `Helix Letter, the week ${sat} (and its video script)`, blk.core);      // an older week carries no facts of its own and is left as it was
    const v = validEdition(e); if (!v.ok) return v;
    const old = await r2.getJSON(`helix/letter/${v.id}.json`).catch(() => null);
    if (old?.builtAt) e.builtAt = old.builtAt;      // a rebuild keeps its first time (the video hold counts from it)
    await r2.putJSON(`helix/letter/${v.id}.json`, { ...e, id: v.id });
    const idx = (await readForWrite(r2, INDEX_KEY)) ?? { editions: [] };
    const editions = [indexEntry(e), ...(idx.editions ?? []).filter(x => x.id !== v.id)].sort(newestFirst).slice(0, KEEP);
    await r2.putJSON(INDEX_KEY, { v: 1, updatedAt: new Date().toISOString(), editions });
    list = null; eds.delete(v.id);
    console.log(`[helix-letter] weekly issue ${v.id}: ${e.sections.length} chapters, ${e.markets.length} markets, editor ${ed ? 'yes' : 'no'}`);
    return { ok: true, id: v.id };
  };
  // THE WEEK AHEAD ISSUE (owner 2026-12-13: "we should have a helix letter for the look ahead and this video included"): built from the Sunday programme's own
  // block (deps.helixWeekAhead -> js/helixRoutes.js weekAhead) and scene texts (planWeek('weekahead')), dated its Sunday. Called when the Week Ahead video is
  // published (js/jarvis/helixBroadcast.js), so the issue and its video go out together; POST /api/helix/letter/weekahead builds it by hand.
  let aheadRetry = null;
  deps.letterWeekAhead = async ({ sun = null, cookie = '', retry = false } = {}) => {
    if (!r2On()) return { ok: false, error: 'R2 not configured' };
    const day = /^\d{4}-\d{2}-\d{2}$/.test(String(sun ?? '')) ? sun : today();
    const blk = deps.helixWeekAhead ? await deps.helixWeekAhead(day, cookie).catch(() => null) : null;
    if (!blk?.ok) return { ok: false, error: 'no week-ahead block' };
    let plan = null; try { plan = planWeek('weekahead', blk, { have: () => true, hour: 18, short: false, date: null, look: false }); } catch (err) { plan = null; }
    const items = (plan?.items ?? []).map(it => (typeof it?.text === 'string' ? { ...it, text: capStarts(it.text) } : it));
    const [cot, charts] = await Promise.all([deps.selfJson?.('/api/core/cot').catch(() => null), deps.selfJson?.('/api/core/macro-series/points?keys=hy,ig,us2y,us10y,tips,bei,tp10,vix,dxy,sofr').catch(() => null)]);
    const e = buildWeekAheadEdition({ blk, items, sun: day, extras: { cot, charts, facts: blk.core ?? null } });
    await coreCheck(e, `Helix Letter, the week ahead ${day} (and its video script)`, blk.core ?? null);
    const v = validEdition(e); if (!v.ok) return v;
    const old = await r2.getJSON(`helix/letter/${v.id}.json`).catch(() => null);
    if (!e.calendar.length && old?.calendar?.length) { console.warn(`[helix-letter] week-ahead issue ${v.id}: this build had no calendar; the stored issue (${old.calendar.length} releases) is kept`); return { ok: false, error: 'no calendar in this build; the stored issue is kept' }; }
    if (old?.builtAt) e.builtAt = old.builtAt;
    await r2.putJSON(`helix/letter/${v.id}.json`, { ...e, id: v.id });
    const idx = (await readForWrite(r2, INDEX_KEY)) ?? { editions: [] };
    const editions = [indexEntry(e), ...(idx.editions ?? []).filter(x => x.id !== v.id)].sort(newestFirst).slice(0, KEEP);
    await r2.putJSON(INDEX_KEY, { v: 1, updatedAt: new Date().toISOString(), editions });
    list = null; eds.delete(v.id);
    console.log(`[helix-letter] week-ahead issue ${v.id}: ${e.sections.length} chapters, ${e.calendar.length} releases${retry ? ' (rebuild)' : ''}`);
    // 13 Dec 2026: the first build after a deploy came out with no calendar (the calendar fetch was slow, and the empty block is cached 20 minutes). Built again
    // ONCE after the cache has turned over. No model call here: this only re-reads the data.
    if (!e.calendar.length && !retry && !aheadRetry) aheadRetry = setTimeout(() => { aheadRetry = null; deps.letterWeekAhead({ sun: day, cookie, retry: true }).catch(() => {}); }, 22 * 60_000);
    if (aheadRetry?.unref) aheadRetry.unref();
    return { ok: true, id: v.id };
  };
  // THE RELEASE SPECIAL ISSUE (owner 2026-12-13: every video has its issue): built when the special's upload is reported (helixBroadcast broadcast-published), from the
  // same release snapshot the special spoke and the release's scenario row (js/core/releaseScenarios.js). No model call. One issue per special (id by its release key).
  deps.letterSpecial = async ({ releaseKey, video = null, title = null } = {}) => {
    if (!r2On()) return { ok: false, error: 'R2 not configured' };
    const k = encodeURIComponent(String(releaseKey ?? ''));
    const snap = await deps.selfJson?.(`/api/helix/release-snapshot?key=${k}`).catch(() => null);
    if (!snap?.prints && !snap?.lines) return { ok: false, error: snap?.error ?? 'no release snapshot' };
    const lead = (snap.prints ?? [])[0] ?? null, country = SC_COUNTRY[snap.ccy] ?? snap.ccy;
    let sc = null;
    if (lead?.event) {
      const [hist, rel] = await Promise.all([deps.selfJson?.(`/api/release-history?country=${encodeURIComponent(country)}&event=${encodeURIComponent(lead.event)}&n=40`).catch(() => null), deps.selfJson?.('/api/release-layer1').catch(() => null)]);
      const x = { event: lead.event, ccy: snap.ccy, ms: snap.ms, forecast: lead.forecast ?? null, previous: lead.previous ?? lead.prev ?? null, hist: null };
      const book = await loadBook().catch(() => null), also = (snap.prints ?? []).slice(1).map(p => ({ event: p.event }));
      try { sc = CB_RE.test(lead.event) ? cbScenario(x, { history: hist, book }) : dataScenario({ ...x, also }, { relRows: Array.isArray(rel?.rows) ? rel.rows : [], history: hist, book }); } catch { sc = null; }
      if (sc) sc.lines = sc.lines.filter(l => !/^(The forecast is|Economists expect)/.test(l));      // the print itself is on the page already
    }
    const e = buildSpecialEdition({ snap, sc, caveat: SC_CAVEAT, releaseKey, video, title });
    if (!e) return { ok: false, error: 'no special issue (release key?)' };
    await coreCheck(e, `Helix Letter, release special ${e.id}`, null, ['policy-rate']);      // the decision that has just printed is newer than the core's policy rate
    const v = validEdition(e); if (!v.ok) return v;
    await r2.putJSON(`helix/letter/${v.id}.json`, e);
    const idx = (await readForWrite(r2, INDEX_KEY)) ?? { editions: [] };
    const editions = [indexEntry(e), ...(idx.editions ?? []).filter(x => x.id !== v.id)].sort(newestFirst).slice(0, KEEP);
    await r2.putJSON(INDEX_KEY, { v: 1, updatedAt: new Date().toISOString(), editions });
    list = null; eds.delete(v.id);
    console.log(`[helix-letter] special issue ${v.id}: ${e.sections.length} sections, ${e.scenarios?.rows?.length ? 'with' : 'no'} history`);
    return { ok: true, id: v.id };
  };
  // owner login, or the laptop's key (X-Auth-Token = KV_WRITE_SECRET or HELIX_PODCAST_SECRET, closed when unset): the recorder can ask for the issue again
  const laptopKey = tok => [process.env.KV_WRITE_SECRET, process.env.HELIX_PODCAST_SECRET].some(x => String(x ?? '').length >= 12 && pushOk(String(tok ?? ''), String(x), false));      // the same keys as helixBroadcast's ownerToken
  const ownerOrLaptop = (req, res, next) => (laptopKey(req.get('X-Auth-Token')) ? next() : ownerOnly(req, res, next));
  app.post('/api/helix/letter/special', ownerOrLaptop, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try { res.json(await deps.letterSpecial({ releaseKey: req.body?.releaseKey ?? req.query.key ?? null, video: req.body?.video ?? null, title: req.body?.title ?? null })); } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
  app.post('/api/helix/letter/weekahead', ownerOrLaptop, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try { res.json(await deps.letterWeekAhead({ sun: req.body?.sun ?? req.query.sun ?? null, cookie: req.headers.cookie ?? '' })); } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
  deps.letterHas = async id => !!(r2On() && await r2.getJSON(`helix/letter/${id}.json`).catch(() => null));
  const prevOf = async id => { const idx = (await r2.getJSON(INDEX_KEY).catch(() => null)) ?? { editions: [] }; return (idx.editions ?? []).filter(x => DAILY(x) && editionKey(x.id) < editionKey(id)).sort(newestFirst)[0] ?? null; };      // the weekly has its own Editor

  app.post('/api/helix/letter', ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const v = validEdition(req.body); if (!v.ok) return res.status(400).json(v);
      if (!r2On()) return res.json({ ok: false, error: 'R2 not configured' });
      const e = { ...req.body, id: v.id };
      // the one consistency check on the programme's own words (the video script and the paper are the same scene texts)
      if (DAILY(e)) await coreCheck(e, `Helix Letter ${v.id} (and its video script)`);
      // one price snapshot per edition (js/jarvis/helixLetterSnapshot.js, 2026-12-28): the story and the sections were written minutes before the board was read, so the
      // same session move stood at two or three values in one issue. The written figures are brought to the edition's own board; what changed is kept on the issue.
      if (DAILY(e)) { try { const snap = oneSnapshot(e); e.consistency = { ...(e.consistency ?? {}), snapshot: { changed: snap.changed, changes: snap.changes.slice(0, 40) } }; if (snap.changed) console.log(`[helix-letter] ${v.id}: ${snap.changed} session-move figure(s) brought to the edition's own board`); } catch (err) { console.warn('[helix-letter] one snapshot:', err.message); } }
      await r2.putJSON(`helix/letter/${v.id}.json`, e);
      const idx = (await readForWrite(r2, INDEX_KEY)) ?? { editions: [] };
      const editions = [indexEntry(e), ...(idx.editions ?? []).filter(x => x.id !== v.id)].sort(newestFirst).slice(0, KEEP);
      await r2.putJSON(INDEX_KEY, { v: 1, updatedAt: new Date().toISOString(), editions });
      list = null; eds.delete(v.id);
      const mode = await readMode();
      if (mode !== 'off' && r2On() && DAILY(e)) { const prev = editions.filter(x => DAILY(x) && editionKey(x.id) < editionKey(v.id))[0] ?? null; runEditor(e, prev).catch(() => {}); }   // after the reply: the broadcast does not wait for the editor
      res.json({ ok: true, id: v.id, editions: editions.length, editor: mode });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  app.get('/api/helix/letter/editor', ownerOnly, async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ ok: true, mode: await readMode(), calls: calls.day === today() ? calls.n : 0, cap: EDITOR_DAY_CAP, model: typeof deps.callModel === 'function' });
  });
  app.post('/api/helix/letter/editor', ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const mode = String(req.body?.mode ?? ''); if (!MODES.has(mode)) return res.status(400).json({ ok: false, error: 'mode = off | shadow | live' });
    try { await kv.put(EDITOR_KV, JSON.stringify({ mode, at: new Date().toISOString() })); eds.clear(); res.json({ ok: true, mode }); } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
  // READERS PER DAY (owner 2026-12-14): the friends site counts distinct Letter readers per London day (no cookies, no IP kept: a hash
  // with a salt that is replaced every day) and writes { 'YYYY-MM-DD': { readers, opens } } to KV. Owner only; counts, nothing about anyone.
  app.get('/api/helix/letter/visitors', ownerOnly, async (_req, res) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': NOINDEX });
    try {
      const v = kv?.get ? await kv.get('letter_visits_daily') : null;
      const map = (typeof v === 'string' ? JSON.parse(v) : v) || {};
      const days = Object.keys(map).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().map(d => ({ date: d, readers: +map[d]?.readers || 0, opens: +map[d]?.opens || 0 }));
      const last = n => days.slice(-n).reduce((s, x) => s + x.readers, 0);
      res.json({ ok: true, today: days.find(x => x.date === today()) ?? null, days: days.slice(-90), sum7: last(7), sum30: last(30) });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
  const idOk = id => ID_RE.test(id);
  app.get('/api/helix/letter/edit/:id', ownerOnly, async (req, res) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': NOINDEX });
    const id = String(req.params.id ?? ''); if (!idOk(id)) return res.status(400).json({ ok: false, error: 'bad id' });
    if (!r2On()) return res.json({ ok: false, error: 'R2 not configured' });
    const edit = await r2.getJSON(editKey(id)).catch(() => null);
    res.json({ ok: true, id, mode: await readMode(), running: running.has(id), edit });
  });
  app.post('/api/helix/letter/edit/:id', ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const id = String(req.params.id ?? ''); if (!idOk(id)) return res.status(400).json({ ok: false, error: 'bad id' });
    if (!r2On()) return res.json({ ok: false, error: 'R2 not configured' });
    const e = await r2.getJSON(`helix/letter/${id}.json`).catch(() => null); if (!e) return res.status(404).json({ ok: false, error: 'no such edition' });
    const rec = await runEditor({ ...e, id }, await prevOf(id));
    res.json({ ok: !!rec.ok, edit: rec });
  });

  // the programme's video for an edition: uploaded after the paper is written, so matched at read time (archive + the published list, minus hidden)
  const videoOfEdition = async (date, part) => {
    const [arc, hid, pub] = await Promise.all([r2.getJSON(ARCHIVE_KEY).catch(() => null), r2.getJSON(HIDDEN_KEY).catch(() => null), kv?.get ? kv.get(KV_KEY).catch(() => null) : null]);
    return videoFor(mergeVideos(readArchive(arc), publishedVideos(readStore(pub).items)).videos, date, part, new Set(readHidden(hid)), londonDate);
  };
  // HOLD FOR THE VIDEO (owner 2026-12-11: "release the evening edition after the video so it can be included"): the paper is written at the start of the
  // programme and the video is uploaded ~25 minutes later. The newest edition stays off the public list until its video is matched, or HOLD_MAX after it
  // was built (a failed recording never loses the issue). A direct link still opens it.
  const HOLD_MAX = 60 * 60_000, holdOf = part => (part === 'weekly' ? 5 * 3600_000 : part === 'weekahead' ? 3 * 3600_000 : HOLD_MAX);      // the weekly is written from 06:00 Saturday, its video goes up ~09:25
  app.get('/api/helix/letter/public/index', async (_req, res) => {
    res.set({ 'Cache-Control': 'public, max-age=60', 'X-Robots-Tag': NOINDEX });
    try {
      if (!list || Date.now() - list.at > LIST_TTL) {
        const idx = r2On() ? await r2.getJSON(INDEX_KEY).catch(() => null) : null; let editions = (idx?.editions ?? []).slice().sort(newestFirst);      // the stored list may hold the old order
        const top = editions[0], age = top ? Date.now() - Date.parse(top.builtAt ?? '') : Infinity;
        if (top && age >= 0 && age < holdOf(top.part)) { const v = await videoOfEdition(top.date, top.part).catch(() => null); if (!v) editions = editions.slice(1); }
        list = { at: Date.now(), editions };
      }
      res.json({ ok: true, editions: list.editions });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  app.get('/api/helix/letter/public/:id', async (req, res) => {
    res.set({ 'Cache-Control': 'public, max-age=120', 'X-Robots-Tag': NOINDEX });
    const id = String(req.params.id ?? ''); if (!ID_RE.test(id)) return res.status(400).json({ ok: false, error: `id = YYYY-MM-DD-${LETTER_PARTS.join(' | -')}` });
    try {
      const hit = eds.get(id);
      if (hit && Date.now() - hit.at < ED_TTL) return res.json({ ok: true, edition: hit.e });
      const e = r2On() ? await r2.getJSON(`helix/letter/${id}.json`).catch(() => null) : null;
      if (!e) return res.status(404).json({ ok: false, error: 'no such edition' });
      if (!e.video) {      // the video goes up after the paper is written: matched at read time (archive + the published list, minus hidden)
        try { e.video = await videoOfEdition(e.date, e.part); } catch (err) { e.video = null; }
      }
      if (e.part === 'weekly') { if ((await readMode()) !== 'live') delete e.editor; }      // the weekly carries its own Editor's words (built in, already checked)
      else if ((await readMode()) === 'live') {      // the Editor's words go to readers only when the owner switched it live; any field that did not survive keeps the original
        const ed = await r2.getJSON(editKey(id)).catch(() => null);
        e.editor = ed?.ok ? { ...ed.fields, at: ed.at } : null;
      } else delete e.editor;
      if (e.video || Date.now() - Date.parse(e.builtAt ?? '') > holdOf(e.part)) eds.set(id, { at: Date.now(), e });      // no video yet: not cached, so it shows as soon as it is uploaded
      if (eds.size > 20) eds.delete(eds.keys().next().value);
      res.json({ ok: true, edition: e });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
}
