// js/terminal/macroLeadView.js: the thin DOM half of the Macro tab's three leads (site map 2.14 to 2.16, 2026-12-30). The words and the tables are built in
// js/terminal/macroLeadCore.js from feeds the page already holds; this file does four small things and posts nothing:
//   1. the hand-off buttons and rows ([data-mxl-go]): a currency opens Currencies on it, a market opens Pair on it, the rest open a tab
//   2. the size-of-day table: it reads the page's one set of QLIKE lines (globalThis.deskQlike) and the live layer, and redraws when either changes
//   3. "World economies", which arrived from Markets > Insight (approved change 3): the same tiles, drawn inside the Economy lead; read once and kept ten minutes
//   4. "Bank credit by quarter", which arrived from Insight too: mounted inside its fold on Credit & liquidity the first time the fold is opened
import * as ML from './macroLeadCore.js';
import { lastDay } from './shutDay.js';
import { headlineWords } from './plumbingView.js';   // the one home of the credit, liquidity and US growth words

if (typeof document !== 'undefined') {
  const getJson = async url => { try { const r = await fetch(url, { credentials: 'same-origin' }); return r.ok ? await r.json() : null; } catch { return null; } };
  const css = () => { if (!document.getElementById('inCss')) { const l = document.createElement('link'); l.id = 'inCss'; l.rel = 'stylesheet'; l.href = 'js/terminal/insight.css'; document.head.appendChild(l); } };
  const tabBtn = go => (go.startsWith('g:') ? document.querySelector(`#tabsMerged button[data-g="${go.slice(2)}"]`) : document.querySelector(`#tabs [data-t="${go.slice(2)}"]`));
  const go = g => {
    if (!g) return;
    if (g === 'ccy') return void globalThis.openCurrency?.();
    if (g.startsWith('ccy:')) return void globalThis.openCurrency?.(g.slice(4));
    if (g.startsWith('ccyblock:')) return void globalThis.openCurrency?.(null, { block: g.slice(9) });
    if (g === 'pair') return void document.querySelector('#tabs [data-t="pair"]')?.click();
    if (g.startsWith('pair:')) return void globalThis.openPairPage?.(g.slice(5));
    if (g.startsWith('opt:')) { document.querySelector('#tabs [data-t="options"]')?.click(); let n = 0; const t = setInterval(() => { const b = document.querySelector(`[data-optsec="${g.slice(4)}"]`); if (b?.getAttribute('aria-selected') === 'true' || ++n > 40) return clearInterval(t); b?.click(); }, 250); return; }
    if (g.startsWith('rec:')) return void globalThis.deskRecordBoard?.open?.(g.slice(4));
    if (g.startsWith('m:')) return void globalThis.openMacroBoard?.(g.slice(2));
    tabBtn(g)?.click();
  };
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-mxl-go]'); if (!b || !b.closest('#macro, #insight')) return; e.preventDefault(); go(b.dataset.mxlGo); });
  document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const b = e.target.closest?.('tr[data-mxl-go]'); if (b) go(b.dataset.mxlGo); });

  // ── the size of a day ──
  const S = { range: [] };
  const sizeHtml = range => {
    if (Array.isArray(range)) S.range = range;
    const q = globalThis.deskQlike, board = q?.board?.() ?? null;
    if (!board) { q?.load?.().then(b => { if (b) paintSize(); }); return ''; }
    return ML.sizeTableHtml(ML.sizeRows({ range: S.range, board, live: globalThis.liveLayer?.payload?.()?.markets ?? {} }), { session: board.session, day: lastDay(globalThis.liveLayer?.payload?.()) });
  };
  const paintSize = () => { for (const h of document.querySelectorAll('#macro [data-mxl-size]')) { const t = sizeHtml(); if (t && h.innerHTML !== t) h.innerHTML = t; } };
  let sizeT = 0;
  const later = () => { clearTimeout(sizeT); sizeT = setTimeout(paintSize, 400); };
  addEventListener('qlikeday', later); addEventListener('marketlive', later);

  // ── World economies (from Insight) ──
  const W = { html: '', at: 0, busy: false };
  const paintWorld = () => { for (const h of document.querySelectorAll('#macro [data-mxl-world]')) if (W.html && h.dataset.at !== String(W.at)) { h.innerHTML = W.html; h.dataset.at = String(W.at); } };
  const world = () => {
    paintWorld();
    if (W.busy || (W.html && Date.now() - W.at < 600_000) || !document.querySelector('#macro [data-mxl-world]')) return;
    W.busy = true; css();
    import('./economiesView.js').then(m => { const box = document.createElement('div'); m.mountEconomies(box, { fetchJson: getJson });
      const done = () => { if (/in-tiles|in-empty">No/.test(box.innerHTML)) { W.html = box.innerHTML; W.at = Date.now(); W.busy = false; paintWorld(); return true; } return false; };
      let n = 0; const t = setInterval(() => { if (done() || ++n > 120) { clearInterval(t); W.busy = false; } }, 500); }).catch(() => { W.busy = false; });
  };

  // ── Bank credit by quarter (from Insight): mounted when its fold is first opened ──
  const bis = root => { for (const h of root.querySelectorAll('[data-mxl-bis]')) { const d = h.closest('details'); if (h.dataset.on || (d && !d.open)) continue; h.dataset.on = '1'; css(); import('./bisView.js').then(m => m.mountBis(h, { fetchJson: getJson })).catch(() => { delete h.dataset.on; }); } };
  document.addEventListener('toggle', e => { const d = e.target; if (d?.matches?.('#macro details') && d.open && d.querySelector('[data-mxl-bis]')) bis(d); }, true);

  /** Called by the page after it paints a Macro section. */
  const mount = (root = document.getElementById('macro')) => { if (!root) return; try { world(); paintSize(); bis(root); } catch (e) { console.warn('macro lead', e); } };
  globalThis.macroLead = { ...ML, headlineWords, sizeHtml, mount, go };
}
