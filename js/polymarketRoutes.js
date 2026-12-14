// js/polymarketRoutes.js: the I/O half of the political-risk prices (logic: js/polymarket.js, pure).
// Source: Polymarket public market data — gamma-api.polymarket.com for the live board, data-api.polymarket.com for daily
// price history. No key, no cost, no account. Owner 2026-12-14: "what the world is thinking of the French elections".
//
// GET /api/political-odds                     the whole watch list: each topic's leaders, their prices and their 1d/1w/1m moves
// GET /api/political-odds?topic=france-president&history=1   that topic, plus a daily series per leader back to the market's first trade
//
// The daily series is what makes a study possible later: a political probability per day, joinable to a daily FX series.
// It is snapshotted to R2 political-odds/<key>.json once a day so research reads a stable file rather than re-pulling a
// live API that can retire an endpoint under it (the old CLOB history endpoint did exactly that).
// CONTEXT, not a lean: nothing here says which way a currency goes. See POLY_NOTE in js/polymarket.js.
import { TOPICS, LIQUID, POLY_NOTE, normalise, pickEvent, rowWords, boardLine, dailySeries } from './polymarket.js';

const GAMMA = 'https://gamma-api.polymarket.com';
const DATA = 'https://data-api.polymarket.com';
const PFX = 'political-odds';
const OUT_TTL = 10 * 60e3, HIST_TTL = 6 * 3600e3, SNAP_MS = 20 * 3600e3;

export function mountPolymarket(app, { r2Get, r2Put, fetchImpl = fetch, now = () => Date.now(), gapMs = 150, topics = TOPICS } = {}) {
  const hist = new Map();        // topic key -> { at, series }
  let outCache = null, building = null;

  // one request at a time, a short gap between them: a public API with no key is a guest, not a customer
  let gate = Promise.resolve();
  const pause = ms => new Promise(r => setTimeout(r, ms));
  function getJSON(url) {
    const run = gate.then(async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const r = await fetchImpl(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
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

  /** A topic's event: its own slug first, then a search, so a retired slug heals instead of emptying the row. */
  async function eventFor(t) {
    if (t.slug) {
      const byslug = await getJSON(`${GAMMA}/events?slug=${encodeURIComponent(t.slug)}`).catch(() => null);
      const ev = pickEvent(Array.isArray(byslug) ? byslug : []);
      if (ev) return ev;
    }
    const found = await getJSON(`${GAMMA}/public-search?q=${encodeURIComponent(t.query)}&limit_per_type=6`).catch(() => null);
    return pickEvent(found?.events ?? [], { minVolume: LIQUID.minEventVolume });
  }

  async function buildNow() {
    const rows = [];
    for (const t of topics) {
      try {
        const ev = await eventFor(t);
        if (!ev) { rows.push({ key: t.key, ccy: t.ccy, say: t.say, why: t.why, found: false }); continue; }
        const row = normalise(ev, t);
        rows.push({ ...row, found: true, words: rowWords(row) });
      } catch (e) { rows.push({ key: t.key, ccy: t.ccy, say: t.say, why: t.why, found: false, error: e.message }); }
    }
    const v = { ok: true, asOf: new Date(now()).toISOString(), note: POLY_NOTE, source: 'Polymarket public market data',
      line: boardLine(rows), topics: rows };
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
    const c = hist.get(row.key);
    if (c && now() - c.at < HIST_TTL) return c.series;
    const out = [];
    for (const o of row.outcomes.slice(0, max)) {
      if (!o.tokenId) continue;
      try {
        const d = await getJSON(`${DATA}/v2/prices-history?tokenId=${encodeURIComponent(o.tokenId)}&interval=max&bucketSeconds=86400&limit=5000`);
        const series = dailySeries(d?.data ?? d?.history ?? []);
        if (series.length) out.push({ name: o.name, tokenId: o.tokenId, n: series.length, first: series[0].date, last: series[series.length - 1].date, series });
      } catch { /* one missing history leaves that leader out, the rest stand */ }
    }
    hist.set(row.key, { at: now(), series: out });
    // the daily snapshot: research reads this file, not the live API
    const key = `${PFX}/${row.key}.json`;
    const stored = await r2Get?.(key).catch(() => null);
    if (out.length && (!stored?.builtAt || now() - Date.parse(stored.builtAt) > SNAP_MS))
      await r2Put?.(key, { key: row.key, say: row.say, slug: row.slug, builtAt: new Date(now()).toISOString(), note: POLY_NOTE, leaders: out }).catch(() => {});
    return out;
  }

  app.get('/api/political-odds', async (req, res) => {
    try {
      const v = outCache && now() - outCache.at < OUT_TTL ? outCache.v : await build();
      if (outCache && now() - outCache.at >= OUT_TTL) build().catch(() => {});
      const want = String(req.query?.topic ?? '').trim();
      if (!want) return res.json(v);
      const row = v.topics.find(t => t.key === want);
      if (!row) return res.json({ ok: true, note: POLY_NOTE, topic: null });
      const history = req.query?.history === '1' || req.query?.history === 'true' ? await historyFor(row) : null;
      res.json({ ok: true, asOf: v.asOf, note: POLY_NOTE, source: v.source, topic: row, ...(history ? { history } : {}) });
    } catch (e) { res.status(502).json({ ok: false, error: e.message }); }
  });

  return { build, historyFor, tick: () => build(true), lastAt: () => outCache?.at ?? null };
}
