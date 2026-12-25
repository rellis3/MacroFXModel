// js/terminal/oiPracticeView.js: the DOM half of the OI Replay tab's practice account (owner 2026-12-20): the order ticket, the open trades and resting
// orders, the record, the right-click price menu and the trade lines on the chart. The rules (who fills when, at what price) are oiPracticeCore.js.
// PRACTICE ONLY: this file makes no network request of any kind. The account lives in this browser (localStorage).
//
// attachOiPractice(x): x = { host (the panel), menu (the right-click menu box), wrap (the chart box), win, store, fmt(price), series(), redraw(),
//   view() -> { replay, blind, pair, date, T (clock, chart seconds), i, i1, tradable: '' | reason it cannot be traded }, barAt(i), levels() }.
// The tab calls: startDay(), clock(fromI, toI), rewind(), leaveDay(), paint(), draw(g), destroy().
import * as P from './oiPracticeCore.js';
import { markToMarket, gbp } from './practiceCore.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fin = v => v != null && v !== '' && Number.isFinite(+v);
const num = s => { const v = String(s ?? '').replace(/,/g, '').trim(); return v === '' ? null : Number.isFinite(+v) ? +v : NaN; };
const SIDE = { 1: 'Buy', '-1': 'Sell' }, TYPE = { market: 'market', limit: 'limit', stop: 'stop' };
const REASON = { stop: 'stopped out', target: 'target reached', closed: 'closed by hand', 'day end': 'closed at the day end', rewound: 'closed when the clock went back', left: 'closed on leaving the day', abandoned: 'left open: counted as a full loss' };

export function attachOiPractice(x) {
  const { host, menu, wrap, win, store } = x;
  const loaded = P.loadAccount(store);
  let acc = loaded.acc, cur = null, note = loaded.abandoned ? `${loaded.abandoned} trade${loaded.abandoned > 1 ? 's were' : ' was'} left open when the page was closed and counted as a full loss.` : '', armed = false;
  const d = { side: 1, type: 'market', price: '', stop: '', target: '', risk: '100' };
  const save = () => P.saveAccount(store, acc);
  if (loaded.abandoned) save();

  host.innerHTML = `<div class="or-h"><span class="or-k">Practice ticket</span><span class="muted">practice pounds · no real orders</span></div>
<div class="op-acct" id="op-acct"></div>
<p class="muted or-note" id="op-off"></p>
<div class="op-form" id="op-form">
<div class="op-sides"><button type="button" class="op-side op-sell" data-side="-1">Sell <b id="op-bid"></b></button><button type="button" class="op-side op-buy" data-side="1">Buy <b id="op-ask"></b></button></div>
<span class="or-seg" id="op-type" role="group" aria-label="Order type">${P.ORDER_TYPES.map(([k, lab]) => `<button type="button" data-type="${k}" aria-pressed="false">${lab}</button>`).join('')}</span>
<div class="op-grid">
<label class="op-f">Entry price<input id="op-price" inputmode="decimal" autocomplete="off"></label>
<label class="op-f">Risk, £<input id="op-risk" inputmode="decimal" autocomplete="off" value="100"></label>
<label class="op-f">Stop-loss<input id="op-stop" inputmode="decimal" autocomplete="off" placeholder="needed: it sets the size"></label>
<label class="op-f">Take-profit<input id="op-target" inputmode="decimal" autocomplete="off" placeholder="optional"></label>
</div>
<div class="op-snap" id="op-snap"></div>
<div class="op-sum" id="op-sum"></div>
<div class="op-err" id="op-err" role="alert"></div>
<button type="button" class="btn op-place" id="op-place"></button>
</div>
<div class="op-note" id="op-note" role="status" aria-live="polite"></div>
<div class="op-tbl" id="op-pos"></div>
<details class="op-hist" id="op-hist"><summary>Record, history and the fill rules</summary><div id="op-histbody"></div><p class="muted or-note">Practice only. You decide at the clock, so a market order fills at the next candle's open, never at the close you just saw. A limit fills at its price on a later candle, never better. Each trade is sized so the stop loses the risk you set; fills pay half a conservative spread each way. A candle that reaches both the stop and the target counts as the stop. Going back in time closes an open trade at the clock's price, and closed trades stay in the record. Kept in this browser.</p></details>`;
  const $ = s => host.querySelector(s);
  const inp = { price: $('#op-price'), risk: $('#op-risk'), stop: $('#op-stop'), target: $('#op-target') };
  const fmt = v => x.fmt(v), tone = v => (v > 0 ? 'or-up' : v < 0 ? 'or-dn' : '');
  const ref = () => { const v = x.view(), b = x.barAt(v.i); return v.replay && b ? b.close : null; };
  const draft = () => ({ pair: x.view().pair, side: d.side, type: d.type, price: num(d.price), ref: ref(), stop: num(d.stop), target: num(d.target), risk: num(d.risk) });
  const setField = (k, v) => { d[k] = v == null ? '' : String(v); inp[k].value = d[k]; };
  const dayTag = t => (cur && x.view().blind && t.pair === cur.pair && t.date === cur.date ? 'blind day' : `${t.date?.slice(5) ?? ''}${t.blind ? ' · blind' : ''}`);

  // ── painting (never touches what is typed in the inputs) ──
  function paint() {
    const v = x.view(), r = ref(), rec = P.record(acc), open = r == null ? 0 : P.openPnl({ open: acc.open.filter(p => cur && p.pair === cur.pair && p.date === cur.date) }, r);
    host.hidden = false;
    $('#op-acct').innerHTML = `<span><i class="or-k">Balance</i> <b>${gbp(acc.balance)}</b></span><span><i class="or-k">Open</i> <b class="${tone(open)}">${gbp(open, true)}</b></span><span><i class="or-k">Trades</i> <b>${rec.all.trades}</b>${rec.all.trades ? ` · ${rec.all.winRate}% won · <b class="${tone(rec.all.net)}">${gbp(rec.all.net, true)}</b>` : ''}</span>`;
    const off = !v.replay ? 'Start a replay of a day to trade it. A practice trade is placed at the replay clock and filled on the candles that follow.' : v.tradable || (v.i >= v.i1 ? 'The day has ended. Pick another day, or a blind day.' : '');
    $('#op-off').textContent = off; $('#op-off').hidden = !off; $('#op-form').hidden = !!off;
    if (!off) {
      const half = r != null ? P.checkDraft({ pair: v.pair, side: 1, type: 'market', ref: r, stop: r * 0.99, risk: 1 }, null).order?.half ?? 0 : 0;
      $('#op-bid').textContent = fmt(r - half); $('#op-ask').textContent = fmt(r + half);
      for (const b of host.querySelectorAll('.op-side')) b.setAttribute('aria-pressed', String(+b.dataset.side === d.side));
      for (const b of host.querySelectorAll('#op-type button')) b.setAttribute('aria-pressed', String(b.dataset.type === d.type));
      inp.price.disabled = d.type === 'market'; inp.price.placeholder = d.type === 'market' ? 'the next candle\'s open' : d.type === 'limit' ? (d.side === 1 ? 'below the price' : 'above the price') : (d.side === 1 ? 'above the price' : 'below the price');
      const base = d.type === 'market' || !fin(num(d.price)) ? r : num(d.price), sn = P.snapLevels(x.levels(), base, d.side);
      const chips = (k, lab, xs) => (xs.length ? `<span class="or-k">${lab}</span>${xs.map(l => `<button type="button" class="or-chip" data-snap="${k}" data-v="${l.cp}" title="${esc(l.label)} ${fmt(l.cp)}">${esc(l.label.length > 18 ? l.label.slice(0, 17) + '…' : l.label)}</button>`).join('')}` : '');
      $('#op-snap').innerHTML = `<div class="op-row">${chips('stop', 'Stop at', sn.stops) || '<span class="muted">No shown level on the stop side.</span>'}</div><div class="op-row">${chips('target', 'Target at', sn.targets)}</div><div class="op-row"><span class="or-k">Risk</span>${[0.5, 1, 2].map(p => `<button type="button" class="or-chip" data-riskpct="${p}">${p}%</button>`).join('')}</div>`;
      const c = P.checkDraft(draft(), acc), o = c.order, typed = d.stop !== '' || d.type !== 'market' && d.price !== '';
      $('#op-sum').innerHTML = o ? `<span><i class="or-k">Risk</i> ${gbp(o.risk)}</span><span><i class="or-k">Reward</i> ${o.reward == null ? 'no target' : `${gbp(o.reward)} (${(o.reward / o.risk).toFixed(2)}R)`}</span><span><i class="or-k">Spread cost</i> ${gbp(o.costGbp)}</span><span><i class="or-k">Stop distance</i> ${fmt(Math.abs(o.entry - o.stop))}</span>` : '';
      $('#op-err').textContent = c.ok || !typed ? '' : c.errors[0];
      const pb = $('#op-place'); pb.disabled = !c.ok; pb.className = `btn op-place ${d.side === 1 ? 'op-buy' : 'op-sell'}`;
      pb.textContent = d.type === 'market' ? `${SIDE[d.side]} at the next candle's open` : `Place ${SIDE[d.side].toLowerCase()} ${TYPE[d.type]}${fin(num(d.price)) ? ` at ${fmt(num(d.price))}` : ''}`;
    }
    $('#op-note').textContent = note; $('#op-note').hidden = !note;
    // open trades and resting orders of the day being replayed
    const mine = t => cur && t.pair === cur.pair && t.date === cur.date, ps = acc.open.filter(mine), os = (acc.orders ?? []).filter(mine);
    $('#op-pos').innerHTML = ps.length || os.length ? `<table class="or-tbl"><thead><tr><th>Open</th><th class="num">Entry</th><th class="num">Stop</th><th class="num">Target</th><th class="num">Now</th><th></th></tr></thead><tbody>${ps.map(p => { const m = markToMarket(p, r);
      return `<tr><td>${p.side === 1 ? 'Long' : 'Short'}</td><td class="num">${fmt(p.entry)}</td><td class="num">${fmt(p.stop)}</td><td class="num">${p.target == null ? '–' : fmt(p.target)}</td><td class="num ${tone(m.pnl)}">${m.pnl == null ? '' : `${gbp(m.pnl, true)}`}</td><td class="num">${fin(p.closeReq) ? '<span class="muted">closing</span>' : `<button type="button" class="or-chip" data-close="${p.id}" title="Closes at the next candle's open">close</button>`}</td></tr>`; }).join('')}${os.map(o =>
      `<tr><td>${SIDE[o.side]} ${TYPE[o.type]}</td><td class="num">${o.type === 'market' ? 'next open' : fmt(o.price)}</td><td class="num">${fmt(o.stop)}</td><td class="num">${o.target == null ? '–' : fmt(o.target)}</td><td class="num muted">resting</td><td class="num"><button type="button" class="or-chip" data-cancel="${o.id}">cancel</button></td></tr>`).join('')}</tbody></table>` : '';
    paintHistory(rec);
  }
  function paintHistory(rec = P.record(acc)) {
    const row = (lab, s, title) => `<tr title="${esc(title)}"><td>${lab}</td><td class="num">${s.trades}</td><td class="num">${s.winRate == null ? '–' : s.winRate + '%'}</td><td class="num ${tone(s.net)}">${s.trades ? gbp(s.net, true) : '–'}</td><td class="num">${s.avgR == null ? '–' : (s.avgR > 0 ? '+' : '') + s.avgR.toFixed(2)}</td></tr>`;
    const last = acc.closed.slice(0, 12);
    $('#op-histbody').innerHTML = `<table class="or-tbl"><thead><tr><th>Record</th><th class="num">Trades</th><th class="num">Won</th><th class="num">Net</th><th class="num">Avg R</th></tr></thead><tbody>${row('<b>First-look blind days</b>', rec.firstLook, 'Trades taken on a blind day the first time this browser replayed it, before any step back or reveal: the only ones made without having seen the day')}${row('Days seen before', rec.seen, 'Trades on a day whose date was shown, that had been replayed before, or after a step back')}${row('All', rec.all, 'Every closed trade')}</tbody></table>
<p class="muted or-note">Only the first row is a fair record: on any other day you had seen, or could have seen, how the day went.${rec.firstLook.trades < 30 ? ` ${rec.firstLook.trades} first-look trades so far: far too few to say anything.` : ''}</p>
${last.length ? `<table class="or-tbl"><thead><tr><th>Day</th><th>Trade</th><th class="num">Entry</th><th class="num">Exit</th><th class="num">Result</th></tr></thead><tbody>${last.map(t => `<tr title="${esc(REASON[t.reason] ?? t.reason ?? '')}"><td>${esc(dayTag(t))}</td><td>${t.side === 1 ? 'Long' : 'Short'} <span class="muted">${esc(t.reason ?? '')}</span></td><td class="num">${fmt(t.entry)}</td><td class="num">${fmt(t.exit)}</td><td class="num ${tone(t.pnl)}">${gbp(t.pnl, true)} <span class="muted">${t.r > 0 ? '+' : ''}${(+t.r).toFixed(2)}R</span></td></tr>`).join('')}</tbody></table>` : '<p class="muted or-note">No closed trades yet.</p>'}
<button type="button" class="btn" id="op-reset">${armed ? 'Click again to wipe the account' : 'Reset account'}</button>`;
  }

  // ── the replay clock ──
  const eventNote = (e, t) => (e.kind === 'filled' ? `${t?.side === 1 ? 'Bought' : 'Sold'} at ${fmt(e.entry)}.` : e.kind === 'rejected' ? `Order not filled. ${e.why}` : e.kind === 'closed' ? `Closed by hand: ${gbp(t?.pnl, true)}.` : `${e.kind === 'stop' ? 'Stopped out' : 'Target reached'}: ${gbp(t?.pnl, true)}${e.sameBar ? ' (on the candle it filled on)' : ''}.`);
  function startDay() {
    const v = x.view(); if (!v.replay || !v.pair || !v.date) return;
    leaveDay();
    const r = P.startRun(acc, v.pair, v.date); acc = r.acc;
    cur = { pair: v.pair, date: v.date, blind: v.blind, run: r.run, last: x.barAt(v.i) }; save(); hideMenu(); paint();
  }
  /** The clock moved forward from candle `from` to candle `to`: each new candle is played into the account once, in order. */
  function clock(from, to) {
    if (!cur) return;
    const said = [];
    for (let j = from + 1; j <= to; j++) {
      const b = x.barAt(j); if (!b) break;
      const r = P.stepBar(acc, b, cur.pair, cur.date); acc = r.acc; cur.last = b;
      for (const e of r.events) said.push(eventNote(e, acc.open.find(p => p.id === e.id) ?? acc.closed.find(p => p.id === e.id)));
    }
    if (to >= x.view().i1 && P.hasLive(acc, cur.pair, cur.date)) { const n = acc.open.length; acc = P.flatten(acc, cur.pair, cur.date, cur.last.close, cur.last.time * 1000, 'day end'); said.push(n ? `The day ended: the open trade closed at ${fmt(cur.last.close)}, ${gbp(acc.closed[0]?.pnl, true)}.` : 'The day ended: the resting order was cancelled unfilled.'); }
    if (said.length) { note = said.join(' '); save(); }
    hideMenu(); paint();
  }
  function flat(reason, say) {
    if (!cur || !cur.last || !P.hasLive(acc, cur.pair, cur.date)) return;
    const n = acc.open.filter(p => p.pair === cur.pair && p.date === cur.date).length;
    acc = P.flatten(acc, cur.pair, cur.date, cur.last.close, cur.last.time * 1000, reason); save();
    note = n ? `${say} The open trade closed at ${fmt(cur.last.close)}: ${gbp(acc.closed[0]?.pnl, true)}.` : `${say} The resting order was cancelled.`;
  }
  /** The clock is about to go back: nothing may stay open across it. `to` = the candle it lands on. */
  function rewind(to) { flat('rewound', 'The clock went back.'); if (cur) { cur.last = x.barAt(to) ?? cur.last; cur.seen = true; } }
  /** The date was shown: trades from here on are not blind first looks. */
  function reveal() { if (cur) cur.seen = true; paint(); }
  function leaveDay() { flat('left', 'You left the day.'); cur = null; }

  // ── events ──
  function place() {
    const v = x.view(), c = P.checkDraft(draft(), acc); if (!cur || !c.ok || v.tradable || v.i >= v.i1) return;
    acc = P.placeOrder(acc, draft(), v.T, cur); save();
    note = d.type === 'market' ? `${SIDE[d.side]} order placed: it fills at the next candle's open. Step or play the clock.` : `${SIDE[d.side]} ${TYPE[d.type]} resting at ${fmt(num(d.price))}.`;
    setField('price', ''); setField('stop', ''); setField('target', '');
    paint(); x.redraw();
  }
  function onClick(e) {
    const t = e.target, q = s => t.closest?.(s);
    let b;
    if ((b = q('[data-side]'))) { d.side = +b.dataset.side; setField('stop', ''); setField('target', ''); }
    else if ((b = q('[data-type]'))) { d.type = b.dataset.type; if (d.type === 'market') setField('price', ''); }
    else if ((b = q('[data-snap]'))) setField(b.dataset.snap, b.dataset.v);
    else if ((b = q('[data-riskpct]'))) setField('risk', (Math.round(acc.balance * +b.dataset.riskpct) / 100).toFixed(2));
    else if (q('#op-place')) { place(); return; }
    else if ((b = q('[data-close]'))) { acc = P.requestClose(acc, b.dataset.close, x.view().T); save(); note = 'Close asked for: it fills at the next candle\'s open.'; }
    else if ((b = q('[data-cancel]'))) { acc = P.cancelOrder(acc, b.dataset.cancel); save(); note = 'Order cancelled.'; }
    else if (q('#op-reset')) { if (!armed) { armed = true; paintHistory(); return; } armed = false; acc = { ...P.newAccount(), runs: acc.runs }; save(); note = 'Account reset to £10,000. The count of days already replayed is kept.'; }
    else return;
    armed = false; paint(); x.redraw();
  }
  function onInput(e) { const k = Object.keys(inp).find(n => inp[n] === e.target); if (!k) return; d[k] = e.target.value; paint(); x.redraw(); }
  host.addEventListener('click', onClick); host.addEventListener('input', onInput);

  // ── right-click a price on the chart: fill the ticket from it ──
  function hideMenu() { if (!menu.hidden) menu.hidden = true; }
  function onContext(e) {
    const v = x.view(), s = x.series(), r = ref();
    if (!v.replay || v.tradable || v.i >= v.i1 || !s || r == null) return;
    e.preventDefault();
    const box = wrap.getBoundingClientRect(), y = e.clientY - box.top;
    let price = s.coordinateToPrice(y), at = '';
    if (!fin(price)) return;
    let best = null, bd = 7;
    for (const l of x.levels()) { if (l.off) continue; const ly = s.priceToCoordinate(l.cp); if (ly == null) continue; const dd = Math.abs(ly - y); if (dd < bd) { bd = dd; best = l; } }
    if (best) { price = best.cp; at = ` <span class="muted">${esc(best.label)}</span>`; }
    const below = price < r, P_ = fmt(price), it = (side, type, lab) => `<button type="button" data-m="order" data-side="${side}" data-type="${type}">${lab} at ${P_}</button>`;
    menu.innerHTML = `<div class="op-mh">${P_}${at}</div>${below ? it(1, 'limit', 'Buy limit') + it(-1, 'stop', 'Sell stop') : it(-1, 'limit', 'Sell limit') + it(1, 'stop', 'Buy stop')}<hr><button type="button" data-m="stop">Set as stop-loss</button><button type="button" data-m="target">Set as take-profit</button><p class="muted">Fills the ticket. Nothing is placed until you press the order button.</p>`;
    menu.dataset.price = String(price); menu.hidden = false;
    const mw = menu.offsetWidth || 230, mh = menu.offsetHeight || 190, mx = e.clientX - box.left;
    menu.style.left = Math.max(4, Math.min(mx + 6, wrap.clientWidth - mw - 4)) + 'px'; menu.style.top = Math.max(4, Math.min(y + 6, wrap.clientHeight - mh - 4)) + 'px';
  }
  function onMenu(e) {
    const b = e.target.closest?.('[data-m]'); if (!b) return;
    const price = menu.dataset.price;
    if (b.dataset.m === 'order') { d.side = +b.dataset.side; d.type = b.dataset.type; setField('price', (+price).toFixed(x.dp())); setField('stop', ''); setField('target', ''); }
    else setField(b.dataset.m, (+price).toFixed(x.dp()));
    hideMenu(); paint(); x.redraw(); (b.dataset.m === 'order' ? inp.stop : inp[b.dataset.m])?.focus?.();
  }
  const onAway = e => { if (!menu.hidden && !menu.contains(e.target)) hideMenu(); };
  const onKey = e => { if (e.key === 'Escape') hideMenu(); };
  wrap.addEventListener('contextmenu', onContext); menu.addEventListener('click', onMenu);
  win.document?.addEventListener?.('pointerdown', onAway); win.document?.addEventListener?.('keydown', onKey);

  // ── the trade lines on the chart ──
  /** g = { ctx, Y(price), xT(time), pw, C (theme colours), T }: drawn inside the plot, after the levels. */
  function draw(g) {
    const v = x.view(); if (!cur || !v.replay) return;
    const { ctx, Y, xT, pw, C, T } = g, r = ref(), mine = t => t.pair === cur.pair && t.date === cur.date;
    const hline = (price, col, dash, x1, text, alpha = 0.95, w = 1.2) => {
      const y = fin(price) ? Y(+price) : null; if (y == null) return;
      ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = alpha; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x1 ?? 0, y); ctx.lineTo(pw, y); ctx.stroke();
      if (text) { ctx.setLineDash([]); const tw = ctx.measureText(text).width + 10, tx = Math.max((x1 ?? 0) + 4, 6); ctx.globalAlpha = 0.92; ctx.fillStyle = C.bg2; ctx.fillRect(tx, y - 8, tw, 16); ctx.globalAlpha = 1; ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(text, tx + 5, y); }
      ctx.restore();
    };
    // closed trades of this run, as far as the clock has got: entry to exit
    for (const t of acc.closed.filter(c => mine(c) && c.run === cur.run && c.closedAt / 1000 <= T)) {
      const x1 = xT(t.fillT ?? t.openedAt / 1000), x2 = xT(t.closedAt / 1000), y1 = Y(t.entry), y2 = Y(t.exit); if ([x1, x2, y1, y2].some(q => q == null)) continue;
      const col = t.pnl >= 0 ? C.up : C.dn;
      ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); if (t.side === 1) { ctx.moveTo(x1, y1 - 1); ctx.lineTo(x1 - 5, y1 + 8); ctx.lineTo(x1 + 5, y1 + 8); } else { ctx.moveTo(x1, y1 + 1); ctx.lineTo(x1 - 5, y1 - 8); ctx.lineTo(x1 + 5, y1 - 8); } ctx.fill();
      ctx.beginPath(); ctx.arc(x2, y2, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.textAlign = 'left'; ctx.fillText(`${t.r > 0 ? '+' : ''}${(+t.r).toFixed(2)}R`, x2 + 7, y2);
      ctx.restore();
    }
    for (const o of (acc.orders ?? []).filter(mine)) {
      const x1 = xT(o.placedT);
      if (o.type !== 'market') hline(o.price, C.tx, [5, 4], x1, `${SIDE[o.side].toLowerCase()} ${TYPE[o.type]} ${fmt(o.price)}`);
      hline(o.stop, C.dn, [2, 3], x1, o.type === 'market' ? `${SIDE[o.side].toLowerCase()} at the next open · stop` : 'stop', 0.7); if (o.target != null) hline(o.target, C.up, [2, 3], x1, 'target', 0.7);
    }
    for (const p of acc.open.filter(mine)) {
      const x1 = xT(p.fillT ?? p.openedAt / 1000), m = markToMarket(p, r);
      hline(p.entry, C.tx, [], x1, `${p.side === 1 ? 'long' : 'short'} ${fmt(p.entry)}${m.pnl == null ? '' : `  ${gbp(m.pnl, true)}`}`, 0.9, 1);
      hline(p.stop, C.dn, [6, 3], x1, `stop ${gbp(p.side * (p.stop - p.half * p.side - p.entry) * p.units, true)}`);
      if (p.target != null) hline(p.target, C.up, [6, 3], x1, `target ${gbp(p.side * (p.target - p.half * p.side - p.entry) * p.units, true)}`);
    }
    // the ticket being filled in, faint, so the stop and target can be seen before anything is placed
    if (!v.tradable && v.i < v.i1) {
      const q = draft();
      if (d.type !== 'market' && fin(q.price)) hline(q.price, C.tx2, [1, 4], null, `${SIDE[d.side].toLowerCase()} ${TYPE[d.type]}?`, 0.75);
      if (fin(q.stop)) hline(q.stop, C.dn, [1, 4], null, 'stop?', 0.75);
      if (fin(q.target)) hline(q.target, C.up, [1, 4], null, 'target?', 0.75);
    }
  }

  return {
    startDay, clock, rewind, reveal, leaveDay, paint, draw, hideMenu,
    destroy() { leaveDay(); host.removeEventListener('click', onClick); host.removeEventListener('input', onInput); wrap.removeEventListener('contextmenu', onContext); menu.removeEventListener('click', onMenu); win.document?.removeEventListener?.('pointerdown', onAway); win.document?.removeEventListener?.('keydown', onKey); host.innerHTML = ''; },
    get account() { return acc; }, get day() { return cur; }, get draft() { return d; },
  };
}
