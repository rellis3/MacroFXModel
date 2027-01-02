// js/terminal/pairPlanCore.js: THE LINE THE PAIR PAGE'S FIRST SCREEN ENDS IN, and the small pieces around it (site map step 2, plans/SITE_MAP.md 2.8, owner 2026-12-30:
// "in the morning I can come along, I can capture the key pieces of information to actually make trade decisions").
//   planLine(o)     one descriptive line for one market: call or no call, room left in today's median day, the next forecast line not yet traded on each side, the next release
//   planHtml(p)     that line as chips in the terminal's look, labelled a description
//   dueLine(o)      "due and just printed" in one line: the next releases for the market's currencies and whether a high-impact one printed in the last 24 hours
//   linkedHtml(o)   the header chip that says which market the page is on and whether it follows the linked selection (approved change 5: one selector per tab, shared)
//   handoffs(o)     where the next question is answered: why (Currencies), evidence (Rates, Deep dive), due (Calendar), were the lines right (Record)
//   linkedMarket / followLinked   the small shared helper any tab can adopt to read and follow the linked market without touching another tab's selector
// IT WORKS NOTHING OUT. Every figure is one the page already holds: the site's call, core range used and its median day (the QLIKE lines' median), the page's one list of
// levels, the calendar. Room left is the median day minus today's high-to-low, in the market's own unit. It names no entry, stop or target and no direction of its own.
// Pure: no fetch, no DOM (followLinked takes the window it is given). Tested in js/terminal/pairPlanCore.test.mjs.
import { distText, px, whenText, inText, leanText } from './pairLead.js';
import { plainLines } from './fxMorningCore.js';
import { leansOn } from './leansOff.js';
import { nearestLevels } from './cardTidy.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
export const LABEL = 'A description of what this page already shows. Not a tested signal: it says how far, never which way.';

/** The next forecast line on each side that today's range has not traded yet. rows: the page's one level list (cardTidy.js mergedLevels). */
export function untouched(rows, last) {
  const n = nearestLevels([...(rows ?? [])].filter(r => fin(r.price)).sort((a, b) => b.price - a.price), last), keep = r => (r && !r.traded ? r : null);
  return { above: keep(n.above), below: keep(n.below) };
}
/** Room left in the median day: the median high-to-low range (a % of the open) minus today's range so far. null when a figure is missing. */
export function roomLeft(m, medianPct) {
  if (!fin(m?.open) || !fin(m?.hi) || !fin(m?.lo) || !fin(medianPct) || !(medianPct > 0)) return null;
  const day = m.open * medianPct / 100, used = m.hi - m.lo;
  return { day, used, left: Math.max(0, day - used), share: used / day };
}
const CALL = { LONG: 'The site\'s call is LONG', SHORT: 'The site\'s call is SHORT', FLAT: 'No call today', 'NO VIEW': 'No view on this market' };
/**
 * o: { inst, name, card ({ call, rating, tag }), m (one market of the live layer: last, open, hi, lo), medianPct, linesDate, rows (mergedLevels), events (eventsAhead), now, lineWhy }
 * -> { parts: [{ key, text, tone }], text, label }
 */
export function planLine(o) {
  const { inst, card: c, m, now } = o, parts = [];
  const call = c?.call ?? (/LONG|BULL/i.test(c?.rating ?? '') ? 'LONG' : /SHORT|BEAR/i.test(c?.rating ?? '') ? 'SHORT' : c ? 'FLAT' : null);
  // 2026-12-30: with no call, the line opens on the macro bias (js/core/macroBias.js) instead of saying there is none
  const lean = call === 'LONG' || call === 'SHORT' ? null : leanText(o.bias);
  if (!leansOn()) { /* the call and the lean are in Record (owner, 2027-01-01) */ } else if (lean) parts.push({ key: 'call', tone: lean.tone, text: lean.text });
  else parts.push({ key: 'call', tone: call === 'LONG' ? 'up' : call === 'SHORT' ? 'dn' : '', text: call ? `${CALL[call] ?? 'No call today'}${(call === 'LONG' || call === 'SHORT') && c?.tag !== 'V' ? ' (untested inputs)' : ''}` : 'No card for this market today' });
  const r = roomLeft(m, o.medianPct);
  parts.push({ key: 'room', tone: r && r.share >= 1 ? 'gold' : '', text: !r ? 'Room left: needs a live price and today\'s lines' : r.share >= 1 ? `The median day is used up: ${Math.round(r.share * 100)}% of it (${distText(inst, r.used)}) has traded` : `${Math.round(r.share * 100)}% of a normal day's range has traded. Half of all days go further than a normal day, so this is not a limit` });
  const u = untouched(o.rows, m?.last), one = (x, w) => (x ? `${w} ${px(x.price)} (${plainLines(x.labels?.find((l, i) => x.kinds[i] === 'line') ?? x.labels?.[0] ?? '')}, ${distText(inst, x.price - m.last)} away)` : `none ${w}`);
  parts.push({ key: 'line', tone: '', text: !fin(m?.last) ? 'Next level not traded yet: needs a live price' : !u.above && !u.below ? (o.lineWhy ? `No forecast lines: ${o.lineWhy}` : 'Every level on the list has traded today') : `Next level not traded yet: ${one(u.above, 'above')}; ${one(u.below, 'below')}` });
  const e = (o.events ?? [])[0];
  parts.push({ key: 'event', tone: e && /high/i.test(e.impact ?? '') ? 'gold' : '', text: e ? `Next release: ${e.cc} ${String(e.label ?? e.event ?? e.title ?? '')}, ${whenText(e.ms)} London${e.certainty === 'expected' ? ' (expected date)' : ''}, ${inText(e.ms, now)}` : 'No medium or high-impact release in the next 7 days' });
  return { parts, text: `${parts.map(p => p.text).join('. ')}.`, label: LABEL, linesDate: o.linesDate ?? null };
}
export function planHtml(p) {
  if (!p?.parts?.length) return '';
  return `<div class="pp-line" role="note" aria-label="${E(p.text)}" title="${E(p.label)}"><span class="lbl">So, today</span>${p.parts.map(x => `<span class="pp-part ${x.tone}" data-pp="${x.key}">${E(x.text)}</span>`).join('')}<span class="pp-what">a description, not a tested signal</span></div>`;
}

/** "Due and just printed": the fold's closed line. events: eventsAhead; printed: { any: boolean } for the last 24 hours, or null while it is not known. */
export function dueLine({ events = [], printed = null, ccys = [], now }) {
  const [a, b] = events, name = e => `${e.cc} ${String(e.label ?? e.event ?? e.title ?? '')}`;
  const due = a ? `Due: ${name(a)}, ${whenText(a.ms)} (${a.certainty === 'expected' ? 'expected date, ' : ''}${/high/i.test(a.impact ?? '') ? 'high' : 'medium'} impact, ${inText(a.ms, now)})${b ? `, then ${name(b)}, ${whenText(b.ms)}` : ''}` : 'Due: nothing of medium or high impact in the next 7 days';
  const was = printed == null ? '' : printed.any ? 'Printed in the last 24 hours: a high-impact release, shown below' : `Printed in the last 24 hours: no high-impact release for ${ccys.filter(Boolean).join(' or ') || 'this market'}`;
  return [due, was].filter(Boolean).join(' · ');
}

/** The header chip: which market this page is on, and whether it follows the linked selection. sel: { linked, inst } (null = no shared selection on this page). */
export function linkedHtml({ inst, name, sel = null, from = null }) {
  const FROM = { overview: 'Today', ccy: 'Currencies', assets: 'Assets', monitor: 'Monitor', world: 'World', kchart: 'Chart', deep: 'Deep dive', river: 'River', options: 'Options', cal: 'Calendar', insight: 'Insight', corr: 'Correlations' };
  const came = from && FROM[from] ? `, opened from ${FROM[from]}` : '';
  if (!sel) return `<span class="chip pp-link" title="This page shows ${E(name ?? inst)}. A market pressed on Today or Currencies opens this page on that market.">market: ${E(name ?? inst)}${E(came)}</span>`;
  if (!sel.linked) return `<button type="button" class="chip pp-link off" data-pp-link aria-pressed="false" title="The link is off: this page keeps the market picked here, and other tabs keep theirs. Press to link them again.">link off: this page keeps its own market</button>`;
  const same = !sel.inst || sel.inst === inst;
  return `<button type="button" class="chip pp-link on" data-pp-link aria-pressed="true" title="${E(`Linked: ${name ?? inst} is the market Today, Currencies, Chart, the Calendar's filter and Options open on. Picking another market here, or pressing one on another tab, moves them together. Press to unlink; each tab then keeps its own.`)}">⛓ linked market: ${E(name ?? inst)}${E(came)}${same ? '' : ` (the link holds ${E(sel.inst)})`}</button>`;
}
/** The next question and the tab that answers it. legs: the pair's two currencies (empty for a market that is not a pair). */
export function handoffs({ inst, name, legs = [] }) {
  const two = legs.filter(Boolean);
  return [
    { key: 'why', go: 'ccy', label: two.length ? `Why: ${two.join(' and ')}` : 'Why: Currencies', title: `Why each currency is strong or weak (rates, data, positioning): the Currencies tab` },
    { key: 'evidence', go: 'g:rates', label: 'Evidence: Rates', title: 'What central banks are priced to do and the rate gaps: the Rates tab' },
    { key: 'deep', go: 'deep', label: 'Evidence: Deep dive', title: `The reference cards behind ${name ?? inst}: rates and value, positioning and options, how it behaves, context` },
    { key: 'due', go: 'cal', label: 'Due: Calendar', title: 'What prints today and this week, and how big it usually is: the Calendar' },
    { key: 'record', go: 'g:record', label: 'Were these lines right: Record', title: 'How the calls and the lines have done: the Record tab' },
  ];
}
export const handoffHtml = xs => `<div class="pp-hand" role="navigation" aria-label="Where the next question is answered"><span class="lbl">Next</span>${xs.map(x => `<button type="button" class="btn" data-pp-go="${E(x.go)}" data-pp-key="${E(x.key)}" title="${E(x.title)}">${E(x.label)} ›</button>`).join('')}</div>`;

// ── the shared helper (approved change 5): any tab reads the linked market, and follows it, with these two calls ──
/** The linked market, or null when the link is off or nothing is picked. win.deskSelection is the terminal's one shared selection (js/terminal/selectionCore.js). */
export const linkedMarket = (win = globalThis) => { try { const s = win.deskSelection; return s?.linked?.() ? s.get?.()?.inst ?? null : null; } catch { return null; } };
/**
 * followLinked(apply, { win, accepts }): call apply(market) now if a market is linked, and again whenever the linked market changes. accepts(market) lets a tab skip a market
 * it does not cover. The tab keeps its own selector; this only tells it which market the walk is on. Returns a function that stops following.
 */
export function followLinked(apply, { win = globalThis, accepts = () => true } = {}) {
  let was = null;
  const run = () => { const n = linkedMarket(win); if (n && n !== was && accepts(n)) { was = n; try { apply(n); } catch { /* the tab keeps what it shows */ } } };
  run();
  const off = win.deskSelection?.subscribe?.(run);
  return typeof off === 'function' ? off : () => {};
}

export const CSS = `.pp-line{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:10px 0 0;padding:9px 12px;border:1px solid rgba(var(--goldrgb),.45);border-radius:12px;background:rgba(var(--goldrgb),.06)}
.pp-line .lbl{font-size:10px;color:var(--gold)}
.pp-part{font-size:13px;line-height:1.35;color:var(--tx);padding:2px 9px;border-radius:999px;border:1px solid var(--line2);background:var(--bg2);overflow-wrap:anywhere}
.pp-part.up{border-color:rgba(var(--uprgb),.6);color:var(--up)}.pp-part.dn{border-color:rgba(var(--dnrgb),.6);color:var(--dn)}.pp-part.gold{border-color:rgba(var(--goldrgb),.6);color:var(--gold)}
.pp-what{margin-left:auto;font-size:11px;color:var(--tx3)}
.pp-link{font-size:11px}button.pp-link{cursor:pointer;font-family:inherit}.pp-link.on{border-color:rgba(var(--purrgb),.6)}.pp-link.off{opacity:.8}
.pp-hand{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:10px 0 0}.pp-hand .lbl{font-size:10px}.pp-hand .btn{font-size:11.5px;padding:4px 10px}
.pp-stage{display:grid;gap:12px;grid-template-columns:minmax(0,1fr);margin:10px 0 0;align-items:start}
@media (min-width:1180px){.pp-stage{grid-template-columns:minmax(0,1.02fr) minmax(0,1fr)}.pp-stage .ms-g{grid-template-columns:minmax(0,1fr)}}
.pp-stage>.pp-col{min-width:0}.pp-stage .ms{margin:0}
.pp-col .tt-chart{height:430px}
.pp-col .pl-row{grid-template-columns:repeat(2,minmax(0,1fr))}.pp-col .pl-row .pl-pos{grid-column:1/-1}.pp-col .pl-ctx .chip{white-space:normal;text-align:left}
@media (max-width:700px){.pp-col .pl-row{grid-template-columns:minmax(0,1fr)}}
.pp-col .acall>summary{flex-wrap:wrap}.pp-col .acall>summary .muted{white-space:normal;min-width:0;flex:1 1 160px}
.pp-desk{margin:0 0 12px;padding:0 0 10px;border-bottom:1px solid var(--line)}.pp-desk>.lbl{display:block;margin-bottom:4px}
.pp-qd{font-size:12px;color:var(--tx2);margin:6px 0 0}
@media (max-width:700px){.pp-what{margin-left:0;flex-basis:100%}.pp-part{border-radius:10px}}`;
if (typeof document !== 'undefined' && !document.getElementById('pairPlanCss')) { const st = document.createElement('style'); st.id = 'pairPlanCss'; st.textContent = CSS; document.head?.appendChild(st); }
