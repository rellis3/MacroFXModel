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
export const checkItems = (items, c) => (!c ? items : (items ?? []).map(h => { const w = clash(h.read?.why, c) || signClash(h.read, c), off = priceOff(h.title, c.live); return !w && !off ? h : { ...h, ...(w ? { read: { ...h.read, why: '', whyHidden: w } } : {}), ...(off ? { priceOff: true } : {}) }; }));
