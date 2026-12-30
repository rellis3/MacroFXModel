// js/terminal/oiBot.js: the hedging-playbook bot's BACKTEST trades on the OI Replay chart (owner 2026-12-27: "run the backtest and add the trade markers").
// It reads one committed study output, analysis/output/oi-hedge-bot/trades.json (study oi-hedge-bot, prereg forge/OI_HEDGE_BOT_PREREG.md), and draws
// what the bot would have done on each loaded day: entry, stop, target, exit and the result in R. No order is placed anywhere: this file makes no request.
// The study's verdict and the same bot at shifted lines are printed beside the trades, so a marker is never shown without its record.
// Times in the file are real UTC seconds; the chart runs on London wall time, so each is converted with the tab's own wallSec().
export const BOT_URL = '/analysis/output/oi-hedge-bot/trades.json';
export const FK = { 'EUR/USD': 'EURUSD', 'GBP/USD': 'GBPUSD', 'USD/JPY': 'USDJPY', 'AUD/USD': 'AUDUSD', 'USD/CAD': 'USDCAD', 'USD/CHF': 'USDCHF', 'XAU/USD': 'GOLD',
  NAS100_USD: 'NQ', SPX500_USD: 'SPX500', US30_USD: 'US30', US2000_USD: 'US2000' };
export const KINDS = { A: 'wall fade', B1: 'flip break', B2: 'put-wall break', C: 'pin' };
const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rTxt = r => `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(+r).toFixed(2)}R`;

/** The file as loaded, or null when it is not the bot's output. */
export const botData = j => (j && j.slug === 'oi-hedge-bot' && j.markets && typeof j.markets === 'object' ? j : null);
/** One market-day: { levels, trades } or null (a day the study left out, or a market it does not cover). */
export const botDay = (data, pair, date) => data?.markets?.[FK[pair]]?.[date] ?? null;
/** That day's trades as far as the clock has got. A trade entered after T is not returned; one still open at T has open: true and no result. */
export function botTradesAt(day, T = Infinity, wallSec = ms => ms / 1000) {
  return (day?.trades ?? []).map(t => ({ ...t, x1: wallSec(t.tIn * 1000), x2: wallSec(t.tOut * 1000) })).filter(t => t.x1 <= T).map(t => ({ ...t, open: t.x2 > T }));
}
/** Trades and total R of one market between two dates (inclusive), every trade finished. */
export function botTally(data, pair, from, to) {
  const m = data?.markets?.[FK[pair]] ?? {}; let n = 0, sum = 0, wins = 0, days = 0;
  for (const [d, v] of Object.entries(m)) { if (d < from || d > to) continue; days++; for (const t of v.trades ?? []) { n++; sum += +t.R; wins += t.R > 0; } }
  return { n, sum, wins, days };
}

/** Draw the trades of every shown day. g = { ctx, Y, xT, pw, C, T } as the tab's draw() builds them. */
export function drawBot(g, { days, data, pair, wallSec }) {
  const { ctx, Y, xT, pw, C, T } = g;
  for (const d of days) {
    const day = botDay(data, pair, d.date); if (!day) continue;
    for (const t of botTradesAt(day, T, wallSec)) {
      const xa = xT(t.x1), xb = xT(t.open ? Math.min(T, d.tEnd) : t.x2), y1 = Y(t.entry); if ([xa, xb, y1].some(v => v == null) || xb < 0 || xa > pw) continue;
      const col = t.open ? C.tx2 : t.R >= 0 ? C.up : C.dn, seg = (p, c, dash) => { const y = Y(p); if (y == null) return; ctx.strokeStyle = c; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(xa, y); ctx.lineTo(Math.max(xb, xa + 6), y); ctx.stroke(); };
      ctx.save(); ctx.lineWidth = 1; ctx.globalAlpha = 0.75;
      seg(t.stop, C.dn, [2, 2]); seg(t.target, C.up, [2, 2]);
      ctx.globalAlpha = 0.95; ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.3;
      if (!t.open) { const y2 = Y(t.exit); if (y2 != null) { ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(xa, y1); ctx.lineTo(xb, y2); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(xb, y2, 3.2, 0, Math.PI * 2); ctx.fill(); } }
      ctx.setLineDash([]); ctx.beginPath();   // entry: a triangle pointing the way of the trade, outlined so it reads apart from the practice ticket's
      if (t.side === 1) { ctx.moveTo(xa, y1 - 2); ctx.lineTo(xa - 5, y1 + 8); ctx.lineTo(xa + 5, y1 + 8); } else { ctx.moveTo(xa, y1 + 2); ctx.lineTo(xa - 5, y1 - 8); ctx.lineTo(xa + 5, y1 - 8); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = C.bg1; ctx.lineWidth = 1; ctx.stroke();
      const lab = `backtest: ${KINDS[t.kind] ?? t.kind}${t.open ? '' : ' ' + rTxt(t.R)}`, tw = ctx.measureText(lab).width + 8, ly = y1 + (t.side === 1 ? 18 : -18);
      ctx.globalAlpha = 0.9; ctx.fillStyle = C.bg2; ctx.fillRect(xa + 6, ly - 8, tw, 16); ctx.globalAlpha = 1; ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(lab, xa + 10, ly);
      ctx.restore();
    }
  }
}

/** The side-panel block: the selected day's trades up to the clock, then the whole study's record. */
export function botSideHtml({ data, pair, date, T = Infinity, fmt = String, hhmm = String, wallSec, on = true, spot = true, blind = false, loaded = null }) {
  const head = '<div class="or-h"><span class="or-k">Bot trades (backtest)</span><span class="muted">hedging playbook · not orders</span></div>';
  if (!on) return '';
  if (!data) return `${head}<p class="muted or-note">The backtest file has not loaded.</p>`;
  if (!FK[pair]) return `${head}<p class="muted or-note">The backtest covers currencies, gold and the four US indices only.</p>`;
  if (!spot) return `${head}<p class="muted or-note">The bot's prices are spot prices. Switch the candles to Spot to see its trades.</p>`;
  const day = botDay(data, pair, date), ts = botTradesAt(day, T, wallSec), L = day?.levels;
  const lv = L ? `<p class="muted or-note">Its levels that morning: flip ${fin(L.flip) ? fmt(L.flip) : 'none'} · call wall ${fin(L.cw) ? fmt(L.cw) : 'none'} · put wall ${fin(L.pw) ? fmt(L.pw) : 'none'} · pin strike ${fin(L.pin) ? fmt(L.pin) : 'none'} · expected move ${fmt(L.em)}. Built from expiries of 0 to 7 days, so they can differ from the lines drawn above.</p>` : '';
  const body = !day ? `<p class="muted or-note">${blind ? 'This day is not in the backtest.' : data.last && date > data.last ? `The backtest ended on ${esc(data.last)}, before this day.` : data.first && date < data.first ? `The backtest starts on ${esc(data.first)}, after this day.` : 'This day is not in the backtest (no usable capture, or a futures-roll week that was left out).'}</p>`
    : !ts.length ? `<p class="muted or-note">${T === Infinity ? 'No trade on this day: no rule fired.' : 'No trade yet at this point of the day.'}</p>`
      : `<table class="or-tbl"><thead><tr><th>In</th><th>Trade</th><th class="num">Entry</th><th class="num">Exit</th><th class="num">Result</th></tr></thead><tbody>${ts.map(t => `<tr title="${esc(`stop ${fmt(t.stop)} · target ${fmt(t.target)} · level ${fmt(t.level)}`)}"><td>${esc(hhmm(t.x1))}</td><td>${t.side === 1 ? 'buy' : 'sell'} · ${esc(KINDS[t.kind] ?? t.kind)}</td><td class="num">${fmt(t.entry)}</td><td class="num">${t.open ? 'open' : fmt(t.exit)}</td><td class="num ${t.open ? '' : t.R >= 0 ? 'or-up' : 'or-dn'}">${t.open ? '' : `${rTxt(t.R)} · ${esc(t.why)}`}</td></tr>`).join('')}</tbody></table>`;
  const tl = !blind && loaded ? botTally(data, pair, loaded.from, loaded.to) : null;
  const here = tl && tl.n ? ` On the loaded days here: ${tl.n} trade${tl.n === 1 ? '' : 's'}, ${tl.sum >= 0 ? '+' : '−'}${Math.abs(tl.sum).toFixed(1)}R in total.` : '';
  const rec = `<p class="muted or-note"><b>${esc(data.verdict)}</b>. All 11 markets, ${esc(data.first)} to ${esc(data.last)}: ${data.n} trades, ${rTxt(data.meanR)} a trade after the spread (likely range ${rTxt(data.lo)} to ${rTxt(data.hi)}). The same bot at lines moved off the option levels: ${rTxt(data.shiftedMeanR)} a trade.${here} R is the result as a multiple of the distance from entry to stop.</p>`;
  return `${head}${body}${lv}${rec}`;
}
