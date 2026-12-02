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
 * Prereg A24 (2026-12-01): a reason counts only if it cites, by id, a feed (or its skill) whose numbers changed since yesterday's
 * Desk Pack (`changedFeeds`, from changedFeedIds below). On 1 Dec the Head flipped GBP and CHF with reasons that named no new input
 * ("BoE hiked ... on 8-1"), which the text-length check accepted. Without yesterday's pack (changedFeeds null) the A20 check stands.
 * Pure. Tested in js/deskStability.test.mjs.
 */
import { createHash } from 'node:crypto';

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

/**
 * Holds every unexplained change of side. Mutates `book` (currencies, instruments); returns { held: [...], changed: [...] }.
 * opts.changedFeeds: ids of the feeds and skills whose numbers changed since yesterday's pack (prereg A24); null keeps the A20 check.
 * opts.skipCard(name): cards not held here (A24: the G10 pairs take their direction from the currency biases instead).
 */
export function holdUnexplained(prev, book, { changedFeeds = null, skipCard = null } = {}) {
  const pb = prev?.book ?? prev, held = [], changed = [];
  if (!pb || !book) return { held, changed };
  const strict = Array.isArray(changedFeeds);
  const cites = s => (strict ? citesChanged(s, changedFeeds) : []);
  const valid = s => has(s) && (!strict || cites(s).length > 0);
  const because = s => (has(s) ? { because: s } : {});
  // the reason a change is held: none given, or (A24) one given that cites no feed that changed since yesterday
  const reason = s => (strict && has(s) ? 'cites no feed that changed since yesterday' : 'no changed input was named');
  for (const [c, v] of Object.entries(book.currencies ?? {})) {
    const was = pb.currencies?.[c]?.bias;
    // A24: a bias set to 0 by the factor anchor (js/deskVoice.js) is judged on the side the Head wanted: the anchor is code, not a
    // change of call, so a Head that repeats yesterday's side keeps the anchor's 0; a Head that changed side unexplained is held.
    const wants = v?.anchored ? v.anchored.wanted : v?.bias;
    if (was == null || wants == null || side(was) === side(wants)) continue;
    if (valid(v.changedBecause)) { changed.push({ kind: 'currency', name: c, from: was, to: v.bias, because: v.changedBecause, ...(strict ? { cites: cites(v.changedBecause) } : {}) }); continue; }
    const r = reason(v.changedBecause);
    v.held = { wanted: wants, why: r === 'no changed input was named' ? 'changed side with no changed input named' : `changed side; changedBecause ${r}` };
    v.bias = was; v.why = `${v.why ? `${v.why} ` : ''}(Held at ${was > 0 ? '+' : ''}${was} from yesterday: ${r}.)`;
    held.push({ kind: 'currency', name: c, from: was, wanted: v.held.wanted, ...because(v.changedBecause) });
  }
  for (const [n, c] of Object.entries(book.instruments ?? {})) {
    if (skipCard?.(n)) continue;
    const was = pb.instruments?.[n]?.rating;
    if (!(was in R) || !(c?.rating in R) || side(R[was]) === side(R[c.rating])) continue;
    if (valid(c.changedBecause)) { changed.push({ kind: 'card', name: n, from: was, to: c.rating, because: c.changedBecause, ...(strict ? { cites: cites(c.changedBecause) } : {}) }); continue; }
    const r = reason(c.changedBecause);
    c.held = { wanted: c.rating, why: r === 'no changed input was named' ? 'changed direction with no changed input named' : `changed direction; changedBecause ${r}` };
    c.rating = was; if (c.size == null) c.size = 0;
    // held at FLAT: no view, so no position and no plan (30 Nov: 20 held-FLAT cards kept the size the Head gave the trade it wanted)
    if (was === 'FLAT') { c.held.size = c.size; c.size = 0; if (c.plan != null) { c.held.plan = c.plan; c.plan = null; } }
    c.why = `${c.why ? `${c.why} ` : ''}(The call stays ${was} from yesterday: ${r}${c.size > 0 ? '' : '; no new position today'}.)`;
    held.push({ kind: 'card', name: n, from: was, wanted: c.held.wanted, size: c.size, ...because(c.changedBecause) });
  }
  return { held, changed };
}

// ── prereg A24: which feeds changed since yesterday's Desk Pack ─────────────────────────────────────────────────────
// A pack (js/deskPack.js buildDeskPack) is { date, builtAt, health, skills: { <skill id>: { layer, label, feeds: { <feed id>:
// { id, skill, path, status, asOf, ageH, ms, bytes, data } } } } }. Each feed's `data` (its slimmed JSON payload) is hashed with
// keys sorted and clock fields dropped, so a feed rebuilt with the same numbers (a new generatedAt or fetch time) is not "changed".
const CLOCK_KEYS = new Set(['asOf', 'as_of', 'asof', 'dataAsOf', 'updatedAt', 'updated_at', 'lastUpdated', 'updated', 'generatedAt', 'generated_at',
  'generated', 'builtAt', 'fetchedAt', 'computedAt', 'cachedAt', 'servedAt', 'checkedAt', 'ts', 'timestamp', 'now', 'at', 'ms', 'ageH', 'ageMin',
  'ageMs', 'ageHours', 'elapsedMs', 'tookMs', 'took', 'age', 'stale', 'cached', 'fromCache']);
function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).filter(k => !CLOCK_KEYS.has(k)).sort().map(k => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}
/** { feedId: { skill, hash } } for every feed in a pack that carries data. */
export function feedHashes(pack) {
  const out = {};
  for (const [sid, s] of Object.entries(pack?.skills ?? {})) for (const [fid, e] of Object.entries(s?.feeds ?? {})) {
    if (e?.data == null) continue;
    out[fid] = { skill: e.skill ?? sid, hash: createHash('sha1').update(canon(e.data)).digest('hex').slice(0, 16) };
  }
  return out;
}
/**
 * The ids of the feeds whose numbers changed between yesterday's pack and today's (data today, and different or none yesterday),
 * then for instrument feeds (swing-map:EURUSD) the base id (swing-map), then the skill ids those feeds belong to. A feed with no
 * data today is not a changed input. null when either pack is missing (the A20 check applies).
 */
export function changedFeedIds(prevPack, pack) {
  if (!prevPack?.skills || !pack?.skills) return null;
  const a = feedHashes(prevPack), b = feedHashes(pack), feeds = [], bases = new Set(), skills = new Set();
  for (const [fid, { skill, hash }] of Object.entries(b)) {
    if (a[fid]?.hash === hash) continue;
    feeds.push(fid); skills.add(skill);
    if (fid.includes(':')) bases.add(fid.split(':')[0]);
  }
  return [...feeds, ...[...bases].filter(x => !feeds.includes(x)), ...[...skills].filter(x => !feeds.includes(x))];
}
/**
 * Feeds that change only when there is news: central-bank decisions, statements and speeches, policy rates, data releases, the weekly COT.
 * Market-priced feeds (futures pricing, yields, the global read, levels) change every session, so citing one proves nothing: on 1 Dec,
 * 114 of 134 pack feeds had changed since the day before, including the two cited for the GBP and CHF flips. A change of side must cite
 * one of these (prereg A24, as amended).
 */
export const EVENT_FEEDS = ['beigebook/latest', 'boc/latest', 'boe/latest', 'boj/latest', 'ecb/latest', 'fomc/latest', 'rba/latest', 'rbnz/decisions', 'rbnz/latest',
  'snb/latest', 'policy-rates', 'fed-speakers', 'speech-drift', 'treasury-auctions', 'consumer-confidence', 'cpi', 'gdp', 'ism', 'labor-market', 'ppi',
  'retail-sales', 'trade-balance', 'econ-surprise', 'macro-changes', 'release-reactions', 'events', 'fiscal/events', 'cot-state', 'cot-extremes'];
/** The event feeds among the changed ids (null stays null: no yesterday's pack, fall back to the A20 check). */
export const eventFeedsOnly = ids => (Array.isArray(ids) ? ids.filter(id => EVENT_FEEDS.includes(id)) : null);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The ids in `ids` that `text` names as a whole word (case-insensitive; a letter, digit or _ next to it breaks the match). */
export function citesChanged(text, ids) {
  if (typeof text !== 'string' || !Array.isArray(ids)) return [];
  return ids.filter(id => typeof id === 'string' && id && new RegExp(`(?<![A-Za-z0-9_])${esc(id)}(?![A-Za-z0-9_])`, 'i').test(text));
}
export const CHANGED_TITLE = "News feeds that changed since yesterday's book (central banks, data releases, COT): a change of side must name one of these feed ids in changedBecause, or code keeps yesterday's direction. Market-priced feeds change every session and do not count";
/** The section for the Head and the Currency Manager: changed feed ids grouped by skill; null when unknown (no yesterday's pack). */
export function changedSection(changedFeeds, pack) {
  if (!Array.isArray(changedFeeds)) return null;
  const skillOf = {};
  for (const [sid, s] of Object.entries(pack?.skills ?? {})) for (const fid of Object.keys(s?.feeds ?? {})) skillOf[fid] = sid;
  const by = {};
  for (const id of changedFeeds) if (skillOf[id]) (by[skillOf[id]] ??= []).push(id);
  return Object.keys(by).length ? by : 'none: no feed in the pack changed its numbers since yesterday';
}
