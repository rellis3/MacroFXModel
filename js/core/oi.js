// js/core/oi.js: CORE BRAIN, layer 1. Dataset: OPTIONS OPEN INTEREST (CME settlements per market: walls, max pain, gamma, P/C, implied move).
//
// WHY THIS FILE EXISTS (2026-12-04, plans/archive/core_duplicate_reads.md family 4; owner: "Lego bricks plugged into an underlying architecture of data").
// The OI store (KV oi_store, 1.4 MB: FX, gold, indices; KV oi_store_cmdty: oil, gas, grains, metals) is written by the OI paste/scrape pipeline and
// read by 19 separate pieces of code (desk, vol forecast zones, OI levels/today, SR zones, hedging, morning brief, the switched-off OI bots ...),
// each parsing the blob itself. This file is the data layer's ONE read of it: the same fields, values copied unchanged (no maths), one shape, with
// the quant check in front. Readers move onto it one at a time, proven identical first. The OI maths that WRITE the store are not touched here.
//
// THE ONE SHAPE, per market (data.markets[KEY], KEY as the store keys it: 'EUR/USD', 'XAU/USD', 'NAS100_USD', ...): settlement day (oiAsOf), saved time,
// spot and futures (basis, price scale), the primary expiry and its days to expiry, max pain, call and put walls (strike and OI), gamma flip, GEX/DEX,
// the gamma state, put/call ratio and totals, the implied move, ATM IV, risk reversal and term-structure shape.
//
// THE GAMMA STATE (2026-12-23): data.markets[KEY].gamma is the site's ONE answer to "are dealers estimated long or short gamma here now"
// (js/gammaState.js: definition, book, price and time it was evaluated at, switch price, evidence). It is the one field this file computes; `regime` is the
// same answer in the old machine codes (PIN = long, BREAKOUT = short) for readers that still branch on them. fullBookGex stays the stored number.
// THE LEVEL LIST (2026-12-29): data.markets[KEY].levels is every option level of the market, each with its kind, the book (which expiries) it was read from, its price, the
// exchange strike and whether it is one of the site's headline levels (js/core/oiLevels.js; the names are js/optionLevels.js). Option lines, the Pair card, the gamma chart and the
// Chart tab read it.
// Commodities from oi_store_cmdty are added only where oi_store has no such key (the rule /api/oi-store?cmdty=1 uses).
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/oi.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { gammaStateOf } from '../gammaState.js';
import { oiExpiryBasis, oiPlacedByFuture, oiFuturesTermsPrice } from '../oi.js';
import { levelListOf } from './oiLevels.js';
import { basisWords } from '../oiExpiryBasis.js';
import { gammaCode, GAMMA_DEFINITION, DEALER_ASSUMPTION } from '../gammaWords.js';

export const DATASET = 'oi', VERSION = 'core-oi-4';
export const STORE_KV = 'oi_store', CMDTY_KV = 'oi_store_cmdty';
export const STALE_H = 4 * 24;   // settlements post each CME business day; past 4 calendar days (a long weekend) a day has been missed

/** The quant check on every market (js/core/quality.js). fail = withheld (the levels are nulled, the reason kept). */
export const QUALITY = [
  { id: 'schedule', what: 'a CME settlement each business day (oiAsOf)', warn: '2-30 business days behind', fail: 'over 30 (discontinued)' },
  { id: 'book', what: 'the book holds open interest (calls + puts > 0)', fail: 'empty: no OI parsed' },
  { id: 'walls', what: 'call and put walls within 25% of spot', warn: 'beyond 25%', fail: 'beyond 60% (a price-scale or contract fault)' },
  { id: 'max-pain', what: 'max pain within 25% of spot', warn: 'beyond 25%', fail: 'beyond 60% (a price-scale or contract fault)' },
  { id: 'thin', what: 'the whole listed book holds at least 500 contracts', fail: 'fewer: too few options trade for walls or gamma to mean anything (the Dow, 61 on 2026-12-22)' },
  { id: 'pc', what: 'the put/call ratio is 0-10', warn: '10 to 20, or beyond on the front expiry alone while the whole book has both sides (a real lopsided expiry: GBP/USD 792 calls against 35,842 puts in one weekly, 2026-12-22)', fail: 'above 20 on the whole book too (one side did not parse) or negative' },
  { id: 'basis', what: 'the store’s futures basis within 10% of spot (commodity carry between contract months is real)', warn: 'beyond 10% (a roll or a stale leg)' },
  { id: 'warning', what: 'the pipeline raised no data warning', warn: 'it did (shown as written)' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);
const n = v => (fin(v) ? v : null);
const dist = (x, spot) => (fin(x) && fin(spot) && spot > 0 ? Math.abs(x / spot - 1) * 100 : null);
const parse = raw => { if (!raw) return null; try { const p = typeof raw === 'string' ? JSON.parse(raw) : raw; return p?.data ?? p; } catch { return null; } };

/** Layer 0 -> core: the one read of the OI stores, parsed exactly as the readers do (JSON, then .data when wrapped). A failed read is null. */
export async function readStores(kv, { cmdty = true } = {}) {
  const [a, b] = await Promise.all([kv.get(STORE_KV).catch(() => null), cmdty ? kv.get(CMDTY_KV).catch(() => null) : null]);
  return { store: parse(a), cmdty: parse(b) };
}

export const HISTORY_KV = 'oi_history';
export const KEYS = new Set([STORE_KV, CMDTY_KV, HISTORY_KV]);
/** The readers' own read of an OI key (oi_store, oi_store_cmdty, oi_history), kept exactly: null when empty, else JSON then .data ?? p.
 *  A KV or JSON error throws (each reader's own try decides); kvSafe: a failed KV read is null (their .catch(() => null)), bad JSON still throws. */
export async function readKey(kv, key, { kvSafe = false } = {}) {
  if (!KEYS.has(key)) throw new Error(`core oi: ${key} is not an OI key`);
  const raw = await (kvSafe ? kv.get(key).catch(() => null) : kv.get(key));
  if (!raw) return null;
  const p = JSON.parse(raw);
  return p.data ?? p;
}
export const readStore = (kv, opts) => readKey(kv, STORE_KV, opts);
/** The whole parsed store, its envelope too ({ data, savedAt, at, ... }), for a reader that also needs when it was saved. Same parse. */
export async function readStoreWhole(kv, { kvSafe = false } = {}) {
  const raw = await (kvSafe ? kv.get(STORE_KV).catch(() => null) : kv.get(STORE_KV));
  return raw ? JSON.parse(raw) : null;
}

/** THE ARCHIVED CAPTURE DAYS (oi_raw_<date>: every market's raw ladder + IV boxes + capture spot/futures/basis, one key per day; R2 archive/oi_raw/<yyyy>/<date>.json
 *  holds every day for good). The same read js/expiryTrackStore.js makes: KV first, then R2's payload. getR2JSON(key) -> doc | null. null when neither has the day.
 *  cmdty: also merge the commodity day (oi_raw_cmdty_<date>, KV only; server.js _snapshotOICmdtyRaw from 2026-12-07, earlier days backfilled from the laptop's
 *  nightly captures by scripts/oi-replay/backfill_cmdty.mjs). A market in both keeps the main archive's entry (the rule /api/oi-store?cmdty=1 uses). */
export const RAW_DAY_PREFIX = 'oi_raw_', RAW_CMDTY_PREFIX = 'oi_raw_cmdty_';
export async function readRawDay(kv, date, { getR2JSON = null, cmdty = false } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return null;
  let p = parse(await kv.get(RAW_DAY_PREFIX + date).catch(() => null));
  if (!(p && typeof p === 'object') && getR2JSON) p = (await getR2JSON(`archive/oi_raw/${date.slice(0, 4)}/${date}.json`).catch(() => null))?.payload ?? null;
  if (cmdty) {
    const c = parse(await kv.get(RAW_CMDTY_PREFIX + date).catch(() => null));
    if (c && typeof c === 'object') p = { ...c, ...(p && typeof p === 'object' ? p : {}) };
  }
  return p && typeof p === 'object' ? p : null;
}
/** Every capture day KV or R2 holds, sorted (cmdty: the commodity days too). archivedDates(source) -> Set (js/dataArchive.js). */
export async function rawDayDates(kv, { archivedDates = null, cmdty = false } = {}) {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const k = (await kv.keys(RAW_DAY_PREFIX).catch(() => [])).map(x => x.slice(RAW_DAY_PREFIX.length)).filter(d => day.test(d));
  const c = cmdty ? (await kv.keys(RAW_CMDTY_PREFIX).catch(() => [])).map(x => x.slice(RAW_CMDTY_PREFIX.length)).filter(d => day.test(d)) : [];
  const r = archivedDates ? [...(await archivedDates('oi_raw').catch(() => new Set()))] : [];
  return [...new Set([...k, ...c, ...r])].sort();
}

/** One market's fields from the store row; plus `gamma`, the one gamma state (and `regime`, its old code). The levels and days to expiry are the main expiry's own: placed on the future
 *  it settles into (js/oiExpiryBasis.js), `rollNote` in words when that differs from the quote's future or cannot be told. The stored row is not changed. */
export function marketOf(key, row, now = Date.now()) {
  const gamma = gammaStateOf(key, row, { now }), src = { ...row, pair: row.pair || key }, r = oiExpiryBasis(src), v = { ...oiPlacedByFuture(src, r), pair: row.pair, futures: row.futures, basis: row.basis };
  return {
    key, pair: v.pair ?? key, oiAsOf: v.oiAsOf ?? null, savedAt: fin(v.savedAtMs) ? new Date(v.savedAtMs).toISOString() : null,
    spot: n(v.spot), futures: n(v.futures), basis: n(v.basis), basisAt: n(v.basisAt) ?? n(v.basisAtMs),   // the live ticker re-bases these every few minutes
    priceScale: n(v.priceScale) ?? 1, futuresSource: v.futuresSource ?? null,
    expiry: v.primaryExpiry?.code ?? null, dte: n(v.dte),
    maxPain: n(v.maxPain), callWall: n(v.callWall), putWall: n(v.putWall), callWallOI: n(v.callWallOI), putWallOI: n(v.putWallOI),
    gammaFlip: n(v.gammaFlip), gexFlip: n(v.gexFlip), gex: n(v.exposures?.gex), dex: n(v.exposures?.dex),
    fullBookGex: n(v.fullBook?.gex), regime: gammaCode(gamma), gamma,
    pcRatio: n(v.pcRatio), totalCallOI: n(v.totalCallOI), totalPutOI: n(v.totalPutOI),
    expectedMove: v.expectedMove ? { move: n(v.expectedMove.move), pct: n(v.expectedMove.pct), upper: n(v.expectedMove.upper), lower: n(v.expectedMove.lower), dte: n(v.expectedMove.dte) } : null,
    atmIV: n(v.ivDynamics?.atmIV), riskReversal: n(v.riskReversal?.rr), termShape: v.ivTermStructure?.shape ?? null,
    levels: levelListOf(v, { gamma, futOf: (p, book) => { const de = book === 'day' ? v.dayExpiry : null, c = de ? (v.expiryBasis?.cols ?? []).find(x => (de.code ? x.code === de.code : x.dte === de.dte)) : null; return oiFuturesTermsPrice(p, { ...v, pair: row.pair || key, basis: c?.basis ?? v.basis }); } }),
    dataWarning: v.dataWarning ?? null, rollNote: basisWords(r, row.basis, row.spot) || null,
  };
}

export function qualityOf(m, now = Date.now()) {
  const wall = Math.max(dist(m.callWall || null, m.spot) ?? 0, dist(m.putWall || null, m.spot) ?? 0);   // 0 = no wall found, not a wall at zero
  const basisPct = fin(m.basis) && fin(m.spot) && m.spot > 0 ? Math.abs(m.basis / m.spot) * 100 : null;   // the store's own basis (pair terms; inverted futures already turned)
  return Q.item([
    m.oiAsOf ? Q.onSchedule('schedule', { last: `${m.oiAsOf}T22:00:00Z`, cadenceDays: 1, market: true, label: `${m.key} OI` }, now) : Q.res('schedule', 'warn', 'no settlement day held'),
    Q.rule('book', (m.totalCallOI ?? 0) + (m.totalPutOI ?? 0) > 0, 'fail', 'no open interest parsed'),
    m.gamma?.bookOI ? Q.rule('thin', m.gamma.bookOI.calls + m.gamma.bookOI.puts >= MIN_BOOK, 'fail', `only ${m.gamma.bookOI.calls + m.gamma.bookOI.puts} contracts are open across every listed expiry: too few for a reading`) : null,
    fin(m.callWall) || fin(m.putWall) ? Q.inRange('walls', wall, { soft: [0, 25], hard: [0, 60], unit: '% from spot' }) : null,
    Q.inRange('max-pain', dist(m.maxPain, m.spot), { soft: [0, 25], hard: [0, 60], unit: '% from spot' }),
    lopsided(m) ? Q.res('pc', 'warn', `the front expiry holds ${m.totalPutOI} puts against ${m.totalCallOI} calls; the whole book is ${bookPc(m).toFixed(2)} puts per call`) : Q.inRange('pc', m.pcRatio, { soft: [0, 10], hard: [0, 20] }),
    basisPct == null ? null : Q.rule('basis', basisPct <= 10, 'warn', `futures basis ${basisPct.toFixed(2)}% of spot`),
    Q.rule('warning', !m.dataWarning, 'warn', String(m.dataWarning ?? '').slice(0, 200)),
  ]);
}

export const MIN_BOOK = 500;
/** Put/call over the whole book, null when it was not read. */
export const bookPc = m => { const b = m.gamma?.bookOI; return b && b.calls > 0 ? b.puts / b.calls : null; };
const lopsided = m => fin(m.pcRatio) && m.pcRatio > 20 && fin(bookPc(m)) && bookPc(m) <= 10;

const LEVELS = ['maxPain', 'callWall', 'putWall', 'callWallOI', 'putWallOI', 'gammaFlip', 'gexFlip', 'gex', 'dex', 'fullBookGex', 'pcRatio', 'expectedMove'];

const whyFail = qi => qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ');
/** The core store from the parsed stores ({store, cmdty} from readStores). */
export function coreStore({ store, cmdty } = {}, now = Date.now()) {
  const rows = { ...(store ?? {}) };
  const fromCmdty = [];
  for (const [k, v] of Object.entries(cmdty ?? {})) if (!(k in rows)) { rows[k] = v; fromCmdty.push(k); }
  const markets = {}, qItems = {};
  for (const [k, v] of Object.entries(rows)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const m = marketOf(k, v, now), qi = qualityOf(m, now);
    qItems[k] = qi;
    markets[k] = qi.status === 'fail' ? { ...m, ...Object.fromEntries(LEVELS.map(f => [f, null])), levels: [], regime: null, withheld: whyFail(qi), gamma: { ...m.gamma, state: null, switchPrice: null, atCapture: null, changedSinceCapture: false, hedge1pct: null, why: /^only \d+ contracts/.test(whyFail(qi)) ? whyFail(qi) : `the book failed its check: ${whyFail(qi)}` } } : { ...m, pcRatio: lopsided(m) ? null : m.pcRatio, pcBook: fin(bookPc(m)) ? +bookPc(m).toFixed(3) : null };   // one lopsided weekly is not the market's put/call
  }
  const days = Object.values(markets).map(m => m.oiAsOf).filter(Boolean).sort();
  const newest = days.at(-1) ?? null, asOf = newest ? `${newest}T22:00:00.000Z` : null;
  const ageH = asOf ? Math.round((now - Date.parse(asOf)) / 36e5) : null;
  const stale = ageH == null || ageH > STALE_H;
  const behind = Object.values(markets).filter(m => m.oiAsOf && newest && m.oiAsOf < newest).map(m => `${m.key} ${m.oiAsOf}`);
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: Object.keys(markets).length > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf, stale,
    staleWhy: stale ? (ageH == null ? 'no OI held' : `newest settlement ${newest} is ${Math.round(ageH / 24)} days old`) : null,
    sources: [{ id: STORE_KV, label: 'CME options settlements (OI pipeline, KV oi_store)', asOf, ageH }, ...(fromCmdty.length ? [{ id: CMDTY_KV, label: 'CME commodity options (KV oi_store_cmdty)', asOf: null }] : [])],
    data: { newest, markets, gammaDefinition: GAMMA_DEFINITION, gammaAssumption: DEALER_ASSUMPTION },
    notes: ['Values from the OI store (the pipeline computes them), the main expiry\'s levels placed on the future it settles into (js/oiExpiryBasis.js; rollNote says when that moved them or cannot be told); this dataset adds one shape, the quality check and the one gamma state (js/gammaState.js).',
      'Walls, max pain and gamma are context: the OI profile lines tested as placebo (project_oi_profile_lines).',
      ...(fromCmdty.length ? [`Commodities from oi_store_cmdty: ${fromCmdty.join(', ')}.`] : []),
      ...(behind.length ? [`Behind the newest settlement: ${behind.join(', ')}.`] : [])] });
}
