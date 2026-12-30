// js/liveBook.js: a stored option book as it stands NOW. The one place an expiry leaves the pictures when it stops trading.
//
// 2026-12-30: the 06:45 capture lists that day's expiry all day and all the next night. Option lines, the terrain and the gamma state dropped it when it stopped trading; the S/R zones,
// the live chart's three-day flip, "Expiring 7.3%", Gamma by price, Strike against expiry and Through the day went on using it. They now all read the book through here, by the
// one rule of js/optionExpiry.js: an expiry that has stopped trading is out, and days are counted from today's date.
//
// Display only. The stored entry, the bots' plan, OI Replay's past days and the forward-scored records (the profile JSON with oneBasis) do not come through here.
// Pure; tested in js/liveBook.test.mjs.
import { bookExpiry, isExpired, dteOf, londonDate } from './optionExpiry.js';
import { oiGexLadder } from './oi.js';

const fin = Number.isFinite;

/** entry = a stored book already placed on its own futures (js/oi.js oiPlacedByFuture; /api/oi-store serves it so). -> the same entry without the expiries that have stopped trading,
 *  days to expiry counted from today, the strike ladder built again, plus `finished` = [{ code, expiry }] and, when the main expiry itself is over, mainGone = its date (its walls, flips
 *  and max pain are then null: they were that expiry's). Without a capture time nothing is dropped. */
export function liveBook(key, entry, now = Date.now()) {
  const cap = fin(entry?.savedAtMs) ? londonDate(entry.savedAtMs) : null; if (!cap || entry.legsNow) return entry;
  const today = londonDate(now), cols = entry.expiryBasis?.cols ?? [], gone = new Map();
  const dateOf = (dte, code) => (code ? cols.find(c => c.code === code)?.expiry : null) ?? (fin(dte) ? bookExpiry(cap, dte, code) : null);
  const read = (dte, code) => { const x = dateOf(dte, code); if (!x) return { dte, x: null, over: false }; const over = isExpired(x, key, now, code); if (over) gone.set(`${code ?? ''}|${x}`, { code: code ?? null, expiry: x }); return { dte: dteOf(today, x), x, over }; };
  const legsNow = legs => (legs ?? []).flatMap(l => { const r = read(l.dte, l.code); return r.over ? [] : [{ ...l, dte: r.dte }]; });
  const out = { ...entry, legsNow, daysFrom: today };
  if (entry.dayExpiry && typeof entry.dayExpiry === 'object') { const r = read(entry.dayExpiry.dte, entry.dayExpiry.code); out.dayExpiry = r.over ? null : { ...entry.dayExpiry, dte: r.dte }; if (r.over) out.dayExpiryReason = `the ${r.x} expiry has stopped trading`; }
  const m = read(entry.dte, entry.primaryExpiry?.code);
  if (fin(entry.dte)) out.dte = m.dte;
  if (entry.primaryExpiry) out.primaryExpiry = { ...entry.primaryExpiry, dte: m.dte };
  if (m.over) Object.assign(out, { mainGone: m.x, maxPain: null, callWall: null, putWall: null, gammaFlip: null, gexFlip: null, callWalls: [], putWalls: [], topLevels: [], clusters: [], gexProfile: [], expectedMove: null });
  if (Array.isArray(entry.perExpiry)) out.perExpiry = entry.perExpiry.flatMap(e => { const r = read(e?.dte, e?.code); return r.over ? [] : [{ ...e, dte: r.dte }]; });
  if (entry.gexLadder) { try { out.gexLadder = oiGexLadder(out); } catch { out.gexLadder = null; } }
  out.finished = [...gone.values()].sort((a, b) => (a.expiry < b.expiry ? -1 : 1));
  return out;
}
const dm = iso => `${+iso.slice(8, 10)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+iso.slice(5, 7) - 1]}`;
/** What was left out, in one sentence; '' when nothing was. */
export const finishedWords = e => { const d = [...new Set((e?.finished ?? []).map(x => x.expiry))]; return d.length ? `The ${d.map(dm).join(' and ')} expir${d.length === 1 ? 'y has' : 'ies have'} stopped trading and ${d.length === 1 ? 'is' : 'are'} left out.` : ''; };
