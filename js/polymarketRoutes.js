// js/polymarketRoutes.js: the I/O half of the political-risk prices (logic: js/polymarket.js, pure).
// Source: Polymarket public market data — gamma-api.polymarket.com for the live board, data-api.polymarket.com for daily
// price history. No key, no cost, no account.
//
// GET /api/political-odds                     the board: discovered events by story, the pinned watch list, and the movers
// GET /api/political-odds?topic=<key>&history=1   one row, plus a daily series per leader back to its first trade
//
// Owner 2026-12-14, after the first version watched eight pinned topics: "not just the french but all sorts of events
// which may impact the markets ... how can we make sure that data feeds into the analysis as info". So the board is now
// DISCOVERED from the whole open market, and the engine's output is read by the core's catalysts (L3) as the UNSCHEDULED
// half of "what could change the view".
//
// TWO SPEEDS, AND WHY. One 100-event page of the gamma board is about 8.6 MB and the open board ran past 1,500 events on
// 2026-12-14, so sweeping it on a short cadence would cost gigabytes a day on a server whose memory spikes are already a
// known problem (project_railway_memory_malloc).
//   - DISCOVERY pages the board, classifies each page and throws the page away, then keeps a slim watch list of slugs.
//     Once a day, and persisted to R2 so a deploy (there were 161 on one day) does not re-sweep.
//   - REFRESH re-prices only the watch list, by slug, in small chunks. Every few minutes, a few hundred KB.
//
// The daily series is what makes a study possible later: a probability per day, joinable to a daily FX series. It is
// snapshotted to R2 political-odds/<key>.json so research reads a stable file rather than a live API that can retire an
// endpoint under it (the old CLOB history endpoint did exactly that; data-api replaced it).
// CONTEXT, not a lean: nothing here says which way a market goes. See POLY_NOTE in js/polymarket.js.
import { TOPICS, LIQUID, POLY_NOTE, normalise, pickEvent, rowWords, boardLine, dailySeries,
  sweep, capStories, movers, unscheduled, scheduled, voteOf, classify } from './polymarket.js';

const GAMMA = 'https://gamma-api.polymarket.com';
const DATA = 'https://data-api.polymarket.com';
const PFX = 'political-odds';
const BOARD_KEY = `${PFX}/_watchlist.json`;
const OUT_TTL = 10 * 60e3, HIST_TTL = 6 * 3600e3, SNAP_MS = 20 * 3600e3;
const DISCOVER_MS = 20 * 3600e3;          // once a day
const PAGE = 100, MAX_PAGES = 8, CHUNK = 8;

export function mountPolymarket(app, { r2Get, r2Put, fetchImpl = fetch, now = () => Date.now(), gapMs = 150,
  topics = TOPICS, cap = 2, floor = LIQUID.minBoardVolume } = {}) {
  const hist = new Map();                 // key -> { at, series }
  let outCache = null, building = null;
  let watch = null, discovering = null;   // { at, rows: [{ slug, story, storySay, on, why, held, title, volume }] }

  // one request at a time, a short gap between them: a public API with no key is a guest, not a customer
  let gate = Promise.resolve();
  const pause = ms => new Promise(r => setTimeout(r, ms));
  function getJSON(url) {
    const run = gate.then(async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const r = await fetchImpl(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
        if ((r.status === 429 || r.status >= 500) && attempt === 0) { await pause(2000); continue; }
        await pause(gapMs);
        if (!r.ok) throw new Error(`Polymarket HTTP ${r.status}`);
        return r.json();
      }
      throw new Error('Polymarket did not answer');
    });
    gate = run.catch(() => {});
    return run;
  }

  const slim = r => ({ slug: r.slug, story: r.story, storySay: r.storySay, on: r.on, why: r.why, held: r.held ?? null,
    title: r.title, volume: r.volume });

  /**
   * Page the open board, newest-cheapest last, and stop as soon as a page ends below the volume floor. Each page is
   * classified and dropped before the next is fetched, so peak memory is one page, not the board.
   */
  async function discoverNow() {
    const kept = [];
    let pages = 0, seen = 0;
    for (let off = 0; off < PAGE * MAX_PAGES; off += PAGE) {
      const url = `${GAMMA}/events?closed=false&archived=false&order=volume&ascending=false&limit=${PAGE}&offset=${off}`;
      let page = null;
      try { page = await getJSON(url); } catch { break; }
      if (!Array.isArray(page) || !page.length) break;
      pages++; seen += page.length;
      for (const r of sweep(page, { cap: Infinity, floor, now: now() })) kept.push(slim(r));
      const last = Number(page[page.length - 1]?.volume) || 0;
      if (page.length < PAGE || last < floor) break;             // past the floor: everything after is smaller still
    }
    const rows = capStories(kept, cap);
    const v = { at: now(), builtAt: new Date(now()).toISOString(), pages, seen, rows };
    watch = v;
    await r2Put?.(BOARD_KEY, v).catch(() => {});
    return v;
  }

  async function discover(force = false) {
    if (!force && watch && now() - watch.at < DISCOVER_MS) return watch;
    if (!force && !watch) {                                      // a restart reads the stored list rather than re-sweeping
      const stored = await r2Get?.(BOARD_KEY).catch(() => null);
      const at = stored?.builtAt ? Date.parse(stored.builtAt) : 0;
      if (Array.isArray(stored?.rows) && stored.rows.length && now() - at < DISCOVER_MS) { watch = { ...stored, at }; return watch; }
    }
    if (discovering) return discovering;
    discovering = discoverNow().finally(() => { discovering = null; });
    return discovering;
  }

  /** A pinned topic's event: its own slug first, then a search, so a retired slug heals instead of emptying the row. */
  async function eventFor(t) {
    if (t.slug) {
      const byslug = await getJSON(`${GAMMA}/events?slug=${encodeURIComponent(t.slug)}`).catch(() => null);
      const ev = pickEvent(Array.isArray(byslug) ? byslug : []);
      if (ev) return ev;
    }
    if (!t.query) return null;
    const found = await getJSON(`${GAMMA}/public-search?q=${encodeURIComponent(t.query)}&limit_per_type=6`).catch(() => null);
    return pickEvent(found?.events ?? [], { minVolume: LIQUID.minEventVolume });
  }

  /** Re-price the watch list by slug, a few at a time. */
  async function priceBoard(list) {
    const out = [];
    for (let i = 0; i < list.length; i += CHUNK) {
      const part = list.slice(i, i + CHUNK);
      const qs = part.map(r => `slug=${encodeURIComponent(r.slug)}`).join('&');
      let evs = null;
      try { evs = await getJSON(`${GAMMA}/events?${qs}`); } catch { continue; }
      for (const ev of Array.isArray(evs) ? evs : []) {
        const w = part.find(r => r.slug === ev.slug);
        if (!w) continue;
        const c = classify(ev) ?? {};
        const row = normalise(ev, { key: ev.slug, ccy: null, say: ev.title ?? w.storySay, why: w.why ?? c.why }, { now: now() });
        // Re-gated on every refresh, not only at discovery: a row that was a live question when the daily sweep found it
        // settles while it sits on the watch list. On 2026-12-14 three of 31 had (Fed cuts 99.5%, BoJ December 99.8%,
        // largest company 98.6%) and two level ladders had been spent by the calendar (gold, 2026 inflation).
        if (!row?.lead || row.settled || row.spent) continue;
        out.push({ ...row, story: w.story, storySay: w.storySay, on: w.on, held: w.held, words: rowWords(row), vote: voteOf(row, now()) });
      }
    }
    return out.sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0));
  }

  async function buildNow() {
    const wl = await discover().catch(() => null);
    const board = wl?.rows?.length ? await priceBoard(wl.rows) : [];
    // the pinned watch list stays: a topic we asked for never drops off because its book went quiet
    const pinnedSlugs = new Set(board.map(r => r.slug));
    const rows = [];
    for (const t of topics) {
      try {
        const ev = await eventFor(t);
        if (!ev) { rows.push({ key: t.key, ccy: t.ccy, say: t.say, why: t.why, found: false }); continue; }
        const row = normalise(ev, t, { now: now() });
        rows.push({ ...row, found: true, pinned: true, words: rowWords(row) });
        pinnedSlugs.add(ev.slug);
      } catch (e) { rows.push({ key: t.key, ccy: t.ccy, say: t.say, why: t.why, found: false, error: e.message }); }
    }
    const mv = movers(board);
    const un = unscheduled(board);
    const sc = scheduled(board, { now: now() });
    const v = { ok: true, asOf: new Date(now()).toISOString(), note: POLY_NOTE, source: 'Polymarket public market data',
      discovery: { builtAt: wl?.builtAt ?? null, pages: wl?.pages ?? 0, scanned: wl?.seen ?? 0, kept: wl?.rows?.length ?? 0, floor },
      line: un.line || boardLine(rows), crossCheck: un.crossCheck ?? '', unscheduled: un, scheduled: sc,
      movers: mv.map(r => ({ key: r.key, story: r.story, say: r.storySay, title: r.title, on: r.on, held: r.held ?? null,
        p: r.lead.p, name: r.lead.name, d1: r.lead.d1, d7: r.lead.d7, move: r.move, volume: r.volume, words: r.words })),
      board, topics: rows };
    outCache = { at: now(), v };
    return v;
  }

  function build(force = false) {
    if (!force && outCache && now() - outCache.at < OUT_TTL) return Promise.resolve(outCache.v);
    if (building) return building;
    building = buildNow().finally(() => { building = null; });
    return building;
  }

  /** A leader's daily probability back to its first trade, cached in memory and snapshotted to R2 once a day. */
  async function historyFor(row, { max = 4 } = {}) {
    if (!row?.outcomes?.length) return [];
    const key = row.key ?? row.slug;
    const c = hist.get(key);
    if (c && now() - c.at < HIST_TTL) return c.series;
    // THE LEAD FIRST. `outcomes` is ordered for reading (a ladder by date, a field by price), and for a ladder that puts
    // the rungs about to expire at the front: the ceasefire ladder archived December 15, 17, 18 and 21 at 97-99% while
    // the rung the row is actually about (December 31) fell outside the four. The lead is the series a study wants.
    const lead = row.lead?.tokenId ? [row.lead] : [];
    const want = [...lead, ...row.outcomes.filter(o => o.tokenId && o.tokenId !== row.lead?.tokenId)].slice(0, max);
    const out = [];
    for (const o of want) {
      if (!o.tokenId) continue;
      try {
        const d = await getJSON(`${DATA}/v2/prices-history?tokenId=${encodeURIComponent(o.tokenId)}&interval=max&bucketSeconds=86400&limit=5000`);
        const series = dailySeries(d?.data ?? d?.history ?? []);
        if (series.length) out.push({ name: o.name, tokenId: o.tokenId, n: series.length, first: series[0].date, last: series[series.length - 1].date, series });
      } catch { /* one missing history leaves that leader out, the rest stand */ }
    }
    hist.set(key, { at: now(), series: out });
    const k = `${PFX}/${key}.json`;
    const stored = await r2Get?.(k).catch(() => null);
    if (out.length && (!stored?.builtAt || now() - Date.parse(stored.builtAt) > SNAP_MS))
      await r2Put?.(k, { key, say: row.storySay ?? row.say, story: row.story ?? null, slug: row.slug, title: row.title ?? null,
        builtAt: new Date(now()).toISOString(), note: POLY_NOTE, leaders: out }).catch(() => {});
    return out;
  }

  /**
   * The daily archive pass: snapshot the history of the few rows most worth having a series for (the movers first, then
   * the deepest books). Capped per run — this is the one thing here that makes `n` grow for a future study, and it grows
   * by a day whatever we do, so there is nothing to gain by hurrying it.
   */
  async function archive({ max = 6 } = {}) {
    const v = await build();
    const order = [...(v.movers ?? []).map(m => (v.board ?? []).find(b => b.key === m.key)).filter(Boolean),
      ...(v.board ?? []), ...(v.topics ?? []).filter(t => t.found)];
    const done = new Set(); let n = 0;
    for (const row of order) {
      const key = row.key ?? row.slug;
      if (!key || done.has(key) || n >= max) continue;
      done.add(key);
      const before = hist.get(key);
      if (before && now() - before.at < HIST_TTL) continue;
      try { await historyFor(row); n++; } catch { /* one failure does not stop the pass */ }
    }
    return { archived: n };
  }

  app.get('/api/political-odds', async (req, res) => {
    try {
      const v = outCache && now() - outCache.at < OUT_TTL ? outCache.v : await build();
      if (outCache && now() - outCache.at >= OUT_TTL) build().catch(() => {});
      const want = String(req.query?.topic ?? '').trim();
      if (!want) return res.json(v);
      const row = (v.topics ?? []).find(t => t.key === want) ?? (v.board ?? []).find(t => t.key === want || t.slug === want);
      if (!row) return res.json({ ok: true, note: POLY_NOTE, topic: null });
      const history = req.query?.history === '1' || req.query?.history === 'true' ? await historyFor(row) : null;
      res.json({ ok: true, asOf: v.asOf, note: POLY_NOTE, source: v.source, topic: row, ...(history ? { history } : {}) });
    } catch (e) { res.status(502).json({ ok: false, error: e.message }); }
  });

  return { build, discover, historyFor, archive, unscheduledNow: async () => (await build()).unscheduled,
    scheduledNow: async () => (await build()).scheduled,
    tick: () => build(true), lastAt: () => outCache?.at ?? null };
}
