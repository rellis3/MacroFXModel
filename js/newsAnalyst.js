/**
 * Agent 21: the news analyst (plans/DESK_ANALYST_PIPELINE.md §9z). A headline wire for the desk: central-bank feeds,
 * Finnhub's forex and general news (FINNHUB_KEY), market RSS. Every headline is tagged here by rule (the currencies
 * and markets it touches, the topic, a tier); the server then asks a model to read the new tier-1 and tier-2 ones
 * (which way each currency, in one line why, and whether it changes the book). Tier 1 goes to the Desk Terminal's
 * ticker, the session updates, the chief of staff and, through the Desk Pack feed desk-news, the morning events analyst.
 *
 * A headline is context: the desk never trades one. Pure. Tested in js/newsAnalyst.test.mjs.
 */

const decode = s => String(s ?? '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/\s+/g, ' ').trim();
const tagOf = (xml, t) => { const m = xml.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i')); return m ? decode(m[1]) : null; };

/** RSS <item> or Atom <entry> → [{ title, link, ms, source }]. */
export function parseFeed(xml, source) {
  const out = [], blocks = [...String(xml ?? '').matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)].map(m => m[0]);
  for (const b of blocks) {
    const title = tagOf(b, 'title'); if (!title) continue;
    const link = tagOf(b, 'link') || (b.match(/<link[^>]*href="([^"]+)"/i) ?? [])[1] || null;
    const when = tagOf(b, 'pubDate') || tagOf(b, 'published') || tagOf(b, 'updated') || tagOf(b, 'dc:date');
    const ms = Date.parse(when ?? ''); out.push({ title, link, ms: Number.isFinite(ms) ? ms : null, source });
  }
  return out;
}
/** Finnhub /news rows → the same shape. */
export const fromFinnhub = (rows, source = 'Finnhub') => (Array.isArray(rows) ? rows : []).filter(r => r?.headline).map(r => ({ title: decode(r.headline), link: r.url ?? null, ms: Number(r.datetime) * 1000 || null, source: r.source ? `${source}/${r.source}` : source, summary: decode(r.summary ?? '').slice(0, 300) || null }));

// What a headline touches. Words, not names of officials (the desk never names a central banker).
const TOUCH = [
  ['USD', /\b(fed|fomc|federal reserve|treasur(y|ies)|u\.s(?=\.)|us (economy|inflation|jobs|data|yields?)|dollar|greenback|payrolls?|nfp|jobless claims|white house|washington|ism)\b/i, /\bUSD?\b|\bU\.S\./],   // third: "US" in capitals only, never "us"
  ['EUR', /\b(ecb|euro(zone| area)?|eu\b|european (central bank|union|commission)|germany|german|bund|france|french|italy|italian|spain)\b/i],
  ['GBP', /\b(boe|bank of england|sterling|pound|uk|u\.k(?=\.)|britain|british|gilts?)\b/i],
  ['JPY', /\b(boj|bank of japan|yen|japan|japanese|jgbs?)\b/i],
  ['AUD', /\b(rba|reserve bank of australia|aussie|australia|australian)\b/i],
  ['NZD', /\b(rbnz|kiwi|new zealand)\b/i],
  ['CAD', /\b(boc|bank of canada|loonie|canada|canadian)\b/i],
  ['CHF', /\b(snb|swiss national bank|swiss|franc|switzerland)\b/i],
  ['GOLD', /\b(gold|bullion|precious metals?)\b/i],
  ['OIL', /\b(oil|crude|opec\+?|brent|wti|barrels?)\b/i],
  ['EQUITIES', /\b(stocks?|equit(y|ies)|wall street|nasdaq|s&p|dow|shares|nikkei|dax|ftse)\b/i],
  ['CRYPTO', /\b(bitcoin|crypto|ether(eum)?)\b/i],
];
const TOPIC = [
  ['central bank', /\b(rate (decision|cut|hike|path)|cuts? rates?|hikes? rates?|holds? rates?|policy rate|monetary policy|minutes|fomc|ecb|boe|boj|rba|rbnz|snb|bank of (england|japan|canada)|federal reserve|central bank|hawkish|dovish|basis points?)\b/i],
  ['data', /\b(cpi|ppi|inflation|(consumer|producer) prices?|pce|gdp|payrolls?|nfp|adp|jobs report|jolts|job openings|unemployment|retail sales|pmi|ism|jobless|wages?|trade balance|industrial production|durable goods|factory orders|consumer (confidence|sentiment)|housing starts|building permits|home sales)\b/i],
  ['geopolitics', /\b(war|attacks?|strikes?|struck|airstrikes?|bomb(s|s|ed|ing)?|missiles?|invasion|ceasefire|truce|peace (deal|talks)|settlement|sanctions?|troops|conflict|nuclear|elections?|coup|iran|israel|gaza|russia|ukraine|north korea|taiwan|houthis?|red sea)\b/i],
  ['trade', /\b(tariffs?|trade (war|deal|talks)|export controls?|import duties)\b/i],
  ['fiscal', /\b(budget|deficit|debt ceiling|shutdown|fiscal|stimulus|spending bill|bond auction|refunding)\b/i],
  ['energy', /\b(opec\+?|oil (output|supply|production)|crude inventor(y|ies)|gas prices?)\b/i],
  ['earnings', /\b(earnings|revenue|profit (warning|beat|miss)|guidance)\b/i],
];
const BIG = /\b(surprise|unexpected(ly)?|shock|emergency|cuts? rates?|hikes? rates?|raises? rates?|lowers? rates?|rate decision|holds? rates?|intervene|intervention|resign|default|downgrade|war|invasion|attacks?|bomb(s|ed|ing)?|airstrikes?|missiles?|sanctions?|tariffs?|ceasefire|record (high|low)|plunges?|soars?|crash|collapse)\b/i;
const OFFICIAL = /^(Fed|ECB|BoE|BoJ|RBA|RBNZ|BoC|SNB)\b/;
// From a central bank's own feed, only monetary policy is tier 1 (not supervision notices, speeches on payments, etc.)
const POLICY = /\b(monetary policy|policy rate|interest rates?|rate decision|bank rate|deposit facility|fomc)\b/i;
const SOURCE_CCY = { Fed: 'USD', ECB: 'EUR', BoE: 'GBP', BoJ: 'JPY', RBA: 'AUD', RBNZ: 'NZD', BoC: 'CAD', SNB: 'CHF', BEA: 'USD' };

// In a title shouted in capitals "US" may be the word "us", so the capitals rule is off there.
const shouted = text => !/[a-z]/.test(text) && (text.match(/\b[A-Z]{4,}\b/g) ?? []).length >= 2;
const touched = (text, [, re, caps]) => re.test(text) || !!caps && caps.test(text) && !shouted(text);
/** The rule tags for one headline: { ccys, topic, tier }. Tier 1 = market-moving, 2 = macro-relevant, 3 = background. */
export function tagHeadline(h) {
  const text = `${h.title} ${h.summary ?? ''}`;
  const own = SOURCE_CCY[String(h.source ?? '').split('/')[0]];
  const touches = [...new Set([...(own ? [own] : []), ...TOUCH.filter(x => touched(text, x)).map(([k]) => k)])];
  const topic = (TOPIC.find(([, re]) => re.test(text)) ?? ['other'])[0];
  const macro = ['central bank', 'data', 'geopolitics', 'trade', 'fiscal', 'energy'].includes(topic);
  const official = OFFICIAL.test(h.source ?? '');
  const tier = (official && POLICY.test(text)) || (!official && macro && BIG.test(text) && touches.length) ? 1 : (official || (macro && touches.length)) ? 2 : 3;
  return { touches, topic, tier };
}

const norm = t => String(t).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const words = t => new Set(norm(t).split(' ').filter(w => w.length > 3));
const idOf = h => `${h.ms}-${norm(h.title).slice(0, 40)}`;
/**
 * Merge new headlines into the stored wire, newest first, `hours` kept. The same story from several feeds is one item:
 * a near-duplicate (70% of the shorter title's words shared) adds its feed to the item's `sources` instead of a new
 * item. `firstSeen` is when the wire first had it (the reaction check starts there when a feed's stamp is far older).
 * `catchUp` = the first pass after a start, or one made while the saved headlines cannot be read: a story published over half an hour ago was not first seen now, so its
 * publication time stands in (`seenGuess`). Without it, day-old headlines were read again and their reaction timed from the restart.
 */
export function mergeWire(stored, incoming, { now = Date.now(), hours = 120, max = 1000, catchUp = false } = {}) {   // five days: a Thursday's headlines are still here on the Monday after a long weekend (owner 2027-01-01)
  const keep = (stored ?? []).filter(h => h.ms && now - h.ms < hours * 3600e3).map(h => ({ ...h, sources: h.sources?.length ? [...h.sources] : [h.source] }));
  const byId = new Map(keep.map(h => [h.id, h])), seen = keep.map(h => [words(h.title), h]), added = [];
  for (const h of incoming ?? []) {
    if (!h.ms || now - h.ms > hours * 3600e3 || h.ms > now + 10 * 60_000) continue;
    const w = words(h.title);
    const same = byId.get(idOf(h)) ?? seen.find(([s]) => { let k = 0; for (const x of w) if (s.has(x)) k++; return w.size && k / Math.min(w.size, s.size || 1) >= 0.7; })?.[1];
    if (same) { if (h.source && !same.sources.includes(h.source)) same.sources.push(h.source); continue; }
    const t = { id: idOf(h), ...h, sources: [h.source], firstSeen: now, ...(catchUp && now - h.ms > 30 * 60_000 ? { firstSeen: h.ms, seenGuess: true } : {}), ...tagHeadline(h) };
    keep.push(t); added.push(t); seen.push([w, t]); byId.set(t.id, t);
  }
  keep.sort((a, b) => b.ms - a.ms);
  return { wire: keep.slice(0, max), added };
}

const str = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF', 'GOLD', 'OIL', 'EQUITIES', 'CRYPTO'];
/**
 * The model's read of a batch: { items: [{ i, tier, impact: { USD: -2..+2 }, why, book }] } keyed back onto the batch.
 * Impact is an integer from -2 to +2 (2 = a strong push); 0 and anything unreadable are dropped, a fraction rounds
 * away from zero to at least 1. Readers that only look at the sign (v > 0) read it as before.
 */
export function validateRead(obj, batch) {
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.items)) return { ok: false, errors: ['no items'] };
  const out = {};
  for (const x of obj.items) {
    const i = Number(x?.i); if (!Number.isInteger(i) || i < 0 || i >= batch.length) continue;
    const impact = {}; for (const [k, v] of Object.entries(x?.impact ?? {})) { const q = Number(v); if (CCYS.includes(k) && Number.isFinite(q) && q !== 0) impact[k] = Math.sign(q) * Math.min(2, Math.max(1, Math.round(Math.abs(q)))); }
    out[batch[i].id] = { tier: [1, 2, 3].includes(Number(x?.tier)) ? Number(x.tier) : batch[i].tier, impact, why: str(x?.why, 240) ?? '', book: str(x?.book, 200) ?? null, ...(str(x?.detail, 260) ? { detail: str(x?.detail, 260) } : {}) };
  }
  return Object.keys(out).length ? { ok: true, value: out } : { ok: false, errors: ['no usable item'] };
}

/**
 * What the market expects each central bank to do over the next 12 months, for the reader's prompt (the core's cb-pricing banks).
 * Without it a read of "inflation stalled" said it "pushes back rate-cut expectations" on 30 Dec 2026, when rises were priced.
 * A bank with no price is left out; under 10 bp either way is "little change". '' when nothing is priced.
 */
export function pricedLines(banks) {
  return Object.entries(banks ?? {}).filter(([, b]) => Number.isFinite(b?.m12?.bp)).map(([ccy, b]) => {
    const bp = b.m12.bp, size = (Math.abs(bp) / 100).toFixed(2);
    return `${b.bank ?? ccy} (${ccy}): ${Math.abs(bp) < 10 ? 'little change expected' : `${bp > 0 ? 'rate RISES' : 'rate CUTS'} expected, about ${size} points`}`;
  }).join('\n');
}

/** The headlines a reader (terminal, session update, morning desk) wants: since `sinceMs`, at or above `tier`, newest first. */
export function pick(wire, { sinceMs = 0, tier = 2, ccy = null, limit = 40 } = {}) {
  return (wire ?? []).filter(h => h.ms >= sinceMs && (h.read?.tier ?? h.tier) <= tier && (!ccy || h.touches.includes(ccy) || h.read?.impact?.[ccy])).slice(0, limit);
}
/** The News tab's list: every tier 1-2 headline first, then the newest background ones up to `limit`, newest first. (A plain cut at 200 dropped the older tier 1-2 ones before the page filtered.) */
export function pickWide(wire, { limit = 300, ...o } = {}) {
  const all = pick(wire, { ...o, limit: Infinity }), top = all.filter(h => (h.read?.tier ?? h.tier) <= 2).slice(0, limit), ids = new Set(top.map(h => h.id));
  return [...top, ...all.filter(h => !ids.has(h.id)).slice(0, limit - top.length)].sort((a, b) => b.ms - a.ms);
}
/** A picked list with every headline of one London day added (`day` = YYYY-MM-DD), newest first. The pages ask for the day their prices are from, so a headline from the hour a currency moved
 *  is there to set beside it however many have come in since (owner 2027-01-01). */
export function withDay(picked, wire, { day, londonDate, tier = 3, ccy = null } = {}) {
  if (!day || !londonDate) return picked; const ids = new Set(picked.map(h => h.id));
  return [...picked, ...pick(wire, { tier, ccy, limit: Infinity }).filter(h => !ids.has(h.id) && londonDate(h.ms) === day)].sort((a, b) => b.ms - a.ms);
}
/** One line per headline for a prompt. */
export const wireText = hs => hs.map(h => `- ${new Date(h.ms).toISOString().slice(0, 16).replace('T', ' ')} [${h.source}] ${h.title}${h.read?.why ? ` — ${h.read.why}` : ''}${Object.keys(h.read?.impact ?? {}).length ? ` (${Object.entries(h.read.impact).map(([k, v]) => `${k}${(v > 0 ? '+' : '−').repeat(Math.min(2, Math.abs(v)) || 1)}`).join(' ')})` : ''}`).join('\n');
