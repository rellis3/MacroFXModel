// js/terminal/riverView.js: the Desk Terminal's RIVER tab (preview, surface tab.river): the Multiverse cloud for one market, live, drawn by the shared renderer (riverDraw.js),
// the same picture as multiverse.html and Helix's RIVER view. Data: /api/multiverse/cloud (js/multiverseRoutes.js). Redraws every minute while the tab is open; idle when it is not.
// DESCRIPTION ONLY: the river is symmetric by design; it shows how far a market can still travel today, never which way.
import { drawRiver, riverWords, chosenWords, drawBook, bookWords, drawScorecard, scorecardWords, fmtPrice } from './riverDraw.js';
import { pickBranch, explainBranch, branchWords } from './riverTree.js';
import { ownerLink } from './links.js';

const FALLBACK = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'GOLD', 'NQ', 'SPX500', 'DE30'];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function mountRiver({ doc = document, win = window, fetchJson = null } = {}) {
  const sec = doc.getElementById('river');
  if (!sec || sec.dataset.mounted) return null;
  sec.dataset.mounted = '1';
  const getJson = fetchJson ?? (async url => { try { const r = await win.fetch(url, { credentials: 'same-origin' }); return await r.json(); } catch { return { ok: false, error: 'The server did not answer.' }; } });
  const tc = n => win.themeColor?.(n) ?? win.getComputedStyle(doc.documentElement).getPropertyValue(`--${n}`).trim();
  sec.innerHTML = `<div class="rv-bar" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0 10px">
<label for="rv-inst">Market</label><select id="rv-inst"></select>
<label for="rv-lv">Levels</label><input id="rv-lv" type="text" size="20" spellcheck="false" placeholder="e.g. 1.0850, 1.0900">
<button type="button" class="btn" data-rv="live" aria-pressed="true">Live</button><button type="button" class="btn" data-rv="28" aria-pressed="false">From 07:00</button><button type="button" class="btn" data-rv="book" aria-pressed="false" title="Every open swing-book trade on the same past sessions: the book's rest of today in R and each stop's odds">Book</button><button type="button" class="btn" data-rv="score" aria-pressed="false" title="Is the multiverse honest? The five checks written down before any result, and the live record">Scorecard</button><button type="button" class="btn" data-rv="tree" aria-pressed="true" title="Draw the futures as a branching timeline: one trunk at now, forking where the futures stop agreeing. Trunk thickness = how many futures travel that way">Tree</button>
${ownerLink('multiverse.html', 'Full page', { cls: 'btn', target: '_blank', hide: true })}<span class="muted" id="rv-st" role="status" aria-live="polite"></span></div>
<div style="position:relative;width:100%;height:min(58vh,560px)"><canvas id="rv-cv" style="width:100%;height:100%;display:block" aria-label="Probability river"></canvas></div>
<p class="muted" id="rv-why" style="max-width:120ch;display:none"></p>
<p class="muted" id="rv-words" style="max-width:120ch"></p>
<p class="muted" style="font-size:11px">The Multiverse cloud: past London sessions like today, weighted by volatility, calendar, weekday and the range used so far, laid from now to 22:00. Symmetric by design. Being scored against a clock every day (prereg Q5); not yet shown to be calibrated.</p>`;
  const $ = s => sec.querySelector(s);
  let open = false, timer = null, mode = 'live', data = null, full = null, tree = true, pick = -1;

  const paint = () => {
    const cv = $('#rv-cv'), r = cv.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(2, win.devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    if (mode === 'score') { drawScorecard(ctx, { x: 0, y: 0, w: r.width, h: r.height }, data, { C: Object.fromEntries(Object.entries({ tx: tc('tx'), tx2: tc('tx3') || tc('tx2'), acc: tc('blue2') || tc('blue'), gold: tc('gold'), up: tc('up'), dn: tc('dn') }).filter(([, v]) => v)), font: r.width < 700 ? 10 : 11, compact: r.width < 700 }); return; }
    if (mode === 'book') { drawBook(ctx, { x: 0, y: 0, w: r.width, h: r.height }, data, { C: Object.fromEntries(Object.entries({ tx: tc('tx'), tx2: tc('tx3') || tc('tx2'), acc: tc('blue2') || tc('blue'), gold: tc('gold') }).filter(([, v]) => v)), font: r.width < 700 ? 10 : 11, compact: r.width < 700 }); return; }
    drawRiver(ctx, { x: 0, y: 0, w: r.width, h: r.height }, data, { C: Object.fromEntries(Object.entries({ tx: tc('tx'), tx2: tc('tx3') || tc('tx2'), acc: tc('blue2') || tc('blue'), gold: tc('gold'), up: tc('up'), dn: tc('dn') }).filter(([, v]) => v)),
      font: r.width < 700 ? 10 : 11, compact: r.width < 700, tree, pick, replay: full?.ok ? { d: full, p: 1 } : null });
    cv.style.cursor = tree && data?.paths?.length ? 'pointer' : 'default';
  };
  // WHY THIS ONE: a click on a bough is answered with the kernel's own numbers for the past sessions on it (riverTree.js).
  // The cloud carries each drawn path's six features and the kernel itself, so nothing here re-weights anything.
  const why = $('#rv-why');
  const sayWhy = () => {
    const t = data?._tree, b = pick >= 0 ? t?.branches?.[pick] : null;
    if (!b || !data?.todayK || !data?.kernel) { why.style.display = 'none'; why.textContent = ''; return; }
    const x = explainBranch(t, b, data.paths, data.todayK, data.kernel, data.chosen?.date ?? null, data.price);
    const hhmm = sl => { const m = (data.k + sl) * 15; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
    why.textContent = x ? `WHY THIS ONE — ${branchWords(x, hhmm, v => fmtPrice(v, data.price))} (click it again, or anywhere else, to clear)` : '';
    why.style.display = x ? '' : 'none';
  };
  async function load() {
    if (!open) return;
    const inst = $('#rv-inst').value, lv = $('#rv-lv').value.split(/[,\s]+/).filter(Boolean).map(Number).filter(x => Number.isFinite(x) && x > 0).join(',');
    $('#rv-st').textContent = 'Reading…';
    if (mode === 'score') {
      data = await getJson('/api/multiverse/scorecard'); full = null; $('#rv-st').textContent = '';
      $('#rv-words').textContent = data?.ok ? scorecardWords(data) : (data?.error ?? ''); paint(); return;
    }
    if (mode === 'book') {
      data = await getJson('/api/multiverse/book'); full = null; $('#rv-st').textContent = '';
      $('#rv-words').textContent = data?.ok ? bookWords(data) : (data?.error ?? ''); paint(); return;
    }
    pick = -1; $('#rv-why').style.display = 'none';
    data = await getJson(`/api/multiverse/cloud?inst=${encodeURIComponent(inst)}&levels=${lv}&paths=160${mode === 'live' ? '' : `&at=${mode}`}`);
    full = mode === 'live' ? null : await getJson(`/api/multiverse/cloud?inst=${encodeURIComponent(inst)}&paths=0`);
    $('#rv-st').textContent = data?.ok ? (data.library?.dev ? 'DEV LIBRARY: not for use' : '') : '';
    $('#rv-words').textContent = data?.ok ? [riverWords(data, mode === 'live' ? null : '07:00'), chosenWords(data)].filter(Boolean).join(' ') : (data?.error ?? '');
    paint();
  }
  async function enter() {
    open = true;
    if (!$('#rv-inst').options.length) {
      const st = await getJson('/api/multiverse/status'), list = Object.keys(st?.libraries ?? {}).sort();
      const keys = list.length ? list : FALLBACK, pick = win.deskSelection?.get?.()?.inst;
      $('#rv-inst').innerHTML = keys.map(k => `<option>${esc(k)}</option>`).join('');
      $('#rv-inst').value = keys.includes(pick) ? pick : keys.includes('EURUSD') ? 'EURUSD' : keys[0];
    }
    await load();
    clearInterval(timer); timer = win.setInterval(load, 60_000);
  }
  function leave() { open = false; clearInterval(timer); timer = null; }
  for (const b of doc.querySelectorAll('#tabs [data-t]')) b.addEventListener('click', e => { if ((e.currentTarget ?? e.target).dataset.t === 'river') win.setTimeout(enter, 0); else leave(); });
  $('#rv-inst').addEventListener('change', load); $('#rv-lv').addEventListener('change', load);
  for (const b of sec.querySelectorAll('[data-rv]')) b.addEventListener('click', () => {
    if (b.dataset.rv === 'tree') { tree = !tree; pick = -1; sayWhy(); b.setAttribute('aria-pressed', String(tree)); paint(); return; }   // a view toggle, not a mode
    mode = b.dataset.rv;
    for (const x of sec.querySelectorAll('[data-rv]')) if (x.dataset.rv !== 'tree') x.setAttribute('aria-pressed', String(x === b));
    load();
  });
  $('#rv-cv').addEventListener('click', e => {
    if (!tree || !data?._tree || !data?._map) return;
    const r = e.currentTarget.getBoundingClientRect();
    const b = pickBranch(data._tree, data._map, e.clientX - r.left, e.clientY - r.top, 16);
    const i = b ? data._tree.branches.indexOf(b) : -1;
    pick = i === pick ? -1 : i; sayWhy(); paint();
  });
  win.addEventListener('resize', () => { if (open) paint(); });
  win.deskRiver = { show: inst => { if (inst) $('#rv-inst').value = inst; return load(); } };
  if (!sec.hidden) enter();
  return true;
}
