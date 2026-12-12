// js/terminal/jarvisViewRiver.js: Helix's THE RIVER (view id 'river'): the Multiverse cloud for one market (plans/MULTIVERSE_ENGINE.md), drawn by the same renderer as the
// Desk Terminal's River tab and multiverse.html (riverDraw.js), in Helix's colours, with the threads unrolling from now to 22:00 as the view opens and breathing gently after.
// Data: /api/multiverse/cloud (js/multiverseRoutes.js). DESCRIPTION ONLY and symmetric by design: how far the market can still travel today, never which way.
// Helix does not SPEAK the river's numbers until the cloud has passed its calibration test (prereg Q3), so this view has no say() and no headline figure, and no SHOW scene
// or broadcast segment uses it yet. After Q3 passes, adding it to the broadcast segment tiers is the one switch.
import { registerJarvisModule } from './jarvisModules.js';
import { drawRiver, riverWords, chosenWords, drawBook, bookWords } from './riverDraw.js';
import { ownerLink } from './links.js';

const TTL = 60_000, KEYS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURJPY', 'GOLD', 'NQ', 'SPX500', 'DE30'];
const S = { key: 'EURUSD', d: null, at: 0, busy: null, t0: null, list: null };

const chosen = api => { const s = api.st?.sel, l = S.list ?? KEYS; return l.includes(s) ? s : S.key; };

export async function loadRiver(api, key = null, force = false) {
  if (S.busy) return S.busy;
  const k = key ?? chosen(api); if (S.d && !force && k === S.key && Date.now() - S.at < TTL) return S.d;
  S.busy = (async () => {
    try {
      if (!S.list) { const st = await api.jf('/api/multiverse/status'); const l = Object.keys(st?.libraries ?? {}).sort(); S.list = l.length ? l : null; }
      const kk = key ?? chosen(api);
      const d = await api.jf(`/api/multiverse/cloud?inst=${encodeURIComponent(kk)}&paths=200`);
      if (kk !== S.key) S.t0 = null;
      S.key = kk; S.d = d ?? { ok: false, error: 'The server did not answer.' };
    } catch { S.d = { ok: false, error: 'The river is not available right now.' }; }
    S.at = Date.now(); S.busy = null; return S.d;
  })();
  return S.busy;
}

function draw(ctx, g, api) {
  const { W, H, C, fade, compact, t } = g;
  const want = chosen(api); if (!S.busy && (want !== S.key || Date.now() - S.at > TTL)) loadRiver(api, want);
  if (S.d?.ok && S.t0 == null) S.t0 = t;
  const reveal = S.t0 == null ? 0 : Math.min(1, (t - S.t0) / 2.4), cr = S.t0 == null ? 0 : Math.max(0, Math.min(1, (t - S.t0 - 2.6) / 2));   // every world first, then the one line
  const pad = compact ? 14 : 48, top = compact ? 64 : 92, bottom = compact ? 90 : 120;
  const box = { x: pad, y: top, w: W - pad * 2, h: Math.max(160, H - top - bottom) };
  drawRiver(ctx, box, S.d, { C: { tx: C.tx, tx2: C.tx2, acc: C.blue, gold: C.gold, up: C.up, dn: C.dn }, fade: fade * (0.94 + 0.06 * Math.sin(t * 1.3)), reveal, chosenReveal: cr, collapse: cr, font: compact ? 10 : 12, compact });
  if (!compact) {
    const l = S.list ?? KEYS, i = Math.max(0, l.indexOf(S.key));
    ctx.save(); ctx.globalAlpha = fade * 0.8; ctx.fillStyle = C.tx2; ctx.font = '11px ui-monospace,monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('◂ PREV    NEXT ▸', W - pad, top - 40); g.hit('rv:prev', W - pad - 100, top - 40); g.hit('rv:next', W - pad - 20, top - 40);
    ctx.restore();
    const s = api.st?.sel; if (s === 'rv:prev' || s === 'rv:next') { api.st.sel = l[(i + (s === 'rv:next' ? 1 : -1) + l.length) % l.length]; api.blip?.(780, 0.05); }
  }
}

const view = {
  id: 'river', label: 'THE RIVER', env: { accent: 'blue2' },
  onEnter: api => { Object.assign(api.st, { spin: false }); S.t0 = null; loadRiver(api); },
  draw,
};

// THE BOOK (view id 'riverbook', phase 2): every open swing-book trade on the same past sessions, the book's rest of today in R
const B = { d: null, at: 0, busy: null, t0: null };
async function loadBook(api, force = false) {
  if (B.busy) return B.busy;
  if (B.d && !force && Date.now() - B.at < TTL) return B.d;
  B.busy = (async () => { try { B.d = (await api.jf('/api/multiverse/book')) ?? { ok: false, error: 'The server did not answer.' }; } catch { B.d = { ok: false, error: 'The book is not available right now.' }; } B.at = Date.now(); B.busy = null; return B.d; })();
  return B.busy;
}
const bookView = {
  id: 'riverbook', label: 'THE BOOK', env: { accent: 'blue2' },
  onEnter: api => { Object.assign(api.st, { spin: false }); B.t0 = null; loadBook(api); },
  draw(ctx, g, api) {
    const { W, H, C, fade, compact, t } = g;
    if (!B.busy && Date.now() - B.at > TTL) loadBook(api);
    if (B.d?.ok && B.t0 == null) B.t0 = t;
    const reveal = B.t0 == null ? 0 : Math.min(1, (t - B.t0) / 1.8);
    const pad = compact ? 14 : 48, top = compact ? 64 : 92, bottom = compact ? 90 : 110;
    drawBook(ctx, { x: pad, y: top, w: W - pad * 2, h: Math.max(220, H - top - bottom) }, B.d, { C: { tx: C.tx, tx2: C.tx2, acc: C.blue, gold: C.gold }, fade, reveal, font: compact ? 10 : 12, compact });
  },
};

registerJarvisModule({
  id: 'river', label: 'THE RIVER', views: [view, bookView],
  async render(pane, api) {
    const esc = api.esc, l = S.list ?? KEYS, cur = chosen(api);
    pane.innerHTML = `<h3>THE RIVER</h3><p>The rest of today for one market, from past London sessions like this one: the darker the band, the more of those sessions passed through it. Symmetric by design: it shows how far, never which way. Being scored against a plain clock every day; not yet shown to be calibrated.</p><div class="jv-row"><select data-rv="mk" aria-label="Market">${l.map(k => `<option value="${esc(k)}"${k === cur ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select> ${ownerLink('multiverse.html', 'Full page', { target: '_blank', hide: true })}</div><div data-rv="out" class="muted"></div>`;
    const out = pane.querySelector('[data-rv="out"]');
    const fill = async k => { const d = await loadRiver(api, k, true); if (!pane.isConnected) return; out.textContent = d?.ok ? [riverWords(d, null), chosenWords(d)].filter(Boolean).join(' ') : (d?.error ?? 'No river for this market right now.'); };
    pane.querySelector('[data-rv="mk"]').onchange = e => { api.st.sel = e.target.value; fill(e.target.value); };
    fill(cur);
    const bk = document.createElement('p'); bk.className = 'muted'; pane.appendChild(bk);
    loadBook(api, true).then(b => { if (pane.isConnected) bk.textContent = b?.ok ? `THE BOOK: ${bookWords(b)}` : ''; });
  },
});
