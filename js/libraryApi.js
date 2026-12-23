/**
 * Paper Library server side (plans/PAPER_LIBRARY.md): the handlers behind /api/library/*.
 *
 * Framework-free and injectable: createLibraryApi(deps) returns async handlers that take a plain request
 * ({ query, body, headers }) and return { status, json } or { status, headers, body } (a Buffer, for PDF / MP3).
 * server.js only mounts them behind the login. No model call and no paid API is made here: tagging, search, listen
 * scripts, desk links, read-next and cases are rule-based (js/paperCatalog.js); the MP3 uses a FREE provider only
 * (js/paperTts.js; PAPER_TTS_PROVIDER=none switches it off). No paper text is stored in git; R2 holds PDFs, text,
 * block caches and audio, KV holds one small state document (KV_KEY below).
 *
 * deps: {
 *   kv:{ get(k), getStrict(k), put(k,v) }              r2:{ ok(), getBuffer(k), putBuffer(k,buf,type) }
 *   keys:{ queue, papers }                              KV keys of the reading queue and the read papers
 *   uploadKey(id, ext)                                  R2 key of an upload (js/researchLibrary.js uploadKey)
 *   extractPages(buf)                                   positioned pages (js/paperPages.js, worker thread)
 *   tts:{ getProvider(), makeMp3(chunks, provider, opts) }   js/paperTts.js (mock it in tests)
 *   readFreeSources()                                   (optional) parsed education/papers/free_sources.json; missing or broken = no manifest
 *   mathModel({ system, prompt, maxTokens })            (optional) the capped model call of the equations job (task 'library-math'); absent = the job says no key
 *   figsModel({ system, prompt, maxTokens })            (optional) the capped model call of the figure/table notes job (task 'library-figs'); absent = the job says no key
 *   conceptsModel({ system, prompt, maxTokens })        (optional) the capped model call of the concept-cards job (task 'library-concepts'); absent = the job says no key
 *   conceptFiles:{ readText(path), listFiles(dir, opts) }  (optional) repo text for the concept cards (education, cog, theory-lab); absent = papers only
 *   librarianModel({ system, prompt, maxTokens })       (optional) the capped model call of the librarian (task 'library-librarian'); absent = the librarian falls back to the rule-based context
 *   modelReady()                                        (optional) false when no model key is set
 *   fetchArxiv(id)                                      (optional) arXiv HTML equations (default js/arxivMath.js, polite); tests inject a fake
 *   validateLatex(latex)                                (optional) KaTeX check (default js/libraryMath.js)
 *   readTodoMd()                                        text of education/papers/SSRN_DOWNLOAD_LIST.md
 *   lessonFiles()                                       file names in theory-lab/lessons
 *   cases:{ read() -> { cases }, put(case) }            research cases (server: _rcStore / locked _rcPut)
 *   textFallback(id)                                    uploaded text kept in memory when R2 is not configured (optional)
 *   now(), log }
 */
import { buildBlocks, plainText, conclusion, abstractOf } from './paperText.js';
import { cleanBlocks } from './paperStamps.js';
import { DESK_EVIDENCE } from './deskEvidence.js';
import { citing, paperStatus } from './core/paperStatus.js';
import { cardLine } from './library/summary.js';
import { flatTextToPages } from './paperPages.js';
import { createMath, resolveLatex, mergeLatexIntoBlocks, validateLatex } from './libraryMath.js';
import { createFigs, mergeNotesIntoBlocks } from './libraryFigs.js';
import { createConcepts } from './libraryConcepts.js';
import * as LIX from './libraryIndex.js';
import * as LBR from './libraryLibrarian.js';
import { speechSentences, briefingScript, chunkForTts, estimateSecs, toSentences } from './paperAudio.js';
import {
  joinCatalog, topicCounts, sourceCounts, yearCounts, freeLookup, TOPIC_KEYS, TOPICS, buildIndex, addDoc, search as indexSearch, setDocTags,
  theoryLinks, parseTodoList, heldSsrnIds, readNext, caseFromPaper, caseForPaper,
} from './paperCatalog.js';

export const KV_KEY = 'library_state_v1';
export const MAX_PROGRESS = 3000;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:%@+/-]{0,159}$/;
const isPlain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const reply = (status, json, headers) => ({ status, json, ...(headers ? { headers } : {}) });
const bad = (status, error) => reply(status, { ok: false, error });

// ── HTTP Range (PDF and MP3) ───────────────────────────────────────────────────────────────────────────────────
/** One byte range of `buf`: 200 with Accept-Ranges when no Range header, 206 with Content-Range, 416 when unsatisfiable. */
export function rangeResponse(buf, rangeHeader, contentType, extra = {}) {
  const size = buf.length, base = { 'Content-Type': contentType, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', ...extra };
  const m = typeof rangeHeader === 'string' ? rangeHeader.match(/^bytes=(\d*)-(\d*)$/i) : null;   // a single range only
  if (!m || (m[1] === '' && m[2] === '')) return { status: 200, headers: { ...base, 'Content-Length': String(size) }, body: buf };
  let start, end;
  if (m[1] === '') { const n = Number(m[2]); if (!n) return { status: 416, headers: { ...base, 'Content-Range': `bytes */${size}` }, body: Buffer.alloc(0) }; start = Math.max(0, size - n); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (!(start <= end) || start >= size) return { status: 416, headers: { ...base, 'Content-Range': `bytes */${size}` }, body: Buffer.alloc(0) };
  return { status: 206, headers: { ...base, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) }, body: buf.subarray(start, end + 1) };
}

// ── progress: the Theory Lab's semantics (js/progressSync.js), per paper ───────────────────────────────────────
// Entry { pct 0-100, pos (reader position: a block index), at (ms), done }. Merge = high-water marks, exactly as the Theory
// Lab merges a lesson: pct is the furthest reached, done is never cleared, `at` the latest; pos follows the newer entry.
const num = (v, lo, hi, round = true) => { const n = Number(v); if (!Number.isFinite(n)) return lo; const c = Math.min(hi, Math.max(lo, n)); return round ? Math.round(c) : c; };
const tsOk = (v, fallback) => { const n = Number(v); return Number.isFinite(n) && n > Date.UTC(2020, 0, 1) && n <= Date.now() + 86_400_000 ? Math.round(n) : fallback; };
export function cleanProgressEntry(r, now = Date.now()) {
  return { pct: num(r.pct, 0, 100), pos: num(r.pos, 0, 10_000_000), at: tsOk(r.at, now), done: r.done === true || num(r.pct, 0, 100) >= 100 && r.done !== false };
}
export function mergeProgressEntry(a, b) {
  if (!a) return { ...b }; if (!b) return { ...a };
  const newer = (a.at ?? 0) >= (b.at ?? 0) ? a : b;
  return { pct: Math.max(a.pct || 0, b.pct || 0), pos: newer.pos || 0, at: Math.max(a.at || 0, b.at || 0), done: !!(a.done || b.done) };
}
export function mergeProgress(local, remote) {
  const l = isPlain(local) ? local : {}, r = isPlain(remote) ? remote : {}, out = {};
  for (const id of new Set([...Object.keys(l), ...Object.keys(r)])) out[id] = mergeProgressEntry(isPlain(l[id]) ? l[id] : null, isPlain(r[id]) ? r[id] : null);
  return out;
}
/** Body -> { ok, value: map } for POST { id, pct, pos, done } or a whole-map sync { progress: { [id]: entry } }. */
export function progressFromBody(body, now = Date.now()) {
  if (!isPlain(body)) return { ok: false, error: 'body must be a JSON object' };
  const map = {};
  if (body.progress != null) {
    if (!isPlain(body.progress)) return { ok: false, error: 'progress must be an object' };
    const ids = Object.keys(body.progress); if (ids.length > MAX_PROGRESS) return { ok: false, error: 'too many papers' };
    for (const id of ids) { if (!ID_RE.test(id)) return { ok: false, error: 'bad paper id' }; if (!isPlain(body.progress[id])) return { ok: false, error: 'entry must be an object' }; map[id] = cleanProgressEntry(body.progress[id], now); }
  }
  if (body.id != null) {
    if (typeof body.id !== 'string' || !ID_RE.test(body.id)) return { ok: false, error: 'bad paper id' };
    map[body.id] = mergeProgressEntry(map[body.id] ?? null, cleanProgressEntry({ ...body, at: now }, now));
  }
  if (!Object.keys(map).length) return { ok: false, error: 'send { id, pct, pos, done } or { progress: { id: {...} } }' };
  return { ok: true, value: map };
}

// ── tag overrides ──────────────────────────────────────────────────────────────────────────────────────────────
export function mergeTagOverride(cur, { add = [], remove = [] } = {}) {
  const keys = a => (Array.isArray(a) ? a : []).filter(k => TOPIC_KEYS.includes(k));
  const A = new Set(cur?.add ?? []), R = new Set(cur?.remove ?? []);
  for (const k of keys(add)) { A.add(k); R.delete(k); }
  for (const k of keys(remove)) { R.add(k); A.delete(k); }
  return { add: [...A], remove: [...R] };
}

// ── the factory ────────────────────────────────────────────────────────────────────────────────────────────────
/** "Does it still work?" (js/core/paperStatus.js) from the Evidence Book entries that name the paper. A fault leaves the section out, never the paper. */
const stillOf = p => { try { return paperStatus(p, citing(p, DESK_EVIDENCE)); } catch { return null; } };
export function createLibraryApi(deps) {
  const { kv, r2, keys, uploadKey, extractPages, tts, readTodoMd, readFreeSources, lessonFiles, cases } = deps;
  let freeMap = null;   // lazily loaded, fail-safe
  const freeSources = async () => { if (!freeMap) { try { freeMap = freeLookup(await readFreeSources?.()); } catch (e) { log.warn?.(`[library] free_sources: ${e.message}`); freeMap = new Map(); } } return freeMap; };
  const now = deps.now ?? (() => Date.now()), log = deps.log ?? console;
  const jget = async (k, d) => { const raw = await kv.get(k); if (!raw) return d; try { return JSON.parse(raw); } catch { return d; } };

  // state document (progress, tag overrides, audio job state), writes serialised
  let chain = Promise.resolve();
  const locked = fn => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };
  const readState = async () => { const raw = await kv.getStrict(KV_KEY); let s = null; try { s = raw ? JSON.parse(raw) : null; } catch { s = null; } return { v: 1, progress: {}, tags: {}, audio: {}, ...(isPlain(s) ? s : {}) }; };
  const mutate = fn => locked(async () => { const s = await readState(); const out = await fn(s); await kv.put(KV_KEY, JSON.stringify(s)); return out; });

  // caches: blocks (memory + R2), search index, catalog
  const blocksMem = new Map(), inflight = new Map(), BLOCKS_MEM_MAX = 8;
  const blocksKey = id => uploadKey(id, 'blocks.json');
  const audioKey = id => uploadKey(id, 'briefing.mp3').replace('research/papers/', 'research/audio/');
  const audioMem = new Map();   // when R2 is not configured (lost on restart)
  const jobs = new Map();       // id -> { startedAt }
  let catalogCache = null, firstTexts = new Map(), index = null, indexDocs = new Set(), indexBuilding = null;

  async function loadQueue() { return (await jget(keys.queue, { items: [] })).items ?? []; }
  async function loadPapers() { const p = await jget(keys.papers, []); return Array.isArray(p) ? p : []; }

  async function textOf(id) {
    try { const b = r2.ok() ? await r2.getBuffer(uploadKey(id, 'txt')) : null; if (b) return b.toString('utf8'); } catch { /* fall through */ }
    return deps.textFallback?.(id) ?? null;
  }

  async function buildCatalog(gen) {
    const [papers, queueItems, st] = await Promise.all([loadPapers(), loadQueue(), readState()]);
    const have = new Set(papers.map(p => p.id));
    const uploads = {};
    for (const it of queueItems) {
      if (!it?.upload) continue;
      const u = { chars: it.upload.chars ?? null, hasPdf: !!it.upload.stored && it.upload.stored !== 'memory', sha: it.upload.sha };
      const readNoYear = have.has(it.id) && !papers.find(x => x.id === it.id)?.year;   // a read paper without a year gets its head too
      if (!have.has(it.id) || readNoYear) {   // an unread upload: its first text gives it a title, tags and a year (head cached per id)
        if (!firstTexts.has(it.id)) { const t = await textOf(it.id).catch(() => null); firstTexts.set(it.id, t ? t.slice(0, 6000) : ''); }
        u.firstText = firstTexts.get(it.id);
      }
      uploads[it.id] = u;
    }
    for (const p of papers) if (p.uploaded) uploads[p.id] = { ...(uploads[p.id] ?? {}), chars: p.uploaded.chars ?? null, hasPdf: p.uploaded.stored === 'r2', sha: p.uploaded.sha };
    const list = joinCatalog({ freeSources: await freeSources(), papers, queueItems, uploads, tagOverrides: st.tags, progress: st.progress, audio: st.audio, now: now() });
    const built = { at: now(), list, papers, queueItems, state: st, byId: new Map(list.map(p => [p.id, p])) };
    if (gen === catalogGen) catalogCache = built;   // a drop while building makes this result one-shot, never cached
    return built;
  }
  // concurrent first loads share ONE in-flight build (fresh or not); a drop starts a new generation so stale builds are not reused
  let catalogBuilding = null, catalogGen = 0;
  // Stale-while-revalidate: the list view is the slow first screen (the 650-paper document comes from KV). Within 30 s the cached catalog is used; up to
  // 10 minutes old it is still served at once while ONE rebuild runs behind it; only a cold start or `fresh` waits. Every write (progress, tags,
  // uploads) calls dropCatalog(), so the owner's own actions show immediately.
  let catalogRefreshing = false;
  async function catalog({ fresh = false } = {}) {
    if (!fresh && catalogCache) {
      const age = now() - catalogCache.at;
      if (age < 30_000) return catalogCache;
      if (age < 600_000) {
        if (!catalogRefreshing && !catalogBuilding) { catalogRefreshing = true; buildCatalog(catalogGen).catch(() => {}).finally(() => { catalogRefreshing = false; }); }
        return catalogCache;
      }
    }
    if (catalogBuilding) return catalogBuilding;
    const gen = catalogGen;
    const job = buildCatalog(gen).finally(() => { if (catalogBuilding === job) catalogBuilding = null; });
    catalogBuilding = job;
    return job;
  }
  const dropCatalog = () => { catalogCache = null; catalogGen++; catalogBuilding = null; };
  /** The list view of a paper: card fields plus a one-line `card` text; the heavy notes / desk / abstract / theory stay in the detail. */
  const listView = p => {
    const { notes, abstract, desk, theory, ...light } = p;
    const line = cardLine(p), n = notes && typeof notes === 'object' ? notes : null;
    return { ...light, card: line.text, cardMuted: !!line.muted, read: !!(n && (n.claim || n.mechanism || n.method)) };
  };
  const theoryOf = p => theoryLinks(p.tags, lessonFiles?.() ?? null);

  // ── equations as maths (js/libraryMath.js): validation is memoised, the arXiv record of a paper comes from what the catalog knows ──
  const valMemo = new Map(), validateRaw = deps.validateLatex ?? validateLatex;
  const validateCached = async s => { if (valMemo.has(s)) return valMemo.get(s); const v = await validateRaw(s); valMemo.set(s, v); if (valMemo.size > 4000) valMemo.delete(valMemo.keys().next().value); return v; };
  const arxivRecOf = (p, cat) => ({ arxiv: p.arxiv, doi: p.doi, url: p.url, uploadName: cat?.queueItems?.find(q => q.id === p.id)?.upload?.name });
  const math = createMath({
    kv, r2, uploadKey, now, log, validate: validateCached, mathModel: deps.mathModel, modelReady: deps.modelReady, fetchArxiv: deps.fetchArxiv,
    papers: async () => { const cat = await catalog(); return cat.list.map(p => ({ id: p.id, hasPdf: p.hasPdf, hasText: p.hasText, read: !!(p.notes && (p.notes.claim || p.notes.mechanism || p.notes.method)), arxivRec: arxivRecOf(p, cat) })); },
    getBlocks: id => getBlocks(id, true),
  });

  // ── figure and table notes (js/libraryFigs.js): DeepSeek from the paper's text only, capped in KV (library_figs_v1) ──
  const figs = createFigs({
    kv, r2, uploadKey, now, log, figsModel: deps.figsModel, modelReady: deps.modelReady,
    papers: async () => { const cat = await catalog(); return cat.list.map(p => ({ id: p.id, hasPdf: p.hasPdf, hasText: p.hasText, read: !!(p.notes && (p.notes.claim || p.notes.mechanism || p.notes.method)), title: p.title, abstract: p.abstract })); },
    getBlocks: id => getBlocks(id, true),
  });
  // ── concept cards (js/libraryConcepts.js): DeepSeek from the library digests and repo text only, capped in KV (library_concepts_v1); cards in R2, private ──
  const concepts = createConcepts({
    kv, r2, now, log, conceptsModel: deps.conceptsModel, modelReady: deps.modelReady,
    readText: deps.conceptFiles?.readText, listFiles: deps.conceptFiles?.listFiles,
    digests: async () => { const cat = await catalog(); return cat.list.map(p => ({ id: p.id, title: p.title, text: LIX.digest(p, { maxChars: 900 }) })); },
  });
  /** Blocks with the stored figure/table notes merged in; any failure returns the blocks as they were. */
  async function withFigNotes(id, blocks) {
    if (!blocks?.some(b => b.type === 'fig' || b.type === 'table')) return blocks;
    try { return mergeNotesIntoBlocks(blocks, await figs.fileOf(id)); } catch (e) { log.warn?.(`[library] figs ${id}: ${e.message}`); return blocks; }
  }

  // ── blocks: R2 cache, built in the worker thread on first open ──
  async function getBlocks(id, paperHasPdf) {
    if (blocksMem.has(id)) return blocksMem.get(id);
    if (inflight.has(id)) return inflight.get(id);
    const job = (async () => {
      if (r2.ok()) {
        const c = await r2.getBuffer(blocksKey(id)).catch(() => null);
        if (c) { try { const j = JSON.parse(c.toString('utf8')); if (j?.v === 5 && Array.isArray(j.blocks)) return j; /* v3: equation blocks carry their positioned items (src) for the LaTeX layers; v4: figure blocks include their graphic (gfx), tables detected by numeric columns, footnote markers cut out (foot blocks); v5: table blocks keep their cell rows (cells) and figure blocks the text inside the graphic (inText) for the figure notes, js/libraryFigs.js */ } catch { /* rebuild */ } }
      }
      let pages = null, source = 'flat';
      if (r2.ok() && paperHasPdf !== false) {
        const pdf = await r2.getBuffer(uploadKey(id, 'pdf')).catch(() => null);
        if (pdf) { try { const ex = await extractPages(pdf); if (ex?.pages?.length) { pages = ex.pages; source = 'pdf'; } } catch (e) { log.warn?.(`[library] extractPages ${id}: ${e.message}`); } }
      }
      if (!pages) { const t = await textOf(id); if (!t) return null; pages = flatTextToPages(t).pages; }
      const built = buildBlocks(pages);
      const doc = { v: 5, source, pages: pages.length, pageSize: built.pageSize, blocks: built.blocks };
      if (r2.ok() && built.blocks.length) await r2.putBuffer(blocksKey(id), Buffer.from(JSON.stringify(doc)), 'application/json').catch(e => log.warn?.(`[library] cache blocks ${id}: ${e.message}`));
      return doc;
    })();
    inflight.set(id, job);
    try {
      const doc = await job;
      if (doc) doc.blocks = cleanBlocks(doc.blocks);   // cached blocks built before stamp stripping
      if (doc) { blocksMem.set(id, doc); if (blocksMem.size > BLOCKS_MEM_MAX) blocksMem.delete(blocksMem.keys().next().value); if (index) addToIndex(doc, id); }
      return doc;
    } finally { inflight.delete(id); }
  }

  // ── search index: built lazily on the first search, from the .txt (no worker); block caches refine it ──
  function addToIndex(doc, id) {
    const p = catalogCache?.byId.get(id); if (!p || !index) return;
    addDoc(index, { id, title: p.title, abstract: p.abstract, text: plainText(doc.blocks), tags: p.tags.map(t => t.key) }); indexDocs.add(id);
  }
  async function ensureIndex() {
    if (index) return index;
    indexBuilding ??= (async () => {
      const cat = await catalog(), ix = buildIndex([]);
      for (const p of cat.list) {
        let body = blocksMem.get(p.id) ? plainText(blocksMem.get(p.id).blocks) : '';
        if (!body && p.hasText) body = await textOf(p.id).catch(() => '') ?? '';
        const nt = p.notes ? Object.values(p.notes).filter(v => typeof v === 'string').join('\n') : '';
        const text = [p.abstract, nt, body].filter(Boolean).join('\n\n');
        if (!text && !p.title) continue;
        addDoc(ix, { id: p.id, title: p.title, abstract: p.abstract, text, tags: p.tags.map(t => t.key) }); indexDocs.add(p.id);
      }
      index = ix; return ix;
    })().finally(() => { indexBuilding = null; });
    return indexBuilding;
  }

  // ── handlers ──────────────────────────────────────────────────────────────────────────────────────────────
  const H = {};

  /** Fills the catalog and the search index in the background (server start and every few minutes), so the first screen after a login is not a cold build. Never throws. */
  H.warm = async () => { try { await catalog(); } catch { /* the next request builds it */ } try { await libIndex(); } catch { /* ditto */ } };

  H.papers = async () => {
    const cat = await catalog();
    const papers = cat.list.map(listView);   // card fields only: notes, desk, abstract and theory come with GET /paper?id=
    const fullText = papers.filter(p => p.hasText).length;
    return reply(200, { ok: true, papers, topics: topicCounts(papers), sources: sourceCounts(papers), years: yearCounts(papers, now()), totals: { all: papers.length, fullText, abstractOnly: papers.length - fullText } });
  };

  H.paper = async ({ query }) => {
    const id = String(query?.id ?? ''); const cat = await catalog(); const p = cat.byId.get(id);
    if (!p) return bad(404, 'unknown paper');
    let doc = null; try { doc = p.hasText || p.hasPdf ? await getBlocks(id, p.hasPdf) : null; } catch (e) { log.warn?.(`[library] blocks ${id}: ${e.message}`); }
    let blocks = doc?.blocks ?? null;
    if (blocks?.some(b => b.type === 'eq')) {   // equations as maths: arXiv's LaTeX, the model's, or the rule-based one, best first; the crop always stays
      try {
        const file = await math.fileOf(id);
        blocks = mergeLatexIntoBlocks(blocks, await resolveLatex(blocks, file, { validate: validateCached }));
        if (!file.arxiv) math.syncArxiv(id, arxivRecOf(p, cat), doc.blocks).catch(() => {});   // free, one polite request per paper, in the background: the next open has it
      } catch (e) { log.warn?.(`[library] math ${id}: ${e.message}`); blocks = blocks.map(({ src, ...b }) => b); }
    }
    blocks = await withFigNotes(id, blocks);
    return reply(200, { ok: true, paper: { ...p, pages: doc?.pages ?? p.pages, theory: theoryOf(p), still: stillOf(p) }, blocks, pageSize: doc?.pageSize ?? {}, pages: doc?.pages ?? p.pages ?? null });
  };

  H.search = async ({ query }) => {
    const q = String(query?.q ?? '').trim().slice(0, 200); if (!q) return reply(200, { ok: true, hits: [], total: 0 });
    const tags = String(query?.tags ?? '').split(',').map(s => s.trim()).filter(k => TOPIC_KEYS.includes(k));
    const sources = String(query?.sources ?? '').split(',').map(s => s.trim()).filter(k => /^[a-z0-9-]{1,60}$/.test(k));
    const years = String(query?.years ?? '').split(',').map(s => s.trim()).filter(k => /^(?:\d{4}|d\d{4}|earlier|unknown)$/.test(k));
    const limit = Math.min(100, Math.max(1, Number(query?.limit) || 40));
    const ix = await ensureIndex(); const cat = await catalog();
    for (const p of cat.list) setDocTags(ix, p.id, p.tags);   // manual tag changes apply without re-indexing
    const r = indexSearch(ix, q, { tags, limit: sources.length || years.length ? 100 : limit });   // source and year filters apply after ranking, so rank deeper first
    const hits = [];
    for (const h of r.hits) {
      const cp = cat.byId.get(h.id);
      if ((sources.length && !sources.includes(cp?.source?.key)) || (years.length && !years.includes(cp?.yearKey)) || hits.length >= limit) continue;
      const doc = blocksMem.get(h.id) ?? null;   // only cached blocks resolve a snippet to a block (never builds one here)
      const locate = text => { if (!doc) return null; const probe = String(text).replace(/\s+/g, ' ').slice(0, 40); const b = doc.blocks.find(x => x.text && x.text.replace(/\s+/g, ' ').includes(probe)); return b ? b.i : null; };
      hits.push({ id: h.id, score: h.score, title: h.title, snippets: h.snippets.map(s => ({ block: locate(s.text), text: s.text, marks: s.marks })) });
    }
    return reply(200, { ok: true, hits, total: r.total, mode: r.mode });
  };

  H.pdf = async ({ query, headers }) => {
    const id = String(query?.id ?? ''); if (!ID_RE.test(id)) return bad(400, 'bad id');
    const cat = await catalog(); const p = cat.byId.get(id); if (!p?.hasPdf || !r2.ok()) return bad(404, 'no PDF');
    const buf = await r2.getBuffer(uploadKey(id, 'pdf')); if (!buf) return bad(404, 'no PDF');
    return rangeResponse(buf, headers?.range, 'application/pdf', { 'Content-Disposition': 'inline; filename="paper.pdf"' });
  };

  H.progressGet = async () => { const s = await readState(); return reply(200, { ok: true, progress: s.progress, data: s.progress }); };
  H.progressPost = async ({ body }) => {
    const v = progressFromBody(body, now()); if (!v.ok) return bad(400, v.error);
    const out = await mutate(async s => {
      const merged = mergeProgress(v.value, s.progress);   // like the Theory Lab PUT: merge, never overwrite
      if (Object.keys(merged).length > MAX_PROGRESS) return null;
      const changed = JSON.stringify(merged) !== JSON.stringify(s.progress);
      s.progress = merged; return { merged, changed };
    });
    if (!out) return bad(400, 'too many papers');
    dropCatalog();
    return reply(200, { ok: true, progress: out.merged, data: out.merged, changed: out.changed });
  };

  H.tagsPost = async ({ body }) => {
    const id = String(body?.id ?? ''); const cat = await catalog(); if (!cat.byId.has(id)) return bad(404, 'unknown paper');
    if (!isPlain(body)) return bad(400, 'bad body');
    await mutate(async s => { s.tags[id] = mergeTagOverride(s.tags[id], body); if (!s.tags[id].add.length && !s.tags[id].remove.length) delete s.tags[id]; });
    dropCatalog(); const p = (await catalog()).byId.get(id);
    return reply(200, { ok: true, id, tags: p.tags });
  };

  H.casePost = async ({ body }) => {
    const id = String(body?.id ?? ''); const cat = await catalog(); const p = cat.byId.get(id); if (!p) return bad(404, 'unknown paper');
    const store = await cases.read(), had = caseForPaper(store.cases ?? store, id);
    if (had) return reply(200, { ok: true, caseId: had.id, existed: true });
    const c = caseFromPaper(p, { now: new Date(now()).toISOString() });   // no model call: nothing is spent until the owner writes
    await cases.put(c);
    return reply(200, { ok: true, caseId: c.id, existed: false });
  };

  H.todo = async () => {
    let md = ''; try { md = (await readTodoMd()) ?? ''; } catch { /* no list */ }
    const [papers, queueItems] = await Promise.all([loadPapers(), loadQueue()]);
    const items = parseTodoList(md, heldSsrnIds(papers, queueItems)).map(i => ({ id: i.id, title: i.title, year: i.year, part: i.part, url: i.url, held: i.held, section: i.section }));
    return reply(200, { ok: true, items });
  };

  H.readNext = async () => {
    const cat = await catalog(); let list = [];
    try { const s = await cases.read(); list = s.cases ?? s ?? []; } catch { /* no cases */ }
    const r = readNext({ papers: cat.list, cases: list });
    return reply(200, { ok: true, ids: r.ids, why: r.why });
  };

  // the listen script. sentences: string[]; blocks: the source block index of each sentence (null in briefings), for highlighting.
  async function scriptFor(p, mode) {
    let doc = null; if (p.hasText || p.hasPdf) { try { doc = await getBlocks(p.id, p.hasPdf); } catch { doc = null; } }
    const blocks = doc?.blocks ? await withFigNotes(p.id, doc.blocks) : null;
    if (mode === 'briefing') {
      const abs = p.abstract || (blocks ? abstractOf(blocks) : '');
      const b = briefingScript({ title: p.title, year: p.year, abstract: abs, notes: p.notes }, blocks, blocks ? conclusion(blocks) : []);
      return { title: p.title, sentences: b.sentences, blocks: null, secs: b.secs, source: b.source };
    }
    if (blocks?.length) { const s = speechSentences(blocks); return { title: p.title, sentences: s.map(x => x.text), blocks: s.map(x => x.block), secs: estimateSecs(s.map(x => x.text)) }; }
    const fallback = [p.abstract, p.notes ? Object.values(p.notes).filter(v => typeof v === 'string').join('. ') : ''].filter(Boolean).join('\n\n');
    const sents = toSentences(fallback); return { title: p.title, sentences: sents, blocks: null, secs: estimateSecs(sents), abstractOnly: true };
  }
  H.listen = async ({ query }) => {
    const id = String(query?.id ?? ''), mode = query?.mode === 'full' ? 'full' : 'briefing';
    const p = (await catalog()).byId.get(id); if (!p) return bad(404, 'unknown paper');
    const s = await scriptFor(p, mode);
    return reply(200, { ok: true, mode, sentences: s.sentences, blocks: s.blocks, title: s.title, secs: s.secs });
  };

  // MP3 briefing: a background job; free provider only; audio in R2, state in KV
  const setAudio = (id, patch) => mutate(async s => { s.audio[id] = { briefing: { ...(s.audio[id]?.briefing ?? {}), ...patch } }; }).then(dropCatalog);
  async function runAudioJob(p, provider) {
    try {
      const s = await scriptFor(p, 'briefing');
      const chunks = chunkForTts(s.sentences);
      const mp3 = await tts.makeMp3(chunks, provider, { onProgress: () => {} });
      if (r2.ok()) await r2.putBuffer(audioKey(p.id), mp3, 'audio/mpeg'); else { audioMem.set(p.id, mp3); if (audioMem.size > 5) audioMem.delete(audioMem.keys().next().value); }
      await setAudio(p.id, { status: 'ready', secs: s.secs, error: null, bytes: mp3.length, at: now() });
    } catch (e) { await setAudio(p.id, { status: 'error', error: String(e?.message ?? e).slice(0, 240), at: now() }).catch(() => {}); }
    finally { jobs.delete(p.id); }
  }
  H.audioPost = async ({ body }) => {
    const id = String(body?.id ?? ''), mode = body?.mode ?? 'briefing';
    if (mode !== 'briefing') return bad(400, 'only the briefing can be made as MP3');
    const p = (await catalog()).byId.get(id); if (!p) return bad(404, 'unknown paper');
    const provider = tts.getProvider();
    if (!provider || provider.disabled) return bad(503, 'MP3 creation is switched off (PAPER_TTS_PROVIDER=none). The browser voice still works.');
    if (provider.free !== true) return bad(503, 'only a free voice provider may be used');
    if (jobs.has(id)) return reply(200, { ok: true, job: { id, status: 'working', startedAt: jobs.get(id).startedAt } });
    jobs.set(id, { startedAt: now() });
    await setAudio(id, { status: 'working', secs: null, error: null, at: now() });
    runAudioJob(p, provider);   // background: not awaited
    return reply(202, { ok: true, job: { id, status: 'working', startedAt: jobs.get(id)?.startedAt ?? now() } });
  };
  H.audioGet = async ({ query, headers }) => {
    const id = String(query?.id ?? ''); if (!ID_RE.test(id)) return bad(400, 'bad id');
    const st = (await readState()).audio[id]?.briefing;
    if (query?.status === '1' || query?.status === 'true') return reply(200, { ok: true, briefing: st ?? { status: 'none' } });
    if (st?.status !== 'ready') return bad(404, 'no audio');
    const buf = r2.ok() ? await r2.getBuffer(audioKey(id)).catch(() => null) : audioMem.get(id);
    if (!buf) return bad(404, 'no audio');
    return rangeResponse(buf, headers?.range, 'audio/mpeg');
  };

  /** A job that was 'working' when the server restarted will never finish: report it as an error instead of spinning forever. */
  H.reapStaleAudio = () => mutate(async s => { for (const [id, a] of Object.entries(s.audio)) if (a.briefing?.status === 'working' && !jobs.has(id) && now() - (a.briefing.at ?? 0) > 60_000) a.briefing = { ...a.briefing, status: 'error', error: 'interrupted by a restart; try again' }; });

  // ── the index (js/libraryIndex.js): one compact row per paper + retrieval vectors, cached in memory and in R2 research/papers/_index.json ──
  // Rebuilt when the catalog's content signature changes (notes, tags, desk links, titles), never on every request. No model call.
  const INDEX_R2 = uploadKey('_index', 'json');
  let ixMem = null, ixBuilding = null, ixCat = null;
  async function libIndex() {
    const cat = await catalog();
    if (ixMem && ixCat === cat) return ixMem;   // same catalog build: nothing to hash
    const cited = new Map(cat.papers.map(r => [r.id, r.citedBy])), list = cat.list.map(p => ({ ...p, citedBy: cited.get(p.id) })), sig = LIX.catalogSig(list);
    if (ixMem && ixMem.sig === sig) { ixCat = cat; return ixMem; }
    if (ixBuilding?.sig === sig) return ixBuilding.job;
    const job = (async () => {
      if (r2.ok()) { const c = await r2.getBuffer(INDEX_R2).catch(() => null); if (c) { try { const j = JSON.parse(c.toString('utf8')); if (LIX.validIndex(j, sig)) { ixCat = cat; return (ixMem = j); } } catch { /* rebuild */ } } }
      const ix = LIX.buildIndex(list, { at: new Date(now()).toISOString() });
      ixMem = ix; ixCat = cat;
      if (r2.ok()) await r2.putBuffer(INDEX_R2, Buffer.from(JSON.stringify(ix)), 'application/json').catch(e => log.warn?.(`[library] cache index: ${e.message}`));
      return ix;
    })().finally(() => { if (ixBuilding?.job === job) ixBuilding = null; });
    ixBuilding = { sig, job };
    return job;
  }
  const listOf = v => String(v ?? '').split(',').map(s => s.trim()).filter(Boolean);
  const topicKeys = v => listOf(v).filter(k => TOPIC_KEYS.includes(k));
  const srcKeys = v => listOf(v).filter(k => /^[a-z0-9-]{1,60}$/.test(k));
  const yearKeys = v => listOf(v).filter(k => /^(?:\d{4}|\d{4}-\d{4}|\d{4}-|-\d{4}|unknown)$/.test(k));
  /** Figure / table notes for a few papers (one small R2 read each; a failure just leaves them out). */
  async function figNotesFor(ids) {
    const out = {};
    await Promise.all(ids.map(async id => { try { const f = await figs.fileOf(id); if (f?.notes && Object.keys(f.notes).length) out[id] = f.notes; } catch { /* none */ } }));
    return out;
  }
  /** The context block for a prompt: { text, ids, rows } (no model call). Used by the researchers when LIBRARY_CONTEXT=1 and by the preview route. */
  H.contextFor = async (query, opts = {}) => {
    const ix = await libIndex(), cat = await catalog();
    const rows = LIX.search(ix, query, { n: opts.n ?? 6, topics: opts.topics, sources: opts.sources, years: opts.years, requireNotes: opts.requireNotes, minScore: opts.minScore ?? 0.6 });
    const figNotes = await figNotesFor(rows.map(r => r.id));
    return { ...LIX.buildContext(query, ix, cat.byId, { ...opts, rows, figNotes }), query: String(query ?? '').slice(0, 300) };
  };

  // ── the librarian (js/libraryLibrarian.js): scan the index with keyword queries, ONE small model call picks, then the picked digests. Hard cap in KV library_librarian_v1. ──
  const librarianBudget = LBR.createBudget({ kv, now });
  /** Runs the librarian on a question: the LBR.runLibrarian result (ok:false + reason when it cannot run). Counts toward the cap when it calls the model. */
  H.librarian = async (question, opts = {}) => {
    const ix = await libIndex(), cat = await catalog();
    return LBR.runLibrarian({ question, ix, papers: cat.byId, figNotesFor: figNotesFor, model: deps.librarianModel, budget: librarianBudget, modelReady: deps.modelReady ?? (() => true), maxPicks: opts.maxPicks });
  };
  H.librarianStatus = () => librarianBudget.status();
  /**
   * The context for a research round when LIBRARY_CONTEXT=1: the librarian's picks, or, when it cannot run (no key, bad JSON, timeout, cap),
   * the rule-based contextFor. { text, ids, rows, title?, librarian:{queries, picked, none, calls, fallback?} } or null. Never throws.
   */
  H.roundContext = async query => {
    if (!String(query ?? '').trim()) return null;
    let lib; try { lib = await H.librarian(query); } catch (e) { lib = { ok: false, reason: `librarian error: ${e.message}`, queries: [], calls: 0 }; }
    if (lib.ok) return { text: lib.text, ids: lib.ids, rows: lib.rows, title: lib.title, query: String(query).slice(0, 300), librarian: LBR.librarianRecord(lib) };
    log.warn?.(`[library] librarian fell back to the rule-based context: ${lib.reason}`);
    const c = await H.contextFor(query);
    return c?.text ? { ...c, librarian: LBR.librarianRecord(lib, lib.reason) } : null;
  };

  H.index = async () => {
    const ix = await libIndex();
    return reply(200, { ok: true, ...LIX.publicIndex(ix) });
  };

  H.find = async ({ query }) => {
    const q = String(query?.q ?? '').trim().slice(0, 300);
    if (!q) return reply(200, { ok: true, q: '', hits: [], total: 0 });
    const n = Math.min(40, Math.max(1, Number(query?.n) || 8)), want = query?.digest === '1' || query?.digest === 'true';
    const ix = await libIndex();
    const hits = LIX.search(ix, q, { n, topics: topicKeys(query?.topics), sources: srcKeys(query?.sources), years: yearKeys(query?.years), requireNotes: query?.notes === '1' || query?.notes === 'true' });
    const out = { ok: true, q, hits, total: hits.length };
    if (want && hits.length) {
      const cat = await catalog(), fn = await figNotesFor(hits.map(h => h.id));
      out.digests = Object.fromEntries(hits.map(h => [h.id, cat.byId.get(h.id) ? LIX.digest(cat.byId.get(h.id), { figNotes: fn[h.id] ?? null }) : null]));
    }
    return reply(200, out);
  };

  /** Review tab: the cards with the owner's marks (GET /api/library/concepts) and a mark on one card (POST /api/library/concepts/review). No model call. */
  H.conceptsCards = async () => reply(200, await concepts.cards());
  H.conceptsReview = async ({ body }) => { const r = await concepts.review(body?.id, body?.status, body?.note); return reply(r.status ?? 200, r); };
  H.concepts = concepts;   // GET/POST /api/research-pod/concepts, GET .../concepts/cards
  H.figs = figs;   // GET/POST /api/research-pod/figs
  H.math = math;   // GET/POST /api/research-pod/math (server.js mounts it like the reading backlog)
  H._test = { libIndex, dropIndex: () => { ixMem = null; ixCat = null; }, catalog, getBlocks, readState, dropCatalog, jobsActive: () => [...jobs.keys()] };
  return H;
}
