/**
 * The desk's call stands until an input changes it (owner 2026-11-29, prereg A20). Over 9 mornings (16-27 Nov 2026) the book changed
 * 187 ratings: 180 were moves into or out of FLAT, 7 were long/short reversals. 64 of the 187 went FLAT for a reason about the day
 * ("range already used", "session spent", "no options read"), not the view: SILVER went short, flat, short, flat, short, flat, short while
 * it fell 15%. JPY's bias went 0, +1, -1, -1, +1, +1, -1, 0, +1, -1 while USD/JPY held a 1% range and the same inputs (the ~277bp gap,
 * the rate-diff z +2.84) were cited on both sides. The changes did no better than chance over the next three sessions (91 of 168).
 *
 * The rule, applied by code to the Head's book:
 *   - a currency's bias that changes side (-, 0, +) from yesterday's book, or a card whose direction changes (long, flat, short), must
 *     name in `changedBecause` the input that changed since yesterday;
 *   - without it, yesterday's direction is kept (the bias or the rating) and the change is recorded as `held`;
 *   - size is the risk desk's daily decision and is never held: a held card keeps today's size (0 = no trade today, the view stands);
 *   - strength changes (LONG <-> STRONG_LONG, +1 <-> +2) and size changes are free.
 * Pure. Tested in js/deskStability.test.mjs.
 */
const R = { STRONG_LONG: 2, LONG: 1, FLAT: 0, SHORT: -1, STRONG_SHORT: -2 };
const side = v => Math.sign(Number(v) || 0);
const has = s => typeof s === 'string' && s.trim().length >= 8;

/** Yesterday's book as one compact section for the Head and the Currency Manager; null when there is none. */
export function yesterdaySection(prev) {
  const b = prev?.book ?? prev;
  if (!b?.instruments && !b?.currencies) return null;
  const sg = v => (v > 0 ? `+${v}` : `${v}`);
  return {
    date: prev?.date ?? null,
    currencies: Object.fromEntries(Object.entries(b.currencies ?? {}).filter(([, v]) => v?.bias != null).map(([c, v]) => [c, sg(v.bias)])),
    cards: Object.fromEntries(Object.entries(b.instruments ?? {}).filter(([, c]) => c?.rating in R).map(([n, c]) => [n, `${c.rating}${c.size != null ? ` ${c.size}` : ''}`])),
  };
}
export const YESTERDAY_TITLE = "Yesterday's book (each call stands unless an input changed since: name it in changedBecause, or code keeps yesterday's direction)";

/** Holds every unexplained change of side. Mutates `book` (currencies, instruments); returns { held: [...], changed: [...] }. */
export function holdUnexplained(prev, book) {
  const pb = prev?.book ?? prev, held = [], changed = [];
  if (!pb || !book) return { held, changed };
  for (const [c, v] of Object.entries(book.currencies ?? {})) {
    const was = pb.currencies?.[c]?.bias;
    if (was == null || v?.bias == null || side(was) === side(v.bias)) continue;
    if (has(v.changedBecause)) { changed.push({ kind: 'currency', name: c, from: was, to: v.bias, because: v.changedBecause }); continue; }
    v.held = { wanted: v.bias, why: 'changed side with no changed input named' };
    v.bias = was; v.why = `${v.why ? `${v.why} ` : ''}(Held at ${was > 0 ? '+' : ''}${was} from yesterday: no changed input was named.)`; held.push({ kind: 'currency', name: c, from: was, wanted: v.held.wanted });
  }
  for (const [n, c] of Object.entries(book.instruments ?? {})) {
    const was = pb.instruments?.[n]?.rating;
    if (!(was in R) || !(c?.rating in R) || side(R[was]) === side(R[c.rating])) continue;
    if (has(c.changedBecause)) { changed.push({ kind: 'card', name: n, from: was, to: c.rating, because: c.changedBecause }); continue; }
    c.held = { wanted: c.rating, why: 'changed direction with no changed input named' };
    c.rating = was; if (c.size == null) c.size = 0;
    // held at FLAT: no view, so no position and no plan (30 Nov: 20 held-FLAT cards kept the size the Head gave the trade it wanted)
    if (was === 'FLAT') { c.held.size = c.size; c.size = 0; if (c.plan != null) { c.held.plan = c.plan; c.plan = null; } }
    c.why = `${c.why ? `${c.why} ` : ''}(The call stays ${was} from yesterday: no changed input was named${c.size > 0 ? '' : '; no new position today'}.)`;
    held.push({ kind: 'card', name: n, from: was, wanted: c.held.wanted, size: c.size });
  }
  return { held, changed };
}
