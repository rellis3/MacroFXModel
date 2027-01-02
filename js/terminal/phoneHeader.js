/**
 * js/terminal/phoneHeader.js: the phone header's More menu (2026-11-17). At 700px and under (js/terminal/phone-header.css) the header's right-hand controls live in a
 * sheet that the More button opens. The controls are not rebuilt: they keep their ids, data-surface attributes and listeners, so the feature loaders
 * (terminalFeel.js) and the access hiding keep working. The only DOM move is #cmdbtn (the command box, shown as a magnifier) and #asofchip (LIVE / PAST):
 * on a phone they sit in the bar next to More; above 700px they go back where they were in .tright.
 * DESKTOP (owner 2026-12-21: "when I scroll down, the thing that moves me between stuff disappears"; two rows of buttons, three of them saying LIVE): above 700px
 * (js/terminal/desk-header.css) the same sheet is the MENU. The bar keeps only what is used all day (#hdrpin: Morning, the command line, the risk tape, LIVE);
 * everything else (Layout, Panels, Alerts, Linked, Time machine, the live stamp, Book, Data, theme, Owner, Access, Research, Desk Office, Desk Run) is one click
 * away in the Menu, and the Menu button shows an amber or red dot when the Book or Data chip inside it is amber or red. The row that freed is given to the section
 * nav (#tabsMerged, js/terminal/tabGroups.js), moved INTO the sticky header, so Today / Markets / Macro ... are on screen wherever the page is scrolled.
 * Accessible: the More button carries aria-expanded and aria-controls, the sheet traps Tab, Esc closes it and returns focus to More, a tap outside closes it.
 */
export const PHONE_MQ = '(max-width: 700px)';
export const PINNED = ['mwBtn', 'cmdbtn', 'lvtape', 'asofchip'];   // desktop: these stay on the bar, in this order; the rest is in the Menu

export function mountPhoneHeader({ doc = document, win = window } = {}) {
  const top = doc.querySelector('header.top');
  const topin = top?.querySelector('.topin');
  const tright = topin?.querySelector('.tright');
  const more = doc.getElementById('hdrmore');
  if (!top || !topin || !tright || !more) return null;
  const cmd = doc.getElementById('cmdbtn');
  const chip = doc.getElementById('asofchip');
  const asofbtn = doc.getElementById('asofbtn');
  const mq = win.matchMedia ? win.matchMedia(PHONE_MQ) : null;
  let phone = false;
  const pin = doc.createElement('div'); pin.className = 'tpin'; pin.id = 'hdrpin';
  topin.insertBefore(pin, tright);
  const byId = id => doc.getElementById(id);
  // desktop: the pinned controls sit in #hdrpin (a control added later, like Morning, is picked up by the observer below)
  function pinDesktop() {
    const want = PINNED.map(byId).filter(Boolean);
    if (want.length === pin.children.length && want.every((e, i) => pin.children[i] === e)) return;
    for (const e of want) pin.appendChild(e);
  }
  // desktop: the section nav lives in the sticky header; on a phone (header not sticky) it goes back above the page
  function placeNav() {
    const nav = byId('tabsMerged'); if (!nav) return;
    if (!phone) { if (nav.parentElement !== top) top.insertBefore(nav, topin.nextSibling); }
    else if (nav.parentElement === top) { const home = byId('tabPills') ?? byId('tabs'); home?.parentNode.insertBefore(nav, home); }   // back beside the pills, inside #navPin, which a phone keeps at the top of the screen (tabGroups.js)
  }
  // the Menu button carries the worst colour of the status chips folded inside it
  function flag() {
    const cls = ['bookchip', 'dqchip'].map(id => byId(id)?.className ?? '');
    more.dataset.warn = cls.some(c => /\bdn\b/.test(c)) ? 'dn' : cls.some(c => /\bgold\b/.test(c)) ? 'gold' : '';
  }
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const visible = e => !e.hidden && !e.closest('[hidden]') && win.getComputedStyle(e).display !== 'none';
  const sheetItems = () => [...tright.querySelectorAll(FOCUSABLE)].filter(visible);
  const isOpen = () => top.classList.contains('hm-open');

  function setOpen(on, { focus = true } = {}) {
    on = !!on;
    top.classList.toggle('hm-open', on);
    more.setAttribute('aria-expanded', String(on));
    if (on && focus) { const first = sheetItems()[0]; if (first) first.focus(); }
  }

  function apply(isPhone) {
    if (isPhone === phone && more.dataset.ready) return;
    phone = isPhone;
    more.dataset.ready = '1';
    if (isPhone) {
      for (const id of PINNED) { const e = byId(id); if (e && e !== cmd && e !== chip && e.parentElement === pin) tright.insertBefore(e, tright.firstChild); }   // Morning and the tape go back in the sheet
      if (cmd && cmd.parentElement !== topin) topin.insertBefore(cmd, tright);
      if (chip && chip.parentElement !== topin) topin.insertBefore(chip, tright);
      if (cmd) { cmd.setAttribute('readonly', ''); cmd.setAttribute('inputmode', 'none'); }
    } else {
      setOpen(false, { focus: false });
      pinDesktop();
      if (cmd) { cmd.removeAttribute('readonly'); cmd.removeAttribute('inputmode'); }
    }
    placeNav();
  }

  more.addEventListener('click', () => setOpen(!isOpen()));
  doc.addEventListener('keydown', e => {
    if (!isOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); more.focus(); return; }
    if (e.key === 'Tab') {
      const items = [more, ...sheetItems()];
      if (!items.length) return;
      const i = items.indexOf(doc.activeElement);
      const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i === -1 || i === items.length - 1 ? 0 : i + 1);
      e.preventDefault();
      items[next].focus();
    }
  });
  doc.addEventListener('click', e => {
    if (!isOpen()) return;
    const t = e.target;
    if (more.contains(t)) return;
    if (!tright.contains(t)) { setOpen(false, { focus: false }); return; }
    // a button in the sheet (Alerts, Time machine, Linked...) opens its own panel: fold the sheet once that has run; the colour picker stays inside the sheet
    const b = t.closest?.('button, a[href]');
    if (b && b.id !== 'themebtn' && !b.closest('#themepop')) win.setTimeout(() => setOpen(false, { focus: false }), 120);
  });
  if (win.MutationObserver) {
    new win.MutationObserver(() => { if (!phone) pinDesktop(); }).observe(tright, { childList: true });
    for (const id of ['bookchip', 'dqchip']) { const e = byId(id); if (e) new win.MutationObserver(flag).observe(e, { attributes: true, attributeFilter: ['class'] }); }
  }
  flag();
  for (const ms of [0, 300, 1200, 3000]) win.setTimeout(() => { placeNav(); if (!phone) pinDesktop(); }, ms);   // the nav and Morning are built by other scripts
  if (mq) {
    const on = () => apply(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', on); else mq.addListener?.(on);
    apply(mq.matches);
  } else apply(false);
  return { isOpen, open: () => setOpen(true), close: () => setOpen(false), isPhone: () => phone };
}

if (typeof document !== 'undefined' && !globalThis.__DESK_TEST__) {
  try { mountPhoneHeader(); } catch (e) { console.warn('phone header', e); }
}
