/* The Research Library's colour theme picker: the desk terminal's themes (list generated into js/library/terminal-themes.js
   from js/terminal/themes.js), saved under the same key, so a pick carries between the desk, the Theory Lab and the library.
   The head script in library.html applies a saved pick before paint; this wires the menu. Classic script, no imports: the
   library's Theory Lab login can only reach /js/library/. */
(function () {
  'use strict';
  var KEY = window.TL_THEME_KEY || 'deskTheme';
  var CONSOLE_FONT = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap';
  var root = document.documentElement;
  function themes() { return window.TL_THEMES || [{ id: 'default', label: 'Deep navy' }, { id: 'daylight', label: 'Daylight' }]; }
  function byId(id) { var l = themes(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function cur() { var a = root.getAttribute('data-theme'); return a === 'light' ? 'daylight' : (byId(a) ? a : 'default'); }

  function apply(id, save) {
    var t = byId(id) || byId('default') || { id: 'default' };
    if (t.id === 'default') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t.id);
    var font = t.fontHref || (t.id === 'console' ? CONSOLE_FONT : '');
    if (font && !document.getElementById('themeFont')) {
      var l = document.createElement('link'); l.id = 'themeFont'; l.rel = 'stylesheet'; l.href = font; document.head.appendChild(l);
    }
    if (save) { try { localStorage.setItem(KEY, t.id); } catch (e) { /* private window: lasts for this page */ } }
    paint();
    try { window.dispatchEvent(new CustomEvent('themechange', { detail: { id: t.id } })); } catch (e) {}
  }

  var btn, pop;
  function paint() {
    if (!btn) return;
    var t = byId(cur()), label = t ? t.label : 'Theme';
    btn.querySelector('.lib-themename').textContent = label;
    btn.setAttribute('aria-label', 'Colour theme: ' + label + '. The same themes as the desk terminal.');
    Array.prototype.forEach.call(pop.querySelectorAll('.lib-topt'), function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-theme-id') === cur())); });
  }
  function build() {
    pop.innerHTML = '';
    var h = document.createElement('div'); h.className = 'tph'; h.textContent = 'Colour theme · same as the desk'; pop.appendChild(h);
    themes().forEach(function (t) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'lib-topt'; b.setAttribute('role', 'menuitemradio'); b.setAttribute('data-theme-id', t.id);
      var sw = document.createElement('span'); sw.className = 'sw'; sw.setAttribute('aria-hidden', 'true');
      (t.swatch || []).forEach(function (c) { var i = document.createElement('i'); i.style.background = c; sw.appendChild(i); });
      var tx = document.createElement('span');
      var n = document.createElement('span'); n.className = 'tn'; n.textContent = t.label;
      var d = document.createElement('span'); d.className = 'tt'; d.textContent = t.note || '';
      tx.appendChild(n); tx.appendChild(d); b.appendChild(sw); b.appendChild(tx); pop.appendChild(b);
    });
    paint();
  }
  function items() { return Array.prototype.slice.call(pop.querySelectorAll('.lib-topt')); }
  function open() {
    pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
    var l = items(), c = l.filter(function (b) { return b.getAttribute('aria-checked') === 'true'; })[0] || l[0]; if (c) c.focus();
  }
  function close(focusBtn) { if (pop.hidden) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (focusBtn) btn.focus(); }

  function init() {
    btn = document.getElementById('libThemeBtn'); pop = document.getElementById('libThemePop');
    if (!btn || !pop) return;
    build();
    btn.addEventListener('click', function () { if (pop.hidden) open(); else close(false); });
    pop.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.lib-topt'); if (b) { apply(b.getAttribute('data-theme-id'), true); close(true); } });
    pop.addEventListener('keydown', function (e) {
      var l = items(), i = l.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); l[(i - 1 + l.length) % l.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); l[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); l[l.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close(false);
    });
    document.addEventListener('click', function (e) { if (!pop.hidden && !pop.parentNode.contains(e.target)) close(false); });
    // another tab (the desk or the Lab) changed the theme: follow it
    window.addEventListener('storage', function (e) { if (e.key === KEY && e.newValue) apply(e.newValue, false); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
