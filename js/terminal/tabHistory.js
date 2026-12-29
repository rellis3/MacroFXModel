/**
 * Browser history for the terminal's tabs (site review 2026-12-29: "Back leaves the terminal").
 *
 * Before: the address followed the open tab by REWRITING the current history entry (replaceState), so Back never returned to the tab you came from.
 * Now: a page the USER opens (a nav button, a pill, the hover menu, a number key, the command line, any link inside a card) adds ONE history entry.
 * A page the terminal opens by itself (Back/Forward, a pasted link, the Morning walk, linked selection, the first load, a timer) never adds one.
 *
 * How, without touching any tab's own address scheme (#overview/..., #macro/..., #pair=..., #deep/..., #replay/..., #tab/<id>): every scheme keeps rewriting
 * the current entry exactly as before. This module watches one user gesture (a trusted click or key press) from start to finish. When the gesture is over and
 * the open page is a different one, it puts the old address back on the old entry and adds the new address as a new entry. Nothing else is changed, and a
 * scheme that already adds its own entry (opening a market: js/terminal/pairHistory.js) is left alone.
 *
 *   commitAction({ beforeUrl, afterUrl, beforePage, afterPage, pushed, traversed })   'push' | 'none'   (pure, tested)
 *   mountTabHistory(win, doc)                                                          wires the page
 */
import { pageOf } from './tabGroupsCore.js';

/** Should this finished gesture add a history entry? */
export function commitAction({ beforeUrl, afterUrl, beforePage, afterPage, pushed = false, traversed = false } = {}) {
  if (traversed) return 'none';                        // Back/Forward happened inside the gesture (Alt+Left): the browser moved, nothing to add
  if (pushed) return 'none';                           // the page added its own entry (a market the user picked)
  if (!afterUrl || afterUrl === beforeUrl) return 'none';   // the address did not move
  if (!afterPage || afterPage === beforePage) return 'none';   // the same page: a section, a market followed, a replay clock, a filter
  return 'push';
}

/** The page on screen as the nav names it: 'assets', 'macro@policy', 'overview@desk'... (js/terminal/tabGroupsCore.js); a tab outside the nav is its own id. */
export function pageNow(doc) {
  const tab = doc.querySelector('#tabs [aria-selected="true"]')?.getAttribute('data-t') ?? null;
  if (!tab) return null;
  const view = tab === 'macro' ? doc.querySelector('#msubs [data-msub][aria-selected="true"]')?.getAttribute('data-msub') ?? null
    : tab === 'overview' ? doc.getElementById('overview')?.dataset?.ovsSub ?? null : null;
  return pageOf(tab, view) ?? tab;
}

/** A key press that can open a page: never one with Alt / Ctrl / Meta held (Alt+Left is the browser's own Back). */
export const navKey = e => !!e && !e.altKey && !e.ctrlKey && !e.metaKey;

// A click inside one of these is the terminal walking the reader somewhere, not the reader choosing a page: it never adds an entry.
const FOLLOW = '#mwBar, #mwBtn, [data-nav-follow]';

export function mountTabHistory(win = globalThis.window, doc = globalThis.document) {
  if (!win?.history?.pushState || win.__deskTabHistory) return false;
  win.__deskTabHistory = true;
  const H = win.history;
  let pushes = 0, pops = 0, open = null;
  const rawPush = H.pushState.bind(H), rawReplace = H.replaceState.bind(H);
  H.pushState = (...a) => { pushes++; return rawPush(...a); };
  win.addEventListener('popstate', () => { pops++; });
  const url = () => win.location.pathname + win.location.search + win.location.hash;
  const finish = () => {
    const g = open; open = null; if (!g) return;
    let act = 'none';
    try { act = commitAction({ beforeUrl: g.url, afterUrl: url(), beforePage: g.page, afterPage: pageNow(doc), pushed: pushes !== g.pushes || H.length !== g.len, traversed: pops !== g.pops }); } catch { act = 'none'; }
    if (act !== 'push') return;
    const after = url();
    try { rawReplace(g.state, '', g.url); rawPush(null, '', after); } catch { /* a sandboxed frame: the address stays as it is */ }
  };
  const start = e => {
    if (open || !e.isTrusted) return;
    if (e.type === 'keydown' && !navKey(e)) return;
    if (e.target?.closest?.(FOLLOW)) return;
    open = { url: url(), page: pageNow(doc), pushes, pops, len: H.length, state: H.state };
    win.setTimeout(finish, 0);
  };
  doc.addEventListener('click', start, true);
  doc.addEventListener('keydown', start, true);
  return true;
}

if (typeof document !== 'undefined' && !globalThis.__terminalFeelNoAutoStart) {
  try { mountTabHistory(window, document); } catch (e) { console.warn('tab history', e); }
}
