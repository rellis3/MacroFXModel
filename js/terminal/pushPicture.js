// js/terminal/pushPicture.js: WHAT IS PUSHING EACH CURRENCY, as one picture on Currencies: a row per currency, a bar for its move today and a bar for each thing that usually moves it.
// Owner, 2027-01-01: "start building pictures" (plans/OWNER_DECISIONS.md). It replaces a card of seven paragraphs, which stay one press away.
// Nothing is worked out here: the facts are todayPlain.js displayFacts(why()), the same ones every page's sentence is written from, so the bars and the words cannot disagree.
// Right = lifts the currency, left = weighs on it. Bright = the sentence beside it gives it as the reason, or a possible one (todayPlain.js reasonKeys); faded = everything else. The words in each cell are plain
// (owner, 2027-01-01: "make sure the visuals are understandable by me"); the figure is in the tooltip and in the currency's own story.
// A bar's length is the size of the move on a fixed scale per column (FULL). It is not the share of the move that thing caused: nobody can measure that from here.
// Pure: no DOM, no fetch. Tested in pushPicture.test.mjs.
import { displayFacts, oneLine, reasonKeys, whyShort } from './todayPlain.js';
import { NAME } from './worldStoryCore.js';
import { inTheme } from './colourWords.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sg = (v, d) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`;
/** The size that fills half a cell, per column. Round numbers a big day or a big month reaches; only for drawing. */
export const FULL = { move: 3, bonds: 15, shares: 2, goods: 6, rates: 40, data: 6 };
export const COLS = [['bonds', 'Bond yields', 'today'], ['shares', 'Share prices', 'today'], ['goods', 'Oil or copper', 'today'], ['rates', 'Interest rates', 'over the past month'], ['data', 'Its economy', 'newest figures']];
const KEY = { bonds: 'bonds', shares: 'shares', oil: 'goods', oilimp: 'goods', metals: 'goods', rates: 'rates', data: 'data' };

const SMALL = { bonds: 5, rates: 10 }, little = (k, v) => (fin(v) && Math.abs(v) < SMALL[k] ? ' a little' : '');
/** One fact as a cell: { side, size (0..1), say, fig, solid }. say = plain words, fig = the figure behind them. x = why()'s answer; markets = the live prices, for copper's own figure. */
function cellOf(f, x, markets, sur) {
  const k = KEY[f.k]; let v = null, say = '', fig = ''; const usd = x.ccy === 'USD', up = f.side > 0;
  if (k === 'bonds') { v = f.bp; say = `${usd ? '' : 'against US: '}${up ? 'up' : 'down'}${little(k, v)}`; fig = fin(v) ? `${sg(v / 100, 2)} points` : ''; }
  else if (k === 'shares') { v = x.sp; say = `shares ${f.up ? 'rising' : 'falling'}`; fig = fin(v) ? `US shares ${sg(v, 1)}%` : ''; }
  else if (k === 'goods') { const m = f.k === 'metals'; v = m ? markets?.COPPER?.chgPct : x.oil ?? markets?.BRENT?.chgPct; say = `${m ? 'copper' : 'oil'} ${(m ? up : f.up ?? up) ? 'up' : 'down'}`; fig = fin(v) ? `${m ? 'copper' : 'Brent oil'} ${sg(v, 1)}%` : ''; }
  else if (k === 'rates') { v = f.bp; say = usd ? `${up ? 'rising' : 'falling'}${little(k, v)}` : `${up ? 'gaining on' : 'falling behind'} the US${little(k, v)}`; fig = f.oneDay?.day ? `${sg(f.oneDay.bp / 100, 2)} points on ${f.oneDay.day}, flat before` : fin(v) ? `${sg(v / 100, 2)} points${usd ? '' : ' against the US'}` : ''; }
  else if (k === 'data') { v = f.net ? f.beat - f.miss : f.side; say = up ? 'better than expected' : 'worse than expected'; fig = f.net ? `${f.beat} of its newest figures beat forecasts, ${f.miss} missed` : `its last figure ${up ? 'beat' : 'missed'} the forecast`;
    // the count and the score are shown together, and a count the score does not bear out is called mixed (panel review, 1 Jan 2027: New Zealand read worst here and best lower down)
    if (sur && Math.abs(sur.score) >= 0.1 && Math.sign(sur.score) === -f.side) say = 'mixed'; }
  if (f.none) return null;
  if (k === 'rates' && f.oneDay?.day) say = `flat, then ${f.oneDay.day}’s ${up ? 'jump' : 'drop'}`;
  if (!f.side) return { ...(k === 'data' ? { sub: dataSub(x, sur) } : {}), side: 0, size: 0, solid: false, fig: '', say: f.oneDay ? 'flat, bar one day' : f.mixed ? 'mixed' : k === 'data' ? 'about as expected' : 'little change' };
  return { ...(k === 'rates' && !f.oneDay?.day && !usd && fin(v) ? { short: `${sg(v / 100, 2)} pts vs US` } : {}), ...(k === 'data' ? { sub: dataSub(x, sur), short: dataSub(x, sur) || fig } : {}), side: f.side, size: fin(v) ? Math.max(0.08, Math.min(1, Math.abs(v) / FULL[k])) : 0.15, say, fig, solid: (!f.tariff || !!x.hour?.by?.some(b => b.k === 'metals')) && reasonKeys(x).includes(f.k), weak: !!f.tariff };
}
/** "1 beat, 3 missed · score −0.5": the main figures counted, and the capped score of every scored print (js/core/surpriseShown.js). */
const dataSub = (x, sur) => [x.prints?.n ? `${x.prints.beat} beat, ${x.prints.miss} missed` : '', sur ? `score ${sg(Math.abs(sur.score) < 0.05 ? 0 : sur.score, 1)}` : ''].filter(Boolean).join(' · ');
/** whys = why()'s answers for the currencies to draw; today = { USD: score }. Strongest first. */
export function pushRows(whys, today = {}, markets = null, sur = null) {
  return whys.filter(x => x && fin(today[x.ccy])).sort((a, b) => today[b.ccy] - today[a.ccy]).map(x => {
    const cells = {}; for (const f of displayFacts(x)) { const k = KEY[f.k]; if (k && !cells[k]) { const c = cellOf(f, x, markets, sur?.[x.ccy]); if (c) cells[k] = c; } }
    // an empty box says why where the reason is known: no figure held, or figures that point both ways
    const gaps = {}; if (!cells.rates) gaps.rates = (x.facts ?? []).some(f => f.k === 'rates' && f.none) ? 'no current figure' : ''; if (!cells.data && x.prints?.n) { gaps.data = 'mixed'; gaps.sub = dataSub(x, sur?.[x.ccy]); }
    return { ccy: x.ccy, gaps, sur: sur?.[x.ccy] ?? null, score: today[x.ccy], cells, line: oneLine(x), short: whyShort(x) };
  });
}
const NM = { USD: 'Dollar', EUR: 'Euro', GBP: 'Pound', JPY: 'Yen', CHF: 'Swiss franc', CAD: 'Canada', AUD: 'Australia', NZD: 'New Zealand' }, THE = c => `the ${/^(USD|EUR|GBP|JPY)$/.test(c) ? NAME[c].toLowerCase() : NAME[c]}`, and = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const THING = { bonds: 'bond yields', shares: 'share prices', goods: 'oil', rates: 'interest rates', data: 'its economy' };
/** The picture's own worked example, from the currency that has moved furthest: "The Swiss franc fell. Interest rates were pulling it down. Share prices were pulling it up, and lost." '' when none has moved. */
export function exampleSay(rows) {
  const r = [...rows].sort((a, b) => Object.values(b.cells).filter(c => c.side).length - Object.values(a.cells).filter(c => c.side).length || Math.abs(b.score) - Math.abs(a.score)).find(x => Math.abs(x.score) >= 0.95 && Object.values(x.cells).some(c => c.side)); if (!r) return '';
  const s = Math.sign(r.score), of = side => COLS.map(([k]) => [k, r.cells[k]]).filter(([, c]) => c?.side === side).map(([k, c]) => (k === 'goods' ? String(c.say).split(' ')[0] : THING[k])), w = of(s), a = of(-s), pull = (xs, side) => `${and(xs)} ${xs.length > 1 || /s$/.test(xs[0]) ? 'point' : 'points'} ${side > 0 ? `up (${inTheme('green')})` : `down (${inTheme('red')})`}`;
  return `How to read a row: ${THE(r.ccy)} is ${s > 0 ? 'up' : 'down'} today. For it, ${[w.length ? pull(w, s) : '', a.length ? pull(a, -s) : ''].filter(Boolean).join(', but ')}.`;
}
const bar = (side, size, solid) => `<span class="psh-t" aria-hidden="true">${side ? `<i class="${side > 0 ? 'up' : 'dn'}${solid ? '' : ' hol'}" style="width:${(size * 50).toFixed(1)}%"></i>` : ''}</span>`;
/** The one-look version (owner, 2 Jan 2027, of the picture with a bar for every driver: "Cant get my head around it quickly"): one bar a currency, strongest first, and the reason in a few words. */
const sizeWord = v => (Math.abs(v) < 0.45 ? 'hardly moved' : `${v > 0 ? 'up' : 'down'}${Math.abs(v) >= 1.9 ? ' a lot' : Math.abs(v) < 0.95 ? ' a little' : ''}`);
const reason = r => { const t = String(r.short ?? '').replace(/^with one headline putting it down to /, 'one headline blames ').replace(/^with /, '').replace(/ \([^)]*\)/g, ''); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
function quickHtml(rows, { pick, flag }) {
  return rows.map(r => { const v = Math.abs(r.score) < 0.05 ? 0 : r.score, w = reason(r);
    return `<button type="button" class="psq${r.ccy === pick ? ' on' : ''}" data-ccy-story-pick="${esc(r.ccy)}" aria-pressed="${r.ccy === pick}" title="${esc(`${sg(v, 1)} typical moves. Press for ${r.ccy}'s story`)}"><span class="psq-n">${flag[r.ccy] ? `<span aria-hidden="true">${flag[r.ccy]}</span> ` : ''}${esc(r.ccy)}<small>${esc(NM[r.ccy] ?? '')}</small></span>${bar(Math.sign(v), Math.min(1, Math.abs(v) / FULL.move), true)}<b class="psq-s">${sizeWord(v)}</b>${w ? `<span class="psq-w">${esc(w)}</span>` : ''}</button>`; }).join('');
}
export function pushHtml(rows, { pick = null, flag = {} } = {}) {
  if (!rows?.length) return '';
  const head = `<div class="psh-r psh-h" aria-hidden="true"><span></span><span><b>The currency</b>today</span>${COLS.map(([, n, t]) => `<span><b>${n}</b>${t}</span>`).join('')}<span><b>So why did it move?</b></span></div>`;
  const line = r => `<button type="button" class="psh-r${r.ccy === pick ? ' on' : ''}" data-ccy-story-pick="${esc(r.ccy)}" aria-pressed="${r.ccy === pick}" title="Tells ${esc(r.ccy)}'s story below"><span class="psh-n">${flag[r.ccy] ? `<span aria-hidden="true">${flag[r.ccy]}</span> ` : ''}${esc(r.ccy)}<small>${esc(NM[r.ccy] ?? '')}</small></span><span class="psh-c psh-m">${bar(Math.abs(r.score) < 0.05 ? 0 : Math.sign(r.score), Math.min(1, Math.abs(r.score) / FULL.move), true)}<small title="${sg(Math.abs(r.score) < 0.05 ? 0 : r.score, 1)} typical moves">${Math.abs(r.score) < 0.45 ? 'hardly moved' : `${r.score > 0 ? 'up' : 'down'}${Math.abs(r.score) >= 1.9 ? ' a lot' : Math.abs(r.score) < 0.95 ? ' a little' : ''}`}</small></span>${COLS.map(([k, n]) => {
    const c = r.cells[k]; return `<span class="psh-c" data-k="${n}"${c ? ` title="${esc(`${n}: ${c.fig || c.say}. ${!c.side ? 'Points neither way.' : `${c.side > 0 ? 'Usually pushes up' : 'Usually pushes down'} ${r.ccy}. ${c.weak ? 'A weaker reason than usual: the rise comes from a US import tax, not from more demand.' : c.solid ? 'It may be part of why it moved today.' : 'Not given as the reason it moved today.'}`}`)}"` : ''}>${c ? `${bar(c.side, c.size, c.solid)}<small>${esc(c.say)}${c.sub ? `<em>${esc(c.sub)}</em>` : ''}</small>` : `<small class="psh-0">${esc(r.gaps?.[k] ?? '')}${k === 'data' && r.gaps?.sub ? `<em>${esc(r.gaps.sub)}</em>` : ''}</small>`}</span>`; }).join('')}<span class="psh-w">${esc(r.line)}</span></button>`;
  return `<div class="card psh"><div class="lnk-h"><span class="lbl">Strongest to weakest today, and why</span><span class="chip">description, not a forecast</span></div>
<p class="psq-k">${esc(inTheme('Green = up, red = down. Longer = a bigger move for that currency.'))} Press one for its story.</p>${quickHtml(rows, { pick, flag })}
<details class="tdy-n" data-keep="pshall"><summary>Everything that pushes each one, bar by bar</summary><p class="psh-key"><span><i class="k up"></i>pushes it up</span><span><i class="k dn"></i>pushes it down</span><span>bright: a likely or possible reason today</span><span><i class="k up hol"></i><i class="k dn hol"></i>faded: background, or not why it moved today</span></p>${(t => (t ? `<p class="psh-ex">${esc(t)}</p>` : ''))(exampleSay(rows))}
${head}${rows.map(line).join('')}
<details class="tdy-n" data-keep="psh"><summary>More on how this works</summary><p class="muted">Press a currency to read its story. Each bar starts in the middle: right and green means that thing usually pushes the currency up, left and red means it usually pushes it down. Bright bars are the ones the last column gives as a reason, or as a possible one; that makes them likely, not proven. Faded ones go the other way, moved at different hours, or have built up over weeks, which makes them background and not today’s trigger. A longer bar is a bigger move in that thing, on its own scale: it is not the share of the currency’s move it caused. Yields and interest rates are measured against the US ones (the dollar: its own). Hover over a bar for its figure. An empty box means it does not usually matter for that currency, has not moved enough today, or no figure is held. "Beat" and "missed" count its newest main figures against forecasts, each at its first estimate. The score is how far all its scored figures of the last 120 days were from forecasts, newer ones counting more and none counting for more than 3 usual misses; plus is better than expected.</p></details></details></div>`;
}
export const CSS = `
.psq-k { margin: 6px 0 8px; font-size: 13px; color: var(--tx2); } .psq { display: grid; grid-template-columns: 104px minmax(120px, 260px) 96px minmax(0, 1fr); gap: 2px 14px; align-items: center; width: 100%; padding: 8px 6px; border: 0; border-top: 1px solid var(--line); background: none; color: var(--tx); text-align: left; font: 400 14px/1.4 var(--sans); cursor: pointer; }
.psq:hover, .psq.on { background: var(--purbg); } .psq:focus-visible { outline: 2px solid var(--pur2); outline-offset: -2px; } .psq-n { font: 600 15px var(--mono); } .psq-n small { margin-left: 6px; font: 400 12px var(--sans); color: var(--tx2); } .psq .psh-t { height: 14px; } .psq-s { font-weight: 600; font-size: 13.5px; } .psq-w { color: var(--tx2); }
@media (max-width: 700px) { .psq { grid-template-columns: 50px minmax(0, 1fr) 92px; gap: 2px 10px; } .psq-n small { display: none; } .psq-w { grid-column: 2 / -1; font-size: 13px; } }
.psh { margin: 0 0 14px; } .psh-key { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 8px 0 6px; font-size: 12px; color: var(--tx2); } .psh-key .k { display: inline-block; width: 18px; height: 8px; border-radius: 3px; margin-right: 6px; }
.psh .up { background: var(--up); } .psh .dn { background: var(--dn); } .psh .hol { opacity: .3; } .psh-key .hol + .hol { margin-left: -2px; } .psh-ex { margin: 2px 0 12px; padding: 9px 12px; border-radius: 8px; background: var(--bg2); font-size: 14px; line-height: 1.5; color: var(--tx); }
.psh-r { display: grid; grid-template-columns: 84px minmax(90px, .9fr) repeat(5, minmax(84px, 1fr)) minmax(230px, 2.6fr); gap: 6px 14px; align-items: center; width: 100%; padding: 9px 6px; border: 0; border-top: 1px solid var(--line); background: none; color: var(--tx); text-align: left; font: 400 13.5px/1.45 var(--sans); }
button.psh-r { cursor: pointer; } button.psh-r:hover, button.psh-r.on { background: var(--purbg); } button.psh-r:focus-visible { outline: 2px solid var(--pur2); outline-offset: -2px; }
.psh-h { padding: 4px 6px 7px; border-top: 0; font-size: 11.5px; line-height: 1.3; color: var(--tx2); } .psh-h span { text-align: center; } .psh-h span:last-child { text-align: left; } .psh-h b { display: block; color: var(--tx); font-weight: 600; font-size: 12.5px; }
.psh-n { font: 600 14px var(--mono); } .psh-n small { display: block; font: 400 11.5px/1.3 var(--sans); color: var(--tx2); } .psh-c { display: block; text-align: center; min-width: 0; } .psh-c small { display: block; margin-top: 4px; font-size: 11.5px; line-height: 1.25; color: var(--tx2); } .psh-c .psh-0 { opacity: .7; } .psh-c em { display: block; font-style: normal; font-size: 10.5px; }
.psh-t { position: relative; display: block; height: 10px; } .psh-t::before { content: ''; position: absolute; left: 50%; top: -3px; bottom: -3px; width: 1px; background: var(--line2, var(--line)); }
.psh-t i { position: absolute; top: 0; bottom: 0; box-sizing: border-box; } .psh-t i.up { left: 50%; border-radius: 0 4px 4px 0; } .psh-t i.dn { right: 50%; border-radius: 4px 0 0 4px; }
.psh-w { color: var(--tx2); }
@media (max-width: 1000px) { .psh-h { display: none; } .psh-r { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px 8px; } .psh-n { grid-column: 1 / 3; } .psh-m { grid-column: 3 / 7; } .psh-w { grid-column: 1 / -1; order: 9; } .psh-c[data-k] { grid-column: span 2; } .psh-c[data-k]::before { content: attr(data-k); display: block; font-size: 10.5px; color: var(--tx2); margin-bottom: 4px; } .psh-c[data-k]:has(.psh-0) { display: none; } .psh-c[data-k] .psh-t { margin-top: 2px; } .psh-c.psh-m small { margin-top: 2px; } }
`;
