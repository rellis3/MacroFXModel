// js/terminal/flowView.js: the DOM half of the terminal's FLOW features (flowCore.js holds the rules). Loaded by terminalFeel.js only when the registry says this
// session may see at least one of them (they are PREVIEW surfaces: the owner always sees them, the desk login once the owner switches them on). Each part is
// gated by its own surface, so switching one off removes only that part:
//   panel.ov.glance     the "At a glance" block at the top of Overview
//   panel.flow.promos   links to the Insight boards from where they belong (Assets, Pair, the stress strip, the strength card, Macro)
//   panel.pair.driveshort  the short "What drives this" on the Pair page, with "Read the full analysis"
//   widget.density      comfortable / dense for the Monitor and the tables (DENSE, remembered in this browser)
// Everything is re-applied after a tab redraws its whole section (a MutationObserver per host), never drawn twice, and fails soft: a missing feed shows
// "not available", not an error. Context only, no trade signals.
import { SURFACES, buildGlance, glanceHtml, promosFor, promoHtml, slimDrivers, slimHtml, DENSITY_KEY, normaliseDensity, nextDensity } from './flowCore.js';
import { rankBundle, expectedByChance } from './unusualCore.js';
import { unusualPast, standing } from './boardHistory.js';
import { getBundle } from './insightData.js';
import { load as loadStrength } from './ccyStrengthRead.js';   // the terminal's one strength read: the core dataset (2026-12-22)
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
import { cardDrivers } from './cardExplain.js';
import { analystLabel, stance, summaryLine, directional, dollarLine, emphasise, gapPhrase } from './humanDrivers.js';

const SLIM_KEY = 'deskSlimDrives:v1';

export function mountFlow({ doc = document, win = window } = {}) {
  const on = id => (win.deskSurfaceOn ?? globalThis.deskSurfaceOn)?.(id) === true;
  const store = () => { try { return win.localStorage ?? null; } catch { return null; } };
  const page = () => { try { return { D: typeof D === 'undefined' ? (win.D ?? null) : D, E: typeof E === 'undefined' ? (win.E ?? null) : E }; } catch { return { D: null, E: null }; } };   // the page script's `let D` / `let E`
  const getJson = win.getJson ?? (async u => { try { const r = await win.fetch(u, { credentials: 'same-origin' }); return await r.json(); } catch { return null; } });
  const done = { glance: false, promos: false, slim: false, density: false };
  const observers = [];
  const watch = (el, fn) => {
    if (!el) return;
    let q = false;
    const run = () => { q = false; try { fn(); } catch (e) { win.console?.warn?.('flow', e); } };
    const mo = new win.MutationObserver(() => { if (!q) { q = true; win.setTimeout(run, 0); } });
    mo.observe(el, { childList: true });
    observers.push(mo);
    run();
  };

  // ── opening what a tile or link points at ──
  function goTab(t) { const b = doc.querySelector(`#tabs [data-t="${t}"]`); if (!b || b.hidden) return false; if (b.getAttribute('aria-selected') !== 'true') b.click(); return true; }
  function openInsight(surface) {
    const key = String(surface).replace(/^panel\.insight\./, '');
    if (!goTab('insight')) return false;
    win.setTimeout(() => win.deskInsight?.show?.(key), 60);
    return true;
  }
  function go(target) {
    if (!target) return false;
    if (target === 'ov.regime') {   // the mood tile opens the board its word comes from: Risk & markets, at the stress flags (the walk's second step); the desk's regime card when that is not there
      try { win.deskOverviewSections?.show?.('risk'); } catch { /* the pills are off: one long page */ }
      const e = doc.querySelector('[data-surface="panel.ov.riskstate"]') ?? doc.querySelector('[data-surface="panel.ov.regime"]'); win.setTimeout(() => e?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }), 80); return !!e; }
    if (target === 'ccy.strength' || target === 'panel.ccy.strength') return typeof win.openCcyStrength === 'function' ? win.openCcyStrength() !== false : goTab('ccy');   // the one currency strength board (2026-11-29)
    if (target.startsWith('insight.')) return openInsight(`panel.${target}`);
    if (target.startsWith('panel.insight.')) return openInsight(target);
    if (target === 'macro.policy') { if (!goTab('macro')) return false; try { win.location.hash = '#macro/policy'; } catch { /* a sandboxed frame */ } return true; }
    if (target === 'ov.desk') { try { win.deskOverviewSections?.show?.('desk'); } catch { /* the pills are off: the block is further down the same page */ } const e = doc.querySelector('[data-surface="panel.ov.book"]'); e?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); return true; }
    // tiles 1 and 5 both open Markets, each on its own sort (net move / range used); tile 7 opens Positioning at the CFTC table it quotes (2026-12-29:
    // the three landed at the top of their tab, tiles 1 and 5 in the same place and tile 7 with the retail card first in view)
    if (target === 'assets.move' || target === 'assets.range') { if (!goTab('assets')) return false; win.setTimeout(() => win.deskAssetSort?.(target.slice(7)), 60); return true; }
    if (target === 'pos.cot') { if (!goTab('pos')) return false; const at = n => { const e = doc.getElementById('poscot'); if (e) { const y = e.getBoundingClientRect().top + (win.scrollY ?? 0) - (doc.querySelector('header')?.offsetHeight ?? 0) - 12; win.scrollTo?.({ top: Math.max(0, y), behavior: 'smooth' }); } else if (n > 0) win.setTimeout(() => at(n - 1), 250); }; win.setTimeout(() => at(12), 80); return true; }
    if (target.startsWith('tab.')) return goTab(target.slice(4));
    return false;
  }
  doc.addEventListener('click', e => {
    const t = e.target.closest?.('[data-go]'); if (t && t.closest('.fl-glance')) { e.preventDefault(); go(t.dataset.go); return; }
    const p = e.target.closest?.('[data-promo]'); if (p) { e.preventDefault(); go(p.dataset.promo); }
  });

  // ── F7 at a glance ──
  // the four tiles of 2026-12-28 read what the page and the live layer already hold at paint time (the live markets, the meeting-by-meeting pricing); the CFTC state is fetched once
  const niceName = k => (typeof win.nice === 'function' ? win.nice(k) : k);
  let cbpOwn = null;   // the pricing board as this block fetched it, used until the page holds its own (Macro loads it)
  const liveNow = () => { const cbp = page().E?.['cb-pricing'] ?? cbpOwn; return { markets: win.liveLayer?.payload?.()?.markets ?? null, priced: cbp?.ok ? (win.cbPricing?.nextPriced?.(cbp) ?? null) : null }; };
  const bookNow = input => win.callOfRecord?.bookHeadline?.(input.run?.head?.book?.headline, page().D?.cards ?? {}, win.deskRunAt?.() ?? '') ?? null;
  const paintGlance = input => glanceHtml(buildGlance({ ...liveNow(), book: bookNow(input), ...input }), { nice: niceName });
  let glanceBusy = false, glanceTries = 0, G = null;   // G: the last glance drawn ({ host, input, extra }), repainted in place when the live layer reads
  // the header chip's words changed (the Data status counts landed): the At a glance line repeats them, so it is painted again
  win.addEventListener?.('datastatus', () => { if (!G?.host?.isConnected) return; G.input.dqText = doc.getElementById('dqchip')?.textContent ?? G.input.dqText; G.host.innerHTML = paintGlance({ ...G.input, ws: page().E?.['world-stress'] ?? G.input.ws, ...G.extra }); });
  async function drawGlance() {
    const sec = doc.getElementById('overview');
    if (!sec || glanceBusy || sec.querySelector('.fl-glance')) return;
    glanceBusy = true; glanceTries++;
    try {
      const { D: d, E: ev } = page();
      const host = doc.createElement('div'); host.className = 'fl-host'; host.setAttribute('data-surface', SURFACES.glance);
      // the risk lead reads the core risk state: it travels on /api/market-live (.risk, the live layer's last read) with the price tape; the flags are the page's own feed
      const liveRisk = () => { const L = win.liveLayer?.payload?.() ?? null; return { risk: L?.risk ?? null, tape: L?.tape ?? null, flags: page().E?.['risk-flags'] ?? null }; };
      const input = { run: d?.run ?? null, ws: ev?.['world-stress'] ?? null, ranking: d?.ranking ?? null, biases: d?.ccy ?? null, events: d?.ev ?? null, dqText: doc.getElementById('dqchip')?.textContent ?? '', ...liveRisk() };
      host.innerHTML = paintGlance(input);   // first paint with what the page already holds
      G = { host, input, extra: {}, liveRisk };
      sec.insertBefore(host, sec.firstChild);
      // then the two feeds the page does not hold: the price read of strength and the unusual ranking (both cached for minutes by their own routes)
      const [strength, bundle, riskEnv, cot] = await Promise.all([loadStrength(getJson), getBundle({ fetchJson: getJson }), input.risk ? null : getJson('/api/core/risk-state'), getJson('/api/cot-state'), page().E?.['cb-pricing'] ? null : getJson('/api/cb-pricing').then(j => { if (j?.ok) cbpOwn = j; })]);
      if (cot?.ok) input.cot = cot;
      if (!input.risk && riskEnv?.data) input.risk = riskEnv;   // the live layer had not read yet: the core route itself (the same store)
      Object.assign(input, Object.fromEntries(Object.entries(liveRisk()).filter(([, v]) => v)));
      let rank = null, expected = null;
      if (bundle?.ok) { try { rank = rankBundle(bundle); const e = expectedByChance(rank.rows), st = standing(e.hits, unusualPast(bundle, { measures: e.measures })); expected = { hot: e.hits, usual: st?.median ?? null, lo: st?.lo ?? null, hi: st?.hi ?? null }; } catch { /* leave it out */ } }
      G.extra = { strength, rank, expected };
      if (host.isConnected) host.innerHTML = paintGlance({ ...input, ws: page().E?.['world-stress'] ?? input.ws, strength, rank, expected });
      // the world-stress feed can land after both paints (the tile then read "not available" beside a red STRESS strip, review 2026-11-27):
      // look again a few times and repaint once it is there
      if (!page().E?.['world-stress']) {
        let tries = 0;
        const again = () => { const ws = page().E?.['world-stress']; if (ws && host.isConnected) host.innerHTML = paintGlance({ ...input, ws, strength, rank, expected }); else if (++tries < 12 && host.isConnected) win.setTimeout(again, 5000); };
        win.setTimeout(again, 5000);
      }
    } finally {
      glanceBusy = false;
      // Overview was redrawn while the feeds were loading (the page does that as its own feeds arrive): the block went with it, so draw it again (a few tries at most)
      if (!sec.querySelector('.fl-glance') && sec.children.length > 2 && glanceTries < 6) win.setTimeout(drawGlance, 60); else if (sec.querySelector('.fl-glance')) glanceTries = 0;
    }
  }

  // the Regime tile follows the live layer: when a new /api/market-live read lands (every minute) the block is repainted in place from it, so the tile and
  // the header chip always print the same core word and the same equity leg (one source: the payload's .risk and .tape)
  win.addEventListener?.('marketlive', () => {
    if (!G?.host?.isConnected || glanceBusy) return;
    const now = Object.fromEntries(Object.entries(G.liveRisk()).filter(([, v]) => v));
    Object.assign(G.input, now);
    try { G.host.innerHTML = paintGlance({ ...G.input, ws: page().E?.['world-stress'] ?? G.input.ws, ...G.extra }); } catch (e) { win.console?.warn?.('flow glance', e); }
  });

  // ── F8 / F10 promoted links ──
  const promoRow = (host, items) => { const d = doc.createElement('div'); d.className = 'fl-promos'; d.setAttribute('data-surface', SURFACES.promos); d.setAttribute('data-host', host); d.innerHTML = items.map(promoHtml).join(''); return d; };
  function placePromos() {
    const put = (hostName, parent, where) => {
      if (!parent || parent.querySelector(`.fl-promos[data-host="${hostName}"]`)) return;
      const items = promosFor(hostName); if (!items.length) return;
      const row = promoRow(hostName, items);
      if (where?.parentNode === parent) parent.insertBefore(row, where); else if (where === 'start') parent.insertBefore(row, parent.firstChild); else parent.appendChild(row);
    };
    // the strength line and the filters come first on Assets; the link with no figures sits just above the cards (2026-12-29)
    const axr = doc.querySelector('#assets .ax-row'); put('assets', axr ?? doc.getElementById('assets'), axr ? 'end' : doc.getElementById('assetgrid') ?? 'start');
    put('macro', doc.getElementById('macro'), 'start');
    // under the level list it is about, not above the market itself (2026-12-29)
    const pair = doc.getElementById('pair'); if (pair?.querySelector('.tt-pick')) put('pair', pair.querySelector('.tt-lead-l') ?? pair, pair.querySelector('.tt-lead-l') ? 'end' : 'start');
    const ws = doc.getElementById('wstrip')?.firstElementChild; put('stress', ws, 'end');
    const st = doc.querySelector('[data-surface="panel.ov.strength"] .card'); put('strength', st, 'end');
  }

  // ── the slim "What drives this" ──
  // the analysts' marks and the site's call are two reads: when they point apart, the panel says which is the call
  const callLine = (inst, net) => {
    const c = win.deskCardOf?.(inst); if (!c?.call) return '';
    const lean = c.call === 'FLAT' && /lean (bullish|bearish)/i.exec(String(c.label ?? ''))?.[1]?.toLowerCase(), word = { LONG: 'long', SHORT: 'short', FLAT: 'flat, no call', 'NO VIEW': 'no view', UNAVAILABLE: 'unavailable' }[c.call] ?? 'no view';
    const side = c.call === 'LONG' || lean === 'bullish' ? 1 : c.call === 'SHORT' || lean === 'bearish' ? -1 : 0, apart = side && Math.abs(net) >= 1 && Math.sign(net) !== side;
    return `The site's call is separate: ${word}${lean ? ` (its layers lean ${lean})` : ''}.${apart ? ' The analysts\' marks point the other way: they read this morning\'s inputs one by one and do not feed the call.' : ''}`;
  };
  const olderLine = x => {
    const g = new Map(); for (const a of x.analysts ?? []) for (const k of a.gaps ?? []) g.set(k.id ?? k.feed, gapPhrase(k));
    const xs = [...g.values()]; return xs.length ? `Older or missing this morning: ${xs.slice(0, 6).join(', ')}${xs.length > 6 ? ` and ${xs.length - 6} more` : ''}.` : '';
  };
  function slimPair() {
    const pair = doc.getElementById('pair'); if (!pair) return;
    const full = pair.querySelector('.card.hd'); if (!full || full.dataset.slimmed) return;
    const inst = String(pair.querySelector('#tt-sel')?.value ?? '').toUpperCase(); if (!inst) return;
    const { D: d } = page(); if (!d?.run?.head?.ok) return;
    let x; try { x = directional(cardDrivers(d.run, inst, { cap: 12 })); } catch { return; }
    const m = slimDrivers(x, { analystLabel }); if (!m || !m.points) return;
    full.dataset.slimmed = '1';
    const market = typeof win.nice === 'function' ? win.nice(inst) : inst;
    const box = doc.createElement('div'); box.className = 'card fl-slim'; box.setAttribute('data-surface', SURFACES.slim);
    box.innerHTML = slimHtml(m, { market, summary: summaryLine(x.analysts, market), note: dollarLine(x, market), stanceFn: stance, call: callLine(inst, x.net), older: olderLine(x), emph: t => emphasise(t, esc) }) + '<button type="button" class="btn fl-more" aria-expanded="false">Read the full analysis</button>';
    full.parentNode.insertBefore(box, full);
    const btn = box.querySelector('.fl-more');
    const set = (isFull, remember = true) => {
      full.hidden = !isFull; box.querySelector('.fl-slim-body').hidden = isFull;
      btn.textContent = isFull ? 'Show the short version' : 'Read the full analysis'; btn.setAttribute('aria-expanded', String(isFull));
      if (remember) { try { store()?.setItem(SLIM_KEY, isFull ? 'full' : 'slim'); } catch { /* private window */ } }
    };
    btn.addEventListener('click', () => set(full.hidden));
    let pref = 'slim'; try { pref = store()?.getItem(SLIM_KEY) ?? 'slim'; } catch { /* private window */ }
    set(pref === 'full', false);
  }

  // ── density ──
  const getDensity = () => { try { return normaliseDensity(store()?.getItem(DENSITY_KEY)); } catch { return 'comfortable'; } };
  function applyDensity(v) {
    const d = normaliseDensity(v);
    doc.documentElement?.setAttribute?.('data-density', d);
    for (const b of doc.querySelectorAll?.('[data-density-btn]') ?? []) { b.textContent = d === 'dense' ? 'Density: dense' : 'Density: comfortable'; b.setAttribute('aria-pressed', String(d === 'dense')); }
    return d;
  }
  function setDensity(v) { const d = applyDensity(v); try { store()?.setItem(DENSITY_KEY, d); } catch { /* private window */ } try { win.dispatchEvent?.(new Event('deskdensity')); } catch { /* no events */ } return d; }
  function placeDensityButton() {
    const bar = doc.querySelector('#monitor .mon-bar'); if (!bar || bar.querySelector('[data-density-btn]')) return;
    bar.insertBefore(Object.assign(doc.createElement('span'), { innerHTML: '<button type="button" class="btn" data-density-btn data-surface="widget.density" title="Tighter rows and smaller type on the Monitor and the tables. Remembered in this browser. Also: DENSE on the command line."></button>' }).firstChild, bar.querySelector('.mon-stamp'));
    bar.querySelector('[data-density-btn]').addEventListener('click', () => setDensity(nextDensity(getDensity())));
    applyDensity(getDensity());
  }

  // ── start ──
  if (on(SURFACES.glance)) { done.glance = true; watch(doc.getElementById('overview'), drawGlance); }
  if (on(SURFACES.promos)) {
    done.promos = true;
    for (const id of ['assets', 'macro', 'pair', 'overview', 'wstrip']) watch(doc.getElementById(id), placePromos);
    placePromos();
  }
  if (on(SURFACES.slim)) { done.slim = true; watch(doc.getElementById('pair'), slimPair); }
  if (on(SURFACES.density)) { done.density = true; applyDensity(getDensity()); watch(doc.getElementById('monitor'), placeDensityButton); }
  win.deskFlow = { glance: () => drawGlance(), go, density: { get: getDensity, set: setDensity, toggle: () => setDensity(nextDensity(getDensity())) }, state: () => ({ ...done }) };
  return Object.values(done).some(Boolean) ? { done, destroy() { for (const o of observers) o.disconnect(); delete win.deskFlow; } } : null;
}
