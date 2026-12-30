// S/R ZONES — routes (logic: js/srZones.js). SIDE BY SIDE with the OI tiers / Confluence Zones / OI levels exports: nothing here changes them,
// nothing here is read by a bot. Read-only: KV reads (oi_store, oi_store_cmdty via the server's helpers), the in-memory forecast, the desk book,
// and OANDA M5 candles (with tick volume) for the London-midnight open, live spot and the volume profile.
//
//   GET /api/sr-zones/export?pair=<oi key | forecast name | comma list | all>   text for pine/SR Zones.pine (one block for every instrument; parts only past 40,000 characters)
//   GET /api/sr-zones?pair=...                                                    the same as JSON, for the pages
import { candles as oandaCandlesRaw } from './core/oanda.js';   // the one OANDA price service (core layer 0)
import { oiStoreToLevels } from './oiConfluence.js';
import { readKey as readOiKey } from './core/oi.js';
import { oiFuturesTermsPrice, oiPlacedByFuture } from './oi.js';
import { liveBook } from './liveBook.js';
import { priceDigits } from './hedgingBooks.js';
import { tvTickers } from './deskBookPine.js';
import { wallReachability, reachLabel } from './oiReachability.js';
import { buildIntradayContext } from './forecastPathCore.js';
import { londonDay, londonOpen, volumeProfileLevels, oiLegs, gexPeakLegs, stretchContext, forecastLegs, deskLegs, profileLegs, buildSrZones, gexContext, cotContext,
  formatExport, splitParts, partsText, SRZ_HEADER, describeSrZone, zoneTouchState, zoneRead, bookFresh } from './srZones.js';

const TTL = 5 * 60_000;
const _hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });   // one formatter (per-call Intl objects leaked ICU memory on Railway)
const hhmm = sec => _hm.format(new Date(sec * 1000));
const NOT_IN_ALL = /^(CORN|SOYBN|WHEAT|SUGAR|XPT|XPD)/i;   // same exclusions as the OI Profile paste's pair=all
// micro / currency futures the chart might be on, beyond js/deskBookPine.js tvTickers
const EXTRA_ALIASES = { GOLD: ['MGC1!', 'MGC'], NQ: ['MNQ1!', 'MNQ'], SPX500: ['MES1!', 'MES'], US30: ['MYM1!', 'MYM'], US2000: ['M2K1!', 'M2K'],
  SILVER: ['SIL1!', 'SIL'], WTI: ['MCL1!', 'MCL'], EURUSD: ['6E1!', '6E', 'M6E1!', 'M6E'], GBPUSD: ['6B1!', '6B', 'M6B1!', 'M6B'], AUDUSD: ['6A1!', '6A', 'M6A1!', 'M6A'] };
const parse = raw => { if (!raw) return {}; const p = typeof raw === 'string' ? JSON.parse(raw) : raw; return p?.data ?? p ?? {}; };
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/**
 * deps: kv · getForecast() → forecastState.latest · forecastKeyForPair(pair) · oandaFor(storeKey) → OANDA symbol | null ·
 * ivLadders(store) → { forecastName: ladder } · cotForExport() · deskCards() → { date, cards: { forecastName: { rating, card|null } }, reason? }
 */
// oiProfileFor(storeKey, inst) → { gammaPeak, regime, dayMove } | null: the OI Profile built exactly as /api/oi-profile/export builds it (the build the
// oi-profile-lines study replayed), so the gamma peak and PIN/BREAKOUT behind the zone read are the tested ones (2026-11-24).
export function createSrZones({ kv, getForecast, forecastKeyForPair, oandaFor, ivLadders = async () => ({}), cotForExport = async () => null, deskCards = async () => ({ cards: {} }), coreOi = async () => null, oiProfileFor = () => null, fetchImpl = fetch, log = console }) {
  const barCache = new Map(), itemCache = new Map();
  let ivCache = { at: 0, v: null }, deskCache = { at: 0, v: null }, cotCache = { at: 0, v: null };

  async function m5(osym) {
    const c = barCache.get(osym); if (c && Date.now() - c.at < TTL) return c.bars;
    if (!process.env.OANDA_KEY) return null;
    const all = (await oandaCandlesRaw(osym, { granularity: 'M5', count: 5000, price: 'M' }, { timeoutMs: 20_000, label: `OANDA ${osym} HTTP`, fetchImpl })).filter(x => x.mid).map(x => ({ time: Math.floor(Date.parse(x.time) / 1000), open: +x.mid.o, high: +x.mid.h, low: +x.mid.l, close: +x.mid.c, volume: +x.volume || 0, complete: !!x.complete }));
    barCache.set(osym, { at: Date.now(), bars: all });
    return all;
  }
  const once = async (ref, fn) => { if (ref.v && Date.now() - ref.at < TTL) return ref.v; const v = await fn(); ref.at = Date.now(); ref.v = v; return v; };

  async function loadStore() {
    const store = parse(await readOiKey(kv, 'oi_store', { kvSafe: true }));   // core read (js/core/oi.js); parse keeps its {} fallback
    const cm = parse(await readOiKey(kv, 'oi_store_cmdty', { kvSafe: true }));
    for (const [k, v] of Object.entries(cm || {})) if (!(k in store)) store[k] = v;
    const core = await coreOi().catch(() => null), failed = core?.quality?.byKey ?? {};
    for (const k of Object.keys(store)) if (failed[k] === 'fail') delete store[k];   // a book the core withholds makes no zones (2026-12-23: GBP/USD and US30 were still served)
    return { store, core: core?.data?.markets ?? {} };
  }
  const fkOf = k => { try { return forecastKeyForPair(k); } catch { return null; } };

  function resolveKeys(store, pairQ) {
    const want = String(pairQ || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!want.length) return null;
    const keys = Object.keys(store).filter(k => oandaFor(k));
    if (want[0].toLowerCase() === 'all') return keys.filter(k => !NOT_IN_ALL.test(norm(k)));
    const aliasFk = { NQ: 'NQ', NAS100: 'NQ', GOLD: 'GOLD', XAU: 'GOLD', SPX: 'SPX500', ES: 'SPX500', DOW: 'US30', DJI: 'US30', RUT: 'US2000', RTY: 'US2000' };
    return want.map(w => keys.find(k => k === w || norm(k) === norm(w) || (fkOf(k) && (fkOf(k) === fkOf(w) || fkOf(k) === aliasFk[norm(w)])))).filter(Boolean);
  }

  function addTouch(done, k, sup, res) {
    const bars = done.slice(-2000);   // the window the OI export's reachability uses
    if (bars.length < 400) return;
    const edge = [...sup.map(z => ({ z, price: z.hi })), ...res.map(z => ({ z, price: z.lo }))];
    const uniq = [...new Map(edge.map(e => [e.price.toFixed(8), e.price])).values()];
    const rows = wallReachability(buildIntradayContext(bars, {}), bars.length, uniq.map(price => ({ price })), 48, { nPaths: 300, instrument: k });
    const lab = new Map(rows.map(r => [r.price.toFixed(8), reachLabel(r, 5).replace(/~\?$/, '')]));   // '~?' = no ETA estimate: drop it
    for (const e of edge) e.z.touch = lab.get(e.price.toFixed(8)) || '<1%';
  }

  async function buildItem(k, inst, ctx) {
    const missing = [];
    const fk = fkOf(k), fc = fk ? ctx.forecast?.instruments?.[fk] : null;
    const name = fk || norm(k);
    const osym = oandaFor(k);
    let bars = null;
    try { bars = osym ? await m5(osym) : null; } catch (e) { log.warn?.('[sr-zones]', k, e.message); }
    const done = (bars || []).filter(b => b.complete);
    const today = londonDay(Date.now() / 1000);
    const lastBar = (bars || [])[bars?.length - 1];
    const spot = Number.isFinite(lastBar?.close) ? lastBar.close : inst.spot;
    if (!(spot > 0)) return null;
    let sigma = fc?.ladder?.sigma_used_pct > 0 ? spot * fc.ladder.sigma_used_pct / 100 : null;
    if (!sigma && inst.expectedMove?.daily > 0) { sigma = +inst.expectedMove.daily; missing.push('forecast σ (implied daily move used)'); }
    if (!sigma) return null;
    const open = done.length ? londonOpen(done, today) : null;
    const legs = [];
    // OI + gamma
    // The option legs come from the book as the Options tab draws it (js/oi.js oiPlacedByFuture, the same call /api/oi-store and the core make): each expiry on the future
    // it settles into, days to expiry counted to the expiry date. The raw record rounds an index or gold expiry up a day, which is how this ladder said "30d" and "4d"
    // beside the tab's "29d" and "3d" (site review 2026-12-28). The OI Profile's gamma peak below keeps the stored record: its pin is scored forward on that basis.
    const instP = (() => { try { return oiPlacedByFuture({ ...inst, pair: inst.pair || k }) || inst; } catch (e) { log.warn?.('[sr-zones] placed', k, e.message); return inst; } })();
    // an expiry that has stopped trading is not a level (js/liveBook.js, the same book the Options tab's panels draw); days are counted from today
    const instL = (() => { try { return liveBook(k, instP) || instP; } catch (e) { log.warn?.('[sr-zones] live book', k, e.message); return instP; } })();
    const oi = [...oiLegs((oiStoreToLevels(instL) || []).filter(l => Number.isFinite(l?.price) && l.price > 0), instL, spot), ...gexPeakLegs(instL, spot)];
    // the OI Profile's gamma peak (the one line with a candidate read) as its own gamma leg
    let prof = null;
    try { prof = oiProfileFor(k, inst); } catch (e) { log.warn?.('[sr-zones] profile', k, e.message); }
    if (Number.isFinite(prof?.gammaPeak) && prof.gammaPeak > 0) oi.push({ price: prof.gammaPeak, kind: 'gamma', family: 'gamma', type: 'gamma_peak', label: 'gamma peak (OI Profile)' });
    if (!oi.some(l => l.family === 'oi')) missing.push('oi');
    if (!oi.some(l => l.family === 'gamma')) missing.push('gamma');
    legs.push(...oi);
    // forecast + IV-adjusted ladders, anchored at the London-midnight open
    if (fc?.ladder && open > 0) legs.push(...forecastLegs(fc.ladder, open)); else missing.push(fc?.ladder ? 'forecast (no London open yet)' : 'forecast');
    const ivl = fk ? ctx.iv?.[fk] : null;
    if (ivl && open > 0) legs.push(...forecastLegs(ivl, open, 'iv')); else missing.push('iv');
    // desk
    const dk = fk ? ctx.desk?.cards?.[fk] : null;
    const dl = dk?.card ? deskLegs(dk.card) : [];
    if (dl.length) legs.push(...dl); else missing.push(dk ? 'desk (no plan levels)' : 'desk');
    // volume profile
    const vp = done.length ? volumeProfileLevels(done, { spot, sigma, today }) : { npoc: [], hvn: [], lvn: [], reason: 'no bars' };
    const pl = profileLegs(vp);
    if (pl.length) legs.push(...pl); else missing.push('profile');
    const zones = buildSrZones({ spot, sigma, legs });
    // the "core OI levels" option: OI + gamma levels only, merged only where two sit on (almost) the same price
    const coreZones = buildSrZones({ spot, sigma, legs: oi, opts: { radius: 0.03, maxSpan: 0.06, maxTiers: 8 } });
    // the near edge of each zone gets the calibrated P(touch within 4h) the OI levels export uses (js/oiReachability.js, per-instrument curve)
    try { addTouch(done, k, [...zones.support, ...coreZones.support], [...zones.resistance, ...coreZones.resistance]); } catch (e) { log.warn?.('[sr-zones] touch', k, e.message); }
    // today's read per zone: what it has done since the London open (the study's 0.25σ arm/race on M5) and what the data says about the next touch
    const since = (() => { const b = done.find(x => londonDay(x.time) === today); return b ? b.time : Infinity; })();
    const rs = prof?.dayMove > 0 ? prof.dayMove : sigma;
    const fresh = bookFresh(inst.savedAtMs, today), capSec = fresh ? inst.savedAtMs / 1000 : null;
    for (const [side, arr] of [['S', zones.support], ['R', zones.resistance], ['S', coreZones.support], ['R', coreZones.resistance]])
      for (const z of arr) z.read = zoneRead(z, zoneTouchState(done, z.lo, z.hi, rs, since), { regime: prof?.regime ?? null, side, hhmm, fresh,
        bookTouches: fresh ? zoneTouchState(done, z.lo, z.hi, rs, capSec).touches : null });
    if (prof?.regime && !fresh) missing.push('★ read (OI book not from this morning)');
    // futures basis (futures − spot) when the conversion is a plain shift; inverted (USD/JPY…) and unit-scaled (grains) books get none
    const fut = oiFuturesTermsPrice(spot, inst);
    const basisOk = Number.isFinite(inst.basis) && Number.isFinite(fut) && Math.abs(fut / spot - 1) < 0.05;
    const basis = basisOk ? fut - spot : null;
    let aliases = [...new Set([...tvTickers(name), ...(EXTRA_ALIASES[name] || []), norm(k)])];
    if (!basisOk) aliases = aliases.filter(a => !a.includes('!') && !aliases.includes(`${a}1!`));
    // the capture writes basisAtMs and the intraday re-basis writes basisAt: the age is from the newer of the two (the ladder said "17.2h old" for a gap re-read minutes before, 2026-12-28)
    const basisAt = Math.max(...[inst.basisAt, inst.basisAtMs].filter(Number.isFinite)), basisAgeH = Number.isFinite(basisAt) ? +((Date.now() - basisAt) / 3.6e6).toFixed(1) : null;
    return {
      key: k, name, aliases, spot, sigma, basis, basisAgeH, date: today, digits: priceDigits(k, spot),
      // which one-day size `sigma` is, so the page can say it (three "one-day" figures for gold stood side by side on 2026-12-28): the vol forecast's σ for `session`,
      // after its event multiplier, times the live price; or the option book's implied daily move when there is no forecast
      sigmaOf: fc?.ladder?.sigma_used_pct > 0
        ? { source: 'forecast', pct: fc.ladder.sigma_used_pct, dailyPct: fc.ladder.sigma_daily_pct ?? null, eventMult: fc.ladder.event_mult ?? null, session: ctx.forecast?.session_date ?? null }
        : { source: 'implied', pct: +(sigma / spot * 100).toFixed(2), dailyPct: null, eventMult: null, session: null },
      // the main expiry the ladder's option legs are read from, as this route holds it: its code, day count, walls and max pain. The live check (server.js _pcRun)
      // holds these against the core option book, so the ladder and the Options tiles cannot drift apart unseen.
      mainExpiry: { code: instP.primaryExpiry?.code ?? null, dte: Number.isFinite(instP.dte) ? instP.dte : null, dteNow: Number.isFinite(instL.dte) ? instL.dte : null, over: instL.mainGone ?? null,
        callWall: instP.callWall > 0 ? instP.callWall : null, putWall: instP.putWall > 0 ? instP.putWall : null, maxPain: instP.maxPain > 0 ? instP.maxPain : null },
      gamma: ctx.core?.[k]?.gamma ?? null, finished: (instL.finished ?? []).map(x => x.expiry), regime: prof?.regime ?? null, gammaPeak: prof?.gammaPeak ?? null, gammaPeakBook: prof?.book ?? null, gpSince: fresh ? inst.savedAtMs : null,
      gex: gexContext(ctx.core?.[k]), cot: cotContext(fk ? ctx.cot?.[fk] : null), desk: dk?.rating || null,
      stretch: stretchContext({ spot, open, sigma, ladder: fc?.ladder, cot: fk ? ctx.cot?.[fk] : null }),
      open, missing, zones, coreZones, profile: { npoc: vp.npoc, hvn: vp.hvn, lvn: vp.lvn, sessions: vp.sessions, binWidth: vp.binWidth, reason: vp.reason || null },
      oiSavedAt: inst.savedAt || null,
    };
  }

  async function build(pairQ, { core = false } = {}) {
    const forecast = getForecast();
    const { store, core: coreMarkets } = await loadStore();
    const keys = resolveKeys(store, pairQ);
    if (keys == null) return { error: 400, msg: 'Give ?pair=gold (or nq, XAU/USD, NAS100_USD, a comma list, or all).' };
    if (!keys.length) return { error: 404, msg: `No OI record for ${pairQ}.` };
    const ctx = { forecast, core: coreMarkets };
    ctx.iv = await once(ivCache, async () => { try { return await ivLadders(store); } catch (e) { log.warn?.('[sr-zones] IV ladders:', e.message); return {}; } });
    ctx.cot = await once(cotCache, async () => (await cotForExport().catch(() => null)) || {});
    ctx.desk = await once(deskCache, async () => { try { return await deskCards(); } catch (e) { log.warn?.('[sr-zones] desk:', e.message); return { cards: {} }; } });
    const items = [];
    const one = async k => {
      const c = itemCache.get(k); if (c && Date.now() - c.at < TTL) return c.item;
      const item = await buildItem(k, store[k], ctx);
      if (item) itemCache.set(k, { at: Date.now(), item });
      return item;
    };
    const res = await Promise.race([Promise.all(keys.map(k => one(k).catch(e => { log.warn?.('[sr-zones]', k, e.message); return null; }))), new Promise(r => setTimeout(() => r(null), 45_000))]);
    for (const it of res || keys.map(k => itemCache.get(k)?.item)) if (it) items.push(it);
    if (!items.length) return { error: 404, msg: 'No zones could be built (no spot/σ for the instruments asked for).' };
    const generated = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
    const text = formatExport(core ? items.map(it => ({ ...it, zones: it.coreZones, missing: it.missing.filter(m => m === 'oi' || m === 'gamma') })) : items, { generated });
    // one paste box: Pine v6 strings hold 40,960 characters (all 16 books ~15k); split only past that
    const parts = text.length > 40000 ? splitParts(text, 40000) : [text];
    return { items, text, parts, generated };
  }

  function mount(app) {
    app.get('/api/sr-zones/export', async (req, res) => {
      try {
        res.set('Cache-Control', 'no-store');
        const r = await build(req.query.pair, { core: String(req.query.mode || '') === 'core' });
        if (r.error) return res.status(r.error).type('text/plain').send(r.msg);
        res.type('text/plain').send(r.parts.length > 1 ? partsText(r.parts) : r.text);
      } catch (e) { res.status(500).type('text/plain').send(`S/R zones error: ${e.message}`); }
    });
    app.get('/api/sr-zones', async (req, res) => {
      try {
        res.set('Cache-Control', 'no-store');
        const r = await build(req.query.pair || 'all');
        if (r.error) return res.status(r.error).json({ ok: false, error: r.msg });
        res.json({ ok: true, header: SRZ_HEADER, generated: r.generated, nParts: r.parts.length,
          // `regime` (the OI Profile's own strongest-expiry sign, an input of the forward test) is served as recordRegime: the state to show is `gamma`
          items: r.items.map(({ regime, ...it }) => ({ ...it, recordRegime: regime, notes: { support: it.zones.support.map(z => describeSrZone(z, 'S', it.digits)), resistance: it.zones.resistance.map(z => describeSrZone(z, 'R', it.digits)) } })) });
      } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
    });
  }
  return { mount, build };
}
