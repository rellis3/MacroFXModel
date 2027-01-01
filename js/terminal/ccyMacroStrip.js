// js/terminal/ccyMacroStrip.js: "Macro picture" on the Currency modal, and a one-line factor bar on the Currency card.
// For each of the eight macro engines (labour, inflation, PPI, growth, PMI/ISM, retail, trade, confidence): the last print against what was expected (or the
// prior), a plain-words direction chip (stronger / weaker / in line, in economic-strength terms: a rise in unemployment reads weaker; never a market direction),
// the next release date, and a glowing 12-month ribbon of the prints. Under it, the stacked bar of the six scorecard factors, so the composite is auditable and
// a missing factor is visible. The numbers are the macro-engines board's own (/api/macro-engines-board, js/terminal/macroEnginesCore.js): nothing is refetched.
// Description only: macro-as-signal is a banked null; the strip says what printed, not what a currency will do. Tokens only (macro-strip.css).
import { FAMILIES, isStopped, doubtfulPrior, calendarDays } from './macroEnginesCore.js';
import { stackHtml, scorecardHtml } from './scorecardView.js';
import { plainRuling, pairFit } from './ccyCardCore.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => Number.isFinite(v);
const sg = (v, d = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}` : '–');
const dayFmt = ms => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/London' }).format(new Date(ms));
const ageText = d => (!fin(d) ? '' : d < 1 ? 'today' : d === 1 ? '1 day ago' : d < 60 ? `${d} days ago` : `${Math.round(d / 30)} months ago`);

/** The 12-month ribbon: the prints oldest to newest, an area under a glowing line, the last print marked. Needs two points; '' otherwise. */
export function ribbonSvg(history, w = 150, h = 34) {
  const v = (history ?? []).map(x => x?.v).filter(fin);
  if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const pts = v.map((a, i) => [(i / (v.length - 1)) * (w - 8) + 4, h - 5 - ((a - lo) / span) * (h - 10)]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [lx, ly] = pts.at(-1);
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const area = `${d} L${lx.toFixed(1)},${h - 2} L${pts[0][0].toFixed(1)},${h - 2} Z`;
  return `<svg class="cms-ribbon" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${E(`last ${v.length} prints, ${v[0]} to ${v.at(-1)}`)}" style="--len:${Math.ceil(len) + 4}"><line class="base" x1="4" x2="${w - 4}" y1="${h - 2}" y2="${h - 2}"/><path class="area" d="${area}"/><path class="line" d="${d}"/><circle class="dot" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2.6"/></svg>`;
}

/** The money a trade balance is printed in: a "−1,216.6B" with no currency is yen. */
export const TRADE_CCY = { USD: 'USD', EUR: 'EUR', GBP: 'GBP', JPY: 'yen', CAD: 'CAD', AUD: 'AUD', NZD: 'NZD', CHF: 'CHF' };
/** The ribbon's ends in figures: what the line runs from and to, and over how many prints. */
export function ribbonEnds(c) {
  const h = (c?.history ?? []).filter(x => fin(x?.v)); if (h.length < 2) return '';
  const f = v => (Math.abs(v) >= 1e9 ? `${sgn0(v)}${(Math.abs(v) / 1e9).toFixed(1)}B` : Math.abs(v) >= 1e6 ? `${sgn0(v)}${(Math.abs(v) / 1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${sgn0(v)}${Math.round(Math.abs(v) / 1e3)}K` : `${sgn0(v)}${+Math.abs(v).toFixed(2)}`);
  const m = ms => new Date(ms).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'Europe/London' });
  return `${f(h[0].v)} (${m(h[0].ms)}) to ${f(h.at(-1).v)} · ${h.length} prints`;
}
const sgn0 = v => (v < 0 ? '−' : '');
/** One family's row cells, in plain words. Returns the parts so the test can read them. */
export function rowParts(ccy, fam, c) {
  const none = { fam, print: '', sub: '', dirWord: 'No read', dirCls: 'flat', arrow: '', basis: '', next: '', ribbon: '' };
  if (!c || c.status === 'none') return { ...none, sub: c?.engine?.discontinued ? `series ended ${c.engine.discontinued.since ?? ''}` : 'no feed for this currency' };
  const next = c.next ? `${c.next.event} · ${c.next.about ? 'about ' : ''}${dayFmt(c.next.ms)}` : '';
  if (c.status === 'engine') {
    const s = c.engine?.score;
    return { ...none, print: `level ${sg(s)}`, sub: `latest level against its own history${c.engine?.asOf ? ` · ${c.engine.asOf}` : ''}`, dirWord: s > 0.05 ? 'Above its norm' : s < -0.05 ? 'Below its norm' : 'Near its norm', dirCls: s > 0.05 ? 'up' : s < -0.05 ? 'dn' : 'flat', arrow: s > 0.05 ? '▲' : s < -0.05 ? '▼' : '=', next };
  }
  if (isStopped(c)) {
    const when = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'Europe/London' }).format(new Date(c.ms));
    const eng = c.engine?.score != null ? `level ${sg(c.engine.score)}${c.engine.asOf ? ` · ${String(c.engine.asOf).slice(0, 10)}` : ''}` : '';
    return { ...none, print: `feed stopped ${when}`, sub: `last print ${c.actual} · no current release in the store${eng ? ` · ${eng}` : ''}`, dirWord: 'No current read', next, stopped: true, event: c.event };
  }
  const st = c.strength, basis = c.basis === 'consensus' ? 'vs expected' : c.basis === 'prior' ? 'vs prior' : 'no comparison';
  // a price reading is higher or lower, never "weaker": 3.6% inflation against 3.7% expected is not bad news (review 2026-12-29)
  const px = fam?.key === 'cpi' || fam?.key === 'ppi';
  const word = st > 0 ? (px ? 'Higher' : 'Stronger') : st < 0 ? (px ? 'Lower' : 'Weaker') : st === 0 ? 'In line' : 'Printed';
  const sub = [c.estimate != null ? `expected ${c.estimate}` : '', c.prev != null && !doubtfulPrior(c, c) ? `prior ${c.prev}` : '', c.official ? `official print for ${c.official.period}, no consensus` : ageText(calendarDays(c.ms) ?? c.ageDays)].filter(Boolean).join(' · ');
  return { fam, print: `${c.actual}${fam?.key === 'trade' && TRADE_CCY[ccy] ? ` ${TRADE_CCY[ccy]}` : ''}${c.unit && !String(c.event ?? '').toLowerCase().includes(c.unit) ? ` ${c.unit}` : ''}`, sub, dirWord: word, dirCls: px ? 'flat' : st > 0 ? 'up' : st < 0 ? 'dn' : 'flat', arrow: st > 0 ? '▲' : st < 0 ? '▼' : st === 0 ? '=' : '', basis, next, stale: !!c.stale, event: c.event, z: c.z, ribbon: ribbonSvg(c.history) };
}

/** The Currency modal's section. board = /api/macro-engines-board, sc = /api/macro-scorecard. Returns '' when neither has this currency. */
export function stripHtml(ccy, board, sc) {
  const cells = board?.cells?.[ccy];
  const row = (sc?.ranked ?? []).find(r => r.ccy === ccy);
  if (!cells && !row) return '';
  const rows = cells ? FAMILIES.map(f => {
    const p = rowParts(ccy, f, cells[f.key]);
    const click = cells[f.key]?.status && cells[f.key].status !== 'none' ? ` onclick="ttMacroOpen('${ccy}','${f.key}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();ttMacroOpen('${ccy}','${f.key}')}" tabindex="0" role="button" title="${E(`${ccy} ${f.label}: open the read`)}"` : '';
    return `<div class="cms-row"${click}>
<div class="cms-fam"><b>${E(f.label)}</b><div class="cms-sub">${E(p.event ?? '')}</div></div>
<div><div class="cms-print">${E(p.print || '–')}${p.stale ? ' <span class="chip gold" title="older than this release\'s cadence">older</span>' : ''}</div><div class="cms-sub">${E(p.sub)}</div></div>
<div><span class="cms-dir ${p.dirCls}"><span aria-hidden="true">${p.arrow}</span>${E(p.dirWord)}</span><div class="cms-sub">${E(p.basis)}${fin(p.z) ? ` · z ${sg(p.z, 1)}` : ''}</div></div>
<div class="cms-sub">${p.next ? E(p.next) : '<span title="no release of this family on the calendar, which reaches five weeks ahead">none listed</span>'}</div>
<div>${p.ribbon ? `${p.ribbon}<div class="cms-sub" style="font-size:10.5px">${E(ribbonEnds(cells[f.key]))}</div>` : '<span class="cms-sub">no 12-month history</span>'}</div></div>`;
  }).join('') : '';
  const grid = rows ? `<div class="cms-grid"><div class="cms-hd">Indicator</div><div class="cms-hd">Last print</div><div class="cms-hd">Against</div><div class="cms-hd">Next release</div><div class="cms-hd">Last 12 months</div>${rows}</div>` : '<div class="muted" style="font-size:12px">The macro engines board is not loaded yet.</div>';
  const stack = row ? stackHtml(row, sc) : '';
  return `<div class="sfc" data-surface="panel.ccy.macrostrip"><div class="sec" style="margin-top:14px"><h2>Macro picture</h2><span class="lbl">what printed against what was expected, the next release and the last year · click a row for the read</span></div>${grid}${stack}<p class="muted" style="font-size:11.5px;margin-top:8px">Stronger / weaker is in economic-strength terms (a rise in unemployment reads weaker); a price reading is only higher or lower than expected. It describes the prints; it is not a forecast for the currency.</p></div>`;
}

/** One line for the Currency card: the factor bar and "n of 6". */
export function miniHtml(ccy, sc) {
  const row = (sc?.ranked ?? []).find(r => r.ccy === ccy);
  return row ? `<div class="sfc" data-surface="panel.ccy.macrostrip" title="the macro scorecard's six factors, as shares of the composite">${stackHtml(row, sc, { compact: true })}</div>` : '';
}

/** Clicking a row: close the modal, pick the cell on the Macro board and jump to it. */
export function open(ccy, famKey) {
  try { globalThis.ttMacroPick?.(ccy, famKey); } catch { /* the board may not be drawn yet */ }
  const m = globalThis.document?.getElementById?.('modal'); if (m) { m.hidden = true; m.innerHTML = ''; }
  globalThis.openMacroBoard?.('panel.macro.engines');
}

/**
 * THE COUNTRY TABLE (site review step 5, owner 2026-12-27): the eight economies side by side in the SAME units, each figure with its own date. Display only: every number is
 * one the site already holds. GDP is the growth engine's quarter on quarter, NOT annualised, one method for all eight (st = /api/state?part=countries data; the euro row is
 * the euro area's own series from 2026-12-27; it was Germany's). Inflation, unemployment and the PMI are the calendar's own latest prints (mb = /api/macro-engines-board), each named when it is not the plain
 * headline (Japan's is core CPI); unemployment falls back to the labour store's level (lab = /api/labor-market). Core inflation and wages (owner yes, 2026-12-28) come from the
 * core's economic levels (el = /api/core/econ-levels data): core is all items less food and energy from each statistics office (Japan has no source we can read), and a wage
 * figure that is not whole-economy pay is tagged with what it is. A missing figure is a dash, never a guess.
 */
const CT_ORDER = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'NZD', 'CHF'];
const ctDay = ms => (Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : null);
// US total private pay has no source label; every other whole-economy series names its source (Eurostat, the calendar's prints). One with no label, or one that says so, is manufacturing pay.
const ctWageTag = (c, x) => (c === 'USD' ? null : !x?.source || /manufactur/i.test(x.source) ? 'manufacturing' : null);
export function countryRows({ st = null, lab = null, mb = null, el = null } = {}) {
  const by = Object.fromEntries((st?.rows ?? []).map(r => [r.ccy, r]));
  // THE DATE UNDER A FIGURE IS ITS PERIOD (2026-12-29). A calendar print is dated by its release, so US CPI read "3.7% Dec 26" beside core "2.9% Nov 26" for the same
  // month. Where the core holds the same figure by period (the same value within a tenth, a month or quarter start, released within 70 days of a month's start or 135 of a quarter's) the period is
  // printed; where it does not, the cell says "released <day>" so a release day is never read as the period.
  const periodOf = (v, ms, lvX) => (lvX && /-01$/.test(String(lvX.date ?? '')) && Number.isFinite(lvX.value) && Math.abs(lvX.value - v) < 0.1 && Number.isFinite(ms) && ms > Date.parse(lvX.date) && ms - Date.parse(lvX.date) < (lvX.cadence === 'quarterly' ? 135 : 70) * 864e5 ? lvX.date : null);
  // no statistics office publishes at a weekend: a print the feed dates on one takes the day of the same release's other rows (Canada's yearly CPI sat on Sunday 13 Dec, its monthly one on the Monday)
  const off = ms => [0, 6].includes(new Date(ms).getUTCDay()), weekday = x => { if (!Number.isFinite(x?.ms) || !off(x.ms)) return x; const o = (x.also ?? []).map(a => a.ms).filter(m => Number.isFinite(m) && !off(m) && Math.abs(m - x.ms) < 3 * 864e5)[0]; return o ? { ...x, ms: o } : x; };
  const cal = (x0, plain, lvX = null) => { const x = weekday(x0); if (!x || x.stopped || !Number.isFinite(parseFloat(x.actual))) return null; const v = parseFloat(x.actual), per = periodOf(v, x.ms, lvX);
    return { v, date: per ?? ctDay(x.ms), released: !per, quarter: !!per && lvX.cadence === 'quarterly', period: x.official?.period ?? null, tag: plain.test(String(x.event ?? '').trim()) ? null : (x.event ?? null), src: `${x.event ?? 'calendar print'} (calendar print, released ${ctDay(x.ms)})${per && v.toFixed(1) !== lvX.value.toFixed(1) ? `. The core's own series for the same period reads ${lvX.value.toFixed(2)}%, which rounds differently; the scores use that series, the site prints the statistics office's` : ''}` }; };
  const qOf = ms => { const d = new Date(ms - 100 * 864e5); return `${d.getUTCFullYear()}-${String(Math.floor(d.getUTCMonth() / 3) * 3 + 1).padStart(2, '0')}-01`; };
  return CT_ORDER.filter(c => by[c] || mb?.cells?.[c]).map(c => {
    const r = by[c] ?? {}, cell = mb?.cells?.[c] ?? {}, L = lab?.byCcy?.[c]?.dims?.unemploymentTrend, u = cell.labour, pmi = cell.pmi;
    const lv = el?.ccys?.[c] ?? {}, notPeriod = d => !!d && !/-01$/.test(String(d));
    const uCal = u && !u.stopped && /unemployment rate/i.test(u.event ?? '') ? cal(u, /./, lv.unemployment) : null;
    const lev = (x, tag, what) => (Number.isFinite(x?.value) ? { v: x.value, date: x.date ?? null, quarter: x.cadence === 'quarterly', released: x.cadence !== 'quarterly' && notPeriod(x.date), tag, src: x.source ?? what, missed: x.release?.missed > 0 ? x.release.missed : 0 } : null);   // missed: newer figures are out that we do not hold (owner 2027-01-01: show the figure's age on the page)
    const uLab = Number.isFinite(L?.latestLevel) ? { v: L.latestLevel, date: L.latestDate ?? null, released: notPeriod(L.latestDate), src: L.source ?? 'labour store' } : null;
    // ONE GDP FIGURE PER ECONOMY (2026-12-29: this table read UK 0.74% and NZ 0.60% beside the board below's 0.6% and 0.3% for the same quarter). The growth
    // engine's publisher series lags a final or revised print by weeks. Where the calendar holds an official quarter-on-quarter print, that print is the
    // figure and the engine's is named in the hover; the US calendar print is annualised, so the US keeps the engine's quarter-on-quarter figure.
    const eng = r.growth?.gdpQoq ?? r.growth?.gdpYoy, g0 = cell.gdp;
    const gq = c === 'USD' ? null : [g0, ...(g0?.also ?? [])].filter(x => x && !(x === g0 && x.stopped) && /q\/q/i.test(x.event ?? '') && Number.isFinite(parseFloat(x.actual)) && Number.isFinite(x.ms)).sort((a, b) => b.ms - a.ms)[0] ?? null;
    const gqOk = gq && (!r.growth?.gdpQuarter || qOf(gq.ms) >= r.growth.gdpQuarter);
    return { ccy: c, economy: r.economy ?? c,
      gdp: gqOk ? { v: parseFloat(gq.actual), dp: 1, date: qOf(gq.ms), quarter: true, tag: null, src: `${gq.event}, not annualised (calendar print, released ${ctDay(gq.ms)})${Number.isFinite(eng) && Math.abs(eng - parseFloat(gq.actual)) > 0.1 ? `. The growth engine's publisher series still reads ${eng.toFixed(2)}% for ${r.growth?.gdpQuarter ?? 'its latest quarter'}: it has not caught up with this print` : ''}` }
        : Number.isFinite(eng) ? { v: eng, dp: 1, date: r.growth.gdpQuarter ?? null, quarter: true, tag: null, src: 'real GDP, quarter on quarter, not annualised' } : null,
      // the statistics office's own all-items figure where the core holds one and the calendar's print is another measure (Japan: its print is the national core)
      cpi: (c0 => (c0?.tag && lv.cpiHeadline?.source && !/calendar prints/i.test(lv.cpiHeadline.source) ? lev(lv.cpiHeadline, null, 'CPI all items, y/y') : c0))(cal(cell.cpi, /^(final |flash |prelim\w* )?cpi y\/y$/i, lv.cpiHeadline)),
      core: lev(lv.cpiCore, /indirect taxes/.test(lv.cpiCore?.differs ?? '') ? 'also less indirect taxes' : null, 'CPI less food and energy, y/y'),
      unemp: uCal ?? uLab,
      wages: lev(lv.wageGrowth, ctWageTag(c, lv.wageGrowth), c === 'USD' ? 'average hourly earnings, total private, y/y' : 'hourly earnings, manufacturing, y/y'),
      pmi: cal(pmi, /manufacturing pmi$/i) };      // a survey that is not a manufacturing PMI (Canada's Ivey, Business NZ) is named under its figure
  });
}
export function countryTableHtml(inputs, { flag = {} } = {}) {
  const rows = countryRows(inputs); if (!rows.length) return '';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const md = d => (/^\d{4}-\d{2}/.test(String(d ?? '')) ? `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d.slice(5, 7) - 1]} ${d.slice(2, 4)}` : '');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const when = x => (x.quarter && /^\d{4}-\d{2}/.test(String(x.date ?? '')) ? `Q${Math.floor((+x.date.slice(5, 7) - 1) / 3) + 1} ${x.date.slice(2, 4)}`
    : x.released && /^\d{4}-\d{2}-\d{2}/.test(String(x.date ?? '')) ? `released ${+x.date.slice(8, 10)} ${MON[+x.date.slice(5, 7) - 1]}` : md(x.date));
  // an old figure says so under itself, in the warning colour: how many newer ones are out that the site does not hold
  const late = x => (x.missed > 0 ? `${x.missed} ${x.quarter ? 'quarter' : 'release'}${x.missed > 1 ? 's' : ''} behind` : '');
  const td = (x, dp, unit) => (x ? `<td class="n" title="${esc(x.src)}${x.date ? ` · ${x.released ? 'released ' : 'for the period starting '}${esc(x.date)}` : ''}${x.missed > 0 ? ` · an old figure: ${x.missed === 1 ? 'a newer one has' : `${x.missed} newer ones have`} been published that this source has not given us` : ''}">${x.v.toFixed(x.dp ?? dp)}${unit}<br><span class="muted" style="font-size:11px">${esc([x.tag, when(x)].filter(Boolean).join(' · '))}${late(x) ? ` · <b style="color:var(--gold);font-weight:600">${late(x)}</b>` : ''}</span></td>` : '<td class="n muted" title="not held">–</td>');
  return `<div class="card scroll" style="margin-bottom:14px"><div class="ch"><span class="lbl">The eight economies, side by side</span><span class="r muted">same units in every row · under each figure: the month or quarter it is for, or "released" and the day when we hold only its release</span></div>
<table><thead><tr><th>Economy</th><th class="n">GDP<br><span class="muted" style="font-weight:400">% on the quarter, not annualised</span></th><th class="n">Inflation<br><span class="muted" style="font-weight:400">CPI % y/y</span></th><th class="n">Core inflation<br><span class="muted" style="font-weight:400">less food and energy, % y/y</span></th><th class="n">Unemployment<br><span class="muted" style="font-weight:400">%</span></th><th class="n">Wages<br><span class="muted" style="font-weight:400">% y/y</span></th><th class="n">Factory survey<br><span class="muted" style="font-weight:400">PMI, 50 = flat</span></th></tr></thead>
<tbody>${rows.map(r => `<tr><td><b>${flag[r.ccy] ?? ''} ${esc(r.economy)}</b></td>${td(r.gdp, 2, '%')}${td(r.cpi, 1, '%')}${td(r.core, 1, '%')}${td(r.unemp, 1, '%')}${td(r.wages, 1, '%')}${td(r.pmi, 1, '')}</tr>`).join('')}</tbody></table>
<p class="muted" style="font-size:12px;margin:8px 0 0">Latest published figures, not forecasts. Hover a figure for its source. GDP is quarter on quarter and not annualised for all eight: the official print where the calendar holds one (one decimal), otherwise the growth engine's series (two decimals). The US headline is annualised, so its figure here is not the 4.3% you will see quoted (4.3% annualised is about 1.05% on the quarter). A label under a figure means it is not the plain headline measure. Core inflation is all items less food and energy from each statistics office. Wages are each economy’s whole-economy headline where it publishes one (hover for which); a figure tagged manufacturing is factory pay only, so compare its direction, not its level. The surprise-against-consensus view of the same releases is the grid above.</p></div>`;
}

/** The one CPI figure for a currency: the official print the Economy table shows (countryRows' own rule), or null. */
export const officialCpi = (ccy, mb, el = null) => { try { return countryRows({ mb, el }).find(r => r.ccy === ccy)?.cpi ?? null; } catch { return null; } };
globalThis.ccyMacro = { officialCpi, countryRows, stripHtml, miniHtml, rowParts, ribbonSvg, scorecardHtml, plainRuling, pairFit, countryTableHtml };   // the Currencies card's wording and fit rules ride along (js/terminal/ccyCardCore.js)
globalThis.ttMacroOpen = open;
