// js/terminal/eventMovesView.js: event implied moves on the Calendar tab, from GET /api/event-moves (js/terminal/eventMovesCore.js).
// Two pieces: cellMap() gives the calendar grid (ecoGridView.js) its extra column on upcoming high-impact rows, and panelHtml() is the small panel beside the
// grid listing the week's high-impact releases with both numbers (implied 1-day move, the median and 80th percentile of the session move after past releases,
// n, the ratio), or "no options read" / "no release history held" where one side is missing. Neutral colours throughout: a size, not a direction.
// Mounted by js/terminal/worldBoards.js (mountEco). Pure; tested in eventMoves.test.mjs.
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const MED_NORMAL = 0.6745;   // the middle of a normal bell curve: half of days are smaller
const pc = v => (fin(v) ? `${v.toFixed(2)}%` : '–');
const LONDON = 'Europe/London';
const when = ms => new Date(ms).toLocaleString('en-GB', { timeZone: LONDON, weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const usable = p => !!(p && p.ok && Array.isArray(p.events));

/** Map of eco-grid row key -> { text, title } for the grid's column. */
export function cellMap(p) {
  const m = new Map(); if (!usable(p)) return m;
  for (const e of p.events) {
    const title = [e.events.join(' + '), ...e.markets.map(x => x.text), e.note].filter(Boolean).join('\n');
    for (const k of e.rowKeys ?? []) m.set(k, { text: e.cell || '', title });
  }
  return m;
}

/** The ratio in words. A little above 1 is what a fairly priced day looks like (options carry a premium), so "about the same" runs from 0.9 to 1.3. */
export const ratioWord = x => (!fin(x) ? '' : x < 0.9 ? 'options price a smaller move than past releases made' : x <= 1.3 ? 'options price about what past releases made' : 'options price a bigger move than past releases made');
const dm = ms => new Date(ms).toLocaleDateString('en-GB', { timeZone: LONDON, day: 'numeric', month: 'short' });
/** The other big releases inside the same option, at most three by name. */
export const othersSay = o => `${o.slice(0, 3).map(x => `${x.country} ${x.event} (${dm(x.ms)})`).join(', ')}${o.length > 3 ? ` and ${o.length - 3} more` : ''}`;
function marketRow(e, m, first, span) {
  const i = m.implied, rs = m.realised?.session, rh = m.realised?.hour;
  const it = i ? `<span class="mono">${pc(i.move * MED_NORMAL)}</span> <span class="muted" style="font-size:11px">either way on a typical such day; about one in three goes past ${pc(i.move)} · ${E(i.tenor)} ATM ${E(i.atm)}${i.premium?.eventDayMove != null ? `, release day less quiet days at the ${E(i.premium.baseline)} vol` : `, ${E(i.share)} of the variance to expiry`}${i.others?.length ? `<br>No option covers this day alone: this one also spans ${E(othersSay(i.others))}. So it is an equal share of each day, and a big release day is usually larger` : ''}</span>` : '<span class="muted">no options read</span>';
  const tip = i ? `${i.method}. ${i.pair} ${i.tenor} expiring ${i.expiry} (${i.days} days from the pull), ATM ${i.atm}; uniform day share ±${pc(i.uniformMove)}${i.premium?.quietDayMove != null ? `; a quiet day at the ${i.premium.baseline} vol ±${pc(i.premium.quietDayMove)}` : ''}${i.premium?.note ? `; ${i.premium.note}` : ''}${i.others?.length ? `; this expiry also spans ${i.others.length} other big release${i.others.length === 1 ? '' : 's'}, so no premium is given to this one` : ''}. Options pull as of ${i.asOf ?? '?'}.` : 'no IBKR option for this market is held';
  const rt = rs ? `<span class="mono">${pc(rs.med)}</span> · <span class="mono">${pc(rs.p80)}</span> <span class="muted" style="font-size:11px">n ${rs.n}</span>` : `<span class="muted">${rh ? 'only the first hour is held, in the next column' : 'not in this study; any half-hour figure is in the calendar above'}</span>`;
  const ht = rh ? `<span class="mono muted">${pc(rh.med)} · ${pc(rh.p80)}</span>` : '';
  return `<tr>${first ? `<td rowspan="${span}" style="vertical-align:top"><span class="mono muted">${E(when(e.ms))}</span><br><b>${E(e.country)}</b> ${E(e.events.join(' + '))}${e.note ? `<br><span class="muted" style="font-size:11px">${E(e.note)}</span>` : ''}</td>` : ''}
<td>${E(m.label)}</td><td title="${E(tip)}">${it}</td><td title="${E(m.realised ? `${m.realised.family}: ${m.realised.from} to ${m.realised.to}` : '')}">${rt}</td><td>${ht}</td><td>${m.ratio ? `<b class="mono">${m.ratio.x.toFixed(1)}×</b><div class="muted" style="font-size:11px">${E(ratioWord(m.ratio.x))}</div>` : '<span class="muted">–</span>'}</td></tr>`;
}

/** What the market prices for a rate decision, for the grid's same column: { ccy, date, priced } from the core catalysts' meetings, matched on currency and London day. */
export function pricedMap(meetings, rows) {
  const m = new Map(), day = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: LONDON });
  for (const x of meetings ?? []) for (const r of rows ?? []) if (x?.priced && r.kind === 'decision' && r.ccy === x.ccy && day(r.ms) === x.date) m.set(r.key, { text: x.priced, title: [`${x.bank} ${x.date}: ${x.priced}`, x.surprise].filter(Boolean).join('. ') + '. From rate futures and swaps: a price, not a forecast' });
  return m;
}
/** The week's panel. '' with no payload. */
export function panelHtml(p) {
  if (!usable(p)) return p && p.ok === false ? `<div class="card muted" data-surface="panel.cal.eventmoves">Event implied moves are not available: ${E(p.error ?? 'no data')}.</div>` : '';
  const rowsOf = es => es.map(e => (e.markets.length ? e.markets.map((m, j) => marketRow(e, m, j === 0, e.markets.length)).join('')
    : `<tr><td><span class="mono muted">${E(when(e.ms))}</span><br><b>${E(e.country)}</b> ${E(e.events.join(' + '))}</td><td colspan="5" class="muted">${E((e.note ?? 'no release history held').replace('no release history held', 'not in this study of full-day moves; any half-hour figure is in the calendar above'))}; no options read</td></tr>`)).join('');
  // the next release minute in full; the rest of the week one click away, so the calendar under it starts at the same height on a busy week (2026-12-29)
  const t0 = p.events[0]?.ms, next = p.events.filter(e => e.ms === t0), rest = p.events.filter(e => e.ms !== t0);
  const table = es => `<div class="scroll"><table class="evm-t" style="font-size:12px;min-width:680px"><thead><tr><th>Release (London)</th><th>Market</th><th title="The middle size of move the options price for the release day: half of such days are smaller. The one standard deviation figure is beside it">Options expect, that day</th><th title="|move| 4 hours after past releases of this event: median · 80th percentile">Past 4 hours: middle · 1 in 5 above</th><th title="|move| 1 hour after past releases: median · 80th percentile">Past hour: same</th><th title="median against median: 0.67 of the implied 1σ, over the past median session move">Options against past</th></tr></thead><tbody>${rowsOf(es)}</tbody></table></div>`;
  const o = p.sources?.options, h = p.sources?.history;
  const src = `${o?.asOf ? `options pull ${E(String(o.asOf).slice(0, 16).replace('T', ' '))} UTC${fin(o.ageH) ? ` (${o.ageH > 48 ? `${Math.round(o.ageH / 24)} days old` : `${Math.round(o.ageH)}h old`}, laptop feed)` : ''}` : 'no options pull held'} · release history ${E(h?.n ?? 0)} releases${h?.asOf ? `, as of ${E(String(h.asOf).slice(0, 10))}` : ''}`;
  return `<div class="card evm-card" data-surface="panel.cal.eventmoves"><div class="ch"><span class="lbl">Event implied moves: how big a move options expect · the next ${E(p.horizonDays)} days</span> <span class="chip" title="Sizes set side by side. Whether a low or high ratio pays has not been tested here">size only, untested</span><span class="r muted">${src}</span></div>
${p.events.length ? table(next) : '<p class="muted">No size to show yet for the releases of the next 7 days. The releases themselves are in the calendar above.</p>'}${rest.length ? `<details class="evm-more" data-fold="evm-more"><summary>${rest.length} more this week: ${E(rest.slice(0, 4).map(e => `${when(e.ms)} ${e.country} ${e.events[0]}${e.events.length > 1 ? ` +${e.events.length - 1}` : ''}`).join(' · '))}${rest.length > 4 ? ' · …' : ''}</summary>${table(rest)}</details>` : ''}
<details class="evm-more" data-fold="evm-how"><summary>How the two sizes are measured</summary><p class="muted" style="font-size:11px;margin:4px 0 0">The dials on Markets print another figure for the same market: an average day over the next 30, from the 30-day vol (VXN, RVX, CME). Here it is the release day, from the shortest expiry after it, so the two differ. ${E(p.method)}</p></details></div>`;
}
