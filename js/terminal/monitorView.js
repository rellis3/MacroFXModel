// js/terminal/monitorView.js: the DOM half of the MONITOR tab (the rules are monitorCore.js, the memory and saving monitorState.js).
// A dense, sortable, keyboard-friendly table of the markets you picked with live columns. Click a row to select the market (linked selection:
// the Pair page, chart and Replay follow when it is on); Enter or a double click opens the Pair page. Refreshes every minute while the tab is on screen.
// Everything shown is a description (size, age, the morning card as written); the Desk call column says in its tooltip that direction is context only.
//
// A PREVIEW feature (registry id tab.monitor): js/terminal/terminalFeel.js only loads this file when the session may see that surface.
import { monitorSayHtml } from './tabsPlain.js';
import { dayWords, lastDay } from './shutDay.js';
import { STARTERS, VIEW_COLUMNS, TRADE_COLUMNS, IMPACTS, buildRows, sortRows, fmtPrice, fmtPct, fmtU, rowsToTable, callText, sizeText, entryText, invalText } from './monitorCore.js';
import { createMonitorState, FAV_MONITOR } from './monitorState.js';
import { ALL_INSTRUMENTS, instLabel } from './commandCore.js';
import { TAGS } from '../volClockCore.js';
import { mergedLevels, nearestLevels } from './cardTidy.js';
import { plainLines } from './fxMorningCore.js';
import { oldForecast } from './forecastRecord.js';
import { distText } from './pairLead.js';
import { optionLevels } from './textFacts.js';
import { sparkSvg } from './liveLayer.js';
import { leansOn } from './leansOff.js';
import { memFold } from './memFold.js';
import { clockState } from '../marketClock.js';
import { tagWords } from '../core/rangeLine.js';   // which daily range line a figure is on ('' while the switch is off)
const cols = () => VIEW_COLUMNS.filter(c => c.id !== 'call' || leansOn());   // the call is in Record (owner, 2027-01-01)

export const REFRESH_MS = 60_000;
/** The US 2-year yield's own move on the day the prices are from, or null: the usual cause behind a list of dollar pairs that all moved one way. */
const usYield = win => { const i = win.deskStoryInputs?.(), r = (i?.monitor?.sections ?? []).flatMap(s => s.rows ?? []).find(x => x.id === 'USD2y'); return r?.ok && !r.stale && r.asOf === i?.live?.date && Number.isFinite(r.d1) ? r.d1 : null; };
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// green or red only for a move the row prints: "0.00%" has no colour
const toneOf = v => (v >= 0.005 ? 'up' : v <= -0.005 ? 'dn' : '');
const localStore = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export function httpApi(win = window) {
  const call = async (method, body) => {
    const r = await win.fetch('/api/desk-monitors', { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
    let j = null; try { j = await r.json(); } catch { /* not JSON */ }
    return j ?? { ok: false, error: `The server answered ${r.status}.` };
  };
  return { list: () => call('GET'), post: b => call('POST', b) };
}
const getJson = async (win, url) => { try { const r = await win.fetch(url, { credentials: 'same-origin' }); return r.ok ? await r.json() : null; } catch { return null; } };

/** Fetch bars with a small pool so forty markets do not open forty connections at once. */
export async function loadBars(win, items, pool = 6) {
  const out = {}, queue = items.slice();
  await Promise.all(Array.from({ length: Math.min(pool, queue.length) }, async () => {
    while (queue.length) { const inst = queue.shift(); const j = await getJson(win, `/api/desk-bars?inst=${encodeURIComponent(inst)}&tf=1h&days=4`); if (j?.ok && Array.isArray(j.bars)) out[inst] = { bars: j.bars, asOf: j.asOf }; }
  }));
  return out;
}

export function mountMonitor({ doc = document, win = window, api = httpApi(win), store = localStore(), ask = (m, d) => win.prompt(m, d), sure = m => win.confirm(m), now = () => Date.now() } = {}) {
  const sec = doc.getElementById('monitor');
  if (!sec || sec.dataset.mounted) return null;
  sec.dataset.mounted = '1';
  const state = createMonitorState({ api, store, favourites: () => win.deskFavourites?.list?.() ?? [] });
  const owner = !win.deskIsViewer?.();
  sec.innerHTML = `<div class="mon-bar" role="toolbar" aria-label="Monitor">
<label class="mon-l" for="mon-pick">Monitor</label><select id="mon-pick"></select>
${owner ? '<button type="button" class="btn" data-mon="save">Save</button><button type="button" class="btn" data-mon="saveas">Save as…</button><button type="button" class="btn" data-mon="delete">Delete</button>' : ''}
<span class="mon-sep"></span>
<label class="mon-l" for="mon-add">Add a market</label><input id="mon-add" list="mon-list" autocomplete="off" spellcheck="false" placeholder="EURUSD, GOLD, NQ…"><datalist id="mon-list">${ALL_INSTRUMENTS.map(k => `<option value="${esc(k)}">${esc(instLabel(k))}</option>`).join('')}</datalist>
<button type="button" class="btn" data-mon="add">Add</button>
<span class="mon-sep"></span><label class="mon-l" for="mon-imp">Next release</label><select id="mon-imp">${IMPACTS.map(i => `<option value="${i.id}">${esc(i.label)}</option>`).join('')}</select>
<span class="mon-sep"></span><span id="mon-tools" class="mon-tools"></span><span id="mon-stamp" class="mon-stamp muted"></span>
</div><div id="mon-note" class="mon-note" role="status" aria-live="polite"></div><div id="mon-say"></div><div class="mon-wrap"><table class="mon-t" id="mon-t" aria-label="Monitor"></table></div><div id="mon-lv" data-mon-levels></div><div id="mon-tf"></div>
<p class="tt-note">Every column describes size, age or the desk card as it stands (the morning book with the session updates): how big a move is expected and how much is used, not which way; u is the day's usual move from the 00:00 London open for that market, as on the asset cards. Direction is context only. Click a row to select the market; Enter opens its Pair page.</p>`;
  const $ = s => sec.querySelector(s);
  const pick = $('#mon-pick'), table = $('#mon-t'), noteEl = $('#mon-note'), stampEl = $('#mon-stamp'), addEl = $('#mon-add'), impEl = $('#mon-imp');
  let data = { bars: {}, vc: null, events: [], at: 0 }, sortCol = null, sortDir = 1, open = false, timer = null, flash = '', busy = false, selInst = null;
  let impact = 'headline'; try { const v = store?.getItem?.('deskMonitorImpact'); if (IMPACTS.some(i => i.id === v)) impact = v; } catch { /* default */ }
  if (impEl) impEl.value = impact;

  const rows = () => {
    const closed = !clockState(now()).open;
    const r = buildRows({ items: state.current.items, bars: data.bars, vc: data.vc, ru: data.ru, cards: win.deskCardsAll?.() ?? {}, live: win.liveLayer?.payload?.()?.markets ?? data.live ?? null, events: data.events, now: now(), closed, impact });
    return sortCol ? sortRows(r, sortCol, sortDir) : r;
  };
  const hm = ms => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
  function drawBar() {
    const cur = state.current;
    pick.innerHTML = `<optgroup label="Built in">${state.allNames().slice(0, STARTERS.length).map(n => `<option value="${esc(n)}"${n === cur.name && cur.source === 'starter' ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`
      + (state.favouriteItems().length ? `<optgroup label="Your favourites"><option value="${esc(FAV_MONITOR)}"${cur.name === FAV_MONITOR && cur.source === 'new' ? ' selected' : ''}>${esc(FAV_MONITOR)}</option></optgroup>` : '')
      + (state.saved.length ? `<optgroup label="Saved by the desk">${state.saved.map(l => `<option value="${esc(l.name)}"${l.name === cur.name && cur.source === 'saved' ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</optgroup>` : '')
      + (cur.source === 'new' && !(cur.name === FAV_MONITOR && state.favouriteItems().length) ? `<optgroup label="Open now"><option value="" selected>${esc(cur.name)} (not saved)</option></optgroup>` : '');
    const del = sec.querySelector('[data-mon="delete"]'); if (del) del.disabled = cur.source !== 'saved';
    noteEl.textContent = flash || state.note || (state.dirty && owner ? 'Unsaved changes. Save keeps them for the whole desk.' : '');
  }
  const cell = (r, id) => {
    switch (id) {
      case 'inst': return `<th scope="row" class="l"><b class="mono">${esc(r.inst)}</b>${String(r.label).toUpperCase() === r.inst ? '' : ` <span class="muted">${esc(r.label)}</span>`}</th>`;
      case 'last': return `<td class="n mono">${fmtPrice(r.last)}</td>`;
      case 'day': return `<td class="n mono ${toneOf(r.dayPct)}"${r.dayPct == null ? ' title="no live price for this market since 00:00 London"' : ''}><b>${fmtPct(r.dayPct)}</b>${r.dayU == null ? '' : ` <span class="muted">${fmtU(r.dayU)}</span>`}</td>`;
      case 'chg': return r.chgPct == null ? `<td class="n muted" title="There is no price 24 hours before this one: the market was shut then.">${esc(r.why.chg ?? '–')}</td>` : `<td class="n mono ${toneOf(r.chgPct)}">${fmtPct(r.chgPct)}</td>`;
      case 'used': return `<td class="n mono" data-ru title="${esc(r.used == null ? (r.why.used ?? '') : `${r.usedMode === 'last' ? 'The last finished session' : 'So far today'}: range used ${Math.round(r.used * 100)}% of the forecast median day (high-low)${r.usedOf?.forecastDate ? `, forecast of ${r.usedOf.forecastDate}` : ''}${r.usedOf?.line ? ` (${tagWords(r.usedOf.line)})` : ''}${r.usedOf?.basis === 'hl_median' ? ' (older median line: no fitted ladder for this market)' : ''}. The same number as the asset cards (the core's one definition).`)}">${r.used == null ? '–' : `<span class="mon-bar-u"><i style="width:${Math.min(100, Math.round(r.used * 50))}%"></i></span>${Math.round(r.used * 100)}%`}</td>`;
      case 'iv': { const t = TAGS[r.tag]; return `<td class="n mono" title="${esc(r.ratio == null ? (r.why.iv ?? '') : `${t?.plain ?? ''}. How much, not which way.`)}">${r.ratio == null ? '–' : r.ratio.toFixed(2)}${t ? ` <span class="mon-tag">${esc(t.label.toLowerCase())}</span>` : ''}</td>`; }
      case 'call': return r.call ? `<td class="l mono ${r.call.sign > 0 ? 'up' : r.call.sign < 0 ? 'dn' : ''}" title="The desk book's card as it stands (with any session update). Direction is context only, never a signal.">${r.call.sign > 0 ? '▲' : r.call.sign < 0 ? '▼' : '◆'} ${esc(callText(r.call))}</td>` : '<td class="l muted" title="The desk book has no card for this market today.">no card</td>';
      case 'entry': return r.dist?.entry ? `<td class="n mono${r.dist.entry.side === 'in' ? ' gold' : ''}" title="${esc(r.dist.ok ? 'Distance from the entry zone, in u.' : 'Distance from the entry zone, in u. This card\'s plan levels do not fit together (see the card).')}">${esc(entryText(r.dist))}${r.dist.ok ? '' : ' ⚠'}</td>` : '<td class="n muted">–</td>';
      case 'inval': return r.dist?.invalid != null ? `<td class="n mono${r.dist.invalid <= 0 ? ' dn' : ''}" title="Room before the invalidation level, in u.">${esc(invalText(r.dist))}</td>` : '<td class="n muted">–</td>';
      case 'next': return r.next ? `<td class="l" title="${esc(r.next.label)}"><span class="mono">${esc(r.next.ccy)}</span> ${esc(r.next.label)} <span class="muted">${esc(r.next.when)}</span></td>` : '<td class="l muted">–</td>';
      case 'age': return `<td class="n mono mon-age ${esc(r.age.state)}" title="${r.age.state === 'shut' ? 'The market is shut: this is the last print.' : 'How old the quote is.'}">${esc(r.age.text)}${r.age.state === 'shut' ? ' <span class="muted">shut</span>' : ''}</td>`;
      default: return '<td></td>';
    }
  };
  function drawTable() {
    const rs = rows();
    const th = cols().map(c => `<th scope="col" class="${c.align}" aria-sort="${sortCol === c.id ? (sortDir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="mon-sort" data-sort="${c.id}" title="${esc(c.help)}">${esc(c.label)}${sortCol === c.id ? (sortDir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
    const ctl = r => `<td class="mon-ctl"><button type="button" class="mon-x" data-up="${esc(r.inst)}" aria-label="Move ${esc(r.inst)} up" title="Move up">↑</button><button type="button" class="mon-x" data-dn="${esc(r.inst)}" aria-label="Move ${esc(r.inst)} down" title="Move down">↓</button><button type="button" class="mon-x" data-rm="${esc(r.inst)}" aria-label="Remove ${esc(r.inst)}" title="Remove">✕</button></td>`;
    table.innerHTML = `<thead><tr>${th}<th class="mon-ctl" scope="col"><span class="sr">Move or remove</span></th></tr></thead><tbody>${rs.length ? rs.map(r => `<tr tabindex="0" data-inst="${esc(r.inst)}" aria-selected="${r.inst === selInst}">${cols().map(c => cell(r, c.id)).join('')}${ctl(r)}</tr>`).join('') : `<tr><td colspan="${cols().length + 1}" class="muted">Nothing here yet: add a market above.</td></tr>`}</tbody>`;
    const sayEl = $('#mon-say'), sayT = dayWords(monitorSayHtml(rs.map(r => r.inst), win.liveLayer?.payload?.()?.markets ?? data.live, usYield(win)), win.liveLayer?.payload?.() ?? null); if (sayEl && sayEl.innerHTML !== sayT) sayEl.innerHTML = sayT;
    drawLevels(rs);
    drawTrade(rs);
    stampEl.textContent = data.at ? `${clockState(now()).open ? 'updated' : 'market shut · as at'} ${hm(data.at)} London` : 'loading…';
  }
  // where price stands today: the nearest level each side (the same merged list, and the same words, as the market's Pair page), yesterday's range and the
  // three sessions, all from the live read the page already holds (2026-12-29)
  // the days by name: on a Friday holiday "yesterday's range" was Wednesday's (panel review, 1 Jan 2027)
  const wday = d => (/^\d{4}-\d{2}-\d{2}$/.test(d ?? '') ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }) : '');
  const LVX = { px: v => fmtPrice(v), one: (inst, r, last, side, wait) => (r ? `<b class="mono">${fmtPrice(r.price)}</b> <span${r.labels.length > 1 ? ` title="Also at this price: ${esc(r.labels.slice(1).join(', '))}"` : ''}>${esc(plainLines(r.labels[0]))}${r.labels.length > 1 ? ` and ${r.labels.length - 1} more` : ''}</span> <span class="muted mono">${esc(distText(inst, r.price - last))}${r.traded ? ' · traded' : ''}</span>` : `<span class="muted">no level held ${side} the price${wait ? ': today\'s forecast lines come with the morning run' : ''}</span>`) };
  function drawLevels(rs) {
    const box = sec.querySelector('#mon-lv'); if (!box) return;
    const live = win.liveLayer?.payload?.()?.markets ?? data.live ?? {}, cards = win.deskCardsAll?.() ?? {}, u = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`;
    const sess = s => (s && Number.isFinite(s.hiU) && Number.isFinite(s.loU) ? `<td class="n mono" title="high and low of the session, in u from today's open">${u(s.loU)} to ${u(s.hiU)}</td>` : '<td class="n muted">–</td>');
    const payload = win.liveLayer?.payload?.() ?? null, shutDayOf = () => lastDay(payload, now()), today0 = shutDayOf() ?? 'Today', pd = wday(rs.map(r => live[r.inst]?.ref?.pdDate).filter(Boolean).sort().at(-1)) || 'Yesterday';
    const row = r => {
      const m = live[r.inst], lead = `<th scope="row" class="l"><b class="mono">${esc(r.inst)}</b></th>`;
      if (!m) return `<tr data-inst="${esc(r.inst)}">${lead}<td colspan="7" class="l muted">not in the live read</td></tr>`;
      const card = win.deskQlike?.cardOf?.(r.inst, cards[r.inst] ?? null)?.card ?? cards[r.inst] ?? null, own = shutDayOf(), pday = wday(m.ref?.pdDate), base = mergedLevels(card, m, optionLevels(r.inst)),
        // while shut, the finished session's own high and low are the nearest levels of all, and were missing
        lv = own && Number.isFinite(m.hi) && Number.isFinite(m.lo) ? [...base, { price: m.hi, labels: [`${own}'s high`] }, { price: m.lo, labels: [`${own}'s low`] }].sort((a, b) => b.price - a.price) : base,
        name = x => x && { ...x, labels: x.labels.map(l => (pday ? String(l).replace(/\byesterday(['\u2019]s)/gi, `${pday}$1`) : l)) }, nl0 = nearestLevels(lv, m.last), nl = { above: name(nl0.above), below: name(nl0.below) }, y = m.ref, at = y && y.pdh > y.pdl ? (m.last - y.pdl) / (y.pdh - y.pdl) : null, wait = !!oldForecast(card?.levels, m, now());
      return `<tr data-inst="${esc(r.inst)}">${lead}<td class="l">${sparkSvg(m.path, m.open, 90, 22)}</td><td class="l mon-lvc">${LVX.one(r.inst, nl.above, m.last, 'above', wait)}</td><td class="l mon-lvc">${LVX.one(r.inst, nl.below, m.last, 'below', wait)}</td><td class="n mono"${y?.pdDate ? ` title="${esc(y.pdDate)}: low to high"` : ''}>${y ? `${fmtPrice(y.pdl)} – ${fmtPrice(y.pdh)}${at == null ? '' : at > 1 ? ' <span class="mon-tag">above it</span>' : at < 0 ? ' <span class="mon-tag">below it</span>' : ' <span class="mon-tag">inside</span>'}` : '–'}</td>${sess(m.sess?.asia)}${sess(m.sess?.london)}${sess(m.sess?.ny)}</tr>`;
    };
    const th = (l, t = '', c = 'l') => `<th class="${c}" scope="col"${t ? ` title="${esc(t)}"` : ''}>${l}</th>`;
    const html = rs.length ? memFold({ id: 'monitor.levels', title: `Levels and sessions, ${today0 === 'Today' ? 'today' : today0}`, open: true,
      preview: `the nearest level each side, ${pd}'s range and the three sessions`,
      body: `<div class="mon-wrap"><table class="mon-t mon-lv" aria-label="Levels and sessions today"><thead><tr>${th('Market')}${th(today0)}${th('Nearest above', 'Forecast lines, today\'s and yesterday\'s high and low, the week open and the headline option levels, the same list as the market\'s Pair page. Reference prices, not entries.')}${th('Nearest below')}${th(`${pd}'s range`, 'The low and high of the finished day before the one on the page, and whether price is inside it now.', 'n')}${th('Asia, u', 'Low to high of the session in u from the 00:00 London open.', 'n')}${th('London, u', '', 'n')}${th('New York, u', '', 'n')}</tr></thead><tbody>${rs.map(row).join('')}</tbody></table></div>${(d => (d ? `<p class="tt-note" data-mon-wait>${esc(d)}</p>` : ''))(rs.some(r => oldForecast(cards[r.inst]?.levels, live[r.inst], now())) ? 'The forecast lines on the page are still the last run\'s, so none is counted here as a nearest level. Today\'s come with the morning desk run, about 06:55 London on a weekday.' : '')}` }) : '';
    if (box.innerHTML !== html) box.innerHTML = html;
  }
  // bias first (owner 2026-11-29): the size and the distances to the plan's entry and invalidation are the trade layer, in the one
  // "Levels & trade plan" fold under the table (js/terminal/biasLead.js), closed unless this viewer opened it
  function drawTrade(rs) {
    const box = sec.querySelector('#mon-tf'); if (!box) return;
    const withPlan = rs.filter(r => r.call?.size != null || r.dist);
    const body = withPlan.length ? `<div class="mon-wrap"><table class="mon-t"><thead><tr><th class="l" scope="col">Market</th><th class="n" scope="col" title="The card's size (the risk desk's daily decision)">Size</th>${TRADE_COLUMNS.map(c => `<th scope="col" class="${c.align}" title="${esc(c.help)}">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${withPlan.map(r => `<tr><th scope="row" class="l"><b class="mono">${esc(r.inst)}</b></th><td class="n mono">${esc(r.call ? sizeText(r.call) : '') || '–'}</td>${TRADE_COLUMNS.map(c => cell(r, c.id)).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">No market here has a sized card with a plan today.</p>';
    const html = !withPlan.length ? '' : win.biasLead?.foldHtml(body, { hint: 'size, distance to the entry zone and to the invalidation' }) ?? '';
    if (box.innerHTML !== html) box.innerHTML = html;
  }
  const render = () => { drawBar(); drawTable(); };

  async function refresh() {
    if (busy || !open) return; busy = true;
    try {
      const items = state.current.items;
      const noLive = !win.liveLayer?.payload?.()?.markets;
      const [bars, vc, cal, ru, ml] = await Promise.all([loadBars(win, items), getJson(win, '/api/vol-clock'), getJson(win, '/api/core/event-calendar'), getJson(win, '/api/core/range-used'), noLive ? getJson(win, '/api/market-live') : null]);
      // the one calendar (core event-calendar); the page's own copy when this read failed
      data = { bars, vc: vc?.ok === false ? null : vc, ru: ru?.data ?? null, live: ml?.markets ?? null, events: cal?.data?.rows ?? win.deskCalendar?.() ?? [], at: now() };
    } catch { /* keep what we had */ }
    busy = false; if (open) drawTable();
  }
  function enter() { if (open) return; open = true; state.refresh(); render(); refresh(); timer = win.setInterval(() => { if (!doc.hidden) refresh(); }, REFRESH_MS); }
  function leave() { open = false; if (timer) win.clearInterval(timer); timer = null; }

  const say = (r, ok = '') => { flash = r?.ok ? ok : (r?.error ?? ''); drawBar(); if (r?.ok && ok) win.setTimeout?.(() => { flash = ''; drawBar(); }, 4000); };
  function pickRow(inst) { selInst = inst; if (win.deskSelection?.set) win.deskSelection.set({ inst }, 'monitor'); drawTable(); }
  sec.addEventListener('click', async e => {
    const t = e.target, q = s => t.closest?.(s);
    const sort = q('[data-sort]'); if (sort) { const c = sort.dataset.sort; if (sortCol === c) sortDir = -sortDir; else { sortCol = c; sortDir = c === 'inst' || c === 'next' || c === 'age' ? 1 : -1; } drawTable(); return; }
    const up = q('[data-up]'), dn = q('[data-dn]'), rm = q('[data-rm]');
    if (up) { sortCol = null; state.move(up.dataset.up, -1); return; }
    if (dn) { sortCol = null; state.move(dn.dataset.dn, 1); return; }
    if (rm) { state.removeItem(rm.dataset.rm); return; }
    const m = q('[data-mon]');
    if (m) {
      const a = m.dataset.mon;
      if (a === 'add') { const r = state.add(addEl.value); if (r.ok) { addEl.value = ''; refresh(); } say(r); return; }
      if (a === 'save') { let r = await state.save(); if (r.needName) { const n = ask('Name this monitor (shared with the desk):', ''); if (n) r = await state.save(n); else return; } say(r, `Saved as "${state.current.name}".`); return; }
      if (a === 'saveas') { const n = ask('Save this monitor as (shared with the desk):', state.current.source === 'saved' ? state.current.name : ''); if (n) say(await state.save(n), `Saved as "${n}".`); return; }
      if (a === 'delete') { if (sure(`Delete "${state.current.name}" for everyone on the desk?`)) say(await state.remove(), 'Deleted.'); return; }
    }
    const row = q('tr[data-inst]');
    if (row && !q('button')) pickRow(row.dataset.inst);
  });
  sec.addEventListener('dblclick', e => { const row = e.target.closest?.('tr[data-inst]'); if (row) win.openPairPage?.(row.dataset.inst); });
  sec.addEventListener('keydown', e => {
    const row = e.target.closest?.('tr[data-inst]');
    if (e.target === addEl && e.key === 'Enter') { e.preventDefault(); sec.querySelector('[data-mon="add"]').click(); return; }
    if (!row || e.target !== row) return;
    if (e.key === 'Enter') { e.preventDefault(); win.openPairPage?.(row.dataset.inst); }
    else if (e.key === ' ') { e.preventDefault(); pickRow(row.dataset.inst); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); (e.key === 'ArrowDown' ? row.nextElementSibling : row.previousElementSibling)?.focus?.(); }
  });
  pick.addEventListener('change', () => { const r = state.load(pick.value); say(r); if (r.ok) refresh(); });
  impEl?.addEventListener('change', () => { impact = impEl.value; try { store?.setItem?.('deskMonitorImpact', impact); } catch { /* fine */ } if (open) drawTable(); });
  const unsubSel = win.deskSelection?.subscribe?.(({ sel }) => { if (sel?.inst && sel.inst !== selInst) { selInst = sel.inst; if (open) drawTable(); } });
  state.subscribe(() => { if (open) { render(); } else drawBar(); });
  const tabBtns = [...doc.querySelectorAll('#tabs [data-t]')], onTab = e => { const b = e.currentTarget ?? e.target; if (b.dataset.t === 'monitor') win.setTimeout(enter, 0); else leave(); };
  for (const b of tabBtns) b.addEventListener('click', onTab);

  win.deskMonitor = {
    show: name => { const r = name ? state.load(name) : { ok: true }; if (r.ok) refresh(); return r; },
    add: w => { const r = state.add(w); if (r.ok) refresh(); say(r); return r; },
    table: () => rowsToTable(rows()), name: () => state.current.name, state,
    setTools: html => { $('#mon-tools').innerHTML = html; },
  };
  state.init().then(() => { render(); if (doc.querySelector('#tabs [data-t="monitor"]')?.getAttribute('aria-selected') === 'true') enter(); });
  return { state, enter, leave, destroy() { leave(); unsubSel?.(); for (const b of tabBtns) b.removeEventListener('click', onTab); delete win.deskMonitor; sec.innerHTML = ''; delete sec.dataset.mounted; } };
}
