// js/multiverseRoutes.js: the I/O half of the Multiverse live cloud (logic: js/core/multiverse.js, pure).
// Design: plans/MULTIVERSE_ENGINE.md. Prereg Q5 (the forward record): forge/MULTIVERSE_ENGINE_PREREG.md.
//
// GET /api/multiverse/cloud?inst=EURUSD[&at=28][&levels=1.08,1.09][&clock=1][&paths=160]
//      the rest of today's London session for one market: price bands per 15-minute slot, the 22:00 close and remaining
//      range quantiles, touch odds for the levels, sample paths for drawing. `at` = the cloud as it stood after that many
//      completed slots today (28 = 07:00): deterministic, so the evening replay re-draws the morning's cloud exactly.
// GET /api/multiverse/score[?date=]   the forward record: snapshots at 07:00, 12:00, 15:00 London scored after 22:00
// GET /api/multiverse/scorecard      the prereg's checks Q1-Q5 in one reply (research outputs + the forward record)
// GET /api/multiverse/status          which libraries are on R2, what is cached, the last snapshot and score runs
//
// Data: the day libraries the laptop uploads to R2 multiverse/lib15/<INST>.json (scripts/multiverse-engine/upload_library.py);
// today's bars from the desk's own 15-minute OANDA feed (getBars, the same call and cache as /api/desk-bars); the week
// calendar for the tag. With getHistory (server.js: OANDA 15-minute history) the server builds a library itself for each market in
// buildInsts, one per 5-minute tick, and refreshes it weekly; a laptop upload is never overwritten and replaces it.
// MULTIVERSE_LOCAL_DIR (optional, for running a local copy) reads <dir>/<INST>.json or <INST>_dev.json instead of R2.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from './core/multiverse.js';
import * as MS from './core/marketStats.js';
import { usMarketDays } from './marketCalendars.js';
// buildTree/forkWalk are pure (js/terminal/riverTree.js header): no canvas, no DOM, no clock. The TREE IS BUILT HERE
// rather than only in the browser so the junction base rates are a core read, not a calculation repeated by a reader
// (CLAUDE.md: one true analysis). The view draws its own tree with the same params and joins these by slot.
import { buildTree, forkWalk } from './terminal/riverTree.js';

const PFX = 'multiverse';
const LIB_MAX = 8;                                   // libraries held in memory (about 3 MB each for six years); the book reads its legs one at a time
const CHECKPOINTS = [28, 48, 60];                    // 07:00, 12:00, 15:00 London
const SERVER_SOURCE = 'oanda-m15-server';             // a library the server built itself (buildLib); a laptop upload replaces it
const MIN_DAYS = 250, REBUILD_DAYS = 7, WEEKEND_AT = 28;   // weekends replay the last session from 07:00
const BOOK_NOTE = 'The open swing-book trades run through the same past London sessions together, so their real co-movement on each day is kept. ' +
  'Beside it, the same trades drawn independently: the gap is what the legs moving together does to the book. Symmetric by design (how wide, never which way). ' +
  'Being scored every evening; not yet shown to be calibrated.';
const daysBetween = (a, b) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400e3;
const WD = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

export function mountMultiverse(app, { r2Get, r2Put, getBars, getEvents = async () => [], now = () => Date.now(), log = console,
  localDir = process.env.MULTIVERSE_LOCAL_DIR || null, getHistory = null, buildInsts = [], getBook = null, getOutlook = null,
  getMarketStats = null,        // async (inst) -> { env, table }: the core market-stats envelope (today's ADR scale) and its base-rate table

  resultsDir = fileURLToPath(new URL('../analysis/output/multiverse-engine/', import.meta.url)) } = {}) {
  const libs = new Map();                            // inst -> { at, lib } (LRU by insertion order)
  const outCache = new Map();
  let index = null, indexAt = 0;
  const runs = { snap: null, score: null, builds: [], errors: [] };
  const noteErr = (where, e) => { runs.errors.unshift({ at: new Date(now()).toISOString(), where, error: String(e?.message ?? e) }); runs.errors.length = Math.min(runs.errors.length, 10); };

  async function getIndex() {
    if (index && now() - indexAt < 3600e3) return index;
    if (localDir) {
      const insts = {};
      for (const f of fs.existsSync(localDir) ? fs.readdirSync(localDir) : []) if (f.endsWith('.json')) insts[f.replace(/(_dev)?\.json$/, '')] = { file: f };
      index = { local: localDir, insts };
    } else index = (await r2Get(`${PFX}/lib15/index.json`).catch(() => null)) ?? { insts: {} };
    indexAt = now();
    return index;
  }

  async function loadLib(inst, sym = null) {
    if (libs.has(inst)) { const v = libs.get(inst); libs.delete(inst); libs.set(inst, v); return v.lib; }
    let raw = null;
    if (localDir) {
      for (const f of [`${inst}.json`, `${inst}_dev.json`]) { const p = path.join(localDir, f); if (fs.existsSync(p)) { raw = JSON.parse(fs.readFileSync(p, 'utf8')); break; } }
    } else raw = await r2Get(`${PFX}/lib15/${inst}.json`).catch(() => null);
    if (!raw) { if (getHistory && (sym || buildInsts.includes(inst))) queueBuild(inst, sym); return null; }
    if (raw.source === SERVER_SOURCE && getHistory && raw.dates?.length && daysBetween(raw.dates[raw.dates.length - 1], M.londonParts(now()).date) > REBUILD_DAYS) queueBuild(inst, sym ?? raw.sym ?? null);
    const lib = M.decodeLibrary(raw);
    libs.set(inst, { at: now(), lib });
    while (libs.size > LIB_MAX) libs.delete(libs.keys().next().value);
    return lib;
  }

  /**
   * The server's own library for a market (no laptop upload yet): OANDA 15-minute history from HISTORY_FROM, built by
   * M.libraryFromBars with the Python builder's rules (parity-tested). It holds no calendar history, so every day's tag is 0
   * and the calendar kernel is inert. A laptop library (M1, calendar tags) is never overwritten; uploading one replaces this.
   */
  const building = new Map(), failedAt = new Map();          // a failed build waits 6 hours before it is tried again
  const queue = [];                                          // builds run one at a time (about 35 OANDA requests each)
  let pumping = null;
  function queueBuild(inst, sym = null) {
    if (!getHistory || localDir || building.has(inst) || queue.some(q => q.inst === inst) || now() - (failedAt.get(inst) ?? -Infinity) < 6 * 3600e3) return;
    queue.push({ inst, sym }); pump();
  }
  function pump() {
    if (pumping) return pumping;
    pumping = (async () => { try { while (queue.length) { const q = queue.shift(); await buildLib(q.inst, q.sym); } } finally { pumping = null; } })();
    return pumping;
  }
  function buildLib(inst, sym = null) {
    if (building.has(inst)) return building.get(inst);
    const job = (async () => {
      const t0 = now();
      try {
        const old = await r2Get(`${PFX}/lib15/${inst}.json`).catch(() => null);
        if (old && old.source !== SERVER_SOURCE) { failedAt.set(inst, now()); return { ok: false, inst, skipped: 'a laptop library is already on R2' }; }
        const raw = await getHistory(inst, sym);
        const bars = (raw ?? []).map(b => ({ t: b.time ?? b.t, o: b.open ?? b.o, h: b.high ?? b.h, l: b.low ?? b.l, c: b.close ?? b.c }));
        const j = M.libraryFromBars(inst, bars, { before: M.londonParts(now()).date, nowMs: now(), source: SERVER_SOURCE });
        if (j.n < MIN_DAYS) throw new Error(`only ${j.n} complete sessions from ${bars.length} bars (need ${MIN_DAYS})`);
        j.builtAt = new Date(now()).toISOString(); j.bars = bars.length; if (sym) j.sym = sym;
        await r2Put(`${PFX}/lib15/${inst}.json`, j);
        const idx = (await r2Get(`${PFX}/lib15/index.json`).catch(() => null)) ?? { insts: {} };
        idx.insts = { ...(idx.insts ?? {}), [inst]: { n: j.n, first: j.dates[0], last: j.dates[j.n - 1], source: SERVER_SOURCE, dev: false, builtAt: j.builtAt, ...(sym ? { sym } : {}) } };
        await r2Put(`${PFX}/lib15/index.json`, idx);
        index = null; libs.delete(inst); outCache.clear();
        runs.builds.unshift({ inst, at: j.builtAt, n: j.n, secs: Math.round((now() - t0) / 1000) }); runs.builds.length = Math.min(runs.builds.length, 20);
        log.log?.(`[multiverse] built ${inst} library: ${j.n} sessions ${j.dates[0]}..${j.dates[j.n - 1]}`);
        return { ok: true, inst, n: j.n };
      } catch (e) { failedAt.set(inst, now()); noteErr(`build ${inst}`, e); return { ok: false, inst, error: e.message }; }
    })().finally(() => building.delete(inst));
    building.set(inst, job);
    return job;
  }

  /** Everything the cloud needs for one market now (or as of `at` completed slots today). */
  async function stateFor(inst, sym = null) {
    if (!sym) sym = (await getIndex().catch(() => null))?.insts?.[inst]?.sym ?? null;     // a swing-book market: its OANDA symbol, stored with its library
    const lib = await loadLib(inst, sym);
    if (!lib) return { ok: false, inst, error: building.has(inst) || queue.some(q => q.inst === inst) ? `building the ${inst} library from OANDA 15-minute history: try again in a minute` : getHistory && (sym || buildInsts.includes(inst)) ? `no Multiverse library for ${inst} yet: building it now, try again in a minute` : `no Multiverse library for ${inst}: it is not in the server's build list; on the laptop run scripts/multiverse-engine/build_library.py then upload_library.py` };
    const raw = await getBars(inst, sym);
    const bars = (raw ?? []).map(b => ({ t: b.time ?? b.t, o: b.open ?? b.o, h: b.high ?? b.h, l: b.low ?? b.l, c: b.close ?? b.c }));
    const sessions = M.sessionsFromBars(bars, now());
    const lp = M.londonParts(now());
    let today = sessions.find(s => s.date === lp.date), lastSession = false;
    // a weekday with no bar three hours into the London day is a holiday (1 Jan 2027: River was blank all day): it holds the last session too, as the weekend does
    const shut = !today && lp.weekday !== 'Sat' && lp.weekday !== 'Sun' && +new Date(now()).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }).slice(0, 2) >= 3;
    if (!today && (shut || lp.weekday === 'Sat' || lp.weekday === 'Sun')) {        // the weekend: the last full session, replayed from 07:00 with the real day through it
      today = [...sessions].reverse().find(s => s.done === M.SLOTS) ?? null; lastSession = !!today;
    }
    if (!today) return { ok: false, inst, error: 'no London session today yet (before the first bar)', lib, sessions };
    const sg = M.sigmaFor(sessions, today.date);
    if (!sg) return { ok: false, inst, error: 'fewer than 10 complete sessions in the bar history for sigma_pt', lib, sessions };
    const events = await getEvents().catch(() => []);
    let upto = 0; while (upto < lib.n && lib.dates[upto] < today.date) upto++;
    const wd = lastSession ? (new Date(`${today.date}T12:00:00Z`).getUTCDay() + 6) % 7 : WD[lp.weekday] ?? 0;
    return { ok: true, inst, lib, sessions, today, sg, upto, tag: M.tagFor(inst, today.date, events), wd, lastSession };
  }

  /** Where the day stands for one market (now, or after `at` completed slots): k, the price then, the weighting descriptor. */
  function nowOf(st, at) {
    const { today, sg } = st;
    if (at == null && st.lastSession) at = WEEKEND_AT;
    const k = Math.max(0, Math.min(at ?? today.done, today.done, M.SLOTS - 1));
    const sf = M.soFar(today.C.map(x => x / sg.sigma), today.H.map(x => x / sg.sigma), today.L.map(x => x / sg.sigma), k);
    const price = k > 0 ? today.open * Math.exp(today.C[k - 1]) : today.open;
    return { k, price, t: { date: today.date, volmom: sg.volmom, tag: st.tag, wd: st.wd, range: sf.range, rv: sf.rv } };
  }

  function cloudAt(st, at, { levels = [], clock = false, nPaths = 160, fine = false } = {}) {
    const { lib, today, sg } = st;
    if (at == null && st.lastSession) at = WEEKEND_AT;
    const k = Math.max(0, Math.min(at ?? today.done, today.done, M.SLOTS - 1));
    const sf = M.soFar(today.C.map(x => x / sg.sigma), today.H.map(x => x / sg.sigma), today.L.map(x => x / sg.sigma), k);
    const price = k > 0 ? today.open * Math.exp(today.C[k - 1]) : today.open;
    const t = { date: today.date, volmom: sg.volmom, tag: st.tag, wd: st.wd, range: sf.range, rv: sf.rv };
    return { k, price, today: t, out: M.cloud(lib, { upto: st.upto, today: t, k, price, sigma: sg.sigma, levels, nPaths, clock, fine }) };
  }

  // ── the chosen path (phase 3): the layers' lean at their tested rates, the most typical real path in the tilted cloud ──────
  const OUTLOOK_KEY = { GOLD: 'XAUUSD', SILVER: 'XAGUSD', NQ: 'NAS100', SPX500: 'US500', DE30: 'DE40' };
  const outlooks = new Map();                                          // date -> { at, body }: the midnight outlook FOR that session (a weekend replay reads Friday's, never tonight's)
  // OFF (owner, 2026-12-31, carrying out the 2026-12-14 "how far only, never which way"): the line is picked for its shape alone, so no
  // outlook lean is laid on it. The lean code stays below for the record already stored (prereg A5 Q7a, amended A7); set LEAN_ON to bring it back.
  const LEAN_ON = false;
  async function leanFor(inst, k, date) {
    if (!LEAN_ON || !getOutlook) return { ...M.leanFromOutlook(null), source: null };
    let o = outlooks.get(date);
    if (!o || now() - o.at > 10 * 60e3) { o = { at: now(), body: await getOutlook(date).catch(e => { noteErr('outlook', e); return null; }) }; outlooks.set(date, o); if (outlooks.size > 8) outlooks.delete(outlooks.keys().next().value); }
    const b = o.body?.data ?? o.body, a = b?.today && b.today !== date ? null : b?.assets?.[OUTLOOK_KEY[inst] ?? inst] ?? null;   // an outlook for another day is not used
    return { ...M.leanFromOutlook(a, (M.SLOTS - k) / M.SLOTS), source: a ? 'macro-outlook' : null, outlookDate: b?.today ?? null, asset: a?.asset ?? null };
  }
  // US market holidays and 1pm closes by year: days whose shape is not a usual one. Used for the line on the SCREEN only; the snapshot scored every evening keeps the plain pick.
  const usOff = new Map();
  const notUsual = date => { const y = +String(date).slice(0, 4); if (!usOff.has(y)) usOff.set(y, new Set(usMarketDays(y).map(x => x.date))); return usOff.get(y).has(date); };
  async function chosenAt(st, at, { clock = false, fine = false, nRunners = 12, skip = null } = {}) {
    const n = nowOf(st, at), lean = await leanFor(st.inst, n.k, st.today.date);
    const c = M.chosenPath(st.lib, { upto: st.upto, today: n.t, k: n.k, price: n.price, sigma: st.sg.sigma, pUp: lean.pUp, clock, fine, nRunners, skip });
    return { ...c, lean };
  }

  /**
   * THE JUNCTION BASE RATES (owner, 2026-12-14: "keep it on how far, build the junction base rates").
   *
   * At each fork of the tree, the two sides are two bundles of real past sessions that have stopped agreeing. Each
   * bundle will stand, at that slot, in a measurable STATE: so much of a normal range used, price somewhere in it. The
   * market-stats DAY clock block holds, for exactly that state at exactly that half-hour, how often price went on to a
   * new high and to a new low, with a random-walk benchmark beside each. So the junction can be annotated with what
   * actually followed, measured, rather than only with which kernel feature separates the two sets of days.
   *
   * HOW FAR, NEVER WHICH WAY. Both sides of every state are reported together. The cloud is mirror-symmetric by
   * construction and direction from path analogues is banked null several times; a bundle in the upper third of the
   * day's range is a state, not a lean. Nothing here ranks the two sides or says which the price will take.
   *
   * The ADR scale is borrowed from market-stats (a 20-session average, a scale constant). The day's own high and low
   * come from the Multiverse's own bars, so the state stays consistent with the paths and the price it draws.
   */
  async function junctionsFor(st, c, chosen, { splitSd = 0.5, minLeaf = 5, maxDepth = 8, scale = null, minN = 30 } = {}) {
    const paths = c.out?.paths ?? [];
    if (!getMarketStats || !paths.length || !chosen?.pts?.length) return null;
    let ms = null;
    // the market-stats name, not the Multiverse's (NAS100 -> NQ, XAUUSD -> GOLD)
    try { ms = await getMarketStats(MS.instFromAny(st.inst)); } catch { return null; }
    const d = ms?.env?.data?.frames?.L?.day ?? null, table = ms?.table ?? null;
    const unit = d?.unit;
    if (!Number.isFinite(unit) || !(unit > 0) || !table?.frames?.L?.clock) return null;
    // THE SAME TREE THE VIEW DRAWS. buildTree's `scale` sets the floor a split has to clear, and both renderers derive it
    // from this very answer (jarvisViewRiver3D.js and riverDraw.js: the 5-95 width of the last band over 3.29, the normal
    // 90% z-width). Deriving it here from the same bands means both sides build an identical tree with no round trip, so
    // the forks join by slot exactly. ?scale= overrides it for a reader that scales differently.
    const lastQ = c.out?.bands?.at(-1)?.q ?? null;
    const sc = Number.isFinite(scale) ? scale
      : (lastQ && Number.isFinite(lastQ[4]) && Number.isFinite(lastQ[0]) ? (Math.abs(lastQ[4] - lastQ[0]) / 3.29 || null) : null);
    const tree = buildTree(paths, { scale: sc, splitSd, minLeaf, maxDepth });
    const forks = forkWalk(tree, chosen.pts, c.out.todayK, c.out.kernel, c.price);
    if (!forks.length) return null;
    const dayHi = st.today.H.length ? Math.max(...st.today.H.map(x => st.today.open * Math.exp(x))) : null;
    const dayLo = st.today.L.length ? Math.min(...st.today.L.map(x => st.today.open * Math.exp(x))) : null;
    const bs = tree.branches ?? [];
    // A BRANCH'S SLOT IS A FUTURE INDEX, NOT A SESSION SLOT. buildTree walks `pts`, which starts at the current slot, so
    // a fork reported at 9 on a cloud taken at 08:00 is 10:15, not 02:15. Caught by running it on a real production cloud.
    const absOf = fs => Math.min(M.SLOTS - 1, c.k + fs);
    const one = (idx, fslot) => {
      const b = bs[idx], slot = absOf(fslot);
      const stt = b ? M.bundleState(st.lib, paths, b.ids ?? [], { k: c.k, s: slot, price: c.price, sigma: st.sg.sigma, dayHi, dayLo }) : null;
      if (!stt) return null;
      const odds = MS.junctionOdds(table, { frame: 'L', minute: slot * M.SLOT_MIN, used: stt.range / unit, posFrac: stt.posFrac, unit });
      return { nPaths: stt.n, hi: +stt.hi.toPrecision(8), lo: +stt.lo.toPrecision(8), px: +stt.px.toPrecision(8),
        used: +(stt.range / unit).toFixed(3), posFrac: +stt.posFrac.toFixed(3), odds, words: odds ? MS.junctionWords(odds, { minN, adrN: d.adrN ?? null }) : '' };
    };
    const out = forks.map(f => ({ slot: f.slot, sessionSlot: absOf(f.slot), minute: absOf(f.slot) * M.SLOT_MIN,
      took: one(f.tookIdx, f.slot), other: one(f.otherIdx, f.slot) }))
      .filter(x => x.took?.odds || x.other?.odds);
    return out.length ? { adrPct: d.adrPct ?? null, adrN: d.adrN ?? null, unit, minN, scale: sc, forks: out,
      note: 'Base rates from core market-stats (DAY clock, 2016-26) for the state each bundle stands in, with the random-walk benchmark beside each. CONTEXT: how far and whether a further extreme follows, never which way.' } : null;
  }

  app.get('/api/multiverse/cloud', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store');
      const inst = String(req.query.inst ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!inst) return res.status(400).json({ ok: false, error: 'inst required' });
      const at = req.query.at != null && req.query.at !== '' ? Math.max(0, Math.min(87, parseInt(req.query.at, 10) || 0)) : null;
      const levels = String(req.query.levels ?? '').split(',').filter(x => x.trim() !== '').map(Number).filter(x => Number.isFinite(x) && x > 0).slice(0, 12);
      const clock = req.query.clock === '1', nPaths = Math.max(0, Math.min(400, parseInt(req.query.paths ?? '160', 10) || 0));
      const scale = Number.isFinite(parseFloat(req.query.scale)) ? parseFloat(req.query.scale) : null;
      const wantJ = req.query.junction !== '0';
      const key = `${inst}|${at}|${levels.join(',')}|${clock}|${nPaths}|${req.query.chosen ?? ''}|${scale ?? ''}|${wantJ ? 1 : 0}`, hit = outCache.get(key);
      if (hit && now() - hit.at < 60e3) return res.json(hit.data);
      const st = await stateFor(inst);
      if (!st.ok) return res.json({ ok: false, inst, error: st.error, note: M.NOTE });
      const c = cloudAt(st, at, { levels, clock, nPaths });
      const chosen = nPaths > 0 && req.query.chosen !== '0' && !clock ? await chosenAt(st, at, { skip: notUsual }).catch(e => { noteErr('chosen', e); return null; }) : null;
      const junction = wantJ && chosen ? await junctionsFor(st, c, chosen, { scale }).catch(e => { noteErr('junction', e); return null; }) : null;
      const { today, lib, sg } = st;
      const data = {
        ok: true, v: M.VERSION, inst, date: today.date, lastSession: !!st.lastSession, asOf: now(), lastBar: today.lastT, k: c.k, done: today.done, closed: today.done >= M.SLOTS,
        price: c.price, open: today.open, sigma: sg.sigma, volmom: sg.volmom, tag: Object.keys(M.TAGS).find(x => M.TAGS[x] === st.tag), wd: st.wd,
        slotMin: M.SLOT_MIN, sessionStartMs: Date.parse(`${today.date}T00:00:00Z`) - londonOffsetMs(today.date),
        past: { C: today.C.map(x => +(today.open * Math.exp(x)).toPrecision(8)), H: today.H.map(x => +(today.open * Math.exp(x)).toPrecision(8)), L: today.L.map(x => +(today.open * Math.exp(x)).toPrecision(8)) },
        ...c.out, chosen, junction, library: { n: lib.n, used: st.upto, first: lib.dates[0], last: lib.dates[lib.n - 1], dev: lib.dev, source: lib.source }, note: M.NOTE,
      };
      if (outCache.size > 200) outCache.clear();
      outCache.set(key, { at: now(), data });
      res.json(data);
    } catch (e) { noteErr('cloud', e); res.status(500).json({ ok: false, error: e.message }); }
  });

  app.get('/api/multiverse/score', async (req, res) => {
    try {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date ?? '')) ? String(req.query.date) : null;
      if (date) return res.json((await r2Get(`${PFX}/score/${date}.json`).catch(() => null)) ?? { ok: false, date, error: 'not scored' });
      const roll = (await r2Get(`${PFX}/score/_summary.json`).catch(() => null)) ?? { ok: false, error: 'no scored sessions yet' };
      res.json(roll);
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  // ── the book river (phase 2): every open swing-book trade on the same past dates ──────────────────────────────────────
  /** The open trades as legs: { inst, sym, side, size, stopPct, stop, entry }. */
  async function openTrades() {
    const list = getBook ? (await getBook()) ?? [] : [];
    return list.filter(t => t && t.status === 'open' && t.asset && Number.isFinite(t.entry) && Number.isFinite(t.stopPct) && t.stopPct > 0).map(t => ({
      inst: String(t.asset).toUpperCase(), sym: t.sym ?? null, side: t.side === 'SHORT' ? -1 : 1, size: Number.isFinite(t.size) ? t.size : 1,
      stopPct: t.stopPct, entry: t.entry, stop: t.side === 'SHORT' ? t.entry * (1 + t.stopPct / 100) : t.entry * (1 - t.stopPct / 100), id: t.id ?? null }));
  }
  /** The book cloud now (or after `at` slots): legs read one at a time, so only their outcomes stay in memory. */
  async function bookAt(at = null, { clock = false } = {}) {
    const trades = await openTrades();
    if (!trades.length) return { ok: false, error: getBook ? 'no open trades in the swing book' : 'no book source on this server' };
    const outs = [], legs = [], missing = [];
    for (const t of trades) {
      const st = await stateFor(t.inst, t.sym).catch(e => ({ ok: false, error: e.message }));
      if (!st.ok) { missing.push({ inst: t.inst, error: st.error }); continue; }
      const n = nowOf(st, at);
      const o = M.legOutcomes({ inst: t.inst, lib: st.lib, upto: st.upto, today: n.t, k: n.k, price: n.price, sigma: st.sg.sigma, side: t.side, size: t.size, stopPct: t.stopPct, stop: t.stop }, clock);
      outs.push(o);
      legs.push({ ...t, k: n.k, price: n.price, sigma: st.sg.sigma, date: st.today.date, toStopSigma: Math.abs(Math.log(t.stop / n.price)) / st.sg.sigma, openR: t.side * t.size * (n.price / t.entry - 1) * 100 / t.stopPct });
    }
    if (!outs.length) {
      const closed = missing.length && missing.every(m => /no London session today/.test(m.error ?? ''));
      return { ok: false, error: closed ? 'the book river starts with the London session: the markets are closed (weekend) or have no bar yet today' : 'no leg of the book has a library yet: they are being built from OANDA history', missing };
    }
    const ks = new Set(legs.map(l => l.k));
    if (ks.size > 1) return { ok: false, error: 'the legs are at different points in the day (a market has no recent bars)', missing, legs };
    const c = M.bookCloud(outs, { seed: `${legs[0].date}|${legs[0].k}|${clock}` });
    if (!c.ok) return { ok: false, error: c.error, missing };
    return { ok: true, date: legs[0].date, k: legs[0].k, ...c, legs: legs.map((l, i) => ({ ...l, pStop: c.legs[i].pStop, already: c.legs[i].already })), missing, covered: outs.length, total: trades.length };
  }

  app.get('/api/multiverse/book', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store');
      const at = req.query.at != null && req.query.at !== '' ? Math.max(0, Math.min(87, parseInt(req.query.at, 10) || 0)) : null, clock = req.query.clock === '1';
      const key = `book|${at}|${clock}`, hit = outCache.get(key);
      if (hit && now() - hit.at < 60e3) return res.json(hit.data);
      const b = await bookAt(at, { clock });
      const data = { ...b, v: M.VERSION, asOf: now(), unit: 'R: multiples of each trade\'s stop distance from entry, times its size, summed over the book; a path that reaches a stop is closed there', note: BOOK_NOTE };
      outCache.set(key, { at: now(), data });
      res.json(data);
    } catch (e) { noteErr('book', e); res.status(500).json({ ok: false, error: e.message }); }
  });

  // ── the scorecard: the prereg's five checks in one place (Q1-Q4 from the committed research outputs, Q5 the forward record) ──
  /** A committed results file (the real-data run wins over a dev run, which is flagged). */
  const readResult = name => {
    for (const [f, dev] of [[`${name}.json`, false], [`${name}_dev.json`, true]]) {
      try { const p = path.join(resultsDir, f); if (fs.existsSync(p)) return { ...JSON.parse(fs.readFileSync(p, 'utf8')), file: `analysis/output/multiverse-engine/${f}`, devFile: dev }; } catch { /* unreadable: skip */ }
    }
    return null;
  };
  app.get('/api/multiverse/scorecard', async (req, res) => {
    try {
      const forward = (await r2Get(`${PFX}/score/_summary.json`).catch(() => null)) ?? null;
      res.json({ ok: true, v: M.VERSION, realism: readResult('realism'), oracle: readResult('power_oracle_demo'), mde: readResult('walkforward_mde'),
        walkforward: readResult('walkforward'), forward, need: 60, prereg: 'forge/MULTIVERSE_ENGINE_PREREG.md' });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  app.get('/api/multiverse/status', async (req, res) => {
    try {
      const idx = await getIndex();
      res.json({ ok: true, v: M.VERSION, libraries: idx.insts ?? {}, local: idx.local ?? null, cached: [...libs.keys()], building: [...building.keys(), ...queue.map(q => q.inst)], buildList: getHistory ? buildInsts : [], runs, kernel: M.KERNEL, checkpoints: CHECKPOINTS });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  /** Every 5 min: snapshots at the checkpoints, the score after 22:00 London. Stored before outcomes are known. */
  async function tick() {
    const lp = M.londonParts(now());
    let idx = await getIndex();
    if (getHistory && !localDir) {                                   // missing or stale server libraries join the queue (built one at a time)
      for (const i of buildInsts) if (!idx.insts?.[i] || (idx.insts[i].source === SERVER_SOURCE && daysBetween(idx.insts[i].last, lp.date) > REBUILD_DAYS)) queueBuild(i);
      if (getBook) for (const t of await openTrades().catch(() => [])) if (!idx.insts?.[t.inst]) queueBuild(t.inst, t.sym);
    }
    if (lp.weekday === 'Sat' || lp.weekday === 'Sun') return;
    const insts = Object.keys(idx.insts ?? {}).filter(i => buildInsts.includes(i) || idx.insts[i].source !== SERVER_SOURCE);   // prereg A3: the 12 markets (plus any laptop upload)
    if (!insts.length) return;
    const due = CHECKPOINTS.find(k => lp.mins >= k * M.SLOT_MIN && lp.mins < k * M.SLOT_MIN + 30);
    if (due != null) {
      let wrote = 0;
      for (const inst of insts) {
        const key = `${PFX}/snap/${lp.date}/${inst}-${due}.json`;
        if (await r2Get(key).catch(() => null)) continue;
        try {
          const st = await stateFor(inst); if (st.ok && st.lastSession) continue;   // a holiday shows the last session again; it is never recorded again
          if (!st.ok || st.today.done < due) continue;
          const a = cloudAt(st, due, { nPaths: 0, fine: true }), b = cloudAt(st, due, { nPaths: 0, fine: true, clock: true });
          const ch = await chosenAt(st, due, { fine: true, nRunners: 0 }).catch(e => { noteErr(`chosen snap ${inst}`, e); return null; });
          await r2Put(key, { v: M.VERSION, inst, date: lp.date, k: due, storedAt: new Date(now()).toISOString(), price: a.price, sigma: st.sg.sigma,
            ess: a.out.ess, upto: st.upto, dev: st.lib.dev, source: st.lib.source, cloud: { close: a.out.fineClose, range: a.out.fineRange }, clock: { close: b.out.fineClose, range: b.out.fineRange },
            ...(ch ? { chosen: { pUp: ch.pUp, theta: ch.theta, z: ch.z, close: ch.fineTilted, date: ch.date, mirror: ch.mirror, lean: ch.lean.layers, source: ch.lean.source } } : {}) });
          wrote++;
        } catch (e) { noteErr(`snap ${inst}`, e); }
      }
      if (getBook) {                                                 // the book, stored before its outcome (cloud and clock)
        const key = `${PFX}/booksnap/${lp.date}-${due}.json`;
        if (!(await r2Get(key).catch(() => null))) {
          try {
            const a = await bookAt(due), b = a.ok ? await bookAt(due, { clock: true }) : null;
            if (a.ok && b?.ok) {
              await r2Put(key, { v: M.VERSION, date: lp.date, k: due, storedAt: new Date(now()).toISOString(), n: a.n, ess: a.ess, covered: a.covered, total: a.total, missing: a.missing,
                legs: a.legs.map(l => ({ inst: l.inst, sym: l.sym, side: l.side, size: l.size, stopPct: l.stopPct, stop: l.stop, price: l.price, pStop: l.pStop, already: l.already })),
                cloud: { fine: a.fine, pAnyStop: a.pAnyStop, comovement: a.comovement }, clock: { fine: b.fine, pAnyStop: b.pAnyStop, legs: b.legs.map(l => l.pStop) } });
              wrote++;
            }
          } catch (e) { noteErr('booksnap', e); }
        }
      }
      runs.snap = { at: new Date(now()).toISOString(), k: due, wrote };
    }
    if (lp.mins >= M.SLOTS * M.SLOT_MIN + 10 && !(await r2Get(`${PFX}/score/${lp.date}.json`).catch(() => null))) await scoreDay(lp.date, insts);
  }

  /** The day's chosen-path record: tilt skill (tilted vs untilted cloud on the close), line skill (line vs flat line), lean hit rate. */
  function chosenDay(rows) {
    const r = rows.filter(x => x.chosen && Number.isFinite(x.chosen.crpsClose)); if (!r.length) return {};
    const s = f => r.reduce((a, x) => a + f(x), 0), leaning = r.filter(x => Math.abs(x.chosen.pUp - 0.5) > 1e-6);
    return { chosenN: r.length, tiltSkill: 1 - s(x => x.chosen.crpsClose) / s(x => x.cloud.crpsClose), lineSkill: 1 - s(x => x.chosen.maeLine) / s(x => x.chosen.maeFlat),
      leanN: leaning.length, leanHit: leaning.length ? leaning.filter(x => (x.chosen.pUp > 0.5) === x.chosen.up).length / leaning.length : null };
  }

  /** Q7 (prereg A5): the tilted close against the untilted cloud (CRPS), and the line against a flat line at the price (mean |error| per slot, sigma units). */
  function chosenScore(s, day, base) {
    const y = [], yC = (day.C[M.SLOTS - 1] - base) / s.sigma;
    for (let i = s.k; i < M.SLOTS; i++) y.push((day.C[i] - base) / s.sigma);
    let eLine = 0, eFlat = 0; y.forEach((v, i) => { eLine += Math.abs((s.chosen.z[i] ?? 0) - v); eFlat += Math.abs(v); });
    return { pUp: s.chosen.pUp, crpsClose: s.chosen.close ? M.crpsFromQuantiles(s.chosen.close, yC) : null, maeLine: eLine / y.length, maeFlat: eFlat / y.length, up: yC > 0 };
  }

  async function scoreDay(date, insts) {
    const rows = [];
    for (const inst of insts) {
      try {
        const snaps = [];
        for (const k of CHECKPOINTS) { const s = await r2Get(`${PFX}/snap/${date}/${inst}-${k}.json`).catch(() => null); if (s) snaps.push(s); }
        if (!snaps.length) continue;
        const sessions = M.sessionsFromBars((await getBars(inst) ?? []).map(b => ({ t: b.time, o: b.open, h: b.high, l: b.low, c: b.close })), now());
        const day = sessions.find(s => s.date === date && s.done === M.SLOTS);
        if (!day) continue;
        for (const s of snaps) {
          const base = day.C[s.k - 1], yC = (day.C[M.SLOTS - 1] - base) / s.sigma;
          let hi = -Infinity, lo = Infinity; for (let i = s.k; i < M.SLOTS; i++) { hi = Math.max(hi, day.H[i]); lo = Math.min(lo, day.L[i]); }
          const yR = Math.max((hi - lo) / s.sigma, Math.abs(yC));
          rows.push({ inst, k: s.k, yClose: yC, yRange: yR, dev: !!s.dev, source: s.source ?? null,
            cloud: { crpsClose: M.crpsFromQuantiles(s.cloud.close, yC), crpsRange: M.crpsFromQuantiles(s.cloud.range, yR), cover90: s.cloud.close[4] <= yC && yC <= s.cloud.close[94], pct: M.percentileOf(s.cloud.close, yC) },
            clock: { crpsClose: M.crpsFromQuantiles(s.clock.close, yC), crpsRange: M.crpsFromQuantiles(s.clock.range, yR), cover90: s.clock.close[4] <= yC && yC <= s.clock.close[94] },
            ...(s.chosen?.z?.length ? { chosen: chosenScore(s, day, base) } : {}) });
        }
      } catch (e) { noteErr(`score ${inst}`, e); }
    }
    const sum = (f) => rows.reduce((a, r) => a + f(r), 0);
    const out = { ok: true, v: M.VERSION, date, scoredAt: new Date(now()).toISOString(), n: rows.length, rows,
      day: rows.length ? { skillRange: 1 - sum(r => r.cloud.crpsRange) / sum(r => r.clock.crpsRange), skillClose: 1 - sum(r => r.cloud.crpsClose) / sum(r => r.clock.crpsClose), cover90: sum(r => r.cloud.cover90 ? 1 : 0) / rows.length,
        ...chosenDay(rows) } : null };
    if (getBook) out.book = await scoreBook(date).catch(e => { noteErr('score book', e); return []; });
    await r2Put(`${PFX}/score/${date}.json`, out);
    const roll = (await r2Get(`${PFX}/score/_summary.json`).catch(() => null)) ?? { ok: true, days: [] };
    const bk = out.book?.length ? { bookN: out.book.length, bookSkill: 1 - out.book.reduce((a, r) => a + r.crps, 0) / out.book.reduce((a, r) => a + r.crpsClock, 0),
      bookBrier: out.book.reduce((a, r) => a + r.brier, 0) / out.book.length, bookBrierClock: out.book.reduce((a, r) => a + r.brierClock, 0) / out.book.length } : {};
    roll.days = [...(roll.days ?? []).filter(d => d.date !== date), { date, n: out.n, ...(out.day ?? {}), ...bk }].sort((a, b) => (a.date < b.date ? -1 : 1));
    roll.updatedAt = out.scoredAt;
    roll.note = 'The live record: how much closer the river range came than a plain clock does, and how often the day stayed inside its 90% band, from snapshots stored at 07:00, 12:00 and 15:00 London before the outcome. Verdict after 60 sessions.';
    await r2Put(`${PFX}/score/_summary.json`, roll);
    runs.score = { at: out.scoredAt, date, n: out.n };
  }

  /** The stored book snapshots against the day: the book's realised R (stops closed at the stop) and each stop, hit or not. */
  async function scoreBook(date) {
    const rows = [], days = new Map();
    for (const k of CHECKPOINTS) {
      const s = await r2Get(`${PFX}/booksnap/${date}-${k}.json`).catch(() => null);
      if (!s) continue;
      let y = 0, ok = true, brier = 0, brierClock = 0, any = 0;
      for (const [i, l] of s.legs.entries()) {
        if (!days.has(l.inst)) days.set(l.inst, M.sessionsFromBars(((await getBars(l.inst, l.sym).catch(() => null)) ?? []).map(b => ({ t: b.time ?? b.t, o: b.open ?? b.o, h: b.high ?? b.h, l: b.low ?? b.l, c: b.close ?? b.c })), now()).find(x => x.date === date && x.done === M.SLOTS) ?? null);
        const d = days.get(l.inst); if (!d) { ok = false; break; }
        const base = d.C[k - 1], zs = Math.log(l.stop / l.price);
        let lo = Infinity, hi = -Infinity; for (let j = k; j < M.SLOTS; j++) { lo = Math.min(lo, d.L[j] - base); hi = Math.max(hi, d.H[j] - base); }
        const hit = !l.already && (l.side > 0 ? lo <= zs : hi >= zs);
        y += l.already ? 0 : l.side * l.size * ((hit ? l.stop / l.price : Math.exp(d.C[M.SLOTS - 1] - base)) - 1) * 100 / l.stopPct;
        brier += (l.pStop - (hit ? 1 : 0)) ** 2; brierClock += (s.clock.legs[i] - (hit ? 1 : 0)) ** 2; if (hit) any++;
      }
      if (!ok) continue;
      const n = s.legs.length;
      rows.push({ k, y, crps: M.crpsFromQuantiles(s.cloud.fine, y), crpsClock: M.crpsFromQuantiles(s.clock.fine, y), pct: M.percentileOf(s.cloud.fine, y),
        brier: brier / n, brierClock: brierClock / n, stopsHit: any, pAnyStop: s.cloud.pAnyStop, pAnyStopClock: s.clock.pAnyStop, legs: n });
    }
    return rows;
  }

  return { tick, scoreDay, stateFor, cloudAt, bookAt, idle: () => pumping ?? Promise.resolve() };
}

/** London's offset from UTC at noon on a date, ms (0 in GMT, 3600000 in BST). */
function londonOffsetMs(date) {
  const noon = Date.parse(`${date}T12:00:00Z`), lp = M.londonParts(noon);
  return (lp.mins - 12 * 60) * 60e3;
}
