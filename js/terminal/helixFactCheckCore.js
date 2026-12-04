// js/terminal/helixFactCheckCore.js: H.E.L.I.X. FACT CHECK, the pure half. Helix speaks numbers (a market's move, the 10-year yield, the 2s10s slope, the Fed path, HY OAS);
// a wrong feed would be repeated confidently. Each number Helix can speak is tagged where the words are written as a FACT ({ kind, key, value, date, cue }), the same way the
// scorer's claims are tagged, and here each fact is held against an INDEPENDENT second source the server already reads (no paid API):
//   mkt_move / mkt_close  OANDA daily closes (/api/drill-series)  vs  Yahoo daily closes (=X spot FX, futures and cash indices)
//   us_yield              FRED DGS5/DGS10/DGS30 (rates board)     vs  Yahoo ^FVX / ^TNX / ^TYX; the 2-year has no free second source (single-source)
//   us_curve (2s10s)      FRED                                    single-source (its 2-year leg has no second source)
//   fed_path              the core Fed path (/api/core/cb-pricing, ZQ meetings) vs  the Atlanta Fed market probability tracker (/api/fed-path, 3-month SOFR options)
//                         (CORE BRAIN, 2026-12-03: the primary was the /api/cb-expectations ZQ month rungs until 2026-12-02; the horizon is unchanged: the average
//                         rate priced over the 91 days from each tracker window's meeting, day by day, in bp)
//   vix                   FRED VIXCLS                             vs  Cboe's own VIX close
//   hy_oas                FRED (ICE BofA US high yield OAS)       single-source
//   g10_2y                the G10 capture (ECB, BoE, ...)         single-source (US 2y is FRED, the same as us_yield 2y)
// Outcomes: agrees | disagrees | single-source | no second source. A disagreeing number is not spoken (the planner drops the sentence; the podcast drops the fact), and the
// evening run flags the feed. DESCRIPTION ONLY: it checks what was read out, nothing about what markets will do. Pure: no fetch, no clock of its own, no Intl in loops.

const fin = v => typeof v === 'number' && Number.isFinite(v);
const r4 = v => (fin(v) ? Math.round(v * 1e4) / 1e4 : null);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** The kinds: what each number is, its unit, its tolerance (agrees when |a - b| <= max(abs, rel * |b|)) and the feed it is read from (the feed a disagreement flags). */
export const FACT_KINDS = {
  // FX: Yahoo's =X day ends at London midnight, two hours after the desk's 17:00 New York close; over 4 weeks of Nov 2026 the two moves differed by up to 0.2 pp (0.1 pp flagged
  // about one pair-day in six), so the move tolerance is 0.15 pp or 15%. A wrong feed (stale, mis-scaled, the wrong contract) is far outside that.
  mkt_move: { label: 'Market move, close to close', unit: 'pp', tol: { abs: 0.15, rel: 0.15 }, feed: 'oanda-daily', primary: 'OANDA daily closes (/api/drill-series)', second: 'Yahoo daily close (=X spot FX)' },
  mkt_close: { label: 'Market close (spot FX)', unit: 'price', tol: { rel: 0.0015 }, feed: 'oanda-daily', primary: 'OANDA daily closes (/api/drill-series)', second: 'Yahoo daily close (=X)' },
  us_yield: { label: 'US Treasury yield', unit: '%', tol: { abs: 0.03 }, feed: 'fred-yields', primary: 'FRED constant maturity (rates board)', second: 'Yahoo ^FVX / ^TNX / ^TYX' },
  us_curve: { label: 'US 2s10s slope', unit: 'bp', tol: { abs: 3 }, feed: 'fred-yields', primary: 'FRED DGS10 - DGS2 (rates board)', second: null },
  fed_path: { label: 'Fed path priced', unit: 'bp', tol: { abs: 7 }, feed: 'zq-fedpath', primary: 'core central-bank pricing, the Fed meeting path from ZQ 30-day fed funds futures (/api/core/cb-pricing)', second: 'Atlanta Fed market probability tracker (/api/fed-path)' },
  vix: { label: 'VIX close', unit: 'pts', tol: { abs: 0.3 }, feed: 'fred-vix', primary: 'FRED VIXCLS', second: 'Cboe VIX daily close' },
  hy_oas: { label: 'US high-yield OAS', unit: 'bp', tol: { abs: 3 }, feed: 'fred-credit', primary: 'FRED ICE BofA US HY OAS (/api/credit-board)', second: null },
  g10_2y: { label: 'G10 2-year yield', unit: '%', tol: { abs: 0.03 }, feed: 'g10-capture', primary: 'G10 capture (/api/g10-rates)', second: null },
};
export const FACT_KIND_IDS = Object.keys(FACT_KINDS);
export const OUTCOMES = ['agrees', 'disagrees', 'single-source', 'no second source'];
export const FEEDS = [...new Set(Object.values(FACT_KINDS).map(k => k.feed))];

/**
 * The desk market key -> its Yahoo ticker and drill-series key. ref: true = REFERENCE ONLY: Yahoo's futures and cash-index dailies close at a different time from the desk's 17:00
 * New York CFD close (gold and the Nasdaq differed beyond any useful tolerance on most days of Nov 2026), so their number is shown beside the fact but never disputes it. DAX,
 * FTSE and bitcoin are not paired at all.
 */
export const MARKET_SECOND = {
  EURUSD: { drill: 'eurusd', yahoo: 'EURUSD=X', fx: true }, GBPUSD: { drill: 'gbpusd', yahoo: 'GBPUSD=X', fx: true }, USDJPY: { drill: 'usdjpy', yahoo: 'JPY=X', fx: true },
  AUDUSD: { drill: 'audusd', yahoo: 'AUDUSD=X', fx: true }, USDCAD: { drill: 'usdcad', yahoo: 'CAD=X', fx: true }, USDCHF: { drill: 'usdchf', yahoo: 'CHF=X', fx: true },
  NZDUSD: { drill: 'nzdusd', yahoo: 'NZDUSD=X', fx: true },
  GOLD: { drill: 'gold', yahoo: 'GC=F', ref: true }, SPX500: { drill: 'spx', yahoo: '^GSPC', ref: true }, NQ: { drill: 'nq', yahoo: 'NQ=F', ref: true }, US2000: { drill: 'r2k', yahoo: '^RUT', ref: true }, WTICO: { drill: 'oil', yahoo: 'CL=F', ref: true },
};
/** Yields with a Yahoo second source (Yahoo quotes the yield in percent; an old x10 quote is scaled back). */
export const YIELD_SECOND = { '5y': '^FVX', '10y': '^TNX', '30y': '^TYX' };
export const YAHOO_TICKERS = [...new Set([...Object.values(MARKET_SECOND).map(m => m.yahoo), ...Object.values(YIELD_SECOND)])];

/** One fact made safe (unknown kinds dropped). */
export function cleanFact(f) {
  if (!f || typeof f !== 'object' || !FACT_KINDS[f.kind] || !fin(+f.value) || f.value === null || f.value === '') return null;
  const o = { kind: f.kind, key: String(f.key ?? '').replace(/[^A-Za-z0-9_@\-]/g, '').slice(0, 24) || 'x', value: r4(+f.value) };
  if (ISO.test(String(f.date ?? ''))) o.date = String(f.date);
  if (['d1', 'w1', 'level'].includes(f.horizon)) o.horizon = f.horizon;
  if (['close', 'bars', 'live'].includes(f.basis)) o.basis = f.basis;
  for (const k of ['cue', 'src']) if (f[k] != null) o[k] = String(f[k]).slice(0, 120);
  if (/^[a-z]{3,12}$/.test(String(f.part ?? ''))) o.part = f.part;
  if (Number.isInteger(f.item)) o.item = f.item;
  if (f.spoken === false) o.spoken = false;
  if (ISO.test(String(f.ref ?? ''))) o.ref = String(f.ref);
  if (ISO.test(String(f.from ?? ''))) o.from = String(f.from);      // a close-to-close move: the earlier close's date (the second source must have that same close)
  return o;
}
export const cleanFacts = a => (Array.isArray(a) ? a.slice(0, 80).map(cleanFact).filter(Boolean) : []);

// ── the facts a run speaks (tagged where the words are written) ──
/**
 * The facts of one plan (planBroadcast's { items }): the headline card's x.head.facts, a scene's x.scene.facts, and the lead's mover claim as an intraday move. A fact with a
 * `cue` counts as spoken only when the item's final text still holds the cue (the quick cut may have trimmed it). part = the programme's part of day.
 */
export function collectFacts(P, part = 'morning') {
  const out = [];
  (P?.items ?? []).forEach((x, i) => {
    const text = typeof x?.text === 'string' ? x.text : '';
    const list = [...(Array.isArray(x?.head?.facts) ? x.head.facts : []), ...(Array.isArray(x?.scene?.facts) ? x.scene.facts : [])];
    const c = x?.lead?.claim; if (c?.kind === 'mover_big' && c.key && fin(c.oc)) list.push({ kind: 'mkt_move', key: c.key, value: c.oc, basis: 'live', horizon: 'd1', src: 'OANDA candles (so far today)' });
    for (const f0 of list) { const f = cleanFact({ ...f0, part, item: i, spoken: f0.cue ? text.includes(f0.cue) : !!text }); if (f) out.push(f); }
  });
  return out;
}

// ── the feeds' own numbers (PRE-AIR: what the broadcast and the podcast are about to read) ──
const lastTwoOf = (dates, arr) => {
  if (!Array.isArray(arr) || !Array.isArray(dates)) return null;
  let i = arr.length - 1; while (i >= 0 && !fin(arr[i])) i--; let j = i - 1; while (j >= 0 && !fin(arr[j])) j--;
  return i >= 0 ? { last: arr[i], date: dates[i] ?? null, prev: j >= 0 ? arr[j] : null, prevDate: j >= 0 ? dates[j] ?? null : null } : null;
};
/** ZQ month rungs (YYYYMM -> % rate) averaged day by day over [fromIso, fromIso + days): bp, or null when a month is missing. */
export function zqWindowBp(rungs, fromIso, days = 91) {
  const by = new Map((Array.isArray(rungs) ? rungs : []).filter(r => /^\d{6}$/.test(String(r?.month)) && fin(+r.rate)).map(r => [String(r.month), +r.rate]));
  if (!by.size || !ISO.test(String(fromIso))) return null;
  let s = 0; const t0 = Date.parse(`${fromIso}T12:00:00Z`);
  for (let k = 0; k < days; k++) { const d = new Date(t0 + k * 864e5).toISOString(), m = by.get(d.slice(0, 4) + d.slice(5, 7)); if (m == null) return null; s += m; }
  return Math.round((s / days) * 1000) / 10;
}
/**
 * The core Fed meeting path (/api/core/cb-pricing data.banks.USD.meetings: { date, rate (% after that meeting), stepBp }) averaged day by day over [fromIso, fromIso + days),
 * the same window as zqWindowBp: bp, or null. A decision takes effect the day after it; before the first meeting the rate is the first meeting's rate less its step.
 * null when the path does not reach the window's last day (a meeting could fall inside it) or a rate is missing.
 */
export function coreWindowBp(meetings, fromIso, days = 91) {
  const rows = (Array.isArray(meetings) ? meetings : []).filter(m => ISO.test(String(m?.date ?? '').slice(0, 10))).map(m => ({ date: String(m.date).slice(0, 10), rate: +m.rate, step: +m.stepBp }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (!rows.length || !ISO.test(String(fromIso)) || rows.some(m => !fin(m.rate)) || !fin(rows[0].step)) return null;
  const t0 = Date.parse(`${fromIso}T12:00:00Z`), last = new Date(t0 + (days - 1) * 864e5).toISOString().slice(0, 10);
  if (rows.at(-1).date < last) return null;
  const base = rows[0].rate - rows[0].step / 100;
  let s = 0, j = -1;
  for (let k = 0; k < days; k++) { const d = new Date(t0 + k * 864e5).toISOString().slice(0, 10); while (j + 1 < rows.length && rows[j + 1].date < d) j++; s += j < 0 ? base : rows[j].rate; }
  return Math.round((s / days) * 1000) / 10;
}
/**
 * The primary numbers the programmes read, newest of each: feeds = { drill (/api/drill-series), rates (/api/rates-board), credit (/api/credit-board), vix ([{date,value}] FRED VIXCLS),
 * core (/api/core/cb-pricing; cbx, /api/cb-expectations, only when no core is passed), fedPath (/api/fed-path), g10 (/api/g10-rates) }. Returns facts [{ kind, key, value, date, horizon, src, ref? }].
 */
export function feedFacts(feeds = {}) {
  const out = [], push = f => { const c = cleanFact(f); if (c) out.push(c); };
  const D = feeds.drill;
  for (const [key, m] of Object.entries(MARKET_SECOND)) {
    const t = lastTwoOf(D?.dates, D?.series?.[m.drill]); if (!t) continue;
    if (fin(t.prev) && t.prev > 0 && !(D?.carried ?? []).includes?.(m.drill)) push({ kind: 'mkt_move', key, value: (t.last / t.prev - 1) * 100, date: t.date, from: t.prevDate, horizon: 'd1', basis: 'close', src: '/api/drill-series (OANDA)' });
    if (m.fx) push({ kind: 'mkt_close', key, value: t.last, date: t.date, horizon: 'level', src: '/api/drill-series (OANDA)' });
  }
  for (const t of feeds.rates?.tenors ?? []) if (['2y', '5y', '10y', '30y'].includes(t?.k) && fin(t.level)) push({ kind: 'us_yield', key: t.k, value: t.level, date: t.asOf, horizon: 'level', src: '/api/rates-board (FRED)' });
  const sl = (feeds.rates?.slopes ?? []).find(x => x?.k === '2s10s'); if (sl && fin(sl.bp)) push({ kind: 'us_curve', key: '2s10s', value: sl.bp, date: sl.asOf, horizon: 'level', src: '/api/rates-board (FRED)' });
  const hy = (feeds.credit?.rows ?? []).find(r => /high yield/i.test(r?.label ?? '') && /US/.test(r?.label ?? '')); if (hy && fin(hy.oas)) push({ kind: 'hy_oas', key: 'US', value: hy.oas, date: hy.asOf, horizon: 'level', src: '/api/credit-board (FRED)' });
  const vx = Array.isArray(feeds.vix) ? feeds.vix.filter(p => fin(p?.value)).at(-1) : null; if (vx) push({ kind: 'vix', key: 'VIX', value: vx.value, date: vx.date, horizon: 'level', src: '/api/fredhistory (VIXCLS)' });
  const usd = feeds.cbx?.banks?.USD, core = feeds.core ? (feeds.core.data?.banks?.USD ?? null) : undefined;
  for (const w of (feeds.fedPath?.ok !== false ? feeds.fedPath?.windows ?? [] : []).slice(0, 3)) {
    const ref = String(w?.ref ?? '').slice(0, 10);
    if (core !== undefined) {   // the core (since 2026-12-03); a core with no priced USD gives no fact, never the old rung
      const bp = core?.status === 'priced' ? coreWindowBp(core.meetings, ref) : null;
      if (bp != null) push({ kind: 'fed_path', key: `USD@${ref}`, ref, value: bp, date: String(core.source?.asOf ?? feeds.core.asOf ?? '').slice(0, 10), horizon: 'level', src: '/api/core/cb-pricing (core, ZQ meeting path), 3-month average from the meeting' });
      continue;
    }
    const bp = zqWindowBp(usd?.rungs, ref);
    if (bp != null) push({ kind: 'fed_path', key: `USD@${ref}`, ref, value: bp, date: String(feeds.cbx?.asOf ?? '').slice(0, 10), horizon: 'level', src: '/api/cb-expectations (ZQ), 3-month average from the meeting' });
  }
  for (const r of feeds.g10?.rows ?? []) if (r?.ccy && r.ccy !== 'USD' && fin(r.short?.value) && r.short?.tenor === '2y') push({ kind: 'g10_2y', key: r.ccy, value: r.short.value, date: r.short.date, horizon: 'level', src: `/api/g10-rates (${String(r.src ?? '').slice(0, 40)})` });
  return out;
}

// ── the second source ──
const ptsOf = a => (Array.isArray(a) ? a.filter(p => p && ISO.test(String(p.date)) && fin(p.value)) : []);
const at = (pts, date) => pts.find(p => p.date === date)?.value ?? null;
const before = (pts, date) => { let b = null; for (const p of pts) { if (p.date < date) b = p; else break; } return b; };
/**
 * The second source's value for a fact: S = { yahoo: { TICKER: [{date,value}] }, cboe: { VIX: [{date,value}] }, fedPath: /api/fed-path payload }.
 * { value, src } | { none: why } (the second source has no point for that date) | { single: why } (the kind or key has no second source).
 */
export function secondValue(f, S = {}) {
  const K = FACT_KINDS[f?.kind]; if (!K) return { none: 'unknown kind' };
  if (f.basis === 'live') return { none: 'an intraday figure: no independent intraday source to hold it against' };
  switch (f.kind) {
    case 'mkt_move': case 'mkt_close': {
      const m = MARKET_SECOND[f.key]; if (!m) return { single: 'no second source is paired for this market (its other closes print hours away from the desk close)' };
      if (f.kind === 'mkt_close' && !m.fx) return { single: 'closes are compared for spot FX only (futures and cash indices carry a basis)' };
      const pts = ptsOf(S.yahoo?.[m.yahoo]); if (!pts.length) return { none: `no Yahoo ${m.yahoo} closes` };
      if (!f.date) return { none: 'the fact has no date' };
      const v = at(pts, f.date); if (v == null) return { none: `Yahoo ${m.yahoo} has no close for ${f.date}` };
      if (f.kind === 'mkt_close') return { value: r4(v), src: `Yahoo ${m.yahoo}` };
      // the same two closes on both sides: a holiday one side trades and the other does not (Thanksgiving: OANDA's CFDs print, the cash index does not) is not a disagreement
      const p = f.from ? pts.find(x => x.date === f.from) ?? null : f.horizon === 'w1' ? before(pts, new Date(Date.parse(`${f.date}T12:00:00Z`) - 6 * 864e5).toISOString().slice(0, 10)) : before(pts, f.date);
      if (!p || !(p.value > 0)) return { none: f.from ? `Yahoo ${m.yahoo} has no close for ${f.from} (a holiday on one side)` : `Yahoo ${m.yahoo} has no earlier close` };
      if (!f.from && f.horizon !== 'w1' && (Date.parse(`${f.date}T12:00:00Z`) - Date.parse(`${p.date}T12:00:00Z`)) / 864e5 > 4) return { none: `Yahoo ${m.yahoo}'s earlier close is more than four days back` };
      const mv = r4((v / p.value - 1) * 100);
      if (m.ref) return { single: `reference only: Yahoo ${m.yahoo} (a different close time) says ${mv}` };
      return { value: mv, src: `Yahoo ${m.yahoo}` };
    }
    case 'us_yield': {
      const t = YIELD_SECOND[f.key]; if (!t) return { single: `no free second source for the US ${f.key} (FRED only)` };
      const pts = ptsOf(S.yahoo?.[t]); const v = f.date ? at(pts, f.date) : null; if (v == null) return { none: `Yahoo ${t} has no close for ${f.date ?? 'that date'}` };
      return { value: r4(v > 20 ? v / 10 : v), src: `Yahoo ${t}` };
    }
    case 'vix': {
      const pts = ptsOf(S.cboe?.VIX); const v = f.date ? at(pts, f.date) : null; if (v == null) return { none: `Cboe has no VIX close for ${f.date ?? 'that date'}` };
      return { value: r4(v), src: 'Cboe VIX' };
    }
    case 'fed_path': {
      const ref = f.ref ?? (String(f.key).split('@')[1] || null); if (!ref) return { none: 'no window date on the fact' };
      const w = (S.fedPath?.windows ?? []).find(x => String(x?.ref ?? '').slice(0, 10) === ref); if (!w || !fin(w.mean)) return { none: `the Atlanta Fed tracker has no window from ${ref}` };
      return { value: r4(w.mean), src: 'Atlanta Fed market probability tracker (3-month SOFR options)' };
    }
    default: return { single: `${K.label}: one source only` };
  }
}

/** Within tolerance? (agrees when |a - b| <= max(abs, rel * |b|)). */
export function withinTol(kind, a, b) {
  const t = FACT_KINDS[kind]?.tol ?? {}; if (!fin(a) || !fin(b)) return null;
  const lim = Math.max(t.abs ?? 0, (t.rel ?? 0) * Math.abs(b));
  return { ok: Math.abs(a - b) <= lim + 1e-9, diff: r4(a - b), lim: r4(lim) };
}
// CORE BRAIN quality gate (2026-12-04): the core dataset item each fact's number comes from. When the core WITHHOLDS that item (its quality check failed: an
// impossible value, a units fault, a dead series) the fact is not spoken, whatever the second source says. S.core = { dataset: quality.byKey } (pass | warn | fail).
export const CORE_ITEM = {
  us_yield: f => [['macro-series', `us${f.key}`]], us_curve: () => [['macro-series', 'us2y'], ['macro-series', 'us10y']], vix: () => [['macro-series', 'vix']],
  hy_oas: () => [['macro-series', 'hy']], fed_path: () => [['cb-pricing', 'USD']], g10_2y: f => [['yield-2y', String(f.key ?? '').toUpperCase()]],
};
/** 'dataset item' when the core withholds the fact's item, else null (no core verdict held = no gate). */
export function coreWithheld(f, core) {
  const m = CORE_ITEM[f?.kind]; if (!m || !core) return null;
  for (const [ds, k] of m(f)) if (core[ds]?.[k] === 'fail') return `${ds} ${k}`;
  return null;
}
/** One fact against its second source: { ...fact, outcome, second, secondSrc, diff, tol, why, feed }. */
export function checkFact(f, S = {}) {
  const K = FACT_KINDS[f?.kind]; if (!K) return null;
  const base = { ...f, feed: K.feed };
  const held = coreWithheld(f, S.core);
  if (held) return { ...base, outcome: 'disagrees', second: null, secondSrc: 'core quality check', why: `the core withholds ${held} (its quality check failed): not spoken` };
  const s = secondValue(f, S);
  if (s.single) return { ...base, outcome: 'single-source', why: s.single };
  if (s.none) return { ...base, outcome: 'no second source', why: s.none };
  const w = withinTol(f.kind, f.value, s.value);
  if (!w) return { ...base, outcome: 'no second source', why: 'not comparable' };
  return { ...base, outcome: w.ok ? 'agrees' : 'disagrees', second: s.value, secondSrc: s.src, diff: w.diff, tol: w.lim, why: w.ok ? `within ${w.lim} ${K.unit} of ${s.src}` : `${s.src} says ${s.value}; off by ${Math.abs(w.diff)} ${K.unit} (tolerance ${w.lim})` };
}
const tally = items => { const c = { agrees: 0, disagrees: 0, 'single-source': 0, 'no second source': 0 }; for (const x of items) c[x.outcome] = (c[x.outcome] ?? 0) + 1; return c; };
const byFeedOf = items => { const o = {}; for (const x of items) { if (x.outcome !== 'agrees' && x.outcome !== 'disagrees') continue; const e = (o[x.feed] ??= { checked: 0, disagrees: 0 }); e.checked++; if (x.outcome === 'disagrees') e.disagrees++; } return o; };
/** A disputed entry the narration reads: { kind, key, date, value, second, why }. */
const disputedOf = items => items.filter(x => x.outcome === 'disagrees').map(x => ({ kind: x.kind, key: x.key, date: x.date ?? null, value: x.value, second: x.second, why: x.why }));

/**
 * PRE-AIR: the feeds' newest numbers against their second sources. { at, items, counts, byFeed, disputed, note }. disputed is what the broadcast and the podcast must not speak.
 */
export function checkFeeds(feeds, S, { now = Date.now() } = {}) {
  const items = feedFacts(feeds).map(f => checkFact(f, S)).filter(Boolean);
  return { at: new Date(now).toISOString(), items, counts: tally(items), byFeed: byFeedOf(items), disputed: disputedOf(items),
    note: 'Each number the programmes read, held against an independent second source. A disagreeing number is not spoken. Description check only.' };
}

/**
 * POST-AIR: the facts a day's record spoke (helix/days/<date>.json runs[part].facts, plus the headline card's facts on older records) checked against the second sources.
 * A Fed fact spoken as a total ("about 70 basis points of hikes") takes the day's feed check for the priced Fed path (the two sources price different windows). feedCheck: checkFeeds() of the evening.
 * Returns { date, at, spoken: [...], counts, byFeed, feed: feedCheck summary, disputedFeeds: [feed ids] }.
 */
export function checkRecord(record, S, { feedCheck = null, now = Date.now() } = {}) {
  const facts = [], seen = new Set();
  for (const [part, run] of Object.entries(record?.runs ?? {})) {
    const list = [...cleanFacts(run?.facts), ...(run?.facts ? [] : cleanFacts(run?.headline?.facts).map(f => ({ ...f, part })))];
    for (const f of list) { if (f.spoken === false) continue; const id = `${part}|${f.kind}|${f.key}|${f.date ?? ''}|${f.value}`; if (seen.has(id)) continue; seen.add(id); facts.push({ ...f, part: f.part ?? part }); }
  }
  const fedFeed = (feedCheck?.items ?? []).filter(x => x.kind === 'fed_path' && (x.outcome === 'agrees' || x.outcome === 'disagrees'));
  const spoken = facts.map(f => {
    if (f.kind === 'fed_path' && !f.ref && !String(f.key).includes('@')) {
      if (!fedFeed.length) return { ...f, feed: FACT_KINDS.fed_path.feed, outcome: 'no second source', why: 'no window of the priced Fed path could be held against the Atlanta Fed tracker today' };
      const bad = fedFeed.filter(x => x.outcome === 'disagrees');
      return { ...f, feed: FACT_KINDS.fed_path.feed, outcome: bad.length ? 'disagrees' : 'agrees', why: bad.length ? `the priced Fed path disagrees with the Atlanta Fed tracker at ${bad.map(x => x.ref).join(', ')}` : `the priced Fed path agrees with the Atlanta Fed tracker at ${fedFeed.length} window(s)` };
    }
    return checkFact(f, S);
  }).filter(Boolean);
  const feedDis = feedCheck?.byFeed ? Object.entries(feedCheck.byFeed).filter(([, v]) => v.disagrees > 0).map(([k]) => k) : [];
  const spokenDis = [...new Set(spoken.filter(x => x.outcome === 'disagrees').map(x => x.feed))];
  return { date: record?.date ?? null, at: new Date(now).toISOString(), spoken, counts: tally(spoken), byFeed: byFeedOf(spoken),
    feed: feedCheck ? { at: feedCheck.at, counts: feedCheck.counts, byFeed: feedCheck.byFeed, disputed: feedCheck.disputed, items: feedCheck.items } : null,
    disputedFeeds: [...new Set([...feedDis, ...spokenDis])],
    note: 'The numbers Helix spoke today, each held against an independent second source after the close. Description check only, not a trading record.' };
}

/** The rolling fact-check summary (helix/factcheck/_summary.json): per date { spoken counts, byFeed (spoken and feed merged) }, the last keepDays dates. */
export function mergeFactSummary(prev, day, { keepDays = 120, now = Date.now() } = {}) {
  const days = { ...(prev?.days ?? {}) };
  if (day?.date) {
    const feeds = {};
    for (const src of [day.byFeed ?? {}, day.feed?.byFeed ?? {}]) for (const [k, v] of Object.entries(src)) { const e = (feeds[k] ??= { checked: 0, disagrees: 0 }); e.checked += v.checked ?? 0; e.disagrees += v.disagrees ?? 0; }
    days[day.date] = { spoken: day.counts ?? {}, feeds };
  }
  const keep = Object.keys(days).sort().slice(-keepDays), kept = Object.fromEntries(keep.map(d => [d, days[d]]));
  return { updatedAt: new Date(now).toISOString(), from: keep[0] ?? null, to: keep.at(-1) ?? null, nDays: keep.length, days: kept };
}

// ── what the narration does with a disputed number ──
/** Is (kind, key) in the disputed list? A market dispute covers both its move and its close; a fed_path dispute on any window covers the Fed's spoken path. */
export function isDisputed(disputed, kind, key) {
  const L = Array.isArray(disputed) ? disputed : Array.isArray(disputed?.disputed) ? disputed.disputed : [];
  return L.some(d => {
    if (!d) return false;
    if ((kind === 'mkt_move' || kind === 'mkt_close') && (d.kind === 'mkt_move' || d.kind === 'mkt_close')) return d.key === key;
    if (kind === 'fed_path' && d.kind === 'fed_path') return String(d.key).split('@')[0] === String(key).split('@')[0];
    if (kind === 'us_curve' && d.kind === 'us_yield' && (d.key === '2y' || d.key === '10y')) return true;     // a disputed leg disputes the slope
    return d.kind === kind && d.key === key;
  });
}
/** Sentences: a stop followed by a space ends one, so "4.61 percent" stays whole. */
export const sentencesOf = text => String(text ?? '').trim().split(/(?<=[.!?])\s+(?=\S)/).filter(Boolean);
/** The text with every sentence that holds one of the cues removed ('' when nothing is left). */
export function dropSentences(text, cues) {
  const C = (cues ?? []).filter(c => c && String(c).length >= 2); if (!C.length) return String(text ?? '');
  return sentencesOf(text).filter(s => !C.some(c => s.includes(c))).join(' ').trim();
}
/** The podcast fact ids a disputed list rules out (helixPodcastCore buildFactPack's ids). */
export function podcastDropIds(disputed) {
  const out = new Set(), d = (k, key) => isDisputed(disputed, k, key);
  if (d('vix', 'VIX')) out.add('vix');
  if (d('us_yield', '2y') || d('us_yield', '10y')) out.add('us2y');
  if (d('fed_path', 'USD')) { out.add('path-USD'); out.add('m12-USD'); out.add('fed-window'); }
  return out;
}

/** The fact-check line for the Diary panel and the Media card: "0 numbers disputed" / "1 number disputed (gold close)". */
export function disputedText(day) {
  const n = day?.counts?.disagrees ?? 0, items = (day?.spoken ?? []).filter(x => x.outcome === 'disagrees');
  return n ? `${n} number${n === 1 ? '' : 's'} disputed (${items.slice(0, 3).map(x => `${FACT_KINDS[x.kind]?.label ?? x.kind} ${x.key}`).join(', ')})` : '0 numbers disputed';
}
