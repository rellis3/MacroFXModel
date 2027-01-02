// js/terminal/ccyMacroStrip.js: "Macro picture" on the Currency modal, and a one-line factor bar on the Currency card.
// For each of the eight macro engines (labour, inflation, PPI, growth, PMI/ISM, retail, trade, confidence): the last print against what was expected (or the
// prior), a plain-words direction chip (stronger / weaker / in line, in economic-strength terms: a rise in unemployment reads weaker; never a market direction),
// the next release date, and a glowing 12-month ribbon of the prints. Under it, the stacked bar of the six scorecard factors, so the composite is auditable and
// a missing factor is visible. The numbers are the macro-engines board's own (/api/macro-engines-board, js/terminal/macroEnginesCore.js): nothing is refetched.
// Description only: macro-as-signal is a banked null; the strip says what printed, not what a currency will do. Tokens only (macro-strip.css).
import { FAMILIES, isStopped, doubtfulPrior, calendarDays, periodFor, scoredPrint } from './macroEnginesCore.js';
import { BANK_AIM } from '../worldEconomies.js';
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
  // the figure is the newest; the beat or miss is the first estimate's, as on Economy (macroEnginesCore.js scoredPrint)
  const f1 = scoredPrint(c); c = f1.firstEstimate ? { ...c, strength: f1.strength, basis: f1.basis, z: f1.z } : c;
  const st = c.strength, basis = f1.firstEstimate ? `vs expected, first estimate (${f1.actual}, ${dayFmt(f1.ms)})` : c.basis === 'consensus' ? 'vs expected' : c.basis === 'prior' ? 'vs prior' : 'no comparison';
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
// the move since the release before: 1 up, -1 down, 0 the same at one decimal, null when the one before is not held. Both figures always come from ONE series.
const ctDir = (v, prev) => (!Number.isFinite(v) || !Number.isFinite(prev) ? null : Math.abs(v - prev) < 0.05 ? 0 : v > prev ? 1 : -1);
/** One survey column: S&P Global's flash series where the calendar carries a current one (the same questions in every country), else the economy's own survey, named. kind = 'Manufacturing' | 'Services'. */
function surveyOf(ccy, cell, kind, ctDay) {
  if (!cell || cell.stopped) return null;
  const all = [cell, ...(cell.also ?? [])].filter(x => Number.isFinite(x?.ms) && Number.isFinite(parseFloat(x.actual))), newest = Math.max(...all.map(x => x.ms));
  const sp = all.filter(x => new RegExp(`^(s&p global|hcob eurozone) ${kind} pmi$`, 'i').test(String(x.event ?? '').trim()) && newest - x.ms < 45 * 864e5).sort((a, b) => b.ms - a.ms)[0];
  const x = sp ?? (kind === 'Manufacturing' ? cell : null); if (!x) return null;
  const other = sp && kind === 'Manufacturing' && cell !== sp && newest - cell.ms < 45 * 864e5 ? cell : null, per = periodFor(ccy, 'pmi', x.event, x.ms), pv = parseFloat(x.prev);
  const short = e => String(e ?? '').replace(/ ?(manufacturing )?pmi$/i, '').trim();
  return { v: parseFloat(x.actual), prev: Number.isFinite(pv) ? pv : null, dir: ctDir(parseFloat(x.actual), pv), date: per?.date ?? ctDay(x.ms), tag: other ? `${short(other.event)} ${parseFloat(other.actual).toFixed(1)}` : sp || /manufacturing pmi$/i.test(x.event ?? '') ? null : x.event, src: `${x.event} (calendar print, released ${ctDay(x.ms)})${x.estimate != null && x.estimate !== '' ? `, ${x.estimate} expected` : ''}${other ? `. ${other.event}: ${other.actual}, released ${ctDay(other.ms)}` : ''}` };
}
export function countryRows({ st = null, lab = null, mb = null, el = null } = {}) {
  const by = Object.fromEntries((st?.rows ?? []).map(r => [r.ccy, r]));
  // THE DATE UNDER A FIGURE IS ITS PERIOD (2026-12-29; panel review, 1 Jan 2027). A calendar print is dated by its release, so US CPI read "3.7% Dec 26" beside core "2.9%
  // Nov 26" for the same month. The period is read from the office's own timetable (macroEnginesCore.js periodFor); the release day stays in the hover.
  // no statistics office publishes at a weekend: a print the feed dates on one takes the day of the same release's other rows (Canada's yearly CPI sat on Sunday 13 Dec, its monthly one on the Monday)
  const off = ms => [0, 6].includes(new Date(ms).getUTCDay()), weekday = x => { if (!Number.isFinite(x?.ms) || !off(x.ms)) return x; const o = (x.also ?? []).map(a => a.ms).filter(m => Number.isFinite(m) && !off(m) && Math.abs(m - x.ms) < 3 * 864e5)[0]; return o ? { ...x, ms: o } : x; };
  const near = (v, per, lvX) => (lvX && Number.isFinite(lvX.value) && String(lvX.date ?? '').slice(0, 7) === String(per?.date ?? '').slice(0, 7) && v.toFixed(1) !== lvX.value.toFixed(1) && Math.abs(lvX.value - v) < 0.3 ? lvX.value : null);
  const cal = (ccy, fam, x0, plain, lvX = null) => { const x = weekday(x0); if (!x || x.stopped || !Number.isFinite(parseFloat(x.actual))) return null;
    const v = parseFloat(x.actual), per = x.official && /^Q/.test(x.official.period ?? '') ? { date: `${x.official.period.slice(3)}-${String((+x.official.period[1] - 1) * 3 + 1).padStart(2, '0')}-01`, quarter: true } : periodFor(ccy, fam, x.event, x.ms), lead = x.prints?.[0]?.ms === x0.ms ? x.prints[1]?.value : null, prev = Number.isFinite(parseFloat(x.prev)) ? parseFloat(x.prev) : Number.isFinite(lead) ? lead : null /* the release's own prior first: a month can be missing from the prints held */, d2 = near(v, per, lvX);
    return { v, prev, dir: ctDir(v, prev), date: per?.date ?? ctDay(x.ms), released: !per, quarter: !!per?.quarter, span: per?.span ?? null, period: x.official?.period ?? null, tag: plain.test(String(x.event ?? '').trim()) ? null : (x.event ?? null), src: `${x.official?.source ? `${x.official.source}, ${x.official.period}` : `${x.event ?? 'calendar print'} (calendar print, released ${ctDay(x.ms)})`}${d2 != null ? `. The core's own series for the same period reads ${d2.toFixed(2)}%; the scores use that series, the site prints the statistics office's` : ''}` }; };
  const qOf = ms => { const d = new Date(ms - 100 * 864e5); return `${d.getUTCFullYear()}-${String(Math.floor(d.getUTCMonth() / 3) * 3 + 1).padStart(2, '0')}-01`; };
  return CT_ORDER.filter(c => by[c] || mb?.cells?.[c]).map(c => {
    const r = by[c] ?? {}, cell = mb?.cells?.[c] ?? {}, L = lab?.byCcy?.[c]?.dims?.unemploymentTrend, u = cell.labour;
    const lv = el?.ccys?.[c] ?? {}, notPeriod = d => !!d && !/-01$/.test(String(d));
    const uX = u && !u.stopped ? [u, ...(u.also ?? [])].find(x => /^unemployment rate/i.test(x.event ?? '') && u.ms - x.ms < 45 * 864e5) : null, uCal = uX ? cal(c, 'labour', uX, /./, lv.unemployment) : null;
    const lev = (x, tag, what, fam = null) => { if (!Number.isFinite(x?.value)) return null; const per = fam && notPeriod(x.date) ? periodFor(c, fam, fam === 'labour' ? 'average earnings' : 'cpi y/y', Date.parse(`${String(x.date).slice(0, 10)}T12:00:00Z`)) : null;
      return { v: x.value, prev: Number.isFinite(x.prev) ? x.prev : null, dir: ctDir(x.value, x.prev), date: per?.date ?? x.date ?? null, quarter: x.cadence === 'quarterly', span: per?.span ?? null, released: !per && x.cadence !== 'quarterly' && notPeriod(x.date), tag, src: `${x.source ?? what}${per ? ` (released ${String(x.date).slice(0, 10)})` : ''}`, missed: x.release?.missed > 0 ? x.release.missed : 0 }; };   // missed: newer figures are out that we do not hold (owner 2027-01-01: show the figure's age on the page)
    const uLab = Number.isFinite(L?.latestLevel) ? { v: L.latestLevel, prev: L.prev ?? null, dir: ctDir(L.latestLevel, L.prev), date: L.latestDate ?? null, released: notPeriod(L.latestDate), src: L.source ?? 'labour store' } : null;
    // ONE GDP FIGURE PER ECONOMY (2026-12-29: this table read UK 0.74% and NZ 0.60% beside the board below's 0.6% and 0.3% for the same quarter). The growth
    // engine's publisher series lags a final or revised print by weeks. Where the calendar holds an official quarter-on-quarter print, that print is the
    // figure and the engine's is named in the hover; the US calendar print is annualised, so the US keeps the engine's quarter-on-quarter figure.
    const eng = r.growth?.gdpQoq ?? r.growth?.gdpYoy, g0 = cell.gdp;
    const gq = c === 'USD' ? null : [g0, ...(g0?.also ?? [])].filter(x => x && !(x === g0 && x.stopped) && /q\/q/i.test(x.event ?? '') && Number.isFinite(parseFloat(x.actual)) && Number.isFinite(x.ms)).sort((a, b) => b.ms - a.ms)[0] ?? null;
    const gqOk = gq && (!r.growth?.gdpQuarter || qOf(gq.ms) >= r.growth.gdpQuarter);
    // growth against the quarter before, on one series: the engine's own two quarters, else two prints of the same release for different quarters (the US pair is annualised, both sides)
    const gDir = (() => { const G = lv.gdpGrowth; if (Number.isFinite(G?.value) && Number.isFinite(G.prev)) return ctDir(G.value, G.prev);
      const P = (g0?.prints ?? []).filter(x => Number.isFinite(x?.value) && Number.isFinite(x.ms)), a = P[0], b = a && /q\/q|^gdp$/i.test(g0.event ?? '') ? P.find(x => qOf(x.ms) < qOf(a.ms)) : null;
      if (b && a.ms - b.ms < 130 * 864e5) return ctDir(a.value, b.value);
      return /^gdp q\/q$/i.test(g0?.event ?? '') && !doubtfulPrior(g0, g0) && Number.isFinite(parseFloat(g0?.prev)) ? ctDir(parseFloat(g0.actual), parseFloat(g0.prev)) : null; })();
    // ONE CORE FIGURE (panel review, 1 Jan 2027: UK core read 3.0% here and 2.8% in the grid). The office's own core print, the one its bank and the market quote, where the calendar holds it.
    const coreP = ['USD', 'EUR', 'GBP'].includes(c) ? [cell.cpi, ...(cell.cpi?.also ?? [])].find(x => x && !x.stopped && /^(final )?core cpi y\/y$/i.test(String(x.event ?? '').trim())) : null, core0 = lev(lv.cpiCore, /indirect taxes/.test(lv.cpiCore?.differs ?? '') ? 'also less indirect taxes' : null, 'CPI less food and energy, y/y'), coreC = coreP ? cal(c, 'cpi', coreP, /./) : null;
    const core = coreC && !(core0?.date > coreC.date) ? { ...coreC, prev: Number.isFinite(lv.cpiCore?.prev) ? lv.cpiCore.prev : coreC.prev, dir: ctDir(lv.cpiCore?.value, lv.cpiCore?.prev), src: `${coreC.src}${core0 && core0.v.toFixed(1) !== coreC.v.toFixed(1) ? `. All items less food and energy only, a slightly different basket, reads ${core0.v.toFixed(1)}%` : ''}` } : core0;
    // the statistics office's own all-items figure where the core holds one and the calendar's print is another measure (Japan: its print is the national core)
    const cpi = (c0 => (c0?.tag && lv.cpiHeadline?.source && !/calendar prints/i.test(lv.cpiHeadline.source) ? (h => ({ ...h, dir: h.dir ?? c0.dir }))(lev(lv.cpiHeadline, null, 'CPI all items, y/y')) : c0))(cal(c, 'cpi', cell.cpi, /^(final |flash |prelim\w* )?cpi y\/y$/i, lv.cpiHeadline));
    const mw = mb?.wages?.[c], mwP = mw && Number.isFinite(mw.v) ? periodFor(c, 'labour', 'wage price index', mw.ms) : null;
    const wages = mwP && !(lv.wageGrowth?.date > mwP.date) ? { v: mw.v, prev: mw.prev ?? null, dir: ctDir(mw.v, mw.prev), date: mwP.date, quarter: true, tag: null, src: `${mw.source ?? mw.event} (released ${ctDay(mw.ms)})`, missed: 0 } : lev(lv.wageGrowth, ctWageTag(c, lv.wageGrowth), c === 'USD' ? 'average hourly earnings, total private, y/y' : 'hourly earnings, manufacturing, y/y', 'labour');
    // shop sales with price rises taken out, so all eight are amounts sold: two offices publish dollars only, and those are divided by the same month's inflation
    const rt = lv.retailYoy, dollars = c === 'USD' || /current prices/i.test(rt?.source ?? ''), same = cpi && String(cpi.date).slice(0, 7) === String(rt?.date ?? '').slice(0, 7);
    const sales = !Number.isFinite(rt?.value) ? null : !dollars ? { ...lev(rt, c === 'EUR' ? 'Germany' : null, 'retail sales volume, y/y') } : same ? { ...lev(rt, null, ''), v: ((1 + rt.value / 100) / (1 + cpi.v / 100) - 1) * 100, prev: null, dir: null, src: `dollar sales up ${rt.value.toFixed(1)}% on the year, less ${cpi.v.toFixed(1)}% inflation for the same month` } : null;
    return { ccy: c, economy: r.economy ?? c,
      gdp: gqOk ? { v: parseFloat(gq.actual), dp: 1, dir: gDir, date: qOf(gq.ms), quarter: true, tag: null, src: `${gq.event}, not annualised (calendar print, released ${ctDay(gq.ms)})${Number.isFinite(eng) && Math.abs(eng - parseFloat(gq.actual)) > 0.1 ? `. The growth engine's publisher series still reads ${eng.toFixed(2)}% for ${r.growth?.gdpQuarter ?? 'its latest quarter'}: it has not caught up with this print` : ''}` }
        : Number.isFinite(eng) ? { v: eng, dp: 1, dir: gDir, date: r.growth.gdpQuarter ?? null, quarter: true, tag: null, src: 'real GDP, quarter on quarter, not annualised' } : null,
      cpi, core, unemp: uCal ?? uLab, wages, sales, aim: BANK_AIM[c] ?? null,
      // pay after prices, only where pay is the whole economy's (a factory wage is not the country's pay)
      payGap: wages && !wages.tag && cpi ? Math.round((wages.v - cpi.v) * 10) / 10 : null,
      pmi: surveyOf(c, cell.pmi, 'Manufacturing', ctDay), services: surveyOf(c, cell.pmi, 'Services', ctDay) };
  });
}
/** How far inflation sits from the bank's own aim: 0 inside a band, + above it, - below it. */
export const aimGap = (v, aim) => (!Number.isFinite(v) || !aim ? null : Math.round((v > aim.hi ? v - aim.hi : v < aim.lo ? v - aim.lo : 0) * 10) / 10);
const CT_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** The period under a figure: "Q3 26", "Nov 26", "3 months to Oct 26"; a release day is said as one. */
export const periodWords = x => { const d = String(x?.date ?? ''); if (!/^\d{4}-\d{2}/.test(d)) return ''; const m = `${CT_MON[+d.slice(5, 7) - 1]} ${d.slice(2, 4)}`; return x.quarter ? `Q${Math.floor((+d.slice(5, 7) - 1) / 3) + 1} ${d.slice(2, 4)}` : x.released && d.length >= 10 ? `released ${+d.slice(8, 10)} ${CT_MON[+d.slice(5, 7) - 1]}` : x.span ? `${x.span} months to ${m}` : m; };
export function countryTableHtml(inputs, { flag = {} } = {}) {
  const rows = countryRows(inputs); if (!rows.length) return '';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  // an old figure says so under itself, in the warning colour: how many newer ones are out that the site does not hold
  const late = x => (x.missed > 0 ? `${x.missed} ${x.quarter ? 'quarter' : 'release'}${x.missed > 1 ? 's' : ''} behind` : '');
  const ar = x => (x.dir == null ? '' : `<span class="muted" aria-label="${x.dir > 0 ? 'up' : x.dir < 0 ? 'down' : 'no change'} on the one before" style="font-size:11px"> ${x.dir > 0 ? '▲' : x.dir < 0 ? '▼' : '='}</span>`);
  const sub = t => `<span class="muted" style="display:block;font-size:11px;line-height:1.35;white-space:normal;max-width:125px">${t}</span>`, pt = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`;
  const td = (x, dp, unit, { sign = false, more = '' } = {}) => (x ? `<td class="n" title="${esc(x.src)}${x.date ? ` · ${x.released ? 'released ' : 'for the period starting '}${esc(x.date)}` : ''}${Number.isFinite(x.prev) ? ` · the one before: ${esc(x.prev)}` : ''}${x.missed > 0 ? ` · an old figure: ${x.missed === 1 ? 'a newer one has' : `${x.missed} newer ones have`} been published that this source has not given us` : ''}">${sign ? pt(x.v) : x.v.toFixed(x.dp ?? dp)}${unit}${ar(x)}${sub(`${esc([x.tag, periodWords(x)].filter(Boolean).join(' · '))}${late(x) ? ` · <b style="color:var(--gold);font-weight:600">${late(x)}</b>` : ''}`)}${more}</td>` : '<td class="n muted" title="not held">–</td>');
  const th = (t, s) => `<th class="n" style="white-space:normal">${t}<br><span class="muted" style="font-weight:400;font-size:10.5px;letter-spacing:0;text-transform:none">${s}</span></th>`;
  const aimSay = r => { const g = aimGap(r.cpi?.v, r.aim); return g == null ? '' : sub(g === 0 ? 'on the bank’s aim' : `${Math.abs(g).toFixed(1)} ${g > 0 ? 'above' : 'below'} aim`); }, paySay = r => (r.payGap == null ? '' : sub(r.payGap === 0 ? 'level with prices' : `${Math.abs(r.payGap).toFixed(1)} ${r.payGap > 0 ? 'ahead of' : 'behind'} prices`));
  return `<div class="card scroll" style="margin-bottom:14px"><div class="ch"><span class="lbl">The eight economies, side by side</span><span class="r muted">same units in every row · the month or quarter is under each figure · ▲ ▼ against the one before</span></div>
<table><thead><tr><th>Economy</th>${th('GDP', '% on the quarter, not annualised')}${th('Inflation', 'CPI % y/y')}${th('Core inflation', 'less food and energy, % y/y')}${th('Unemployment', '%')}${th('Wages', '% y/y')}${th('Shop sales', 'after price rises, % y/y')}${th('Factory survey', 'PMI, 50 = flat')}${th('Services survey', 'PMI, 50 = flat')}</tr></thead>
<tbody>${rows.map(r => `<tr><td><b>${flag[r.ccy] ?? ''} ${esc(r.economy)}</b></td>${td(r.gdp, 2, '%')}${td(r.cpi, 1, '%', { more: aimSay(r) })}${td(r.core, 1, '%')}${td(r.unemp, 1, '%')}${td(r.wages, 1, '%', { more: paySay(r) })}${td(r.sales, 1, '%', { sign: true })}${td(r.pmi, 1, '')}${td(r.services, 1, '')}</tr>`).join('')}</tbody></table>
<p class="muted" style="font-size:12px;margin:8px 0 0">Why it matters: a growing economy with prices above the bank’s aim is a reason to keep rates high, which usually helps its currency. Hover a figure for its source and release day.</p>
<details class="tdy-n" data-keep="ctnote"><summary>How to read it</summary><p class="muted" style="font-size:12px;margin:6px 0 0">Latest published figures, not forecasts. GDP is on the quarter and not annualised for all eight, so the US figure is not the yearly pace you will see quoted (4.3% annualised is about 1.05%). A label under a figure means it is not the plain headline measure. Core inflation is the office’s own core where the calendar carries it, otherwise all items less food and energy. A wage tagged manufacturing is factory pay only, so it is not set against prices. Surveys are S&amp;P Global’s where there is one, so the rows compare; the US and Canadian surveys the market also watches are named beside it.</p></details></div>`;
}

/** The one CPI figure for a currency: the official print the Economy table shows (countryRows' own rule), or null. */
export const officialCpi = (ccy, mb, el = null) => { try { return countryRows({ mb, el }).find(r => r.ccy === ccy)?.cpi ?? null; } catch { return null; } };
globalThis.ccyMacro = { officialCpi, countryRows, stripHtml, miniHtml, rowParts, ribbonSvg, scorecardHtml, plainRuling, pairFit, countryTableHtml, aimGap, periodWords };   // the Currencies card's wording and fit rules ride along (js/terminal/ccyCardCore.js)
globalThis.ttMacroOpen = open;
