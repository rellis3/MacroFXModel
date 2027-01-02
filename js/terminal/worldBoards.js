// js/terminal/worldBoards.js: mounts the three market-data boards of the 2026-11-29 gap review.
//   World tab (Markets group)   the world monitor (WEI / WB style, /api/world-monitor), the FX performance table and the currency-vs-currency
//                               matrix (FXIP / FXC style, /api/fx-performance). Section #world in desk-terminal.html.
//   Calendar tab, on top        the economic calendar grid (ECO style, /api/core/event-calendar) in #cal-eco, a sibling above the Calendar section; with it the event
//                               implied moves (/api/event-moves, js/terminal/eventMovesCore.js): a column on the grid's upcoming high-impact rows and a small
//                               panel under the grid (#cal-evmoves, made here). Surface panel.cal.eventmoves. Since 2026-12-29 it stands ABOVE the grid: the next release and its size
//                               first, then the days; the base rates by kind of release (#cal-families, filled by enrichCal in desk-terminal.html) fold under it.
//   What moved and why          /api/moved-why (js/terminal/movedWhyCore.js): the top 5 on Today (#ov-movedwhy, under "The desk's views", "show all" opens the
//                               rest) and all of it on the World tab under the world monitor. Surfaces panel.ov.movedwhy and panel.world.movedwhy.
// Each board fetches only while its tab is open (one call per board, refreshed on a timer) and is skipped when its surface is switched off
// (js/terminal/tabRegistry.js: panel.world.monitor, panel.world.fxperf, panel.world.fxmatrix, panel.cal.ecogrid).
import { worldMonitorHtml, fillToday } from './worldMonitorView.js';
import { mountFxPerf, perfLead } from './fxPerfView.js';
import { regionsHtml } from './worldRegions.js';
import { chinaEmHtml, chinaEmLine } from './chinaEmView.js';
import './loadFail.js';
import { mountEcoGrid, fromCore } from './ecoGridView.js';
import { movedWhyHtml, wireMovedWhy } from './movedWhyView.js';
import { panelHtml as eventMovesHtml, cellMap as eventMovesCells, pricedMap } from './eventMovesView.js';
import { keepFolds } from './keepFolds.js';
import { buildDecisionCards } from './decisionCardCore.js';
import { panelHtml as decisionHtml, nextDecisions, bankPriced, bankSize, CSS as DECISION_CSS } from './decisionCardView.js';

export const REFRESH_MS = { world: 5 * 60_000, eco: 2 * 60_000, moved: 5 * 60_000 };
const on = id => (typeof globalThis.deskSurfaceOn === 'function' ? globalThis.deskSurfaceOn(id) !== false : true);
const getJson = async url => { try { const r = await fetch(url, { credentials: 'same-origin' }); return r.ok ? await r.json() : { ok: false, error: `${url} answered HTTP ${r.status}` }; } catch (e) { return { ok: false, error: `${url}: ${e.message}` }; } };

function addCss() {
  if (document.getElementById('wbCss')) return;
  const l = document.createElement('link'); l.id = 'wbCss'; l.rel = 'stylesheet'; l.href = 'js/terminal/world-boards.css'; document.head.appendChild(l);
}

/** Calls enter() when tab `t` is shown and leave() when another is; enter() at once if it is already the selected tab. */
function onTab(t, enter, leave) {
  for (const b of document.querySelectorAll('#tabs [data-t]')) b.addEventListener('click', () => { if (b.dataset.t === t) setTimeout(enter, 0); else leave(); });
  if (document.querySelector(`#tabs [data-t="${t}"]`)?.getAttribute('aria-selected') === 'true') enter();
}

export function mountWorld() {
  const sec = document.getElementById('world'); if (!sec || sec.dataset.wbMounted) return false;
  sec.dataset.wbMounted = '1';
  sec.innerHTML = `<div data-lnk="world"></div><div class="sfc" data-surface="panel.world.movedwhy"><div class="sec"><h2>What was unusual, and why</h2><span class="lbl">the biggest moves for each market's own normal, with what came out beside them · same time, not proof</span></div><div id="mw-host"><div class="card muted">Loading what moved…</div></div></div>
<div class="sec"><h2>Around the world</h2></div><div id="wr-host" data-surface="panel.world.monitor"></div><details class="tdy-n" data-fold="world-monitor"><summary>World monitor: every index, yield, dollar index and commodity, with its week, its year and its date</summary><div id="wm-host" style="margin-top:10px"><div class="card muted">Loading the world monitor…</div></div></details>
<div class="sfc" data-surface="panel.ov.em"><details class="tdy-n" data-fold="world-em" id="world-em"><summary>China and emerging markets<span data-em-line></span></summary><div data-em-host style="margin-top:10px"><div class="card muted">Loading China and emerging markets…</div></div></details></div>
<div data-odds-picture data-surface="panel.world.odds" style="margin-top:14px"></div>
<p id="fxp-lead" class="fxp-lead" data-surface="panel.world.fxperf" hidden></p><details class="tdy-n wb-fx" data-fold="world-fx"><summary>Currency tables: how every pair has done, and each currency against the others (finished daily closes)</summary><div id="fxp-host" class="fxp-grid" style="margin-top:10px"><div class="card muted">Loading the FX table…</div></div></details>`;
  const wm = sec.querySelector('#wm-host'), fx = mountFxPerf(sec.querySelector('#fxp-host')), mw = sec.querySelector('#mw-host');
  let timer = null, loaded = false, mon = null, cn = null;
  // the economy rows also take the yuan and the bond futures from the story loader, which can answer after the monitor does
  const regions = () => { const h = sec.querySelector('#wr-host'); if (!h || !mon) return; const i = globalThis.deskStoryInputs?.(), t = regionsHtml({ monitor: mon, em: i?.em, bonds: i?.bonds, date: i?.live?.date, cgb: cn?.ok ? cn.china?.cgb : null }); if (h.wrHtml !== t) { h.wrHtml = t; h.innerHTML = t; } };
  // China and emerging markets (from Today, 2 Jan 2027): the gauges and the economies behind them, drawn by the code that drew them on Today; China's yield also fills its row above
  async function emerging() {
    const [d, em] = await Promise.all([getJson('/api/china-em'), getJson('/api/em-gauges')]); cn = d; regions();
    const host = sec.querySelector('[data-em-host]'), line = sec.querySelector('[data-em-line]'); if (!host || !on('panel.ov.em')) return;
    const t = `${em?.ok ? globalThis.emCardHtml?.(em) ?? '' : ''}${chinaEmHtml(d)}`; host.innerHTML = t || '<div class="card muted">China and emerging markets did not load. They are asked for again in five minutes.</div>';
    const l = chinaEmLine(d, em); line.textContent = l ? `: ${l}` : '';
  }
  async function load() {
    emerging().catch(e => console.warn('emerging markets', e));
    const [w, f, m] = await Promise.all([on('panel.world.monitor') ? getJson('/api/world-monitor') : null, on('panel.world.fxperf') || on('panel.world.fxmatrix') ? getJson('/api/fx-performance') : null,
      on('panel.world.movedwhy') ? movedGet() : null]);
    if (w) { mon = w; regions(); setTimeout(regions, 4000); }
    if (w) wm.innerHTML = worldMonitorHtml(w, { live: globalThis.liveLayer?.payload?.()?.markets }); else wm.innerHTML = '';
    if (m) keepFolds(mw, () => { mw.innerHTML = movedWhyHtml(m, { max: 4, dedupe: true, callOf: callOfLive, surface: 'panel.world.movedwhy', groupYields: true }); }); else mw.innerHTML = '';
    wireMovedWhy(mw);
    if (f) { fx.set(f); const l = sec.querySelector('#fxp-lead'), t = perfLead(f); if (l) { l.textContent = t; l.hidden = !t; } }
    loaded = true;
  }
  addEventListener('marketlive', () => { if (!sec.hidden) regions(); if (!sec.hidden) fillToday(wm, globalThis.liveLayer?.payload?.()?.markets); });
  onTab('world', () => { if (timer) return; load(); timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS.world); }, () => { if (timer) clearInterval(timer); timer = null; });
  return { load, get loaded() { return loaded; } };
}

export function mountEco() {
  const host = document.getElementById('cal-eco'); if (!host || host.dataset.wbMounted) return false;
  host.dataset.wbMounted = '1';
  if (!on('panel.cal.ecogrid')) { host.hidden = true; return false; }
  const g = mountEcoGrid(host, { drillOn: () => globalThis.deskSurfaceOn?.('panel.cal.drills') === true });
  let timer = null;
  // 30 Dec 2026 (site map 2.17): the grid LEADS the tab, opening on today; under it the released prints with their surprises (the grid's Released view),
  // then the decision cards, the implied moves and the base rates. They stood above the grid, which started about 460 px down.
  const fam = document.createElement('div'); fam.id = 'cal-families'; fam.dataset.surface = 'tab.cal'; fam.hidden = true; host.after(fam);
  const em = document.createElement('div'); em.id = 'cal-evmoves'; em.dataset.surface = 'panel.cal.eventmoves'; em.hidden = true; host.after(em);
  const rel = document.createElement('div'); rel.id = 'cal-released'; rel.hidden = true;
  // THE DECISION CARDS (owner, 9 Dec 2026): above the grid, one card per central-bank decision: priced, consensus, what would surprise, size, the tested lean
  const dc = document.createElement('div'); dc.id = 'cal-decisions'; dc.dataset.surface = 'panel.cal.decisions'; dc.hidden = true; host.after(dc); host.after(rel);
  if (!document.getElementById('dc-css')) { const st = document.createElement('style'); st.id = 'dc-css'; st.textContent = DECISION_CSS; document.head.appendChild(st); }
  const load = async () => {
    const dOn = on('panel.cal.decisions');
    // the grid is drawn as soon as its own data is in; it used to wait for the slowest of the four
    const cal = getJson('/api/core/event-calendar').then(x => { g.set(fromCore(x)); return x; });
    const [d, m, cat, rx, cbp] = await Promise.all([cal, on('panel.cal.eventmoves') || dOn ? getJson('/api/event-moves') : null,
      dOn ? getJson('/api/core/catalysts') : null, dOn ? getJson('/api/release-reactions?n=40') : null, dOn ? getJson('/api/core/cb-pricing') : null]);
    if (m?.ok && on('panel.cal.eventmoves')) { g.setMoves(eventMovesCells(m)); keepFolds(em, () => { em.innerHTML = eventMovesHtml(m); }); } else em.innerHTML = '';   // a missing route draws nothing
    // a rate decision has no implied-move row until it is days away: its cell carries what the market prices for it
    const priced = pricedMap(cat?.ok ? cat.data?.meetings : null, d?.data?.rows); if (priced.size) g.setMoves(new Map([...(m?.ok && on('panel.cal.eventmoves') ? eventMovesCells(m) : []), ...priced]));
    dc.innerHTML = !dOn ? '' : !cat?.ok ? decisionHtml(null, Date.now(), { failed: true }) : decisionHtml(buildDecisionCards({ catalysts: cat, moves: m?.ok ? m : null, reactions: rx?.ok ? rx : null, now: Date.now() }), Date.now(), { next: nextDecisions(d?.data?.rows, Date.now(), 8).map(n => ({ ...n, ...bankSize(cbp, n), priced: priced.get(n.key)?.text ?? bankPriced(cbp, n) })) });
  };
  // a decision chip or the card's link opens Rates on the central banks (the home of what is priced)
  dc.addEventListener('click', e => { if (!e.target.closest?.('[data-dc-rates]')) return; e.preventDefault(); document.querySelector('#tabs [data-t="macro"]')?.click(); if (location.hash === '#macro/policy') dispatchEvent(new Event('hashchange')); else location.hash = '#macro/policy'; });
  host.hidden = true;
  onTab('cal', () => { host.hidden = false; em.hidden = false; dc.hidden = false; fam.hidden = false; rel.hidden = false; if (timer) return; if (on('panel.cal.eventmoves')) em.innerHTML ||= '<div class="card muted evm-wait">Reading the size options price for the next release…</div>'; host.innerHTML ||= '<div class="card muted">Loading the calendar grid…</div>'; load(); timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS.eco); }, () => { host.hidden = true; em.hidden = true; dc.hidden = true; fam.hidden = true; rel.hidden = true; if (timer) clearInterval(timer); timer = null; });
  return { load };
}

// ── What moved and why: one fetch shared by Today and the World tab (the route caches 10 minutes) ──
let moved = { at: 0, data: null, p: null };
const callOfLive = m => globalThis.callOfRecord?.callOf?.(m) ?? null;
async function movedGet() {
  if (moved.data && Date.now() - moved.at < REFRESH_MS.moved - 5_000) return moved.data;
  moved.p ??= getJson('/api/moved-why').then(d => { moved = { at: Date.now(), data: d, p: null }; return d; });
  return moved.p;
}
/** Fill Today's panel from the last fetch (the Overview re-renders its HTML; desk-terminal.html calls this after each render). */
function movedFill() {
  const host = document.getElementById('ov-movedwhy'); if (!host) return;
  if (!on('panel.ov.movedwhy')) { host.innerHTML = ''; return; }
  const mk = globalThis.liveLayer?.payload?.()?.markets ?? null, net = mk ? Object.entries(mk).filter(([, m]) => Number.isFinite(m?.nowU)).map(([key, m]) => ({ key, u: m.nowU })).sort((a, b) => Math.abs(b.u) - Math.abs(a.u)).slice(0, 3) : null;
  host.innerHTML = moved.data ? movedWhyHtml(moved.data, { max: 5, maxCauses: 2, callOf: callOfLive, net }) : '<div class="card muted">Loading what moved…</div>';
  wireMovedWhy(host);
  dispatchEvent(new Event('movedwhy'));
}
function mountMoved() {
  if (globalThis.movedWhyFill) return;
  globalThis.movedWhyFill = movedFill;
  // the overnight strip on Today reads the same answer (js/terminal/overnightView.js)
  globalThis.movedWhyData = () => moved.data;
  // the time machine moved to another moment: drop the answer held for the old one and ask again
  globalThis.addEventListener?.('deskasof', () => { moved = { at: 0, data: null, p: null }; movedFill(); movedGet().then(movedFill).catch(() => {}); });
  const tick = async () => { if (document.hidden || !on('panel.ov.movedwhy')) return; await movedGet(); movedFill(); };
  tick(); setInterval(tick, REFRESH_MS.moved);
}

function start() { addCss(); mountWorld(); mountEco(); mountMoved(); }
if (typeof document !== 'undefined' && !globalThis.__worldBoardsNoAutoStart) {
  if (globalThis.deskAccessState) start(); else addEventListener('deskaccess', start, { once: true });
  setTimeout(() => { if (!document.getElementById('world')?.dataset.wbMounted) start(); }, 4000);   // the access check failed or is slow: the boards are market data, shown by default
}
