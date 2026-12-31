// js/officialNews.js: WHAT THE AUTHORITIES THEMSELVES SAID, for the "why" on Today, Currencies and Pair (owner, 2026-12-30: news that gives causes).
// The wire is mostly FXStreet and Yahoo describing what price just did. A cause comes from the people who make it: central banks, finance ministries, governments. This reads their own
// announcement feeds twice an hour, keeps only the items a currency reader needs, and drops the rest (appointments, consultations, coin designs) by rule. No model, no paid call.
// JAPAN'S INTERVENTION FIGURE. The Ministry of Finance publishes each month how much it spent buying or selling yen. The headline on 30 Dec 2026 was "Yen gains ground as
// intervention risks grow"; the ministry's own figure, out the same morning, was zero for 27 Nov to 28 Dec. So the figure is read from the release and carried as a fact.
// Pure except readOfficial(), which takes its fetcher. Tested in officialNews.test.mjs.
import { parseFeed } from './newsAnalyst.js';

/** [id, currency, who (as the page names them), feed]. All free, no key; checked from here on 2026-12-30. Refused, so not listed: US Treasury (404), BLS, EIA and OPEC (403), Australia's ABS (503). */
export const OFFICIAL_FEEDS = [
  ['Fed', 'USD', 'The Fed', 'https://www.federalreserve.gov/feeds/press_all.xml'],
  ['ECB', 'EUR', 'The ECB', 'https://www.ecb.europa.eu/rss/press.html'],
  ['BoE', 'GBP', 'The Bank of England', 'https://www.bankofengland.co.uk/rss/news'],
  ['BoJ', 'JPY', 'The Bank of Japan', 'https://www.boj.or.jp/en/rss/whatsnew.xml'],
  ['MoF Japan', 'JPY', 'Japan\'s finance ministry', 'https://www.mof.go.jp/english/news.rss'],
  ['SNB', 'CHF', 'The Swiss National Bank', 'https://www.snb.ch/public/en/rss/pressrel'],
  ['BoC', 'CAD', 'The Bank of Canada', 'https://www.bankofcanada.ca/content_type/press-releases/feed/'],
  ['RBA', 'AUD', 'The Reserve Bank of Australia', 'https://www.rba.gov.au/rss/rss-cb-media-releases.xml'],
  ['RBNZ', 'NZD', 'The Reserve Bank of New Zealand', 'https://www.rbnz.govt.nz/feeds/news'],
  ['White House', 'USD', 'The White House', 'https://www.whitehouse.gov/news/feed/'],
];
const KINDS = [
  ['intervention', /\bintervention\b/i],
  ['policy', /\b(policy rate|bank rate|cash rate|official cash rate|key (?:ecb )?interest rates?|interest rates?|monetary policy (?:decision|statement|report|meeting|summary|account)|FOMC (?:statement|minutes)|minutes of the (?:monetary|federal open)|summary of opinions|outlook for economic activity|asset purchase|quantitative (?:easing|tightening)|sight deposits|economic projections|financial stability report)\b/i],
  ['trade', /\b(tariffs?|sanctions?|trade (?:deal|agreement|war)|export controls?|embargo)\b/i],
  ['conflict', /\b(military strikes?|precision strikes?|decisive strike|ceasefire|declares? war|invasion|missile)\b/i],
];
const ROUTINE = /\b(appoint|award|museum|coin|banknote|note design|consultation|invites comment|threshold|standards advisory|panel|seminar|conference programme|vacanc|statistics|survey on|contract interest rates|auction result|to be issued|anniversary|christmas|what they are saying|community reinvestment|enforcement action|termination of|rally behind)|^interest rate \(/i;
/** What kind of news one title is, or null when a currency reader has no use for it. */
export function kindOf(title) { const t = String(title ?? ''); const k = KINDS.find(([, re]) => re.test(t))?.[0] ?? null; return !k || (k !== 'intervention' && ROUTINE.test(t)) ? null : k; }

const num = s => Number(String(s).replace(/,/g, ''));
/** The amount in the ministry's monthly intervention release: { from, to, yen (yen, 0 = none) } or null when the page does not read as expected. */
export function interventionFact(page) {
  const t = String(page ?? '').replace(/<[^>]*>/g, ' ').replace(/&yen;|&#165;/gi, '\u00A5').replace(/\s+/g, ' ');
  const m = /for the period from ([A-Z][a-z]+ \d{1,2}, \d{4}) through ([A-Z][a-z]+ \d{1,2}, \d{4})\s*\u00A5\s*([\d,]+(?:\.\d+)?)\s*(trillion|billion|million)?/.exec(t); if (!m) return null;
  const yen = num(m[3]) * ({ trillion: 1e12, billion: 1e9, million: 1e6 }[m[4]] ?? 1); return Number.isFinite(yen) ? { from: m[1], to: m[2], yen } : null;
}
const short = d => String(d).replace(/^([A-Z][a-z]{2})[a-z]* (\d{1,2}), \d{4}$/, '$2 $1');
export const interventionText = f => (!f ? '' : f.yen === 0 ? `Japan spent nothing on currency intervention from ${short(f.from)} to ${short(f.to)}` : `Japan spent \u00A5${f.yen >= 1e12 ? `${(f.yen / 1e12).toFixed(1)} trillion` : `${Math.round(f.yen / 1e9)} billion`} on currency intervention from ${short(f.from)} to ${short(f.to)}`);

/** Items from one feed's XML: { src, ccy, who, kind, title, link, ms }, newest first, `days` kept. */
export function pickOfficial(xml, [src, ccy, who], { now = Date.now(), days = 10 } = {}) {
  return parseFeed(xml, src).filter(h => h?.title && Number.isFinite(h.ms) && h.ms <= now + 36e5 && now - h.ms < days * 864e5).map(h => ({ src, ccy, who, kind: kindOf(h.title), title: String(h.title).replace(/^\d{4}-\d{2}-\d{2} - /, '').replace(/\s+/g, ' ').trim(), link: h.link ?? null, ms: h.ms })).filter(h => h.kind).sort((a, b) => b.ms - a.ms);
}
/** Read every feed. get(url) -> text. A feed that fails is named in `missing` and costs the others nothing. */
export async function readOfficial(get, { now = Date.now() } = {}) {
  const missing = [], items = (await Promise.all(OFFICIAL_FEEDS.map(async f => { try { return pickOfficial(await get(f[3]), f, { now, days: f[0] === 'MoF Japan' ? 35 : 10 }); } catch (e) { missing.push({ src: f[0], why: String(e?.message ?? e).slice(0, 80) }); return []; } }))).flat();
  const iv = items.find(x => x.kind === 'intervention' && x.src === 'MoF Japan' && /^https:\/\/www\.mof\.go\.jp\//.test(x.link ?? '')); let intervention = null;
  if (iv) try { const f = interventionFact(await get(iv.link)); if (f) { iv.fact = f; iv.say = interventionText(f); intervention = { ...f, say: iv.say, ms: iv.ms, link: iv.link }; } } catch (e) { missing.push({ src: 'MoF Japan intervention figure', why: String(e?.message ?? e).slice(0, 80) }); }
  // one intervention figure: the newest; an older month's release is history
  const first = items.filter(x => x.kind === 'intervention').sort((a, b) => b.ms - a.ms)[0], kept = items.filter(x => x.kind !== 'intervention' || x === first);
  return { ok: kept.length > 0, at: new Date(now).toISOString(), items: kept.sort((a, b) => b.ms - a.ms).slice(0, 60), intervention, missing, sources: OFFICIAL_FEEDS.map(f => f[0]) };
}

/** Does a wire headline say what happened, or only what price did? Higher = more of a cause. For choosing which headline to quote. */
const PRICE_TALK = /\b(hovers?|holds?|steady|gains?|ground|struggles?|languish\w*|edges?|stalls?|slips?|climbs?|rises?|falls?|declines?|drifts?|flat|near|lows?|highs?|rebounds?|bounces?|recover\w*|awaits?|ahead of|looms?|eye|sticks to|modest|subdued|weakens?|strengthens?)\b/gi;
const CAUSE_TALK = /\b(hikes?|cuts?|raises?|intervention|intervenes?|tariffs?|sanctions?|strikes?|attack|fiscal|budget|election|resign\w*|inflation|CPI|GDP|payrolls|jobs|stockpiles?|surges?|OPEC|default|downgrade|ceasefire|votes?|warns?|says)\b/gi;
export const causeScore = t => (String(t ?? '').match(CAUSE_TALK) ?? []).length * 2 - (String(t ?? '').match(PRICE_TALK) ?? []).length;
