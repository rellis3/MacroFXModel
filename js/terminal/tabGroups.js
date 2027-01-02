// js/terminal/tabGroups.js: the tidy navigation. The terminal had 23 tab buttons. This draws NINE nav buttons instead, and a row of "pills" under the one you are in for the tabs
// that were merged into it. Nothing is rebuilt: every original tab, section, renderer, #hash link and saved choice is untouched. The original #tabs strip stays in the page (hidden) and
// this bar drives it by clicking its buttons, so every other module that finds a tab by data-t keeps working. A tab switched off for a login (access rules) drops out of its group;
// a group with nothing left disappears. The pure grouping lives in tabGroupsCore.js.
import { GROUPS, VIEW_LABEL, groupOf, visibleGroups, pillsFor, pageOf, tabOf, viewOf } from './tabGroupsCore.js';
import './tabHistory.js';

const LS = 'deskTabGroupLast:v1';
const lsGet = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { return {}; } };
const lsPut = o => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) { /* private window */ } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Which nav button a key press asks for (0-based), or null when it is not a plain digit or the page is not listening for one. */
export function groupKeyIndex(e, doc) {
  if (!e || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented || !/^[0-9]$/.test(String(e.key))) return null;
  const t = e.target, tag = String(t?.tagName ?? '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || t?.isContentEditable) return null;
  const open = sel => { const el = doc.querySelector?.(sel); return !!el && !el.hidden; };
  if (open('#jarvis') || open('#cmdk-back') || open('#modal')) return null;
  return e.key === '0' ? 9 : +e.key - 1;
}

export function mountTabGroups(doc = document) {
  const orig = doc.getElementById('tabs');
  if (!orig || doc.getElementById('tabsMerged')) return false;
  const btnOf = t => orig.querySelector(`[data-t="${t}"]`);
  // a page is off when its tab is off for this login; the calls page also needs the Overview's sections (an owner preview): without them it has nowhere to open
  const offFor = p => { const b = btnOf(tabOf(p)); if (!b || doc.defaultView.getComputedStyle(b).display === 'none') return true; return p === 'overview@desk' && !doc.defaultView.deskOverviewSections; };
  const label = t => VIEW_LABEL[t] ?? (btnOf(t)?.textContent ?? t).trim();
  const title = t => (viewOf(t) ? '' : btnOf(t)?.getAttribute('title') ?? '');

  const style = doc.createElement('style'); style.id = 'tabGroupsStyle';
  style.textContent = '#tabs{display:none!important}#tabsMerged .tabquiet{margin-left:auto;opacity:.7;font-size:10px}#msubs{display:none!important}.tabpills{margin:-8px 0 14px;background:transparent;border:0;padding:0;gap:6px}.tabpills button{border:1px solid var(--line);padding:5px 11px;font-size:10.5px}.tabpills[hidden]{display:none!important}@media(max-width:700px){:is(#tabsMerged,#tabPills)[data-more="r"]{-webkit-mask-image:linear-gradient(90deg,black 82%,transparent);mask-image:linear-gradient(90deg,black 82%,transparent)}:is(#tabsMerged,#tabPills)[data-more="l"]{-webkit-mask-image:linear-gradient(270deg,black 82%,transparent);mask-image:linear-gradient(270deg,black 82%,transparent)}:is(#tabsMerged,#tabPills)[data-more="lr"]{-webkit-mask-image:linear-gradient(90deg,transparent,black 16%,black 84%,transparent);mask-image:linear-gradient(90deg,transparent,black 16%,black 84%,transparent)}'
    // PHONE (owner, 1 Jan 2027: the page buttons were missing on a phone screenshot of Assets). The phone header scrolls away, and until now the two rows went with it, so nothing said where you
    // were or let you move once the page was scrolled. Both rows now stay at the top of the screen on a phone; the pills sit on a bar of the page colour so the page does not show through them.
    + '#navPin{display:contents}@media(max-width:700px){#navPin{display:block;position:sticky;top:0;z-index:20;margin:0 -16px 10px;padding:6px 16px 6px;background:var(--bg);border-bottom:1px solid var(--line)}#navPin #tabsMerged{margin:0 0 6px}#navPin .tabpills{margin:0}#navPin:has(.tabpills[hidden]) #tabsMerged{margin:0}}}';
  doc.head.appendChild(style);
  const nav = doc.createElement('nav'); nav.className = 'tabs'; nav.id = 'tabsMerged'; nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-label', 'Terminal sections');
  const pills = doc.createElement('div'); pills.className = 'tabs tabpills'; pills.id = 'tabPills'; pills.setAttribute('role', 'tablist'); pills.setAttribute('aria-label', 'Pages in this section'); pills.hidden = true;
  // one wrapper for the two rows, so a phone can pin them together (display:contents above 700px: the desktop layout is as it was, and the header still takes the nav out of it)
  const pin = doc.createElement('div'); pin.id = 'navPin'; orig.parentNode.insertBefore(pin, orig); pin.appendChild(nav); pin.appendChild(pills);
  const link = orig.querySelector('a.tablink');

  // the open VIEW of a tab that has views: the Macro tab's section, the Overview's section
  const viewNow = tab => (tab === 'macro' ? doc.querySelector('#msubs [data-msub][aria-selected="true"]')?.getAttribute('data-msub') ?? null
    : tab === 'overview' ? doc.getElementById('overview')?.dataset?.ovsSub ?? null : null);
  const curTab = () => orig.querySelector('[aria-selected="true"]')?.getAttribute('data-t') ?? null;
  const current = () => { const t = curTab(); return pageOf(t, viewNow(t)); };
  const go = p => {
    const t = tabOf(p), v = viewOf(p), b = btnOf(t), win = doc.defaultView;
    if (b && b.getAttribute('aria-selected') !== 'true') b.click();
    try {
      if (t === 'macro' && v) win.setMacroSub?.(v);
      else if (t === 'overview') win.deskOverviewSections?.show?.(v ?? (viewNow('overview') === 'desk' || !viewNow('overview') ? 'today' : viewNow('overview')));
    } catch (e) { console.warn('tab view', e); }
    refresh();
  };

  function refresh() {
    const cur = current(), gid = groupOf(cur), off = new Set(GROUPS.flatMap(g => g.tabs).filter(offFor)), vis = visibleGroups(off);
    nav.innerHTML = vis.map(g => `<button type="button" role="tab" data-g="${esc(g.id)}"${g.quiet ? ' class="tabquiet"' : ''} aria-selected="${g.id === gid}"${g.tabs.length === 1 && title(g.tabs[0]) ? ` title="${esc(title(g.tabs[0]))}"` : ''}>${esc(g.label)}</button>`).join('');
    if (link && !nav.querySelector('a.tablink')) nav.appendChild(link.cloneNode(true));
    const ps = pillsFor(gid, off);
    pills.hidden = ps.length < 2;
    pills.innerHTML = ps.length < 2 ? '' : ps.map(t => `<button type="button" role="tab" data-p="${esc(t)}" aria-selected="${t === cur}"${title(t) ? ` title="${esc(title(t))}"` : ''}>${esc(label(t))}</button>`).join('');
    // on a phone the row scrolls sideways: bring the open section into it, and let the edge fade say there is more
    for (const row of [nav, pills]) { const o = row.querySelector('[aria-selected="true"]'); if (o && row.scrollWidth > row.clientWidth + 4) row.scrollLeft = Math.max(0, o.offsetLeft - row.offsetLeft - (row.clientWidth - o.offsetWidth) / 2); }
    edge();
  }
  // the fade at an edge says more buttons lie that way: on the section row and, since 1 Jan 2027, on the page row too (Pair, Chart and Monitor could sit off the left edge unseen)
  const edge = () => { for (const row of [nav, pills]) { const more = row.scrollWidth - row.clientWidth; row.dataset.more = more <= 4 ? '' : row.scrollLeft < 4 ? 'r' : row.scrollLeft > more - 4 ? 'l' : 'lr'; } };
  nav.addEventListener('scroll', edge, { passive: true }); pills.addEventListener('scroll', edge, { passive: true });
  nav.addEventListener('click', e => {
    const b = e.target.closest('button[data-g]'); if (!b) return;
    const g = GROUPS.find(x => x.id === b.dataset.g), off = new Set(GROUPS.flatMap(x => x.tabs).filter(offFor)), ok = pillsFor(g.id, off);
    const last = lsGet()[g.id], t = ok.includes(last) ? last : ok[0]; if (t) go(t);
  });
  pills.addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (b) go(b.dataset.p); });
  // HOVER MENU (2026-12-21): with the nav in the sticky header, resting the pointer on a section lists its pages, so any page is one move away from anywhere on
  // the page without a second sticky row. Mouse only (a touch screen has no hover); the pills under the header stay as they were.
  const menu = doc.createElement('div'); menu.className = 'tabmenu'; menu.id = 'tabMenu'; menu.setAttribute('role', 'menu'); menu.hidden = true; doc.body.appendChild(menu);
  let hideT = 0; const win = doc.defaultView;
  const hideMenu = () => { menu.hidden = true; }, hideSoon = () => { win.clearTimeout(hideT); hideT = win.setTimeout(hideMenu, 220); };
  nav.addEventListener('mouseover', e => {
    const b = e.target.closest?.('button[data-g]'); if (!b) return;
    win.clearTimeout(hideT);
    const off = new Set(GROUPS.flatMap(x => x.tabs).filter(offFor)), ps = pillsFor(b.dataset.g, off), cur = current();
    if (ps.length < 2) { hideMenu(); return; }
    menu.innerHTML = ps.map(t => `<button type="button" role="menuitem" data-p="${esc(t)}" aria-selected="${t === cur}">${esc(label(t))}</button>`).join('');
    const r = b.getBoundingClientRect(); menu.hidden = false;
    menu.style.top = `${Math.round(r.bottom + 4)}px`; menu.style.left = `${Math.round(Math.max(8, Math.min(r.left, win.innerWidth - menu.offsetWidth - 8)))}px`;
  });
  nav.addEventListener('mouseleave', hideSoon); menu.addEventListener('mouseleave', hideSoon); menu.addEventListener('mouseenter', () => win.clearTimeout(hideT));
  menu.addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (b) { go(b.dataset.p); hideMenu(); } });
  win.addEventListener('scroll', hideMenu, { passive: true });
  // NUMBER KEYS (2026-12-20): 1 to 9 open the first nine nav buttons, 0 the tenth, in the order they are drawn. Never while typing, with a modifier held, or while a
  // window that owns the keyboard is open (the command line, a modal, the full-screen H.E.L.I.X. view, which uses the same keys for its own sections).
  doc.addEventListener('keydown', e => {
    const n = groupKeyIndex(e, doc); if (n == null) return;
    const b = nav.querySelectorAll('button[data-g]')[n]; if (!b) return;
    e.preventDefault(); b.click();
  });
  const remember = () => { const g = groupOf(current()); if (g) { const m = lsGet(); if (m[g] !== current()) { m[g] = current(); lsPut(m); } } refresh(); };
  // a view changed inside its tab (the Macro section pills, an #overview/... address): the nav follows
  doc.defaultView.addEventListener('ovsection', () => setTimeout(remember, 0));
  doc.defaultView.addEventListener('macrosub', () => setTimeout(remember, 0));
  new MutationObserver(remember)
    .observe(orig, { attributes: true, attributeFilter: ['aria-selected'], subtree: true });
  refresh();
  for (const ms of [400, 1500, 4000]) setTimeout(refresh, ms);       // the access rules arrive after the page: drop what this login may not see
  doc.defaultView.addEventListener('deskaccess', () => setTimeout(refresh, 50));
  return true;
}

if (typeof document !== 'undefined' && !globalThis.__terminalFeelNoAutoStart) {
  const go = () => { try { mountTabGroups(document); } catch (e) { console.warn('tab groups', e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
}
