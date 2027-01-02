// js/terminal/fxMorningCore.js: THE MORNING QUESTION, the first block of Today (owner, 2026-12-30: "in the morning I can come along, I can capture the key pieces of
// information to actually make trade decisions. Is euro strong? Is USD weak? What does that mean for the pairs that sit underneath them?").
//
// It works nothing out that the site does not already serve. It lines the core's answers up in the order the question is asked:
//   1  each currency: strength today, over a day and over a week (the site's ONE strength read, js/terminal/ccyStrengthRead.js), with the desk's own view beside it
//      and a mark saying whether the three agree
//   2  the pairs that follow: every pair of two currencies ranked by the gap between their two scores, the widest first, at most three for one currency, and
//      always the dollar pair of the strongest and of the weakest currency
//   3  for each pair: how much of the median day is used and how far is left (core range used, the QLIKE lines' median day), the nearest level each side that
//      has not traded yet (the morning sheet, /api/core/morning-sheet), where speculators are crowded (/api/cot-state) and the bias system's call
//   4  one sentence per pair, "so today": the same facts read across. A description, built by rule from the columns beside it.
// Second build, 2026-12-30: three fresh reviewers marked the first one 6 / 5 / 4. It showed today only, left the card half empty, repeated the Morning sheet
// underneath and never read across. The Morning sheet board is folded under this table (js/terminal/foldedPanels.js); a row opens the market's own sheet.
// A DESCRIPTION OF TODAY SO FAR, NEVER A FORECAST. Whether a strong currency goes on being strong is not tested here, and the block says so. No entry, stop or target.
// Pure: no DOM, no fetch. Tested in fxMorningCore.test.mjs.

import { leansOn } from './leansOff.js';
import { lastDay } from './shutDay.js';
const fin = v => typeof v === 'number' && Number.isFinite(v);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The word for one currency's score (1.0 = one typical move of a currency over the window). */
export const STRONG = 0.95, FIRM = 0.45;   // the printed figure decides: 1.0 is strong, 0.5 is firm, 0.4 is flat, so the word can never change while the number on screen does not (31 Dec 2026: the euro was "flat" on Today and "soft" on Pair, both at -0.4)
export function wordOf(score) {
  if (!fin(score)) return null;
  const a = Math.abs(score);
  return a >= STRONG ? (score > 0 ? 'strong' : 'weak') : a >= FIRM ? (score > 0 ? 'firm' : 'soft') : 'flat';
}
const tone = w => (w === 'strong' || w === 'firm' ? 'up' : w === 'weak' || w === 'soft' ? 'dn' : 'flat');
const sgn = v => (!fin(v) || Math.abs(v) < FIRM ? 0 : v > 0 ? 1 : -1);
const sg = (v, d = 1) => (!fin(v) ? '\u2013' : `${Number(Math.abs(v).toFixed(d)) === 0 ? '' : v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(d)}`);
const OTHERS = ['GOLD', 'NQ', 'SPX500', 'BRENT', 'COPPER'], OTHER_NAME = { GOLD: 'Gold', NQ: 'Nasdaq', SPX500: 'S&P 500', BRENT: 'Brent oil', COPPER: 'Copper' }, BIG_ONLY = { BRENT: 200, COPPER: 200 };   // oil and copper only on a day they used twice a normal day

/** The market that trades two currencies, whichever way round the site lists it: { name, base, quote } or null. names = the markets the site holds. */
export function pairOf(a, b, names) {
  const has = n => names.has(n);
  return has(a + b) ? { name: a + b, base: a, quote: b } : has(b + a) ? { name: b + a, base: b, quote: a } : null;
}

/** Do today's price, the week's price and the desk's view point the same way for one currency? */
export function agreeOf(today, week, desk) {
  const t = sgn(today), w = sgn(week), d = fin(desk) ? Math.sign(desk) : 0;
  if (!t) return { key: 'flat', word: 'no move today' };
  const withW = w === t, withD = d === t, againstW = w === -t, againstD = d === -t;
  if (withW && withD) return { key: 'all', word: 'today, the week and the desk agree' };
  if (againstW && againstD) return { key: 'against', word: 'against the week and the desk' };
  if (withW) return { key: 'week', word: againstD ? 'with the week, against the desk' : 'with the week' };
  if (withD) return { key: 'desk', word: againstW ? 'with the desk, against the week' : 'with the desk' };
  return { key: 'today', word: againstW ? 'today only: against the week' : againstD ? 'today only: against the desk' : 'today only' };
}

/** A forecast line in plain words: half of days reach the usual high, one in four the big-day high, one in ten the far one. */
export const plainLine = t => String(t ?? '').replace(/^(?:QLIKE|chosen forecast|forecast) (high|low) (p50|p75|p90)$/, (_, side, q) => `${{ p50: 'usual', p75: 'big-day', p90: 'far' }[q]} ${side}`).replace(/^chosen forecast /, 'forecast ');
/** The same words anywhere inside a longer line: "QLIKE high p50 \u00b7 put wall" -> "usual high \u00b7 put wall"; "down p50" -> "usual low". For display only: ids and tests keep the p names. */
/** An option level in plain words: "Put wall \u00b7 main expiry EUUF7, 7d" -> "big bets on a fall \u00b7 main expiry in 7 days". One copy for Today, Pair and the morning sheet; the option book's own names stay on the Options tab. */
export const sayLevel = t => String(t ?? '').replace(/\bGamma flip\b/gi, 'options turning point').replace(/\bMax pain\b/gi, 'where most options expire worthless').replace(/\bPut wall\b/gi, 'big bets on a fall').replace(/\bCall wall\b/gi, 'big bets on a rise').replace(/ \u00b7 whole book(?= \u00b7|$)/g, '').replace(/(main expiry) [A-Z0-9]{3,7}, (\d+)d\b/g, (_, a, d) => `${a} in ${d} day${d === '1' ? '' : 's'}`);
export const plainLines = t => String(t ?? '').replace(/(?<!close )\b(?:QLIKE |chosen forecast |standard forecast |forecast )?(high|low|up|down) (p50|p75|p90)\b/g, (_, s, q) => `${{ p50: 'usual', p75: 'big-day', p90: 'far' }[q]} ${{ up: 'high', down: 'low' }[s] ?? s}`).replace(/\bits p90 line\b/g, 'its far line').replace(/\bhas used its p90\b/g, 'has reached its far line');
/** What the morning sheet holds for one market, cut to what the table prints: the nearest level each side that has not traded, the median day in pips, today's releases. */
export function sheetOf(s) {
  if (!s) return null;
  const pip = fin(s.median?.pct) && fin(s.open) && parseFloat(s.median?.dist) > 0 ? (s.median.pct / 100 * s.open) / parseFloat(s.median.dist) : null, unit = String(s.median?.dist ?? '').replace(/^[\d.,\s]+/, '') || 'pips';
  const pick = side => { const r = (s.rows ?? []).filter(x => x.side === side && !x.traded && fin(x.price) && fin(x.dist)).sort((a, b) => Math.abs(a.dist) - Math.abs(b.dist))[0];
    return r ? { price: r.price, label: plainLine(r.labels?.[0]), more: Math.max(0, (r.labels?.length ?? 1) - 1), pips: pip ? Math.abs(r.dist) / pip : null, p: fin(r.p) ? r.p : null } : null; };
  return { price: fin(s.price) ? s.price : null, medianPips: parseFloat(s.median?.dist) > 0 ? parseFloat(s.median.dist) : null, unit, above: pick('above'), below: pick('below'),
    events: (s.events?.today ?? []).filter(e => !e.past && e.impact === 'high').map(e => ({ ms: e.ms, ccy: e.ccy, name: e.name })) };
}

/**
 * The whole block's data. in:
 *   strength  ccyStrengthRead.fromCore() payload      (horizons.TODAY, '1D', '1W')
 *   desk      the desk run's currency views            ({ USD: { bias } }) or null
 *   used      /api/core/range-used .data              (markets[NAME] { used, usedPct, medianPct, basis, wasUsed })
 *   calls     /api/core/bias-call .data.calls         ({ MARKET: { call, evidence } }, or a list of { market, call, evidence }) or null
 *   sheets    /api/core/morning-sheet .sheets         ({ MARKET: sheet }) or null
 *   cot       /api/cot-state                          ({ reportDate, instruments: { MARKET: { sym, crowd, pct } } }) or null
 */
export function build({ strength, desk, used, calls, sheets, cot } = {}, { top = 6, per = 3 } = {}) {
  const h = strength?.horizons?.TODAY, wk = strength?.horizons?.['1W'], dy = strength?.horizons?.['1D'];
  if (!strength?.ok || !h?.available) return { ok: false, why: h?.reason ?? strength?.error ?? 'the currency strength read is not available', ccys: [], pairs: [], all: [], others: [] };
  const map = x => Object.fromEntries((x?.available ? x.scores : []).map(s => [s.ccy, s.score])), wOf = map(wk), dOf = map(dy);
  const ccys = h.scores.map(s => { const word = wordOf(s.score), dk = desk?.[s.ccy]?.bias, wkS = fin(wOf[s.ccy]) ? wOf[s.ccy] : null;
    return { ccy: s.ccy, score: s.score, word, tone: tone(word), day: fin(dOf[s.ccy]) ? dOf[s.ccy] : null, week: wkS, desk: fin(dk) ? dk : null, deskWord: !fin(dk) ? null : dk > 0 ? 'bullish' : dk < 0 ? 'bearish' : 'neutral', agree: agreeOf(s.score, wkS, dk) }; });
  const by = Object.fromEntries(ccys.map(c => [c.ccy, c]));
  const names = new Set(Object.keys(used?.markets ?? {})), callOf = Array.isArray(calls) ? Object.fromEntries(calls.map(c => [c.market, c])) : calls ?? {};
  const crowdOf = name => { const x = cot?.instruments?.[name]; return x && (x.crowd === 1 || x.crowd === -1) ? { side: x.crowd > 0 ? 'long' : 'short', sym: x.sym ?? null, pct: fin(x.pct) ? x.pct : null } : null; };
  const common = name => { const u = used?.markets?.[name], c = callOf[name] ?? null, sh = sheetOf(sheets?.[name]);
    return { usedPct: fin(u?.usedPct) ? u.usedPct : null, medianPct: fin(u?.medianPct) ? u.medianPct : null, basis: u?.basis ?? null, wasUsedPct: fin(u?.wasUsed) ? Math.round(u.wasUsed * 100) : null,
      leftPips: fin(u?.used) && sh?.medianPips ? Math.max(0, (1 - u.used) * sh.medianPips) : null, unit: sh?.unit ?? 'pips', sheet: sh, crowd: crowdOf(name), call: c?.call ?? null, grade: c?.evidence?.tag && c.evidence.tag !== '-' ? c.evidence.tag : null }; };
  const pairs = [];
  for (let i = 0; i < ccys.length; i++) for (let j = i + 1; j < ccys.length; j++) {
    const p = pairOf(ccys[i].ccy, ccys[j].ccy, names); if (!p) continue;
    const b = by[p.base], q = by[p.quote], gap = b.score - q.score, wGap = fin(b.week) && fin(q.week) ? b.week - q.week : null;
    pairs.push({ ...p, gap: Math.abs(gap), dir: gap > 0 ? 'higher' : 'lower', says: `${p.base} ${b.word}, ${p.quote} ${q.word}`, weekSame: wGap == null || Math.abs(wGap) < FIRM ? null : Math.sign(wGap) === Math.sign(gap), ...common(p.name) });
  }
  pairs.sort((x, y) => y.gap - x.gap);
  for (const p of pairs) p.so = soToday(p);
  // a gap smaller than one typical move is two currencies doing much the same thing: it is not listed as "following from" anything. No currency fills the list on its
  // own: at most `per` of its pairs are listed, so one runaway currency (2026-12-30: six yen pairs out of six) leaves room for the next story
  const seen = {}, listed = [];
  for (const p of pairs) { if (p.gap < STRONG || listed.length >= top) continue; if ((seen[p.base] ?? 0) >= per || (seen[p.quote] ?? 0) >= per) continue; seen[p.base] = (seen[p.base] ?? 0) + 1; seen[p.quote] = (seen[p.quote] ?? 0) + 1; listed.push(p); }
  // the dollar pair of the strongest and of the weakest currency is always on the list, whatever its gap (2026-12-30: USD/JPY was missing on the yen's biggest day)
  for (const c of [ccys[0], ccys.at(-1)]) { if (c.ccy === 'USD' || sgn(c.score) === 0) continue; const m = pairs.find(p => (p.base === c.ccy && p.quote === 'USD') || (p.base === 'USD' && p.quote === c.ccy)); if (m && !listed.some(x => x.name === m.name)) listed.push({ ...m, major: true }); }
  const others = OTHERS.filter(n => names.has(n)).map(n => ({ name: n, label: OTHER_NAME[n] ?? n, other: true, ...common(n) })).filter(o => !BIG_ONLY[o.name] || o.usedPct >= BIG_ONLY[o.name]).map(o => ({ ...o, so: soToday(o) }));
  const L = h.lead ?? {}, sTop = ccys[0], sBot = ccys.at(-1);
  const lead = h.flat ? 'No currency has moved yet.' : L.leader === sTop.ccy && L.laggard === sBot.ccy ? `${sTop.ccy} is the strongest and ${sBot.ccy} the weakest.`
    : L.leader === sTop.ccy ? `${sTop.ccy} is the strongest; no currency is clearly the weakest.` : L.laggard === sBot.ccy ? `${sBot.ccy} is the weakest; no currency is clearly the strongest.` : 'No currency is clearly leading or trailing: the gaps are inside the noise.';
  // today's high-impact releases, once, for the line above the table
  const evs = new Map(); for (const x of [...listed, ...others]) for (const e of x.sheet?.events ?? []) evs.set(`${e.ms}|${e.name}`, e);
  return { ok: true, why: null, hasDesk: !!desk, words: h.words, day: h.day ?? null, asOf: strength.asOf ?? null, ccys, lead, pairs: listed, all: pairs, others, n: pairs.length,
    events: [...evs.values()].sort((a, b) => a.ms - b.ms), cotDate: cot?.reportDate ?? null, deskHeld: ccys.some(c => c.desk != null), onQlike: pairs.some(p => p.basis === 'qlike') };
}

const hm = ms => new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
/** "So today": the row's own columns read across, in one sentence. Built by rule; nothing in it is a forecast. */
export function soToday(p) {
  const bits = [];
  if (!p.other) bits.push(p.weekSame === true ? `${p.dir} today and over the week` : p.weekSame === false ? `${p.dir} today, against the week's direction` : `${p.dir} today`);
  if (p.usedPct != null && (p.other || p.usedPct < 100)) bits.push(p.usedPct >= 100 ? 'already had more than a normal day\'s range' : p.usedPct >= 80 ? 'most of a normal day\'s range is used' : p.usedPct <= 40 ? 'a small range so far' : `about ${p.usedPct <= 57 ? 'half' : p.usedPct <= 70 ? 'two thirds' : 'three quarters'} of a normal day so far`);
  if (p.crowd) bits.push(`speculators are crowded ${p.crowd.side}${p.crowd.sym && !p.other ? ` ${p.crowd.sym}` : ''}`);
  const e = (p.sheet?.events ?? [])[0]; if (e) bits.push(`${e.ccy} ${e.name} at ${hm(e.ms)}`);
  const s = bits.join('; '); return s ? s[0].toUpperCase() + s.slice(1) + '.' : '';
}

const CALL_WORD = { LONG: 'long', SHORT: 'short', FLAT: 'no call' };
const px = (v, ref = v) => (!fin(v) ? '\u2013' : (+v).toFixed(Math.abs(ref) >= 1000 ? 1 : Math.abs(ref) >= 50 ? 2 : 4));
const usedCell = p => (p.usedPct == null ? '<span class="muted">\u2013</span>'
  : `<span class="fxm-bar" title="${esc(`${p.usedPct}% of the median day used${p.basis === 'qlike' ? ' (QLIKE lines)' : ''}${p.wasUsedPct != null && p.basis === 'qlike' ? `; on the fitted forecast this read ${p.wasUsedPct}% until 30 Dec 2026` : ''}`)}"><i class="${p.usedPct >= 100 ? 'over' : ''}" style="width:${Math.min(100, p.usedPct)}%"></i></span> <b class="mono">${p.usedPct}%</b>${fin(p.leftPips) && p.leftPips >= 1 ? `<br><span class="muted mono">${Math.round(p.leftPips)} ${esc(p.unit)} short of a normal day</span>` : p.usedPct >= 100 ? '' : ''}`);
const lvl = (l, arrow, unit) => (l ? `<span class="fxm-lv" title="${esc(`${l.label}${l.more ? ` and ${l.more} more at this price` : ''}${l.p != null ? `; ${Math.round(l.p * 100)}% chance of trading by 22:00 London` : ''}`)}">${arrow} <b class="mono">${px(l.price)}</b> <span class="muted">${esc(sayLevel(l.label))}${fin(l.pips) ? ` \u00b7 ${Math.round(l.pips)} ${esc(unit)}` : ''}${l.p != null ? ` \u00b7 ${l.p < 0.01 ? 'under 1' : Math.round(l.p * 100)}%` : ''}</span></span>` : `<span class="muted">${arrow} beyond every level tracked here</span>`);
const levelsCell = p => (p.sheet ? `${lvl(p.sheet.above, '\u25B4', p.unit)}<br>${lvl(p.sheet.below, '\u25BE', p.unit)}` : '<span class="muted">\u2013</span>');
const crowdCell = p => (p.crowd ? `<span class="chip gold" title="CFTC positions: speculators sit in the top or bottom tenth of their own history${p.crowd.pct != null ? ` (percentile ${p.crowd.pct})` : ''}">crowded ${esc(p.crowd.side)}${p.crowd.sym && !p.other ? ` ${esc(p.crowd.sym)}` : ''}</span>` : '<span class="muted">\u2013</span>');
const callCell = p => (p.call ? `<span class="chip ${p.call === 'LONG' ? 'up' : p.call === 'SHORT' ? 'dn' : ''}">${esc(CALL_WORD[p.call] ?? p.call)}</span>${p.grade && p.call !== 'FLAT' ? ` <span class="muted">${esc(p.grade)}</span>` : ''}` : '<span class="muted">\u2013</span>');
const row = p => `<tr data-fxm-open="${esc(p.name)}" tabindex="0" title="Open ${esc(p.other ? p.label : `${p.base}/${p.quote}`)} on the Pair page">
<td data-l="Market"><b>${p.other ? esc(p.label) : `${esc(p.base)}/${esc(p.quote)}`}</b>${p.sheet?.price != null ? `<br><span class="mono muted">${px(p.sheet.price)}</span>` : ''}</td>
<td data-l="So today">${p.other ? '' : `<span class="fxm-says">${esc(p.says)}</span>${p.major ? ' <span class="chip" title="Listed because it is the dollar pair of the strongest or weakest currency, whatever its gap">major</span>' : ''}<br>`}<span class="fxm-so">${esc(p.so)}</span></td>
<td data-l="Strength gap" class="mono" title="The gap between the two currencies' scores, in typical moves">${p.other ? '' : `${p.gap.toFixed(1)}\u00d7`}</td>
<td data-l="Normal day used">${usedCell(p)}</td><td data-l="Nearest levels">${levelsCell(p)}</td><td data-l="Crowd"${p.crowd ? '' : ' class="fxm-nil"'}>${crowdCell(p)}</td><td data-l="Call">${callCell(p)}</td></tr>`;

/** The block's markup. Colours are theme tokens only; a row opens the market's Pair page (data-fxm-open); a currency lists all of its pairs (data-fxm-ccy);
 *  the small "why" on each currency opens the Currencies tab on it (data-fxm-why; site map 2.1 hand-off, 2026-12-30). The two are sibling buttons, never nested. */
export function html(v, pick = null, { world = '', after = '', whys = null, whyHtml = () => '', moreHtml = () => '' } = {}) {
  if (!v?.ok) return `${world}<div class="card fxm"><div class="fxm-h"><span class="lbl">Currencies and pairs today</span></div><p class="muted" style="margin:6px 0 0">${esc(v?.why ?? 'Not available yet.')}</p></div>${after}`;
  const one = pick && v.ccys.some(c => c.ccy === pick) ? pick : null, shown = one ? v.all.filter(p => p.base === one || p.quote === one) : v.pairs;
  const chips = v.ccys.map(c => `<div class="fxm-cw ${c.tone}"><button type="button" data-fxm-ccy="${esc(c.ccy)}" aria-pressed="${one === c.ccy}" class="fxm-ccy ${c.tone}" title="${esc(`${c.ccy}: ${sg(c.score)} typical moves ${v.words}; ${sg(c.day)} over the last 24 hours; ${sg(c.week)} over the last week.${v.hasDesk ? ` The desk's view: ${c.deskWord ?? 'not held'}.` : ''} 1.0 is one typical move of a currency over that time. Press to list this currency's pairs.`)}">
<b>${esc(c.ccy)}</b><span class="mono fxm-s">${sg(c.score)}</span><em>${esc(c.word)}</em>
<span class="fxm-w mono">${fin(c.day) && fin(c.score) && Math.abs(c.day - c.score) <= 0.15 ? '' : `1d ${sg(c.day)} \u00b7 `}1w ${sg(c.week)}</span>${v.hasDesk ? `<span class="fxm-d">desk: ${esc(c.deskWord ?? '\u2013')}</span>` : ''}<span class="fxm-a ${c.agree.key}">${esc(c.agree.word)}</span>${whyHtml(whys?.[c.ccy])}</button><button type="button" class="fxm-why" data-fxm-why="${esc(c.ccy)}" title="${esc(`Why ${c.ccy} is ${c.word}: its rates, data and positioning on the Currencies tab`)}" aria-label="${esc(`Why ${c.ccy} is ${c.word}: open Currencies on ${c.ccy}`)}">${whys ? 'full page' : 'why'} \u203a</button>${whys ? moreHtml(whys[c.ccy]) : ''}</div>`).join('');
  const all3 = v.ccys.filter(c => c.agree.key === 'all').map(c => c.ccy), alone = v.ccys.filter(c => (v.hasDesk ? c.agree.key === 'today' : c.agree.word === 'today only: against the week') || c.agree.key === 'against').map(c => c.ccy);
  const read = [all3.length ? `Today, the week and the desk agree on ${all3.join(', ')}.` : '', alone.length ? `${alone.join(', ')} ${alone.length === 1 ? 'is' : 'are'} going the other way today from the week${v.hasDesk ? ' or the desk' : ''}.` : ''].filter(Boolean).join(' ');
  // the trade systems come later (owner, 2026-12-30): the call column is drawn only on a day when the bias system carries a call on a listed market
  const calls = leansOn() && [...shown, ...v.others].some(p => p.call === 'LONG' || p.call === 'SHORT'), rowOf = p => (calls ? row(p) : row(p).replace(/<td data-l="Call">[\s\S]*?<\/td><\/tr>$/, '</tr>'));
  const evLine = v.events.length ? `<p class="fxm-ev"><span class="lbl">Today</span> ${v.events.map(e => `<b>${esc(hm(e.ms))}</b> ${esc(e.ccy)} ${esc(e.name)}`).join(' \u00b7 ')} <span class="muted">(London time, high impact)</span></p>` : lastDay(globalThis.liveLayer?.payload?.()) ? '' : '<p class="fxm-ev"><span class="lbl">Today</span> <span class="muted">no high-impact release left for these markets</span></p>';
  const anyP = [...shown, ...v.others].some(p => p.sheet?.above?.p != null || p.sheet?.below?.p != null), head = `<thead><tr><th>Market</th><th>So today</th><th>Strength gap</th><th>Normal day used</th><th>Nearest levels${anyP ? ', chance by 22:00' : ''}</th><th>Crowd</th>` + (calls ? '<th>Call</th>' : '') + '</tr></thead>';
  const none = '<tr class="fxm-sep"><td colspan="7">No pair has two currencies more than one typical move apart, so no pair stands out yet.</td></tr>';
  return `${world}<div class="card fxm"><div class="fxm-h"><span class="lbl">Why each currency is strong or weak, and what it means for the pairs</span><span class="chip">description, not a forecast</span><span class="r muted">${esc(v.words)}</span></div>
${whys ? (read ? `<p class="fxm-lead">${esc(read)}</p>` : '<div style="height:12px"></div>') : `<p class="fxm-lead"><b>${esc(v.lead)}</b> ${esc(read)}</p>`}
<div class="fxm-ccys${whys ? ' fxm-said' : ''}">${chips}</div>
${evLine}
<table class="fxm-t">${head}<tbody>${shown.map(rowOf).join('') || none}${one ? '' : v.others.length ? `<tr class="fxm-sep"><td colspan="7">Other markets</td></tr>${v.others.map(rowOf).join('')}` : ''}</tbody></table><p data-linerec=""></p>
<details class="tdy-n" data-keep="table"><summary>How to read this table</summary><p class="muted fxm-foot">${whys ? 'The reasons above set the facts the site holds beside each move. That is not proof that one caused the other. ' : ''}${one ? `Every pair of ${esc(one)}, widest gap first. Press ${esc(one)} again for the widest gaps across all currencies.` : `The ${v.pairs.length} pairs are the widest gaps of ${v.n}, at most three for one currency, plus the dollar pair of the strongest and weakest. Press a currency for all of its pairs, its "why" for the Currencies tab on that currency, and a row for that market's page.`} This describes today so far: whether a strong currency keeps going is not tested here, and our level tests found fading or following these levels made no money after costs. Usual high or low: a line half of days are expected to reach; big-day: one in four; far: one in ten (their record is on Macro, Markets).${v.cotDate ? ` Crowd: CFTC report of ${esc(v.cotDate)}.` : ''}${calls ? ' The call is the bias system\'s, separate from strength.' : ''}</p></details></div>${after}`;
}

/** The block's own styles, theme tokens only. The view adds them to the page once. */
export const CSS = `
@media (max-width: 700px) { .fxm .fxm-t td.fxm-nil { display: none; } }
.fxm-h { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.fxm-h .r { margin-left: auto; font-size: 12px; }
.fxm-lead { margin: 10px 0 12px; font-size: 15px; color: var(--tx2); }
.fxm-lead b { font-size: 17px; color: var(--tx); }
.fxm-ccys { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 8px; }
.fxm-cw { position: relative; display: flex; min-width: 0; } .fxm-cw > .fxm-ccy { flex: 1 1 auto; }
.fxm-why { position: absolute; top: 6px; right: 6px; cursor: pointer; padding: 2px 7px; border: 1px solid var(--line); border-radius: 999px; background: var(--bg1); color: var(--pur2); font: 600 10px var(--mono); letter-spacing: .06em; }
.fxm-why:hover { border-color: var(--pur2); color: var(--tx); } .fxm-why:focus-visible { outline: 2px solid var(--pur2); outline-offset: 2px; }
.fxm-ccy { cursor: pointer; font: inherit; color: inherit; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; min-width: 0; padding: 9px 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); text-align: left; }
.fxm-ccy b { font: 700 14px var(--mono); letter-spacing: .08em; color: var(--tx); }
.fxm-ccy .fxm-s { font-size: 18px; }
.fxm-ccy em { font: 600 10px var(--mono); font-style: normal; letter-spacing: .1em; text-transform: uppercase; color: var(--tx3); }
.fxm-w, .fxm-d { font-size: 11px; color: var(--tx3); }
.fxm-a { margin-top: 3px; font-size: 11px; line-height: 1.25; color: var(--tx3); }
.fxm-a.all { color: var(--gold); } .fxm-a.against, .fxm-a.today { color: var(--pur2); }
.fxm-ccy.up { border-color: rgba(var(--uprgb), .55); } .fxm-ccy.up .fxm-s, .fxm-ccy.up em { color: var(--up); }
.fxm-ccy.dn { border-color: rgba(var(--dnrgb), .55); } .fxm-ccy.dn .fxm-s, .fxm-ccy.dn em { color: var(--dn); }
.fxm-ccy[aria-pressed="true"] { background: var(--purbg); border-color: var(--pur); }
.fxm-ccy:focus-visible { outline: 2px solid var(--pur2); outline-offset: 2px; }
.fxm-ev { margin: 12px 0 0; font-size: 13px; color: var(--tx2); } .fxm-ev b { color: var(--gold); font-family: var(--mono); }
.fxm .fxm-t { display: table; width: 100%; min-width: 100%; table-layout: auto; margin-top: 10px; border-collapse: collapse; font-size: 13px; }
.fxm-t th { text-align: left; padding: 6px 8px; font: 600 10px var(--mono); letter-spacing: .12em; text-transform: uppercase; color: var(--tx3); border-bottom: 1px solid var(--line); }
.fxm-t td { padding: 9px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
.fxm-t tbody tr { cursor: pointer; } .fxm-t tbody tr:hover { background: var(--bg2); } .fxm-t tbody tr:focus-visible { outline: 2px solid var(--pur2); outline-offset: -2px; }
.fxm-t tr.fxm-sep { cursor: default; } .fxm-t tr.fxm-sep td { padding: 12px 8px 4px; font: 600 10px var(--mono); letter-spacing: .12em; text-transform: uppercase; color: var(--tx3); border-bottom: 1px solid var(--line); }
.fxm-says { color: var(--tx); font-weight: 600; } .fxm-so { color: var(--tx2); }
.fxm-lv { white-space: nowrap; }
.fxm-bar { display: inline-block; width: 80px; height: 6px; border-radius: 3px; background: var(--line); vertical-align: middle; overflow: hidden; }
.fxm-bar i { display: block; height: 100%; background: var(--pur2); } .fxm-bar i.over { background: var(--gold); }
.fxm-foot { margin: 10px 0 0; font-size: 12px; }
/* with the explanations in (js/terminal/worldStoryCore.js): two columns, the strength on the left of each card and the sentence beside it */
.fxm-ccys.fxm-said { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.fxm-said .fxm-cw { display: flex; } .fxm-said .fxm-ccy { width: 100%; display: grid; grid-template-columns: 116px minmax(0, 1fr); grid-auto-rows: min-content; gap: 1px 14px; padding: 11px 12px; }
.fxm-said .fxm-ccy > * { grid-column: 1; } .fxm-said .fxm-a { display: none; }
.fxm-said .fxm-x { grid-column: 2; grid-row: 1 / span 6; padding-right: 58px; font: 400 13px/1.5 var(--sans); letter-spacing: 0; text-transform: none; color: var(--tx2); }
.fxm-said .fxm-x b { font: 600 13px/1.5 var(--sans); letter-spacing: 0; color: var(--tx); } .fxm-said .fxm-x .fxm-fit { color: var(--gold); }
@media (max-width: 1100px) { .fxm-ccys { grid-template-columns: repeat(4, minmax(0, 1fr)); } .fxm-lv { white-space: normal; } }
@media (max-width: 700px) {
  .fxm-ccys { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fxm-ccys.fxm-said { grid-template-columns: minmax(0, 1fr); } .fxm-said .fxm-ccy { display: flex; flex-flow: row wrap; align-items: baseline; gap: 2px 10px; } .fxm-said .fxm-x { flex: 1 1 100%; padding-right: 0; padding-top: 4px; }
  .fxm .fxm-t, .fxm-t tbody { display: block; } .fxm-t thead { display: none; }
  .fxm-t tr { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 10px; padding: 10px 0; border-bottom: 1px solid var(--line); }
  .fxm-t td { display: block; padding: 0; border: 0; } .fxm-t td:nth-child(2), .fxm-t td:nth-child(5) { grid-column: 1 / -1; }
  .fxm-t td:nth-child(3):empty { display: none; }
  .fxm-t td[data-l]:not(:first-child):not(:nth-child(2))::before { content: attr(data-l); display: block; font: 600 9px var(--mono); letter-spacing: .1em; text-transform: uppercase; color: var(--tx3); }
  .fxm-t tr.fxm-sep { display: block; }
}
`;
