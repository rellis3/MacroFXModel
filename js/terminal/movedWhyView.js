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

const reactTxt = (c, unit) => (unit === 'bp' ? sg(c.react, 1, ' bp') : sg(c.react, 2, '%'));
const unusual = r => (r.unusual != null ? !!r.unusual : Math.abs(+r.z) >= 1);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function causeHtml(c, unit) {
  if (c.noReact) return `<li class="mw-c mw-flat mw-${esc(c.kind)}"><span class="mono mw-t">${esc(c.time ?? 'day')}</span> <span class="chip mw-k">${esc(KIND[c.kind] ?? c.kind)}</span> ${esc(c.text)} <span class="mw-nr" title="the market's move in the 30 minutes after: under a tenth of the day's move">· no reaction (${esc(reactTxt(c, unit))} in 30 min)</span></li>`;
  const react = fin(c.react) ? ` <span class="muted" title="the market's move in the 30 minutes after">(${reactTxt(c, unit)} in 30 min)</span>` : '';
  const read = c.readWith === true ? ' <span class="muted">· the read pointed this way</span>' : c.readWith === false ? ' <span class="muted">· the read pointed the other way</span>' : '';
  return `<li class="mw-c mw-${esc(c.kind)}"><span class="mono mw-t">${esc(c.time ?? 'day')}</span> <span class="chip mw-k">${esc(KIND[c.kind] ?? c.kind)}</span> ${esc(c.text)} <span class="muted">· ${esc(c.timing === 'moved it' ? 'the market moved after it' : c.after ? 'after the biggest part of the move, so not its cause' : c.timing)}</span>${react}${c.against ? ' <span class="mw-nr" title="the 30 minutes after it went against the day\'s direction, so it is unlikely to be the cause">· the market went the other way after</span>' : ''}${read}</li>`;
}

/** One mover. maxCauses > 0 is the short form (Today): the causes it reacted to, and a count of what printed without a reaction; 0 lists everything. */
export function moverHtml(r, { callOf = null, maxCauses = 0 } = {}) {
  const call = typeof callOf === 'function' && r.group !== 'yield' ? callOf(r.id) : null, dl = deskLine(call, r);
  const peak = r.peak ? `<span class="muted" title="the hour (at most) that moved most in the day's direction, M15 bars">biggest part ${esc(r.peak.fromHm)}–${esc(r.peak.toHm)}${fin(r.peak.share) ? (r.peak.share > 1 ? ` (${esc(sg(r.peak.move, r.unit === 'bp' ? 1 : 2, r.unit === 'bp' ? ' bp' : '%'))} in that hour, more than the net move: part was given back after)` : ` (${Math.round(r.peak.share * 100)}% of the move)`) : ''}</span>` : '<span class="muted" title="no intraday bars for this market: causes are matched by day only">day level</span>';
  const all = r.causes ?? [], short = maxCauses > 0, flat = all.filter(c => c.noReact), late = all.filter(c => !c.noReact && c.after), cs = short ? all.filter(c => !c.noReact && !c.after) : all;
  const shownC = short ? cs.slice(0, maxCauses) : cs, moreC = cs.length - shownC.length;
  const flatNote = (short && flat.length ? `<li class="mw-c mw-flat">${plural(flat.length, 'other item')} printed that session with no reaction (the World tab lists them)</li>` : '')
    + (short && late.length ? `<li class="mw-c mw-flat">${plural(late.length, 'item')} came after the biggest part of the move, so ${late.length === 1 ? 'it is' : 'they are'} not its cause (the World tab lists them)</li>` : '');
  const causes = cs.length ? `<ul class="mw-cs">${shownC.map(c => causeHtml(c, r.unit)).join('')}${moreC > 0 ? `<li class="mw-c muted">+${moreC} more matched (the World tab lists them)</li>` : ''}${flatNote}</ul>`
    : late.length ? `<div class="muted mw-none">no matched cause before the move: ${plural(late.length, 'item')} for this market came after its biggest part${flat.length ? `, and ${plural(flat.length, 'other')} drew no reaction` : ''}</div>`
    : flat.length ? `<div class="muted mw-none">no cause it reacted to: ${plural(flat.length, 'item')} printed that session and the market did not move on ${flat.length === 1 ? 'it' : 'them'}</div>`
      : '<div class="muted mw-none">no matched cause: nothing printed, said or headlined for it this session that we hold</div>';
  const rates = r.rates && !r.rates.pending ? `<div class="mw-rates muted">${esc(r.rates.text)}</div>` : '';
  const desk = dl ? `<div class="mw-desk"><span class="chip ev-row${dl.rel === 'against' ? ' gold' : ''}" title="Evidence, not a call: the market's call is the desk book's">${esc(dl.text)}</span></div>` : '';
  return `<div class="mw-row${unusual(r) ? '' : ' mw-ord'}" data-id="${esc(r.id)}"><div class="mw-hd"><b>${esc(r.label)}</b> <span class="mono ${cls(r.move)}">${esc(moveTxt(r))}</span> <span class="mono mw-z${Math.abs(r.z) >= 2 ? ' mw-zbig' : ''}" title="the move over the spread of this market's daily moves in the past year">z ${esc(sg(r.z, 1))}</span> ${peak}</div>${causes}${fin(r.chance) ? `<div class="muted mw-chance" title="How often at least one of as many items, placed at random times in the session, would have lined up with this move the same way">By chance alone an item would line up with this move ${Math.round(r.chance * 100)}% of the time, so ${r.chance >= 0.5 ? 'treat the match as weak' : 'the match is worth a look, not proof'}.</div>` : ''}${rates}${desk}</div>`;
}

/**
 * The panel. opts.max = unusual movers shown before "show all" (0 = every mover, the ordinary ones under a divider); opts.callOf = the call of record;
 * opts.surface = the data-surface id. A mover is unusual at |z| >= 1 (movedWhyCore UNUSUAL_Z): on a quiet day the panel says so instead of ranking noise.
 */
export function movedWhyHtml(data, { max = 5, callOf = null, surface = 'panel.ov.movedwhy', title = 'What moved and why', maxCauses = 0 } = {}) {
  const head = sub => `<div class="ch"><span class="lbl">${esc(title)}</span>${sub ? `<span class="r muted">${sub}</span>` : ''}</div>`;
  if (!data?.ok && !data?.movers) return `<div class="card mw-card" data-surface="${esc(surface)}">${head('')}<p class="muted">${esc(data?.error ?? 'The recap is not available yet.')}</p></div>`;
  const s = data.session ?? {}, movers = data.movers ?? [];
  // ONE "TODAY" PER PANEL, NAMED (2026-12-29): this recap's day is the trading session (from the New York close, 17:00 New York), so its moves are
  // measured from an earlier start than the tiles above it, which count from 00:00 London. The header says which.
  const s0 = data.session0, since = s0?.fromHm ? ` · ${s.mode === 'today' ? 'since' : 'from'} the New York close (${esc(s0.fromHm)} London ${esc(s0.fromDay ?? '')})` : '';
  const day = `<span title="This panel's day is the trading session: from the New York close (17:00 New York) to the next. The tiles above count from 00:00 London, so a move made between the two starts is in this panel's figure and not in theirs.">${s.mode === 'today' ? 'today so far' : 'last full day'} · ${esc(dayTxt(s.date))}${since}</span>`;
  if (!movers.length) return `<div class="card mw-card" data-surface="${esc(surface)}">${head(day)}<p class="muted">${esc((data.skipped ?? []).length && data.skipped.every(x => /no price|no print/.test(x.why ?? '')) ? 'No market has a price for this session yet: a holiday, or it has not opened.' : 'No market moved enough to rank (or no z yet) for this session.')}</p></div>`;
  const big = movers.filter(unusual), ord = movers.filter(r => !unusual(r)), row = r => moverHtml(r, { callOf, maxCauses });
  const nBig = data.unusual ?? big.length, sub = `${day} · ${nBig ? `${nBig} past an ordinary day's move` : 'nothing unusual'}`;
  const top = ord[0] ?? null, part = s.partial ? ' A part day is measured against full days, so early readings are small.' : '';
  const quiet = big.length ? '' : `<p class="mw-quiet"><b>Nothing unusual${s.partial ? ' so far' : ''}.</b> ${data.rankedPrices ? `None of the ${data.ranked} markets ranked here` : 'No market'} has moved more than one ordinary day's move${top ? `; the largest is ${esc(top.label)} ${esc(moveTxt(top))} (z ${esc(sg(top.z, 1))})` : ''}.${part}</p>`;
  const divider = ord.length && big.length ? '<div class="mw-div muted">Inside an ordinary day\'s move (under z 1)</div>' : '';
  const shown = max > 0 ? big.slice(0, max) : big, rest = max > 0 ? [...big.slice(max), ...ord] : [];
  const body = max > 0 ? shown.map(row).join('') : `${big.map(row).join('')}${divider}${ord.map(row).join('')}`;
  const more = rest.length ? `<div class="mw-more" hidden>${big.length > max ? big.slice(max).map(row).join('') : ''}${divider}${ord.map(row).join('')}</div><button class="btn mw-all" type="button" data-mw-all data-n="${movers.length}">Show all ${movers.length}</button>` : '';
  const pending = movers.some(r => r.rates?.pending) ? 'today\'s government yields are not published yet' : '';
  // say exactly what is covered: a market the live layer shows that could not be ranked is named with the reason, never silently absent
  const out = (data.skipped ?? []).filter(x => x.group && x.group !== 'yield'), outTxt = out.length ? `not ranked: ${out.slice(0, 6).map(x => `${x.label ?? x.id} (${x.why})`).join(', ')}${out.length > 6 ? ` and ${out.length - 6} more` : ''}` : '';
  const foot = [`ranked by z among ${data.ranked ?? movers.length} markets${data.rankedPrices ? ` (${data.rankedPrices} of the ${data.priceUniverse} prices, the rest government yields)` : ''}`, outTxt, data.heldBack ? `${data.heldBack} held-back release${data.heldBack === 1 ? '' : 's'} not used` : '', pending, s.why ?? ''].filter(Boolean).join(' · ');
  return `<div class="card mw-card" data-surface="${esc(surface)}">${head(sub)}${quiet}${body}${more}
<p class="muted mw-foot" title="${esc(data.note ?? '')}">${esc(foot)}. Coincidence in time, not proof; no model reads it.</p></div>`;
}

/** Wire the "show all" button inside `host` (idempotent). */
export function wireMovedWhy(host) {
  const b = host?.querySelector?.('[data-mw-all]'); if (!b || b.dataset.wired) return;
  b.dataset.wired = '1';
  b.addEventListener('click', () => { const m = host.querySelector('.mw-more'); if (!m) return; m.hidden = !m.hidden; b.textContent = m.hidden ? `Show all ${b.dataset.n}` : 'Show fewer'; });
}
