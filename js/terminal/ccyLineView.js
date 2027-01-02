// js/terminal/ccyLineView.js: "Each currency in one line" on Currencies (2026-12-29, js/core/ccyLine.js). Every figure is the one its own panel prints, with its date; a tap opens the
// currency's card. The strength read, the rates read, the policy row and the desk's word are what the page already holds; positioning and the surprise index are read once, when the
// panel is on screen, and kept an hour.
// 2026-12-30 (owner, site map step 3: "Yes to all six, continue with the build order"): this is the LEAD panel of the Currencies tab. Each cell opens the tab that owns its figure
// (the bank to Rates, the gap to Curve & yields, the releases to the Calendar, funds to Positioning), the line names what is next on the one calendar, and it ends in the pair
// with the widest gap in today's strength (opens Pair) and the evidence tabs. window.openCurrency(ccy) opens the tab on one currency: Today's table can call it.
import { ccyLines, CCYS8 } from '../core/ccyLine.js';
import { last as lastStrength, fmt } from './ccyStrengthRead.js';
import { waitReason } from './boeCurveNote.js';
import { bpWhole } from './bpRound.js';
import { ordinal } from './ordinal.js';
import { ALL_INSTRUMENTS } from './commandCore.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const dm = d => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');
const dmL = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' });
const sg1 = v => `${Number(Math.abs(v).toFixed(1)) === 0 ? '' : v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`;
export const deskWord = b => (!fin(b) ? 'No ruling' : b >= 2 ? 'Strong bullish' : b > 0 ? 'Bullish' : b <= -2 ? 'Strong bearish' : b < 0 ? 'Bearish' : 'Neutral');   // the cards' words (biasChip in desk-terminal.html)
const BEAT = { above: 'above', below: 'below', inline: 'in line with' };
const cap = s => { const t = String(s ?? '').replace(/\b(gdp|cpi|ppi|pmi|pce|ism|snb|ecb|boj|rba|rbnz|boc|boe|us|uk)\b/gi, x => x.toUpperCase()); return (t[0] ?? '').toUpperCase() + t.slice(1); };
const mn = s => E(String(s).replace(/^-/, '−'));
const cell = (k, label, main, small = '', title = '', go = '') => { const tag = go ? 'button type="button"' : 'span', end = go ? 'button' : 'span'; return `<${tag} class="cl-c cl-${k}${go ? ' cl-b' : ''}"${go ? ` ${go}` : ''}${title ? ` title="${E(title)}"` : ''}><i class="cl-k">${label}</i><span class="cl-v">${main}</span>${small ? `<small>${small}</small>` : ''}</${end}>`; };
const NAMES = new Set(ALL_INSTRUMENTS);
/** The market that trades two currencies, whichever way round the site lists it ('EURJPY'), or null. */
export const pairName = (a, b) => (NAMES.has(a + b) ? a + b : NAMES.has(b + a) ? b + a : null);
const whenL = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '');
const OF = { USD: 'dollar', EUR: 'euro', GBP: 'pound', JPY: 'yen', CHF: 'franc', CAD: 'Canadian dollar', AUD: 'Aussie', NZD: 'kiwi' };
const KIND = { decision: 'rate decision', document: 'document', fiscal: 'budget event' };

export function lineHtml(r, { mx = 1, now, loading = {}, pick = null } = {}) {
  const wait = '<span class="muted">loading</span>', none = '<span class="muted">–</span>';
  const s = r.strength, w = s ? (Math.abs(s.score) / mx) * 50 : 0;
  const st = !s ? none : `<span class="dp-track"><b class="${Math.abs(s.score) < 0.005 ? '' : s.score > 0 ? 'up' : 'dn'}" style="left:${(s.score >= 0 ? 50 : 50 - w).toFixed(1)}%;width:${w.toFixed(1)}%"></b></span><b class="mono">${E(fmt(s.score, 2, false))}</b>`;
  const pol = r.policy ? `<b class="mono">${E(r.policy.text)}</b>` : none;
  const nxW = r.next?.asOf ? waitReason(r.ccy, String(r.next.asOf).slice(0, 10), now) : null, old = nxW && r.ccy === 'GBP';
  const nx = !r.next ? (loading.rr ? 'pricing loading' : 'no pricing') : r.next.bp == null ? `${r.next.date ? `${dm(r.next.date)}: ` : ''}no pricing held` : `${dm(r.next.date)}: <b class="mono">${bpWhole(r.next.bp)}</b> priced${old ? `, curve of ${dm(r.next.asOf)}` : ''}`;
  const g = r.gap, gw = g?.date ? waitReason(r.ccy, g.date, now) : null;
  const gap = !g ? (loading.rr ? wait : none) : g.usd ? '<span class="muted">the base</span>' : g.bp == null ? '<span class="muted">none held</span>' : `<b class="mono">${sg1(g.bp)} bp</b>${fin(g.d20) ? ` <span class="mono cl-d">${sg1(g.d20)} in 20</span>` : ''}`;
  const gs = g?.usd ? 'gaps are measured to it' : g?.bp == null ? '' : `${dm(g.date)}${g.est ? ', estimate' : ''}${gw ? `, ${E(gw.word)}` : ''}`;
  const Y = r.year, yv = !Y ? (loading.rr ? wait : none) : Y.usd ? `<b class="mono">${bpWhole(Y.own)}</b> <span class="muted">the base</span>` : Y.vs == null ? '<span class="muted">not held</span>' : `<span class="dp-track cl-yb"><b class="${Y.vs > 0 ? 'up' : Y.vs < 0 ? 'dn' : ''}" style="left:${(Y.vs >= 0 ? 50 : 50 - Math.min(1, -Y.vs / 120) * 50).toFixed(1)}%;width:${(Math.min(1, Math.abs(Y.vs) / 120) * 50).toFixed(1)}%"></b></span><b class="mono">${Math.round(Y.vs) === 0 ? 'same' : bpWhole(Y.vs)}</b>`;
  const ys = !Y ? '' : Y.usd ? 'priced for the Fed in a year' : Y.vs == null ? (/^read on/.test(Y.why ?? '') ? E(Y.why) : 'no rate futures held') : `its own ${bpWhole(Y.own)}`;
  const L = r.last, la = !L ? (loading.sz ? wait : none) : `${E(cap(L.event))}`;
  const ls = L ? `${dmL(L.ms)}: <b class="mono">${mn(L.actual)}</b>, ${BEAT[L.beat] ?? 'against'} ${mn(L.estimate)}${fin(L.z) ? ` <span class="mono">(z ${L.z === 0 ? '0.0' : sg1(L.z)})</span>` : ''}` : '';
  const d = r.due, du = d === undefined ? (loading.cal ? wait : none) : !d ? '<span class="muted">none listed</span>' : E(cap(d.event));
  const ds = d ? `${E(whenL(d.ms))}${d.impact === 'high' ? ', high impact' : ''}${KIND[d.kind] ? `, ${KIND[d.kind]}` : ''}${d.expected ? ', date not confirmed' : ''}${d.more ? `, ${d.more} more at that time` : ''}` : '';
  const c = r.cot, ct = !c ? (loading.cot ? wait : none) : `<span class="cl-pct"><i style="left:${Math.max(0, Math.min(100, c.pct))}%"></i></span><b class="mono">${c.pct <= 0 ? 'lowest' : c.pct >= 100 ? 'highest' : ordinal(c.pct)}</b>`;
  const b = r.desk, pn = r.far ? pairName(r.ccy, r.far.ccy) : null;
  const pair = pn ? `<button type="button" class="cl-pair" data-cl-pair="${pn}" title="Opens the Pair page on ${pn.slice(0, 3)}/${pn.slice(3)}: of ${r.ccy}'s seven pairs, the one with the widest gap in today's strength (${r.ccy} is ${E(fmt(Math.abs(r.far.gap), 1, false))} typical moves ${r.far.gap >= 0 ? 'ahead of' : 'behind'} ${r.far.ccy} since 00:00 London). A description of today's prices, not a call.">${pn.slice(0, 3)}/${pn.slice(3)} ›</button>` : '';
  const out = `<span class="cl-c cl-out"><i class="cl-k">Hand off</i>${pair}<small><button type="button" data-cl-go="rates" data-cl-c="${r.ccy}" title="The evidence: what the central bank is priced to do, on Rates">rates</button> · <button type="button" data-cl-go="economy" data-cl-c="${r.ccy}" title="The evidence: the economy's releases against forecast, on Macro, Economy">economy</button></small></span>`;
  const on = pick === r.ccy;
  return `<div class="cl-r${on ? ' cl-on' : ''}" data-cl-row="${r.ccy}"><button type="button" class="cl-n" data-cl="${r.ccy}" title="Opens ${r.ccy}'s card: the desk's read, its pairs, the bank's tone and the macro picture">${r.ccy}</button>
${cell('st', 'Today', st)}${cell('pol', 'Bank', pol, nx, `${r.policy?.asOf ? `Policy rate as of ${dm(r.policy.asOf)}. ${r.next?.bp == null ? r.next?.why ?? '' : `Next meeting priced ${sg1(r.next.bp)} bp, read ${dm(r.next.asOf)}.${old ? ` ${nxW.why}` : ''}`}` : ''} Opens Rates.`.trim(), 'data-cl-go="rates"')}${cell('year', 'A year ahead, less the Fed', yv, ys, `${Y?.why ?? 'What rate futures price for this central bank about a year from now, less what they price for the Fed. Plus means it is expected to raise by more, which usually goes with a firmer currency.'}${Y?.asOf ? ` Read ${dm(Y.asOf)}.` : ''} Opens Rates.`, 'data-cl-go="rates"')}${cell('gap', '2-year gap to US', gap, gs, `${gw?.why ?? (g?.bp == null ? g?.why ?? '' : g?.from ? `Change since ${dm(g.from)}.${g.est ? ' The newest yield is an estimate from another curve, so the latest step can be revised.' : ''}` : '')} Opens Rates, Curve and yields.`.trim(), 'data-cl-go="yields"')}${cell('last', 'Last surprise', la, ls, 'The newest release that had a forecast. z is the one surprise score the Calendar prints: the miss against that release\'s earlier misses; plus is a stronger economy. Opens the Calendar.', 'data-cl-go="cal"')}${cell('due', 'Next on the calendar', du, ds, d ? 'The next medium or high-impact row for this currency on the Calendar, London time. Opens the Calendar.' : 'No medium or high-impact row for this currency on the Calendar, which reaches about five weeks ahead. Opens the Calendar.', 'data-cl-go="cal"')}${cell('cot', 'Funds', ct, c ? `funds ${c.net > 0 ? 'long' : 'short'} the ${OF[r.ccy] ?? r.ccy}, ${dm(c.date)}` : '', 'Leveraged funds\' position in this currency (not in the dollar pair): where it stands in its last 156 weekly reports, 0 the most short, 100 the most long. Opens Positioning.', 'data-cl-go="pos"')}${cell('desk', 'Desk', `<span class="chip ${b > 0 ? 'up' : b < 0 ? 'dn' : ''}">${deskWord(b)}</span>`, '', `The morning run's commentary, untested. Opens ${r.ccy}'s card.`, `data-cl="${r.ccy}"`)}${out}</div>${on ? `<div class="cl-why" data-cl-why="${r.ccy}"><span class="lbl">${r.ccy}: the desk's sentence · commentary, untested</span><span class="cl-whyt" data-ccy-why="${r.ccy}"></span><span class="cl-whyb"><button type="button" class="btn" data-cl="${r.ccy}">open ${r.ccy}'s card</button>${pn ? `<button type="button" class="btn" data-cl-pair="${pn}">open ${pn.slice(0, 3)}/${pn.slice(3)}</button>` : ''}<button type="button" class="btn" data-cl-unpick aria-label="Close this line">close</button></span></div>` : ''}`;
}

export function linesHtml(o = {}) {
  const x = ccyLines(o), mx = Math.max(0.5, ...x.rows.map(r => Math.abs(r.strength?.score ?? 0)));
  const ya = x.rows.find(r => r.year?.usd)?.year.asOf ?? null;
  const loading = { rr: o.rr === undefined, sz: o.sz === undefined, cot: o.cot === undefined, cal: o.cal === undefined }, bad = [['rr', 'the rates read'], ['sz', 'the surprise index'], ['cot', 'positioning']].filter(([k]) => o[k] === null).map(([, n]) => n);
  return `<div class="dp-h"><h3>Each currency in one line</h3><span class="lbl">${x.words ? `strongest first, ${E(x.words)}` : 'no strength read yet'} · why each is strong or weak: rates, data, positioning · each figure opens the tab that owns it</span></div>
<div class="cl-h lbl" aria-hidden="true"><span></span><span>Strength today</span><span>Policy rate, next meeting</span><span>A year ahead, less the Fed${ya ? ` <em class="cl-as">all read ${dm(ya)}</em>` : ''}</span><span>2-year gap to the US <em class="cl-as">dates differ</em></span><span>Last surprise</span><span>Next on the calendar</span><span>Funds, percentile</span><span>Desk's word</span><span>Widest gap today</span></div>
${x.rows.map(r => lineHtml(r, { mx, now: o.now, loading, pick: o.pick ?? null })).join('')}
<p class="cl-foot muted">${x.why ? `Strength: ${E(x.why)}. ` : ''}${bad.length ? `Did not answer, asked again in a minute: ${bad.join(', ')}. ` : ''}A year ahead: what rate futures price for each bank about twelve months out, less the same for the Fed, all read ${ya ? dm(ya) : 'on one day'}, so this column can be compared down the page. Higher expected rates usually help a currency. Gap: the currency's 2-year yield minus the US one, and its change over 20 sessions; each country publishes late by a different amount, so read each against its own date and not against the row below. z: the one surprise score, the same figure the Calendar prints. Next: the first medium or high-impact row on the Calendar, however far ahead. Widest gap today: the pair against the currency furthest from it on the strength board, a description of today's prices. Desk's word: the morning run's commentary${o.deskAt ? `, written ${E(o.deskAt)}` : ''}, untested. NOK and SEK are not scored on this site. Side by side these are facts to read, not a combined signal.</p>`;
}

// ── the page ──
if (typeof document !== 'undefined' && !globalThis.ccyLine) {
  const S = {}, KEEP = 60 * 60_000, on = () => globalThis.deskSurfaceOn?.('panel.ccy.lines') !== false, vis = e => e && e.offsetParent !== null, box = () => document.querySelector('[data-ccylines]');
  let pick = null, shown = '';
  const need = async (k, url) => { const x = S[k]; if (x?.busy || (x && Date.now() - x.at < (x.v ? KEEP : 60_000))) return; S[k] = { ...(x ?? {}), busy: true, at: Date.now() }; let v = null; try { const r = await fetch(url, { credentials: 'same-origin' }); v = r.ok ? await r.json() : null; } catch { v = null; } S[k] = { at: Date.now(), v: v?.data ? v : x?.v ?? null }; paint(); };
  const val = k => (S[k]?.busy && !S[k].v ? undefined : S[k]?.v);
  // the one calendar: the rows the page already holds for the Calendar tab (core event-calendar). Not fetched a second time.
  /* global D */
  const calRows = () => { try { return typeof D !== 'undefined' && Array.isArray(D?.cal) && D.cal.length ? (D.cal.some(r => r.tier != null) ? D.cal : null) : undefined; } catch { return undefined; } };
  function paint() {
    const b = box(); if (!b || !on() || !vis(b)) return;
    const rr = globalThis.ratesRead?.data?.(), pr = Object.fromEntries((globalThis.deskPolicyRow?.() ?? []).map(([c, t, d]) => [c, t && t !== '–' ? { text: t, asOf: d } : null]));
    const t = linesHtml({ strength: lastStrength(), policy: pr, rr: rr == null ? undefined : rr.data ? rr : null, sz: val('sz'), cot: val('cot'), cal: calRows(), desk: globalThis.deskCcyWords?.() ?? {}, deskAt: globalThis.deskRunAt?.() || null, now: Date.now(), pick });
    if (shown !== t || !b.classList.contains('ready')) { b.innerHTML = t; shown = t; } b.classList.add('ready');
    if (pick) globalThis.ccyWhyFill?.();
  }
  function draw() { const b = box(); if (document.hidden || !b || !on() || !vis(b)) return; need('cot', '/api/core/cot'); need('sz', '/api/core/surprise-z'); globalThis.ratesRead?.get?.().then(paint).catch(() => {}); paint(); }
  globalThis.ccyLine = { draw, pick: () => pick };
  const tab = id => { const t = document.querySelector(`#tabs [data-t="${id}"]`); if (!t) return false; if (t.getAttribute('aria-selected') !== 'true') t.click(); return true; };
  // where each figure lives: the tab, and for the Macro family the section's address (js/terminal/macroSubtabs.js)
  const GO = { rates: ['macro', '#macro/policy'], yields: ['macro', '#macro/rates'], economy: ['macro', '#macro/economy'], cal: ['cal'], pos: ['pos'] };
  const go = k => { const g = GO[k]; if (!g || !tab(g[0])) return; if (g[1]) { try { if (location.hash === g[1]) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = g[1]; } catch { /* a sandboxed frame: the tab alone opens */ } } };
  /** OPEN THE CURRENCIES TAB ON ONE CURRENCY (owner, 2026-12-30: a currency chip on Today opens Currencies on that currency). openCurrency('EUR') opens the tab, marks EUR's
   *  line and shows the desk's sentence under it; openCurrency() just opens the tab; { block: 'panel.ov.priceread' } scrolls to one panel of the tab. Returns false when the tab is off. */
  globalThis.openCurrency = (ccy, o = {}) => {
    if (!tab('ccy')) return false;
    const c = String(ccy ?? '').toUpperCase(); pick = CCYS8.includes(c) ? c : null; shown = '';
    setTimeout(() => { draw(); const el = o.block ? document.querySelector(`#ccy [data-surface="${o.block}"] > *`) : document.querySelector('[data-ccy-story]'), fd = o.block ? el?.closest?.('details') : null; if (fd) fd.open = true; el?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); }, 90);
    return true;
  };
  document.addEventListener('click', e => {
    const T = e.target; if (!T.closest?.('[data-ccylines]')) return;
    const p = T.closest('[data-cl-pair]'), g = T.closest('[data-cl-go]'), u = T.closest('[data-cl-unpick]'), b = T.closest('[data-cl]');
    if (p) globalThis.openPairPage?.(p.dataset.clPair);
    else if (g) go(g.dataset.clGo);
    else if (u) { pick = null; paint(); }
    else if (b) document.querySelector(`[data-ccy-grid] > [data-ccy="${b.dataset.cl}"]`)?.click();
  });
  addEventListener('marketlive', draw); addEventListener('ccystrength', paint);
  addEventListener('deskasof', () => { delete S.cot; delete S.sz; draw(); });
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; if (vis(document.querySelector('[data-ccylines]:not(.ready)'))) { shown = ''; draw(); } }, 150); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
}
