// js/jarvis/chainMap.js: THE CHAIN AS A MAP, for the Helix Letter (owner 2026-12-24: the desk terminal's picture in the Letter). The Letter printed a row of rings and two
// counts; this carries what connects to what, which links held and which broke, and a plain sentence per break. The verdicts and moves are the desk's own evaluated chain
// (js/macroChain.js evaluateChain, over the window the programme used), never judged again here. Layer 5 (narrative). Two placements travel with it, six columns for a
// wide page and four for a phone, because letter.html is a page with no imports (the friends' site serves a copy). Pure. Tested in js/jarvis/chainMap.test.mjs.
import { CHAIN_NODES, CHAIN_LAYOUT_PAGE, CHAIN_LAYOUT_TALL } from '../macroChain.js';

/** Names a reader outside the desk follows, short enough for a chip on a phone. A node with none here uses its own label. */
export const MAP_NAME = { oil: 'Oil', bei: 'Expected infl.', us2y: 'US 2-year', us10y: 'US 10-year', us30y: 'US 30-year', tp10: 'Term premium', real: 'Real yield', dxy: 'Dollar', gold: 'Gold', copper: 'Copper', audusd: 'AUD/USD', usdcad: 'USD/CAD', usdjpy: 'USD/JPY',
  vix: 'Fear (VIX)', hy: 'Junk credit', nq: 'Nasdaq', spx: 'S&P 500', funding: 'Repo funding', smh: 'Chip makers', xle: 'Energy shares', xlre: 'Property', move: 'Bond fear', ccc: 'Riskiest credit', emdollar: 'EM currencies', emoas: 'EM credit',
  crack: 'Fuel margin', giltgap: 'UK-US gap', bundgap: 'German-US gap', jgbgap: 'Japan-US gap', gbpusd: 'GBP/USD', eurusd: 'EUR/USD', btc: 'Bitcoin' };
/** The same things inside a sentence: "The real yield rose 9 bp". */
const SAY = { oil: 'oil', bei: 'expected inflation', us2y: 'the US 2-year yield', us10y: 'the US 10-year yield', us30y: 'the US 30-year yield', tp10: 'the extra pay for holding US 10-year debt', real: 'the US real yield', dxy: 'the dollar', gold: 'gold', copper: 'copper', audusd: 'the Australian dollar against the US dollar',
  usdcad: 'the US dollar against the Canadian dollar', usdjpy: 'the dollar against the yen', vix: 'the VIX fear gauge', hy: 'the junk-bond credit spread', nq: 'the Nasdaq', spx: 'the S&P 500', funding: 'the cost of overnight cash over its floor', smh: 'chip makers\' shares',
  xle: 'energy shares', xlre: 'property shares', move: 'the bond market\'s fear gauge', ccc: 'the credit spread on the riskiest borrowers', emdollar: 'the dollar against emerging-market currencies', emoas: 'the emerging-market credit spread', crack: 'the margin on refining fuel',
  giltgap: 'the gap between UK and US 10-year yields', bundgap: 'the gap between German and US 10-year yields', jgbgap: 'the gap between Japanese and US 10-year yields', gbpusd: 'the pound against the dollar', eurusd: 'the euro against the dollar', btc: 'Bitcoin' };
const PLURAL = new Set(['smh', 'xle', 'xlre']), VERDICT = { holding: 'h', broken: 'b' }, fin = Number.isFinite;
const NUM = { 1: 'day', 5: 'five sessions', 20: 'twenty sessions' };
/** "the last five sessions"; "the last day" for 1; null when the window is not known. */
export const overWords = win => (NUM[win] ? `the last ${NUM[win]}` : null);
const cap = s => s[0].toUpperCase() + s.slice(1);
const size = e => String(e.text ?? '').replace(/^[+\u2212-]/, '').replace(/bp$/, ' basis points');
const dayOf = iso => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(iso ?? '')); return m ? `${+m[2]} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m[1] - 1]}` : null; };
const moved = e => `${SAY[e.key] ?? e.label} ${e.dir === 'up' ? 'rose' : 'fell'} ${size(e)}`;

/** One broken link in plain words: what both ends did, then what usually happens. Never why it broke, never what comes next. */
export function breakLine(l) {
  const to = dayOf(l.alignedTo ?? l.b?.asOf);
  return `${cap(moved(l.a))} and ${moved(l.b)}${to ? `, to ${to}` : ''}. Usually: ${l.textbook[0].toLowerCase()}${l.textbook.slice(1)}.`.replace(/: a([A-Z])/g, ': A$1');
}
/**
 * links = evaluateChain's; win = the window they were judged over (1 | 5 | 20). Returns { win, over, nodes: [{ k, n, v, d, w, t }], links: [{ a, b, s }], breaks: [{ t, text }] }:
 * n the name, v the move as printed, d up | dn | '' (inside its usual noise), w and t its [column, row] on the wide and the tall grid; s h (held) | b (broke) | q (not judged).
 * null when there is nothing to draw. A chip shows the move its own verdict was judged on (a broken link's first), so the picture and the sentences never give two figures.
 */
export function chainMap(links, win) {
  const ls = (links ?? []).filter(l => CHAIN_LAYOUT_PAGE[l?.a?.key] && CHAIN_LAYOUT_PAGE[l?.b?.key]); if (!ls.length || !overWords(win)) return null;
  const end = {}, rank = l => (l.verdict === 'broken' ? 2 : l.verdict === 'holding' ? 1 : 0);
  for (const l of [...ls].sort((x, y) => rank(y) - rank(x))) for (const e of rank(l) ? [l.a, l.b] : [l.a0 ?? l.a, l.b0 ?? l.b]) if (e && !end[e.key]) end[e.key] = e;
  const nodes = Object.keys(CHAIN_LAYOUT_PAGE).filter(k => CHAIN_NODES[k] && end[k]).map(k => {
    const e = end[k], has = fin(e.delta), up = e.dir === 'up';
    // the Fed's index rises when emerging-market currencies fall: the chip is named for the currencies, so it says which way they went
    if (k === 'emdollar') return { k, n: MAP_NAME[k], v: !has ? 'no data' : e.moved ? (up ? 'weaker' : 'stronger') : 'little changed', d: has && e.moved ? (up ? 'dn' : 'up') : '', w: CHAIN_LAYOUT_PAGE[k], t: CHAIN_LAYOUT_TALL[k] };
    return { k, n: MAP_NAME[k] ?? e.label, v: has ? String(e.text) : 'no data', d: has && e.moved ? (up ? 'up' : 'dn') : '', w: CHAIN_LAYOUT_PAGE[k], t: CHAIN_LAYOUT_TALL[k] };
  });
  return { win, over: overWords(win), nodes, links: ls.map(l => ({ a: l.a.key, b: l.b.key, s: VERDICT[l.verdict] ?? 'q' })),
    breaks: ls.filter(l => l.verdict === 'broken').slice(0, 8).map(l => ({ t: `${MAP_NAME[l.a.key]} \u2192 ${MAP_NAME[l.b.key]}`, text: breakLine(l) })) };
}
/** The Editor's sentence put right: counts judged over several sessions are not "today's" (24 December 2026: "Today 22 links are holding", a five-session count). */
export function chainPeriod(text, over) {
  if (!over || over === 'the last day' || typeof text !== 'string') return text;
  const n = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|most|all)\\b[^.]{0,40}\\b(?:links?|pairs?|pairings?|connections?)\\b';
  return text.replace(new RegExp(`\\b(?:Today|Tonight|This morning|This evening),? (?=${n})`, 'g'), `Over ${over}, `).replace(new RegExp(`(\\b${n}[^.]*?),? (?:today|tonight|this morning|this evening)(?=[,.;])`, 'gi'), `$1 over ${over}`);
}
