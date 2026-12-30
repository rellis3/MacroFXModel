// js/terminal/linkedChip.js: THE ONE CHIP THAT SAYS WHICH MARKET IS LINKED (site map section 6, row 9; approved change 5, owner 2026-12-30: a market pressed on Today
// or Currencies sets the market on Pair, Chart, the Calendar's filter and Options). The owner's rule of 10 Nov 2026 is one market selector per tab ("I was looking at
// something which I thought was gold"); the link's risk is the reverse, a tab changing market without a press on that tab. So the frame says it in plain words on every
// tab: "Linked market: EUR/USD", with a press that opens that market's page and a small button that clears it.
// It reads and writes the terminal's one shared selection (js/terminal/selectionCore.js, window.deskSelection); it holds no market of its own and changes no number.
// Where it sits: beside the page pills on a wide screen (free space, no extra row); otherwise in the thin row above the content, beside the World stress line.
import { instLabel } from './commandCore.js';
import { ccyLegs } from './selectionCore.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** "EUR/USD", "Gold", "Nasdaq 100": the market in the words the rest of the terminal uses. */
export const marketName = inst => { try { return instLabel(inst) || inst; } catch { return inst; } };
/**
 * The chip's markup. sel: { linked, inst } (null: this page has no shared selection, so nothing is drawn).
 *   linked, a market held   "Linked market: EUR/USD" (press: open its page) and "clear"
 *   linked, nothing held    nothing: no tab can have been moved
 *   link off                one quiet chip that says each tab keeps its own market; a press links them again
 */
export function chipHtml(sel) {
  if (!sel) return '';
  if (!sel.linked) return `<button type="button" class="chip lkm-off" data-lkm="on" aria-pressed="false" title="The market link is off: each tab keeps the market picked on it. Press to link them again, so a market pressed on Today or Currencies is the one Pair, Chart, the Calendar's filter and Options open on.">market link off</button>`;
  if (!sel.inst) return '';
  const name = marketName(sel.inst), legs = ccyLegs(sel.inst);
  const where = `Pair, Chart${legs.length ? ", the Calendar's filter (" + legs.join(' and ') + ')' : ''} and Options open on ${name}, because it was the last market pressed. Each tab still has its own selector: picking another market there moves the link with it.`;
  return `<span class="lkm-in"><button type="button" class="chip lkm-go" data-lkm="open" title="${E(where)} Press to open ${E(name)} on the Pair page.">Linked market: <b>${E(name)}</b></button><button type="button" class="chip lkm-x" data-lkm="clear" aria-label="${E(`Clear the linked market (${name})`)}" title="Clear: no market is linked until you press one again. Every tab keeps the market it shows now.">clear \u00d7</button></span>`;
}
export const CSS = `
#lkm { display: inline-block; vertical-align: top; margin: 7px 8px 10px 0; }
#lkm:empty { display: none; }
#lkm .lkm-in { display: inline-flex; align-items: stretch; }
#lkm .chip { cursor: pointer; font-family: var(--mono); font-size: 10.5px; letter-spacing: .06em; padding: 4px 10px; background: var(--bg1); color: var(--tx2); border: 1px solid var(--line2); }
#lkm .lkm-go { border-radius: 999px 0 0 999px; border-color: rgba(var(--purrgb), .55); } #lkm .lkm-go b { color: var(--tx); }
#lkm .lkm-x { border-radius: 0 999px 999px 0; border-left: 0; color: var(--tx3); border-color: rgba(var(--purrgb), .55); }
#lkm .lkm-off { border-style: dashed; color: var(--tx3); background: transparent; }
#lkm .chip:hover { color: var(--tx); border-color: var(--pur2); } #lkm .chip:focus-visible { outline: 2px solid var(--pur2); outline-offset: 2px; }
@media (min-width: 1280px) { #tabPills:not([hidden]) + #lkm { float: right; margin: -39px 0 0 0; position: relative; z-index: 1; } }
`;

export function mountLinkedChip({ doc = document, win = window } = {}) {
  if (doc.getElementById('lkm')) return false;
  const pills = doc.getElementById('tabPills') ?? doc.getElementById('tabs'); if (!pills?.parentNode) return false;
  if (!doc.getElementById('linkedChipCss')) { const st = doc.createElement('style'); st.id = 'linkedChipCss'; st.textContent = CSS; doc.head.appendChild(st); }
  const box = doc.createElement('div'); box.id = 'lkm'; box.setAttribute('data-surface', 'widget.linked'); box.setAttribute('aria-live', 'polite');
  pills.parentNode.insertBefore(box, pills.nextSibling);
  let subbed = null;
  const paint = () => {
    const s = win.deskSelection ?? null;
    if (s && s !== subbed) { subbed = s; try { s.subscribe(paint); } catch { /* the chip still paints on the next tab change */ } }
    // beside the page pills: the nav bar is built after this file runs, so the chip takes its place next to the pills once they exist
    const tp = doc.getElementById('tabPills'); if (tp && box.previousElementSibling !== tp) tp.parentNode.insertBefore(box, tp.nextSibling);
    const h = chipHtml(s ? { linked: !!s.linked?.(), inst: s.get?.()?.inst ?? null } : null);
    if (box.innerHTML !== h) box.innerHTML = h;
  };
  box.addEventListener('click', e => {
    const b = e.target.closest?.('[data-lkm]'), s = win.deskSelection; if (!b || !s) return;
    if (b.dataset.lkm === 'clear') s.unset?.(['inst'], 'chip');
    else if (b.dataset.lkm === 'on') s.setLinked(true, 'chip');
    else if (b.dataset.lkm === 'open') win.openPairPage?.(s.get().inst);
    paint();
  });
  // the shared selection is a preview feature that mounts after this file: paint when it arrives and on every tab change
  win.addEventListener('deskaccess', () => win.setTimeout(paint, 400)); win.addEventListener('terminalmodule', paint);
  doc.addEventListener('click', e => { if (e.target.closest?.('#tabs button, #tabsMerged button, #tabPills button')) win.setTimeout(paint, 0); });
  let n = 0; const wait = () => { paint(); if (!win.deskSelection && ++n < 40) win.setTimeout(wait, 500); }; wait();
  win.deskLinkedChip = { paint };
  return true;
}
if (typeof document !== 'undefined' && !globalThis.__terminalFeelNoAutoStart) {
  const go = () => { try { if (!mountLinkedChip()) setTimeout(() => { try { mountLinkedChip(); } catch { /* no nav on this page */ } }, 1500); } catch (e) { console.warn('linked chip', e); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
}
