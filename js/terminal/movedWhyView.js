// js/terminal/movedWhyView.js: draws "What moved and why" (/api/moved-why, js/terminal/movedWhyCore.js on the server). Pure HTML builders plus one mount
// helper; tested in movedWhyCore.test.mjs. Today (Overview) shows the top 5 under "The desk's views" with "show all"; the World tab shows every mover.
// Each row: the market, the move (% or bp, green / red only on the move), its z (neutral: how unusual, not which way), the causes with their times
// (London), the "rates moved too" line, and where the desk's call of record (callOfRecord.callOf) sits against the move. Evidence, not a call.
import { esc, cls } from './fxPerfView.js';
import { deskLine } from './movedWhyCore.js';

const fin = v => v != null && Number.isFinite(+v);
const sg = (v, dp, u = '') => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(dp)}${u}` : '–');
const moveTxt = r => (r.unit === 'bp' ? sg(r.move, 1, ' bp') : sg(r.move, 2, '%'));
const KIND = { release: 'data', news: 'news', cb: 'central bank' };
const dayTxt = iso => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');

function causeHtml(c, unit) {
  const react = fin(c.react) ? ` <span class="muted" title="the market's move in the 30 minutes after">(${unit === 'bp' ? sg(c.react, 1, ' bp') : sg(c.react, 2, '%')} in 30 min)</span>` : '';
  const read = c.readWith === true ? ' <span class="muted">· the read pointed this way</span>' : c.readWith === false ? ' <span class="muted">· the read pointed the other way</span>' : '';
  return `<li class="mw-c mw-${esc(c.kind)}"><span class="mono mw-t">${esc(c.time ?? 'day')}</span> <span class="chip mw-k">${esc(KIND[c.kind] ?? c.kind)}</span> ${esc(c.text)} <span class="muted">· ${esc(c.timing)}</span>${react}${read}</li>`;
}

export function moverHtml(r, { callOf = null, maxCauses = 0 } = {}) {
  const call = typeof callOf === 'function' && r.group !== 'yield' ? callOf(r.id) : null, dl = deskLine(call, r);
  const peak = r.peak ? `<span class="muted" title="the hour (at most) that moved most in the day's direction, M15 bars">biggest part ${esc(r.peak.fromHm)}–${esc(r.peak.toHm)}${fin(r.peak.share) ? ` (${Math.round(r.peak.share * 100)}% of the move)` : ''}</span>` : '<span class="muted" title="no intraday bars for this market: causes are matched by day only">day level</span>';
  const cs = r.causes ?? [], shownC = maxCauses > 0 ? cs.slice(0, maxCauses) : cs, moreC = cs.length - shownC.length;
  const causes = cs.length ? `<ul class="mw-cs">${shownC.map(c => causeHtml(c, r.unit)).join('')}${moreC > 0 ? `<li class="mw-c muted">+${moreC} more matched (the World tab lists them)</li>` : ''}</ul>` : '<div class="muted mw-none">no matched cause: nothing printed, said or headlined for it this session that we hold</div>';
  const rates = r.rates ? `<div class="mw-rates muted">${esc(r.rates.text)}</div>` : '';
  const desk = dl ? `<div class="mw-desk"><span class="chip ev-row${dl.rel === 'against' ? ' gold' : ''}" title="Evidence, not a call: the market's call is the desk book's">${esc(dl.text)}</span></div>` : '';
  return `<div class="mw-row" data-id="${esc(r.id)}"><div class="mw-hd"><b>${esc(r.label)}</b> <span class="mono ${cls(r.move)}">${esc(moveTxt(r))}</span> <span class="mono mw-z${Math.abs(r.z) >= 2 ? ' mw-zbig' : ''}" title="the move over the spread of this market's daily moves in the past year">z ${esc(sg(r.z, 1))}</span> ${peak}</div>${causes}${rates}${desk}</div>`;
}

/** The panel. opts.max = rows shown before "show all" (0 = all); opts.callOf = the call of record; opts.surface = the data-surface id. */
export function movedWhyHtml(data, { max = 5, callOf = null, surface = 'panel.ov.movedwhy', title = 'What moved and why', maxCauses = 0 } = {}) {
  const head = sub => `<div class="ch"><span class="lbl">${esc(title)}</span>${sub ? `<span class="r muted">${sub}</span>` : ''}</div>`;
  if (!data?.ok && !data?.movers) return `<div class="card mw-card" data-surface="${esc(surface)}">${head('')}<p class="muted">${esc(data?.error ?? 'The recap is not available yet.')}</p></div>`;
  const s = data.session ?? {}, movers = data.movers ?? [];
  const sub = `${s.mode === 'today' ? 'today so far' : 'last full day'} · ${esc(dayTxt(s.date))}`;
  if (!movers.length) return `<div class="card mw-card" data-surface="${esc(surface)}">${head(sub)}<p class="muted">No market moved enough to rank (or no z yet) for this session.</p></div>`;
  const shown = max > 0 ? movers.slice(0, max) : movers, rest = max > 0 ? movers.slice(max) : [];
  const more = rest.length ? `<div class="mw-more" hidden>${rest.map(r => moverHtml(r, { callOf, maxCauses })).join('')}</div><button class="btn mw-all" type="button" data-mw-all data-n="${movers.length}">Show all ${movers.length}</button>` : '';
  const foot = [`ranked by z among ${data.ranked ?? movers.length} markets`, data.heldBack ? `${data.heldBack} held-back release${data.heldBack === 1 ? '' : 's'} not used` : '', s.why ?? ''].filter(Boolean).join(' · ');
  return `<div class="card mw-card" data-surface="${esc(surface)}">${head(sub)}${shown.map(r => moverHtml(r, { callOf, maxCauses })).join('')}${more}
<p class="muted mw-foot" title="${esc(data.note ?? '')}">${esc(foot)}. Coincidence in time, not proof; no model reads it.</p></div>`;
}

/** Wire the "show all" button inside `host` (idempotent). */
export function wireMovedWhy(host) {
  const b = host?.querySelector?.('[data-mw-all]'); if (!b || b.dataset.wired) return;
  b.dataset.wired = '1';
  b.addEventListener('click', () => { const m = host.querySelector('.mw-more'); if (!m) return; m.hidden = !m.hidden; b.textContent = m.hidden ? `Show all ${b.dataset.n}` : 'Show fewer'; });
}
