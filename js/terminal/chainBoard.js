/**
 * The chain, for the Desk Terminal (desk-terminal.html, "Chain" tab).
 *
 * today.html builds the macro chain from page state it loads itself (FRED history, OANDA daily closes, the gilt /
 * Bund / JGB 10Y, the seven extra chips, the crack spread, and /api/chain-live for the Live window). This module is
 * that same assembly as pure functions over the raw API payloads, so the terminal draws exactly the links and
 * verdicts today.html draws (js/macroChain.js does the judging in both places) and the maths is testable in Node.
 *
 * It explains; it does not predict. None of these links is a validated forward signal on this desk.
 */
import { CHAIN_NODES, CHAIN_LAYOUT, evaluateChain, nodeDelta, nodeBetween, summariseChain, chainForPrompt, leanOf, tintStrength, isLiveFrozen } from '../macroChain.js';
import { mergeLive } from '../chainLive.js';
import { dxySeries, DXY_WEIGHTS } from '../dxyIce.js';

/** OANDA daily series behind the market chips (same map as today.html). */
export const CHAIN_OHLC = { oil: 'WTICO_USD', gold: 'XAU_USD', copper: 'XCU_USD', audusd: 'AUD_USD', usdcad: 'USD_CAD', usdjpy: 'USD_JPY', btc: 'BTC_USD', nq: 'NAS100_USD', spx: 'SPX500_USD', gbpusd: 'GBP_USD', eurusd: 'EUR_USD' };
/** The two legs of the DXY that are not chips of their own: with the four pairs above they rebuild the index from the same daily closes (js/dxyIce.js). */
export const CHAIN_DXY_LEGS = { usdchf: 'USD_CHF', usdsek: 'USD_SEK' };
/** Every daily series the chain loads: the market chips and the two extra DXY legs. */
export const CHAIN_SYMS = { ...CHAIN_OHLC, ...CHAIN_DXY_LEGS };
/** What the dollar chip is on each window. The 20-session window keeps the Fed's broad index (the desk watch judges the same one); it prints weekly, so on 1 and 5
 *  sessions it said the dollar fell while every dollar pair on the board said it rose (2026-12-30: a 24 Dec print beside 29 Dec closes). */
export const DXY_NODE = { label: 'Dollar index DXY', what: 'The dollar index (DXY), rebuilt by its published formula from the daily closes of its six pairs, the same closes as the currency chips. It is about 58% euro. The 20-session window uses the Fed\u2019s broad index instead, which covers more currencies and is published weekly.' };
export const BASKET_NODE = { label: 'Dollar basket', what: 'Live: the four biggest DXY pairs (EUR, JPY, GBP, CAD) at their DXY weights since the last daily close. The 20-session window uses the Fed\u2019s broad index, which is published weekly.' };
/** The DXY on the daily closes, ascending [{date, value}]: only days all six pairs closed. [] when a leg is not loaded. */
export function dxyDaily(ohlc = {}) {
  const keys = Object.keys(DXY_WEIGHTS); if (!keys.every(k => Array.isArray(ohlc?.[k]) && ohlc[k].length)) return [];
  const by = Object.fromEntries(keys.map(k => [k, new Map(ohlc[k].map(p => [p.date, p.value]))])), dates = ohlc.eurusd.map(p => p.date);
  const s = dxySeries(Object.fromEntries(keys.map(k => [k, dates.map(d => by[k].get(d) ?? null)])), dates.length);
  return dates.map((date, i) => ({ date, value: s[i] })).filter(p => p.value != null);
}
/** The DXY's move over a window (or between two dates), named as the DXY; null when a leg is missing. */
export function dxyVal(inputs = {}, win = 1) {
  const pts = dxyDaily(inputs.ohlc); if (!pts.length) return null;
  const v = win?.from ? nodeBetween(pts, CHAIN_NODES.dxy, win.from, win.to) : nodeDelta(pts, CHAIN_NODES.dxy, win);
  return v ? Object.assign(v, { label: DXY_NODE.label }) : null;
}
/** The node's name and explanation as this window measures it: the chain's own, except the dollar on the short windows. e = the evaluated end. */
export const nodeWords = (k, e) => (k === 'dxy' && e?.label === DXY_NODE.label ? { ...CHAIN_NODES.dxy, ...DXY_NODE } : k === 'dxy' && e?.label === BASKET_NODE.label ? { ...CHAIN_NODES.dxy, ...BASKET_NODE } : CHAIN_NODES[k]);
/** /api/fredhistory keys the chain needs (today.html loads a superset). */
export const CHAIN_FRED_KEYS = 'us10y,us2y,us30y,tips,bei,vix,dxy,hy,sofr,iorb,ioer,tp10,fy10';
export const CHAIN_EXTRA = ['smh', 'xle', 'xlre', 'move', 'ccc', 'emdollar', 'emoas'];
export const WINDOWS = ['live', 1, 5, 20];

const num = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };

/**
 * /api/ohlc payload (NEWEST FIRST, prices as strings) -> ascending [{date, value}]. OANDA stamps a daily candle by its
 * OPEN (17:00 New York the evening before), so the date moves forward one day to the session it closes, as today.html does.
 */
export function ohlcAscending(oh) {
  const sessionDate = d => { const t = Date.parse(`${d}T00:00:00Z`); return Number.isFinite(t) ? new Date(t + 864e5).toISOString().slice(0, 10) : ''; };
  return (oh?.values ?? [])
    .map(v => ({ date: sessionDate(String(v.datetime ?? v.time ?? '').slice(0, 10)), value: num(v.close) }))
    .filter(v => v.date && v.value != null)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** SOFR against the Fed's floor (IORB, IOER before 2021-07-29), point by point. */
export function fundingSpread(fred) {
  const sofr = fred?.sofr, iorb = fred?.iorb, ioer = fred?.ioer;
  if (!Array.isArray(sofr) || !sofr.length || !(iorb?.length || ioer?.length)) return [];
  const fl = new Map([...(ioer ?? []).map(p => [p.date, p.value]), ...(iorb ?? []).map(p => [p.date, p.value])]);
  let lastFloor = null;
  return sofr.map(p => { if (fl.has(p.date)) lastFloor = fl.get(p.date); return lastFloor == null ? null : { date: p.date, value: p.value - lastFloor }; }).filter(Boolean);
}

/** A foreign 10Y minus the Treasury 10Y on common dates. */
export function gapSeries(foreign, ust) {
  const by = new Map((ust ?? []).map(p => [p.date, p.value]));
  if (!Array.isArray(foreign) || !foreign.length || !by.size) return [];
  return foreign.filter(p => by.has(p.date)).map(p => ({ date: p.date, value: p.value - by.get(p.date) }));
}

/**
 * Every node's move over the window. inputs: { fred: /api/fredhistory, ohlc: { node: ascending series },
 * intl: /api/intl-yields .series, extra: /api/chain-extra .series, crack: /api/crack .series, live: /api/chain-live }.
 * win: 1 | 5 | 20 | 'live'. Live = the live nodes over the 1-day last prints (a node with no live price keeps its
 * last print, tagged, and is never judged live).
 */
export function chainVals(inputs = {}, win = 20) {
  if (win === 'live') {
    const merged = mergeLive(inputs.live?.nodes ?? {}, chainVals(inputs, 1), { session: inputs.live?.window?.to ? new Date(inputs.live.window.to).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }) : null });
    // bitcoin trades on while everything else is shut: its live figure (1 Jan) stood beside Thursday's for every other market. On a shut day it shows the last session too
    const to = inputs.live?.frozen && inputs.live.window?.to ? new Date(inputs.live.window.to).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }) : null, bt = to ? (inputs.ohlc?.btc ?? []).filter(p => p.date <= to) : [];
    if (bt.length > 1 && bt.at(-1).date === to) merged.btc = { ...nodeDelta(bt, CHAIN_NODES.btc, 1), basis: 'session close' };
    const tl = inputs.fred?.tips?.at?.(-1)?.value;
    if (merged?.real && typeof merged.real.basis === 'string' && merged.real.basis.startsWith('implied') && tl != null) merged.real = { ...merged.real, last: tl + merged.real.delta / 100 };
    if (merged?.dxy && merged.dxy.basis === 'implied basket') merged.dxy = { ...merged.dxy, label: BASKET_NODE.label };
    return merged;
  }
  // win = { from, to }: every node between the same two dates (the timeline prints those dates), else the last `win` prints of each series
  const { fred = {}, ohlc = {}, intl = {}, extra = {}, crack = null } = inputs, out = {};
  const d = (pts, node) => (!Array.isArray(pts) || !pts.length ? null : win?.from ? nodeBetween(pts, CHAIN_NODES[node], win.from, win.to) : nodeDelta(pts, CHAIN_NODES[node], win));
  for (const [node, key] of Object.entries({ bei: 'bei', us2y: 'us2y', us10y: 'us10y', us30y: 'us30y', tp10: 'tp10', real: 'tips', dxy: 'dxy', vix: 'vix', hy: 'hy' })) out[node] = d(fred[key], node);
  for (const node of Object.keys(CHAIN_OHLC)) out[node] = d(ohlc[node], node);
  const fedLast = String(fred.dxy?.at?.(-1)?.date ?? '');
  if (win === 1 || win === 5 || (win?.from && fedLast < win.to)) out.dxy = dxyVal(inputs, win) ?? out.dxy;
  const fs = fundingSpread(fred); out.funding = fs.length ? d(fs, 'funding') : null;
  // 2026-12-29: in a holiday week the gap's own "5 prints back" is too far away to be a week (the Bund did not print on 24 or 25 Dec, so five prints back from
  // 28 Dec is 17 Dec) and the node read "no data" while the Live layer showed Bund 10y 3.33 of 28 Dec. When the series exists but its own count is refused,
  // the gap is measured between the two dates the US 10-year's window covers (each end the last print on or before it), so it covers the same days as the
  // US chip beside it. A series whose last print is older than the window's start (a gilt 12 days old) still has nothing to say.
  const usW = typeof win === 'number' ? d(fred.us10y, 'us10y') : null;
  for (const [node, key] of [['giltgap', 'gb10y'], ['bundgap', 'de10y'], ['jgbgap', 'jp10y']]) { const g = gapSeries(intl?.[key], fred.us10y);
    out[node] = g.length ? d(g, node) ?? (usW?.refDate && usW?.asOf ? nodeBetween(g, CHAIN_NODES[node], usW.refDate, usW.asOf) : null) : null; }
  for (const node of CHAIN_EXTRA) { const pts = extra?.[node]; out[node] = Array.isArray(pts) && pts.length > 20 ? d(pts, node) : null; }
  out.crack = d(crack, 'crack');
  return out;
}

/** The timeline's sentence on the 2Y and 10Y. The word follows the bigger mover; two real moves in opposite directions are said as that. An end whose last print is before `to` carries its own date. */
export function timelineRates(v, to, md = d => d) {
  const a = v?.us2y?.delta, b = v?.us10y?.delta; if (a == null && b == null) return 'No rates data';
  const bp = n => (n?.delta == null ? '?' : `${n.delta >= 0 ? '+' : ''}${Math.round(n.delta)}bp${n.asOf && to && String(n.asOf).slice(0, 10) < to ? ` to ${md(String(n.asOf).slice(0, 10))}` : ''}`);
  const both = `(2Y ${bp(v.us2y)}, 10Y ${bp(v.us10y)})`, A = Math.abs(a ?? 0), B = Math.abs(b ?? 0), big = Math.max(A, B);
  if (big < 8) return `Rates moved less than 8bp ${both}`;
  if (A >= 8 && B >= 8 && a * b < 0) return `The two ends went opposite ways ${both}`;
  return `Rates ${(A >= B ? a : b) > 0 ? 'rose' : 'fell'}${big >= 25 ? ' hard' : ''} ${both}, the ${A > B ? 'front' : 'long'} end leading`;
}

/** The evaluated chain for one window. */
/** today: the reader's date for the stale rule (a past date when the terminal is rewound); null = nothing is ruled out as stale. */
export function chainLinks(inputs, win = 20, { today = null } = {}) {
  const vals = chainVals(inputs, win), links = evaluateChain(vals, undefined, undefined, win, { today });
  // the DXY could not be rebuilt (a pair did not load) and the Fed's weekly index is behind the currency closes: on 1 or 5 sessions its links are not judged
  const behind = today && (win === 1 || win === 5) && vals.dxy && !vals.dxy.label && String(vals.dxy.asOf ?? '') < String(vals.eurusd?.asOf ?? '');
  return !behind ? links : links.map(l => (l.a?.key !== 'dxy' && l.b?.key !== 'dxy' ? l : { ...l, verdict: 'unmeasured', punch: `The broad dollar index last printed ${vals.dxy.asOf}: too old for a ${win}-session link`, read: `The Fed's broad dollar index last printed on ${vals.dxy.asOf}, before the currency closes on this board, so this short window does not judge the link.` }));
}

/**
 * How many broken links this board usually shows, counted the same way on its own past days (the last `n` sessions the page holds data for), so a count of breaks
 * is read against an ordinary day and not against none. null on the live window or a short history. { n, mid, lo, hi, none, text(broken) }.
 */
export function usualBreaks(inputs, win = 20, { n = 45 } = {}) {
  if (win === 'live') return null;
  const days = (inputs?.ohlc?.nq ?? []).map(p => p.date), got = [];
  const cut = (x, d) => { if (!Array.isArray(x)) return Object.fromEntries(Object.entries(x ?? {}).map(([k, v]) => [k, cut(v ?? [], d)])); let i = x.length; while (i > 0 && String(x[i - 1]?.date) > d) i--; return x.slice(Math.max(0, i - 60), i); };
  for (let i = days.length - 2; i > 60 && got.length < n; i--) {
    const d = days[i], links = chainLinks({ fred: cut(inputs.fred, d), ohlc: cut(inputs.ohlc, d), intl: cut(inputs.intl, d), extra: cut(inputs.extra, d), crack: cut(inputs.crack ?? [], d) }, win), b = links.filter(l => l.verdict === 'broken').length;
    if (b + links.filter(l => l.verdict === 'holding').length) got.push(b);
  }
  if (got.length < 20) return null;
  const s = [...got].sort((a, b) => a - b), q = p => s[Math.round(p * (s.length - 1))], mid = q(0.5), lo = q(0.1), hi = q(0.9), none = got.filter(x => !x).length / got.length;
  return { n: got.length, mid, lo, hi, none, text: b => `Breaks are ordinary: over the last ${got.length} sessions there were ${mid} on the middle day (${lo} to ${hi} on most) and none on ${Math.round(none * 100)}% of days. ${b > hi ? `${b} is more than usual.` : b < lo ? `${b} is fewer than usual.` : `${b} is a usual count.`}` };
}

/** The 10Y's move split by the Kim-Wright model into term premium and the expected path (bp). */
export function termPremiumSplit(fred, win = 20) {
  const tp = fred?.tp10, fy = fred?.fy10; if (!Array.isArray(tp) || !tp.length || !Array.isArray(fy) || !fy.length || win === 'live') return null;
  const stub = { unit: 'bp', floor: 0, dp: 0 }, a = nodeDelta(tp, stub, win), b = nodeDelta(fy, stub, win); if (!a || !b) return null;
  return { tp: a.delta, path: b.delta - a.delta, fitted: b.delta, level: tp.at(-1)?.value ?? null };
}

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// 5 and 20 count SESSIONS (js/macroChange.js seriesDeltas on a daily series), the same 20 Insight counts: the words say so
export const winWord = w => (w === 'live' ? (isLiveFrozen() ? 'last session' : 'live') : w === 1 ? '1-day' : `${w}-session`);
export const overWord = w => (w === 'live' ? (isLiveFrozen() ? 'over the last session' : 'since the last close') : w === 1 ? 'over 1 day' : `over ${w} sessions`);

/** Short pill labels that fit between the chips (today.html's, so both pages name a link the same). */
export const EDGE_LABEL = { 'oil-bei': 'oil→infl.', 'bei-us10y': 'infl.→10Y', 'us10y-real': 'nom→real', 'us2y-us30y': 'front→long', 'us2y-dxy': '2Y→$', 'tp10-us10y': 'premium→10Y', 'real-dxy': 'real→$', 'dxy-audusd': '$→AUD', 'real-gold': 'real→gold', 'dxy-gold': '$→gold', 'dxy-usdjpy': '$→yen', 'real-nq': 'real→growth', 'real-spx': 'real→broad', 'oil-usdcad': 'oil→CAD', 'copper-audusd': 'Cu→AUD', 'vix-usdjpy': 'fear→yen', 'vix-hy': 'fear→HY', 'dxy-btc': '$→BTC', 'funding-dxy': 'fund→$', 'funding-vix': 'fund→fear', 'giltgap-gbpusd': 'gilts→£', 'bundgap-eurusd': 'bunds→€', 'jgbgap-usdjpy': 'JGBs→yen', 'crack-bei': 'crack→infl.', 'hy-nq': 'HY→growth', 'hy-spx': 'HY→broad', 'smh-nq': 'chips→Nasdaq', 'oil-xle': 'oil→energy', 'us10y-xlre': '10Y→property', 'move-vix': 'bond fear→VIX', 'hy-ccc': 'HY→CCC', 'ccc-nq': 'CCC→growth', 'dxy-emdollar': '$→EM FX', 'emdollar-copper': 'EM→Cu', 'emoas-hy': 'EM credit→HY' };

/** One-line pictograms on a 24-unit box (the same marks as today.html, single weight, currentColor). */
export const CHAIN_ICON = {
  smh: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
  xle: '<path d="M12 3c3 4 6 6.5 6 10.5a6 6 0 0 1-12 0C6 9.5 9 7 12 3z"/>',
  xlre: '<path d="M4 11.5 12 4l8 7.5V20H4z M10 20v-5h4v5"/>',
  move: '<path d="M3 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0"/>',
  ccc: '<path d="M12 4 21 19H3z M12 10v4.5"/>',
  emdollar: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17"/>',
  emoas: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5"/>',
  oil: '<path d="M7 3h10v3l2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V8l2-2z M5 12h14 M5 16h14"/>',
  bei: '<path d="M12 3a2 2 0 0 0-2 2v9.5a4 4 0 1 0 4 0V5a2 2 0 0 0-2-2z M12 8v8"/>',
  us2y: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  us10y: '<path d="M3 18 9 11l4 3 8-9 M15 5h6v6"/>',
  tp10: '<path d="M4 20h16 M7 20v-7h4v7 M13 20V5h4v15 M9 10V4 M7 6l2-2 2 2"/>',
  us30y: '<path d="M4 20h16 M5 9h14 M12 3 4 8h16z M7 9v11 M12 9v11 M17 9v11"/>',
  real: '<path d="M12 3v18 M5 8h14 M5 8l-3 6a3 3 0 0 0 6 0z M19 8l-3 6a3 3 0 0 0 6 0z"/>',
  dxy: '<path d="M12 3v18 M16 7.5a4 4 0 0 0-4-2.5H11a3 3 0 0 0 0 6h2a3 3 0 0 1 0 6h-1.5a4 4 0 0 1-3.5-2"/>',
  gold: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/>',
  copper: '<path d="M13 2 5 13h6l-1 9 8-12h-6z"/>',
  audusd: '<path d="M4 15c2-6 6-8 9-8 3 0 5 2 5 4l3 1-3 2c0 3-3 5-6 5H9l-2 3"/>',
  usdcad: '<path d="M12 3l2 4 3-1-1 4 4 2-4 2 1 4-3-1-2 4-2-4-3 1 1-4-4-2 4-2-1-4 3 1z"/>',
  usdjpy: '<path d="M3 6h18 M5 6c0 1 0 2-1 3 M19 6c0 1 0 2 1 3 M6 9h12 M8 9v11 M16 9v11 M6 14h12"/>',
  vix: '<path d="M7 16a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.5 1A3.5 3.5 0 0 1 17 16H7z M13 16l-2 4h4l-2 4"/>',
  hy: '<path d="M3 21h18 M5 10h14 M12 3 3 9h18z M7 10v8 M12 10v8 M17 10v8 M5 18h14"/>',
  nq: '<path d="M12 3c3 3 4 7 4 11l3 3v3l-4-2-1 3h-4l-1-3-4 2v-3l3-3c0-4 1-8 4-11z"/>',
  spx: '<path d="M4 21V9l8-6 8 6v12 M9 21v-6h6v6"/>',
  btc: '<path d="M9 4v16 M13 4v2 M13 18v2 M8 6h6a3 3 0 0 1 0 6H8 M8 12h7a3 3 0 0 1 0 6H8"/>',
  funding: '<path d="M4 6h8a4 4 0 0 1 4 4v2h4v3h-4v2a2 2 0 0 1-2 2h-2v-4H4z"/>',
  crack: '<path d="M5 20V9l3-5h8l3 5v11z M5 13h14 M10 4v5 M14 4v5"/>',
  giltgap: '<text x="12" y="17.5" text-anchor="middle" font-size="16" font-weight="800" fill="currentColor" stroke="none">£</text>',
  bundgap: '<text x="12" y="17.5" text-anchor="middle" font-size="16" font-weight="800" fill="currentColor" stroke="none">€</text>',
  jgbgap: '<text x="12" y="17.5" text-anchor="middle" font-size="16" font-weight="800" fill="currentColor" stroke="none">¥</text>',
  gbpusd: '<text x="12" y="16.5" text-anchor="middle" font-size="10" font-weight="800" fill="currentColor" stroke="none">£/$</text>',
  eurusd: '<text x="12" y="16.5" text-anchor="middle" font-size="10" font-weight="800" fill="currentColor" stroke="none">€/$</text>',
  _: '<circle cx="12" cy="12" r="4"/>',
};

export const VCLS = { holding: 'hold', broken: 'broke', quiet: 'quiet', unmeasured: 'none', notlive: 'none', assumed: 'none' };
export const VWORD = { holding: 'holding', broken: 'broken', quiet: 'quiet', unmeasured: 'no data', notlive: 'not live', assumed: 'assumed, not judged' };
/** The verdict word for a link; a live real-yield verdict judged on the 10Y stand-in says it is approximate. */
export const vword = l => l?.background && l.verdict === 'quiet' ? 'background' : `${VWORD[l?.verdict] ?? l?.verdict ?? ''}${l?.approx ? ' (approx.)' : ''}`;

/**
 * Chips whose number rises when the thing named on the chip FALLS. The EM chip is the Fed's dollar index against EM
 * currencies, so +1.1% means EM currencies fell: its colour (and a few words) follow what it means, not the raw sign.
 */
export const CHIP_INVERTED = { emdollar: 'EM FX' };
/** The direction a chip is coloured by: the node's own move, flipped for an inverted chip. */
export const chipDir = (k, dir) => (CHIP_INVERTED[k] && (dir === 'up' || dir === 'down') ? (dir === 'up' ? 'down' : 'up') : dir);

/** A chip's short name (today.html's shortening, so the two pages read the same). */
export const shortLabel = n => n.label.replace(/ \(.*\)$/, '').replace('Inflation expectations', 'Infl. pricing').replace('Credit spreads', 'Credit (HY)').replace('Growth stocks', 'Nasdaq').replace('Broad stocks', 'S&P 500').replace('Fear gauge', 'VIX').replace('Funding', 'Funding (repo)');

/**
 * The chain as an SVG string, in the terminal's palette: chips glow green / red by the DIRECTION their node moved
 * (gold ring = the end of a broken link), links glow purple and flow cause -> effect when holding, pulse gold when
 * broken, and sit dim and dashed when quiet. opts: { win, nodeSel, linkSel, showQuiet }.
 * Every chip carries data-node and every link data-link, so the page can hang hover and click on them.
 */
export function chainSvg(links, { win = 20, nodeSel = null, linkSel = null, showQuiet = true } = {}) {
  if (!links?.length) return '';
  const POS = CHAIN_LAYOUT, PX = 232, PY = 98, BW = 156, BH = 46, OX = 14, OY = 28, R = 14;
  const ROWS = Math.max(...Object.values(POS).map(p => p[1])) + 1, W = OX * 2 + PX * 5 + BW, H = OY + 12 + PY * (ROWS - 1) + BH;
  const cx = k => OX + POS[k][0] * PX + BW / 2, cy = k => OY + POS[k][1] * PY + BH / 2;
  // a chip shows its node's OWN latest move (a0/b0); a link's a/b may be re-measured to a common end date for the verdict
  const ends = {}; for (const l of links) { const A = l.a0 ?? l.a, B = l.b0 ?? l.b; if (A?.key) ends[A.key] = A; if (B?.key) ends[B.key] = B; }
  const wrongEnd = new Set(links.filter(l => l.verdict === 'broken').map(l => l.b?.key));
  const clip = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, tx = dx ? (BW / 2) / Math.abs(dx) : Infinity, ty = dy ? (BH / 2) / Math.abs(dy) : Infinity, t = Math.min(tx, ty); return [x0 + dx * t, y0 + dy * t]; };
  const show = l => showQuiet || l.verdict === 'holding' || l.verdict === 'broken' || l.id === linkSel || (nodeSel && (l.a?.key === nodeSel || l.b?.key === nodeSel));
  const edges = links.filter(l => POS[l.a?.key] && POS[l.b?.key] && show(l)).map(l => {
    // a link along the top row with a chip between its ends goes over that chip, so it never reads as two links
    const over = POS[l.a.key][1] === 0 && POS[l.b.key][1] === 0 && Object.values(POS).some(p => p[1] === 0 && (p[0] - POS[l.a.key][0]) * (p[0] - POS[l.b.key][0]) < 0), top = OY - 15;
    const [sx, sy] = over ? [cx(l.a.key), OY] : clip(cx(l.a.key), cy(l.a.key), cx(l.b.key), cy(l.b.key)), [ex, ey] = over ? [cx(l.b.key), OY] : clip(cx(l.b.key), cy(l.b.key), cx(l.a.key), cy(l.a.key));
    const straightOn = Math.abs(ex - sx) < 2 || Math.abs(ey - sy) < 2, horiz = Math.abs(ex - sx) >= Math.abs(ey - sy);
    const h = horiz ? Math.max(30, Math.abs(ex - sx) * 0.4) : 0, v = horiz ? 0 : Math.max(24, Math.abs(ey - sy) * 0.4);
    const d = over ? `M${sx.toFixed(1)},${sy} Q${sx.toFixed(1)},${top} ${(sx + 24 * Math.sign(ex - sx)).toFixed(1)},${top} L${(ex - 24 * Math.sign(ex - sx)).toFixed(1)},${top} Q${ex.toFixed(1)},${top} ${ex.toFixed(1)},${ey}`
      : straightOn
      ? `M${sx.toFixed(1)},${sy.toFixed(1)} C${(sx + (horiz ? h * Math.sign(ex - sx) : 0)).toFixed(1)},${(sy + (horiz ? 0 : v * Math.sign(ey - sy))).toFixed(1)} ${(ex - (horiz ? h * Math.sign(ex - sx) : 0)).toFixed(1)},${(ey - (horiz ? 0 : v * Math.sign(ey - sy))).toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`
      : `M${sx.toFixed(1)},${sy.toFixed(1)} L${ex.toFixed(1)},${ey.toFixed(1)}`;
    const mx = (sx + ex) / 2, my = over ? top : (sy + ey) / 2, lbl = EDGE_LABEL[l.id] ?? String(l.short ?? l.id).replace(/\s*→\s*/g, '→'), lw = lbl.length * 6.3 + 12;
    const vc = VCLS[l.verdict] ?? 'none', lean = leanOf(l), sel = linkSel === l.id ? ' sel' : '';
    return `<g class="cg-e ${vc}${lean ? ` lean-${lean}` : ''}${sel}" data-link="${esc(l.id)}" tabindex="0" role="button" aria-label="${esc(`${l.textbook}: ${vword(l)}`)}"><path class="cg-hit" d="${d}"/><path class="cg-glow" d="${d}"/><path class="cg-line" d="${d}" marker-end="url(#cg-ah-${vc})"/><rect class="cg-pill" x="${(mx - lw / 2).toFixed(1)}" y="${(my - 8).toFixed(1)}" width="${lw.toFixed(1)}" height="16" rx="8"/><text class="cg-pt" x="${mx.toFixed(1)}" y="${(my + 3.5).toFixed(1)}" text-anchor="middle">${esc(lbl)}</text></g>`;
  }).join('');
  const arrow = d => (d === 'up' ? '↑' : d === 'down' ? '↓' : '');
  // A chip whose own last print is older than the newest on the board says so on its face (2026-12-29: "Dollar -0.3% ↓" was the 24 Dec print beside 28 Dec
  // moves that said the dollar rose; the date was only in the fold). Trader's read already marks such rows "(24 Dec)".
  const newest = win === 'live' ? null : Object.values(ends).map(e => String(e?.asOf ?? '').slice(0, 10)).filter(Boolean).sort().at(-1) ?? null;
  const dm = iso => { const t = Date.parse(`${iso}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : iso; };
  const nodes = Object.keys(POS).map(k => {
    const n = CHAIN_NODES[k]; if (!n) return '';
    const e = ends[k], x = cx(k) - BW / 2, y = cy(k) - BH / 2, stale = win === 'live' && e?.basis === 'last-print';
    const moved = e?.delta != null && e.moved && !stale;
    const cdir = chipDir(k, e?.dir);
    let ring = stale ? 'none' : wrongEnd.has(k) ? 'wrong' : moved ? (cdir === 'up' ? 'up' : 'dn') : e?.delta == null ? 'none' : 'quiet';
    const tint = !stale && ring === 'quiet' ? tintStrength(e) : null; if (tint != null) ring = cdir === 'up' ? 'tu' : 'td';
    const dirCls = !stale && cdir ? (cdir === 'up' ? 'up' : 'dn') : '';
    // an inverted chip's arrow points the way the named thing went ("+1.6% · EM FX ↓": the index up, EM currencies down)
    const behind = newest && e?.asOf && String(e.asOf).slice(0, 10) < newest ? String(e.asOf).slice(0, 10) : null;
    const val0 = e?.delta == null ? 'no data' : stale ? `${e.text}${e.asOf ? ` · ${dm(String(e.asOf).slice(0, 10))}` : ' · old'}` : moved && CHIP_INVERTED[k] ? `${e.text} · ${CHIP_INVERTED[k]} ${arrow(cdir)}` : `${e.text} ${moved ? arrow(e.dir) : '· quiet'}`;
    // no arrow on a dated chip: the ring already shows the direction, and the date has to fit inside the chip
    const val = behind && e?.delta != null ? `${e.text} to ${dm(behind)}` : val0;
    return `<g class="cg-n ${ring}${stale || behind ? ' stale' : ''}${nodeSel === k ? ' sel' : ''}"${tint != null ? ` style="--s:${tint.toFixed(2)}"` : ''} data-node="${k}" tabindex="0" role="button" aria-label="${esc(`${e?.label ?? n.label}: ${val}`)}"><rect class="cg-chip" x="${x}" y="${y}" width="${BW}" height="${BH}" rx="23"/><circle class="cg-ring" cx="${x + 23}" cy="${y + BH / 2}" r="${R}"/><g class="cg-ic" transform="translate(${x + 23 - 8},${y + BH / 2 - 8}) scale(0.667)">${CHAIN_ICON[k] ?? CHAIN_ICON._}</g><text class="cg-nl" x="${x + 44}" y="${y + 19}">${esc(shortLabel(e?.label ? { label: e.label } : n))}</text><text class="cg-nv ${moved ? dirCls : ''}" x="${x + 44}" y="${y + 35}">${esc(val)}</text></g>`;
  }).join('');
  const defs = `<defs><filter id="cg-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.2"/></filter>${['hold', 'broke', 'quiet', 'none'].map(c => `<marker id="cg-ah-${c}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1,1 L9,5 L1,9 Z" class="cg-ah ${c}"/></marker>`).join('')}</defs>`;
  return `<svg class="cg" viewBox="0 0 ${W} ${H}" role="img" aria-label="The macro chain: each chip is a thing that moves, each line a textbook link">${defs}<g class="cg-edges">${edges}</g><g class="cg-nodes">${nodes}</g></svg>`;
}

/** A reduced snapshot for POST /api/chain-read (the read is written only on a click: a paid model call). */
export function chainSnapshot({ links, vals, win, policy = null, events = [], setups = null, fedPath = null, now = Date.now() }) {
  const fmt = (v, dp = 0) => (v == null ? '?' : `${v > 0 ? '+' : ''}${Number(v).toFixed(dp)}`);
  const assets = ['oil', 'gold', 'copper', 'btc', 'audusd', 'usdcad', 'usdjpy', 'eurusd', 'gbpusd', 'nq', 'spx', 'dxy']
    .filter(k => vals?.[k] && !(win === 'live' && vals[k].basis === 'last-print'))
    .map(k => { const n = CHAIN_NODES[k], v = vals[k]; return `  ${n.label}: ${win === 'live' ? 'live' : `${win}d`} ${fmt(v.delta, n.unit === 'pct' ? 1 : 0)}${n.unit === 'pct' ? '%' : n.unit === 'bp' ? 'bp' : ''}${v.last != null ? ` (last ${Number(v.last).toFixed(2)}${v.asOf ? `, ${String(v.asOf).slice(0, 10)}` : ''})` : ''}`; }).join('\n');
  const q = links.filter(l => l.verdict === 'quiet').length, nl = links.filter(l => l.verdict === 'notlive').length;
  const caveats = [q ? `  ${q} of ${links.length} chain links are QUIET ${overWord(win)} -- do not chain through them` : null,
    win === 'live' && nl ? `  LIVE SNAPSHOT: ${nl} of ${links.length} links are NOT JUDGED because an end has no live price.` : null,
    '  Written from the Desk Terminal: the macro-moves strip, the risk board and the currency-strength row were not sent.'].filter(Boolean).join('\n');
  const evs = (events ?? []).filter(e => /high/i.test(e.impact ?? '') && e.ms > now - 3 * 3600e3 && e.ms < now + 48 * 3600e3).sort((a, b) => a.ms - b.ms).slice(0, 6)
    .map(e => { const h = Math.round((e.ms - now) / 3600e3); return `  ${e.country} ${e.event}${e.estimate != null && e.estimate !== '' ? ` (consensus ${e.estimate})` : ''} -- ${h < 0 ? `${-h}h ago` : h === 0 ? 'now' : `in ${h}h`}`; }).join('\n') || null;
  const pol0 = policy ? `  2Y ${policy.twoYear}% vs the effective fed funds rate ${policy.policyRate}% (${fmt(policy.gapBp)}bp): a yield gap, term premium included, not a count of moves priced (that is the futures path)` : null;
  // the Fed path against the yields (js/fedPathYieldsCore.js chainLine): a rule-built sentence over THIS window, "priced" not forecast
  const pol = [pol0, fedPath ? `  FED FUTURES PATH, ${win}-day: ${fedPath}` : null].filter(Boolean).join('\n') || null;
  return { asOf: new Date(now).toISOString(), window: win, moved: null, chain: chainForPrompt(links, win) || null, ratesSplit: null, policy: pol, assets: assets || null, risk: null, equities: null, setups, ccy: null, divergences: null, caveats, events: evs, evidence: null };
}

/**
 * The Chain tab's week ahead and timeline calendar: /api/events (ForexFactory, which now also carries the rated forward rows) merged with
 * /api/calendar-ahead, ONE copy per release and time. A forward Nasdaq row counts only when it carries ForexFactory's own rating (`ratedAs`,
 * js/calendarAhead.js): an unrated one had its impact guessed by a word pattern, which called every German state CPI and every Canadian GDP
 * line "High" and listed each of them twice or four times (one row per period). Returns { rows, dropped } (dropped = unrated rows left out).
 */
export function weekAheadRows(ev = [], ahead = [], { now = Date.now(), days = 7, countries = null, high = true } = {}) {
  const ms = e => Number(e?.ms ?? Date.parse(String(e?.time ?? '').replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(e?.time ?? '')) ? '' : 'Z')));
  const rated = (ahead ?? []).filter(e => e?.ratedAs), dropped = (ahead ?? []).length - rated.length;
  const seen = new Map();
  for (const e of [...(ev ?? []), ...rated]) {
    const t = ms(e); if (!Number.isFinite(t) || t <= now || t > now + days * 864e5) continue;
    if (high && !/high/i.test(e.impact ?? '')) continue;
    if (countries && !countries.has(e.country)) continue;
    const k = `${e.country}|${String(e.event ?? '').trim().toLowerCase()}|${t}`, had = seen.get(k);
    if (!had || (!had.estimate && e.estimate)) seen.set(k, { ...e, ms: t });
  }
  return { rows: [...seen.values()].sort((a, b) => a.ms - b.ms), dropped };
}

export { summariseChain, CHAIN_NODES, CHAIN_LAYOUT };
