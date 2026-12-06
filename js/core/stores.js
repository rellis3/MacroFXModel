// js/core/stores.js: CORE BRAIN, layer 1. THE ONE READ DOOR TO THE STORES THE CORE HOLDS, for readers outside the server's own code: the
// dashboard pages, the Python bots and research scripts, and the server's raw-text readers (routes that memoise on the stored text).
//
// WHY THIS FILE EXISTS (2026-12-06, owner: "do it all"). The core's datasets each read their stores through their own module (js/core/oi.js,
// volForecast.js, cbPricing.js ...). Readers outside server.js reached the same stores another way: the Cloudflare worker's generic /api/kv/get
// (the OI page in the browser, the gamma research scripts, the range-line bot), which skips the server and the core entirely. This door serves
// exactly the stored text of a held key (byte for byte, the same { data, timestamp } envelope the worker serves), so a reader moves here with no
// change to what it parses, and every such read is counted (readStats, /api/core/store-reads).
//
// HELD: every key a core module reads (its own constants, so the list cannot drift from the modules). Any other key is refused: a reader of a
// store the core does not hold keeps its own path.

import * as OI from './oi.js';
import * as VF from './volForecast.js';
import * as CBP from './cbPricing.js';
import * as COT from './cot.js';
import * as CURVE from './curve.js';
import * as EL from './econLevels.js';
import * as IL from './intradayLevels.js';
import * as MS from './macroSeries.js';
import * as Y2 from './yield2y.js';

const FIXED = new Set([
  ...OI.KEYS, VF.LATEST_KV, VF.INDEX_KV, VF.REF_INDEX_KV, VF.HIT_RATES_KV, CBP.FUTURES_KV, CBP.ZQ_KV, CBP.MPT_KV,
  ...Object.values(COT.STORE_KEYS), CURVE.STORE_KV, ...Object.values(EL.ENGINE_KV), IL.STORE_KV, MS.DASH_KV, Y2.STORE_KV,
]);
// dated or per-series families: the forecast by day, the session audit, C.OG's reference exports, the FRED history cache
const FAMILIES = [/^vol_forecast_\d{4}-\d{2}-\d{2}$/, /^vol_session_\d{4}-\d{2}-\d{2}$/, /^vol_reference_\d{4}-\d{2}-\d{2}$/, /^fredhistory_series_[a-z0-9_]+$/];

/** Is this a store the core holds? */
export const isHeld = key => typeof key === 'string' && (FIXED.has(key) || FAMILIES.some(rx => rx.test(key)));
export const heldKeys = () => [...FIXED].sort();

const stats = { since: null, reads: 0, misses: 0, refused: 0, byKey: {} };
/** The stored text of a held key, unchanged (null when absent). kvSafe: a failed KV read is null; otherwise it throws, as a plain kv.get would. */
export async function readRaw(kv, key, { kvSafe = false, who = 'server' } = {}) {
  if (!isHeld(key)) { stats.refused++; throw Object.assign(new Error(`core stores: ${key} is not a store the core holds`), { status: 404 }); }
  stats.since ??= new Date().toISOString();
  const raw = await (kvSafe ? kv.get(key).catch(() => null) : kv.get(key));
  stats.reads++; if (!raw) stats.misses++;
  const fam = FAMILIES.find(rx => rx.test(key)) ? key.replace(/_(\d{4}-\d{2}-\d{2}|[a-z0-9_]+)$/, m => (/\d{4}-/.test(m) ? '_<date>' : m)) : key;
  const b = (stats.byKey[fam] ??= { reads: 0, by: {} }); b.reads++; b.by[who] = (b.by[who] ?? 0) + 1;
  return raw ?? null;
}
export function readStats() { return JSON.parse(JSON.stringify({ ...stats, held: FIXED.size, families: FAMILIES.map(String) })); }
export function _resetStats() { Object.assign(stats, { since: null, reads: 0, misses: 0, refused: 0, byKey: {} }); }
