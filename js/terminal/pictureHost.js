// js/terminal/pictureHost.js: the one small DOM half behind the pictures that read a feed of their own: finds its box on the page, reads the feed once an hour while it is on screen, and
// redraws only when the picture has changed. A feed that does not answer leaves the box empty and is asked again after five minutes. Nothing is posted.
export function mountPicture({ sel, url, draw, css = '', id }) {
  if (typeof document === 'undefined') return null; const S = { d: null, at: 0, busy: false }, hosts = () => [...document.querySelectorAll(sel)].filter(h => h.parentElement?.offsetParent != null);
  const paint = () => { for (const h of hosts()) { let t = ''; try { t = S.d ? draw(S.d, h) : ''; } catch (e) { console.warn(id, e); } if (h.pic !== t || (t && !h.firstChild)) { const op = h.querySelector('details')?.open; h.innerHTML = t; h.pic = t; if (op) h.querySelector('details')?.setAttribute('open', ''); } } };
  const go = () => { if (document.hidden || !hosts().length) return; if (css && !document.getElementById(`${id}-css`)) { const s = document.createElement('style'); s.id = `${id}-css`; s.textContent = css; document.head.append(s); }
    if (S.d) paint(); if (S.busy || Date.now() - S.at < 36e5) return; S.busy = true; const again = () => { S.at = Date.now() - 55 * 6e4; }; S.at = Date.now();
    fetch(url, { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).then(j => { if (j && j.ok !== false) { S.d = j; paint(); } else again(); }).catch(again).finally(() => { S.busy = false; }); };
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; if (hosts().some(h => !h.firstChild)) go(); }, 250); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  addEventListener('marketlive', go); go(); return { go };
}
