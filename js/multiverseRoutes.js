// js/multiverseRoutes.js: the I/O half of the Multiverse live cloud (logic: js/core/multiverse.js, pure).
// Design: plans/MULTIVERSE_ENGINE.md. Prereg Q5 (the forward record): forge/MULTIVERSE_ENGINE_PREREG.md.
//
// GET /api/multiverse/cloud?inst=EURUSD[&at=28][&levels=1.08,1.09][&clock=1][&paths=160]
//      the rest of today's London session for one market: price bands per 15-minute slot, the 22:00 close and remaining
//      range quantiles, touch odds for the levels, sample paths for drawing. `at` = the cloud as it stood after that many
//      completed slots today (28 = 07:00): deterministic, so the evening replay re-draws the morning's cloud exactly.
// GET /api/multiverse/score[?date=]   the forward record: snapshots at 07:00, 12:00, 15:00 London scored after 22:00
// GET /api/multiverse/status          which libraries are on R2, what is cached, the last snapshot and score runs
//
// Data: the day libraries the laptop uploads to R2 multiverse/lib15/<INST>.json (scripts/multiverse-engine/upload_library.py);
// today's bars from the desk's own 15-minute OANDA feed (getBars, the same call and cache as /api/desk-bars); the week
// calendar for the tag. With getHistory (server.js: OANDA 15-minute history) the server builds a library itself for each market in
// buildInsts, one per 5-minute tick, and refreshes it weekly; a laptop upload is never overwritten and replaces it.
// MULTIVERSE_LOCAL_DIR (optional, for running a local copy) reads <dir>/<INST>.json or <INST>_dev.json instead of R2.
import fs from 'node:fs';
import path from 'node:path';
import * as M from './core/multiverse.js';

const PFX = 'multiverse';
const LIB_MAX = 6;                                   // libraries held in memory (about 2 MB each for ten years)
const CHECKPOINTS = [28, 48, 60];                    // 07:00, 12:00, 15:00 London
const SERVER_SOURCE = 'oanda-m15-server';             // a library the server built itself (buildLib); a laptop upload replaces it
const MIN_DAYS = 250, REBUILD_DAYS = 7;
const daysBetween = (a, b) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400e3;
const WD = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

export function mountMultiverse(app, { r2Get, r2Put, getBars, getEvents = async () => [], now = () => Date.now(), log = console,
  localDir = process.env.MULTIVERSE_LOCAL_DIR || null, getHistory = null, buildInsts = [] } = {}) {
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

  async function loadLib(inst) {
    if (libs.has(inst)) { const v = libs.get(inst); libs.delete(inst); libs.set(inst, v); return v.lib; }
    let raw = null;
    if (localDir) {
      for (const f of [`${inst}.json`, `${inst}_dev.json`]) { const p = path.join(localDir, f); if (fs.existsSync(p)) { raw = JSON.parse(fs.readFileSync(p, 'utf8')); break; } }
    } else raw = await r2Get(`${PFX}/lib15/${inst}.json`).catch(() => null);
    if (!raw) { if (getHistory && buildInsts.includes(inst) && !(now() - (failedAt.get(inst) ?? -Infinity) < 6 * 3600e3)) buildLib(inst).catch(() => {}); return null; }
    if (raw.source === SERVER_SOURCE && getHistory && raw.dates?.length && daysBetween(raw.dates[raw.dates.length - 1], M.londonParts(now()).date) > REBUILD_DAYS) buildLib(inst).catch(() => {});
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
  const building = new Map(), failedAt = new Map();          // a failed build waits 6 hours before the tick tries that market again
  function buildLib(inst) {
    if (building.has(inst)) return building.get(inst);
    const job = (async () => {
      const t0 = now();
      try {
        const old = await r2Get(`${PFX}/lib15/${inst}.json`).catch(() => null);
        if (old && old.source !== SERVER_SOURCE) { failedAt.set(inst, now()); return { ok: false, inst, skipped: 'a laptop library is already on R2' }; }
        const raw = await getHistory(inst);
        const bars = (raw ?? []).map(b => ({ t: b.time ?? b.t, o: b.open ?? b.o, h: b.high ?? b.h, l: b.low ?? b.l, c: b.close ?? b.c }));
        const j = M.libraryFromBars(inst, bars, { before: M.londonParts(now()).date, nowMs: now(), source: SERVER_SOURCE });
        if (j.n < MIN_DAYS) throw new Error(`only ${j.n} complete sessions from ${bars.length} bars (need ${MIN_DAYS})`);
        j.builtAt = new Date(now()).toISOString(); j.bars = bars.length;
        await r2Put(`${PFX}/lib15/${inst}.json`, j);
        const idx = (await r2Get(`${PFX}/lib15/index.json`).catch(() => null)) ?? { insts: {} };
        idx.insts = { ...(idx.insts ?? {}), [inst]: { n: j.n, first: j.dates[0], last: j.dates[j.n - 1], source: SERVER_SOURCE, dev: false, builtAt: j.builtAt } };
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
  async function stateFor(inst) {
    const lib = await loadLib(inst);
    if (!lib) return { ok: false, inst, error: building.has(inst) ? `building the ${inst} library from OANDA 15-minute history: try again in a minute` : getHistory && buildInsts.includes(inst) ? `no Multiverse library for ${inst} yet: building it now, try again in a minute` : `no Multiverse library for ${inst}: it is not in the server's build list; on the laptop run scripts/multiverse-engine/build_library.py then upload_library.py` };
    const raw = await getBars(inst);
    const bars = (raw ?? []).map(b => ({ t: b.time ?? b.t, o: b.open ?? b.o, h: b.high ?? b.h, l: b.low ?? b.l, c: b.close ?? b.c }));
    const sessions = M.sessionsFromBars(bars, now());
    const lp = M.londonParts(now());
    const today = sessions.find(s => s.date === lp.date);
    if (!today) return { ok: false, inst, error: 'no London session today yet (weekend, or before the first bar)', lib, sessions };
    const sg = M.sigmaFor(sessions, today.date);
    if (!sg) return { ok: false, inst, error: 'fewer than 10 complete sessions in the bar history for sigma_pt', lib, sessions };
    const events = await getEvents().catch(() => []);
    let upto = 0; while (upto < lib.n && lib.dates[upto] < today.date) upto++;
    return { ok: true, inst, lib, sessions, today, sg, upto, tag: M.tagFor(inst, today.date, events), wd: WD[lp.weekday] ?? 0 };
  }

  function cloudAt(st, at, { levels = [], clock = false, nPaths = 160, fine = false } = {}) {
    const { lib, today, sg } = st;
    const k = Math.max(0, Math.min(at ?? today.done, today.done, M.SLOTS - 1));
    const sf = M.soFar(today.C.map(x => x / sg.sigma), today.H.map(x => x / sg.sigma), today.L.map(x => x / sg.sigma), k);
    const price = k > 0 ? today.open * Math.exp(today.C[k - 1]) : today.open;
    const t = { date: today.date, volmom: sg.volmom, tag: st.tag, wd: st.wd, range: sf.range, rv: sf.rv };
    return { k, price, today: t, out: M.cloud(lib, { upto: st.upto, today: t, k, price, sigma: sg.sigma, levels, nPaths, clock, fine }) };
  }

  app.get('/api/multiverse/cloud', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store');
      const inst = String(req.query.inst ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!inst) return res.status(400).json({ ok: false, error: 'inst required' });
      const at = req.query.at != null && req.query.at !== '' ? Math.max(0, Math.min(87, parseInt(req.query.at, 10) || 0)) : null;
      const levels = String(req.query.levels ?? '').split(',').filter(x => x.trim() !== '').map(Number).filter(x => Number.isFinite(x) && x > 0).slice(0, 12);
      const clock = req.query.clock === '1', nPaths = Math.max(0, Math.min(400, parseInt(req.query.paths ?? '160', 10) || 0));
      const key = `${inst}|${at}|${levels.join(',')}|${clock}|${nPaths}`, hit = outCache.get(key);
      if (hit && now() - hit.at < 60e3) return res.json(hit.data);
      const st = await stateFor(inst);
      if (!st.ok) return res.json({ ok: false, inst, error: st.error, note: M.NOTE });
      const c = cloudAt(st, at, { levels, clock, nPaths });
      const { today, lib, sg } = st;
      const data = {
        ok: true, v: M.VERSION, inst, date: today.date, asOf: now(), lastBar: today.lastT, k: c.k, done: today.done, closed: today.done >= M.SLOTS,
        price: c.price, open: today.open, sigma: sg.sigma, volmom: sg.volmom, tag: Object.keys(M.TAGS).find(x => M.TAGS[x] === st.tag), wd: st.wd,
        slotMin: M.SLOT_MIN, sessionStartMs: Date.parse(`${today.date}T00:00:00Z`) - londonOffsetMs(today.date),
        past: { C: today.C.map(x => +(today.open * Math.exp(x)).toPrecision(8)), H: today.H.map(x => +(today.open * Math.exp(x)).toPrecision(8)), L: today.L.map(x => +(today.open * Math.exp(x)).toPrecision(8)) },
        ...c.out, library: { n: lib.n, used: st.upto, first: lib.dates[0], last: lib.dates[lib.n - 1], dev: lib.dev, source: lib.source }, note: M.NOTE,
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

  app.get('/api/multiverse/status', async (req, res) => {
    try {
      const idx = await getIndex();
      res.json({ ok: true, v: M.VERSION, libraries: idx.insts ?? {}, local: idx.local ?? null, cached: [...libs.keys()], building: [...building.keys()], buildList: getHistory ? buildInsts : [], runs, kernel: M.KERNEL, checkpoints: CHECKPOINTS });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  /** Every 5 min: snapshots at the checkpoints, the score after 22:00 London. Stored before outcomes are known. */
  async function tick() {
    const lp = M.londonParts(now());
    let idx = await getIndex();
    if (getHistory && !localDir && !building.size) {                 // one missing or stale server library per tick, so a deploy never fetches them all at once
      const want = buildInsts.find(i => !(now() - (failedAt.get(i) ?? -Infinity) < 6 * 3600e3) && (!idx.insts?.[i] || (idx.insts[i].source === SERVER_SOURCE && daysBetween(idx.insts[i].last, lp.date) > REBUILD_DAYS)));
      if (want) { await buildLib(want); idx = await getIndex(); }
    }
    if (lp.weekday === 'Sat' || lp.weekday === 'Sun') return;
    const insts = Object.keys(idx.insts ?? {});
    if (!insts.length) return;
    const due = CHECKPOINTS.find(k => lp.mins >= k * M.SLOT_MIN && lp.mins < k * M.SLOT_MIN + 30);
    if (due != null) {
      let wrote = 0;
      for (const inst of insts) {
        const key = `${PFX}/snap/${lp.date}/${inst}-${due}.json`;
        if (await r2Get(key).catch(() => null)) continue;
        try {
          const st = await stateFor(inst);
          if (!st.ok || st.today.done < due) continue;
          const a = cloudAt(st, due, { nPaths: 0, fine: true }), b = cloudAt(st, due, { nPaths: 0, fine: true, clock: true });
          await r2Put(key, { v: M.VERSION, inst, date: lp.date, k: due, storedAt: new Date(now()).toISOString(), price: a.price, sigma: st.sg.sigma,
            ess: a.out.ess, upto: st.upto, dev: st.lib.dev, source: st.lib.source, cloud: { close: a.out.fineClose, range: a.out.fineRange }, clock: { close: b.out.fineClose, range: b.out.fineRange } });
          wrote++;
        } catch (e) { noteErr(`snap ${inst}`, e); }
      }
      runs.snap = { at: new Date(now()).toISOString(), k: due, wrote };
    }
    if (lp.mins >= M.SLOTS * M.SLOT_MIN + 10 && !(await r2Get(`${PFX}/score/${lp.date}.json`).catch(() => null))) await scoreDay(lp.date, insts);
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
            clock: { crpsClose: M.crpsFromQuantiles(s.clock.close, yC), crpsRange: M.crpsFromQuantiles(s.clock.range, yR), cover90: s.clock.close[4] <= yC && yC <= s.clock.close[94] } });
        }
      } catch (e) { noteErr(`score ${inst}`, e); }
    }
    const sum = (f) => rows.reduce((a, r) => a + f(r), 0);
    const out = { ok: true, v: M.VERSION, date, scoredAt: new Date(now()).toISOString(), n: rows.length, rows,
      day: rows.length ? { skillRange: 1 - sum(r => r.cloud.crpsRange) / sum(r => r.clock.crpsRange), skillClose: 1 - sum(r => r.cloud.crpsClose) / sum(r => r.clock.crpsClose), cover90: sum(r => r.cloud.cover90 ? 1 : 0) / rows.length } : null };
    await r2Put(`${PFX}/score/${date}.json`, out);
    const roll = (await r2Get(`${PFX}/score/_summary.json`).catch(() => null)) ?? { ok: true, days: [] };
    roll.days = [...(roll.days ?? []).filter(d => d.date !== date), { date, n: out.n, ...(out.day ?? {}) }].sort((a, b) => (a.date < b.date ? -1 : 1));
    roll.updatedAt = out.scoredAt;
    roll.note = 'Forward record of prereg Q5 (forge/MULTIVERSE_ENGINE_PREREG.md): CRPS skill of the conditioned cloud against the clock, and 90% coverage, from snapshots stored at 07:00, 12:00 and 15:00 London before the outcome. Verdict after 60 sessions.';
    await r2Put(`${PFX}/score/_summary.json`, roll);
    runs.score = { at: out.scoredAt, date, n: out.n };
  }

  return { tick, scoreDay, stateFor, cloudAt };
}

/** London's offset from UTC at noon on a date, ms (0 in GMT, 3600000 in BST). */
function londonOffsetMs(date) {
  const noon = Date.parse(`${date}T12:00:00Z`), lp = M.londonParts(noon);
  return (lp.mins - 12 * 60) * 60e3;
}
