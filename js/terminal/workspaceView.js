// js/terminal/workspaceView.js: the DOM half of the Workspace tab (the layout rules are workspaceCore.js, the actions and memory workspaceState.js).
//
// A tile shows one of the terminal's own panels. While the Workspace tab is open each tile ADOPTS the live panel (the real element, so its charts and
// buttons keep working) from the tab it normally lives on, and when you leave the tab every panel goes back to where it was. If a panel's own tab has
// not drawn it yet (Macro boards are built when their section is first opened) the tile says so and offers "Load it", which visits that tab once.
// When a tab redraws a panel (a refresh), the tile picks up the new copy. Drag a tile by its title bar, resize by its corner; arrow keys move a focused
// title bar, Shift + arrows resize it. On a phone the tiles stack and cannot be dragged.
//
// A PREVIEW feature (registry id tab.workspace): js/terminal/terminalFeel.js only loads this file when the session may see that surface.
import { PANELS, COLS, snap, homeSection, moveTile, resizeTile, tileLabel, STARTERS, packedTops } from './workspaceCore.js';
import { createWorkspaceState } from './workspaceState.js';
import { createAdopter } from './panelAdopter.js';

export const ROW = 44;               // px per grid row
export const GROW = 1.7;             // a panel this much taller than its frame is still shown whole
export const PARK_MS = 15 * 60e3;     // a parked copy older than this is drawn again on the next visit
export const NARROW = 720;           // below this width the tiles stack
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const label = id => tileLabel(id);
// where a tile's panel lives, in the menu's words: a tile whose panel prints its own title carries this instead of a second, different title (site review C10-169)
const HOME = { Overview: 'from Today', 'Terminal features (preview)': 'from the terminal', 'Terminal features': 'from Macro', 'Deep dive': 'from the market pages', Pair: 'from the market pages', History: 'from Record', Analytics: 'from Record', Changed: 'from Today' }, RECORD = /^panel\.ov\.(?:book|booktape|bookintel|exposure|record|week|playbooks|riskwarn|sizesignals)$/;
const homeWord = id => { if (RECORD.test(id)) return 'from Record, Calls'; const g = PANELS instanceof Map ? PANELS.get(id)?.group : new Map(PANELS).get(id)?.group; return HOME[g] ?? (g ? `from ${g}` : ''); };
const on = (win, id) => win.deskSurfaceOn?.(id) !== false;

/** The real network half: the shared list on the server. */
export function httpApi(win = window) {
  const call = async (method, body) => {
    const r = await win.fetch('/api/desk-workspaces', { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
    let j = null; try { j = await r.json(); } catch { /* not JSON */ }
    return j ?? { ok: false, error: `The server answered ${r.status}.` };
  };
  return { list: () => call('GET'), post: b => call('POST', b) };
}
const localStore = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export function mountWorkspace({ doc = document, win = window, api = httpApi(win), store = localStore(), ask = (m, d) => win.prompt(m, d), sure = m => win.confirm(m) } = {}) {
  const sec = doc.getElementById('workspace');
  if (!sec || sec.dataset.mounted) return null;
  sec.dataset.mounted = '1';
  const state = createWorkspaceState({ api, store, known: id => PANELS.has(id) && on(win, id) });
  sec.innerHTML = `<div class="ws-bar" role="toolbar" aria-label="Workspace">
<label class="ws-l" for="ws-pick">Workspace</label><select id="ws-pick"></select>
<button type="button" class="btn" data-ws="save">Save</button><button type="button" class="btn" data-ws="saveas">Save as…</button><button type="button" class="btn" data-ws="rename">Rename</button><button type="button" class="btn" data-ws="delete">Delete</button>
<span class="ws-sep"></span>
<label class="ws-l" for="ws-add">Add a panel</label><input id="ws-find" type="search" placeholder="Find a panel" aria-label="Find a panel by name" style="width:130px"><select id="ws-add"></select>
<span class="ws-sep"></span>
<button type="button" class="btn" data-ws="export">Export file</button><button type="button" class="btn" data-ws="import">Import file</button><input id="ws-file" type="file" accept=".json,application/json" hidden>
</div><div id="ws-note" class="ws-note" role="status" aria-live="polite"></div><div id="ws-grid" class="ws-grid"></div>`;
  const $ = s => sec.querySelector(s);
  const grid = $('#ws-grid'), pick = $('#ws-pick'), add = $('#ws-add'), noteEl = $('#ws-note');
  const adopter = createAdopter({ doc, homeOf: homeSection });
  const tileEls = new Map();    // id -> tile element
  const full = new Set();       // tiles the reader asked to see whole
  let open = false, obs = null, flash = '', preview = null;
  const narrow = () => (win.innerWidth ?? 1200) < NARROW;
  const tiles = () => preview ?? state.current.tiles;

  // ── drawing ──
  function drawBar() {
    const cur = state.current;
    pick.innerHTML = `<optgroup label="Built in">${state.allNames().slice(0, STARTERS.length).map(n => `<option value="${esc(n)}"${n === cur.name && cur.source === 'starter' ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`
      + (state.saved.length ? `<optgroup label="Saved by the desk">${state.saved.map(l => `<option value="${esc(l.name)}"${l.name === cur.name && cur.source === 'saved' ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</optgroup>` : '')
      + (cur.source === 'new' ? `<optgroup label="Open now"><option value="" selected>${esc(cur.name)} (not saved)</option></optgroup>` : '');
    const used = new Set(state.current.tiles.map(t => t.id)), groups = new Map();
    for (const [id, row] of PANELS) if (!used.has(id) && on(win, id)) { if (!groups.has(row.group)) groups.set(row.group, []); groups.get(row.group).push([id, row]); }
    // the search box narrows the list by a panel's name or its page; the pages stay as the list's headings
    const q = ($('#ws-find')?.value ?? '').trim().toLowerCase(); if (q) for (const [g, rows] of [...groups]) { const k = rows.filter(([id]) => `${g} ${label(id)}`.toLowerCase().includes(q)); if (k.length) groups.set(g, k); else groups.delete(g); }
    const found = [...groups.values()].reduce((a, r) => a + r.length, 0);
    add.innerHTML = `<option value="">${q ? (found ? `${found} found…` : 'None found') : 'Choose…'}</option>${[...groups].map(([g, rows]) => `<optgroup label="${esc(g)}">${rows.map(([id, row]) => `<option value="${esc(id)}">${esc(label(id))}</option>`).join('')}</optgroup>`).join('')}`;
    sec.querySelector('[data-ws="delete"]').disabled = cur.source !== 'saved';
    sec.querySelector('[data-ws="rename"]').disabled = cur.source !== 'saved';
    noteEl.textContent = flash || state.note || (state.dirty ? 'Unsaved changes. Save keeps them for the whole desk.' : '');
  }
  // the box is drawn only as tall as its panel needs, up to the tile's size: a short panel in a tall tile left an empty bordered box (review 2026-11-27).
  // The layout keeps the tile's size (nothing below moves); only the frame shrinks.
  function fit(el, t) {
    const hd = el.querySelector('.ws-head'), bd = el.querySelector('.ws-body'), kid = bd?.firstElementChild;
    if (!hd || !bd || !kid || !open) return t.h * ROW;
    const nm = hd.querySelector('b'), own = [...bd.querySelectorAll('.ch .lbl, .sec h2, .ch h2, .ch h3, .card > .lbl, .hhead h2, summary')].some(x => x.textContent.trim() && !x.closest('.ws-miss')), want = own ? homeWord(t.id) || label(t.id) : label(t.id);
    if (nm && nm.textContent !== want) { nm.textContent = want; nm.title = label(t.id); }
    // the body fills the tile, so its scrollHeight is never below the tile: measure how far its content reaches instead
    // (a Range, because the adopted wrapper can be display: contents and have no box of its own)
    const top = bd.getBoundingClientRect().top, rg = doc.createRange?.(); if (!rg) return t.h * ROW;
    rg.selectNodeContents(bd);
    const reach = rg.getBoundingClientRect().bottom - top + bd.scrollTop + 8;
    const need = hd.offsetHeight + reach + 22;
    if (need <= 60) return t.h * ROW;
    // a panel up to GROW times its frame is shown whole; a longer one keeps the frame and says there is more (site review 2026-12-29: panels ended mid-sentence with no cue)
    const cap = full.has(t.id) || need <= t.h * ROW * GROW ? Infinity : t.h * ROW;
    el.classList.toggle('more', need > cap); const mb = el.querySelector('.ws-more'); if (mb) { mb.hidden = !(need > cap || full.has(t.id)); mb.textContent = full.has(t.id) ? 'Show less ▲' : 'More below: show all ▼'; }
    return Math.min(cap, need + (mb && !mb.hidden ? 24 : 0));
  }
  function place(el, t) {
    if (narrow()) { el.style.cssText = `min-height:${Math.min(t.h * ROW, fit(el, t))}px`; return; }
    el.style.cssText = `left:${(t.x / COLS) * 100}%;width:${(t.w / COLS) * 100}%;top:${t.y * ROW}px;height:${t.h * ROW}px`;
    if (preview == null) el.style.height = `${fit(el, t)}px`;
  }
  function placeAll() {
    const ts = tiles();
    if (narrow()) { grid.style.height = ''; grid.classList.add('stack'); } else { grid.classList.remove('stack'); grid.style.height = `${Math.max(6, ts.reduce((m, t) => Math.max(m, t.y + t.h), 0)) * ROW}px`; }
    const order = narrow() ? [...ts].sort((a, b) => a.y - b.y || a.x - b.x) : ts;
    for (const t of order) { const el = tileEls.get(t.id); if (el) { place(el, t); if (narrow()) grid.appendChild(el); } }
    // close the holes under short panels (display only; not while dragging, where the grid's own places are what the pointer maths uses)
    if (!narrow() && preview == null && open) {
      const drawn = {}; for (const t of ts) { const el = tileEls.get(t.id); if (el) drawn[t.id] = parseFloat(el.style.height) || t.h * ROW; }
      const tops = packedTops(ts, drawn, ROW); let bottom = 0;
      for (const t of ts) { const el = tileEls.get(t.id); if (!el) continue; el.style.top = `${tops[t.id]}px`; bottom = Math.max(bottom, tops[t.id] + drawn[t.id]); }
      grid.style.height = `${Math.max(6 * ROW, bottom + 8)}px`;
    }
  }
  function body(id) { return tileEls.get(id)?.querySelector('.ws-body'); }
  function missingHtml(id) {
    const hidden = !on(win, id);
    return `<div class="ws-miss">${hidden ? 'This panel is not shown on this login.' : `<b>${esc(label(id))}</b> has not been drawn yet.`}${hidden ? '' : `<button type="button" class="btn" data-load="${esc(id)}">Load it</button><span class="muted">visits ${esc(homeSection(id) ?? 'its')} tab once and comes back</span>`}</div>`;
  }
  function drawTiles() {
    const ts = state.current.tiles, want = new Set(ts.map(t => t.id));
    for (const [id, el] of tileEls) if (!want.has(id)) { release(id); el.remove(); tileEls.delete(id); }
    for (const t of ts) {
      if (tileEls.has(t.id)) continue;
      const el = doc.createElement('div');
      el.className = 'ws-tile'; el.dataset.id = t.id;
      el.innerHTML = `<div class="ws-head" tabindex="0" role="group" aria-label="${esc(label(t.id))}: arrow keys move, shift and arrows resize"><b>${esc(label(t.id))}</b><span class="ws-at muted" title="This board's tab shows one section at a time, so this is the copy read when the Workspace loaded; it is read again after 15 minutes."></span><button type="button" class="ws-x" data-rm="${esc(t.id)}" aria-label="Remove ${esc(label(t.id))}">×</button></div><div class="ws-body"></div><button type="button" class="ws-more" data-more="${esc(t.id)}" hidden></button><i class="ws-rs" aria-hidden="true"></i>`;
      grid.appendChild(el); tileEls.set(t.id, el);
      if (open) adopt(t.id);
    }
    placeAll();
  }
  function render() { drawBar(); drawTiles(); }

  // ── adopting the live panels ──
  function adopt(id) {
    const b = body(id); if (!b) return;
    if (adopter.adopt(id, b) === 'missing' && !adopter.has(id)) { b.innerHTML = missingHtml(id); return; }
    // a panel that is one closed fold would be an empty frame: open it (once, so the reader can close it again)
    const d = b.querySelector('details'); if (d && !d.open && !d.dataset.wsOpened && (b.firstElementChild?.innerText ?? '').trim().length < 400) { d.dataset.wsOpened = '1'; d.open = true; }
    const at = adopter.parkedAt(id), tag = tileEls.get(id)?.querySelector('.ws-at');
    if (tag) tag.textContent = at ? `read ${new Date(at).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })}` : '';
  }
  const release = id => adopter.release(id);
  let timer = null;
  const refreshAdoption = () => { clearTimeout(timer); timer = win.setTimeout(() => { if (open) { for (const t of state.current.tiles) if (tileEls.has(t.id) && (!adopter.has(t.id) || adopter.stale(t.id))) adopt(t.id); placeAll(); } }, 150); };
  function enter() {
    if (open) return; open = true; state.refresh();
    if (!loading) for (const t of state.current.tiles) { const at = adopter.parkedAt(t.id); if (at && Date.now() - at > PARK_MS) { adopter.unpark(t.id); tried.delete(t.id); } }
    for (const t of state.current.tiles) adopt(t.id);
    if (win.MutationObserver) {
      obs = new win.MutationObserver(refreshAdoption);
      for (const h of new Set(state.current.tiles.map(t => homeSection(t.id)).filter(Boolean))) { const e = doc.getElementById(h); if (e) obs.observe(e, { childList: true, subtree: true }); }
    }
    render();
    win.setTimeout(autoLoad, 350);
    for (const ms of [1500, 4000]) win.setTimeout(() => { if (open && preview == null) placeAll(); }, ms);      // panels fill in after their data arrives: fit and pack again
  }
  function leave() {
    if (!open) return; open = false;
    obs?.disconnect(); obs = null;
    adopter.releaseAll();
    for (const [, el] of tileEls) { const b = el.querySelector('.ws-body'); if (b) b.innerHTML = ''; }
  }
  // LOAD WHAT IS MISSING, ONCE (2026-12-21): a panel exists only after its own tab has been opened, and every tile of a tab that had not been was a "Load it" button.
  // On entering, each home tab with a missing tile is visited once per page load (the Macro tab at the section of the first missing board), then the Workspace comes back.
  const tried = new Set(); let loading = false, again = false;
  function autoLoad() {
    if (!open || loading) return;
    const miss = state.current.tiles.map(t => t.id).filter(id => on(win, id) && !adopter.has(id) && homeSection(id) && homeSection(id) !== 'overview' && !tried.has(id));      // the Overview is drawn with the page: a tile of it that is missing has no data to show, and a visit would not change that
    if (!miss.length) return;
    // Macro builds one of its sections at a time: visit each section this screen needs, and park what each one drew before opening the next
    const subOf = id => win.macroSubs?.subOfBlock?.(id) ?? '', macroIds = miss.some(id => homeSection(id) === 'macro') ? state.current.tiles.map(t => t.id).filter(id => on(win, id) && homeSection(id) === 'macro') : [];
    const visits = [...new Set(miss.map(homeSection))].filter(h => h !== 'macro').map(h => ({ h, ids: miss.filter(id => homeSection(id) === h) }));
    for (const s of new Set(macroIds.map(subOf))) visits.push({ h: 'macro', ids: macroIds.filter(id => subOf(id) === s) });
    visits.forEach((v, i) => { v.park = v.h === 'macro' && visits.slice(i + 1).some(w => w.h === 'macro'); });
    const back = doc.querySelector('#tabs [data-t="workspace"]'); if (!back) return;
    loading = true; for (const id of miss) tried.add(id);      // each panel is asked for once per page load: one that still is not there has no data to show
    flash = 'Loading the panels this screen needs…'; drawBar();
    let k = 0;
    const step = () => {
      if (k >= visits.length) {
        // a feed slower than the wait left its panel "not drawn yet" for good: one second pass, when the feeds are already held (2026-12-29)
        const late = again ? [] : miss.filter(id => !adopter.parkedAt(id) && !adopter.findLive(id));
        if (late.length) { again = true; for (const id of late) tried.delete(id); }
        loading = false; flash = ''; back.click(); return;
      }
      const { h, ids: want, park } = visits[k++], first = want[0];
      if (h === 'macro' && win.openMacroBoard) win.openMacroBoard(first); else doc.querySelector(`#tabs [data-t="${h}"]`)?.click();
      // stay until every missing panel of this tab is in the page (some are drawn only after their data arrives), at least 0.9 s and at most 9 s
      // a panel to be parked must also have finished filling: it is out of its tab from then on
      const t0 = Date.now(), settled = id => { const e = adopter.findLive(id); return !!e && (!park || ((e.innerText ?? '').trim().length > 80 && !/(^|\n)\s*(Reading|Loading|Drawing)\b/.test(e.innerText))); };
      const wait = () => { const el = Date.now() - t0; if ((el >= (park ? 2500 : 900) && want.every(settled)) || el >= (park ? 12000 : 9000)) { if (park) for (const id of want) adopter.park(id); step(); } else win.setTimeout(wait, 250); };
      win.setTimeout(wait, 250);
    };
    step();
  }
  function loadIt(id) {
    const home = homeSection(id), back = doc.querySelector('#tabs [data-t="workspace"]');
    if (id.startsWith('panel.macro.') && win.openMacroBoard) win.openMacroBoard(id); else doc.querySelector(`#tabs [data-t="${home}"]`)?.click();
    win.setTimeout(() => back?.click(), 1400);
  }

  // ── dragging ──
  function startDrag(e, id, mode) {
    if (narrow() || e.button > 0) return;
    e.preventDefault();
    const base = state.current.tiles, t0 = base.find(t => t.id === id), colW = grid.clientWidth / COLS, x0 = e.clientX, y0 = e.clientY;
    tileEls.get(id)?.classList.add('drag');
    const move = ev => {
      const dc = snap(ev.clientX - x0, colW), dr = snap(ev.clientY - y0, ROW);
      preview = mode === 'move' ? moveTile(base, id, t0.x + dc, t0.y + dr) : resizeTile(base, id, t0.w + dc, t0.h + dr);
      placeAll();
    };
    const up = () => {
      doc.removeEventListener('pointermove', move); doc.removeEventListener('pointerup', up); doc.removeEventListener('pointercancel', up);
      tileEls.get(id)?.classList.remove('drag');
      const done = preview; preview = null;
      if (done) state.setTiles(done); else placeAll();
    };
    doc.addEventListener('pointermove', move); doc.addEventListener('pointerup', up); doc.addEventListener('pointercancel', up);
  }
  grid.addEventListener('pointerdown', e => {
    const tile = e.target.closest?.('.ws-tile'); if (!tile || e.target.closest('.ws-x, button, a, input, select')) return;
    if (e.target.closest('.ws-rs')) startDrag(e, tile.dataset.id, 'resize');
    else if (e.target.closest('.ws-head')) startDrag(e, tile.dataset.id, 'move');
  });
  grid.addEventListener('keydown', e => {
    const head = e.target.closest?.('.ws-head'); if (!head || narrow()) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
    e.preventDefault();
    const id = head.parentNode.dataset.id, t = state.current.tiles.find(x => x.id === id); if (!t) return;
    if (e.shiftKey) state.resize(id, t.w + d[0], t.h + d[1]); else state.move(id, t.x + d[0], t.y + d[1]);
    tileEls.get(id)?.querySelector('.ws-head')?.focus();
  });
  grid.addEventListener('click', e => {
    const rm = e.target.closest?.('[data-rm]'); if (rm) { state.removeTile(rm.dataset.rm); return; }
    const mo = e.target.closest?.('[data-more]'); if (mo) { const id = mo.dataset.more; if (full.has(id)) full.delete(id); else full.add(id); placeAll(); return; }
    const ld = e.target.closest?.('[data-load]'); if (ld) loadIt(ld.dataset.load);
  });

  // ── the toolbar ──
  const say = (r, ok = '') => { flash = r.ok ? ok : (r.error ?? ''); drawBar(); if (flash) win.setTimeout(() => { flash = ''; drawBar(); }, 6000); };
  pick.addEventListener('change', () => { if (!pick.value) return; if (state.dirty && !sure('Open another workspace and drop the changes you have not saved?')) { drawBar(); return; } flash = ''; const r = state.load(pick.value); if (!r.ok) say(r); });
  $('#ws-find')?.addEventListener('input', () => drawBar());
  add.addEventListener('change', () => { if (!add.value) return; const r = state.add(add.value); if (!r.ok) say(r); });
  sec.querySelector('.ws-bar').addEventListener('click', async e => {
    const b = e.target.closest?.('[data-ws]'); if (!b) return;
    const act = b.dataset.ws;
    if (act === 'save') { let r = await state.save(); if (r.needName) { const n = ask('Name this workspace (the whole desk sees it):', state.current.source === 'starter' ? `${state.current.name} copy` : state.current.name); if (!n) return; r = await state.save(n); } say(r, 'Saved for everyone on the desk.'); }
    else if (act === 'saveas') { const n = ask('Save as (the whole desk sees it):', `${state.current.name} copy`); if (!n) return; say(await state.save(n), 'Saved for everyone on the desk.'); }
    else if (act === 'rename') { const n = ask('Rename to:', state.current.name); if (!n) return; say(await state.rename(n), 'Renamed.'); }
    else if (act === 'delete') { if (!sure(`Delete "${state.current.name}" for everyone on the desk? This cannot be undone.`)) return; say(await state.remove(), 'Deleted.'); }
    else if (act === 'export') {
      try { const url = win.URL.createObjectURL(new win.Blob([state.exportText()], { type: 'application/json' })), a = doc.createElement('a'); a.href = url; a.download = state.exportFileName(); doc.body.appendChild(a); a.click(); a.remove(); win.setTimeout(() => win.URL.revokeObjectURL(url), 2000); }
      catch { say({ ok: false, error: 'This browser would not make the file.' }); }
    } else if (act === 'import') $('#ws-file').click();
  });
  $('#ws-file').addEventListener('change', async e => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    if (f.size > 200_000) { say({ ok: false, error: 'That file is too big to be a workspace.' }); return; }
    say(state.importText(await f.text()), 'Opened. Save it to keep it.');
  });

  state.subscribe(() => { if (open) { if (preview == null) { render(); win.setTimeout(autoLoad, 350); } } else drawBar(); });      // another screen was opened: load what it is missing too
  // tab buttons: entering Workspace adopts the panels, leaving puts every one back
  const tabBtns = [...doc.querySelectorAll('#tabs [data-t]')], onTab = e => { const b = e.currentTarget ?? e.target; if (b.dataset.t === 'workspace') win.setTimeout(enter, 0); else leave(); };
  for (const b of tabBtns) b.addEventListener('click', onTab);
  const onResize = () => { if (open) placeAll(); };
  win.addEventListener?.('resize', onResize);

  win.deskWorkspace = { names: () => state.names(), load: n => state.load(n), saveAs: async n => say(await state.save(n), `Saved as "${n}".`), state };
  state.init().then(() => { render(); if (doc.querySelector('#tabs [data-t="workspace"]')?.getAttribute('aria-selected') === 'true') enter(); });
  return { state, enter, leave, destroy() { leave(); for (const b of tabBtns) b.removeEventListener('click', onTab); win.removeEventListener?.('resize', onResize); delete win.deskWorkspace; sec.innerHTML = ''; delete sec.dataset.mounted; } };
}
