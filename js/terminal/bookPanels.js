/**
 * Desk Terminal: the book as decision support. THE BOOK IS THE PUBLISHED CALLS on screen (D.cards), one equal unit each (js/publishedBook.js);
 * the desk run's own paper book is on the owner's Desk Office page, named as such. Draws, from outputs the run already has (no new score, no forecast):
 *   Overview   book intelligence (js/terminal/bookIntel.js), what the calls add up to, and the risk warnings (js/publishedBook.js);
 *   Charts     the book flow with three views (construction / net / gross), concentration flags, a clickable
 *              currency panel and clickable cards (js/terminal/bookView.js), and the Currency Manager's ranking
 *              against the realised order (js/terminal/rankReality.js);
 *   Analytics  the scenario map: every standard scenario and replay against every card (js/terminal/scenarioMap.js).
 *
 * Loaded as a module by desk-terminal.html after its classic script, so the page's globals (D, getJson, openModal,
 * assetCard, assetChart, ccyModal) are in scope. It exposes drawBookIntel, drawBookFlow, drawScenarioMap and
 * drawRankReality on globalThis; the page calls them when it draws a tab.
 */
import { boardClosed } from '../marketCalendars.js';
import * as BV from './bookView.js';
import { scenarioMatrix, matrixHtml } from './scenarioMap.js';
import { bookIntel } from './bookIntel.js';
import { EQUAL_SIZE, callsKey, noCallReasons, publishedExposure, publishedWarnings, sidedCalls } from '../publishedBook.js';
import { rankRows, rankHistory, rankTableHtml, rankHeatHtml, chanceNote } from './rankReality.js';

const h = BV.esc;
const S = { view: (() => { try { return localStorage.getItem('deskTerminalFlowView') || 'construction'; } catch { return 'construction'; } })(), sel: null, cache: {} };
const once = (k, f) => (S.cache[k] ??= f().then(r => { if (!r || r.ok === false) setTimeout(() => { delete S.cache[k]; }, 60_000); return r; }));
const bookKey = () => callsKey(cards());
const riskRead = () => once(`risk|${bookKey()}`, () => getJson('/api/desk-risk?book=published'));
// the effective-bets figure the site calls its headline: the 500-day factor model (/api/book-risk), the one Record > Analytics prints
const factorRead = () => once(`bkr|${bookKey()}`, () => getJson('/api/book-risk?book=published'));
const scenRead = () => once(`scen|${bookKey()}`, () => getJson('/api/scenarios?full=1&book=published'));
const ccyView = () => D?.ccy ?? D?.run?.head?.book?.currencies ?? {};   // the currency read the Currencies tab shows
const cards = () => D?.cards ?? D?.run?.head?.book?.instruments ?? {};   // the current cards (book + session updates, js/terminal/callOfRecord.js): one call per market
function openCard(n) { const c = D?.cards?.[n]; if (!c) return; openModal(assetCard(n, c, true)); assetChart(document.getElementById('achart'), n, c); }
// a read the desk login may not make comes back as { ok:false, error:'owner only' } (desk-terminal.html getJson): hide the whole panel, never show its heading over a message
const withheld = r => r?.ok === false && r?.error === 'owner only';
const hideShell = el => { const w = el.closest?.('[data-surface]') ?? el; w.setAttribute('data-empty', ''); w.hidden = true; el.innerHTML = ''; };
const onKey = (x, go) => { x.onclick = e => { e.preventDefault?.(); go(); }; x.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; };

// ── Overview: book intelligence ──
async function drawBookIntel(el) {
  if (!el || !D?.run?.head?.ok || globalThis.deskSurfaceOn?.('panel.ov.bookintel') === false) return;   // the module-ready call below is not gated by the page: a viewer's book data is withheld, so the panel must never be built for them
  const draw = (risk, scen, factor = null) => {
    const m = scen?.ok ? scenarioMatrix(scen, cards(), { groups: BV.concentration(cards(), risk?.ok ? risk : null) }) : null;
    const x = bookIntel({ run: D.run, cards: cards(), risk, matrix: m, factor });
    // under four calls the block is one line carrying the same figures; with more it opens by itself (site review C10-088)
    const card = `<div class="card bi"><div class="ch"><span class="lbl">Book intelligence</span><span class="r muted">${h(EQUAL_SIZE)} · descriptive, not a forecast</span></div>
<div class="bi-tiles">${x.tiles.map(t => `<div class="bi-tile"><div class="lbl">${h(t.k)}</div><div class="v ${h(t.tone)}">${h(t.v)}</div><div class="s">${h(t.s)}</div></div>`).join('')}</div>
<ul class="bi-list">${x.bullets.map(b => `<li>${h(b)}</li>`).join('')}</ul>
<div class="tt-note">Written by template from the published calls, their daily correlations and the scenario engine. The unit: one call at size 1 moving one usual day. No model call.</div></div>`;
    const t = x.tiles, say = t.length ? `${t.filter(k => k.v && k.v !== '–').map(k => `${k.k.toLowerCase()}: ${k.v}`).join(' · ')}` : 'loading';
    el.innerHTML = globalThis.memFold ? globalThis.memFold('ov.bookintel', 'The calls as one book', say, card, { open: sidedCalls(cards()).length > 3 }) : card;
  };
  if (!el.innerHTML) draw(null, null);
  const [risk, scen, factor] = await Promise.all([riskRead(), scenRead(), factorRead()]);
  if (el.isConnected) draw(risk, scen, factor);
}

// ── Overview: what the published calls add up to, and what could go wrong with them ──
const dirWord = v => (v > 0 ? 'bullish' : v < 0 ? 'bearish' : 'balanced');
export function exposureHtml(calls, { currencies = true } = {}) {
  const x = publishedExposure(calls);
  if (!x.n) return '<p class="muted">The bias system has no call either way right now, so there is nothing to add up.</p>';
  const m = Math.max(1, ...x.groups.map(g => Math.abs(g.net)), ...x.currencies.map(c => Math.abs(c.net)));
  const row = (k, r) => `<div class="pe-row" style="display:grid;grid-template-columns:104px 1fr 104px;gap:8px;align-items:center;margin:5px 0" title="${h(r.names.join(', '))}"><b style="font-size:12.5px">${h(k)}</b><div style="position:relative;height:12px;background:var(--bg3);border-radius:4px"><i style="position:absolute;left:50%;top:-2px;bottom:-2px;width:1px;background:var(--line2)"></i><i style="position:absolute;top:1px;height:10px;border-radius:3px;${r.net >= 0 ? 'left:50%' : 'right:50%'};width:${(Math.abs(r.net) / m) * 50}%;background:${r.net >= 0 ? 'var(--up)' : 'var(--dn)'}"></i></div><span class="mono ${r.net > 0 ? 'up' : r.net < 0 ? 'dn' : ''}" style="font-size:12px">${r.net > 0 ? '+' : r.net < 0 ? '−' : ''}${Math.abs(r.net)} ${dirWord(r.net)}</span></div>`;
  const usd = x.currencies.find(c => c.key === 'USD');
  const ccy = !currencies ? '' : x.fx.length ? `<div class="lbl" style="margin-top:10px">By currency</div>${x.currencies.map(c => row(c.key, c)).join('')}`
    : `<p class="muted" style="font-size:12px;margin:8px 0 0">None of the calls is on a currency pair, so there is no currency view to add up.${usd ? ` ${h(usd.names.join(', '))} ${usd.names.length === 1 ? 'is' : 'are'} priced in dollars, so ${usd.names.length === 1 ? 'it counts' : 'they count'} as ${usd.net > 0 ? '+' : '−'}${Math.abs(usd.net)} on the dollar.` : ''}</p>`;
  return `<div class="lbl">By kind of market</div>${x.groups.map(g => row(g.key[0].toUpperCase() + g.key.slice(1), g)).join('')}${ccy}`;
}
function drawExposure(el) {
  if (!el || globalThis.deskSurfaceOn?.('panel.ov.exposure') === false) return;
  const card = `<div class="card"><div class="ch"><span class="lbl">What the calls add up to</span><span class="r muted">${h(EQUAL_SIZE)}</span></div>${exposureHtml(cards())}</div>`, x = publishedExposure(cards()), sg = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`;
  const say = x.n ? `same calls, another view: ${x.groups.map(g => `${g.key} ${sg(g.net)} ${dirWord(g.net)}`).join(', ')}${x.currencies.length ? ` · ${x.currencies.slice(0, 3).map(c => `${c.key} ${sg(c.net)}`).join(', ')}` : ''}` : 'no calls to add up';
  el.innerHTML = globalThis.memFold ? globalThis.memFold('ov.exposure', 'What the calls add up to', say, card) : card;
}
/** Under Today's book: why the other markets carry no call, and the three nearest to one (site review C10-072). */
export function whyNoneHtml(calls) {
  const r = noCallReasons(calls);
  if (!r) return '';
  return `<div class="muted" style="font-size:12.5px;margin-top:8px"><b>Why the others carry none:</b> ${h(r.text)}.${r.near.length ? ` Nearest to a call: ${r.near.map(x => `<span class="click" tabindex="0" data-whynone="${h(x.m)}">${h(x.m)} <b class="mono">${x.score > 0 ? '+' : '−'}${Math.abs(x.score).toFixed(2)}</b></span>`).join(', ')}. These are not calls.` : ''}</div>`;
}
function drawWhyNone(el) {
  if (!el || globalThis.deskSurfaceOn?.('panel.ov.book') === false) return;
  el.innerHTML = whyNoneHtml(cards());
  el.querySelectorAll('[data-whynone]').forEach(x => onKey(x, () => openCard(x.dataset.whynone)));
}
export function warningsHtml(calls, core = null) {
  const none = !Object.keys(calls ?? {}).length || Object.values(calls).every(c => c.call === 'UNAVAILABLE') ? 'The bias system did not answer, so there are no calls to check.' : sidedCalls(calls).length ? 'Nothing stands out.' : 'No call either way right now, so nothing to warn about.';
  return publishedWarnings(calls, { core }).map(r => `<li style="margin:6px 0">${h(r)}</li>`).join('') || `<li class="muted">${none}</li>`;
}
function drawRiskWarnings(el) {
  if (!el || globalThis.deskSurfaceOn?.('panel.ov.riskwarn') === false) return;
  el.innerHTML = warningsHtml(cards(), D?.run?.coreFacts ?? null);
}

// ── Charts: the book flow ──
const VIEWS = {
  construction: ['By currency', 'which calls use each currency; a pair counts half on each side, every call counts the same'],
  net: ['Net', 'per currency, calls for it minus calls against it (a pair counts for its base and against its quote; commodities count against USD; indices on their own line)'],
  gross: ['Every call', 'each call counted in full on every currency it touches · the label shows the net'],
};
async function drawBookFlow(el) {
  if (!el || globalThis.deskSurfaceOn?.('panel.charts.bookflow') === false) return;
  if (!Object.keys(cards()).length) { el.innerHTML = '<p class="muted">The calls did not load.</p>'; return; }
  const risk = await riskRead();
  const cs = cards(), cv = ccyView(), check = BV.viewCheck(cs, cv), flags = BV.concentration(cs, risk?.ok ? risk : null), tally = BV.viewTally(check);
  const live = BV.liveCards(cs), stale = live.filter(([, c]) => c.stale).map(([n]) => n);
  const render = () => {
    const [, sub] = VIEWS[S.view] ?? VIEWS.construction;
    const body = S.view === 'net' ? BV.netBarsHtml(cs, { ccyView: cv, sel: S.sel })
      : `<div class="bf-scroll">${BV.flowSvg(cs, S.view, { ranking: D.ranking ?? [], sel: S.sel, check, narrow: (el.clientWidth || innerWidth) < 600 })}</div>`;
    el.innerHTML = `<div class="bf-top"><div class="tt-pills" role="group" aria-label="flow view">${Object.entries(VIEWS).map(([k, [l]]) => `<button type="button" data-bfview="${k}" aria-pressed="${S.view === k}">${h(l)}</button>`).join('')}</div><span class="muted bf-sub">${h(sub)}</span></div>
${flags.length ? `<div class="bf-flags">${flags.slice(0, 4).map(f => `<div class="bf-flag" data-bfccy="${h(f.ccy)}" tabindex="0" role="button"><span class="chip gold">concentration</span> ${h(BV.flagText(f, { days: risk?.days ?? null }))}</div>`).join('')}${flags.length > 4 ? `<div class="muted">+${flags.length - 4} more groups of three or more cards on one leg.</div>` : ''}</div>` : ''}
${body}
<div class="muted bf-foot">The ${live.length} call${live.length === 1 ? '' : 's'} the bias system gives now, from its own inputs. The desk's ruling and currency ranking do not feed ${live.length === 1 ? 'it' : 'them'}.${stale.length ? ` <span class="gold">Resting on old data: ${h(stale.join(', '))}.</span>` : ''} ${tally.judged ? `The desk run's own view of the two currencies agrees with ${tally.agree} of ${tally.judged} pair calls${tally.against.length ? ` and disagrees on ${h(tally.against.join(', '))}` : ''}; it is commentary.` : ''} Tap a currency to isolate it, a card for its analysis.${S.view === 'construction' ? ' Ribbons: green = the call is for that currency, red = against it, grey = an index on its home currency.' : ''}</div>
<div id="bfpanel"></div>`;
    if (S.sel) {
      const x = BV.currencyDetail(S.sel, cs, cv, check);
      el.querySelector('#bfpanel').innerHTML = BV.currencyPanelHtml(x, { flags, days: risk?.days ?? null });
    }
    el.querySelectorAll('[data-bfview]').forEach(x => { x.onclick = () => { S.view = x.dataset.bfview; try { localStorage.setItem('deskTerminalFlowView', S.view); } catch { /* fine */ } render(); }; });
    el.querySelectorAll('[data-bfccy]').forEach(x => onKey(x, () => { S.sel = S.sel === x.dataset.bfccy && !x.classList.contains('bf-flag') ? null : x.dataset.bfccy; render(); el.querySelector('#bfpanel')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }));
    el.querySelectorAll('[data-inst]').forEach(x => onKey(x, () => openCard(x.dataset.inst)));
    el.querySelector('.bf-clear')?.addEventListener('click', () => { S.sel = null; render(); });
    el.querySelectorAll('[data-ccymodal]').forEach(x => onKey(x, () => globalThis.ccyModal?.(x.dataset.ccymodal)));
  };
  render();
}

// ── Analytics: the scenario map ──
async function drawScenarioMap(el) {
  if (!el || globalThis.deskSurfaceOn?.('panel.ana.scenmap') === false) return;
  el.innerHTML = '<div class="card muted">Running every scenario on every card…</div>';
  const [scen, risk] = await Promise.all([scenRead(), riskRead()]);
  if (!scen?.ok) { el.innerHTML = `<div class="card muted">${h(scen?.error ?? 'No scenario read yet.')}</div>`; return; }
  const m = scenarioMatrix(scen, cards(), { groups: BV.concentration(cards(), risk?.ok ? risk : null) });
  const flagged = m.rows.filter(r => r.hits?.some(x => x.sign < 0)).length;
  el.innerHTML = `<div class="card"><div class="ch"><span class="lbl">Scenario map</span><span class="r muted">${m.rows.length} scenario${m.rows.length === 1 ? '' : 's'} × ${m.cols.length} call${m.cols.length === 1 ? '' : 's'} · card-σ</span></div>
<div class="sm-label">Hypothetical: today's sensitivities, not a forecast; replays apply past realised moves to today's calls. The book here is ${h(EQUAL_SIZE)}.</div>
${matrixHtml(m)}
<p class="tt-note">Each cell is what the scenario does to that call, in card-σ (one call at size 1 moving one daily σ) from the scenario engine, the same calculation as the Factor risk and scenarios panel; Book is all the calls together (card-σ, and % of their combined size). Colour strength is relative to the largest card in the row. ◆ marks ${flagged ? `the ${flagged} row${flagged === 1 ? '' : 's'}` : 'rows'} where one shock hits three or more cards on the same side of one currency leg the same way.${m.full ? '' : ' This server lists only the worst and best few cards per row: "·" = not listed, not zero.'} "·" also marks a call with no price history or one that appeared after this was worked out. Scenarios are linear and one-day; big shocks are where betas are least reliable. Model ${h(scen.model?.asOf ?? '–')}, ${h(scen.model?.factorDays?.n ?? '–')} factor days.</p></div>`;
  el.querySelectorAll('[data-inst]').forEach(x => onKey(x, () => openCard(x.dataset.inst)));
}

// ── Charts: ranking vs realised ──
async function drawRankReality(el) {
  if (!el) return;
  el.innerHTML = '<div class="card muted">Reading the scored days…</div>';
  const idx = await once('tr', () => getJson('/api/thesis-reality'));
  if (withheld(idx)) return hideShell(el);   // the desk login is refused this route (it carries the book's sizes), so the ranking panel is not shown to it at all
  const dates = (idx?.dates ?? []).filter(d => !boardClosed(d)).slice(-30);   // 25 December and 1 January have no session to rank (site review, 2026-12-27)
  if (!dates.length) { el.innerHTML = `<div class="card muted">${h(idx?.error ?? 'No scored day yet: the first is built after the evening score.')}</div>`; return; }
  const days = (await Promise.all(dates.map(d => (d === idx?.day?.date ? Promise.resolve({ ok: true, day: idx.day }) : once(`tr|${d}`, () => getJson(`/api/thesis-reality?date=${d}`)))))).filter(r => r?.ok && r.day).map(r => r.day);
  const latest = days.at(-1), t = rankRows(latest), hist = rankHistory(days, { w: 5 }), last = hist.rolling.at(-1);
  const pct = v => (v == null ? '–' : `${Math.round(v * 100)}%`), sg = v => (v == null ? '–' : `${v > 0 ? '+' : ''}${v.toFixed(2)}`);
  globalThis.bookSay?.(hist);
  el.innerHTML = `<div class="grid g2" style="align-items:start"><div class="card"><div class="ch"><span class="lbl">Ranking vs realised · ${h(t?.date ?? '–')}</span><span class="r muted">latest scored day</span></div>${rankTableHtml(t)}</div>
<div class="card"><div class="ch"><span class="lbl">History</span><span class="r muted">n = ${hist.days} scored day${hist.days === 1 ? '' : 's'}${hist.rhoN < hist.days ? ` (${hist.rhoN} with a rank correlation; the mean is over those)` : ''} · last scored ${h(latest?.date ?? '–')}</span></div>
${rankVerdictHtml(hist, latest?.date)}
<div class="tt-tiles"><div class="tt-tile"><div class="lbl">Mean Spearman</div><div class="v">${sg(hist.meanRho)}</div><div class="s">over ${hist.rhoN} day${hist.rhoN === 1 ? '' : 's'}</div></div><div class="tt-tile"><div class="lbl">Rolling ${hist.w}-day</div><div class="v">${sg(last?.mean ?? null)}</div><div class="s">mean of the last ${last?.n ?? 0}</div></div><div class="tt-tile"><div class="lbl">Top / bottom hit rate</div><div class="v">${pct(hist.hit.share)}</div><div class="s">${hist.hit.right} of ${hist.hit.n} calls in the right half${chanceNote(hist.hit)}</div></div></div>
${rankHeatHtml(hist)}
<p class="tt-note">Cells show each currency's realised rank that day (1 = strongest). ▲ / ▼ = the desk ranked it top / bottom that morning, coloured by where it finished (green = near the top, red = near the bottom). When several currencies tie for top or bottom, one of them carries the mark, the one the desk's list put first or last, so the hit rate rests on that order too. So a green ▲ or a red ▼ was right and a red ▲ or a green ▼ was a miss. rho = Spearman of the morning order against the realised order; currencies with the same bias are ranked as a tie. Hit rate: the desk's top currency finishing in the realised top half and its bottom one in the bottom half. From the thesis-vs-reality records (08:00-21:00 London, moves in u): the last ${days.length} days with a ranking scored. The desk's record on Analytics counts evenings the whole book was scored, so its day count differs. Descriptive of the desk's own record, ${hist.days < 20 ? `only ${hist.days} day${hist.days === 1 ? '' : 's'}: an anecdote, not evidence` : 'not a tested signal'}.</p></div></div>`;
}

globalThis.drawBookIntel = drawBookIntel;
globalThis.drawBookFlow = drawBookFlow;
globalThis.drawScenarioMap = drawScenarioMap;
globalThis.drawExposure = drawExposure;
globalThis.drawWhyNone = drawWhyNone;
globalThis.drawRiskWarnings = drawRiskWarnings;
globalThis.drawRankReality = drawRankReality;
/**
 * The ranking record said plainly at the top (review 2026-11-27: "mean Spearman +0.08 (no skill) buried"). Below 0.2 in size,
 * or under 20 days, the line says no skill is shown; it never calls a record skill on fewer than 20 days.
 */
export function rankVerdictHtml(hist, date) {
  const r = hist?.meanRho, n = hist?.rhoN ?? 0, last = hist?.rolling?.at?.(-1);
  if (r == null || !n) return '';
  const s = `${r > 0 ? '+' : ''}${r.toFixed(2)}`;
  const word = Math.abs(r) < 0.2 ? `no skill shown: the morning order matched how the currencies finished about as well as chance (mean Spearman ${s} over ${n} day${n === 1 ? '' : 's'})`
    : r < 0 ? `the morning order ran against how the currencies finished (mean Spearman ${s} over ${n} days)`
      : n < 20 ? `leaning right (mean Spearman ${s}) but only ${n} days: too few to call it skill` : `the morning order matched the finish better than chance (mean Spearman ${s} over ${n} days)`;
  return `<p class="tt-sum" style="margin:0 0 8px"><b>Verdict so far:</b> ${word}${Number.isFinite(last?.mean) && last.n >= 3 && Math.abs(last.mean) >= 0.2 ? `. The last ${last.n} days ran ${last.mean < 0 ? 'against' : 'with'} the order (mean ${last.mean > 0 ? '+' : ''}${last.mean.toFixed(2)})` : ''}${date ? `. Last scored ${h(date)}` : ''}.</p>`;
}
// the Overview was drawn before this module loaded
const ready = () => new Promise(res => { const t0 = Date.now(); const go = () => ((typeof D !== 'undefined' && D.run) || Date.now() - t0 > 30_000 ? res() : setTimeout(go, 150)); go(); });
ready().then(() => { drawBookIntel(document.getElementById('bkintel')); drawExposure(document.getElementById('ovexposure')); drawRiskWarnings(document.getElementById('ovriskwarn')); drawWhyNone(document.getElementById('ovwhynone')); if (document.getElementById('flow') && !document.getElementById('flow').innerHTML) drawBookFlow(document.getElementById('flow')); });
