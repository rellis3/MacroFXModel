// js/terminal/stripPlace.js: WHERE THE WORLD STRESS LINE AND THE MONEY GLOBE BAR SIT (site map 2.1 and 2.22, approved change 4; owner, 30 Dec 2026: "stress strip and
// globe below the answer"). Until now both bars sat above every tab's content, so on Today two folded bars stood between the tab bar and the answer.
//   Today (Overview > Today): the stress line sits directly under "Currencies and pairs today"; the globe bar sits at the foot, with the other folded panels.
//   Every other tab:          the stress line stays above the content as ONE thin line (owner, 24 Nov 2026: "the World stress box folds away: a one-line summary,
//                             open it to see every input"); the globe bar shows only on Rates and More, and is off the other tabs.
// Nothing is removed or redrawn: the same two elements (#wstrip, drawn by desk-terminal.html stressStrip(); #g3d, js/terminal/globe3dView.js) are moved between their
// home above the tabs' content and their place on Today, so each keeps its listeners, its open or shut state and its Access switch. The Overview rewrites itself on every
// refresh, so desk-terminal.html calls deskStripsHome() just before it does and this file puts the bars back afterwards. The command line's "open the globe" still works
// on a tab where the bar is off: it shows the bar there until the tab changes. Both moves are listed in js/terminal/foldedPanels.js.

/** The nav groups (js/terminal/tabGroupsCore.js ids) whose tabs keep the globe bar above their content. */
export const GLOBE_GROUPS = ['rates', 'tools'];
/**
 * Pure rule. tab: the open tab id; sub: the Overview's open section (null when the Overview is one long page); group: the open nav group.
 * -> { strip: 'answer' | 'top', globe: 'foot' | 'top' | 'off' }
 */
export function placeFor({ tab, sub = null, group = null } = {}) {
  const today = tab === 'overview' && (sub == null || sub === 'today');
  return { strip: today ? 'answer' : 'top', globe: today ? 'foot' : GLOBE_GROUPS.includes(group) ? 'top' : 'off' };
}

export const CSS = `
body.sp-globe-off #g3d { display: none !important; }
#overview > #wstrip { order: 5; min-width: 0; }
#overview.ovs-on[data-ovs-sub="today"] > #wstrip { order: 3; }
#overview > #g3d { order: 5; min-width: 0; margin: 0 0 8px; }
#overview.ovs-on[data-ovs-sub="today"] > #g3d { order: 14; }
#overview > #wstrip details.ws-acc:not([open]) { margin: 0 0 14px !important; padding: 8px 14px !important; }
#overview > #wstrip details.ws-acc:not([open]) > summary { flex-wrap: nowrap; white-space: nowrap; min-width: 0; }
#overview > #wstrip details.ws-acc:not([open]) > summary > * { flex: 0 0 auto; }
#overview > #wstrip details.ws-acc:not([open]) > summary > .muted { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
#overview > #g3d:not([open]) { padding: 8px 14px !important; }
#wstrip .ws-rw { font-size: 12px; color: var(--tx2); }
body.strips-thin #wstrip details.ws-acc:not([open]) .ws-rw { display: none; }
@media (max-width: 700px) {
  #overview > #wstrip details.ws-acc:not([open]) > summary { flex-wrap: wrap; white-space: normal; }
  #overview > #wstrip details.ws-acc:not([open]) > summary > .muted { display: none; }
  #overview > #wstrip details.ws-acc:not([open]) > summary > .ws-rw { flex: 1 1 100%; min-width: 0; white-space: normal; }
  #overview > #g3d:not([open]) .g3d-note { display: none; }
}
`;

export function mountStripPlace({ doc = document, win = window } = {}) {
  if (win.deskStripsHome) return false;
  const ov = doc.getElementById('overview'); if (!ov) return false;
  // held by reference: a bar that is inside the Overview when it is rewritten would otherwise be lost
  let ws = doc.getElementById('wstrip'), g3 = doc.getElementById('g3d'), asked = false, busy = false, lastTab = null;
  if (!doc.getElementById('stripPlaceCss')) { const st = doc.createElement('style'); st.id = 'stripPlaceCss'; st.textContent = CSS; doc.head.appendChild(st); }
  const state = () => ({
    tab: doc.querySelector('#tabs button[aria-selected="true"]')?.dataset?.t ?? 'overview',
    sub: ov.dataset?.ovsSub ?? null,
    group: doc.querySelector('#tabsMerged [aria-selected="true"]')?.dataset?.g ?? null,
  });
  /** Both bars back to their home above the tabs' content, in their old order. Called before the Overview is rewritten. */
  const home = () => {
    busy = true;
    try { ws = ws ?? doc.getElementById('wstrip'); g3 = g3 ?? doc.getElementById('g3d'); const p = ov.parentNode; if (ws && ws.parentNode !== p) p.insertBefore(ws, ov); if (g3 && g3.parentNode !== p) p.insertBefore(g3, ov); } finally { busy = false; }
  };
  function place() {
    if (busy) return; busy = true;
    try {
      ws = ws ?? doc.getElementById('wstrip'); g3 = g3 ?? doc.getElementById('g3d');
      const s = state(), w = placeFor(s), main = ov.parentNode;
      if (s.tab !== lastTab) { lastTab = s.tab; asked = false; }
      const answer = ov.querySelector('.sfc[data-surface="panel.ov.fxmorning"]');
      wrap(); watchNav();
      if (ws) { if (w.strip === 'answer' && answer && answer.parentNode === ov) { if (answer.nextSibling !== ws) ov.insertBefore(ws, answer.nextSibling); } else if (ws.parentNode !== main) main.insertBefore(ws, g3 && g3.parentNode === main ? g3 : ov); }
      if (g3) { if (w.globe === 'foot' && answer) { if (g3.parentNode !== ov || g3.nextSibling) ov.appendChild(g3); } else if (g3.parentNode !== main) main.insertBefore(g3, ov); }
      doc.body.classList.toggle('strips-thin', !(ws && ws.parentNode === ov));
      doc.body.classList.toggle('sp-globe-off', w.globe === 'off' && !asked);
    } finally { busy = false; }
  }
  let t = null;
  // "open the globe" from the command line or Helix: on a tab where the bar is off, show it there until the tab changes
  function wrap() { const g = win.deskGlobe3d; if (!g || g.spWrapped) return; const open = g.open; g.spWrapped = true; g.open = (...a) => { asked = true; place(); return open(...a); }; }
  const later = () => { if (t) return; t = win.setTimeout(() => { t = null; place(); }, 0); };
  win.deskStripsHome = home;
  win.deskStripPlace = { place, state: () => ({ ...state(), ...placeFor(state()) }) };
  // the Overview redrew, a section pill was pressed, a tab or a nav group changed, or the globe bar has just been made
  try { new win.MutationObserver(later).observe(ov, { childList: true }); new win.MutationObserver(later).observe(ov.parentNode, { childList: true }); } catch { /* an old browser: the events below still place the bars */ }
  // the nav bar (js/terminal/tabGroups.js) is made after this file runs and redraws its buttons, so it is watched from the first placing that finds it
  let navSeen = null;
  function watchNav() { const nav = doc.getElementById('tabsMerged'); if (!nav || nav === navSeen) return; navSeen = nav; try { new win.MutationObserver(later).observe(nav, { attributes: true, childList: true, subtree: true, attributeFilter: ['aria-selected'] }); } catch { /* as above */ } }
  win.addEventListener('ovsection', later); win.addEventListener('hashchange', later); win.addEventListener('deskaccess', later);
  doc.addEventListener('click', e => { if (e.target.closest?.('#tabs button, #tabsMerged button, #tabPills button, [data-ovsub]')) later(); });
  place();
  return true;
}

if (typeof document !== 'undefined' && !globalThis.__terminalFeelNoAutoStart) {
  const go = () => { try { mountStripPlace(); } catch (e) { console.warn('strip place', e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
}
