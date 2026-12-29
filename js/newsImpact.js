/**
 * The news wire's market read (owner, 2026-11-05): for a headline the news analyst has read, which of the desk's
 * markets it bears on and which way, whether the market then moved that way, and the running record of how often it
 * did. Everything here is description, never a signal: a headline is context, and the record says what followed
 * past headlines, not what the next one will do.
 *
 * 1. Pairs. The analyst gives an impact per currency or asset (-2..+2: +2 a strong push up, +1 a push up, -1 / -2
 *    down). For each of the desk's markets:
 *      FX pair        direction = impact[base] - impact[quote]   (a leg the read leaves out counts 0)
 *      equity index   EQUITIES       GOLD   GOLD       WTI, BRENT   OIL       BTCUSD   CRYPTO
 *    Other markets (silver, copper, gas, ags) have no read key and are left out. A market with direction 0 is left
 *    out. Against today's book card: a LONG card (any rating containing LONG) with direction > 0 is "supports",
 *    < 0 "against"; SHORT the other way round; FLAT or no card: no stance.
 *
 * 2. Reaction. For each impacted market (up to six per headline), the mid at the headline's time t0 and at t0+5 and
 *    t0+30 minutes, from OANDA M1 mid closes: the price at a time is the close of the last minute bar that ended at
 *    or before it (within 10 minutes; otherwise no price). t0 is the publication time, or the time the wire first
 *    saw it when the feed's stamp is more than 30 minutes earlier (a feed that stamps the day, not the minute).
 *    The move is measured in units of that market's TYPICAL move over the same horizon: the median absolute change
 *    over the h minutes, taken every 5 minutes through the 6 hours of M1 bars before t0 (at least 12 windows). This
 *    is a simple trailing realised measure; a quiet Asian morning makes a London move look larger.
 *      units = (p(t0+h) - p(t0)) / typical(h) x sign(direction)     (positive = the way the read implied)
 *      label = "none" when |units| < 0.5, else "with" (units > 0) or "against" (units < 0)
 *    The headline's label at each horizon is the mean of its markets' signed units, labelled the same way.
 *
 * 3. Record. Per source and per topic: of the tier-1/2 headlines with a label, how many moved with the read, against
 *    it, or not clearly, at 5 and 30 minutes. A headline seen on several feeds counts once under each of them.
 *    Description, not a signal: many headlines land on a market already moving, and nothing here controls for that.
 *    PLACEBO below is what the same scoring gives for the same reads at times that had nothing to do with them.
 *
 * Pure: no fetch, no KV, no clock (pass `now`). Tested in js/newsImpact.test.mjs.
 */
import { DESK_UNIVERSE, instrumentLegs, groupOf } from './deskPack.js';

export const IMPACT_KEYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF', 'GOLD', 'OIL', 'EQUITIES', 'CRYPTO'];
const ASSET_KEY = { GOLD: 'GOLD', WTI: 'OIL', BRENT: 'OIL', BTCUSD: 'CRYPTO' };
export const NOTE = 'description, not a signal';

/** The read key(s) a market answers to: [base, quote] for a pair, [key] for an asset, null when none. */
export function marketKeys(inst) {
  const g = groupOf(inst);
  if (g === 'fx_majors' || g === 'fx_crosses') return instrumentLegs(inst);
  if (g === 'indices') return ['EQUITIES'];
  return ASSET_KEY[inst] ? [ASSET_KEY[inst]] : null;
}

/** A card's stance on a direction: 'supports' | 'against' | null. */
export function stance(rating, dir) {
  const s = /LONG/.test(String(rating ?? '')) ? 1 : /SHORT/.test(String(rating ?? '')) ? -1 : 0;
  if (!s || !dir) return null;
  return Math.sign(dir) === s ? 'supports' : 'against';
}

/**
 * Which of the read's keys a headline's TITLE names. The model reads a story about one currency as a move in another
 * (review 2026-11-27: "India swaps ... outsized RBI rate hike" read as USD down and fanned to EURUSD and USDJPY;
 * "Canadian Dollar draws support from BoC rate hike bets" read as USD down and shown on 15 cards).
 */
export const TITLE_RX = {
  // "dollar" alone is the US one; "US" counts when a US figure follows within a few words ("US November core PCE"), so "told us" does not
  USD: /\b(USD|(?<!\b(canadian|australian|aussie|new zealand|kiwi|hong kong|singapore|taiwan|nz|hk) )dollar(?! (general|tree)\b)|greenback|DXY|Fed|FOMC|Powell|Treasur(y|ies)|(non-?farm )?payrolls?|NFP|jobless claims|(US|U\.S\.) ([\w'-]+ ){0,3}?(yields?|data|CPI|PPI|PCE|jobs|economy|inflation|GDP|retail|unemployment|ISM|PMI|durable|consumer|housing|factory))\b/i,
  EUR: /\b(EUR|euro|ECB|Lagarde|eurozone|euro area|German|Bunds?)\b/i,
  GBP: /\b(GBP|pound|sterling|cable|BoE|Bank of England|UK|Britain|British|gilts?)\b/i,
  JPY: /\b(JPY|yen|BoJ|Bank of Japan|Japan|Japanese|JGBs?|Ueda|Tokyo)\b/i,
  AUD: /\b(AUD|Aussie|Australian?|RBA)\b/i,
  NZD: /\b(NZD|kiwi|New Zealand|RBNZ)\b/i,
  CAD: /\b(CAD|loonie|Canadian|Canada|BoC|Bank of Canada)\b/i,
  CHF: /\b(CHF|franc|SNB|Swiss|Switzerland)\b/i,
  EQUITIES: /\b(stocks?|equit(y|ies)|S&P|Nasdaq|Dow|Wall Street|shares|Russell|DAX|FTSE)\b/i,
  GOLD: /\b(gold|XAU|bullion|precious)\b/i,
  OIL: /\b(oil|crude|WTI|Brent|OPEC)\b/i,
};
const FX_KEYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
// a currency the desk does not read (currency and central-bank words only, not country names): a story about it names a currency, just not one of ours
const OTHER_CCY_RX = /\b(INR|rupee|RBI|CNY|CNH|yuan|renminbi|PBoC|KRW|ZAR|rand|SARB|MXN|peso|Banxico|TRY|lira|BRL|NOK|krone|Norges|SEK|krona|Riksbank|SGD|HKD|IDR|rupiah|PHP|THB|baht|PLN|zloty|HUF|forint|CZK)\b/i;
/** The desk's currencies (and assets) a title names. */
export const namedKeys = title => Object.keys(TITLE_RX).filter(k => TITLE_RX[k].test(String(title ?? '')));
/**
 * The read restricted to the currencies its title names. When the title names any currency (ours or another), a
 * currency key it does not name is dropped: the Canadian dollar story keeps CAD and loses its USD read; the rupee story
 * keeps nothing. A title that names no currency at all (a risk-off or equities story) keeps its read whole. Asset keys
 * (equities, gold, oil, crypto) are kept as read.
 */
export function titledImpact(impact, title) {
  const im = impact ?? {};
  if (title == null) return { ...im };
  const t = String(title), named = new Set(namedKeys(t));
  const anyCcy = FX_KEYS.some(k => named.has(k)) || OTHER_CCY_RX.test(t);
  const agrees = ([k, v]) => { const s = statedMove(t, k); return !s || !+v || Math.sign(+v) === s; };   // "Oil slips ..." never carries OIL up
  if (!anyCcy) return Object.fromEntries(Object.entries(im).filter(agrees));
  return Object.fromEntries(Object.entries(im).filter(([k]) => !FX_KEYS.includes(k) || named.has(k)).filter(agrees));
}
// The move a title itself states for a market: its PRICE word followed at once by a move word ("Oil slips", "gold prices rise", "dollar lower"). Price words
// only, never an institution ("Fed eases" states no price move), and never half of a pair ("EUR/USD rises" says nothing for USD alone).
const MOVE_DN = 'slips?|slipped|falls?|fell|drops?|dropped|sinks?|sank|slides?|slid|tumbles?|tumbled|plunges?|plunged|declines?|declined|dips?|dipped|retreats?|retreated|eases?|eased|weakens?|weakened|slumps?|slumped|lower|down';
const MOVE_UP = 'rises?|rose|jumps?|jumped|gains?|gained|climbs?|climbed|surges?|surged|rall(?:y|ies|ied)|soars?|soared|advances?|advanced|strengthens?|strengthened|firms?|firmed|rebounds?|rebounded|higher|up';
const PRICE_WORD = {
  USD: '(?<!\\b(?:canadian|australian|aussie|new zealand|kiwi|hong kong|singapore|taiwan|nz|hk) )dollar|greenback|DXY|USD', EUR: 'euro|EUR', GBP: 'pound|sterling|GBP', JPY: 'yen|JPY',
  AUD: 'aussie|australian dollar|AUD', NZD: 'kiwi|new zealand dollar|NZD', CAD: 'loonie|canadian dollar|CAD', CHF: 'swiss franc|franc|CHF',
  EQUITIES: 'stocks|equities|shares|wall street|S&P 500|nasdaq|dow', GOLD: 'gold|bullion|XAU', OIL: 'oil|crude|WTI|brent',
};
const MOVE_RX = Object.fromEntries(Object.entries(PRICE_WORD).map(([k, w]) => [k, new RegExp(`(?<![/\\w])(?:${w})(?: prices?| futures)? (?:(${MOVE_UP})|(${MOVE_DN}))\\b`, 'i')]));
/** +1 when the title says this market rose, -1 when it says it fell, 0 when it states no move for it. */
export function statedMove(title, key) { const m = MOVE_RX[key]?.exec(String(title ?? '')); return m ? (m[1] ? 1 : -1) : 0; }
// 2026-12-29: what a title says about a market without a move word ("yen lingers", "yen stays weak", "dollar stands strong", "dollar holds firm")
const STATE_RX = Object.fromEntries(Object.entries(PRICE_WORD).map(([k, w]) => [k, new RegExp(`(?<![/\\w])(?:${w})(?: prices?)? (?:(?:stands?|stays?|holds?|remains?|is|looks?) )?(?:(strong|firm|bid)|(weak|soft|subdued|lingers?|languish\\w*|under pressure))\\b`, 'i')]));
// a statistics bulletin whose title carries only its name and its period: "Average Contract Interest Rates on Loans and Discounts (Nov.)"
const BULLETIN_RX = /\((?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?(?: \d{4})?\)\s*$/i;
const RISK_MOOD_RX = /\brisk[- ]?(?:off|aversion)\b/i;
/** +1 / -1 when a title prints a trade or current-account balance better / worse than the figure it was set against, else 0. */
export function balanceMiss(title) {
  const m = /balance\b[^\d+-]*([+-]?\d[\d.,]*)\s*[a-z]*\s+(?:vs\.?|versus|against)\s+([+-]?\d[\d.,]*)/i.exec(String(title ?? '')); if (!m) return 0;
  const [a, b] = [m[1], m[2]].map(x => Number(x.replace(/,/g, ''))); return Number.isFinite(a) && Number.isFinite(b) ? Math.sign(a - b) : 0;
}
/**
 * The keys of a read whose DIRECTION the headline itself, or the analyst's own one-line reason, can carry; the rest are named with no arrow. Returns
 * { impact, unsaid: [keys] }. A key loses its arrow when the title says the opposite in words (statedMove, the state words above, a balance that missed),
 * when the title is a bulletin's name with no figure in it, or when neither the title nor the reason names the market ("Guyana closes in on Venezuela's oil
 * output" read as USD up). Display only: the stored read and its track record are untouched.
 */
export function carriedImpact(impact, { title, why = '' } = {}) {
  const t = String(title ?? ''), out = {}, unsaid = [], bulletin = BULLETIN_RX.test(t) && !/\d/.test(t.replace(BULLETIN_RX, '')), miss = balanceMiss(t);
  for (const [k, v] of Object.entries(impact ?? {})) {
    if (!+v) continue;
    const s = STATE_RX[k]?.exec(t), said = statedMove(t, k) || (s ? (s[1] ? 1 : -1) : 0) || (miss && FX_KEYS.includes(k) ? miss : 0);
    const named = !TITLE_RX[k] || TITLE_RX[k].test(t) || TITLE_RX[k].test(String(why ?? ''));
    // risk-off is itself the reason for a haven (yen, franc) or risk markets to move: the headline need not name them
    const mood = RISK_MOOD_RX.test(t) && /^(JPY|CHF|EQUITIES)$/.test(k);
    if (bulletin || !(named || mood) || (said && Math.sign(+v) !== said)) unsaid.push(k); else out[k] = v;
  }
  return { impact: out, unsaid };
}
/** The currency a title is about when the desk does not follow it ("peso"), else null. */
export const otherCcy = title => (FX_KEYS.some(k => TITLE_RX[k].test(String(title ?? '').replace(/\bUS\b/g, ''))) ? null : OTHER_CCY_RX.exec(String(title ?? ''))?.[0] ?? null);
/** A preview, forecast or bank-research piece: no event to react to, so no 5m / 30m verdict. */
const PREVIEW_RX = /\b(weekly forecast|week ahead|weekly outlook|forecast|preview|outlook|price prediction|technical analysis|what to expect|chart of the (day|week)|elliott wave)\b|\s[–-]\s(MUFG|ING|Commerzbank|Danske|Rabobank|UOB|OCBC|BBH|Scotiabank|SocGen|Société Générale|BofA|Goldman Sachs|Morgan Stanley|Citi|HSBC|Nomura|Wells Fargo|TDS|TD Securities|ANZ|Westpac|NAB|CBA|Credit Agricole|BNP Paribas|Natixis|Deutsche Bank|Barclays|Standard Chartered|Julius Baer|ABN Amro|Nordea|SEB|Swissquote|MUFG Research)\s*$/i;
export const isPreview = title => PREVIEW_RX.test(String(title ?? ''));
/** Keep every market with a live card and at most `extra` others (in their order). */
export const capPairs = (pairs, extra = 3) => { let n = 0; return (pairs ?? []).filter(p => p.card || p.stance || n++ < extra); };

/**
 * The markets a read impacts: [{ inst, dir, card, stance }], strongest first, then markets with a live card, then
 * the universe's order. `book` = { INST: rating } for today's live cards (size > 0); omitted = no stances.
 * `title` restricts the read to the currencies the headline names (titledImpact); `extra` keeps the book's markets
 * and at most that many others (capPairs).
 */
export function pairImpacts(impact, { book = {}, universe = DESK_UNIVERSE, max = 16, title, extra } = {}) {
  const im = title != null ? titledImpact(impact, title) : (impact ?? {}), out = [];
  const names = Object.values(universe).flat();
  names.forEach((inst, order) => {
    const k = marketKeys(inst); if (!k) return;
    const v = x => (Number.isFinite(+im[x]) ? +im[x] : 0);
    const dir = k.length === 2 ? v(k[0]) - v(k[1]) : v(k[0]);
    if (!dir) return;
    const card = book[inst] ?? null;
    out.push({ inst, dir, card, stance: stance(card, dir), order });
  });
  out.sort((a, b) => Math.abs(b.dir) - Math.abs(a.dir) || (b.card ? 1 : 0) - (a.card ? 1 : 0) || a.order - b.order);
  const kept = Number.isFinite(extra) ? capPairs(out, extra) : out;
  return kept.slice(0, max).map(({ order, ...r }) => r);
}

/** The markets to price for the reaction check: the strongest few, cards first among equals. */
export const reactionMarkets = (pairs, max = 6) => (pairs ?? []).slice(0, max).map(p => p.inst);

/** t0 for the reaction: the publication time, or first seen when the feed's stamp is far earlier. */
export function reactionStart(h, { lagMin = 30 } = {}) {
  const pub = Number(h?.ms), seen = Number(h?.firstSeen);
  if (Number.isFinite(seen) && (!Number.isFinite(pub) || seen - pub > lagMin * 60e3)) return { t0: seen, basis: 'first seen' };
  return Number.isFinite(pub) ? { t0: pub, basis: 'published' } : null;
}

/** Close of the last M1 bar ([{ t: bar start ms, c }], ascending) that ended at or before `ms`, within `tolMin` (and began at or after `after`). */
export function priceAt(bars, ms, { tolMin = 10, after = -Infinity } = {}) {
  let best = null;
  for (const b of bars ?? []) { const end = b.t + 60e3; if (end <= ms) best = b; else break; }
  return best && best.t >= after && ms - (best.t + 60e3) <= tolMin * 60e3 && Number.isFinite(best.c) ? best.c : null;
}

const median = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** The typical absolute move over `horizonMin` minutes in the `lookbackMin` before `beforeMs` (see the header). */
export function typicalMove(bars, beforeMs, horizonMin, { lookbackMin = 360, stepMin = 5, minWindows = 12 } = {}) {
  const pre = (bars ?? []).filter(b => b.t + 60e3 <= beforeMs && b.t >= beforeMs - lookbackMin * 60e3 && Number.isFinite(b.c));
  if (pre.length < 2) return null;
  const moves = [];
  for (let s = pre[0].t + 60e3; s + horizonMin * 60e3 <= beforeMs; s += stepMin * 60e3) {
    const a = priceAt(pre, s, { tolMin: 3 }), b = priceAt(pre, s + horizonMin * 60e3, { tolMin: 3 });
    if (a != null && b != null) moves.push(Math.abs(b - a));
  }
  const m = moves.length >= minWindows ? median(moves) : null;
  return m > 0 ? m : null;
}

const labelOf = u => (u == null ? null : Math.abs(u) < 0.5 ? 'none' : u > 0 ? 'with' : 'against');
/** One market's move at one horizon: { move, units, label }, or null when a price or the typical move is missing. */
export function scoreMove({ p0, p, typical, dir }) {
  if (![p0, p, typical].every(Number.isFinite) || typical <= 0 || !dir) return null;
  const units = +(((p - p0) / typical) * Math.sign(dir)).toFixed(2);
  return { move: +(p - p0).toPrecision(6), units, label: labelOf(units) };
}

/**
 * Score one market from its M1 bars (covering t0-6h to t0+30m where available).
 * Returns { inst, dir, p0, p5, p30, typ5, typ30, m5, m30 } (m5/m30 = scoreMove results or null).
 */
export function scoreMarket(inst, dir, bars, t0) {
  const p0 = priceAt(bars, t0), p5 = priceAt(bars, t0 + 5 * 60e3, { after: t0 }), p30 = priceAt(bars, t0 + 30 * 60e3, { after: t0 });   // a price after t0 must come from a bar that traded after it
  const typ5 = typicalMove(bars, t0, 5), typ30 = typicalMove(bars, t0, 30);
  return { inst, dir, p0, p5, p30, typ5, typ30, m5: scoreMove({ p0, p: p5, typical: typ5, dir }), m30: scoreMove({ p0, p: p30, typical: typ30, dir }) };
}

/** The headline's label at a horizon ('m5' | 'm30'): the mean of its markets' signed units. */
export function headlineReaction(markets, horizon) {
  const us = (markets ?? []).map(m => m?.[horizon]?.units).filter(Number.isFinite);
  if (!us.length) return null;
  const units = +(us.reduce((a, b) => a + b, 0) / us.length).toFixed(2);
  return { units, label: labelOf(units), n: us.length };
}

/** A compact record row for a headline whose reaction is final. */
export function recordRow(h) {
  const r = h?.react; if (!r) return null;
  return { id: h.id, ms: h.ms, sources: h.sources?.length ? h.sources : [h.source], topic: h.topic ?? 'other', tier: h.read?.tier ?? h.tier,
    m5: r.m5?.label ?? null, m30: r.m30?.label ?? null, u5: r.m5?.units ?? null, u30: r.m30?.units ?? null, n: r.markets?.length ?? 0 };
}

/** Add rows to the stored record: one row per id (the first one stands: a second score of the same headline was timed from a restart, not from the news), older than `days` dropped, at most `max`. */
export function appendRecord(rows, add, { now, days = 120, max = 6000 } = {}) {
  const byId = new Map((rows ?? []).map(r => [r.id, r]));
  for (const r of add ?? []) if (r?.id && !byId.has(r.id)) byId.set(r.id, r);
  return [...byId.values()].filter(r => now == null || now - r.ms < days * 864e5).sort((a, b) => b.ms - a.ms).slice(0, max);
}

/**
 * The rate to hold the record against: 1,259 stored reads (16 Nov to 11 Dec 2026), each scored with scoreMarket and headlineReaction on OANDA M1 at
 * the same clock time on ten other days. "with" by repeat ran from about 31% to 37%. It is near a third, not a half, because a move has to pass half a
 * typical move to count either way. No WTI, Brent or Bitcoin bars were in that run.
 */
export const PLACEBO = { reads: 1259, repeats: 10, from: '2026-11-16', to: '2026-12-11', m5: { n: 9456, with: 0.347, against: 0.335, none: 0.318 }, m30: { n: 9399, with: 0.35, against: 0.337, none: 0.313 }, withRange: [0.31, 0.37] };

const blank = () => ({ n: 0, with: 0, against: 0, none: 0 });
const rate = c => (c.n ? +(c.with / c.n).toFixed(3) : null);
/**
 * The track record: overall, by source and by topic, at 5 and 30 minutes. A row without a label at a horizon is not
 * counted there. Sorted by count.
 */
export function aggregateRecord(rows, { minN = 1 } = {}) {
  const groups = { all: { all: { m5: blank(), m30: blank() } }, source: {}, topic: {} };
  const add = (g, key, row) => { const x = (groups[g][key] ??= { m5: blank(), m30: blank() }); for (const hz of ['m5', 'm30']) { const l = row[hz]; if (!l) continue; x[hz].n++; x[hz][l]++; } };
  for (const r of rows ?? []) {
    add('all', 'all', r);
    for (const s of new Set((r.sources ?? []).map(x => String(x).split('/')[0]))) add('source', s, r);
    add('topic', r.topic ?? 'other', r);
  }
  const list = g => Object.entries(groups[g]).map(([key, v]) => ({ key, m5: { ...v.m5, withRate: rate(v.m5) }, m30: { ...v.m30, withRate: rate(v.m30) } }))
    .filter(x => Math.max(x.m5.n, x.m30.n) >= minN).sort((a, b) => b.m30.n - a.m30.n || b.m5.n - a.m5.n || a.key.localeCompare(b.key));
  return { label: NOTE, placebo: PLACEBO, overall: list('all')[0] ?? { key: 'all', m5: { ...blank(), withRate: null }, m30: { ...blank(), withRate: null } }, bySource: list('source'), byTopic: list('topic'), rows: (rows ?? []).length };
}
