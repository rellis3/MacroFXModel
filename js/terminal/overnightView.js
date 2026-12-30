// js/terminal/overnightView.js: the overnight strip on Today (2026-12-29, js/core/overnight.js): eight markets since 00:00 London, the Asia range where the core holds it, and the
// headline the What moved engine credits for the largest of them. Prices redraw with the live layer. The bond yield and the session ranges are read once and kept five minutes;
// What moved is the answer Today already holds (js/terminal/worldBoards.js), never a second read.
import { stripOf, largestOf, headlineOf } from '../core/overnight.js';
import { sparkSvg } from './liveLayer.js';
import { whenText } from './pairLead.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const sg = (v, dp, u) => `${Number(Math.abs(v).toFixed(dp)) === 0 ? '' : v > 0 ? '+' : '−'}${Math.abs(v).toFixed(dp)}${u}`;
const num = v => v.toLocaleString('en-GB', v >= 1000 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hm = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
const dated = t => String(t).replace(/\d{4}-\d{2}-\d{2}/g, d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }));
const OPENS = t => (t.id !== 'US10Y' && t.id !== 'DXY');

export function tileHtml(t, { top = false } = {}) {
  if (!t.ok) return `<div class="on-t"><span class="on-n">${E(t.name)}</span><b class="on-c muted">–</b><small class="muted">${E(t.why)}</small></div>`;
  const c = t.chg, cls = !fin(c) || Math.abs(c) < (t.bp ? 0.05 : 0.005) ? '' : t.bp ? 'yl' : c > 0 ? 'up' : 'dn';
  const chg = fin(c) ? (t.bp ? sg(c, 1, ' bp') : sg(c, 2, '%')) : t.shut ? 'shut' : '–', last = t.bp ? `${t.last.toFixed(2)}%` : num(t.last);
  const when = t.bp ? (t.shut ? `last price ${t.at ? whenText(t.at) : ''}` : `since the ${t.from ? whenText(t.from) : 'last'} bond close`) : t.stale && t.at ? `last price ${whenText(t.at)}` : '';
  const asia = t.asia ? `Asia${t.asia.partial ? ' so far' : ''} ${num(t.asia.low)} to ${num(t.asia.high)}${t.asia.where && !t.asia.partial ? `, now ${t.asia.where}` : ''}` : '';
  const inner = `<span class="on-n">${E(t.name)}${top ? '<i class="on-top" title="The largest percentage move of these eight tiles. At a glance and What moved rank every market by its move against its own usual day, so their leader can differ.">largest of these</i>' : ''}</span><b class="on-c mono ${cls}">${chg}</b><span class="on-l mono">${last}</span>${t.path ? sparkSvg(t.path, t.open, 120, 24) : ''}${when ? `<small class="muted">${E(when)}</small>` : ''}${asia ? `<small>${E(asia)}</small>` : ''}`;
  return OPENS(t) ? `<button type="button" class="on-t${top ? ' top' : ''}" data-lv-open="${t.id}" title="${E(`${t.name}: ${chg} since 00:00 London${fin(t.u) ? `, ${Math.abs(t.u).toFixed(1)} times its typical move` : ''}. Opens the market.`)}">${inner}</button>` : `<div class="on-t">${inner}</div>`;
}

export function stripHtml({ ml, ll, refs, moved, now } = {}) {
  const head = t => `<div class="on-h"><b>Overnight</b><span class="muted">${t}</span></div>`;
  if (!ml?.markets) return `${head('since 00:00 London')}<p class="muted">Loading the overnight moves…</p>`;
  const T = stripOf({ ml, ll, refs, now }), top = largestOf(T), h = headlineOf(top, moved, ml.date), noAsia = T.filter(t => t.ok && !t.asia && t.id !== 'DXY' && t.id !== 'US10Y');
  const at = Date.parse(ml.at ?? ''), anyAsia = T.some(t => t.asia);
  const say = !top ? '' : `<p class="on-say"><b>${E(top.name)}</b> moved most for its size of the markets here: ${sg(top.chg, 2, '%')}, ${Math.abs(top.u).toFixed(1)} times its typical move${Math.abs(top.u) < 0.5 ? ', so a quiet night' : ''}.${h.cause ? ` ${h.cause.time ? `${E(h.cause.time)}: ` : ''}“${E(h.cause.text)}” <span class="muted">(${E(h.cause.timing)}; ${fin(h.cause.chance) ? `an item would line up like this ${Math.round(h.cause.chance * 100)}% of the time by chance` : 'the timing fits, which is not proof'})</span>` : h.why ? ` <span class="muted">No headline: ${E(dated(h.why))}.</span>` : ''}</p>`;
  return `${head(`since 00:00 London${fin(at) ? `, prices at ${hm(at)}` : ''}${ml.open === false ? ', market shut' : ''}`)}<div class="on-g">${T.map(t => tileHtml(t, { top: t === top })).join('')}</div>${say}
<p class="on-foot muted">${anyAsia ? `Asia is 00:00 to 06:00 London; the site keeps that range for the S&amp;P 500, the Nasdaq and gold here${noAsia.length ? `, not for ${E(noAsia.map(t => t.name).join(', '))}` : ''}. ` : refs === undefined ? '' : 'No Asia range for today yet. '}Largest means against each market's own typical move, which DXY and the 10-year do not have here.</p>`;
}

// ── the page ──
if (typeof document !== 'undefined' && !globalThis.overnightStrip) {
  const S = {}, KEEP = 5 * 60_000, on = () => globalThis.deskSurfaceOn?.('panel.ov.overnight') !== false, vis = e => e && e.offsetParent !== null, box = () => document.querySelector('[data-overnight]');
  const need = async (k, url) => { const x = S[k]; if (x?.busy || (x && Date.now() - x.at < (x.v ? KEEP : 60_000))) return; S[k] = { ...(x ?? {}), busy: true, at: Date.now() }; let v = null; try { const r = await fetch(url, { credentials: 'same-origin' }); v = r.ok ? await r.json() : null; } catch { v = null; } S[k] = { at: Date.now(), v: v ?? x?.v ?? null }; paint(); };
  const val = k => (S[k]?.busy && !S[k].v ? undefined : S[k]?.v);
  function paint() {
    const b = box(), ml = globalThis.liveLayer?.payload?.() ?? null; if (!b || !on() || !vis(b)) return;
    const t = stripHtml({ ml, ll: val('ll'), refs: val('refs'), moved: globalThis.movedWhyData?.() ?? undefined, now: Date.now() }); if (b.innerHTML !== t) b.innerHTML = t; if (ml) b.classList.add('ready');
  }
  function draw() { const b = box(); if (document.hidden || !b || !on() || !vis(b)) return; need('ll', '/api/live-layer'); need('refs', '/api/core/session-refs'); paint(); }
  globalThis.overnightStrip = { draw };
  addEventListener('marketlive', draw); addEventListener('movedwhy', paint);
  addEventListener('deskasof', () => { delete S.ll; delete S.refs; draw(); });
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; if (vis(document.querySelector('[data-overnight]:not(.ready)'))) draw(); }, 150); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
}
