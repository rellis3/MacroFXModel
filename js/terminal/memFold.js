// js/terminal/memFold.js: a fold that remembers whether the reader left it open (wave 10, 2026-12-29).
//   memFold({ id, title, preview, body, open, cls })   HTML of one <details>. The closed line carries the title and a one-line answer (preview, HTML); `open` is only
//                                                      the first-visit default. The state is written on the reader's own click, so a fold drawn open is not a choice.
//   setPreview(id, html)                               fills the closed line of a fold whose figure arrives after it was drawn
// Because the state is read when the HTML is built, a panel that redraws itself comes back as it was left.
export const FOLD_KEY = 'desk.folds.v1';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function foldMap(store = globalThis.localStorage) { try { const m = JSON.parse(store?.getItem(FOLD_KEY) ?? '{}'); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; } catch { return {}; } }
export function foldIsOpen(id, dflt = false, store = globalThis.localStorage) { const m = foldMap(store); return id in m ? m[id] === 1 : dflt; }
export function rememberFold(id, open, store = globalThis.localStorage) { try { store?.setItem(FOLD_KEY, JSON.stringify({ ...foldMap(store), [id]: open ? 1 : 0 })); } catch { /* a private window */ } }
export function memFold({ id, title, preview = '', body = '', open = false, cls = '', attrs = '' }) {
  if (!body) return '';
  return `<details class="ct-acc mfold ${cls}" data-mf="${esc(id)}"${attrs ? ` ${attrs}` : ''}${foldIsOpen(id, open) ? ' open' : ''}><summary><b>${title}</b><span class="mf-pre" data-mf-pre="${esc(id)}">${preview}</span></summary><div class="ct-acc-body">${body}</div></details>`;
}
export function setPreview(id, html, doc = globalThis.document) { for (const e of doc?.querySelectorAll?.(`[data-mf-pre="${id}"]`) ?? []) if (e.innerHTML !== html) e.innerHTML = html; }
export const MF_CSS = '.mfold>summary>b{font:600 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--tx)}.mf-pre{font-size:12.5px;color:var(--tx2);font-weight:400;letter-spacing:0;text-transform:none;min-width:0;overflow-wrap:anywhere}.mf-pre:empty{display:none}.mfold>.ct-acc-body>.card:first-child{margin-top:0}details.ct-acc.mfold.mf-lite{border:0;background:none;box-shadow:none;padding:0;margin:0 0 10px}.mf-lite>summary{padding:2px 0;min-height:0}';
try { globalThis.deskMemFold = memFold; } catch { /* the page script draws its folds with this one */ }
if (typeof document !== 'undefined' && !globalThis.__deskMemFold) {
  globalThis.__deskMemFold = true;
  const st = document.createElement('style'); st.id = 'memFoldCss'; st.textContent = MF_CSS; document.head?.appendChild(st);
  document.addEventListener('click', e => { const s = e.target.closest?.('summary'), d = s?.parentElement; if (d?.dataset?.mf && !e.target.closest('a,button,select,input')) rememberFold(d.dataset.mf, !d.open); }, true);
}
