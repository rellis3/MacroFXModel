/**
 * Desk Terminal, Correlations & hedges tab: the Hedges sub-view (the modern form of correlations.html's Hedge Finder).
 *
 *   Hedge finder   for any market or today's book card, the candidates that have offset it: correlation over the
 *                  window, the side that offsets, how often the sign held over the last year (with the p10-p90 band of
 *                  the rolling correlation), the min-variance ratio, the variance it would have removed in-window
 *                  (r²), and the carry of the hedge leg where the policy-rate gap is known (/api/carry-vol).
 *   Book hedge     the biggest net currency exposure of the published calls on currency pairs (one equal unit each, js/publishedBook.js) and
 *                  the instruments that have moved against it. Read-only and descriptive.
 *
 *   Today          the same market and side, for a hedge held one session (08:00-17:00 London): partners ranked by in-session
 *                  hourly co-movement, the session ratio beside the daily one, and what the session ratio removed out of sample
 *                  (js/hedgeTodayCore.js, /api/hedge-today; evidence hedge-today, hedge-today-pick, hedge-today-daytype).
 *
 * The "Hedge signals" summary card (hedge-signals.html, /api/hedge-signals) was removed on 2026-11-06 when those signals
 * were retired: they were a spread mean-reversion system, not hedges, and were never tested (MD files/HEDGING_VS_SPREAD.md).
 *
 * Evidence (corrEvidence.js): the Book hedge is tested by hedge-finder-book (2026-11-06): its top row cut a proxy
 * book's daily 5% tail (VALIDATED, hedge-finder-book-es) but drawdowns and Sharpe were not shown (UNDERPOWERED), and the
 * currency's own USD pair cut the tail more. The per-market finder keeps its UNTESTED chip.
 */
import * as M from './corrMath.js';
import { chipsFor } from './corrEvidence.js';
import { rankToday, ccysOf } from '../hedgeTodayCore.js';
import { EQUAL_SIZE, equalCards, publishedExposure } from '../publishedBook.js';
import { netExposure } from '../deskExposure.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fin = v => v != null && Number.isFinite(v);
const sg = (v, dp = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}` : '–');
const name = id => esc(M.labelOf(id));
const DIR = { STRONG_LONG: 1, LONG: 1, SHORT: -1, STRONG_SHORT: -1 };

const H = { target: null, side: 1, inv: false, carry: null, today: null, todayErr: null, todayAsked: false, view: '', carryFail: null };

/** Today's live book cards (rated long or short) as [{ id, side, size }], biggest first. */
export function bookCards(D) {
  const cards = D?.cards ?? D?.run?.head?.book?.instruments ?? {};
  return Object.entries(cards).filter(([, c]) => DIR[c?.rating]).map(([id, c]) => ({ id, side: DIR[c.rating], size: +c.size || 0 })).sort((a, b) => b.size - a.size);
}
/** The published currency-pair calls as an exposure ({ after: { CCY: net } }, one equal unit each); null when no call is on a currency pair (there is then
 *  no currency exposure to offset: a gold call counts on the dollar only because gold is priced in it). */
export function callsExposure(cards) {
  const fx = publishedExposure(cards).fx; if (!fx.length) return null;
  const eq = equalCards(cards); return { after: netExposure(Object.fromEntries(fx.map(n => [n, eq[n]]))).net, calls: fx };
}
/** Carry of holding `id` on `side` (annual %, policy-rate gap) from /api/carry-vol's rates; null for non-FX. */
export function carryOf(id, side, cv) {
  const r = cv?.rates; if (!r || !/^[A-Z]{6}$/.test(id)) return null;
  const b = r[id.slice(0, 3)], q = r[id.slice(3)];
  return fin(b) && fin(q) ? side * (b - q) : null;
}
/** The FX leg(s) of `id` with no policy rate in /api/carry-vol (CNH, ZAR: the desk reads eight central banks). */
// six letters is not always a pair: Silver and Copper have no currency legs and so no carry line (site review 2026-12-28: "no SIL/VER rate")
const NOT_PAIR = new Set(['SILVER', 'COPPER', 'NATGAS']);
export const carryMissing = (id, cv) => (cv?.rates && /^[A-Z]{6}$/.test(id) && !NOT_PAIR.has(id) ? [id.slice(0, 3), id.slice(3)].filter(c => !fin(cv.rates[c])) : []);
const carryTxt = (c, id, cv) => (H.carryFail && /^[A-Z]{6}$/.test(id) ? `<span class="muted" data-load-failed="carry">${esc(H.carryFail)}</span>` : fin(c) ? `<span class="${c >= 0 ? 'ct-earn' : 'ct-pay'}" title="policy-rate gap, per year, before costs">${c >= 0 ? 'earns' : 'pays'} ${Math.abs(c).toFixed(2)}%/yr</span>`
  : carryMissing(id, cv).length ? `<span class="muted" title="no policy rate for ${esc(carryMissing(id, cv).join(', '))} in the carry feed">carry: no ${esc(carryMissing(id, cv).join('/'))} rate</span>` : '');

/** One ranked row: the candidate, its side, a -1..1 track with the p10-p90 band and today's correlation. */
export function rowHtml(r, { cv = null, w = 60 } = {}) {
  const W = 150, X = v => ((v + 1) / 2) * W;
  const band = fin(r.p10) && fin(r.p90) ? `<rect x="${X(r.p10)}" y="3" width="${Math.max(2, X(r.p90) - X(r.p10))}" height="12" rx="3" fill="rgba(var(--pur2rgb),.22)"/>` : '';
  const bar = `<svg viewBox="0 0 ${W} 18" width="${W}" height="18" role="img" aria-label="correlation ${sg(r.rho)}, p10 to p90 ${sg(r.p10)} to ${sg(r.p90)}"><rect x="0" y="8" width="${W}" height="2" fill="var(--line)"/><line x1="${W / 2}" x2="${W / 2}" y1="1" y2="17" stroke="var(--line2)"/>${band}<line x1="${W / 2}" x2="${X(r.rho)}" y1="9" y2="9" stroke="${r.rho >= 0 ? 'var(--pur)' : 'var(--gold)'}" stroke-width="4" stroke-linecap="round"/><circle cx="${X(r.rho)}" cy="9" r="4" fill="var(--tx)"/></svg>`;
  return `<div class="ct-hrow"><span class="ct-hn"><b class="mono">${name(r.id)}</b> <span class="chip ${r.side === 'long' ? 'pur' : 'gold'}" title="${r.side === 'long' ? 'moves against: held long alongside' : 'moves with: held short against'}">${esc(r.side)}</span></span>
<span class="ct-hb">${bar}<span class="mono">${sg(r.rho)}</span></span>
<span class="ct-hms"><span class="ct-hm ct-lead mono" title="min-variance hedge ratio: units of this per unit of the exposure, from the window's volatilities">ratio ${fin(r.ratio) ? r.ratio.toFixed(2) : '–'}</span>
<span class="ct-hm ct-lead mono" title="${fin(r.oos?.cut) ? `what this ratio really removed over the last ${esc(r.oos.n)} days, each day hedged with the ratio from the ${esc(w)} days before it${fin(r.oosEwma?.cut) ? `; the recency-weighted ratio removed ${Math.round(r.oosEwma.cut * 100)}%` : ''}` : 'not enough days'}">really removed ${fin(r.oos?.cut) ? Math.round(r.oos.cut * 100) + '%' : '–'}</span>
<span class="ct-hm ct-minor mono" title="share of ${esc(w)}-day windows over the last year with the same sign as today">sign held ${fin(r.share) ? Math.round(r.share * 100) + '%' : '–'}</span>
<span class="ct-hm ct-minor mono" title="the same ratio from a recency-weighted fit (EWMA, 250 days, decay 0.97). Out of sample over 12 test sets it removed about 1pp more variance than the plain window ratio (hedge-method-comparison)">recent-weighted ${fin(r.ratioEwma) ? r.ratioEwma.toFixed(2) : '–'}</span>
<span class="ct-hm ct-minor mono" title="share of the exposure's variance that ratio would have removed in-window (r²)">on paper ${Math.round(r.varCut * 100)}%</span>
<span class="ct-hm">${carryTxt(carryOf(r.id, r.side === 'long' ? 1 : -1, cv), r.id, cv)}</span>${M.failedOos(r) ? '<span class="chip dn" title="this ratio added variance on the days it had not seen: ranked last">failed out of sample</span>' : ''}</span></span></div>`;
}
export function listHtml(rows, opts = {}) {
  return rows.length ? `<div class="ct-hlist">${rows.map(r => rowHtml(r, opts)).join('')}</div>` : '<p class="muted">No candidate with a correlation of at least 0.10 over this window.</p>';
}

/** The Today card: one-session hedges for H.target on H.side (the evidence is in js/hedgeTodayCore.js). */
export function todayHtml(S, panel, { err = null } = {}) {
  const head = `<div class="ch"><span class="lbl">Today · hedge for one session</span><span class="r muted">08:00–17:00 London${panel ? ` · ${esc(panel.sessions.length)} sessions to ${esc(panel.sessions.at(-1))}` : ''}</span></div>`;
  if (!panel) return `<div class="card ct-today">${head}<p class="muted">${esc(err ?? 'The session panel builds when this view is first opened (OANDA hourly bars for every market, about a minute); it fills in here on its own.')}</p></div>`;
  const sym = panel.syms.find(x => M.idOf(x) === H.target);
  if (!sym) return `<div class="card ct-today">${head}<p class="muted">${name(H.target)} is not in the session panel (it holds the correlation build's ${esc(panel.syms.length)} OANDA markets). Pick one of those above.</p></div>`;
  const legs = ccysOf(sym), view = legs.includes(H.view) ? H.view : '';
  let rows = rankToday(panel, sym, { view: view || null }).map(r => ({ ...r, id: M.idOf(r.sym) }));
  if (H.side < 0) rows = rows.map(r => ({ ...r, side: r.side === 'long' ? 'short' : 'long' }));   // hedging a short flips every leg
  const daily = new Map(M.rankHedges(S, H.target, rows.map(r => r.id).filter(id => M.has(S, id)), { w: 60, minAbs: 0 }).map(r => [r.id, r]));
  const useless = r => r.held && !(r.held.cut > 0.005), keep = [...rows.filter(r => !r.cutsView && !useless(r)), ...rows.filter(r => !r.cutsView && useless(r))], cut = rows.filter(r => r.cutsView);
  const W = 120, X = v => ((v + 1) / 2) * W;
  const row = r => {
    const d = daily.get(r.id), twin = r.shares.length && Math.abs(r.rho) >= 0.8;
    const bar = `<svg viewBox="0 0 ${W} 18" width="${W}" height="18" role="img" aria-label="session correlation ${sg(r.rho)}"><rect x="0" y="8" width="${W}" height="2" fill="var(--line)"/><line x1="${W / 2}" x2="${W / 2}" y1="1" y2="17" stroke="var(--line2)"/><line x1="${W / 2}" x2="${X(r.rho)}" y1="9" y2="9" stroke="${r.rho >= 0 ? 'var(--pur)' : 'var(--gold)'}" stroke-width="4" stroke-linecap="round"/><circle cx="${X(r.rho)}" cy="9" r="4" fill="var(--tx)"/></svg>`;
    const flag = r.cutsView ? ` <span class="chip dn" title="it carries ${esc(view)}, the currency you are betting on: holding it against the trade cancels the view">cuts your ${esc(view)} view</span>`
      : twin ? ` <span class="chip gold" title="shares ${esc(r.shares.join(', '))} with ${name(H.target)} and moves almost one for one: holding it against the trade mostly closes the position">near-twin</span>` : '';
    return `<div class="ct-hrow"><span class="ct-hn"><b class="mono">${name(r.id)}</b> <span class="chip ${r.side === 'long' ? 'pur' : 'gold'}">${esc(r.side)}</span>${flag}</span>
<span class="ct-hb">${bar}<span class="mono">${sg(r.rho)}</span></span>
<span class="ct-hms"><span class="ct-hm mono" title="share of the last 120 sessions' 20-session correlations with today's sign">sign held ${fin(r.share) ? Math.round(r.share * 100) + '%' : '–'}</span>
<span class="ct-hm mono" title="session ratio: units of this per unit of ${name(H.target)}, from 08:00-17:00 hourly moves over the last 120 sessions, recent ones weighted more (EWMA 0.95)"><b>session ${fin(r.ratio) ? r.ratio.toFixed(2) : '–'}</b></span>
<span class="ct-hm mono" title="the daily 60-day ratio the Hedge finder below uses (NY close to NY close, overnight included)">daily ${fin(d?.ratio) ? d.ratio.toFixed(2) : '–'}</span>
<span class="ct-hm mono" title="${r.held ? `what the session ratio really removed from ${name(H.target)}'s 08:00-17:00 move over the last ${esc(r.held.n)} sessions, each hedged with the ratio from the sessions before it` : 'not enough sessions'}">${r.held ? (r.held.cut > 0.005 ? `removed ${Math.round(r.held.cut * 100)}%` : `<span class="chip dn" title="over the sessions it had not seen, holding this left the exposure moving as much or more: not a hedge">${r.held.cut < -0.005 ? `added ${Math.round(-r.held.cut * 100)}%: not a hedge` : 'removed nothing: not a hedge'}</span>`) : 'removed –'}</span></span></div>`;
  };
  const pills = legs.length ? `<div class="tt-pills" role="group" aria-label="what the trade is a bet on"><button type="button" data-hview="" aria-pressed="${!view}">The whole move</button>${legs.map(c => `<button type="button" data-hview="${esc(c)}" aria-pressed="${view === c}">A bet on ${esc(c)}</button>`).join('')}</div>` : '';
  return `<div class="card ct-today">${head}${pills ? `<div class="ct-bar">${pills}</div>` : ''}
<p class="tt-sum">Hedges for being <b>${H.side > 0 ? 'long' : 'short'} ${name(H.target)}</b> from the London morning to the New York afternoon${view ? `, keeping the ${esc(view)} view` : ''}.</p>
${keep.length ? `<p class="muted" style="font-size:11px;margin:0 0 4px">Each row: the market and side · how closely it has moved (−1 to +1) · how often that sign held · units per unit of ${name(H.target)}, for the session and for a day · how much of the risk it really removed</p><div class="ct-hlist">${keep.slice(0, 8).map(row).join('')}</div>` : '<p class="muted">No market with a session correlation of at least 0.10.</p>'}
${cut.length ? `<details class="ct-cut"><summary class="muted">${esc(cut.length)} more that carry ${esc(view)} (these cancel the view rather than hedge it)</summary><div class="ct-hlist">${cut.slice(0, 6).map(row).join('')}</div></details>` : ''}
<p class="tt-note">Ranked by the 20-session correlation of 08:00–17:00 hourly moves × how often its sign held. "session" = the hedge size from those hourly moves, which is what a hedge opened in the morning and closed in the afternoon is exposed to; "daily" = the size the Hedge finder below uses, which carries the overnight relationship into the session. Tested 2017–2026: the session size removed about 5pp more of the session's variance than the daily one on 12 of 12 test sets, most where the hedge is another asset class (indices against gold or yen); ranking by session moves beat ranking by daily moves on 7 of 8 markets. Sizing from past release days only did not help. Variance, not profit: no costs, no direction. "A bet on" sets aside partners that carry the currency you are betting on: holding them against the trade cancels the view.</p>${chipsFor('today')}</div>`;
}

function targets(S, D) {
  const book = bookCards(D).filter(c => M.has(S, c.id));
  const ids = M.SETS.key.concat(S.ids).filter((id, i, a) => a.indexOf(id) === i && M.has(S, id));
  return { book, ids };
}

/** The first row of the list in words: what has offset most, at what size, and what that size really removed out of sample. Past figures, not advice. */
export const topText = (r, w) => (r && Number.isFinite(r.ratio) && Number.isFinite(r.oos?.cut) ? ` The top of the list: <b>${esc(r.side)} ${name(r.id)}</b> at ${Math.abs(r.ratio).toFixed(2)} units, which removed ${Math.round(r.oos.cut * 100)}% of the variance over the last ${esc(r.oos.n)} days, each sized from the ${esc(w)} days before it.` : '');
/** The sub-view's HTML (state kept in this module; the tab redraws on any control). */
export function html(S, { win = 60, book: D = {}, winPills = () => '' } = {}) {
  const { book, ids } = targets(S, D);
  if (!H.target || !M.has(S, H.target)) { const b = book[0]; H.target = b?.id ?? 'EURUSD'; H.side = b?.side ?? 1; }
  const cands = S.ids.filter(id => id !== H.target);
  let rows = M.rankHedges(S, H.target, cands, { w: win, inverseOnly: H.inv });
  if (H.side < 0) rows = rows.map(r => ({ ...r, side: r.side === 'long' ? 'short' : 'long' }));   // hedging a short flips every leg
  const opt = (id, lab) => `<option value="${esc(id)}"${id === H.target ? ' selected' : ''}>${esc(lab)}</option>`;
  const bookNote = book.length ? '' : '<option disabled>(no live book cards)</option>';
  const exp = callsExposure(D?.cards), bh = exp ? M.bookHedges(S, exp, S.ids, { w: win }) : null;
  return `${todayHtml(S, H.today, { err: H.todayErr })}
<div class="ct-bar"><span class="lbl">Window for the two cards below</span>${winPills(win)}</div>
<div class="ct-grid${bh ? '' : ' ct-solo'}">
<div class="card"><div class="ch"><span class="lbl">Hedge finder</span><span class="r muted">ranked by |correlation| × how often its sign held</span></div>
<div class="ct-bar"><label class="ct-sel">Market <select data-htgt><optgroup label="Today's book">${book.map(c => opt(c.id, `${M.labelOf(c.id)} · ${c.side > 0 ? 'long' : 'short'}`)).join('')}${bookNote}</optgroup><optgroup label="Markets">${ids.map(id => opt(id, M.labelOf(id))).join('')}</optgroup></select></label>
<div class="tt-pills" role="group"><button type="button" data-hside="1" aria-pressed="${H.side > 0}">Long it</button><button type="button" data-hside="-1" aria-pressed="${H.side < 0}">Short it</button></div>
<div class="tt-pills" role="group"><button type="button" data-hinv="0" aria-pressed="${!H.inv}">Any sign</button><button type="button" data-hinv="1" aria-pressed="${H.inv}">Inverse only</button></div></div>
<p class="tt-sum">Hedges for being <b>${H.side > 0 ? 'long' : 'short'} ${name(H.target)}</b> over the last ${esc(win)} days.${topText(rows[0], win)}</p>
<div id="ct-hlist">${listHtml(rows.slice(0, 12), { cv: H.carry, w: win })}</div>
<p class="tt-note">Bar: today's ${esc(win)}-day correlation (purple = moves with it, gold = moves against it); the shaded band is where that correlation sat 80% of the time over the last year. "sign held" = share of those windows with today's sign. "ratio" = the min-variance hedge size, "recent-weighted" = the same size with recent days counting more, "really removed" = the share of the variance the ratio took out on the last 250 days it had not seen, "on paper" = the share it would have taken out of the days it was fitted on. Past co-movement only.</p>${chipsFor('hedges')}</div>
<div class="card"><div class="ch"><span class="lbl">Book hedge</span><span class="r"><span class="chip">descriptive · read-only</span></span></div>${bookHedgeHtml(bh, exp, win, D?.cards)}</div>
</div>`;
}

export function bookHedgeHtml(bh, exp, win, calls = null) {
  if (!exp) {
    const x = publishedExposure(calls), kinds = x.groups.map(g => `${g.n} on ${g.key} (${g.names.join(', ')})`).join(', ');
    return `<p class="muted">${!x.n ? 'The bias system has no call either way right now, so there is nothing to offset.'
      : `${x.n === 1 ? 'The one published call is not on a currency pair' : `None of the ${x.n} published calls is on a currency pair`}: ${esc(kinds)}. So there is no currency exposure to offset. To see what has moved against ${x.n === 1 ? 'it' : 'one of them'}, pick it in the hedge finder.`}</p>`;
  }
  if (!bh) return `<p class="muted">The published currency-pair calls (${esc((exp.calls ?? []).join(', '))}) cancel out: no net exposure among the eight currencies.</p>`;
  const capped = exp.before && fin(exp.before[bh.ccy]) && exp.before[bh.ccy] !== bh.net ? ` (${sg(exp.before[bh.ccy], 1)} before the ±${esc(exp.cap)} cap)` : '';
  return `<p class="tt-sum">Biggest net exposure: <b>${bh.net > 0 ? 'long' : 'short'} ${esc(bh.ccy)} ${sg(bh.net, 1)}</b>${esc(capped)}.</p>
<p class="muted">From ${exp.calls ? `the currency-pair calls (${esc(exp.calls.join(', '))}): ${EQUAL_SIZE}` : 'the book'}. Read as the ${esc(bh.ccy)} basket (against the other seven), ${bh.net > 0 ? 'long' : 'short'}. These are the markets that have moved against that over the last ${esc(win)} days. Pairs that contain ${esc(bh.ccy)} are left out: trading those cuts the exposure rather than hedging it.</p>
${listHtml(bh.rows.slice(0, 8), { cv: H.carry, w: win })}<p class="tt-note">What has offset this exposure, not a trade anyone has made. Tested on a 26-year proxy book: holding the top row daily cut the daily 5% tail by about 9% but not the drawdowns, cost about 0.06 Sharpe in spreads, did nothing for USD or JPY exposures, and the currency's own USD pair cut the tail more. The calls themselves are on Overview.</p>${chipsFor('bookHedge')}`;
}

/** After the HTML is in: fetch the carry rates once, then redraw. */
export function after(box, S, { getJson, redraw } = {}) {
  if (!box) return;
  if (!H.today && !H.todayAsked) {
    H.todayAsked = true;
    // redraw() itself checks that this view is still open. Testing the box instead left the card on "it fills in here on its own" for good: the carry answer lands first and
    // redraws the view, so by the time the session panel arrives the box this call was given is no longer on the page (site review 2026-12-29).
    const load = tries => getJson('/api/hedge-today').then(d => {
      if (d?.ok && d.panel) { H.today = d.panel; H.todayErr = null; }
      else { H.todayErr = d?.error ?? 'The session panel did not load.'; if (tries > 0 && d?.building) setTimeout(() => load(tries - 1), 40_000); }
      redraw?.();
    }).catch(e => { H.todayErr = `The session panel did not load: ${e?.message ?? e}`; redraw?.(); });
    load(6);
  }
  if (!H.carry && !H.carryAsked) { H.carryAsked = true; getJson('/api/carry-vol').then(cv => { if (cv?.ok) { H.carry = cv; H.carryFail = null; } else H.carryFail = globalThis.loadFail?.text('carry') ?? 'carry: could not load'; redraw?.(); }).catch(() => { H.carryFail = globalThis.loadFail?.text('carry') ?? 'carry: could not load'; redraw?.(); }); }
}
export function onClick(_e, t, redraw) {
  const ds = t.dataset;
  if (ds.hside) { H.side = +ds.hside; redraw(); }
  else if (ds.hinv) { H.inv = ds.hinv === '1'; redraw(); }
  else if (ds.hview != null) { H.view = ds.hview; redraw(); }
}
export function onChange(e, redraw) {
  const s = e.target;
  if (s.matches('[data-htgt]')) { H.target = s.value; H.view = ''; const opt = s.selectedOptions?.[0]; if (opt && /· (long|short)$/.test(opt.textContent)) H.side = /long$/.test(opt.textContent) ? 1 : -1; redraw(); }
}
export const _state = H;   // tests
