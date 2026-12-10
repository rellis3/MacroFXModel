// js/eventOddsRoutes.js: the I/O half of the prediction-market odds (logic: js/eventOdds.js, pure).
// Source: Kalshi public market data (api.elections.kalshi.com, no key, no cost). Owner 2026-12-10: odds add weight to what the
// day expects around a release, and a measure of how surprising a print was by the market's own odds.
//
// GET /api/event-odds                    this week's mapped releases: live odds before each, the odds frozen just before it after
// GET /api/event-odds?country=US&event=CPI%20m%2Fm&ms=...   one release (the specials and the desk ask for theirs)
// Before a release: the live mids. After it: the median mid over the 15 minutes before the market closed (one minute before the
// print), from Kalshi's minute candles, stored once in R2 event-odds/<event ticker>.json so restarts and later studies read the
// same numbers. CONTEXT, not a lean (see js/eventOdds.js).
import { seriesFor, summarize, midOf, calNum, preLine, postLine } from './eventOdds.js';

const API = 'https://api.elections.kalshi.com/trade-api/v2';
const PFX = 'event-odds';
const LIST_TTL = 10 * 60e3, OUT_TTL = 5 * 60e3, PRE_WIN = 15 * 60e3;
export const EVENT_ODDS_NOTE = 'Prediction-market odds (Kalshi, mid of bid and ask). Before a release: live. After: the median over the 15 minutes before the market closed. Thin markets (under 1,000 contracts traded or a spread over 8 cents) are shown but never spoken. Context for how big a surprise was, not a direction; untested as a predictor of the move.';

const num = v => (v == null || v === '' ? null : Number(v));

export function mountEventOdds(app, { getEvents, r2Get, r2Put, fetchImpl = fetch, now = () => Date.now(), gapMs = 125 }) {
  const lists = new Map();      // series -> { at, markets }
  const frozen = new Map();     // event ticker -> stored pre-release markets
  let outCache = null;

  // one request at a time, at most ~8 a second (Kalshi's public tier allows 20); a 429 waits and tries once more
  let gate = Promise.resolve();
  const pause = ms => new Promise(r => setTimeout(r, ms));
  function getJSON(path) {
    const run = gate.then(async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const r = await fetchImpl(API + path, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
        if (r.status === 429 && attempt === 0) { await pause(2000); continue; }
        await pause(gapMs);
        if (!r.ok) throw new Error(`Kalshi HTTP ${r.status}`);
        return r.json();
      }
    });
    gate = run.catch(() => {});
    return run;
  }

  async function marketsOf(series) {
    const c = lists.get(series);
    if (c && now() - c.at < LIST_TTL) return c.markets;
    const out = []; let cursor = '';
    for (let page = 0; page < 5; page++) {
      const d = await getJSON(`/markets?series_ticker=${series}&limit=200${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      out.push(...(d.markets || []));
      cursor = d.cursor; if (!cursor) break;
    }
    lists.set(series, { at: now(), markets: out });
    return out;
  }

  /** The Kalshi event for a release minute: its markets close within 2 h before the print (decisions: 1 minute before). */
  function eventFor(markets, ms) {
    const by = new Map();
    for (const m of markets) {
      const close = Date.parse(m.close_time);
      if (!(close <= ms + 10 * 60e3 && close >= ms - 2 * 3600e3)) continue;
      (by.get(m.event_ticker) || by.set(m.event_ticker, []).get(m.event_ticker)).push(m);
    }
    let best = null;
    for (const [ev, ms2] of by) if (!best || ms2.length > best.markets.length) best = { eventTicker: ev, markets: ms2 };
    return best;
  }

  const shape = m => ({ ticker: m.ticker, strikeType: m.strike_type, strike: num(m.floor_strike), label: m.yes_sub_title || m.subtitle, volume: num(m.volume_fp) ?? num(m.volume), result: m.result || '' });

  /** Mids over the 15 minutes before the close, from the minute candles; median per market. */
  async function preRelease(series, ev) {
    if (frozen.has(ev.eventTicker)) return frozen.get(ev.eventTicker);
    const key = `${PFX}/${ev.eventTicker}.json`;
    const stored = await r2Get?.(key).catch(() => null);
    if (stored?.markets?.length) {
      // the result is settled after the print: refresh it from the live list, keep the frozen prices
      const res = new Map(ev.markets.map(m => [m.ticker, m.result || '']));
      const markets = stored.markets.map(m => ({ ...m, result: res.get(m.ticker) || m.result || '' }));
      const v = { ...stored, markets };
      if (markets.every(m => m.result)) frozen.set(ev.eventTicker, v);
      return v;
    }
    const close = Math.max(...ev.markets.map(m => Date.parse(m.close_time)));
    const s = Math.floor((close - PRE_WIN - 60e3) / 1000), e = Math.floor(close / 1000);
    const markets = [];
    for (const m of ev.markets) {
      let mids = [], bid = null, ask = null;
      try {
        const c = (await getJSON(`/series/${series}/markets/${m.ticker}/candlesticks?start_ts=${s}&end_ts=${e}&period_interval=1`)).candlesticks || [];
        for (const x of c) {
          if (x.end_period_ts * 1000 > close - 60e3) continue;      // the last minute before the close is skipped (books are pulled)
          const b = x.yes_bid?.close_dollars, a = x.yes_ask?.close_dollars, mid = midOf(b, a);
          if (mid != null) { mids.push(mid); bid = b; ask = a; }
        }
      } catch { /* a missing candle series leaves this market out */ }
      if (!mids.length) continue;
      mids.sort((a, b) => a - b);
      markets.push({ ...shape(m), mid: mids[Math.floor(mids.length / 2)], bid, ask, nMin: mids.length });
    }
    const v = { eventTicker: ev.eventTicker, series, closeMs: close, builtAt: now(), window: '15 minutes before the close, median mid', markets };
    if (markets.length && now() > close + 5 * 60e3) await r2Put?.(key, v).catch(() => {});
    if (markets.every(m => m.result)) frozen.set(ev.eventTicker, v);
    return v;
  }

  /** One calendar row -> its odds block, or null when no market maps. */
  async function oddsFor(row) {
    const cfg = seriesFor(row);
    if (!cfg || !Number.isFinite(row.ms)) return null;
    const ev = eventFor(await marketsOf(cfg.series), row.ms);
    if (!ev) return { series: cfg.series, found: false };
    const close = Math.max(...ev.markets.map(m => Date.parse(m.close_time)));
    const released = now() >= close;
    const consensus = calNum(row.estimate ?? row.forecast), actual = released ? calNum(row.actual) : null;
    const src = released ? (await preRelease(cfg.series, ev)).markets
      : ev.markets.map(m => ({ ...shape(m), bid: m.yes_bid_dollars, ask: m.yes_ask_dollars }));
    const sum = summarize(src, cfg, { actual, consensus });
    const name = cfg.say || row.event;
    return { series: cfg.series, found: true, eventTicker: ev.eventTicker, closeMs: close, phase: released ? 'released' : 'upcoming', odds: sum,
      say: sum ? { pre: preLine(sum, name), post: released ? postLine(sum, name) : null } : null };
  }

  let building = null;
  async function build(force = false) {
    if (!force && outCache && now() - outCache.at < OUT_TTL) return outCache.v;
    if (building) return building;
    building = buildNow().finally(() => { building = null; });
    return building;
  }
  async function buildNow() {
    const events = (await getEvents()) || [];
    const rows = events.filter(e => seriesFor(e) && Number.isFinite(e.ms));
    const out = [];
    for (const r of rows) {
      try { const o = await oddsFor(r); if (o) out.push({ country: r.country, event: r.event, ms: r.ms, estimate: r.estimate ?? r.forecast ?? null, actual: r.actual ?? null, ...o }); }
      catch (e) { out.push({ country: r.country, event: r.event, ms: r.ms, error: e.message }); }
    }
    const v = { ok: true, asOf: new Date(now()).toISOString(), note: EVENT_ODDS_NOTE, source: 'Kalshi public market data', events: out.sort((a, b) => a.ms - b.ms) };
    outCache = { at: now(), v };
    return v;
  }

  app.get('/api/event-odds', async (req, res) => {
    try {
      const { country, event, ms } = req.query || {};
      if (country && event) {
        const want = Number(ms);
        const rows = ((await getEvents()) || []).filter(e => String(e.country).toUpperCase() === String(country).toUpperCase() && e.event === event && (!Number.isFinite(want) || Math.abs(e.ms - want) < 5 * 60e3));
        const row = rows[0] || (Number.isFinite(want) ? { country, event, ms: want } : null);
        if (!row) return res.json({ ok: true, note: EVENT_ODDS_NOTE, event: null });
        return res.json({ ok: true, note: EVENT_ODDS_NOTE, event: { country: row.country, event: row.event, ms: row.ms, ...(await oddsFor(row)) } });
      }
      if (outCache) { if (now() - outCache.at >= OUT_TTL) build().catch(() => {}); return res.json(outCache.v); }
      res.json(await build());
    } catch (e) { res.status(502).json({ ok: false, error: e.message }); }
  });

  return { build, oddsFor, tick: () => build(true), lastAt: () => outCache?.at ?? null };
}
