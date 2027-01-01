// js/terminal/newsCheck.js: A NEWS NOTE THAT DISAGREES WITH LIVE PRICES IS NOT PRINTED (review of 31 Dec 2026: "dollar and equities ease" stood on Today while the dollar was up).
// The one-line note under a headline is the news reader's own sentence, written when the headline came in. It is hidden when it says a market is going one way and that market has
// clearly gone the other way today, or when it talks of rate cuts while markets price a rise. The headline itself always stays.
// A headline that quotes a price far from today's ("Kiwi below 0.6500" with NZD/USD at 0.53) is marked, so Today leaves it out and News says so.
// 31 Dec 2026: all eight currencies, and the reader's own sign for a market its note names ("bid for gold, dollar and franc" stood under a headline while the franc was the weakest currency).
// The server runs it on /api/desk-news and on the headline block the writers get, so the pages, Helix and the letters all read the checked notes.
// Pure: no DOM, no fetch. Tested in newsCheck.test.mjs.
import { levelOff } from './worldStoryCore.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const UP = 'rises?|rose|gains?|climbs?|rall(?:y|ies)|firms?|firmer|jumps?|strengthens?|strength|higher|advances?', DN = 'falls?|fell|eases?|slips?|drops?|declines?|weakens?|weakness|softens?|softer|lower|slides?|retreats?';
/** subject, how far it has moved today with the least that counts as clearly moved, and the words before it that make it another currency */
const SUBJ = [['dollar|greenback|usd', c => [c.today?.USD, 0.45], /\b(new zealand|australian|canadian|hong kong|aussie|kiwi)\s+$/i], ['euro', c => [c.today?.EUR, 0.45]], ['pound|sterling', c => [c.today?.GBP, 0.45]], ['yen', c => [c.today?.JPY, 0.45]], ['francs?', c => [c.today?.CHF, 0.45]], ['loonie|canadian dollar', c => [c.today?.CAD, 0.45]], ['aussie|australian dollar', c => [c.today?.AUD, 0.45]], ['kiwi|new zealand dollar', c => [c.today?.NZD, 0.45]],
  ['equities|stocks|shares', c => [c.live?.markets?.SPX500?.chgPct, 0.3]], ['oil|crude|brent', c => [c.live?.markets?.BRENT?.chgPct ?? c.live?.markets?.WTI?.chgPct, 1]], ['gold', c => [c.live?.markets?.GOLD?.chgPct, 0.3]]];
/** The markets the reader signs (read.impact), the words that name each, and its move today with the least that counts. */
const S45 = k => c => [c.today?.[k], 0.45], KEYS = { USD: [/\b(dollar|greenback|usd|dxy)\b/i, S45('USD')], EUR: [/\b(euro|eur)\b/i, S45('EUR')], GBP: [/\b(pound|sterling|gbp)\b/i, S45('GBP')], JPY: [/\b(yen|jpy)\b/i, S45('JPY')], CHF: [/\b(francs?|chf)\b/i, S45('CHF')],
  CAD: [/\b(canadian dollar|loonie|cad)\b/i, S45('CAD')], AUD: [/\b(australian dollar|aussie|aud)\b/i, S45('AUD')], NZD: [/\b(new zealand dollar|kiwi|nzd)\b/i, S45('NZD')], EQUITIES: [/\b(equit\w+|stocks|shares)\b/i, c => [c.live?.markets?.SPX500?.chgPct, 0.3]],
  OIL: [/\b(oil|crude|brent|wti)\b/i, c => [c.live?.markets?.BRENT?.chgPct ?? c.live?.markets?.WTI?.chgPct, 1]], GOLD: [/\bgold\b/i, c => [c.live?.markets?.GOLD?.chgPct, 0.3]] }, OTHER = /\b(new zealand|australian|canadian|hong kong|aussie|kiwi) dollar\b/gi;
/** The reader signed a market one way, its note names that market, and it has clearly gone the other way today. */
export function signClash(read, c = {}) {
  const t = String(read?.why ?? ''); if (!t) return '';
  for (const [k, s] of Object.entries(read.impact ?? {})) { const K = KEYS[k]; if (!K || !s) continue; const [v, min] = K[1](c); if (fin(v) && Math.abs(v) >= min && Math.sign(v) === -Math.sign(s) && K[0].test(k === 'USD' ? t.replace(OTHER, '') : t)) return `it reads as ${s > 0 ? 'good' : 'bad'} for ${k}, and today that is ${v > 0 ? 'up' : 'down'}`; }
  return '';
}
// A NOTE THAT SAYS THE OPPOSITE OF ITS OWN HEADLINE (panel review, 1 Jan 2027: "US Dollar Nudges Higher Against Canada's Loonie" over "Loonie firms as rate-hike expectations build"). Both texts are
// read by rule for the markets they send one way; "the dollar rises against the loonie" also sends the loonie down. A market a text sends both ways, or not at all, is left out of it.
const WHO = [['USD', '(?:us |u\\.s\\. )?dollar(?: index)?|greenback|usd|dxy'], ['EUR', 'euro|eur'], ['GBP', '(?:british )?pound|sterling|gbp'], ['JPY', '(?:japanese )?yen|jpy'], ['CHF', '(?:swiss )?francs?|chf'], ['CAD', "(?:canada['\u2019]s )?loonie|canadian dollar|cad"], ['AUD', 'aussie(?: dollar)?|australian dollar|aud'], ['NZD', 'kiwi(?: dollar)?|new zealand dollar|nzd'],
  ['GOLD', 'gold'], ['OIL', 'oil|crude|brent|wti'], ['EQUITIES', 'stocks|shares|equities|wall street']];
const MOVE = `(?:(?:nudges?|edges?|inch(?:es)?|ticks?|moves?|drifts?|trades?|pushes|heads?|turns?|closes?|ends?|opens?|is|are|slightly|modestly|sharply|further|broadly|mostly)\\s+){0,3}`, UPS = `${UP}|up|surges?|soars?|rebounds?|recovers?`, DNS = `${DN}|down|tumbles?|sinks?|plunges?|loses? ground`;
/** { USD: 1, CAD: -1 }: the markets a text sends one way. */
export function saysOf(text) {
  const t = ` ${String(text ?? '')} `.replace(/\s+/g, ' '), got = {}, put = (k, s) => { (got[k] ??= new Set()).add(s); };
  for (const [k, w] of WHO) for (const m of t.matchAll(new RegExp(`(?<![\\w/])(?:${w})(?:\\s+prices?)?\\s+${MOVE}(?:(${UPS})|(${DNS}))\\b(?:\\s+(?:slightly|sharply|further))?(?:\\s+(?:against|versus|vs\\.?)\\s+(?:the\\s+)?([^,.;:]{3,40}))?`, 'gi'))) {
    // "the Canadian dollar rises" is not the US dollar
    if (k === 'USD' && /\b(canadian|australian|new zealand|hong kong|singapore|aussie|kiwi)\s*$/i.test(t.slice(0, m.index))) continue;
    const s = m[1] ? 1 : -1, rest = t.slice(m.index + m[0].length, m.index + m[0].length + 45); put(k, s); if (/\b(then|before|but|pares?|erases?|revers\w+)\b/i.test(rest)) put(k, -s);   // it went one way and then the other
    if (m[3]) for (const [k2, w2] of WHO) if (k2 !== k && new RegExp(`^(?:${w2})\\b`, 'i').test(m[3].trim())) put(k2, -s);
  }
  return Object.fromEntries(Object.entries(got).filter(([, v]) => v.size === 1).map(([k, v]) => [k, [...v][0]]));
}
/** The reason a note disagrees with the headline it stands under, or ''. */
export function titleClash(title, why) {
  const a = saysOf(title), b = saysOf(why), k = Object.keys(a).find(x => b[x] && b[x] !== a[x]);
  return k ? `the headline has ${k} ${a[k] > 0 ? 'up' : 'down'} and the note has it ${b[k] > 0 ? 'up' : 'down'}` : '';
}
/** The reason a note is not printed, or ''. c = { today: { USD: score, ... }, live: /api/market-live, priced: /api/priced-vs-desk }. */
export function clash(text, c = {}) {
  const t = String(text ?? ''); if (!t || !c) return '';
  for (const [rx, read, not] of SUBJ) {
    const [v, min] = read(c); if (!fin(v) || Math.abs(v) < min) continue;
    // "dollar and equities ease", "oil weakness": the subject, up to three words that do not change it, then the direction
    const m = new RegExp(`\\b(${rx})\\b(?:\\s+(?:and|prices?|is|are|markets?|equities|stocks|shares|gold|oil|slightly|further|broadly)){0,3}\\s+(?:(${UP})|(${DN}))\\b`, 'i').exec(t);
    if (!m || (not && not.test(t.slice(0, m.index)))) continue;
    if ((m[2] ? 1 : -1) === -Math.sign(v)) return `it says ${m[1].toLowerCase()} ${m[2] ? 'up' : 'down'}, and today it is ${v > 0 ? 'up' : 'down'}`;
  }
  const p = (c.priced?.rows ?? []).find(r => r.ccy === 'USD')?.market?.next?.prob;
  return fin(p) && p > 0.15 && /\brate[- ]cuts?\b/i.test(t) ? 'it talks of rate cuts, and markets price a rise' : '';
}
const NAMES = { EUR: /\beuro\b|\bEUR\b/i, GBP: /\bpound|sterling|\bGBP\b/i, JPY: /\byen\b|\bJPY\b/i, AUD: /australian dollar|aussie|\bAUD\b/i, NZD: /new zealand dollar|kiwi|\bNZD\b/i, CAD: /canadian dollar|loonie|\bCAD\b/i, CHF: /swiss franc|\bCHF\b/i };
/** Does the headline quote a price for a currency it names that is nowhere near today's? */
export const priceOff = (title, live) => Object.entries(NAMES).some(([c, rx]) => rx.test(String(title ?? '')) && levelOff(title, c, live));
/** The wire's items with the two checks on each. Items are copied, never changed in place. */
export const checkItems = (items, c) => (!c && !(items ?? []).some(h => titleClash(h.title, h.read?.why)) ? items : (items ?? []).map(h => { const w = titleClash(h.title, h.read?.why) || (c ? clash(h.read?.why, c) || signClash(h.read, c) : ''), off = c ? priceOff(h.title, c.live) : false; return !w && !off ? h : { ...h, ...(w ? { read: { ...h.read, why: '', whyHidden: w } } : {}), ...(off ? { priceOff: true } : {}) }; }));
