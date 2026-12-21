// js/terminal/panelGuides.js: the PANEL GUIDES (widget.panelguides, preview). Under each panel of the Morning walk screen: one "So what" line and a
// "How to read it" link to the Theory Lab lesson for it. The words and the two built lines (stress flags, the next release) are panelGuidesCore.js (pure, tested).
//
// The terminal redraws its panels by replacing their HTML, so a strip is put back whenever its panel is redrawn: one observer on the page body, debounced, that only
// adds a strip that is missing or changes a line whose text has changed. The strip goes at the foot of the panel's own card, so no grid gains an extra cell, and it
// travels with the panel into a Workspace tile. It adds no data and moves nothing.
import { GUIDES, GUIDED, soLine } from './panelGuidesCore.js';
import { ownerLink } from './links.js';   // the lesson pages are outside the desk zone: only the owner gets the link (links.test.mjs holds this)

const on = id => (globalThis.deskSurfaceOn ? globalThis.deskSurfaceOn(id) === true : false);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CSS = `
.pg-strip{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;margin:12px 0 0;padding:9px 0 0;border-top:1px dashed var(--line2);font-size:12.5px;line-height:1.5;color:var(--tx2)}
.pg-strip b{font:600 10px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--gold);margin-right:8px}
.pg-strip span{flex:1;min-width:240px}
.pg-strip a{font:600 10.5px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--pur2);text-decoration:none;white-space:nowrap}
.pg-strip a:hover{text-decoration:underline}
`;

export function mountPanelGuides({ doc = document, win = window } = {}) {
  if (!on('widget.panelguides') || doc.getElementById('panelGuidesStyle')) return false;
  const style = doc.createElement('style'); style.id = 'panelGuidesStyle'; style.textContent = CSS; doc.head.appendChild(style);
  const ctx = () => ({ riskFlags: win.deskRiskFlags?.() ?? null, retired: k => !!win.riskFlagRetired?.(k), events: win.deskEvents?.() ?? null, now: Date.now() });
  /** The card to put the strip in: the surface's own node, or its first child when the surface is a display:contents wrapper. */
  // A surface is usually a wrapper with no box of its own (class "sfc", or display:contents) around the panel's card. The strip goes in the CARD, and only while the
  // panel is on screen: a wrapper that is hidden reads display:none, and a strip put on it then would sit outside the card once it is shown (seen 2026-12-21).
  const CARD = /^(DIV|SECTION|ARTICLE|DETAILS)$/;
  const cardOf = el => {
    const d = win.getComputedStyle(el).display; if (d === 'none' || !el.getClientRects().length && d !== 'contents') return null;
    const t = el.classList.contains('sfc') || d === 'contents' ? el.firstElementChild : el;
    return t && CARD.test(t.tagName) && !t.classList.contains('pg-strip') && t.getClientRects().length ? t : null;      // an empty-state paragraph is not a card: nothing to explain
  };
  function ensure() {
    const c = ctx();
    for (const id of GUIDED) {
      const g = GUIDES[id], line = soLine(id, c);
      for (const el of doc.querySelectorAll(`[data-surface="${id}"]`)) {
        if (el.closest('#tabs, #hdrsheet, #mwBar') || el.parentElement?.closest(`[data-surface="${id}"]`)) continue;      // a surface drawn inside itself (wrapper and card) gets one strip, on the outer
        const card = cardOf(el); if (!card || !card.textContent.trim()) continue;
        let s = card.querySelector(':scope > .pg-strip');
        if (!s) { card.insertAdjacentHTML('beforeend', `<div class="pg-strip" data-surface="widget.panelguides"><span><b>So what</b><i style="font-style:normal"></i></span>${ownerLink(g.lesson, 'How to read it ↗', { target: '_blank', hide: true, attrs: `title="${esc(`Lesson: ${g.lessonName}`)}"` })}</div>`); s = card.querySelector(':scope > .pg-strip'); if (!s) continue; }
        const i = s.querySelector('i'); if (i.textContent !== line) i.textContent = line;
      }
    }
  }
  let t = 0, busy = false;
  const kick = () => { if (busy) return; win.clearTimeout(t); t = win.setTimeout(() => { busy = true; try { ensure(); } catch (e) { console.warn('panel guides', e); } win.setTimeout(() => { busy = false; }, 0); }, 350); };
  new win.MutationObserver(kick).observe(doc.querySelector('main') ?? doc.body, { childList: true, subtree: true });
  win.setInterval(kick, 60_000);      // the next-release line counts down
  kick();
  win.deskPanelGuides = { refresh: () => { ensure(); return true; } };
  return true;
}

if (typeof document !== 'undefined' && !globalThis.__terminalFeelNoAutoStart) {
  const go = () => { try { mountPanelGuides(); } catch (e) { console.warn('panel guides', e); } };
  if (globalThis.deskAccessState) go(); else addEventListener('deskaccess', go, { once: true });
}
