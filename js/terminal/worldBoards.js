// js/terminal/worldBoards.js: mounts the three market-data boards of the 2026-11-29 gap review.
//   World tab (Markets group)   the world monitor (WEI / WB style, /api/world-monitor), the FX performance table and the currency-vs-currency
//                               matrix (FXIP / FXC style, /api/fx-performance). Section #world in desk-terminal.html.
//   Calendar tab, on top        the economic calendar grid (ECO style, /api/eco-grid) in #cal-eco, a sibling above the Calendar section.
// Each board fetches only while its tab is open (one call per board, refreshed on a timer) and is skipped when its surface is switched off
// (js/terminal/tabRegistry.js: panel.world.monitor, panel.world.fxperf, panel.world.fxmatrix, panel.cal.ecogrid).
import { worldMonitorHtml } from './worldMonitorView.js';
import { mountFxPerf } from './fxPerfView.js';
import { mountEcoGrid } from './ecoGridView.js';

export const REFRESH_MS = { world: 5 * 60_000, eco: 2 * 60_000 };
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
  sec.innerHTML = `<div class="sec"><h2>World monitor</h2><span class="lbl">equities, yields, the dollar, commodities and FX on one screen · every source with its as-of date</span></div><div id="wm-host"><div class="card muted">Loading the world monitor…</div></div>
<div class="sec"><h2>FX performance</h2><span class="lbl">the majors, the crosses and the metals from daily closes · sortable · then currency against currency</span></div><div id="fxp-host" class="fxp-grid"><div class="card muted">Loading the FX table…</div></div>`;
  const wm = sec.querySelector('#wm-host'), fx = mountFxPerf(sec.querySelector('#fxp-host'));
  let timer = null, loaded = false;
  async function load() {
    const [w, f] = await Promise.all([on('panel.world.monitor') ? getJson('/api/world-monitor') : null, on('panel.world.fxperf') || on('panel.world.fxmatrix') ? getJson('/api/fx-performance') : null]);
    if (w) wm.innerHTML = worldMonitorHtml(w); else wm.innerHTML = '';
    if (f) fx.set(f);
    loaded = true;
  }
  onTab('world', () => { if (timer) return; load(); timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS.world); }, () => { if (timer) clearInterval(timer); timer = null; });
  return { load, get loaded() { return loaded; } };
}

export function mountEco() {
  const host = document.getElementById('cal-eco'); if (!host || host.dataset.wbMounted) return false;
  host.dataset.wbMounted = '1';
  if (!on('panel.cal.ecogrid')) { host.hidden = true; return false; }
  const g = mountEcoGrid(host, { drillOn: () => globalThis.deskSurfaceOn?.('panel.cal.drills') === true });
  let timer = null;
  const load = async () => g.set(await getJson('/api/eco-grid'));
  host.hidden = true;
  onTab('cal', () => { host.hidden = false; if (timer) return; host.innerHTML ||= '<div class="card muted">Loading the calendar grid…</div>'; load(); timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS.eco); }, () => { host.hidden = true; if (timer) clearInterval(timer); timer = null; });
  return { load };
}

function start() { addCss(); mountWorld(); mountEco(); }
if (typeof document !== 'undefined' && !globalThis.__worldBoardsNoAutoStart) {
  if (globalThis.deskAccessState) start(); else addEventListener('deskaccess', start, { once: true });
  setTimeout(() => { if (!document.getElementById('world')?.dataset.wbMounted) start(); }, 4000);   // the access check failed or is slow: the boards are market data, shown by default
}
