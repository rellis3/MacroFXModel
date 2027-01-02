// js/terminal/decisionCardView.js: the DECISION CARDS on the Calendar tab (js/terminal/decisionCardCore.js builds them; js/terminal/worldBoards.js mounts them).
// One card per central-bank decision in the next ten days: what is priced, consensus, what would surprise, the size the options price and past decisions
// gave, and the tested lean (the Fed only). Decisions of the last 36 hours get an AFTERWARDS card: the print against consensus and each market's first half
// hour against its usual. Neutral colours for size; nothing here says which way to trade. Pure (HTML strings); tested in decisionCard.test.mjs.
import { meetingRead } from '../core/catalysts.js';
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const pc = v => (fin(v) ? `${v.toFixed(2)}%` : '–');
const bp = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}bp` : '–');
const LONDON = 'Europe/London';
const when = ms => new Date(ms).toLocaleString('en-GB', { timeZone: LONDON, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const day = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: LONDON, weekday: 'short', day: 'numeric', month: 'short' });
function until(ms, now) {
  if (!fin(ms) || !fin(now)) return ''; const m = Math.round((ms - now) / 60e3); if (m <= 0) return '';
  return m < 90 ? `in ${m} min` : m < 48 * 60 ? `in ${Math.round(m / 60)} h` : `in ${Math.round(m / 1440)} days`;
}

/** The core's pricing phrase in plain words (the phrase itself is read by js/core/statePolicy.js, so it is only reworded here): "live: 40% of a 25bp hike priced" -> "about a 40% chance of a quarter-point rise". */
export const pricedPlain = t => { const m = /(\d+)% of (?:a )?25bp(?: (hike|cut))?/.exec(String(t ?? '')), w = m && (m[2] ?? /to (hike|cut)/.exec(t)?.[1]); if (!w) return t; const v = w === 'hike' ? 'rise' : 'cut'; return +m[1] < 10 ? 'no change expected' : +m[1] >= 90 && +m[1] <= 125 ? `a quarter-point ${v} fully priced` : +m[1] > 125 ? `more than one quarter-point ${v} expected` : `about ${/^(8|11|18)/.test(m[1]) && m[1] !== '100' && m[1] !== '1' ? 'an' : 'a'} ${m[1]}% chance of a quarter-point ${v}`; };
export const CSS = `.dc-wrap{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:10px}
.dc{border:1px solid var(--line2);border-radius:10px;padding:10px 12px;background:var(--bg1);display:flex;flex-direction:column;gap:7px;min-width:0}
.dc.done{border-style:dashed}
.dc-h{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.dc-h b{font-size:15px}.dc-h .r{margin-left:auto}
.dc-row{display:grid;grid-template-columns:92px 1fr;gap:8px;font-size:12px;line-height:1.45}.dc-row>span:first-child{color:var(--tx3);font:600 10px/1.6 var(--mono);letter-spacing:.1em;text-transform:uppercase}
.dc-bar{height:6px;border-radius:3px;background:var(--line);overflow:hidden;margin-top:4px}.dc-bar i{display:block;height:100%;background:var(--blue2,#4fb3ff)}
.dc-lean{font-size:11.5px;color:var(--tx2);border-top:1px solid var(--line);padding-top:6px}.dc-lean .tag{font:600 10px var(--mono);letter-spacing:.08em;margin-right:6px}
.dc-mk{display:flex;flex-wrap:wrap;gap:4px 12px}
.dc-next .dc-nx{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:8px;margin-top:8px}
.dc-next .dc-nxc{display:block;border:1px solid var(--line2);border-radius:10px;padding:8px 10px;background:var(--bg1);color:var(--tx);text-decoration:none;font-size:12.5px;min-width:0}
.dc-next .dc-nxc:hover{border-color:rgba(var(--purrgb),.6)}
.dc-next .dc-nxp{display:block;margin-top:3px;color:var(--tx2);font-size:12px;overflow-wrap:anywhere}
.dc-next .ch a{color:var(--pur2)}`;

function sizeHtml(size, note) {
  if (!size?.length) return `<span class="muted">${E(note ?? 'no options price and no full-day history held for it')}</span>`;
  return `<span class="dc-mk">${size.map(s => `<span title="${E([s.tenor ? `${s.tenor} ATM options` : '', s.quiet != null ? `a quiet day ±${pc(s.quiet)}` : '', s.past ? `past decisions: median session ${pc(s.past.med)}, 80th pct ${pc(s.past.p80)}, n ${s.past.n}` : 'no past decisions held'].filter(Boolean).join('; '))}">${E(s.label)} <b class="mono">${s.implied != null ? `±${pc(s.implied)}` : '–'}</b>${s.vsQuiet != null ? ` <span class="muted">${s.vsQuiet.toFixed(1)}× a quiet day</span>` : ''}${s.past ? ` <span class="muted">· past ${pc(s.past.med)} (n ${s.past.n})</span>` : ''}</span>`).join('')}</span>`;
}
const leanHtml = l => (l.short ? `<div class="dc-lean" title="${E(l.text)}"><span class="tag muted">TESTED LEAN</span>${E(l.short)} <span class="muted mono" style="font-size:10px">${E(l.id)}</span></div>`
  : `<div class="dc-lean"><span class="tag ${l.verdict === 'validated' ? 'up' : 'muted'}">TESTED LEAN</span>${E(l.text)} <span class="muted mono" style="font-size:10px">${E(l.id)}</span></div>`);

function upcomingCard(c, now) {
  const p = c.priced, prob = fin(p.prob) ? Math.min(1, Math.abs(p.prob)) : null;
  return `<div class="dc"><div class="dc-h"><b>${E(c.bank)}</b><span class="muted">${E(c.ccy)}</span><span class="mono">${E(c.ms ? when(c.ms) : day(c.date))}</span><span class="r muted mono">${E(until(c.ms, now))}</span></div>
<div class="dc-row"><span>Priced</span><span>${E(p.text ?? '–')}${p.w1Bp != null ? ` <span class="muted">· ${bp(p.w1Bp)} this week</span>` : ''}${prob != null ? `<div class="dc-bar" title="${Math.round(prob * 100)}% of a 25bp move"><i style="width:${(prob * 100).toFixed(0)}%"></i></div>` : ''}</span></div>
<div class="dc-row"><span>Consensus</span><span>${c.consensus != null ? `<b class="mono">${E(c.consensus)}</b>${c.prev != null ? ` <span class="muted">from ${E(c.prev)}</span>` : ''}` : '<span class="muted">not on this week\'s calendar yet</span>'}</span></div>
<div class="dc-row"><span>Surprise</span><span>${E(c.surprise.text ?? '–')}</span></div>
<div class="dc-row"><span>Size</span><span>${sizeHtml(c.size, c.sizeNote)}</span></div>
${leanHtml(c.lean)}</div>`;
}
function decidedCard(c) {
  const vs = c.consensus != null ? ` <span class="muted">against ${E(c.consensus)} expected${c.size ? ` · ${E(c.size)}` : ''}</span>` : '';
  const mk = c.markets.length ? `<span class="dc-mk">${c.markets.map(m => `<span>${E(m.label)} <b class="mono">${m.m30 > 0 ? '+' : ''}${m.m30.toFixed(m.unit === 'bp' ? 1 : 2)}${m.unit === 'bp' ? 'bp' : '%'}</b>${m.x != null ? ` <span class="muted">${m.x.toFixed(1)}× usual</span>` : ''}</span>`).join('')}</span>` : '<span class="muted">the first half hour is not measured yet</span>';
  return `<div class="dc done"><div class="dc-h"><b>${E(c.bank)}</b><span class="muted">${E(c.ccy)} · decided</span><span class="mono">${E(when(c.ms))}</span></div>
<div class="dc-row"><span>Printed</span><span><b class="mono">${E(c.actual ?? '–')}</b>${vs}</span></div>
<div class="dc-row"><span>First 30 min</span><span>${mk}</span></div>
${leanHtml(c.lean)}</div>`;
}

const dayOf = ms => new Date(ms).toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' });
const emptyLine = t => `<div class="card" data-surface="panel.cal.decisions" style="padding:9px 14px"><span class="lbl">Central-bank decisions</span> <span class="muted">${E(t)}</span></div>`;
const BANK_OF = { USD: 'Fed', EUR: 'ECB', GBP: 'BoE', JPY: 'BoJ', CHF: 'SNB', CAD: 'BoC', AUD: 'RBA', NZD: 'RBNZ' };
/** The next decision of each bank on the one calendar (core event-calendar rows), soonest first. */
export function nextDecisions(rows, now, n = 3) {
  const seen = new Set();
  return (rows ?? []).filter(r => r.kind === 'decision' && r.ms > now).sort((a, b) => a.ms - b.ms).filter(r => !seen.has(r.ccy) && seen.add(r.ccy)).slice(0, n).map(r => ({ ms: r.ms, bank: BANK_OF[r.ccy] ?? r.ccy, ccy: r.ccy, key: r.key }));
}
/** What the core prices for a bank's meeting the catalyst list does not reach yet (it stops about a month out): the meeting of the same day on /api/core/cb-pricing, the Rates tab's own figure. */
export function bankPriced(cbp, n) {
  const day = new Date(n.ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), m = cbp?.data?.banks?.[n.ccy]?.meetings?.find(x => Math.abs(Date.parse(x.date) - Date.parse(day)) <= 864e5); return meetingRead(m, n.ccy)?.priced ?? null;
}
/** 26.6bp -> "0.27 points up priced". */
export const pointsSay = bp => (Math.abs(bp) < 1 ? 'nothing priced' : `${(Math.abs(bp) / 100).toFixed(2)} points ${bp > 0 ? 'up' : 'down'} priced`);
/** The bank's rate now and the size priced for that meeting, from the same store. */
export function bankSize(cbp, n) { const b = cbp?.data?.banks?.[n.ccy], day = new Date(n.ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), m = b?.meetings?.find(x => Math.abs(Date.parse(x.date) - Date.parse(day)) <= 864e5); return { rate: fin(b?.policy) ? b.policy : null, bp: fin(m?.stepBp) ? m.stepBp : null }; }
const RATES_LINK = '<a href="#macro/policy" data-dc-rates title="Rates, Rates and central banks: every bank meeting by meeting">priced paths on Rates \u203a</a>';
export function nextChipsHtml(next, now) {
  const dn = ms => Date.parse(new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })), days = ms => Math.max(0, Math.round((dn(ms) - dn(now)) / 864e5));   // calendar days, as the Rates page counts them
  return `<div class="card dc-next" data-surface="panel.cal.decisions"><div class="ch"><span class="lbl">Central-bank decisions</span><span class="muted">none in the next 10 days · the next meeting of each bank that has published one</span><span class="r">${RATES_LINK}</span></div>
<div class="dc-nx">${next.map(n => `<a class="dc-nxc" href="#macro/policy" data-dc-rates title="Open Rates on the central banks. Priced from rate futures and swaps: a price, not a forecast"><b>${E(n.bank)}</b> <span class="mono">${E(dayOf(n.ms))}</span> <span class="muted">in ${days(n.ms)} day${days(n.ms) === 1 ? '' : 's'}</span>${n.priced ? `<span class="dc-nxp">${E(pricedPlain(n.priced))}</span>` : ''}${fin(n.rate) ? `<span class="dc-nxp">rate now <b class="mono">${n.rate.toFixed(2)}%</b>${fin(n.bp) ? ` · ${E(pointsSay(n.bp))}` : ''}</span>` : ''}</a>`).join('')}</div>${next.some(n => !n.priced) ? '<p class="muted" style="font-size:12px;margin:8px 0 0">A chip with no pricing line: the calendar holds no priced figure for that meeting yet. Every bank\'s priced path, meeting by meeting, is on Rates.</p>' : ''}</div>`;
}
/** The panel: one line saying so, with the next dates (`next`), when there is nothing in the next ten days; without `next`, '' when there is nothing in the next ten days and nothing decided in the last 36 hours. */
export function panelHtml(cards, now = Date.now(), { next = null, failed = false } = {}) {
  const up = cards?.upcoming ?? [], done = cards?.decided ?? [];
  if (failed) return emptyLine('The central-bank meeting list could not be read, so this row cannot say whether a decision is due.');
  // 30 Dec 2026 (site map 2.17): the empty line said three dates and no pricing. One chip per bank that has a date: the next meeting, how far off, and what
  // rate futures and swaps price for it where the core holds it (the same text as the grid's last column; the home of the pricing is Rates).
  if (!up.length && !done.length && next?.some(n => n.key)) return nextChipsHtml(next, now);
  if (!up.length && !done.length) return next ? emptyLine(`No central-bank decision in the next 10 days${next.length ? `; next: ${next.map(n => `${n.bank} ${dayOf(n.ms)}`).join(', ')}` : ''}.`) : '';
  return `<div class="card" data-surface="panel.cal.decisions"><div class="ch"><span class="lbl">Central-bank decisions · priced, consensus, size</span><span class="r muted">priced from rate futures and swaps, not a forecast · size, never a direction · ${RATES_LINK}</span></div>
<div class="dc-wrap">${done.map(decidedCard).join('')}${up.map(c => upcomingCard(c, now)).join('')}</div></div>`;
}
