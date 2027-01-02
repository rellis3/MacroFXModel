// js/terminal/posLineView.js: the Positioning tab's lead panel, "How the crowd is placed, one line per market" (site map 2.20 and section 4 item 11; owner, 2026-12-30:
// "Yes to all six, continue with the build order"). The tab held funds (CFTC), retail (OANDA clients) and options skew in three panels on two tabs, so "funds at a three-year
// short in the euro while 63% of retail are long" was never one row. This is that row, for every market at least two of the three hold.
// Thin: the rows are js/terminal/optionsLeadCore.js posRows (pure, tested). The three reads sit side by side and are never added up; no read has an up or down colour of
// its own (owner, 2026-11-29), gold marks an extreme of a market's own history. A market opens its Pair page, a currency opens Currencies, and the last row of buttons names
// the next tab. Theme tokens only.
import { posRows, posHeadline, posPlain, cotAge, dayMon } from './optionsLeadCore.js';
import { SKEW_TO_ID, idOf } from './optionsView.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const ldn = (ms, o) => (fin(ms) ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', ...o }).format(ms) : '');
const sg = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(d)}`;

const fundsCell = f => (!f ? '<span class="muted">no CFTC read</span>'
  : `<span class="pj-bar" aria-hidden="true"><i class="${f.crowded ? 'x' : ''}" style="left:${Math.max(0, Math.min(97, f.pct ?? 50))}%"></i></span><span class="pj-t"><b>net ${E(f.side)}</b> ${E(f.text.replace(/^net \w+ ?/, ''))}</span>${f.crowded ? ' <span class="chip gold pj-chip" title="In the top or bottom tenth of this market\'s own last three years. It compares the market with itself, not with other markets.">crowded</span>' : ''}`);
const trendCell = f => (!f?.trend ? '<span class="muted">\u2013</span>' : `<span class="pj-t" title="The price trend the CFTC read is set against (the same column as the table below)">${f.trend === 'up' ? '\u25B2 up' : '\u25BC down'}</span>`);
const retailCell = r => (!r ? '<span class="muted">not in the retail book</span>'
  : `<span class="pj-split" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, r.long)).toFixed(0)}%"></i></span><span class="pj-t"><b>${Math.round(r.long)}% long</b>${fin(r.d24) ? ` <span class="muted">${sg(r.d24)} pts in 24h</span>` : ''}</span>`);
const skewCell = (s, lean) => (!s ? '<span class="muted">no skew pull</span>'
  : `<span class="pj-t" title="${E(`25-delta risk reversal, ${s.tenor}: call vol minus put vol for the market as traded. Below zero, puts are the dearer side.${lean ? ` The pull's own words: ${lean}.` : ''} Skew information only: tested as a direction lean and ruled out.`)}"><b>${s.side ? `paying more to guard against a ${s.side === 'puts' ? 'fall' : 'rise'}` : 'neither side dearer'}</b> <span class="mono">${sg(s.rr, 2)}</span> <span class="muted">${E(s.tenor)}</span></span>`);

/** o: { cot, book, skew, now }. '' while nothing is held. */
export function posLineHtml(o = {}) {
  const now = o.now ?? Date.now(), rows = posRows({ cot: o.cot, book: o.book, skew: o.skew?.ok === false ? null : o.skew, skewId: r => SKEW_TO_ID[r.id] ?? idOf(r.pair) });
  if (!rows.length) return '';
  const age = cotAge(o.cot?.reportDate, now), bookAt = Math.max(0, ...Object.values(o.book ?? {}).map(v => +v?.latest?.[0] || 0)) || null, skAt = Date.parse(o.skew?.asOf ?? '');
  const stamp = [o.cot?.reportDate ? `funds: CFTC report of ${dayMon(o.cot.reportDate)}${age ? ` (${age.words})` : ''}` : 'funds: no CFTC report held',
    bookAt ? `retail: OANDA clients, read ${ldn(bookAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} London` : 'retail: no book held',
    fin(skAt) ? `options skew: pulled ${ldn(skAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} London` : 'options skew: no pull yet'].join(' \u00b7 ');
  const row = r => `<div class="pj-row" role="row"><div class="pj-m" role="cell"><button type="button" class="pj-go" data-pj-pair="${E(r.id)}" title="Open the Pair page on ${E(r.name)}">${E(r.name)} \u203a</button>${r.legs.map(c => `<button type="button" class="chip pj-ccy" data-pj-ccy="${c}" title="Why ${c} is strong or weak: the Currencies tab">${c}</button>`).join('')}</div>
<div role="cell" data-l="Funds (CFTC)">${fundsCell(r.funds)}</div><div role="cell" data-l="Trend">${trendCell(r.funds)}</div><div role="cell" data-l="Retail (OANDA)">${retailCell(r.retail)}</div><div role="cell" data-l="Options skew">${skewCell(r.skew, r.lean)}</div></div>`;
  return `<div class="card pj" id="posjoin"><div class="ch"><span class="lbl">How the crowd is placed, one line per market</span><span class="r muted">${E(stamp)}</span></div>
${posPlain(rows).map((t, i) => `<p class="pj-say pj-plain${i ? '' : ' pj-first'}">${E(t)}</p>`).join('')}
<p class="pj-say pj-fig">${E(posHeadline(rows))}. <span class="pj-what">three reads side by side, never added up \u00b7 a description, not a tested signal</span></p>
<div class="pj-rows" role="table" aria-label="Funds, retail and options skew for each market"><div class="pj-row pj-head" role="row"><div role="columnheader">Market</div><div role="columnheader" title="Speculators in the futures, from the CFTC report: net long or short as a share of open interest, and where that sits in the market's own last three years (0 = the most short, 100 = the most long). The one COT scale.">Funds (CFTC)</div><div role="columnheader">Trend</div><div role="columnheader" title="The share of OANDA's retail clients who are long. Untested: a count of clients.">Retail (OANDA)</div><div role="columnheader" title="Which side's options cost more: call vol minus put vol.">Options skew</div></div>${rows.map(row).join('')}</div>
<p class="muted pj-note">Each market is quoted as it trades: for USD/JPY, USD/CAD and USD/CHF "long" is long the dollar. The marker on the funds bar is the percentile; gold means the top or bottom tenth of three years. Our tests found no extra continuation and no extra reversal after a crowded funds position, a one-sided retail book is untested, and options skew gave no useful guide to the next day in currencies, with too little data to tell elsewhere, so this is where people stand, not where price goes. The tables below hold every figure.</p>
<div class="pp-hand" role="navigation" aria-label="Where the next question is answered"><span class="lbl">Next</span><span class="muted" style="font-size:11.5px">press a market for its Pair page, a currency for Currencies</span><button type="button" class="btn" data-pj-go="options" title="Where the option book sits for one market: the Options tab">Where the option book sits: Options \u203a</button><button type="button" class="btn" data-pj-go="cal" title="What prints today and this week: the Calendar">Due: Calendar \u203a</button><button type="button" class="btn" data-pj-go="g:record" title="How the calls and the lines have done: the Record tab">Were the reads right: Record \u203a</button></div></div>`;
}

export const CSS = `.pj{margin:0 0 14px}.pj .pj-plain{max-width:110ch;font-size:15px;line-height:1.5;color:var(--tx2)}.pj .pj-fig{font-size:12.5px;color:var(--tx3)}.pj .pj-first{font-size:16px;color:var(--tx)}.pj-say{margin:6px 0 10px;font-size:14px;line-height:1.4;color:var(--tx)}.pj-what{font-size:11px;color:var(--tx3);margin-left:8px;white-space:nowrap}
.pj-rows{display:grid;gap:0}.pj-row{display:grid;grid-template-columns:minmax(150px,1.1fr) minmax(0,2.3fr) 78px minmax(0,1.3fr) minmax(0,1.3fr);gap:6px 14px;align-items:center;padding:7px 4px;border-top:1px solid var(--line)}
.pj-head{border-top:0;padding-bottom:4px;font:600 10px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--tx3)}
.pj-row>div{min-width:0;font-size:12.5px;color:var(--tx2);display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}.pj-row .pj-t b{color:var(--tx);font-weight:600}
.pj-m{gap:4px 6px}.pj-go{background:none;border:0;padding:0;font:600 13.5px var(--sans);color:var(--tx);cursor:pointer;text-align:left}.pj-go:hover{color:var(--gold)}
.pj-ccy{font-size:9.5px;padding:1px 6px;cursor:pointer;font-family:var(--mono)}.pj-ccy:hover{border-color:rgba(var(--goldrgb),.6);color:var(--gold)}.pj-chip{font-size:9px}
.pj-bar{position:relative;flex:0 0 64px;height:6px;border-radius:3px;background:var(--bg3);border:1px solid var(--line2)}.pj-bar i{position:absolute;top:-3px;width:4px;height:10px;border-radius:2px;background:var(--pur2)}.pj-bar i.x{background:var(--gold)}
.pj-split{flex:0 0 54px;height:6px;border-radius:3px;background:var(--bg3);border:1px solid var(--line2);overflow:hidden}.pj-split i{display:block;height:100%;background:rgba(var(--purrgb),.75)}
.pj-note{font-size:11.5px;margin:10px 0 0}
@media (max-width:900px){.pj-head{display:none}.pj-row{grid-template-columns:minmax(0,1fr);gap:4px;padding:10px 2px}.pj-row>div[data-l]::before{content:attr(data-l);flex:0 0 108px;font:600 9.5px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--tx3)}.pj-what{white-space:normal;margin-left:0;display:block}}`;

if (typeof document !== 'undefined') {
  if (!document.getElementById('posLineCss')) { const st = document.createElement('style'); st.id = 'posLineCss'; st.textContent = CSS; document.head?.appendChild(st); }
  const tabGo = go => (go.startsWith('g:') ? document.querySelector(`#tabsMerged button[data-g="${go.slice(2)}"]`) : document.querySelector(`#tabs [data-t="${go}"]`))?.click();
  /** Draw into the slot the Positioning tab leaves for it. The page hands the data over through globalThis.posJoinData (it holds the three payloads). */
  globalThis.posJoinPaint = () => {
    const slot = document.getElementById('posjoin-slot'); if (!slot) return;
    let o = null; try { o = globalThis.posJoinData?.() ?? null; } catch { o = null; }
    const t = o ? posLineHtml(o) : ''; if (slot.innerHTML !== t) slot.innerHTML = t;
    if (!slot.dataset.bound) { slot.dataset.bound = '1'; slot.addEventListener('click', e => {
      const p = e.target.closest?.('[data-pj-pair]'), c = e.target.closest?.('[data-pj-ccy]'), g = e.target.closest?.('[data-pj-go]');
      if (p) globalThis.openPairPage?.(p.dataset.pjPair); else if (c) globalThis.openCurrency?.(c.dataset.pjCcy); else if (g) tabGo(g.dataset.pjGo);
    }); }
  };
  globalThis.cotAgeWords = (d, now) => cotAge(d, now)?.words ?? '';
  try { globalThis.posJoinPaint(); } catch { /* the tab draws it when it opens */ }
}
