// js/terminal/dollarView.js: the dollar panel on Currencies (2026-12-29, js/core/dollarRead.js): DXY and the Fed's broad index named apart, the dollar against each G10 currency,
// what it has been moving with, positioning, the year's trend and the next US release. The same figures stay where they already stood (World monitor, Correlations, Positioning,
// Macro, Calendar); this puts them side by side and links to each. Prices redraw with the live layer; the slower routes are read once when the tab is open and kept.
import { dxyLive, dxyParts, dxyPartsSay, dollarAgainst, movedWith, nextUs, dollarWords } from '../core/dollarRead.js';
import { evCcy } from '../core/marketCcys.js';
import { eventsAhead, whenText, inText } from './pairLead.js';
import { foldLines } from './macroFoldLines.js';
import { ordinal } from './ordinal.js';
import { factorBoard, factorsOf } from './corrMath.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const sg = (v, dp = 2, u = '') => (!fin(v) ? '–' : `${Number(Math.abs(v).toFixed(dp)) === 0 ? '' : v > 0 ? '+' : '−'}${Math.abs(v).toFixed(dp)}${u}`);
const cls = v => (!fin(v) || Math.abs(v) < 0.005 ? '' : v > 0 ? 'up' : 'dn');
const dm = d => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');
const hm = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
const nice = p => `${p.slice(0, 3)}/${p.slice(3)}`;
const go = (t, words) => `<button type="button" class="btn dp-go" data-dp-go="${t}">${words}</button>`;

function indexTile(name, what, big, bigSub, r, extra = '') {
  const steps = r?.ok ? [['day', r.d1], ['week', r.w1], ['this year', r.ytd]].filter(x => fin(x[1])).map(([k, v]) => `<span><small>${k}</small><b class="mono ${cls(v)}">${sg(v, 2, '%')}</b></span>`).join('') : '';
  return `<div class="dp-ix"><span class="lbl">${name}</span><div class="dp-what muted">${what}</div><div class="dp-big mono">${big}</div><div class="dp-sub">${bigSub}</div>${steps ? `<div class="dp-steps">${steps}</div>` : ''}${extra}</div>`;
}

/**
 * The panel. ml = /api/market-live, wm = /api/world-monitor, moved = movedWith(...), cot = core cot, events = the calendar rows, trend = the Macro page's trend-basket line.
 * undefined = still loading, null = did not answer.
 */
export function dollarHtml({ ml, wm, moved, cot, events, trend, now } = {}) {
  if (!ml?.markets) return `<div class="dp-h"><h3>The dollar</h3></div><p class="muted">${ml === null ? 'The live prices did not answer. They are asked for again every minute.' : 'Loading the dollar…'}</p>`;
  const M = ml.markets, dxy = dxyLive(M), ag = dollarAgainst(M), rows = wm?.sections?.dollar?.rows ?? (Array.isArray(wm?.sections) ? wm.sections.find(s => s.id === 'dollar')?.rows : null) ?? [], X = rows.find(r => r.id === 'DXY'), B = rows.find(r => r.id === 'BROAD');
  const shut = ml.open === false, mx = Math.max(...ag.rows.map(r => Math.abs(r.usd)), 0.1);
  const slow = wm === undefined ? 'loading' : 'the World monitor did not answer';
  const dx = indexTile('DXY', 'the ICE index: 6 currencies, 58% euro', dxy.ok ? dxy.last.toFixed(2) : '–', dxy.ok ? `<b class="mono ${cls(dxy.chgPct)}">${sg(dxy.chgPct, 2, '%')}</b> since 00:00 London${shut ? `, last price ${E(whenText(dxy.at))}` : `, at ${hm(dxy.at)}`}` : E(dxy.why), X,
    `<small class="muted">${X?.ok ? `Last New York close ${X.level.toFixed(2)}, ${dm(X.asOf)}. Day, week and year are measured to that close.` : `Closing changes: ${slow}.`}</small>`);
  const br = indexTile('Broad dollar', "the Fed's trade-weighted index: 26 currencies", B?.ok ? B.level.toFixed(2) : '–', B?.ok ? `as of <b>${dm(B.asOf)}</b>, published weekly` : slow, B, '<small class="muted">Another basket with another base, so its level is not comparable with DXY.</small>');
  const bars = ag.rows.map(r => `<button type="button" class="dp-row" data-dp-pair="${r.pair}" title="${E(`${nice(r.pair)} ${sg(r.chgPct, 2, '%')} since 00:00 London. Opens the pair.`)}"><span>${r.ccy}</span><i class="dp-track"><b class="${cls(r.usd)}" style="${r.usd >= 0 ? 'left:50%' : `left:${(50 - (Math.abs(r.usd) / mx) * 50).toFixed(1)}%`};width:${((Math.abs(r.usd) / mx) * 50).toFixed(1)}%"></b></i><span class="dp-pr">${nice(r.pair)}</span><b class="mono">${sg(r.chgPct, 2, '%')}</b></button>`).join('');
  const mw = moved === undefined ? '<p class="muted">Loading the correlations…</p>' : !moved?.ok ? `<p class="muted">${E(moved?.why ?? 'The correlation panel did not answer.')}</p>`
    : `<p>${E(moved.words)}</p><div class="dp-cor">${moved.rows.map(x => `<div class="${x.real ? '' : 'dim'}"><span>${E(x.name)}</span><i class="dp-track"><u style="left:${(50 - moved.line * 50).toFixed(1)}%;width:${(moved.line * 100).toFixed(1)}%"></u><b class="v" style="${x.r >= 0 ? 'left:50%' : `left:${(50 - Math.abs(x.r) * 50).toFixed(1)}%`};width:${(Math.abs(x.r) * 50).toFixed(1)}%"></b></i><b class="mono">${sg(x.r)}</b></div>`).join('')}</div><small class="muted">Correlation of daily moves to ${dm(moved.asOf)}; the shaded band is what chance gives. It describes the past ${moved.w} days and does not say which way the dollar goes next.</small>`;
  const u = cot?.data?.markets?.USD, pos = cot === undefined ? 'Loading positioning…' : !fin(u?.pct) ? 'The positioning report did not answer.'
    : `<b>Leveraged funds are ${u.net > 0 ? 'net long' : 'net short'} the dollar: ${Math.abs(u.net).toLocaleString('en-GB')} contracts</b>, the ${ordinal(u.pct)} percentile of its last ${u.histLen ?? 156} reports${fin(u.week?.contracts) ? `, ${u.week.contracts >= 0 ? 'up' : 'down'} ${Math.abs(u.week.contracts).toLocaleString('en-GB')} on the report before` : ''}.<small class="muted"> In dollar index futures, report of ${dm(u.reportDate)}.</small>`;
  const nx = nextUs(eventsAhead(events, ['USD'], { now, ccyOf: evCcy })), ev = e => `<b>${E(e.label ?? e.event)}</b> ${E(whenText(e.ms))} <span class="muted">(${e.certainty === 'expected' ? 'expected date, ' : ''}${E(inText(e.ms, now))}, ${/high/i.test(e.impact) ? 'high' : 'medium'} impact${e.estimate != null && e.estimate !== '' ? `, expected ${E(e.estimate)}` : ''})</span>`;
  const rel = !events ? 'The calendar did not answer.' : nx.first ? `${ev(nx.first)}${nx.high ? `<br>Next high-impact: ${ev(nx.high)}` : ''}` : 'No medium or high-impact US release in the next 7 days.';
  return `<div class="dp-h"><h3>The dollar</h3><span class="lbl">two indices, nine currencies, one place</span></div><p class="dp-say">${E(dollarWords({ dxy, against: ag }))} ${E(dxyPartsSay(dxyParts(M)))}</p>
<div class="dp-g"><div class="dp-ixs">${dx}${br}</div>
<div class="dp-ag"><span class="lbl">Against each currency since 00:00 London</span><small class="muted">Bar to the right: the dollar is up. The figure is the pair's own change, so EUR/USD falling is a bar to the right.</small>${bars}${ag.missing.length ? `<small class="muted">No live price: ${ag.missing.join(', ')}.</small>` : ''}</div>
<div class="dp-mv"><span class="lbl">What it has moved with</span>${mw}</div></div>
<div class="dp-f"><div><span class="lbl">Positioning</span><p>${pos}</p>${go('pos', 'open Positioning')}</div><div><span class="lbl">Next US release, medium or high impact</span><p>${rel}</p>${go('cal', 'open the Calendar')}</div>${trend ? `<div><span class="lbl">Trend over a year</span><p>${E(trend[0].toUpperCase() + trend.slice(1))}.</p>${go('macro', 'open Macro')}</div>` : ''}</div>`;
}

// ── the page ──
if (typeof document !== 'undefined' && !globalThis.dollarPanel) {
  const S = {}, on = () => globalThis.deskSurfaceOn?.('panel.ccy.dollar') !== false, vis = e => e && e.offsetParent !== null, KEEP = 5 * 60_000, SLOW = 60 * 60_000;
  const getJson = async u => { try { const r = await fetch(u, { credentials: 'same-origin' }); return r.ok ? await r.json() : null; } catch { return null; } };
  // a read that failed is asked for again after a minute and never replaces one that is held
  const need = async (k, keep, get) => { const x = S[k]; if (x?.busy || (x && Date.now() - x.at < (x.v == null ? 60_000 : keep))) return; S[k] = { ...(x ?? {}), at: Date.now(), busy: true }; let v = null; try { v = await get(); } catch { v = null; } S[k] = { at: Date.now(), v: v ?? x?.v ?? null }; paint(); };
  const factor = async () => { const CV = await import('./corrView.js'); await CV.load(getJson); const s = CV.heldSeries(); return s ? movedWith(factorBoard(s, ['DXY'], { w: 60 })[0], { w: 60, asOf: s.dates.at(-1), proxy: !factorsOf(s).some(f => f.id === 'US2Y') }) : null; };
  const box = () => document.querySelector('[data-dollar]');
  function paint() {
    const b = box(); if (!b || !on() || !vis(b)) return;
    const t = dollarHtml({ ml: globalThis.liveLayer?.payload?.() ?? undefined, wm: S.wm?.busy && !S.wm.v ? undefined : S.wm?.v, moved: S.ct?.busy && !S.ct.v ? undefined : S.ct?.v, cot: S.cot?.busy && !S.cot.v ? undefined : S.cot?.v, events: globalThis.deskCalendar?.() ?? globalThis.deskEvents?.(), trend: S.mx?.v ? foldLines({ 'markets-extra': S.mx.v }).trendbasket : null, now: Date.now() });
    if (b.innerHTML !== t) b.innerHTML = t; if (globalThis.liveLayer?.payload?.()) b.classList.add('ready');
  }
  function draw() {
    const b = box(); if (document.hidden || !b || !on() || !vis(b)) return;
    need('wm', KEEP, () => getJson('/api/world-monitor')); need('cot', SLOW, () => getJson('/api/core/cot')); need('ct', SLOW, factor); need('mx', SLOW, () => getJson('/api/markets-extra'));
    paint();
  }
  globalThis.dollarPanel = { draw, held: () => S };
  document.addEventListener('click', e => { const g = e.target.closest?.('[data-dp-go]'), p = e.target.closest?.('[data-dp-pair]'); if (g) document.querySelector(`#tabs [data-t="${g.dataset.dpGo}"]`)?.click(); else if (p) globalThis.openPairPage?.(p.dataset.dpPair); });
  addEventListener('marketlive', draw);
  addEventListener('deskasof', () => { for (const k of Object.keys(S)) delete S[k]; draw(); });
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; if (vis(document.querySelector('[data-dollar]:not(.ready)'))) draw(); }, 150); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
}
