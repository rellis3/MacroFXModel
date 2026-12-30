// js/terminal/linkStoryCore.js: WHAT THE EVIDENCE MEANS FOR THE CURRENCIES, on the tabs that hold the evidence, and THE STORY OF ONE CURRENCY at the top of Currencies.
// Owner, 2026-12-30: "a macro dash which explains the markets"; "do the Currencies tab then Rates and Macro". Rates, Economy and Credit each opened on a good sentence about themselves
// and stopped there. These cards carry it one step on: for each currency, does this evidence point the way the currency has moved, the other way, or can the site not say?
// The same facts and the same rules as Today and Pair (js/terminal/worldStoryCore.js why()), so the four pages cannot disagree. A side-by-side reading: not a cause, not a forecast.
// Pure: no DOM, no fetch. Tested in linkStoryCore.test.mjs.
import { why, esc, NAME, BANK } from './worldStoryCore.js';
import { leadCcy } from './movedWhyCore.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
export const EIGHT = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), whyOf = (c, i) => why(c, { ...i, today: i.today?.[c], week: i.week?.[c], now: i.now });
const moveWord = w => w.move.replace(/^./, x => x.toLowerCase());

/** Sort the currencies by whether one kind of evidence points the way each has moved. side(c, w) -> { s: -1|0|1, t: text } or null when the site cannot say. */
function sortBy(i, side) {
  const out = { agree: [], against: [], still: [], unknown: [] };
  for (const c of EIGHT) {
    const w = whyOf(c, i), e = side(c, w); if (!e) { out.unknown.push({ ccy: c }); continue; }
    const row = { ccy: c, move: moveWord(w), text: e.t };
    if (!e.s) out.still.push(row); else if (!w.dir) out.still.push(row); else (e.s === w.dir ? out.agree : out.against).push(row);
  }
  return out;
}
/** Rates: each currency's own 2-year story against its move. An old or missing yield is "cannot say", never a zero. */
export function ratesMeaning(i) {
  const m = sortBy(i, (c, w) => { const f = w.facts.find(x => x.k === 'rates'); return !f || /too old|no 2-year|no fresh/i.test(f.text) ? null : { s: f.side, t: f.text }; });
  return { ...m, title: 'What this means for the currencies', what: 'interest rates', cannot: 'no current yield or rate futures' };
}
/** Data: the Economy tiles' own word (js/terminal/macroLeadCore.js economyLead rows: net of prints above and below forecast) against each currency's move. */
export function dataMeaning(i, rows) {
  const by = Object.fromEntries((rows ?? []).map(r => [r.ccy, r]));
  const m = sortBy(i, c => { const r = by[c]; return !r?.n ? null : { s: r.net >= 2 ? 1 : r.net <= -2 ? -1 : 0, t: r.net >= 2 ? `${r.beat} of ${r.n} prints above forecast` : r.net <= -2 ? `${r.miss} of ${r.n} prints below forecast` : 'prints mixed' }; });
  return { ...m, title: 'What this means for the currencies', what: 'the data', cannot: 'no scored print' };
}
/** The sentence that leads the card. */
export function meaningLine(m) {
  const nm = c => { const n = NAME[c]; return /^(Swiss|Canadian|Australian|New)/.test(n) ? n : n.toLowerCase(); }, xs = a => { const n = a.map(x => nm(x.ccy)); return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`; };
  const one = m.what === 'the data', fits = one ? 'fits' : 'fit', pts = one ? 'points' : 'point', it = one ? 'It' : 'They';
  if (!m.agree.length && !m.against.length) return `Nothing to set side by side today: no currency has both moved and had a clear change in ${m.what}.`;
  return [m.agree.length ? `${cap(m.what)} ${fits} the move in the ${xs(m.agree)}.` : '', m.against.length ? `${m.agree.length ? it : cap(m.what)} ${pts} the other way for the ${xs(m.against)}, so something else is moving ${m.against.length > 1 ? 'those' : 'it'}.` : ''].filter(Boolean).join(' ');
}
export function meaningHtml(m) {
  if (!m) return '';
  const chip = (x, t) => `<button type="button" class="lnk-c ${t}" data-lnk-ccy="${esc(x.ccy)}" title="Opens the Currencies tab on this currency"><b>${esc(NAME[x.ccy])}</b>${x.move ? `<span>${esc(x.move)}; ${esc(x.text)}</span>` : ''}</button>`;
  const row = (k, xs, t) => (xs.length ? `<div class="lnk-r"><span class="lnk-k">${esc(k)}</span><div class="lnk-cs">${xs.map(x => chip(x, t)).join('')}</div></div>` : '');
  return `<div class="card lnk"><div class="lnk-h"><span class="lbl">${esc(m.title)}</span><span class="chip">description, not a forecast</span></div><p class="lnk-say">${esc(meaningLine(m))}</p>${row('Same way', m.agree, 'same')}${row('Other way', m.against, 'other')}${m.still.length ? `<p class="muted lnk-n">No clear read for ${m.still.map(x => `<button type="button" class="lnk-go" data-lnk-ccy="${esc(x.ccy)}" title="${esc(`${cap(x.move)}; ${x.text}`)}">${esc(NAME[x.ccy])}</button>`).join(', ')}: it has barely moved, or the evidence is mixed.</p>` : ''}${m.unknown.length ? `<p class="muted lnk-n">Cannot say for ${esc(m.unknown.map(x => x.ccy).join(', '))}: ${esc(m.cannot)}.</p>` : ''}</div>`;
}
/** Credit and funding: what our own tests say this backdrop is worth. links = js/macroChain.js CHAIN_LINKS. No new claim: the tested sentences, quoted. */
export function creditMeaningHtml(i, links = []) {
  const f = links.find(l => l.id === 'funding-dxy')?.background ?? '', usd = whyOf('USD', i);
  return `<div class="card lnk"><div class="lnk-h"><span class="lbl">What this means for the markets</span><span class="chip">from the site's own tests</span></div><p class="lnk-say">Read this as the backdrop, not as a reason to expect a move.</p>
<div class="lnk-r"><span class="lnk-k">The dollar</span><p>${esc(`It is ${moveWord(usd)}. The textbook says tight dollar funding lifts it. ${f}`)}</p></div><div class="lnk-r"><span class="lnk-k">Shares</span><p>Wide credit spreads and falling shares often come together, but our test on 22 years of spreads found credit does not move first, over one day to a month.</p></div></div>`;
}

// ── the story of one currency ──
const KN = { rates: 'Interest rates', bank: 'Central bank', data: 'Economic data', positioning: 'Positioning', oil: 'What it sells', metals: 'What it sells' }, HOME = { rates: 'yields', bank: 'rates', data: 'cal', positioning: 'pos' };
const lead9 = h => h.read?.tier ?? h.tier ?? 9;
export function ccyStory(c, i) {
  const w = whyOf(c, i), now = i.now ?? Date.now();
  const heads = (i.news ?? []).filter(h => fin(h.ms) && h.ms <= now + 6e4 && now - h.ms < 2 * 864e5 && lead9(h) <= 2 && leadCcy(h.title) === c).sort((a, b) => b.ms - a.ms).slice(0, 3).map(h => ({ title: String(h.title).replace(/\s+[-–|]\s+(Reuters|Bloomberg|FXStreet|CNBC)$/i, ''), src: String((Array.isArray(h.sources) ? h.sources[0] : h.source) ?? '').split('/').at(-1), ms: h.ms }));
  const due = (i.cal ?? []).filter(r => r.ccy === c && fin(r.ms) && r.ms > now && r.kind !== 'holiday' && (r.tier === 1 || r.tier === 2)).sort((a, b) => a.ms - b.ms).slice(0, 3);
  const me = i.today?.[c], vs = fin(me) ? EIGHT.filter(x => x !== c && fin(i.today?.[x])).map(x => ({ ccy: x, gap: me - i.today[x] })).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).slice(0, 3) : [];
  return { ccy: c, ...w, heads, due, vs, score: me };
}
const when = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '');
/** pairName(a, b) -> the market that trades the two, or null (js/terminal/ccyLineView.js). */
export function ccyStoryHtml(s, { today = {}, pairName = () => null } = {}) {
  const sd = f => (!f.side || !s.dir ? '' : f.side === s.dir ? '<span class="chip lnk-same">same way as the move</span>' : '<span class="chip lnk-other">the other way</span>');
  const row = (k, t) => (t ? `<div class="lnk-r"><span class="lnk-k">${esc(k)}</span><div>${t}</div></div>` : '');
  return `<div class="card lnk"><div class="lnk-h"><span class="lbl">The story of one currency</span><span class="chip">description, not a forecast</span></div>
<div class="lnk-pick" role="tablist" aria-label="Choose a currency">${EIGHT.map(c => `<button type="button" role="tab" aria-selected="${c === s.ccy}" class="lnk-p" data-ccy-story-pick="${c}"><b>${c}</b><span class="mono ${today[c] >= 0.4 ? 'up' : today[c] <= -0.4 ? 'dn' : ''}">${fin(today[c]) ? `${today[c] > 0 ? '+' : today[c] < 0 ? '\u2212' : ''}${Math.abs(today[c]).toFixed(1)}` : '\u2013'}</span></button>`).join('')}</div>
<p class="lnk-say"><b>${esc(NAME[s.ccy])}: ${esc(moveWord(s))}.</b> ${s.fit ? `<span class="lnk-fit">${esc(s.fit)}</span>` : ''}</p>
${s.facts.map(f => row(KN[f.k] ?? cap(f.k), `${esc(cap(f.text))}. ${sd(f)}${HOME[f.k] ? ` <button type="button" class="lnk-go" data-lnk-go="${HOME[f.k]}">evidence \u203A</button>` : ''}`)).join('')}
${row('Headlines', s.heads.map(h => `\u201C${esc(h.title)}\u201D <span class="muted">${esc([h.src, when(h.ms)].filter(Boolean).join(', '))}</span>`).join('<br>') || '<span class="muted">None led by this currency in two days.</span>')}
${row('Coming up', s.due.map(d => `${esc(d.event)} <span class="muted">${esc(when(d.ms))}${d.certainty === 'expected' ? ', date not confirmed' : ''}</span>`).join('<br>'))}
${row('Its pairs', s.vs.map(v => { const p = pairName(s.ccy, v.ccy); return p ? `<button type="button" class="btn" data-lnk-pair="${p}">${p.slice(0, 3)}/${p.slice(3)} \u203A</button>` : ''; }).join(' ') + (s.vs.length ? ' <span class="muted">the three furthest from it today</span>' : ''))}</div>`;
}
export const CSS = `
.lnk { margin: 0 0 14px; } .lnk-h { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.lnk-say { margin: 10px 0 8px; font-size: 16px; line-height: 1.5; color: var(--tx); } .lnk-fit { color: var(--gold); font-weight: 600; }
.lnk-r { display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 12px; padding: 8px 0; border-top: 1px solid var(--line); font-size: 13.5px; line-height: 1.55; color: var(--tx); } .lnk-r p { margin: 0; }
.lnk-k { font: 600 10px var(--mono); letter-spacing: .1em; text-transform: uppercase; color: var(--gold); padding-top: 5px; }
.lnk-cs { display: flex; flex-wrap: wrap; gap: 8px; } .lnk-c { cursor: pointer; text-align: left; max-width: 100%; padding: 8px 11px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); color: var(--tx2); font: 400 12.5px/1.45 var(--sans); } .lnk-c b { display: block; color: var(--tx); font-size: 13.5px; }
.lnk-c.same { border-color: rgba(var(--goldrgb), .55); } .lnk-c.other { border-color: rgba(var(--pur2rgb), .6); } .lnk-c:hover { border-color: var(--pur2); }
.lnk .lnk-same { color: var(--gold); } .lnk .lnk-other { color: var(--pur2); } .lnk-n { margin: 8px 0 0; font-size: 12px; }
.lnk-pick { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px; margin-top: 12px; } .lnk-p { cursor: pointer; display: flex; justify-content: space-between; gap: 6px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); color: var(--tx); font: 600 13px var(--mono); } .lnk-p[aria-selected="true"] { border-color: var(--pur); background: var(--purbg); } .lnk-p .up { color: var(--up); } .lnk-p .dn { color: var(--dn); }
.lnk-go { cursor: pointer; border: 0; background: none; padding: 0; color: var(--pur2); font: 600 11px var(--mono); } .lnk button:focus-visible { outline: 2px solid var(--pur2); outline-offset: 2px; }
@media (max-width: 700px) { .lnk-r { grid-template-columns: minmax(0, 1fr); gap: 2px; } .lnk-pick { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
`;
