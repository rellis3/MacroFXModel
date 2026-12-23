/**
 * ONE DAY OF FUTURES-OPTIONS CAPTURES, PER CONTRACT (owner 2026-12-23: the "strikes through the day" panel on the OI Replay tab).
 *
 * Input: the 15-minute snapshots of scripts/ibkr-fop-capture (rows: js/cboeIntraday.js INTRADAY_FIELDS). Output: for each contract the number of
 * contracts (open interest + volume so far) and the dollar gamma of ONE contract at every snapshot. Keeping the two apart is the point: a strike's
 * size = contracts x gamma, and gamma rises on its own as price nears the strike, so a reader can say how much of a change was price and how much was
 * trading (js/terminal/oiFlowCore.js). Pure: no I/O. Display only: no bot reads it.
 *
 * Rules, each from a fault seen in the captures of 2026-12-11 to 12-22:
 *  - open interest is the start-of-day figure; a class can be missing from one snapshot, so the day's largest value is used throughout.
 *  - volume is cumulative; for the same reason it can appear to fall, so the running maximum is used and a gap never becomes "new trading".
 *  - the feed's gamma is used when it is there; otherwise Black-76 from the contract's last implied vol, that snapshot's future and the time left.
 *  - today's expiry ends at its real cut (index 16:00, metals 13:30 New York); snapshots after it are not used.
 *  - strikes belong to one future: later expiries on another contract month than the nearest one are left out (they sit on a different price).
 *  - the euro is served for later expiries only: on its expiry day the feed's gamma is too noisy (half to double a recalculated one) to split a change.
 *    Its strikes are read back to their 0.0025 grid by parseOcc.
 */
import { parseOcc, etTsMs } from './cboeIntraday.js';

export const STRIKE_ROOTS = {
  ES: { mult: 50, cut: '16:00:00' }, NQ: { mult: 20, cut: '16:00:00' }, RTY: { mult: 50, cut: '16:00:00' },
  GC: { mult: 100, cut: '13:30:00' }, SI: { mult: 5000, cut: '13:30:00' },
  EUR: { mult: 125000, cut: '10:00:00', laterOnly: true },
};
const YEAR_MS = 365 * 864e5;
const sig = v => (v > 0 ? +v.toPrecision(5) : 0);

/** Black-76 gamma (no discounting; days to expiry are few). */
export function gamma76(F, K, T, iv) {
  if (!(F > 0 && K > 0 && T > 0 && iv > 0)) return 0;
  const s = iv * Math.sqrt(T), d = (Math.log(F / K) + s * s / 2) / s;
  return Math.exp(-d * d / 2) / Math.sqrt(2 * Math.PI) / (F * s);
}

export const expiryMs = (root, exp) => etTsMs(`${exp}T${STRIKE_ROOTS[root].cut}`);

/**
 * snaps: [{ t (ISO), spot, und: { 'YYYYMMDD': { fut, px } }, rows }] of one market and day. book: 'today' (options expiring that day) or 'later'.
 * -> { book, expiry, expiries, fut, cutMs, t: [ms], px: [future], contracts: [{ K, cp, exp, from, n: [], g: [] }] } or null when the book is empty.
 * `from` is the first snapshot that holds the contract; n and g are null before it.
 */
export function strikesDay(snaps, { root, date, book = 'today' } = {}) {
  if (!STRIKE_ROOTS[root] || (book === 'today' && STRIKE_ROOTS[root].laterOnly)) return null;
  const { mult } = STRIKE_ROOTS[root], cutMs = book === 'today' ? expiryMs(root, date) : Infinity;
  const xs = (snaps || []).map(s => ({ ...s, ms: Date.parse(s.t) })).filter(s => Number.isFinite(s.ms) && s.ms < cutMs && s.rows?.length).sort((a, b) => a.ms - b.ms);
  if (!xs.length) return null;
  const key = e => e.replace(/-/g, ''), want = e => (book === 'today' ? e === date : e > date);
  const futOf = (s, e) => s.und?.[key(e)] ?? null;
  const all = new Set();
  for (const s of xs) for (const r of s.rows) { const p = parseOcc(r[0]); if (p && want(p.exp)) all.add(p.exp); }
  const near = [...all].sort()[0]; if (!near) return null;
  const last = xs.at(-1), fut = futOf(last, near)?.fut ?? null;
  const exps = [...all].sort().filter(e => { const f = futOf(last, e)?.fut; return !fut || !f || f === fut; });
  // on a roll day the nearest expiry's own future prices the axis
  const px = xs.map(s => futOf(s, near)?.px ?? s.spot);
  const ok = new Set(exps), m = new Map();
  xs.forEach((s, i) => {
    for (const r of s.rows) {
      const p = parseOcc(r[0]); if (!p || !ok.has(p.exp)) continue;
      let c = m.get(r[0]); if (!c) m.set(r[0], c = { K: p.K, cp: p.cp, exp: p.exp, from: i, oi: 0, vol: [], iv: [], gm: [] });
      c.oi = Math.max(c.oi, r[4] || 0); c.vol[i] = r[3] || 0; c.iv[i] = r[5] || 0; c.gm[i] = r[6] || 0;
    }
  });
  const ends = new Map(exps.map(e => [e, expiryMs(root, e)]));   // once per expiry: each call builds a date formatter (the 2026-11-22 memory fault)
  const contracts = [];
  for (const c of m.values()) {
    const n = [], g = [], end = ends.get(c.exp); let v = 0, iv = 0;
    for (let i = 0; i < xs.length; i++) {
      if (i < c.from) { n.push(null); g.push(null); continue; }
      v = Math.max(v, c.vol[i] || 0); if (c.iv[i] > 0) iv = c.iv[i];
      const gm = c.gm[i] > 0 ? c.gm[i] : gamma76(px[i], c.K, (end - xs[i].ms) / YEAR_MS, iv);
      n.push(c.oi + v); g.push(sig(gm * px[i] * px[i] * 0.01 * mult));
    }
    if (n.at(-1) > 0 && g.some(x => x > 0)) contracts.push({ K: c.K, cp: c.cp, exp: c.exp, from: c.from, n, g });
  }
  contracts.sort((a, b) => a.K - b.K || (a.cp < b.cp ? -1 : a.cp > b.cp ? 1 : 0) || (a.exp < b.exp ? -1 : 1));
  return { book, expiry: near, expiries: exps, fut, cutMs: Number.isFinite(cutMs) ? cutMs : null, t: xs.map(s => s.ms), px, contracts };
}
