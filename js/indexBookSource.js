/**
 * Where the per-contract index option book comes from: the Cboe delayed chain first, then the owner's own IBKR pull.
 *
 * WHY (owner, 2026-11-29: "pull from IBKR, the Cboe data is dead"): cdn.cboe.com answers 403 to the server's request for
 * _SPX/_NDX/_RUT, so the Options tab's IV smile and the dealer-hedging map had no book. IBKR cannot be reached from Railway,
 * so the laptop pulls the chains from the owner's TWS / IB Gateway (scripts/ibkr/refresh_index_smile.py --push) and writes
 * one KV key per symbol in the shape js/cboeChain.js parseCboeChain returns ({ spot, asOfMs, contracts: [{K, T, cp, oi, iv,
 * dte, ...}] }). The server reads Cboe; when that fails it serves the KV book, marked source 'ibkr' with its age; with
 * neither it says so in one plain line instead of a raw "Cboe _SPX 403". Nothing here gets round Cboe's refusal.
 *
 *   IBKR_BOOK_KEYS                     Cboe symbol (_SPX, SPY ...) -> KV key the laptop writes
 *   ibkrBook(doc)                      the KV value -> { spot, asOfMs, contracts } | null (validated; bad rows dropped)
 *   chooseIndexBook({ sym, fetchCboe, readKv, now }) -> { at, j, source: 'cboe' | 'ibkr', ageH, cboeError }  (throws a plain Error)
 *   noBookLine(sym, cboeError)         the one plain-language line when there is no book at all
 *
 * Pure apart from the two injected readers: no fetch, no KV, no clock of its own. Tested by js/indexBookSource.test.mjs.
 */

export const IBKR_BOOK_KEYS = {
  _SPX: 'index_book_ibkr_spx_v1', _NDX: 'index_book_ibkr_ndx_v1', _RUT: 'index_book_ibkr_rut_v1',
  SPY: 'index_book_ibkr_spy_v1', QQQ: 'index_book_ibkr_qqq_v1', IWM: 'index_book_ibkr_iwm_v1',
};
const NAME = { _SPX: 'SPX', _NDX: 'NDX', _RUT: 'RUT', SPY: 'SPY', QQQ: 'QQQ', IWM: 'IWM' };
export const IBKR_SCRIPT = 'scripts/ibkr/refresh_index_smile.py --push';

const fin = v => typeof v === 'number' && Number.isFinite(v);

/** The laptop's KV value ({ data: {...} } or the bare object) -> the parseCboeChain shape, or null when unusable. */
export function ibkrBook(doc) {
  const d = doc && typeof doc === 'object' && doc.data && typeof doc.data === 'object' && !Array.isArray(doc.data) ? doc.data : doc;
  if (!d || typeof d !== 'object') return null;
  const spot = +d.spot, asOfMs = +d.asOfMs;
  if (!(spot > 0) || !(asOfMs > 0) || !Array.isArray(d.contracts)) return null;
  const contracts = [];
  for (const c of d.contracts) {
    if (!c || (c.cp !== 'C' && c.cp !== 'P')) continue;
    const K = +c.K, T = +c.T, dte = +c.dte, iv = +c.iv;
    if (!(K > 0) || !(T > 0) || !fin(dte) || !(iv > 0) || iv > 5) continue;
    // open interest: IBKR sends it with generic tick 101 where the account has the data; null = not sent (kept for the smile,
    // which reads IV only; the hedging maths weights by OI, so an unknown OI there counts as none)
    const oi = c.oi == null ? null : +c.oi;
    contracts.push({ ...c, K, T, dte, iv, oi: fin(oi) && oi >= 0 ? oi : null,
      gamma: fin(+c.gamma) ? +c.gamma : 0, delta: fin(+c.delta) ? +c.delta : 0, vol: fin(+c.vol) ? +c.vol : 0 });
  }
  return contracts.length ? { spot, asOfMs, contracts, source: 'ibkr', data: d.data ?? null, underlying: d.underlying ?? null } : null;
}

/** The one line shown when neither Cboe nor the laptop's IBKR book is there. */
export function noBookLine(sym, cboeError) {
  const n = NAME[sym] ?? String(sym ?? '').replace(/^_/, '');
  const why = /\b403\b/.test(String(cboeError ?? '')) ? 'Cboe refuses the server\'s request for its chain'
    : 'the Cboe chain did not load';
  if (!IBKR_BOOK_KEYS[sym]) return `No ${n} option chain right now: ${why}, and there is no other source for it.`;
  return `No ${n} option chain right now: ${why}, and no IBKR pull from the laptop is stored yet (run ${IBKR_SCRIPT} with TWS or IB Gateway open).`;
}

/**
 * Cboe first; on any Cboe failure the laptop's IBKR book from KV. Returns the cache entry the server keeps:
 *   { at, j, source, ageH, cboeError }   (ageH: hours since the book's own quote time; cboeError: why Cboe was not used)
 * Throws Error(noBookLine) with .plain = true and .cboeError when neither is there.
 */
export async function chooseIndexBook({ sym, fetchCboe, readKv, now = Date.now() }) {
  let cboeError = null;
  try {
    const j = await fetchCboe(sym);
    if (j && j.spot > 0 && j.contracts?.length) return { at: now, j, source: 'cboe', ageH: fin(j.asOfMs) ? Math.max(0, (now - j.asOfMs) / 3600e3) : null, cboeError: null };
    cboeError = `Cboe ${sym} chain empty or unparseable`;
  } catch (e) { cboeError = String(e?.message ?? e); }
  const key = IBKR_BOOK_KEYS[sym];
  let j = null;
  if (key && readKv) { try { j = ibkrBook(await readKv(key)); } catch { j = null; } }
  if (j) return { at: now, j, source: 'ibkr', ageH: Math.max(0, (now - j.asOfMs) / 3600e3), cboeError };
  const err = new Error(noBookLine(sym, cboeError));
  err.plain = true; err.cboeError = cboeError;
  throw err;
}

/** The short label a page shows beside the book: 'Cboe delayed chain' or 'IBKR (laptop pull, 5h old)'. */
export function bookSourceLabel(source, ageH) {
  if (source === 'ibkr') {
    const a = !fin(ageH) ? 'age unknown' : ageH < 1 ? 'under an hour old' : ageH < 48 ? `${Math.round(ageH)}h old` : `${Math.round(ageH / 24)} days old`;
    return `IBKR (laptop pull, ${a})`;
  }
  return 'Cboe delayed chain';
}
