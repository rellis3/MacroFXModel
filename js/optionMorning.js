/**
 * THE BIGGEST SAME-DAY PUT AND CALL STRIKES, READ BEFORE THE NEW YORK OPEN (owner 2027-01-01, "can it predict?"; forge/OPEN_STRIKE_FORWARD_PREREG.md).
 *
 * Input: the 15-minute snapshots of scripts/ibkr-fop-capture for one market and day (rows: js/cboeIntraday.js INTRADAY_FIELDS).
 * Size = contracts already open x the feed's gamma at the last snapshot stamped BEFORE 09:30 New York, so nothing here could not be known by the open
 * (the feed itself runs ten minutes late). Put strike = the largest at or below the future, call strike = the largest at or above it.
 * Open interest can be missing for a class in one snapshot, so the largest figure of the morning's snapshots given is used.
 * THE RULE IS FROZEN: the forward test scores exactly what this returns. Change it only with a dated amendment there. Pure: no I/O.
 */
import { parseOcc, etTsMs } from './cboeIntraday.js';
import { gamma76, expiryMs, STRIKE_ROOTS } from './optionStrikesDay.js';

export const MORNING_ROOTS = ['ES', 'NQ'], MIN_CONTRACTS = 20, LOOK_BACK = 4, COVER = 0.8;
export const openMs = date => etTsMs(`${date}T09:30:00`);

/** snaps: [{ t, spot, und, rows }] -> { t, px, put, call, ratio, lo, hi, vol, iv } or null. put / call: { K, oi, size, n: volume already traded that morning } or null. */
export function morningStrikes(snaps, { root, date } = {}) {
  if (!MORNING_ROOTS.includes(root)) return null;
  const open = openMs(date), key = date.replace(/-/g, '');
  const today = s => (s.rows ?? []).map(r => ({ r, p: parseOcc(r[0]) })).filter(x => x.p?.exp === date);
  const xs = (snaps ?? []).map(s => ({ ms: Date.parse(s.t), px: s.und?.[key]?.px ?? s.spot, rows: today(s) }))
    .filter(s => s.ms < open && s.px > 0 && s.rows.length >= MIN_CONTRACTS).sort((a, b) => a.ms - b.ms).slice(-LOOK_BACK);
  // the feed sometimes answers with no gamma and no volatility for most of the book (24 Dec 2026): such a snapshot is passed over for the one before
  const last = xs.findLast(s => s.rows.filter(x => +x.r[6] > 0 || +x.r[5] > 0).length >= COVER * s.rows.length); if (!last) return null;
  const oi = new Map(); for (const s of xs) if (s.ms <= last.ms) for (const { r } of s.rows) oi.set(r[0], Math.max(oi.get(r[0]) ?? 0, +r[4] || 0));
  const T = (expiryMs(root, date) - last.ms) / (365 * 864e5), unit = STRIKE_ROOTS[root].mult * last.px * last.px * 0.01;
  const all = last.rows.map(({ r, p }) => ({ K: p.K, cp: p.cp, oi: oi.get(r[0]), n: +r[3] || 0, iv: +r[5] || 0, size: oi.get(r[0]) * (r[6] > 0 ? +r[6] : gamma76(last.px, p.K, T, +r[5])) * unit }));
  if (!all.some(x => x.size > 0)) return null;
  const sum = cp => all.reduce((a, x) => a + (x.cp === cp ? x.size : 0), 0), P = sum('P'), C = sum('C'), ks = all.map(x => x.K);
  const big = (cp, ok) => { const b = all.filter(x => x.cp === cp && x.size > 0 && ok(x.K)).sort((a, z) => z.size - a.size || Math.abs(a.K - last.px) - Math.abs(z.K - last.px))[0]; return b ? { K: b.K, oi: b.oi, size: b.size, n: b.n } : null; };
  const near = all.filter(x => x.iv > 0).sort((a, z) => Math.abs(a.K - last.px) - Math.abs(z.K - last.px))[0];
  return { t: last.ms, px: last.px, put: big('P', K => K <= last.px), call: big('C', K => K >= last.px), ratio: P > 0 && C > 0 ? P / C : null, lo: Math.min(...ks), hi: Math.max(...ks), iv: near?.iv ?? null };
}
