// js/terminal/practiceView.js: the Chart tab's practice trading account, the DOM half (owner 2026-12-18). The rules (sizing by risk, fills, spreads, when a
// stop or target counts as hit) are in practiceCore.js. Nothing here places a real order.
//
// A "Practice" button in the chart's toolbar opens a panel under the chart: the balance, Buy and Sell, a ticket with the stop and target as lines on the chart
// that can be dragged, the open trades with their running profit, and the record. Stops and targets of every open trade are checked on 5-minute bars every
// 30 seconds while the chart is open (and caught up when it is opened again), and on the live price at each chart refresh.
import { loadAccount, saveAccount, newAccount, checkTicket, openPosition, markToMarket, findExit, closePosition, modifyPosition, stats, gbp, defaultBracket, daysToCover, halfSpread } from './practiceCore.js';
import { instLabel } from './commandCore.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const OPEN_KEY = 'deskPracticeOpen';
const STALE_MS = 20 * 60_000;     // a market whose newest bar is older than this is treated as shut
const fin = v => v != null && v !== '' && Number.isFinite(+v);

export const practiceButton = () => `<button type="button" class="btn" id="kc-pr" aria-pressed="false" aria-controls="kc-prac" title="A practice account: buy and sell on this chart with a stop and target, in practice pounds. No real orders.">Practice</button>`;
export const practiceHtml = () => `<div id="kc-prac" class="kc-prac" hidden>
<div class="kp-row kp-acct"><span class="kp-k">Practice balance</span><b id="kp-bal"></b><span class="kp-k">Open</span><b id="kp-open"></b><span class="kp-k">Since start</span><b id="kp-net"></b><button type="button" class="btn kp-reset" id="kp-reset">Reset account</button></div>
<div class="kp-row"><label class="kp-k" for="kp-risk">Risk £</label><input id="kp-risk" inputmode="decimal" autocomplete="off" value="100"><button type="button" class="btn kp-buy" data-side="1">Buy</button><button type="button" class="btn kp-sell" data-side="-1">Sell</button><span class="kp-px" id="kp-px"></span></div>
<div class="kp-ticket" id="kp-ticket" hidden><div class="kp-row"><b id="kp-tside"></b><label class="kp-k" for="kp-stop">Stop</label><input id="kp-stop" inputmode="decimal" autocomplete="off"><label class="kp-k" for="kp-tgt">Target</label><input id="kp-tgt" inputmode="decimal" autocomplete="off" placeholder="none"><button type="button" class="btn kp-go" id="kp-place">Place trade</button><button type="button" class="btn" id="kp-cancel">Cancel</button></div><div class="kp-sum" id="kp-sum"></div></div>
<div class="kp-err" id="kp-err" role="alert"></div>
<div class="kp-tbl" id="kp-pos"></div>
<div class="kp-tbl" id="kp-hist"></div>
<p class="kp-foot muted">Practice only: no real orders. Each trade is sized so a fill at the stop loses the risk you set, spread included; if the price jumps past the stop it loses more. Fills are OANDA mid prices plus half a conservative spread on the way in and half on the way out. Stops and targets are checked on 5-minute bars that start after the entry and on the live price; a bar that touches both counts as the stop. A stop or target you move counts only from then on. Drag the stop and target lines on the chart to move them. Kept in this browser.</p>
</div>`;

/**
 * ctx = { sec, win, doc, getJson, store, series(), chart(), inst(), bars(), dp(), tc }.
 * Returns { onBars(rows) (the chart's candles changed), onInst() (another market), enter(), leave(), destroy() }.
 */
export function attachPractice(ctx) {
  const { sec, win, doc, getJson, store, tc } = ctx;
  const $ = s => sec.querySelector(s), panel = $('#kc-prac'), btn = $('#kc-pr'), errEl = $('#kp-err');
  let acc = loadAccount(store), draft = null, lines = [], drag = null, timer = null, live = false, openOn = false;
  try { openOn = store?.getItem(OPEN_KEY) === '1'; } catch { /* */ }
  const save = () => saveAccount(store, acc);
  const err = t => { errEl.textContent = t || ''; };
  const mid = () => { const last = ctx.bars()?.at?.(-1); return last && fin(last.close) ? +last.close : null; };   // the newest price, live or not (for marking only)
  const liveMid = () => { const b = ctx.bars(), last = b?.at?.(-1); if (!last) return null; const end = (last.time + (b.length > 1 ? last.time - b.at(-2).time : 300)) * 1000; return Date.now() - Math.min(end, Date.now()) < STALE_MS ? +last.close : null; };
  const fmt = v => (fin(v) ? (+v).toFixed(ctx.dp() ?? 5) : '–');
  const tone = v => (v > 0 ? 'kp-up' : v < 0 ? 'kp-dn' : '');

  // ── lines on the chart: the ticket's and each open trade's (entry, stop, target) in this market ──
  function clearLines() { const s = ctx.series(); for (const l of lines) { try { s?.removePriceLine(l.h); } catch { /* gone */ } } lines = []; }
  function drawLines() {
    clearLines(); const s = ctx.series(); if (!s || !openOn) return;
    const up = tc('up') || 'green', dn = tc('dn') || 'red', tx = tc('tx2') || 'gray';
    const add = (price, title, color, style, role, id) => { if (fin(price)) lines.push({ h: s.createPriceLine({ price: +price, title, color, lineStyle: style, lineWidth: role === 'entry' ? 1 : 2, axisLabelVisible: true }), price: +price, role, id }); };
    for (const p of acc.open.filter(x => x.inst === ctx.inst())) {
      const m = markToMarket(p, liveMid() ?? mid());
      add(p.entry, `${p.side === 1 ? 'Bought' : 'Sold'} ${m.pnl == null ? '' : gbp(m.pnl, true)}`, tx, 0, 'entry', p.id);
      add(p.stop, `Stop ${gbp(markToMarket(p, p.stop).pnl, true)}`, dn, 2, 'stop', p.id);
      if (p.target != null) add(p.target, `Target ${gbp(markToMarket(p, p.target).pnl, true)}`, up, 2, 'target', p.id);
    }
    if (draft) { add(draft.stop, 'Stop (drag)', dn, 1, 'stop', 'draft'); if (draft.target != null) add(draft.target, 'Target (drag)', up, 1, 'target', 'draft'); }
  }

  // ── dragging a stop or target line ──
  const box = () => sec.querySelector('#kc-chart');
  const yOf = e => e.clientY - box().getBoundingClientRect().top;
  function onDown(e) {
    if (!openOn || !ctx.series()) return;
    const y = yOf(e), s = ctx.series(), hit = lines.filter(l => l.role !== 'entry').map(l => ({ l, d: Math.abs((s.priceToCoordinate(l.price) ?? -1e9) - y) })).sort((a, b) => a.d - b.d)[0];
    if (!hit || hit.d > 8) return;
    drag = hit.l; e.preventDefault(); e.stopPropagation();
    ctx.chart()?.applyOptions({ handleScroll: false, handleScale: false });
    box().setPointerCapture?.(e.pointerId); box().style.cursor = 'ns-resize';
  }
  function onMove(e) {
    const s = ctx.series(); if (!s) return;
    if (!drag) { const y = yOf(e), near = lines.some(l => l.role !== 'entry' && Math.abs((s.priceToCoordinate(l.price) ?? -1e9) - y) <= 8); box().style.cursor = near && openOn ? 'ns-resize' : ''; return; }
    const p = s.coordinateToPrice(yOf(e)); if (!fin(p)) return;
    drag.price = +p; drag.h.applyOptions({ price: +p });
    if (drag.id === 'draft') { draft[drag.role] = +p; fillTicket(); }
  }
  function onUp(e) {
    if (!drag) return;
    const d = drag; drag = null; box().style.cursor = ''; box().releasePointerCapture?.(e.pointerId);
    ctx.chart()?.applyOptions({ handleScroll: true, handleScale: true });
    if (d.id === 'draft') { fillTicket(); return; }
    const r = modifyPosition(acc, d.id, { [d.role]: d.price }, liveMid() ?? mid());
    if (!r.ok) err(r.error); else { err(''); acc = r.acc; save(); }
    render();
  }

  // ── the ticket ──
  function startTicket(side) {
    err('');
    const m = liveMid(); if (m == null) { err(`${instLabel(ctx.inst())} looks shut: there is no live price to trade on.`); return; }
    draft = { side, ...defaultBracket(ctx.inst(), ctx.bars(), m + side * halfSpread(ctx.inst(), m), side) };   // around the fill
    $('#kp-ticket').hidden = false; fillTicket(true); drawLines();
  }
  function fillTicket(setInputs = false) {
    if (!draft) return;
    if (setInputs || drag) { $('#kp-stop').value = fmt(draft.stop); $('#kp-tgt').value = draft.target == null ? '' : fmt(draft.target); }
    const t = checkTicket({ inst: ctx.inst(), side: draft.side, mid: liveMid(), stop: draft.stop, target: draft.target, risk: $('#kp-risk').value }, acc);
    $('#kp-tside').textContent = `${draft.side === 1 ? 'Buy' : 'Sell'} ${instLabel(ctx.inst())}`;
    $('#kp-tside').className = draft.side === 1 ? 'kp-up' : 'kp-dn';
    $('#kp-sum').textContent = t.ok ? `Fills about ${fmt(t.order.entry)}. Stop loses ${gbp(t.order.risk)}${t.order.target != null ? `, target makes ${gbp(markToMarket(t.order, t.order.target).pnl)} (${markToMarket(t.order, t.order.target).r.toFixed(1)} R)` : ''}. Both include the spread, about ${gbp(t.order.costGbp)}.` : t.errors[0];
  }
  function readInputs() {
    if (!draft) return;
    const s = $('#kp-stop').value.trim(), g = $('#kp-tgt').value.trim();
    if (fin(s)) draft.stop = +s;
    draft.target = g === '' ? null : fin(g) ? +g : draft.target;
    fillTicket(); drawLines();
  }
  function place() {
    if (!draft) return;
    const t = checkTicket({ inst: ctx.inst(), side: draft.side, mid: liveMid(), stop: draft.stop, target: draft.target, risk: $('#kp-risk').value }, acc);
    if (!t.ok) { err(t.errors[0]); return; }
    acc = openPosition(acc, t.order); save(); cancel(); err(''); render();
  }
  function cancel() { draft = null; $('#kp-ticket').hidden = true; drawLines(); }

  // ── stops and targets: every open trade, on its own 5-minute bars ──
  async function sweep() {
    if (!acc.open.length) return;
    const insts = [...new Set(acc.open.map(p => p.inst))], days = daysToCover(acc.open);
    const got = await Promise.all(insts.map(i => Promise.resolve().then(() => getJson(`/api/desk-bars?inst=${i}&tf=5m&days=${days}`)).catch(() => null)));
    let changed = false;
    insts.forEach((inst, k) => {
      const bars = got[k]?.ok ? got[k].bars : null; if (!bars?.length) return;
      for (const p of acc.open.filter(x => x.inst === inst)) {
        const hit = findExit(p, bars); if (!hit) continue;
        acc = closePosition(acc, p.id, hit.exit, hit.at, hit.reason); changed = true;
      }
    });
    if (changed) { save(); render(); }
  }
  /** The chart's newest price: check this market's trades against it, and repaint the running profit. */
  function onBars() {
    if (!openOn) return;
    const m = liveMid();
    if (m != null) for (const p of acc.open.filter(x => x.inst === ctx.inst())) { const hit = findExit(p, [], { mid: m, at: Date.now() }); if (hit) { acc = closePosition(acc, p.id, hit.exit, hit.at, hit.reason); save(); } }
    if (draft) fillTicket();
    render();
  }

  // ── the panel ──
  function render() {
    $('#kp-bal').textContent = gbp(acc.balance);
    const marks = acc.open.map(p => ({ p, m: markToMarket(p, p.inst === ctx.inst() ? liveMid() ?? mid() : null) }));
    const openPnl = marks.reduce((s, x) => s + (x.m.pnl ?? 0), 0);
    $('#kp-open').textContent = acc.open.length ? gbp(openPnl, true) : '–'; $('#kp-open').className = tone(openPnl);
    const net = acc.balance - acc.start; $('#kp-net').textContent = gbp(net, true); $('#kp-net').className = tone(net);
    const m = liveMid(); $('#kp-px').textContent = m == null ? `${instLabel(ctx.inst())}: no live price (shut?)` : `${instLabel(ctx.inst())} mid ${fmt(m)}`;
    $('#kp-pos').innerHTML = acc.open.length ? `<table><caption>Open trades</caption><thead><tr><th>Market</th><th></th><th>Entry</th><th>Stop</th><th>Target</th><th>Profit</th><th>R</th><th></th></tr></thead><tbody>${marks.map(({ p, m: k }) => `<tr><td><button type="button" class="kp-link" data-goto="${esc(p.inst)}">${esc(instLabel(p.inst))}</button></td><td class="${p.side === 1 ? 'kp-up' : 'kp-dn'}">${p.side === 1 ? 'Long' : 'Short'}</td><td>${p.entry.toFixed(dpOf(p))}</td><td>${p.stop.toFixed(dpOf(p))}</td><td>${p.target == null ? '–' : p.target.toFixed(dpOf(p))}</td><td class="${tone(k.pnl)}">${k.pnl == null ? 'open the chart' : gbp(k.pnl, true)}</td><td>${k.r == null ? '' : k.r.toFixed(2)}</td><td><button type="button" class="btn" data-close="${p.id}"${p.inst === ctx.inst() ? '' : ' disabled title="Open this market on the chart to close it at its live price"'}>Close</button></td></tr>`).join('')}</tbody></table>` : '';
    const st = stats(acc);
    $('#kp-hist').innerHTML = acc.closed.length ? `<table><caption>Record: ${st.trades} trade${st.trades === 1 ? '' : 's'}, ${st.winRate}% won, average ${st.avgR.toFixed(2)} R, net ${gbp(st.net, true)}</caption><thead><tr><th>Closed</th><th>Market</th><th></th><th>Entry</th><th>Exit</th><th>How</th><th>Profit</th><th>R</th></tr></thead><tbody>${acc.closed.slice(0, 15).map(t => `<tr><td>${esc(new Date(t.closedAt).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</td><td>${esc(instLabel(t.inst))}</td><td>${t.side === 1 ? 'Long' : 'Short'}</td><td>${t.entry.toFixed(dpOf(t))}</td><td>${t.exit.toFixed(dpOf(t))}</td><td>${t.reason === 'stop' ? 'Stop' : t.reason === 'target' ? 'Target' : 'Closed'}</td><td class="${tone(t.pnl)}">${gbp(t.pnl, true)}</td><td>${fin(t.r) ? t.r.toFixed(2) : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="muted kp-none">No closed trades yet.</p>';
    drawLines();
  }
  const dpOf = p => { const a = Math.abs(p.entry); return a >= 1000 ? 1 : a >= 100 ? 2 : a >= 10 ? 3 : 5; };

  function setOpen(on) {
    openOn = on; panel.hidden = !on; btn.setAttribute('aria-pressed', String(on));
    try { store?.setItem(OPEN_KEY, on ? '1' : '0'); } catch { /* */ }
    if (!on) { cancel(); clearLines(); stop(); } else { render(); if (live) start(); }
  }
  function start() { stop(); if (!openOn) return; sweep(); timer = win.setInterval(() => { if (doc.visibilityState !== 'hidden') sweep(); }, 30_000); }
  function stop() { if (timer) win.clearInterval(timer); timer = null; }

  btn.addEventListener('click', () => setOpen(!openOn));
  panel.addEventListener('click', e => {
    const b = e.target.closest?.('button'); if (!b) return;
    if (b.dataset.side) startTicket(+b.dataset.side);
    else if (b.id === 'kp-place') place();
    else if (b.id === 'kp-cancel') cancel();
    else if (b.dataset.close) { const m = liveMid(); if (m == null) { err('No live price: the market looks shut, so the trade stays open.'); return; } acc = closePosition(acc, b.dataset.close, m, Date.now(), 'closed'); save(); render(); }
    else if (b.dataset.goto) win.deskKchart?.show?.(b.dataset.goto);
    else if (b.id === 'kp-reset') { if (win.confirm?.('Reset the practice account to £10,000 and clear its record?') === false) return; acc = newAccount(); save(); cancel(); err(''); render(); }
  });
  for (const id of ['#kp-stop', '#kp-tgt']) $(id).addEventListener('input', readInputs);
  $('#kp-risk').addEventListener('input', () => fillTicket());
  panel.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest?.('#kp-ticket')) { e.preventDefault(); place(); } if (e.key === 'Escape' && draft) cancel(); });
  const bx = box();
  bx.addEventListener('pointerdown', onDown, true); bx.addEventListener('pointermove', onMove); bx.addEventListener('pointerup', onUp); bx.addEventListener('pointercancel', onUp);
  // another tab of this browser changed the account
  const onStorage = e => { if (e.key === 'deskPractice:v1') { acc = loadAccount(store); render(); } };
  win.addEventListener?.('storage', onStorage);
  if (openOn) { panel.hidden = false; btn.setAttribute('aria-pressed', 'true'); }

  return {
    onBars, enter() { live = true; if (openOn) { render(); start(); } }, leave() { live = false; stop(); },
    onInst() { cancel(); err(''); if (openOn) render(); },
    destroy() { stop(); clearLines(); win.removeEventListener?.('storage', onStorage); bx.removeEventListener('pointerdown', onDown, true); bx.removeEventListener('pointermove', onMove); bx.removeEventListener('pointerup', onUp); bx.removeEventListener('pointercancel', onUp); },
    get account() { return acc; },
  };
}
