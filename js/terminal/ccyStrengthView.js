/**
 * Desk Terminal: THE currency strength board, price-based and live. ONE READ since 2026-12-22 (owner: "I don't want the same site showing
 * contradictory info"): the numbers are the core dataset's (/api/core/ccy-strength through js/terminal/ccyStrengthRead.js), with its quality checks.
 * Until then this board read the raw /api/ccy-strength, opened on a 1-HOUR window whose leader flipped twice in 30 seconds, and called its unit σ.
 *
 * Eight currencies as diverging bars from a centre line. The headline window is TODAY (since 00:00 London, adjusted for the time of day); 1H, 4H, 1D
 * and 1W are a switch on the same board, each labelled, never a second board. Every other window sits in small figures on each row, with a ghost
 * mark where the currency stood at the previous refresh. A leader or laggard is NAMED and glows only when its gap to the next currency is past the
 * window's noise floor; inside it the board says "no clear leader". The unit is "typical moves" (×): a median absolute move, about 0.67 of a
 * standard deviation (the footer states it; a notice says the unit was renamed, for the first week). The bars and rows SLIDE when new values land:
 * the board is drawn once and then only its style properties are updated, so the CSS transitions run.
 *
 * Ordering and size only; no direction or trade wording. Refreshed every ~60 seconds while the board is on screen.
 */
import { WINDOWS, KEYS, HEADLINE, UNIT, fmt, endsOf, describe, footer, firstAvailable, noticeOn, load as loadStrength, last as lastStrength } from './ccyStrengthRead.js';
import { esc, fin } from './boardViz.js';
import { lastDay } from './shutDay.js';

const ROW = 40;
const tone = v => (!fin(v) || Number(Math.abs(v).toFixed(1)) === 0 ? '' : v > 0 ? 'up' : 'dn');
const FLAG = { USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧', JPY: '🇯🇵', CHF: '🇨🇭', CAD: '🇨🇦', AUD: '🇦🇺', NZD: '🇳🇿' };

/** Geometry for one window: scale (typical moves at the track's edge), and per currency the bar's left / width in percent of the track. */
export function geometry(h, prevH) {
  if (!h?.available) return null;
  const max = Math.max(1.5, ...h.scores.map(s => Math.abs(s.score)), ...(prevH?.available ? prevH.scores.map(s => Math.abs(s.score)) : [0])) * 1.08;
  const pos = v => 50 + (v / max) * 50, e = endsOf(h);
  const rows = h.scores.map((s, i) => ({ ccy: s.ccy, score: s.score, rank: i, left: Math.min(pos(s.score), 50), width: Math.abs(pos(s.score) - 50), neg: s.score < 0,
    lead: e.leader?.ccy === s.ccy, lag: e.laggard?.ccy === s.ccy,
    ghost: prevH?.available ? pos(prevH.scores.find(x => x.ccy === s.ccy)?.score ?? 0) : null }));
  return { max, rows };
}

/** The "as of" stamp: the last price bar, in London time, whether the market is shut, and the core's quality word when it is not a pass. */
export function stampHtml(payload) {
  // a bar is named by its close, so the bar still forming is stamped a few minutes ahead: the stamp never passes the minute the board was built
  const last = Date.parse(payload?.asOf ?? ''), built = Date.parse(payload?.builtAt ?? ''), asOf = fin(last) ? new Date(fin(built) ? Math.min(last, built) : last) : null, q = payload?.quality;
  return `as of ${asOf ? asOf.toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '–'} London${payload?.closed ? ` · <span class="chip gold mkt-chip" title="${esc(payload.closeLabel ?? '')}">market closed · windows end at the close</span>` : ''}${q && q.status !== 'pass' ? ` · <span class="chip ${q.status === 'fail' ? 'dn' : 'gold'}" title="${esc(`The core's quality checks: ${q.issues.join('; ')}`)}">checks: ${esc(q.status)}</span>` : ''}${payload?.stale ? ` · <span class="chip gold" title="${esc(payload.staleWhy ?? '')}">stale</span>` : ''}`;
}

function otherWindows(payload, hz, ccy) {
  return WINDOWS.filter(x => x.key !== hz).map(x => { const v = payload.horizons?.[x.key]?.scores?.find(s => s.ccy === ccy)?.score; return `<span class="cs-o" title="${esc(x.words)}"><i>${esc(x.pill)}</i><b class="mono ${tone(v)}">${fmt(v, 1, false)}</b></span>`; }).join('');
}
const leadLine = h => { const e = endsOf(h); return e.text ? `<span class="cs-leadline ${e.leader || e.laggard ? '' : 'muted'}" data-cslead>${esc(e.text)}</span>` : ''; };
const windowLabel = (h, hz) => (hz === HEADLINE ? `${h?.day ? `${h.day} · 00:00 London to the last price` : 'Today · since 00:00 London'} · adjusted for time of day` : `${hz} window · ${h?.adjusted ? 'adjusted for time of day' : 'not adjusted for time of day'}`);

/** The whole board as a string. payload = ccyStrengthRead.fromCore(...), hz = the pill (default: today), prev = the previous payload (the ghost). Pure. */
export function boardHtml(payload, hz = HEADLINE, prev = null, now = Date.now()) {
  const head = `<div class="sec"><h2>Currency strength <span class="cs-tag">price-based, ${lastDay(globalThis.liveLayer?.payload?.()) ? 'last session' : 'live'}</span></h2><span class="lbl">how far each currency has moved against the other seven, in ${esc(UNIT.name)}: 1.0 is an ordinary move for the window</span></div>`;
  if (!payload) return `${head}<div class="card"><p class="muted">Loading the price bars…</p></div>`;
  if (!payload.ok) return `${head}<div class="card"><p class="muted">${esc(payload.error ?? 'currency strength is not available')}. No other strength read is shown in its place.</p></div>`;
  const h = payload.horizons?.[hz], g = geometry(h, prev?.horizons?.[hz]);
  const pills = `<div class="filters cs-pills" role="group" aria-label="Currency strength: window">${WINDOWS.map(x => `<button data-cshz="${x.key}" aria-pressed="${x.key === hz}" title="${esc(x.words)}${payload.horizons?.[x.key]?.available ? '' : ' (no reading yet)'}">${esc(x.pill)}</button>`).join('')}</div>`;
  const stamp = `<span class="cs-asof" data-csasof>${stampHtml(payload)}</span>`;
  const rows = g ? g.rows.map(r => `<div class="cs-row${r.lead ? ' cs-lead' : r.lag ? ' cs-lag' : ''}" data-ccy="${r.ccy}" style="top:${r.rank * ROW}px">
<span class="cs-n mono">${r.rank + 1}</span><span class="cs-c"><b>${r.ccy}</b></span>
<div class="cs-t" aria-hidden="true"><i class="cs-z"></i><i class="cs-g" style="left:${r.ghost ?? 50}%;${r.ghost == null ? 'opacity:0' : ''}"></i><i class="cs-b ${r.neg ? 'neg' : 'pos'}" style="left:${r.left}%;width:${r.width}%"></i></div>
<b class="mono cs-v ${tone(r.score)}">${fmt(r.score)}</b><span class="cs-os">${otherWindows(payload, hz, r.ccy)}</span></div>`).join('') : '';
  const body = g ? `<div class="cs-board" style="height:${g.rows.length * ROW}px" data-csbody>${rows}</div>` : `<p class="muted">${esc(h?.reason ?? 'no data for this window')}.</p>`;
  const notice = noticeOn(now) ? `<p class="cs-notice" data-csnotice><span class="chip gold">unit changed ${esc(UNIT.changed)}</span> now ${esc(UNIT.name)} (${esc(UNIT.short)}), was labelled ${esc(UNIT.was)}. The numbers did not change: the unit is a median absolute move, about ${UNIT.sdRatio} of a standard deviation, so the old label overstated.</p>` : '';
  return `${head}<div class="card" data-csroot data-mktboard><div class="ch"><span class="lbl" data-cswin>${esc(windowLabel(h, hz))}</span><span class="r">${pills} ${stamp}</span></div>
${notice}<p class="cs-head" data-cshead>${g ? leadLine(h) : ''}</p>
${body}
<details class="cs-foot"><summary class="muted" style="font-size:12px;cursor:pointer">The details: the unit, and how a leader is named</summary><p class="cs-say" data-cssay>${esc(describe(payload, hz) ?? '')}</p><p class="muted bv-note" data-csfoot>${esc(footer(payload, hz))} Each pair's move over the window is weighted by how quiet that pair normally is, and the eight scores are fitted so they sum to zero. The ghost dot is where the currency stood at the last refresh.${payload.anchored ? ' While the market is shut every window ends at the last price. These are the last prints, not a forecast, and it goes live by itself at the reopen.' : ''}</p></details></div>`;
}

// ── the live board: drawn once, then only updated, so the bars and rows slide ──────────────────────────────────────────────────────────────────────
const S = { payload: null, prev: null, hz: HEADLINE, root: null, at: 0, timer: null, loading: false, getJson: null };
const EVERY = 60e3;

function paint(first) {
  const root = S.root; if (!root?.isConnected) return;
  const fresh = boardHtml(S.payload, S.hz, S.prev);
  if (first || !root.querySelector('[data-csbody]')) { root.innerHTML = fresh; return; }
  // update in place: new bar geometry, new rank positions, new numbers; the CSS transitions animate it
  const h = S.payload?.horizons?.[S.hz], g = geometry(h, S.prev?.horizons?.[S.hz]);
  if (!g) { root.innerHTML = fresh; return; }
  for (const r of g.rows) {
    const row = root.querySelector(`[data-ccy="${r.ccy}"]`); if (!row) { root.innerHTML = fresh; return; }
    row.style.top = `${r.rank * ROW}px`;
    row.classList.toggle('cs-lead', r.lead); row.classList.toggle('cs-lag', r.lag);
    row.querySelector('.cs-n').textContent = r.rank + 1;
    const b = row.querySelector('.cs-b'); b.style.left = `${r.left}%`; b.style.width = `${r.width}%`; b.classList.toggle('neg', r.neg); b.classList.toggle('pos', !r.neg);
    const gh = row.querySelector('.cs-g'); gh.style.left = `${r.ghost ?? 50}%`; gh.style.opacity = r.ghost == null ? '0' : '';
    const v = row.querySelector('.cs-v'); v.textContent = fmt(r.score); v.className = `mono cs-v ${tone(r.score)}`;
    row.querySelector('.cs-os').innerHTML = otherWindows(S.payload, S.hz, r.ccy);
  }
  const put = (sel, html, text) => { const el = root.querySelector(sel); if (el) { if (text) el.textContent = html; else el.innerHTML = html; } };
  put('[data-cssay]', describe(S.payload, S.hz) ?? '', true);
  put('[data-cshead]', leadLine(h));
  put('[data-csasof]', stampHtml(S.payload));
}

async function load() {
  if (S.loading || !S.getJson) return; S.loading = true;
  try {
    const p = await loadStrength(S.getJson);
    if (p?.ok) { S.prev = S.payload?.asOf !== p.asOf || S.payload?.builtAt !== p.builtAt ? S.payload : S.prev; S.payload = p; S.at = Date.now(); if (!p.horizons?.[S.hz]?.available) S.hz = firstAvailable(p) ?? S.hz; paint(false); announce(); }
    else if (!S.payload) { S.payload = p ?? { ok: false, error: 'no answer' }; paint(true); }
  } catch (e) { if (!S.payload) { S.payload = { ok: false, error: e.message }; paint(true); } } finally { S.loading = false; }
}
// the grid under the board and the currency cards follow the board's window and numbers (one read, one switch)
function announce() { try { globalThis.dispatchEvent?.(new CustomEvent('ccystrength', { detail: { payload: S.payload, hz: S.hz } })); } catch { /* no window */ } }
function tick() {
  if (!S.root?.isConnected || document.hidden || S.root.offsetParent === null) return;        // only while the board is on screen
  if (Date.now() - S.at > EVERY) load();
}

/** Attach the live board to its slot (idempotent: the tab re-renders its slot, the state survives). */
export function mount(root, { getJson } = {}) {
  if (!root) return;
  S.root = root; S.getJson = getJson ?? S.getJson;
  if (!S.payload && lastStrength()?.ok) S.payload = lastStrength();
  paint(true);
  if (!root.dataset.csBound) {
    root.dataset.csBound = '1';
    root.addEventListener('click', e => { const b = e.target.closest?.('[data-cshz]'); if (!b || b.dataset.cshz === S.hz) return; S.hz = b.dataset.cshz; S.prev = null; paint(true); announce(); if (Date.now() - S.at > 20e3) load(); });
  }
  if (!S.timer) S.timer = setInterval(tick, 20e3);
  // the shell tells the boards when the FX week opens or shuts (js/terminal/marketStateView.js): rebuild at once so the windows move from the close back to now
  if (!S.mktBound && typeof window !== 'undefined') { S.mktBound = true; window.addEventListener('marketstate', () => { S.at = 0; load(); }); }
  if (!S.payload || Date.now() - S.at > EVERY) load(); else announce();
}
export const _state = S;

/** The one-line summary shown where the board is not (Overview, Insight, Assets): the strongest and weakest on the headline window (today), by the
 *  same noise-floor rule as the board, and the link to the one currency strength board (Currencies tab). Falls to 1D, 4H, 1W, 1H only when today has
 *  no reading (just after midnight London). Pure. payload = ccyStrengthRead.fromCore(...). */
export const SUMMARY_ORDER = [HEADLINE, '1D', '4H', '1W', '1H'];
/** The rest of the line in words: the runners-up, how far the ends stand clear and the gap a name needs, so a leader that comes and goes reads as a close race. */
function nextText(h, e) {
  const s = h.scores ?? [], fl = h.noise?.floor; if (s.length < 4) return '';
  const g = (a, b) => Math.abs(a.score - b.score).toFixed(2), x = r => `${r.ccy} ${fmt(r.score)}`, need = Number.isFinite(fl) ? ` (a name needs ${fl.toFixed(2)})` : '';
  const top = e.leader ? `next ${x(s[1])}` : `top two ${x(s[0])}, ${x(s[1])}, ${g(s[0], s[1])} apart${need}`;
  const bot = e.laggard ? `next weakest ${x(s.at(-2))}` : `bottom two ${x(s.at(-1))}, ${x(s.at(-2))}, ${g(s.at(-1), s.at(-2))} apart${need}`;
  return `${top} · ${bot} · ${h.words}; × = one typical currency move over that time`;
}
export function summaryLineHtml(payload, { label = `Currency strength · price, ${UNIT.name}` } = {}) {
  const hz = payload?.ok ? firstAvailable(payload, SUMMARY_ORDER) : null;
  const go = '<button type="button" class="btn cs-go" data-open-strength>open the currency strength board →</button>';
  if (!payload?.ok || !hz) return `<div class="card cs-line"><span class="lbl">${esc(label)}</span><span class="muted">${esc(payload?.error ?? 'the price read is not available right now')}</span>${go}</div>`;
  const h = payload.horizons[hz], e = endsOf(h), w = WINDOWS.find(x => x.key === hz);
  const one = (x, word) => (x ? `${word} <b class="${tone(x.score)}">${FLAG[x.ccy] ?? ''} ${esc(x.ccy)} ${fmt(x.score)}</b>` : `<span class="muted">no clear ${word === 'strongest' ? 'leader' : 'laggard'}</span>`);
  return `<div class="card cs-line"><span class="lbl">${esc(label)}</span><span title="${esc(`${w?.words ?? hz}. ${UNIT.definition} A leader or laggard is named only past the window's noise floor (${h.noise ? h.noise.floor.toFixed(2) : '?'}${UNIT.short}).`)}">${esc(w?.pill ?? hz)}: ${h.flat ? '<span class="muted">no currency has moved</span>' : `${one(e.leader, 'strongest')} · ${one(e.laggard, 'weakest')}`}</span>${h.flat ? '' : `<span class="muted" style="font-size:12px">${esc(nextText(h, e))}</span>`}${go}</div>`;
}
