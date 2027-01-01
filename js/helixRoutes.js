// js/helixRoutes.js: Helix's data routes (plans/HELIX_IMPROVEMENTS.md wave 3; the maths is in js/helixData.js and js/helixBundle.js, both pure and tested).
//   GET  /api/g10-rates          each G10 currency's short and long yield, the gap to the US, 20-session change and its z (R2 archive/series), cached 1 h
//   GET  /api/funding-board      SOFR p99 - IORB, SOFR - TGCR, RRP, reserves, TGA, MMF repo with the Fed, last 2y/10y/30y auctions, calendar note (R2), cached 1 h
//   GET  /api/vol-terrain        the VOL view's daily range per market in one reply (replaces ~25 /api/ohlc-range calls), cached 10 min
//   GET  /api/helix/roll-health  rates-legs/_health.json (written by the IBKR roll job; absent = not yet), cached 10 min
//   GET  /api/helix/stress       intraday MOVE and DXY from archive/i15_* once 10+ days exist, cached 30 min
//   GET  /api/helix/bundle       owner-only: the broadcast's morning payload in one request, each block { asOf, source, stale, degraded }, cached 2 min
//   GET  /api/helix/week?end=YYYY-MM-DD        owner-only: THE WEEK IN REVIEW block (js/jarvis/helixWeekCore.js buildWeek): the week to that Friday (default: the week just done), cached 30 min, 6 weeks kept
//   GET  /api/helix/week-ahead?start=YYYY-MM-DD owner-only: THE WEEK AHEAD block (buildWeekAhead): the week from that Monday (default: the coming week), cached 20 min, 6 weeks kept
//   POST /api/helix/record       owner-only: one broadcast run into helix/days/<date>.json (inputs, headline, plan, scene texts, watcher summary)
//   GET  /api/helix/record       owner-only: ?date=YYYY-MM-DD, the day's record
// Every cache is a single slot with one shared promise in flight, so a burst of requests costs one build. Read-only except the record. DESCRIPTION ONLY.
import { buildG10Rates, G10_KEYS, buildFundingBoard, FUNDING_KEYS, AUCTION_KEYS, core2ySeries, CORE2Y, buildTicHolders } from './helixData.js';
import { buildWeek, buildWeekAhead, lastWeek, comingWeek, londonIso, REACT_KEYS, G10_2Y, releaseCandidates, releaseExplain, usualAt } from './jarvis/helixWeekCore.js';
import { buildScenarios } from './core/releaseScenarios.js';
import { loadBook } from './core/releaseBook.js';
import { fetchCountryMoney } from './countryMoney.js';
import { releaseHistory } from './releaseHistory.js';
import { closuresBetween } from './marketCalendars.js';
import { weekRatesFromCore } from './jarvis/helixConsistency.js';
import { buildHelixBundle, cleanRun, mergeDayRecord, watcherSummary, readRollHealth, buildStress, STRESS_IDS, STRESS_MIN_DAYS, terrainRanges, TERRAIN_MARKETS } from './helixBundle.js';

/** A single-slot cache: get() returns the cached value while fresh, else one shared build. A failed build keeps serving the last good value (marked stale) for up to keepMs. */
export function slot(build, ttlMs, { now = () => Date.now(), keepMs = 24 * 3600e3 } = {}) {
  let val = null, at = 0, p = null;
  return async function get({ force = false } = {}) {
    if (!force && val && now() - at < ttlMs) return val;
    if (p) return p;
    p = (async () => {
      try { const v = await build(); val = v; at = now(); return v; }
      catch (e) { if (val && now() - at < keepMs) return { ...val, stale: true, error: e.message }; throw e; }
      finally { p = null; }
    })();
    return p;
  };
}

const POINTS_KEEP = 400, ROWS_KEEP = 40;
export function mountHelixRoutes(app, deps) {
  const { ownerOnly, r2GetJSON, r2ListKeys, r2Ok = () => true, archive, drill = async () => null, fetchRange = null, selfFetch, log = console, now = () => Date.now(), coreCbp = null, coreY2 = null, surpriseStore = null } = deps;
  const seriesOf = async keys => {
    const out = {};
    await Promise.all(keys.map(async k => { try { const j = await r2GetJSON(`archive/series/${k}.json`); if (j?.points) out[k] = j.points.slice(-POINTS_KEEP); } catch (e) { /* missing series = empty row */ } }));
    return out;
  };
  const send = (res, p, maxAge = 300) => p.then(j => { res.set('Cache-Control', `public, max-age=${maxAge}`); res.json(j); }).catch(e => res.status(500).json({ ok: false, error: e.message }));

  const g10 = slot(async () => {
    if (!r2Ok()) return { ok: false, error: 'R2 not configured' };
    // CORE BRAIN (2026-12-03): with coreY2 (server.js passes the y2 store read), every 2y leg is the core 2y store's (archive history of the same series before
    // its first point; GBP is now a true 2y, CHF gains a 2y); the archive is not rewritten. No store = empty 2y legs (no archive fallback).
    const series = await seriesOf([...G10_KEYS, 'fred/DGS2', 'fred/DGS10']);
    const core2y = coreY2 ? core2ySeries(await Promise.resolve().then(coreY2).catch(() => null), series) : null;
    return { ...buildG10Rates(series, { nowMs: now(), core2y }), builtAt: new Date(now()).toISOString(), source: coreY2 ? 'R2 archive/series (js/macroCapture.js, FRED archive); every 2y leg: the core 2y store (KV yield2y_daily_v1)' : 'R2 archive/series (js/macroCapture.js, FRED archive)' };
  }, 3600e3, { now });
  // GET /api/tic-holders: who holds US Treasuries, by country, latest month and the change over twelve (R2 archive/tables/tic, monthly, ~7 weeks late). The Money Globe's
  // "Who funds America" mode reads it. Core: wrapped engine 'tic-holders' (js/core/engines.js).
  const tic = slot(async () => {
    if (!r2Ok()) return { ok: false, error: 'R2 not configured', holders: [] };
    let j = null; try { j = await r2GetJSON('archive/tables/tic/major_foreign_holders.json'); } catch (e) { j = null; }
    return { ...buildTicHolders(j?.rows ?? []), builtAt: new Date(now()).toISOString(), source: 'US Treasury TIC, major foreign holders (R2 archive/tables/tic, js/g10FreeCapture.js)' };
    }, 6 * 3600e3, { now });
  // GET /api/country-money: who owes the world and who is owed, the yearly current account, and foreign buying of each country's shares and bonds (js/countryMoney.js; IMF and World Bank, quarterly).
  // The Currencies picture and two map layers read it. Core: wrapped engine 'country-money'. A build that used the saved copy is asked again after an hour.
  let moneyBad = 0; const moneySlot = slot(() => fetchCountryMoney({ now: now() }), 24 * 3600e3, { now, keepMs: 30 * 24 * 3600e3 });
  const money = async () => { const j = await moneySlot(); if (j.saved && now() - moneyBad > 3600e3) { moneyBad = now(); return moneySlot({ force: true }); } return j; };
  const funding = slot(async () => {
    if (!r2Ok()) return { ok: false, error: 'R2 not configured' };
    const [series, auctions] = await Promise.all([seriesOf(FUNDING_KEYS), (async () => {
      const o = {}; await Promise.all(AUCTION_KEYS.map(async ([, k]) => { try { const j = await r2GetJSON(`archive/tables/ust_auctions/${k}.json`); if (j?.rows) o[k] = j.rows.slice(-ROWS_KEEP); } catch (e) { /* none yet */ } })); return o;
    })()]);
    return { ...buildFundingBoard(series, auctions, { nowMs: now() }), builtAt: new Date(now()).toISOString(), source: 'R2 archive/series (NY Fed, OFR, FRED, Daily Treasury Statement) and archive/tables/ust_auctions' };
  }, 3600e3, { now });
  const rollHealth = slot(async () => {
    let j = null; try { j = r2Ok() ? await r2GetJSON('rates-legs/_health.json') : null; } catch (e) { j = null; }
    return { ...readRollHealth(j, { now: now() }), builtAt: new Date(now()).toISOString() };
  }, 600e3, { now });
  const stress = slot(async () => {
    if (!r2Ok()) return { ok: false, error: 'R2 not configured' };
    const days = {};
    for (const id of STRESS_IDS) {
      const keys = (await r2ListKeys(`archive/i15_${id}/`).catch(() => [])).filter(k => /\d{4}-\d{2}-\d{2}\.json$/.test(k)).sort().slice(-22);
      if (keys.length < STRESS_MIN_DAYS) { days[id] = keys.map(k => ({ date: k.match(/(\d{4}-\d{2}-\d{2})\.json$/)[1], t: [], c: [] })); continue; }   // too few: only count them, read nothing
      days[id] = (await Promise.all(keys.map(async k => { try { const j = await r2GetJSON(k); const p = j?.payload; return p?.c ? { date: j.date ?? k.match(/(\d{4}-\d{2}-\d{2})\.json$/)[1], t: p.t ?? [], c: p.c } : null; } catch (e) { return null; } }))).filter(Boolean);
    }
    return { ...buildStress(days), builtAt: new Date(now()).toISOString(), source: 'R2 archive/i15_MOVE, archive/i15_DXY (Yahoo 15-minute bars, js/macroCapture.js)' };
  }, 1800e3, { now });
  const dxyIce = async () => {
    const B = await drill(); const a = B?.series?.dxyIce, d = B?.dates;
    if (!Array.isArray(a) || !Array.isArray(d)) return { ok: false, error: 'no ICE dollar index in the drill bundle' };
    const pts = []; for (let i = 0; i < a.length; i++) if (a[i] != null) pts.push([d[i], a[i]]);
    const last = pts.at(-1), chg = h => (pts.length > h ? +(((last[1] / pts[pts.length - 1 - h][1]) - 1) * 100).toFixed(2) : null);
    return { ok: !!last, asOf: last?.[0] ?? null, last: last?.[1] ?? null, chg1dPct: chg(1), chg5dPct: chg(5), chg20dPct: chg(20), spark: pts.slice(-30), note: 'ICE dollar index rebuilt from its six OANDA legs (js/dxyIce.js), beside the Fed broad dollar.' };
  };
  const terrain = slot(async () => {
    if (!fetchRange) return { ok: false, error: 'OANDA_KEY not configured' };
    const t = now(), today = new Date(t).toISOString().slice(0, 10), from = new Date(t - 135 * 864e5).toISOString().slice(0, 10), bars = {}, failed = [];
    for (let k = 0; k < TERRAIN_MARKETS.length; k += 7) {
      await Promise.all(TERRAIN_MARKETS.slice(k, k + 7).map(async m => { try { bars[m.key] = await fetchRange(m.oanda, 'D', `${from}T00:00:00Z`, `${today}T23:59:59Z`); } catch (e) { failed.push(m.key); } }));
    }
    const tr = terrainRanges(bars, today);
    return { ok: Object.keys(tr.markets).length >= 3, asOf: new Date(t).toISOString(), from, to: today, markets: tr.markets, missing: tr.missing, failed };
  }, 600e3, { now });

  // ── THE WEEK programmes (owner-only): one bounded cache per week, one build in flight per week. OANDA daily bars for the 25 VOL markets (~200 days, for the usual week)
  // and 15-minute bars for the release markets; the rest is R2 (day records, scores, G10 series) and the server's own routes. ──
  const weekCache = new Map(), WEEK_KEEP = 6;
  const cached = (key, ttl, build) => {
    const hit = weekCache.get(key); if (hit?.val && now() - hit.at < ttl) return Promise.resolve(hit.val); if (hit?.p) return hit.p;
    const p = build().then(val => { weekCache.set(key, { at: now(), val }); while (weekCache.size > WEEK_KEEP) weekCache.delete(weekCache.keys().next().value); return val; })
      .catch(e => { const old = weekCache.get(key); if (old?.val) { weekCache.set(key, { at: old.at, val: old.val }); return { ...old.val, stale: true, error: e.message }; } weekCache.delete(key); throw e; });
    weekCache.set(key, { ...(hit ?? {}), p }); return p;
  };
  const self = (cookie, u) => selfFetch(u, { cookie }).catch(() => null);
  // CORE BRAIN (2026-12-03): central-bank pricing for the week blocks from the core store (js/core/cbPricing.js): in process when server.js passes coreCbp
  // (its _coreCbpStore), else the route /api/core/cb-pricing. Until 2026-12-02 these blocks read /api/cb-expectations.
  const cbCore = cookie => (coreCbp ? Promise.resolve().then(coreCbp).catch(() => null) : self(cookie, '/api/core/cb-pricing'));
  // CORE BRAIN (2026-12-03): the week's G10 2y moves from the core 2y store (helixWeekCore G10_2Y keys; 'core/...' keys are the store only, never read from R2)
  const g10Week = async () => {
    const s = r2Ok() ? await seriesOf(G10_2Y.map(x => x[1]).filter(k => !k.startsWith('core/'))) : {};
    if (!coreY2) return s;
    const c = core2ySeries(await Promise.resolve().then(coreY2).catch(() => null), s), out = { ...s };
    for (const [ccy, k] of G10_2Y) if (CORE2Y[ccy]) out[k] = c[ccy] ?? [];
    return out;
  };
  // CORE BRAIN (2026-12-03): positioning for the week blocks from the core COT store (js/core/cot.js): in process when server.js passes deps.coreCot
  // (its _coreCotStore), else the route /api/core/cot. Null when the core is down (no positioning block; no fallback to the series).
  const cotCore = cookie => (deps.coreCot ? Promise.resolve().then(deps.coreCot).catch(() => null) : self(cookie, '/api/core/cot'));
  const evList = j => (Array.isArray(j) ? j : Array.isArray(j?.events) ? j.events : []);
  const iso = ms => new Date(ms).toISOString().slice(0, 10);
  async function barsFor(markets, gran, fromIso, toIso) {
    const out = {}; if (!fetchRange) return out;
    for (let k = 0; k < markets.length; k += 7) await Promise.all(markets.slice(k, k + 7).map(async m => { try { out[m.key] = await fetchRange(m.oanda, gran, `${fromIso}T00:00:00Z`, `${toIso}T23:59:59Z`); } catch (e) { /* that market is missing */ } }));
    return out;
  }
  const r2day = async k => { try { return r2Ok() ? await r2GetJSON(k) : null; } catch (e) { return null; } };
  // the week's calendar: the core dataset (it keeps the week when the live ForexFactory pull is refused, as on 2026-12-12), then the live route's rows after it (next week)
  const weekEvents = async cookie => {
    const c = await self(cookie, '/api/core/event-calendar'), core = Array.isArray(c?.data?.events) ? c.data.events : [];
    const live = evList(await self(cookie, '/api/events'));
    if (!core.length) return live;
    const last = Math.max(0, ...core.map(e => Number(e.ms) || 0));
    return [...core, ...live.filter(e => Number(e?.ms) > last)];
  };
  function weekBlock(end, cookie) {
    return cached(`w|${end}`, 30 * 60e3, async () => {
      const t = now(), wk = lastWeek(end), mon = wk[0], fri = wk[4], addD = (d, n) => iso(Date.parse(`${d}T12:00:00Z`) + n * 864e5);
      const [daily, m15, recs, scores, ev, wm, core, cot, vixHist, rr, g10Series, feed] = await Promise.all([
        barsFor(TERRAIN_MARKETS, 'D', addD(mon, -200), addD(fri, 1)),
        barsFor(TERRAIN_MARKETS.filter(m => REACT_KEYS.includes(m.key)), 'M15', addD(mon, -1), addD(fri, 1)),
        Promise.all(wk.map(async d => [d, await r2day(`helix/days/${d}.json`)])), Promise.all(wk.map(async d => [d, await r2day(`helix/scores/${d}.json`)])),
        weekEvents(cookie), self(cookie, '/api/weekmap'), cbCore(cookie), self(cookie, '/api/desk-cot-history?weeks=26'), self(cookie, '/api/fredhistory?keys=vix,vix3m'),
        self(cookie, '/api/release-reactions'), g10Week(), self(cookie, '/api/calendar-feed'),
      ]);
      // the actuals the calendar no longer carries: each past high-impact print looked up once in the surprise store (/api/release-history; at most 12 lookups, inside this 30-minute cache)
      const history = {};
      for (const c of releaseCandidates(evList(ev), mon, fri, { now: t })) {
        const j = await self(cookie, `/api/release-history?country=${encodeURIComponent(c.country)}&event=${encodeURIComponent(c.event)}&n=4`);
        if (j?.found && Array.isArray(j.rows)) history[`${c.country}|${c.event}`] = j.rows.slice(0, 4).map(x => ({ ms: x.ms, actual: x.actual ?? null, z: x.z ?? null }));
      }
      const cotC = await cotCore(cookie);   // core cot (2026-12-03): the positioning block's numbers
      const wb = buildWeek({ end: fri, now: t, daily, m15, records: Object.fromEntries(recs.filter(x => x[1])), scores: Object.fromEntries(scores.filter(x => x[1])), events: evList(ev), weekmap: wm, core, cot, cotCore: cotC, vixHist, g10Series, reactions: [...(rr?.live ?? []), ...(rr?.recent ?? [])], printed: feed?.printed?.rows ?? [], history });
      // QUOTE THE CORE (2026-12-23): the week just done says the core's yields, slope and credit sentence, and carries its facts for the words; an older week keeps its own record
      const facts = deps.coreFacts && lastWeek(londonIso(t))[0] === mon ? await Promise.resolve().then(() => deps.coreFacts()).catch(() => null) : null;
      return facts && wb?.ok ? { ...wb, rates: weekRatesFromCore(wb.rates, facts), core: facts } : wb;
    });
  }
  app.get('/api/helix/week', ownerOnly, (req, res) => {
    res.set('Cache-Control', 'no-store');
    const q = String(req.query.end ?? ''), end = /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : londonIso(now());
    weekBlock(end, req.headers.cookie ?? '').then(j => res.json(j)).catch(e => res.status(500).json({ ok: false, error: e.message }));
  });
  app.get('/api/helix/week-ahead', ownerOnly, (req, res) => {
    res.set('Cache-Control', 'no-store');
    const q = String(req.query.start ?? '');
    weekAhead(/^\d{4}-\d{2}-\d{2}$/.test(q) ? q : londonIso(now()), req.headers.cookie ?? '').then(j => res.json(j)).catch(e => res.status(500).json({ ok: false, error: e.message }));
  });
  // THE WEEK AHEAD block, shared by the route above and the Letter's week-ahead issue (owner 2026-12-13: every video has its issue, from the same data)
  function weekAhead(day, cookie = '') {
    const wk = comingWeek(day);
    return cached(`a|${wk[0]}`, 20 * 60e3, async () => {
      // plus (owner, 29 Nov 2026: the first run explained nothing) the release study's rows for the usual 30-minute move after each big release, and four weeks of 15-minute bars
      // for the release markets: the size of an ordinary half hour that move is measured against
      const addD = (d, n) => iso(Date.parse(`${d}T12:00:00Z`) + n * 864e5);
      const [ev, core, cot, vixHist, wm, rr, st, last, rel, m15] = await Promise.all([self(cookie, '/api/events'), cbCore(cookie), self(cookie, '/api/desk-cot-history?weeks=26'),
        self(cookie, '/api/fredhistory?keys=vix,vix3m'), self(cookie, '/api/weekmap'), self(cookie, '/api/release-reactions'), stress().catch(() => null),
        weekBlock(iso(Date.parse(`${wk[0]}T12:00:00Z`) - 2 * 864e5), cookie).catch(() => null), self(cookie, '/api/release-layer1'),
        barsFor(TERRAIN_MARKETS.filter(m => REACT_KEYS.includes(m.key)), 'M15', addD(wk[0], -29), addD(wk[0], -2)).catch(() => ({}))]);
      const mv = st?.series?.MOVE, move = mv?.ok && Number.isFinite(+mv.last) ? { value: +mv.last } : null;
      const cotC = await cotCore(cookie);   // core cot (2026-12-03): the positioning block's numbers
      // 13 Dec 2026: just after a restart the calendar's first fetch outran the 20 s wait and the block came out with no week; it is asked once more (by then the
      // calendar module has its rows), and a block still without a calendar is not kept (below), so the next caller tries again
      let evs = evList(ev); if (!evs.length) evs = evList(await self(cookie, '/api/events'));
      const relRows = Array.isArray(rel?.rows) ? rel.rows : [];
      const blk = buildWeekAhead({ start: wk[0], now: now(), events: evs, core, cot, cotCore: cotC, vixHist, weekmap: wm, reactions: [...(rr?.live ?? []), ...(rr?.recent ?? [])], closures: closuresBetween(wk[0], wk[4]), last, move,
        relRows, m15 });
      // RELEASE SCENARIOS (owner 2026-12-13, js/core/releaseScenarios.js, served at /api/release-scenarios): above / in line / below for each big release, from the
      // surprise store's record and the release study's first half hour; the banks' first-half-hour size on the same ordinary-half-hour scale as the data releases
      if (blk?.ok !== false) {
        if (deps.coreFacts) blk.core = await Promise.resolve().then(() => deps.coreFacts()).catch(() => null);      // the same facts the daily programmes quote
        let store = null; try { store = surpriseStore ? await surpriseStore() : null; } catch (e) { log.warn?.('[helix] scenarios: surprise store', e.message); }
        const usual = (key, hm) => { const u = usualAt(m15?.[key], hm); return u > 0 ? u : null; };
        const cbSizes = releaseExplain((blk.meetings ?? []).map(x => ({ ...x, cb: false, big: true })), { relRows, usual, cap: 20 });
        const book = await loadBook().catch(() => null);      // the release book (2026-12-14): every release, every market, 2016-2025
        blk.scenarios = buildScenarios(blk, { relRows, book, historyOf: store ? (country, event) => releaseHistory(store, { country, event, n: 40, now: now() }) : () => null,
          cbSize: x => cbSizes.find(y => y.ccy === x.ccy && y.ms === x.ms)?.hist ?? null });
      }
      return blk;
    }).then(v => { if (v?.missing?.includes('calendar')) weekCache.delete(`a|${wk[0]}`); return v; });
  }

  // GET /api/release-scenarios?start=YYYY-MM-DD: the week's release scenarios (core layer 3, js/core/releaseScenarios.js), from the week-ahead block. History with its count.
  app.get('/api/release-scenarios', ownerOnly, (req, res) => {
    const start = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.start ?? '')) ? String(req.query.start) : londonIso(now());
    send(res, weekAhead(start, req.headers.cookie ?? '').then(b => b?.scenarios ?? { ok: false, error: b?.error ?? 'no week-ahead block' }), 120);
  });
  app.get('/api/g10-rates', (_req, res) => send(res, g10()));
  app.get('/api/tic-holders', (_req, res) => send(res, tic(), 3600));
  app.get('/api/country-money', (_req, res) => send(res, money(), 3600));
  app.get('/api/funding-board', (_req, res) => send(res, funding()));
  app.get('/api/vol-terrain', (_req, res) => send(res, terrain(), 120));
  app.get('/api/helix/roll-health', (_req, res) => send(res, rollHealth(), 120));
  app.get('/api/helix/stress', (_req, res) => send(res, stress()));

  // The bundle is fetched with the owner's own cookie, so every route's own login rules apply as if the HUD had asked. One build per 2 minutes, shared.
  let bundleSlot = null;
  app.get('/api/helix/bundle', ownerOnly, (req, res) => {
    const cookie = req.headers.cookie ?? '';
    bundleSlot ??= slot(() => buildHelixBundle({ fetchJson: u => selfFetch(u, { cookie: bundleSlot.cookie }), now, internal: { g10: () => g10(), funding: () => funding(), rollHealth: () => rollHealth(), stress: () => stress(), dxyIce } }), 120e3, { now, keepMs: 15 * 60e3 });
    bundleSlot.cookie = cookie;
    res.set('Cache-Control', 'no-store');
    bundleSlot({ force: req.query.force === '1' }).then(j => res.json(j)).catch(e => res.status(500).json({ ok: false, error: e.message }));
  });

  app.post('/api/helix/record', ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const c = cleanRun(req.body, { now: now() }); if (!c.ok) return res.status(400).json(c);
      if (!archive?.enabled) return res.json({ ok: false, error: 'R2 not configured' });
      if (!c.run.watcher) { try { c.run.watcher = watcherSummary(await selfFetch('/api/jarvis/watch', { cookie: req.headers.cookie ?? '' })); } catch (e) { c.run.watcher = null; } }
      const key = `helix/days/${c.date}.json`, w = await archive.putRecord(key, prev => mergeDayRecord(prev, c.date, c.part, c.run));
      res.json({ ok: !w.error, key, wrote: !!w.wrote, reason: w.reason ?? null, error: w.error ?? null, parts: w.doc ? Object.keys(w.doc.runs) : null });
    } catch (e) { log.warn?.('[helix-record]', e.message); res.status(500).json({ ok: false, error: e.message }); }
  });
  app.get('/api/helix/record', ownerOnly, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const date = String(req.query.date ?? ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ ok: false, error: 'date=YYYY-MM-DD' });
    try { const j = r2Ok() ? await r2GetJSON(`helix/days/${date}.json`) : null; res.json(j ? { ok: true, ...j } : { ok: false, error: 'no record for that day' }); }
    catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
  return { g10, funding, rollHealth, stress, terrain, weekBlock, weekAhead };      // weekBlock: the written weekly reads the same block as the video (owner 2026-12-12)
}
