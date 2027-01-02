// js/terminal/movedWhyView.js: draws "What moved and why" (/api/moved-why, js/terminal/movedWhyCore.js on the server). Pure HTML builders plus one mount
// helper; tested in movedWhyCore.test.mjs. Today (Overview) shows the top 5 under "The desk's views" with "show all"; the World tab shows every mover.
// Each row: the market, the move (% or bp, green / red only on the move), its z (neutral: how unusual, not which way), the causes with their times
// (London), the "rates moved too" line, and where the desk's call of record (callOfRecord.callOf) sits against the move. Evidence, not a call.
import { esc, cls } from './fxPerfView.js';
import { leansOn } from './leansOff.js';
import { deskLine } from './movedWhyCore.js';

const fin = v => v != null && Number.isFinite(+v);
const sg = (v, dp, u = '') => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(dp)}${u}` : '–');
const moveTxt = r => (r.unit === 'bp' ? sg(r.move, 1, ' bp') : sg(r.move, 2, '%'));
const KIND = { release: 'data', news: 'news', cb: 'central bank' };
const dayTxt = iso => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');

const reactTxt = (c, unit) => (unit === 'bp' ? sg(c.react, 1, ' bp') : sg(c.react, 2, '%'));
const unusual = r => (r.unusual != null ? !!r.unusual : Math.abs(+r.z) >= 1);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function causeHtml(c, unit, seen = null, label = '') {
  // one story, printed once per panel: a headline already written out under an earlier market is named, with this market's own timing and reaction (2026-12-29)
  const first = seen?.get(c.text); if (seen && !first) seen.set(c.text, label);
  if (first) c = { ...c, text: `the same item as under ${first}` };
  if (c.noReact) return `<li class="mw-c mw-flat mw-${esc(c.kind)}"><span class="mono mw-t">${esc(c.time ?? 'day')}</span> <span class="chip mw-k">${esc(KIND[c.kind] ?? c.kind)}</span> ${esc(c.text)} <span class="mw-nr" title="the market's move in the 30 minutes after: under a tenth of the day's move">· no reaction (${esc(reactTxt(c, unit))} in 30 min)</span></li>`;
  const react = fin(c.react) ? ` <span class="muted" title="the market's move in the 30 minutes after">(${reactTxt(c, unit)} in 30 min)</span>` : '';
  const read = c.readWith === true ? ` <span class="muted">· the headline's own read pointed the way the day went${c.against ? ', price did not follow it' : ''}</span>` : c.readWith === false ? ' <span class="muted">· the headline\'s own read pointed the other way</span>' : '';
  return `<li class="mw-c mw-${esc(c.kind)}"><span class="mono mw-t">${esc(c.time ?? 'day')}</span> <span class="chip mw-k">${esc(KIND[c.kind] ?? c.kind)}</span> ${esc(c.text)} <span class="muted">· ${esc(c.after ? (c.laterPush ? 'after the biggest part of the move: it came before a second, smaller push' : 'after the biggest part of the move, so not its cause') : c.timing)}</span>${react}${c.against ? ' <span class="mw-nr" title="the 30 minutes after it went against the day\'s direction, so it is unlikely to be the cause">· the market went the other way after</span>' : ''}${read}</li>`;
}

/** The headline that belongs to the market itself is offered first (31 Dec 2026: a euro headline stood as the reason for oil). */
const OWN_RX = { BRENT: /\b(oil|crude|brent|wti|opec)\b/i, WTI: /\b(oil|crude|brent|wti|opec)\b/i, GOLD: /\bgold\b/i, SILVER: /\bsilver\b/i, COPPER: /\bcopper\b/i, NATGAS: /natural gas|natgas/i };
const ownFirst = (id, cs) => { const rx = OWN_RX[id]; return rx ? [...cs].sort((a, b) => rx.test(b.text) - rx.test(a.text)) : cs; };
/** The mover in one plain line: when the biggest part came, and what the site holds beside it. */
export function plainMove(r) {
  const rx = OWN_RX[r.id], c = (r.causes ?? []).find(x => !x.noReact && !x.after && !x.against && (!rx || rx.test(x.text))), pk = r.peak ? `the biggest part came between ${r.peak.fromHm} and ${r.peak.toHm}, ` : '';
  // an official yield is one figure a day, so nothing can be said to have come before or after it (31 Dec 2026: "after this at 19:20", with a headline at 17:19 already naming the rise)
  if (r.unit === 'bp' && !r.peak) return `This is one official figure a day, so the figure itself cannot be timed (News follows our live estimate through the day). ${c ? `From the day\u2019s headlines${c.time ? `, at ${c.time}` : ''}: ${c.text}${/[.!?]$/.test(c.text) ? '' : '.'}` : 'No clear cause in what the site holds.'}`;
  const t = `${pk}${c ? `${!c.time ? 'on the day of this' : r.peak && /^\d\d:\d\d$/.test(c.time) && c.time > r.peak.fromHm && c.time <= r.peak.toHm ? `and this came out at ${c.time}` : `after this at ${c.time}`}: ${c.text}` : 'with no clear cause in what the site holds'}`;
  return `${t[0].toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? '' : '.'}`;
}
/** One mover. maxCauses > 0 is the short form (Today): the causes it reacted to, and a count of what printed without a reaction; 0 lists everything. */
export function moverHtml(r, { callOf = null, maxCauses = 0, seen = null } = {}) {
  const call = typeof callOf === 'function' && r.group !== 'yield' && leansOn() ? callOf(r.id) : null, dl = deskLine(call, r);
  const peak = r.peak ? `<span class="muted" title="the hour (at most) that moved most in the day's direction, M15 bars">biggest part ${esc(r.peak.fromHm)}–${esc(r.peak.toHm)}${fin(r.peak.share) ? (r.peak.share > 1 ? ` (${esc(sg(r.peak.move, r.unit === 'bp' ? 1 : 2, r.unit === 'bp' ? ' bp' : '%'))} in that hour, more than the net move: part was given back after)` : ` (${Math.round(r.peak.share * 100)}% of the move)`) : ''}</span>` : '<span class="muted" title="no intraday bars for this market: causes are matched by day only">day level</span>';
  const all = ownFirst(r.id, r.causes ?? []), short = maxCauses > 0, flat = all.filter(c => c.noReact), late = all.filter(c => !c.noReact && c.after), cs = short ? all.filter(c => !c.noReact && !c.after) : all;
  const shownC = short ? cs.slice(0, maxCauses) : cs, moreC = cs.length - shownC.length;
  const flatNote = (short && flat.length ? `<li class="mw-c mw-flat">${plural(flat.length, 'other item')} printed that session with no reaction (the World tab lists them)</li>` : '')
    + (short && late.length ? `<li class="mw-c mw-flat">${plural(late.length, 'item')} came after the biggest part of the move, so ${late.length === 1 ? 'it is' : 'they are'} not its cause (the World tab lists them)</li>` : '');
  const causes = cs.length ? `<ul class="mw-cs">${shownC.map(c => causeHtml(c, r.unit, seen, r.label)).join('')}${moreC > 0 ? `<li class="mw-c muted">+${moreC} more matched (the World tab lists them)</li>` : ''}${flatNote}</ul>`
    : late.length ? `<div class="muted mw-none">no matched cause before the move: ${plural(late.length, 'item')} for this market came after its biggest part${flat.length ? `, and ${plural(flat.length, 'other')} drew no reaction` : ''}</div>`
    : flat.length ? `<div class="muted mw-none">no cause it reacted to: ${plural(flat.length, 'item')} printed that session and the market did not move on ${flat.length === 1 ? 'it' : 'them'}</div>`
      : '<div class="muted mw-none">no matched cause: nothing printed, said or headlined for it this session that we hold</div>';
  const rates = r.rates && !r.rates.pending ? `<div class="mw-rates muted">${esc(r.rates.text)}</div>` : '';
  const desk = dl && dl.rel !== 'flat' ? `<div class="mw-desk"><span class="chip ev-row${dl.rel === 'against' ? ' gold' : ''}" title="Evidence, not a call: the market's call is the desk book's">${esc(dl.text)}</span></div>` : '';
  // the same market's figure on the cards and the tape counts from 00:00 London: both are printed, each with its start
  const mid = fin(r.sinceMidnight) ? ` <span class="muted mono" title="The same market measured from 00:00 London, the figure on its asset card and on the price tape. The first figure counts from the New York close, two hours or so earlier.">(${esc(sg(r.sinceMidnight, 2, '%'))} since 00:00 London)</span>` : '';
  return `<div class="mw-row${unusual(r) ? '' : ' mw-ord'}" data-id="${esc(r.id)}"><div class="mw-hd"><b>${esc(r.label)}</b> <span class="mono ${cls(r.move)}">${esc(moveTxt(r))}</span>${mid}</div>${r.group1 ? `<p class="mw-say">${esc(r.group1)}</p>` : ''}<p class="mw-say">${esc(plainMove(r))}</p><details class="tdy-n mw-work" data-fold="mw-${esc(r.id)}"><summary>The details: how unusual it is, every matched item and its timing</summary><div class="mw-hd"><span class="mono mw-z${Math.abs(r.z) >= 2 ? ' mw-zbig' : ''}" title="the move over the spread of this market's daily moves in the past year">z ${esc(sg(r.z, 1))}</span> ${peak}</div>${causes}${fin(r.chance) ? `<div class="muted mw-chance" title="How often at least one of as many items, placed at random times in the session, would have lined up with this move the same way">By chance alone an item would line up with this move ${Math.round(r.chance * 100)}% of the time, so ${r.chance >= 0.5 ? 'treat the match as weak' : 'the match is worth a look, not proof'}.</div>` : ''}${rates}${desk}</details></div>`;
}

/** THE ONE "WHAT MOVED" LEAD (site map section 3, 2026-12-30): three panels each named a different biggest mover because each used its own measure. The lead line of this
 *  card is the same ranking At a glance prints: the net move since 00:00 London in u, largest first. net = [{ key, u }] (js/terminal/flowCore.js movedOf rows). */
export function netHtml(net) {
  if (!net?.length) return '';
  return `<p class="mw-swing" title="Where each market stands now against its 00:00 London open, in u (that market's usual move from the open). This is the ranking At a glance uses. The rows below ask a different question: how unusual the move is against that market's own past year (z), counted from the New York close."><span class="lbl">Moved most since 00:00 London</span> ${net.map(r => `<b>${esc(r.key)}</b> <span class="mono ${cls(r.u)}">${esc(sg(r.u, 2, 'u'))}</span>`).join(' · ')} <span class="muted">· the same three as At a glance</span></p>`;
}

/** The day's largest swings from the 00:00 London open, held or not: a second fact beside the ranking of net moves (movedWhyCore daySwings). */
export function swingsHtml(sw) {
  if (!sw?.rows?.length) return '';
  const one = r => `<b>${esc(r.label)}</b> ${r.dir > 0 ? 'rose as much as' : 'fell as much as'} <span class="mono">${esc(sg(Math.abs(r.pct), 2, '%').replace('+', ''))}</span> <span class="muted mono">(${Math.abs(r.u).toFixed(1)}× a usual day)</span>, now <span class="mono ${cls(r.nowPct)}">${esc(sg(r.nowPct, 2, '%'))}</span>${r.gaveBack >= 1 ? ' <span class="chip gold">all given back</span>' : r.roundTrip ? ` <span class="chip gold">${Math.round(r.gaveBack * 100)}% given back</span>` : ''}`;
  return `<p class="mw-swing" title="The furthest each market went from its 00:00 London open today, on the side it went furthest, against where it is now. u = that market's usual move from the open, the unit on the asset cards. The rows below rank only where price stands now, so a move that came back is seen here and not there."><span class="lbl">Largest swings today, since 00:00 London</span> ${sw.rows.map(one).join(' · ')}</p>`;
}

/** US and Canadian yields that moved the same way are one story, so they take one row (panel review, 1 Jan 2027: four rows said it four times). Null with fewer than two. */
export function yieldStory(big) {
  const ys = big.filter(r => r.group === 'yield' && /^(USD|CAD)/.test(r.id)), lead = ys[0]; if (!lead) return null; const same = ys.filter(r => Math.sign(r.move) === Math.sign(lead.move)); if (same.length < 2) return null;
  const own = same.some(r => /^CAD/.test(r.id)) ? 'US and Canadian yields' : 'US yields', pts = v => `${v > 0 ? '+' : '\u2212'}${(Math.abs(v) / 100).toFixed(2)}`, big1 = Math.max(...same.map(r => Math.abs(r.z)));
  return { lead, ids: new Set(same.map(r => r.id)), row: { ...lead, label: own, group1: `${same.map(r => `${r.label.replace(/(\d+)y$/, '$1-year')} ${pts(r.move)}`).join(', ')}. The biggest is ${big1.toFixed(1)} times its usual day. ${lead.move > 0 ? 'Higher US yields usually lift the dollar and weigh on gold.' : 'Lower US yields usually weigh on the dollar and help gold.'}` } };
}
/**
 * The panel. opts.max = unusual movers shown before "show all" (0 = every mover, the ordinary ones under a divider); opts.callOf = the call of record;
 * opts.surface = the data-surface id. A mover is unusual at |z| >= 1 (movedWhyCore UNUSUAL_Z): on a quiet day the panel says so instead of ranking noise.
 */
export function movedWhyHtml(data, { max = 5, callOf = null, surface = 'panel.ov.movedwhy', title = 'What moved and why', maxCauses = 0, dedupe = false, net = null, groupYields = false } = {}) {
  const head = sub => `<div class="ch"><span class="lbl">${esc(title)}</span>${sub ? `<span class="r muted">${sub}</span>` : ''}</div>`;
  if (!data?.ok && !data?.movers) return `<div class="card mw-card" data-surface="${esc(surface)}">${head('')}<p class="muted">${esc(data?.error ?? 'The recap is not available yet.')}</p></div>`;
  const s = data.session ?? {}, movers = data.movers ?? [];
  // ONE "TODAY" PER PANEL, NAMED (2026-12-29): this recap's day is the trading session (from the New York close, 17:00 New York), so its moves are
  // measured from an earlier start than the tiles above it, which count from 00:00 London. The header says which.
  const s0 = data.session0, since = s0?.fromHm ? ` · ${s.mode === 'today' ? 'since' : 'from'} the New York close (${esc(s0.fromHm)} London ${esc(s0.fromDay ?? '')})` : '';
  const day = `<span title="This panel's day is the trading session: from the New York close (17:00 New York) to the next. The tiles above count from 00:00 London, so a move made between the two starts is in this panel's figure and not in theirs.">${s.mode === 'today' ? 'today so far' : 'last full day'} · ${esc(dayTxt(s.date))}${since}</span>`;
  if (!movers.length) return `<div class="card mw-card" data-surface="${esc(surface)}">${head(day)}<p class="muted">${esc((data.skipped ?? []).length && data.skipped.every(x => /no price|no print/.test(x.why ?? '')) ? 'No market has a price for this session yet: a holiday, or it has not opened.' : 'No market moved enough to rank (or no z yet) for this session.')}</p></div>`;
  const yl = groupYields ? yieldStory(movers.filter(unusual)) : null, big = movers.filter(unusual).filter(r => !yl || r === yl.lead || !yl.ids.has(r.id)).map(r => (r === yl?.lead ? yl.row : r)), ord = movers.filter(r => !unusual(r)), seen = max > 0 && !dedupe ? null : new Map(), row = r => moverHtml(r, { callOf, maxCauses, seen });
  const nBig = data.unusual ?? big.length, sub = `${day} · ${nBig ? `${nBig} moved more than a usual day` : 'nothing unusual'}`;
  const top = ord[0] ?? null, part = s.partial ? ' A part day is measured against full days, so early readings are small.' : '';
  const quiet = big.length ? '' : `<p class="mw-quiet"><b>Nothing unusual${s.partial ? ' so far' : ''}.</b> ${data.rankedPrices ? `None of the ${data.ranked} markets ranked here` : 'No market'} has moved more than one ordinary day's move${top ? `; the largest is ${esc(top.label)} ${esc(moveTxt(top))} (${esc(Math.abs(top.z).toFixed(1))} times a usual day)` : ''}.${part}</p>`;
  const divider = ord.length && big.length ? '<div class="mw-div muted">Inside an ordinary day\'s move </div>' : '';
  // the World tab (max 0): every unusual mover, then the ordinary ones folded; a quiet day is the sentence and the three largest
  const full = !(max > 0), keepOrd = full && !big.length ? 3 : 0;
  const shown = full ? [...big, ...ord.slice(0, keepOrd)] : big.slice(0, max), restBig = full ? [] : big.slice(max), restOrd = ord.slice(keepOrd), rest = [...restBig, ...restOrd];
  const body = shown.map(row).join('');
  const more = rest.length ? `<div class="mw-more" hidden>${restBig.map(row).join('')}${divider}${restOrd.map(row).join('')}</div><button class="btn mw-all" type="button" data-mw-all data-n="${movers.length}" data-all="${esc(nBig > movers.length ? `Show the top ${movers.length} of ${nBig}` : `Show all ${movers.length}`)}">${nBig > movers.length ? `Show the top ${movers.length} of ${nBig}` : `Show all ${movers.length}`}</button>` : '';
  const pending = movers.some(r => r.rates?.pending) ? 'some countries have not published their official yield for that day yet' : '';
  // say exactly what is covered: a market the live layer shows that could not be ranked is named with the reason, never silently absent
  const out = (data.skipped ?? []).filter(x => x.group && x.group !== 'yield'), outTxt = out.length ? `not ranked: ${out.slice(0, 6).map(x => `${x.label ?? x.id} (${x.why})`).join(', ')}${out.length > 6 ? ` and ${out.length - 6} more` : ''}` : '';
  const foot = [`ranked by how unusual each move is for its market, among ${data.ranked ?? movers.length} markets${data.rankedPrices ? ` (${data.rankedPrices} of the ${data.priceUniverse} prices${data.ranked > data.rankedPrices ? ', the rest government yields' : ''})` : ''}`, outTxt, data.heldBack ? `${data.heldBack} held-back release${data.heldBack === 1 ? '' : 's'} not used` : '', pending, s.why ?? ''].filter(Boolean).join(' · ');
  return `<div class="card mw-card" data-surface="${esc(surface)}">${head(sub)}${netHtml(net)}${quiet}${swingsHtml(data.swings)}${net?.length && body ? '<p class="mw-swing"><span class="lbl">Most unusual against its own past year, since the New York close</span></p>' : ''}${body}${more}
<p class="muted mw-foot" title="${esc(data.note ?? '')}">${esc(foot)}. Coincidence in time, not proof; no model reads it.</p></div>`;
}

/** Wire the "show all" button inside `host` (idempotent). */
export function wireMovedWhy(host) {
  const b = host?.querySelector?.('[data-mw-all]'); if (!b || b.dataset.wired) return;
  b.dataset.wired = '1';
  const set = open => { const m = host.querySelector('.mw-more'); if (!m) return; m.hidden = !open; b.textContent = open ? 'Show fewer' : (b.dataset.all ?? `Show all ${b.dataset.n}`); };
  // the reader's choice is kept on the host, so the five-minute redraw does not shut the list again
  if (host.dataset.mwOpen === '1') set(true);
  b.addEventListener('click', () => { const open = !!host.querySelector('.mw-more')?.hidden; host.dataset.mwOpen = open ? '1' : ''; set(open); });
}
