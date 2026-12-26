// js/learnFrame.js: added by the server to a dashboard page when a learner (the shared education login) opens it from the Education Terminal.
// A link back to the hub, and links to pages the learner cannot open become plain text (they would bounce to the owner's login).
(function () {
  var me = document.currentScript, open = (me && me.dataset.open || '').split(' ').filter(Boolean);
  function ok(a) {
    var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { return false; }
    if (u.origin !== location.origin || u.pathname === location.pathname) return true;
    var p = /\.[a-z0-9]+$/i.test(u.pathname) || /\/$/.test(u.pathname) ? u.pathname : u.pathname + '.html';
    return open.some(function (o) { return o.slice(-1) === '/' ? p.indexOf(o) === 0 : p === o; });
  }
  function sweep() {
    document.querySelectorAll('a[href]').forEach(function (a) {
      if (a.id === 'learnBack' || ok(a)) return;
      a.removeAttribute('href'); a.removeAttribute('target'); a.style.cursor = 'default'; a.style.textDecoration = 'none';
    });
  }
  var b = document.createElement('a');
  b.id = 'learnBack'; b.href = '/education-terminal.html'; b.textContent = '← Education Terminal';
  b.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:2147483000;padding:11px 16px;border-radius:9px;background:#18203f;border:1px solid #3a4677;color:#eef0fb;font:600 14px Inter,system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 20px rgba(0,0,0,.4)';
  // A page with its own way back keeps it. A page with a top bar gets the link there: floating, it covered the play controls on The Morning, Live.
  var bar = document.querySelector('.hdr');
  if (bar) b.style.cssText = 'padding:7px 11px;border-radius:8px;background:#18203f;border:1px solid #3a4677;color:#eef0fb;font:600 13px Inter,system-ui,sans-serif;text-decoration:none;white-space:nowrap;pointer-events:auto';
  if (!document.querySelector('[data-hub-back]')) { if (bar) bar.insertBefore(b, bar.firstChild); else document.body.appendChild(b); }
  sweep();
  var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(sweep, 120); }).observe(document.body, { childList: true, subtree: true });
})();
