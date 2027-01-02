/**
 * Desk Terminal: four tabs brought over from today.html and the owner's build list (#7 what changed, #8 the research
 * pipeline, #9 per-pair pages), drawn in the terminal's own style.
 *
 *   Chain     the macro chain as the centrepiece (js/macroChain.js judges every link, as on today.html), its read, then
 *             the Global Read, the Day Read, Desk watch, Precedent, the Timeline and the week ahead.
 *   Pair      one page per market (desk-terminal.html#pair=EURUSD): the desk's card, the level chart, today.html's pair
 *             drill (Global Read), rates, fair value of both legs, options skew, COT and the retail crowd,
 *             seasonality, session hours, carry against vol, precedent, the chain links it sits on, and research.
 *   Changed   what moved since the previous book, ranked by how much it matters to the book (js/terminal/whatChanged.js).
 *   Research  the research pod's dossiers, proposals by lifecycle stage, and systems with their live checks.
 *
 * Loaded as a module by desk-terminal.html after its classic script, so the page's globals (D, E, getJson, tip,
 * openModal, ccyModal, rateChip, scoreBar, spk ...) are in scope. Nothing here makes a paid model call on load: the
 * chain read is peeked (free, cached server-side) and only written when the button is pressed, as on today.html.
 */
import { ordinal } from './ordinal.js';
import { boardClosed } from '../marketCalendars.js';
import * as CB from './chainBoard.js';
import * as CPL from './chainPlain.js';
import { checkItems } from './newsCheck.js';
import { ruledOutLinks } from './todayPlain.js';
import { setLiveFrozen } from '../macroChain.js';
import { whatChanged, publishedBiases } from './whatChanged.js';
import * as PV from './pairView.js';
import * as CSV from './chainStatsView.js';
import { reactionsHtml, sizeSay } from './reactionPanel.js';
import { surpriseRollup, rollupHtml, pairStripHtml } from './surpriseRollup.js';
import { legChartHtml, mountLegChart } from './legChartView.js';
import { trimInputs } from './jarvisCore.js';
import { analogueHtml, mountAnalogue } from './analogueView.js';
import { keepFolds } from './keepFolds.js';
globalThis.keepFolds = keepFolds;
import { seasonUsual, seasonNoise } from './boardHistory.js';
import { reportedHtml } from '../earningsReported.js';
import { reviewState, stateChip, unreviewedNote } from './reviewState.js';
import './morningWalk.js';   // the Morning button (widget.morningwalk, preview): eight questions in a trader's order, one existing panel each, with the Evidence Book grade behind it
import './panelGuides.js';   // a "So what" line and a "How to read it" lesson link under each panel of the Morning walk screen (widget.panelguides, preview)
import './globe3dView.js';   // the money globe in 3D under the World stress strip (widget.globe3d, preview): the same globe H.E.L.I.X. draws, hosted here in the terminal's colours
import './stripPlace.js';   // where the World stress line and the globe bar sit: under the answer on Today, one thin line elsewhere (site map 2.1, 2.22)
import './linkedChip.js';   // the frame's one chip that says which market is linked, with a way to clear it (approved change 5)
import './myPanelsView.js';   // the Panels button (widget.mypanels, preview): hide and bring back panels per tab
import './layoutView.js';
import './tabGroups.js';   // nine nav buttons with pills for the merged tabs; drives the original tab strip (tabGroupsCore.js)   // the Layout button (widget.layouteditor, preview): move panels within their block, lock, share (owner)
import { boardHtml as macroBoardHtml, pick as macroBoardPick } from './macroEngines.js';
import { DESK_EVIDENCE, citable } from '../deskEvidence.js';
import * as FVV from './fairValueView.js';
import * as CBV from './cbBoardView.js';
import * as ACV from './autocorrView.js';
import { londonHours, gap10For, resText } from './deepWords.js';
import * as LLV from './leadLagView.js';
import * as OPV from './optionsView.js';
import * as OG from './optionsGroups.js';
import * as ORD from './optionsRead.js';
import * as OSE from './optionsSections.js';
import * as OBK from './optionsBook.js';
import * as ODL from './optionsDealers.js';
import * as OLV from './optionsLevels.js';
import * as OEX from './optionsExport.js';
import * as OAH from './optionsAhead.js';
import * as OIN from './optionsIntraday.js';
import { attachTape } from './optionTapeView.js';
import * as OOR from './optionsOrders.js';
import { gammaLiveHtml, mountGammaLive } from './gammaLivePanel.js';
import { deriveBook, gammaField } from '../gammaLiveChart.js';
import { oiRippleBook, oiBookLegs as oiLegsOf, oiMoneySize } from '../oi.js';
import { hedgingScenario } from '../hedgingScenario.js';
import { cmeBookContracts } from '../hedgingBooks.js';
import './loadFail.js';
import { plainField } from '../deskPlain.js';
globalThis.deskPlainField = plainField;   // the page script's own rows of model text (Releases ahead) go through the same plain-words filter
import { impactLineHtml } from '../releaseImpactView.js';
globalThis.releaseImpactHtml = impactLineHtml;   // the asset cards are drawn by the page script
import { terrainHtml, mountTerrain, terrainKeys, terrainStore, bookLegs } from './terrainPanel.js';
import { smilePanelHtml, mountSmile, SMILE_SYMS } from '../smileChart.js';
import { mountPathChart } from './pathChart.js';
import * as NV from './newsView.js';
globalThis.newsImpactSure = NV.impactSure;   // the Overview's wire uses the same rule for its arrows (desk-terminal.html impactChips / impactTxt)
import * as NCV from './newsChannelView.js';
import { createLevelChart } from '../levelChart.js';
import { oldForecast, lineDay, oldLinesNote } from './forecastRecord.js';
import { outOfView } from './kchartCore.js';   // which drawn lines sit off the price scale, in words
import { mountTfBar } from './timeframePills.js';
import { mountShade } from './signalShade.js';
import { historyAction, backTarget, pairHash } from './pairHistory.js';
import { setOptionBook, fillOptionQuotes, optionLevels } from './textFacts.js';   // globalThis.deskFactCheck: a sentence of desk text that contradicts the card's own figures is left out (site review 2026-12-28)
import './ccyCardsLive.js';   // the Currencies cards in today's strength order, with a chip where the price runs against the desk's read
import './liveFigures.js';   // globalThis.deskLiveText: a sentence whose figure the site now shows differently is dated, with the site's figure under it (site review 2026-12-29)
import * as CT from './cardTidy.js';   // the tidy full view (owner 2026-11-24): status strip, then and now, one level ladder, accordions
import { sparkSvg, ccysOf, evCcy, againstCall } from './liveLayer.js';
import * as HD from './humanDrivers.js';
import { plainLines } from './fxMorningCore.js';
import * as PL from './pairLead.js';   // the Pair page's first screen (2026-12-29)
import { memFold, setPreview } from './memFold.js';
import { sinceSay } from '../core/gapSince.js';
import { pctToCcyTerms } from '../cotState.js';
import * as OLC from './optionsLeadCore.js';   // the line the Options tab opens on, its hand-offs, the one CFTC age (site map step 7, 2026-12-30)
import { dayWords, lastDay } from './shutDay.js';
import { tariffOn } from './worldStoryCore.js';
import { rulerOf, rulerHtml } from './priceRuler.js';   // how far today and where the big bets sit, as one ruler (owner, 2027-01-01)
import './cotWeek.js';   // adding or cutting: what speculators did in the newest CFTC week
import './posLineView.js';                      // the Positioning tab's joined line: funds, retail and options skew per market
import { foldMap } from './memFold.js';
import * as PP from './pairPlanCore.js';   // the line the Pair page's first screen ends in, the linked-market chip, the hand-offs (site map step 2, 2026-12-30)
import { linesNote } from './qlikeDay.js';   // one set of forecast lines: the QLIKE lines, for the Pair page, its sheet and the Chart tab
import { levelsOf, namedAt, profileLineName } from '../optionLevels.js';
import { liveBook as unexpiredBook } from '../liveBook.js';
import { DEEP_SECTIONS, DEEP_ALL, PAIR_ORDER, CARD_LABELS, LOADING_WORDS, sectionOf, deepHash, parseDeepHash } from './deepDive.js';
import { getFavourites } from './favourites.js';
import * as FAVV from './favouritesView.js';
import { mountAssetFavourites } from './assetFavourites.js';
import { cardDrivers } from './cardExplain.js';
import * as HDV from './humanDriversView.js';
import { pineForCard, oandaOf } from '../deskBookPine.js';
import * as AAV from './assetAnalysisView.js';
import * as SR from './sharedRead.js';
import { isLinesDefault } from '../globalReadCore.js';
import * as RBV from './ratesBoardView.js';
import * as RYV from './realYieldsView.js';   // the real-yield layer beside the nominal boards (/api/real-yields)
import * as FYV from './fedPathYieldsView.js';
import * as BOEV from './boePathView.js';
import * as MacroSubs from './macroSubtabs.js';
import { html as yieldGapHtml, CSS as YGV_CSS } from './yieldGapView.js';   // each country against the US, 10-year and 2-year side by side (panel review, 2027-01-02)
import { daySplit as tenYearDay } from './tenYearPartsCore.js';
import { foldLines as macroFoldLines, releasesSay, gapWithFx, gapLines } from './macroFoldLines.js';   // the one-line answer on each folded Macro board (page order, 2026-12-29)
import { describeCurve, plainCurve } from '../curveBoardCore.js';
import { describe as describeCredit } from '../creditLiquidityCore.js';
import { sayHtml as creditSayHtml } from './creditLiquidityView.js';
import * as CbSummary from './cbSummaryCore.js';
import './macroLeadView.js';   // Macro tab leads (2026-12-30, site map 2.14 to 2.16): each section's first sentence and hand-off, the size-of-day table, World economies and Bank credit from Insight (globalThis.macroLead)
import './ratesLeadView.js';   // Rates tab leads (2026-12-30): what repriced, the line above the bank summary, what the 10-year is made of (globalThis.ratesLead)
import { bpWhole } from './bpRound.js';
import { curveAgeText, waitReason } from './boeCurveNote.js';
import { clipWords as clipAtWord } from './cardTidy.js';
import { sessionsBehind, closuresBetween } from '../marketCalendars.js';
import * as CbPricing from './cbPricingCore.js';
import { flagRetired } from '../riskFlagStripCore.js';
import { mountFx as mountFxMatrix } from './fxMatrixView.js';
import { boardById as paperBoardById } from './paperBoardsView.js';
import { macroMoreHtml, macroMoreBoard, overviewMoreHtml, mountOverview, fillStrengthSummaries, mountLive, liveEmCell, liveWiderChip } from './moreBoards.js';
import * as VCV from './volClockView.js';
import { fedPathYields, fpWithCore, chainLine as fedPathChainLine } from '../fedPathYieldsCore.js';
import * as ML from './mapLayers.js';
import { cellHtml as macroCellHtml } from './macroEngines.js';
import { FAMILIES as MACRO_FAMILIES } from './macroEnginesCore.js';
import { ownerLink, ownerOnly } from './links.js';
import { installReplayLink } from './replayLink.js';
import * as MMV from './macroModelsView.js';
import { farSay, boardNow } from './howFar.js';
import './chinaEmView.js';   // the China and emerging markets card under the Overview's EM gauges (sets globalThis.chinaEmHtml)
import { creditWords, creditTail } from '../creditWords.js';
import { glowLine as bvGlowLine } from './boardViz.js';
import { plumbingChainHtml, PLUMBING_CSS, headlineWordsHtml } from './plumbingView.js';   // Macro > Credit: the five-step plumbing read (2026-12-18)   // Macro tab: terms of trade, financial conditions, the Taylor rule (2026-11-29)
import { chgTitle, chgDetail, mergeLeans } from './changeWords.js'; import { leansOn, withoutLeans } from './leansOff.js';

const el = id => document.getElementById(id);
const h = CB.esc;
// the Calendar tab (desk-terminal.html enrichCal) draws its "Expectations vs reality" panel through this
globalThis.ttSizeSay = sizeSay;
globalThis.ttReactionsHtml = (p, printOf, part = null) => reactionsHtml(p, h, { printOf, part });
// the Calendar tab's "Live surprises" card opens with this per-currency strip of the last 24 h (js/terminal/surpriseRollup.js)
// the Macro tab's Rates section draws the rate-line-over-price chart (js/terminal/legChartView.js) and mounts it after the section paints
// Jarvis (owner-only easter egg, js/terminal/jarvisView.js) draws the chain from the Chain tab's own loaders: nothing extra is requested
globalThis.deskChainData = async (w, asOf) => {      // w = 1 | 5 | 20 | 'live'; asOf = a past date (trimInputs: nothing after it is used)
  await loadChain(); let inputs = { ...T.chain.inputs, live: null };
  if (w === 'live') { try { await loadLive(); } catch (e) { /* the last live read stands */ } inputs = { ...T.chain.inputs, live: T.chain.live }; } else if (asOf) inputs = trimInputs(inputs, asOf);
  return { links: CB.chainLinks(inputs, w, { today: asOf && w !== 'live' ? asOf : new Date().toISOString().slice(0, 10) }), vals: CB.chainVals(inputs, w) };   // the stale rule counts from the date being read
};
globalThis.deskChainDates = async () => { await loadChain(); return (T.chain.inputs?.ohlc?.nq ?? []).map(p => p.date).slice(-61); };
globalThis.deskChainSummary = (links, w) => CB.summariseChain(links, w);
globalThis.ttLegChartHtml = legChartHtml; globalThis.ttLegChartMount = mountLegChart;
globalThis.seasonUsual = seasonUsual; globalThis.seasonNoise = seasonNoise;   // the seasonal heat map on the History tab
globalThis.ttAnalogueHtml = analogueHtml; globalThis.ttAnalogueMount = mountAnalogue;   // Macro > Markets & FX: "Has this happened before?"
globalThis.ttEarningsReportedHtml = p => reportedHtml(p?.items, { note: p?.note });   // Calendar tab: big companies that have reported, EPS vs consensus
globalThis.ttReviewState = reviewState; globalThis.ttStateChip = stateChip; globalThis.ttUnreviewedNote = unreviewedNote;   // card chip: Neutral reviewed vs Not reviewed
globalThis.ttSurpriseStripHtml = log => rollupHtml(surpriseRollup(log, Date.now()));
// the Macro tab (desk-terminal.html enrichMacro) draws its currency x indicator board through these (js/terminal/macroEngines.js)
// the Overview map's layers (js/terminal/mapLayers.js): the pills, the legends, the ranking under the map and the country card. The country card
// reuses the Central banks tile and the Macro engines cells, so nothing is drawn twice.
globalThis.ttMapLayers = { ...ML, tile: CBV.tileHtml, cell: macroCellHtml, families: MACRO_FAMILIES };
globalThis.ttMacroBoardHtml = p => { let ev = null; try { const e = DESK_EVIDENCE.find(x => x.id === 'surprise-size'); if (e) { const c = citable(e); ev = { tag: /REOPENED/.test(c.tag) ? 'size tested, reopened by audit' : String(c.tag).split(/\s+[—-]\s+/)[0], result: `${c.tag}. ${e.claim}` }; } } catch { /* the board draws without the stamp */ } return macroBoardHtml(p, h, ev); };
globalThis.ttMacroPick = macroBoardPick;
globalThis.ttMacroModels = { tot: MMV.totHtml, fci: MMV.fciHtml, taylor: MMV.taylorHtml, taylorSummary: MMV.taylorSummary };   // desk-terminal.html mxSection
const T = {
  tab: null, cache: {},
  chain: { inputs: null, loading: null, live: null, liveErr: null, liveTimer: null, read: {}, nodeSel: null, linkSel: null, showQuiet: true,
    win: (() => { try { const r = localStorage.getItem('deskTerminalChainWin'); return r === 'live' ? 'live' : [1, 5, 20].includes(Number(r)) ? Number(r) : 'live'; } catch { return 'live'; } })() },   // opens on now (2026-12-31): a month's "oil has fallen" led the page on a day oil was up 4%
  pair: null, pairChart: null,
};
/** one promise per URL for the life of the page (the boards change daily at most; the chain-live feed is fetched fresh) */
// a failed fetch (e.g. while the server restarts) is not kept: the next draw asks again
const J = url => (T.cache[url] ??= getJson(url).then(r => { if (!r || r.error || r.status === 'error') delete T.cache[url]; return r; }));
const ok = r => r && r.ok !== false && !r.error;
const LF = globalThis.loadFail;   // js/terminal/loadFail.js: a failed read says so, with the time
const ready = () => new Promise(res => { const t0 = Date.now(); const go = () => ((typeof D !== 'undefined' && D.run) || Date.now() - t0 > 30_000 ? res() : setTimeout(go, 150)); go(); });
const pctTxt = v => (v == null || !Number.isFinite(+v) ? '–' : `${Math.round(+v * 100)}%`);
const sg = (v, dp = 2) => (v == null || !Number.isFinite(+v) ? '–' : `${+v > 0 ? '+' : ''}${(+v).toFixed(dp)}`);
const loading = what => `<div class="tt-load">Loading ${h(what)}…</div>`;
const sec = (title, sub = '') => `<div class="sec tt-sec"><h2>${h(title)}</h2>${sub ? `<span class="lbl">${sub}</span>` : ''}</div>`;
const dMon = iso => { const t = Date.parse(`${String(iso ?? '').slice(0, 10)}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };
const fedWords = () => { const r = D.pr?.rates?.USD?.rate; return `The Fed sets a range${Number.isFinite(r) ? ` (${(r - 0.125).toFixed(2)}–${(r + 0.125).toFixed(2)}%)` : ''}; the policy gap uses its middle${Number.isFinite(r) ? `, ${r.toFixed(3)}%` : ''}, and the rate banks actually pay each other sits inside it. `; };
const dayName = ms => new Date(ms).toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' });
const hm = ms => new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });

// ═════════════════════════════════════════════ CHAIN TAB ═════════════════════════════════════════════
function renderToday() {
  const root = el('today'); if (!root) return;
  if (!root.dataset.built) {
    root.dataset.built = '1';
    root.innerHTML = `<div data-cof-due></div><div class="card glow" id="tt-chain">${loading('the chain')}</div><div data-money-chain data-surface="panel.chain.money"></div>
${memFold({ id: 'chain.watch', title: 'Desk watch', preview: 'the early warnings we check every 15 minutes, with our own test result on each', attrs: 'style="margin-top:14px"', body: `<div class="card" id="tt-watch">${loading('the watch')}</div>` })}
${memFold({ id: 'chain.globalread', title: 'Global Read', preview: 'every engine weighted by its evidence, market by market · a description, not a forecast', attrs: 'style="margin-top:14px"', body: `<div id="tt-gr">${loading('the Global Read')}</div>` })}
${memFold({ id: 'chain.dayread', title: 'Day Read', preview: 'expected day size per market · it failed its forward tests, so the size of day is the one on Today', body: `<div class="card" id="tt-day">${loading('the Day Read')}</div>` })}
${memFold({ id: 'chain.precedent', title: 'Precedent', preview: 'what followed days like today, 20 sessions on', body: `<div class="card" id="tt-prec">${loading('the precedent study')}</div>` })}
${memFold({ id: 'chain.timeline', title: 'Timeline', preview: '20 sessions back, 20 ahead', body: `<div id="tt-tl">${loading('the timeline')}</div>` })}
${memFold({ id: 'chain.week', title: 'The week ahead', preview: 'what is due, with estimates, is on the Overview · here: how the last prints of each release landed', attrs: 'style="margin-top:14px"', body: `<div class="card" id="tt-week">${loading('the calendar')}</div>` })}
${ownerOnly(`<p class="tt-note">The 20-day Market Outlook and the per-currency drill are on ${ownerLink('today.html', 'the older Today page')}; the per-pair drill is on the Pair tab here.</p>`)}`;
    if (!root.dataset.wired) {   // the tab can be rebuilt (the time machine moving): its listeners are attached once
      root.dataset.wired = '1';
      root.addEventListener('click', onTodayClick);
      root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-node],[data-link],[data-pair],[data-act]')) { e.preventDefault(); onTodayClick(e); } });
      root.addEventListener('mousemove', onChainHover); root.addEventListener('mouseleave', () => tip(null));
    }
    loadChain().then(drawChain).then(() => drawTimeline());
    loadFedPath().then(drawChain);
    J('/api/global-read').then(g => { drawGR(g); drawDay(g); });
    J('/api/chain-stats').then(cs => { T.chain.stats = cs; drawChain(); });   // context, not a signal: per-link correlation, lead/lag, divergence
    J('/api/desk-watch').then(w => { drawWatch(w); drawTimeline(); drawChain(); });
    J('/api/macro-regime-fx').then(drawPrec);
    Promise.all([J('/api/econ-surprise'), ready()]).then(([es]) => drawWeek(es));
    ready().then(drawTimeline);
  }
  if (T.chain.win === 'live') startLive();
  drawChain();
}

async function loadChain() {
  if (T.chain.loading) return T.chain.loading;
  const syms = Object.entries(CB.CHAIN_SYMS);
  T.chain.loading = Promise.all([J(`/api/fredhistory?keys=${CB.CHAIN_FRED_KEYS}`), J('/api/intl-yields'), J('/api/chain-extra'), J('/api/crack'), ...syms.map(([, s]) => J(`/api/ohlc?symbol=${s}`))])
    .then(([fred, iy, cx, cr, ...oh]) => {
      T.chain.inputs = { fred: fred && fred.ok !== false && !fred.error ? fred : {}, intl: iy?.series ?? {}, extra: cx?.series ?? {}, crack: Array.isArray(cr?.series) ? cr.series : null,
        ohlc: Object.fromEntries(syms.map(([k], i) => [k, CB.ohlcAscending(oh[i])])) };
    });
  return T.chain.loading;
}
/** The Fed path against the yields, for the Chain tab's line and the read's snapshot (cached routes; never blocks the chain). */
async function loadFedPath() {
  if (T.chain.fed) return T.chain.fed;
  try {
    // CORE BRAIN (2026-12-03): the priced path reads the core central-bank pricing store (/api/core/cb-pricing), not the /api/fed-path zq pull
    const [fp, rb, tp, cp] = await Promise.all([J('/api/fed-path'), J('/api/rates-board'), J('/api/term-premium'), J('/api/core/cb-pricing')]);
    T.chain.fed = fedPathYields({ fp, board: rb, tp, core: cp?.ok ? cp.data?.banks ?? null : null });
  } catch (e) { console.warn('fed path yields', e); T.chain.fed = { ok: false, windows: [] }; }
  return T.chain.fed;
}
async function loadLive() {
  const r = await getJson('/api/chain-live?anchor=session');       // while the FX week is shut this is the final session, not a zero against itself
  if (r?.ok) { T.chain.live = r; T.chain.liveErr = null; setLiveFrozen(!!r.frozen); } else T.chain.liveErr = r?.error ?? 'no live feed';
  if (T.chain.win === 'live') drawChain();
}
function startLive() {
  if (T.chain.liveTimer) return;
  loadLive();
  T.chain.liveTimer = setInterval(() => { if (T.tab !== 'today' || T.chain.win !== 'live') return stopLive(); if (!document.hidden) loadLive(); }, 60_000);
}
function stopLive() { clearInterval(T.chain.liveTimer); T.chain.liveTimer = null; }

function chainNow() {
  const C = T.chain; if (!C.inputs) return null;
  const inputs = { ...C.inputs, live: C.live }, vals = CB.chainVals(inputs, C.win), links = CB.chainLinks(inputs, C.win, { today: new Date().toISOString().slice(0, 10) });
  return { inputs, vals, links, sum: CB.summariseChain(links, C.win) };
}

function drawChain() {
  const box = el('tt-chain'); if (!box || !T.chain.inputs) return;
  const C = T.chain, win = C.win, now = chainNow(), { links } = now, drv = globalThis.deskStoryInputs?.()?.drivers ?? null;
  // one count in both places: bitcoin trades on while the rest are shut, and the sentence on top leaves it out then, so the details leave it out too (they said 3 of 5 and 3 of 6, 1 Jan 2027)
  const sum = win === 'live' && C.live?.frozen ? CB.summariseChain(links.filter(l => !/btc/.test(l.id)), win) : now.sum;
  if (!NS.items && !C.newsAsked) { C.newsAsked = true; newsFeed().then(() => { if (T.tab === 'today' || el('tt-chain')) drawChain(); }).catch(() => {}); }   // the reasons (a copper tax, fighting) come from the day's headlines
  const pills = `<div class="tt-pills" role="group" aria-label="window">${CB.WINDOWS.map(w => `<button data-act="win" data-w="${w}" aria-pressed="${w === win}">${w === 'live' ? (C.live?.frozen ? 'Last session' : 'Live') : `${w}D`}</button>`).join('')}</div>`;
  const liveLine = win === 'live' ? `<div class="tt-note" style="margin-top:0">${C.live?.frozen ? `<span class="chip gold mkt-chip">market closed</span> The last session: ${h(new Date(C.live.window.from).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit' }))} to ${h(new Date(C.live.window.to).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit' }))} London (the close before the last one to the last close), because the FX week is shut. Those are the last prints, not a forecast. It goes live by itself at the reopen. Yields, the real yield, the Bund gap and the dollar are implied; a chip with no live price keeps its last print (dashed) and its links are not judged.` : C.live ? `Live since the last daily close (${h(new Date(C.live.refAt).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit' }))} London), refreshed every minute; last ${h(hm(Date.parse(C.live.asOf)))}. Yields, the real yield, the Bund gap and the dollar are implied; a chip with no live price keeps its last print (dashed) and its links are not judged.` : C.liveErr ? `Live feed: ${h(C.liveErr)}` : 'Fetching live prices…'}</div>` : '';
  // the Fed path against the yields (js/fedPathYieldsCore.js): one rule-built line for this window; nothing on Live (no per-meeting strip intraday)
  const fw = T.chain.fed?.ok && win !== 'live' ? T.chain.fed.windows.find(x => x.win === win) : null;
  const fedLine = fw?.available && fw.sentence ? `<div class="tt-note" style="margin-top:0"><b>Fed path → 2Y</b> (priced, not a forecast): ${h(fw.sentence)} <span class="muted">${(() => { const a = Date.parse(fw.agoAsOf ?? ''), b = Date.parse(String(T.chain.fed.asOf ?? '').slice(0, 10)), n = Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 864e5) : fw.span; return `Measured between the futures archive's own snapshots${fw.agoAsOf ? ` of ${h(fw.agoAsOf)} and ${h(String(T.chain.fed.asOf ?? '').slice(0, 10))}` : ''} (${n} calendar day${n === 1 ? '' : 's'}; a snapshot is taken every day, weekends too)`; })()}, not the ${win === 1 ? 'one session' : `${win} sessions`} the chips use, so the 2Y move in this line can differ from the 2Y chip. Detail: Macro tab.</span></div>` : '';
  const watch = T.cache['/api/desk-watch'] && T._watch ? T._watch : null;
  const brokenNow = watch ? watch.states.filter(t => t.id.startsWith('chain-') && t.firing).length : null;
  const usual = win === 'live' || !sum.judged ? null : ((C.usual ??= {})[win] ??= CB.usualBreaks(T.chain.inputs, win));
  // PLAIN WORDS FIRST (owner, 2026-12-30/31; js/terminal/chainPlain.js): what is working together, what is not and why, then the diagram; every figure and note is the fold under it
  const keep = [...box.querySelectorAll('details[data-keep][open]')].map(d => d.dataset.keep); if (box.querySelector('[data-keep="chain-more"]')) C.moreOpen = keep.includes('chain-more');
  if (!document.getElementById('cpl-css')) { const st = document.createElement('style'); st.id = 'cpl-css'; st.textContent = CPL.CSS; document.head.appendChild(st); }
  const mapOpen = C.mapTouched ? box.querySelector('[data-cgmap]')?.open ?? true : !matchMedia('(max-width: 700px)').matches;   // on a phone the map is cut off at the side, so the two lists lead and the map is one press away
  box.innerHTML = `<div class="tt-head"><span class="lbl">How the markets are working together</span><span class="r">${pills}</span></div>
${dayWords(CPL.storyHtml(CPL.chainStory(links, win, usual, win === 'live' || +win === 1 ? NS.items && { cad: tariffOn(globalThis.deskStoryInputs?.()?.official, 'CAD', Date.now()), apart: win === 'live' ? ruledOutLinks(globalThis.deskStoryInputs?.()) : [], shut: (globalThis.liveLayer?.payload?.() ?? globalThis.deskStoryInputs?.()?.live)?.open === false, tariff: NS.items.some(x => Date.now() - x.ms < 864e5 && /\bcopper\b/i.test(x.title) && /\btariffs?\b/i.test(x.title)), war: NS.items.some(x => Date.now() - x.ms < 864e5 && (x.read?.tier ?? x.tier ?? 9) <= 2 && /\b(strikes?|attacks?|houthis?|iran|war|missiles?)\b/i.test(x.title)) } : null), [win === 'live' || +win === 1 ? CPL.apartSay(C.stats, drv) : '', CPL.shockNote(drv, win)]), globalThis.liveLayer?.payload?.())}<p class="tt-note" style="margin:0 0 8px">Why each market moved is on the <a href="#overview">Overview ›</a>. This tab is only what fits and what does not.</p>
<details class="tdy-n" data-cgmap${mapOpen ? ' open' : ''}><summary>The map of these links</summary><div class="cg-wrap" id="tt-cg">${CB.chainSvg(links, { win, nodeSel: C.nodeSel, linkSel: C.linkSel, showQuiet: C.showQuiet })}</div></details>
<div class="cg-legend"><span><i class="hold"></i>working the usual way</span><span><i class="broke"></i>the wrong way round</span><span><i class="quiet"></i>not moved enough to judge · <u data-act="quiet" role="button" tabindex="0">${C.showQuiet ? 'hide' : 'show'}</u></span><span>dashed box = no price for this window: its last daily figure and date</span><span>press a market or a line for the why</span></div>
${C.linkSel ? linkCard(links.find(l => l.id === C.linkSel)) : ''}${C.nodeSel ? nodeCard(C.nodeSel, links) : ''}
<details class="tdy-n" data-keep="chain-more"${C.moreOpen ? ' open' : ''}><summary>The details: every link with its figures, how often links break, and the written read</summary><div class="tt-sum">${h(sum.headline)}${sum.unmeasured ? ` <span style="color:var(--gold)">${sum.unmeasured} of the ${links.length} links ${sum.unmeasured === 1 ? 'has' : 'have'} no data for this window${win === 5 || win === 1 ? ' (a series with no print inside it, or a print too old to judge on)' : ''}: not quiet, not judged.</span>` : ''}</div>
${(() => { const u = usual; return u ? `<div class="tt-note" style="margin-top:0">${h(u.text(sum.broken))}</div>` : ''; })()}
<div class="tt-counts"><span class="vchip hold">${sum.holding} holding</span><span class="vchip broke">${sum.broken} broken</span><span class="vchip" title="Both ends have data and at least one is inside its noise floor">${sum.quiet} quiet</span>${sum.unmeasured ? `<span class="vchip" title="A series this link needs has no data for this window, or its last print is too old to judge on: these are not counted as quiet">${sum.unmeasured} no data</span>` : ''}${sum.notlive ? `<span class="vchip">${sum.notlive} not live</span>` : ''}${sum.assumed ? `<span class="vchip" title="Live, the real yield is the 10Y's implied move with breakevens held flat, so its links are not judged">${sum.assumed} assumed</span>` : ''}${brokenNow != null && win === 20 ? `<span class="chip" title="The desk watch judges the 20-day chain every 15 minutes and alerts on a break">watch: ${brokenNow} broken</span>` : ''}<span class="chip">${CB.winWord(win)}</span></div>
${liveLine}${fedLine}
<div class="cg-legend"><span><i class="up"></i><i class="dn" style="margin-left:-4px"></i>chip ring = which way that thing moved · gold ring = the end of a broken link</span></div>
${chainReadHtml(links, now.vals)}
${linksList(links)}
${CSV.breakingHtml(C.stats, h)}
<p class="tt-note">The arrows are the textbook's order, drawn by hand. Our own lead and lag test finds nearly every link moves on the same day, so an arrow is not proof that one market moved the other; tap a link for its measured correlation. It does not predict: yields → FX forward coupling is a banked null here, and none of these links is a validated forward signal. 5D and 20D count sessions (trading days) on a daily series, and each link compares both ends over the same dates. Floors are set for 20 sessions and scaled by √(sessions/20) on shorter windows (an assumption, not a test).</p></details>`;
  for (const k of keep) box.querySelector(`details[data-keep="${k}"]`)?.setAttribute('open', '');
  box.querySelector('[data-cgmap] > summary')?.addEventListener('click', () => { C.mapTouched = true; });
}

/** A change row in plain order: a chain link names the days it is counted over in its title (it sat beside Thursday's reason as if it denied it, 1 Jan 2027); a stress tile says before, then now. */
function endTxt(e) { return e?.delta == null ? '—' : e.text; }
function onChainHover(ev) {
  const t = ev.target.closest?.('[data-node],[data-link]'); if (!t || !el('tt-cg')?.contains(t)) return tip(null);
  const now = chainNow(); if (!now) return;
  if (t.dataset.node) {
    const k = t.dataset.node, e = now.links.flatMap(l => [l.a0 ?? l.a, l.b0 ?? l.b]).find(x => x?.key === k), n = CB.nodeWords(k, e);
    return tip(ev, `<b>${h(n.label)}</b><br>${e?.delta != null ? `${h(e.text)} ${h(CB.overWord(T.chain.win))}${e.moved ? '' : ` · inside its noise floor (${h(e.floorText ?? '')})`}${e.basis === 'last-print' && T.chain.win === 'live' ? ' · last print, not live' : ''}<br>` : 'no data<br>'}<span class="muted">${h(n.what.slice(0, 220))}</span>`);
  }
  const l = now.links.find(x => x.id === t.dataset.link); if (!l) return tip(null);
  tip(ev, `<b>${h(l.textbook)}</b><br><span class="vchip ${CB.VCLS[l.verdict]}">${CB.vword(l)}</span> ${h(l.a.label)} ${h(endTxt(l.a))} → ${h(l.b.label)} ${h(endTxt(l.b))}<br><span class="muted">${h((l.punch || l.read || '').slice(0, 240))}</span>`);
}
/** The link's measured correlation of daily changes (/api/chain-stats), or ''. */
function measuredTxt(l) {
  const c = T.chain.stats?.links?.[l.id]?.corr?.[60]; if (!Number.isFinite(c?.now)) return '';
  return `correlation of daily changes ${sg(c.now)} over 60 days${Number.isFinite(c.avg2y) ? `, ${sg(c.avg2y)} on average over 2 years` : ''}${Math.sign(c.now) !== l.sign && Math.abs(c.now) >= 0.1 ? ', against the textbook sign' : Math.abs(c.now) < 0.1 ? ', close to none' : ''}`;
}
function linkCard(l) {
  if (!l) return '';
  const A = CB.nodeWords(l.a.key, l.a), B = CB.nodeWords(l.b.key, l.b), arr = d => (d === 'up' ? '↑' : '↓');
  const way = l.sign > 0 ? `<b>the same way</b>: when ${h(A.label)} rises, ${h(B.label)} should rise` : `<b>the opposite way</b>: when ${h(A.label)} rises, ${h(B.label)} should fall`;
  const status = l.verdict === 'holding' ? `<b style="color:var(--pur2)">Holding.</b> ${h(l.a.label)} ${h(l.a.text)} ${arr(l.a.dir)} and ${h(l.b.label)} ${h(l.b.text)} ${arr(l.b.dir)}. ${h(l.read ?? '')}`
    : l.verdict === 'broken' ? `<b style="color:var(--gold)">Broken.</b> ${h(l.a.label)} ${h(l.a.text)} ${arr(l.a.dir)} but ${h(l.b.label)} ${h(l.b.text)} ${arr(l.b.dir)}, the wrong way round. ${h(l.read ?? '')}`
      : l.background && l.verdict === 'quiet' ? `<b>Background, not judged.</b> ${h(l.read ?? '')}`
      : l.verdict === 'quiet' ? `<b>Quiet, not judged.</b> ${h(l.punch || l.read || '')}. A link is judged only when both ends move past their floors (${h(l.a.floorText ?? '')} for ${h(A.label)}, ${h(l.b.floorText ?? '')} for ${h(B.label)}).`
        : `<b>${CB.vword(l)}.</b> ${h(l.read ?? '')}`;
  return `<div class="cg-card"><button class="x" data-act="close">close ✕</button><b>${h(A.label)} → ${h(B.label)}</b> <span class="vchip ${CB.VCLS[l.verdict]}">${CB.vword(l)}</span><br><b>The textbook:</b> ${h(l.textbook)}. They should move ${way}.<br>${measuredTxt(l) ? `<b>Measured:</b> ${h(measuredTxt(l))}. Moving together does not say which one moved the other.<br>` : ''}<b>What they are:</b> ${h(A.what)} <span class="muted">·</span> ${h(B.what)}<div style="margin-top:6px">${status}</div>${l.alignedTo ? `<div class="muted" style="margin-top:4px">Both ends measured to ${h(l.alignedTo)}, the last date both have printed (${h(l.a0?.label)} last printed ${h(l.a0?.asOf)}, ${h(l.b0?.label)} ${h(l.b0?.asOf)}), so the link compares the same days. The chips show each one's own latest move.</div>` : ''}${l.dateGapDays > 3 ? `<div class="muted" style="margin-top:4px">The two ends printed ${l.dateGapDays} days apart (${h(l.a.asOf)} vs ${h(l.b.asOf)}).</div>` : ''}${CSV.linkStatsHtml(T.chain.stats?.links?.[l.id], h)}</div>`;
}
function nodeCard(k, links) {
  if (!CB.CHAIN_NODES[k]) return '';
  const e = links.flatMap(l => [l.a0 ?? l.a, l.b0 ?? l.b]).find(x => x?.key === k), n = CB.nodeWords(k, e), outs = links.filter(l => l.a?.key === k), ins = links.filter(l => l.b?.key === k);
  const corrOf = (l, pre = ' (') => { const c = T.chain.stats?.links?.[l.id]?.corr?.[60]?.now; return Number.isFinite(c) ? `${pre}60-day correlation ${sg(c)}${pre === ' (' ? ')' : ''}` : ''; };
  const ways = outs.length ? `<div style="margin-top:6px"><b>Drawn after it</b> (textbook order): when it rises, the textbook has ${outs.map(l => `${h(CB.CHAIN_NODES[l.b.key]?.label)} <b>${l.sign > 0 ? 'up' : 'down'}</b>${corrOf(l)}`).join('; ')}.</div>` : '';
  const from = ins.length ? `<div><b>Usually moves with</b> (drawn before it): ${ins.map(l => `${h(CB.CHAIN_NODES[l.a.key]?.label)} (${l.sign > 0 ? 'same way' : 'opposite'} in the textbook${corrOf(l, '; ')})`).join(', ')}.</div>` : '';
  const today = [...ins, ...outs].map(l => `<div><span class="vchip ${CB.VCLS[l.verdict]}">${CB.vword(l)}</span> <a href="#" data-act="link" data-id="${h(l.id)}">${h(l.short)}</a>${l.punch ? ` <span class="muted">${h(l.punch)}</span>` : ''}</div>`).join('');
  const tps = (k === 'us10y' || k === 'us30y') ? CB.termPremiumSplit(T.chain.inputs?.fred, T.chain.win) : null, bp = v => `${v > 0 ? '+' : ''}${Math.round(v)}bp`;
  const split = tps ? `<div style="margin-top:6px"><b>How it splits</b> (the Kim-Wright model, an estimate; its own latest dates, so the total can differ from the chip): of the 10-year's ${bp(tps.fitted)}, <b>${bp(tps.tp)}</b> is term premium and <b>${bp(tps.path)}</b> the expected Fed path. ${Math.abs(tps.tp) > Math.abs(tps.path) ? 'Most of it is term premium.' : 'Most of it is the expected path.'}</div>` : '';
  return `<div class="cg-card"><button class="x" data-act="close">close ✕</button><b>${h(n.label)}</b>${e?.delta != null ? ` · ${h(e.text)} ${h(CB.overWord(T.chain.win))}${e.moved ? '' : ' (inside its noise floor, so quiet)'}` : ''}<br>${h(n.what)}${split}${ways}${from}<div style="margin-top:6px">${today || 'No link touches it today.'}</div></div>`;
}
function linksList(links) {
  // the row prints each market's own latest move, the figure its chip in the diagram shows (site review 2026-12-28: the chip said Copper +1.9% and the row -3.2%,
  // because the row printed the date-aligned figures the verdict is judged on); the aligned pair moves into the small tag
  const own = (l, k) => (l.alignedTo && l[k + '0'] ? l[k + '0'] : l[k]);
  // 2026-12-29: "Gold -1.2% ... Gold inside its floor (±0.45%)" on one row. The floor is tested on the dates both ends printed, where gold was +0.3%; the bold
  // figure is the chip's own latest move. The reason line now carries the figure the test used and the date it runs to.
  const pTxt = l => { if (!(l.alignedTo && l.verdict === 'quiet' && !l.background)) return l.punch; const q = !l.a.moved ? l.a : l.b; return `${q.label} ${endTxt(q)} over the dates both ends printed (to ${String(l.alignedTo).slice(5)}): inside its floor (${q.floorText})`; };
  const row = l => `<div class="tt-link"><span><span class="vchip ${CB.VCLS[l.verdict]}">${CB.vword(l)}</span></span><span class="ends"><a href="#" data-act="link" data-id="${h(l.id)}" style="color:var(--tx);text-decoration:none"><b>${h(l.short)}</b></a> · ${h(l.a.label)} <b class="${own(l, 'a').moved ? (own(l, 'a').dir === 'up' ? 'up' : 'dn') : ''}">${h(endTxt(own(l, 'a')))}</b> → ${h(l.b.label)} <b class="${own(l, 'b').moved ? (own(l, 'b').dir === 'up' ? 'up' : 'dn') : ''}">${h(endTxt(own(l, 'b')))}</b>${l.alignedTo ? ` <span class="muted" style="font-size:10px" title="The verdict compares both ends over the same dates; the figures in bold are each market's own latest move, as on its chip above">judged on the same dates, to ${h(String(l.alignedTo).slice(5))}: ${h(endTxt(l.a))} → ${h(endTxt(l.b))}</span>` : ''}${l.expected && l.b.moved && l.expected !== l.b.dir ? ` <span class="chip gold" style="font-size:9px">textbook said ${l.expected === 'up' ? '↑' : '↓'}</span>` : ''}</span>${pTxt(l) ? `<span class="p">${h(pTxt(l))}</span>` : ''}</div>`;
  const live = links.filter(l => l.verdict === 'broken' || l.verdict === 'holding').sort((a, b) => (a.verdict === 'broken' ? 0 : 1) - (b.verdict === 'broken' ? 0 : 1));
  const rest = links.filter(l => !(l.verdict === 'broken' || l.verdict === 'holding'));
  return `<div style="margin-top:14px">${live.map(row).join('') || '<div class="muted">No link has both ends moving on this window.</div>'}${rest.length ? `<details><summary>${rest.filter(l => l.verdict !== 'unmeasured').length} quiet${rest.some(l => l.verdict === 'unmeasured') ? `, ${rest.filter(l => l.verdict === 'unmeasured').length} with no data` : ''}: why each was not judged</summary>${rest.map(row).join('')}</details>` : ''}</div>`;
}

// the chain read: peeked for free on load; generated only on a click (a paid model call), as today.html does
/** How old (minutes) a chain read may be before it is folded away as stale: about two days, half a day for the live snapshot. */
export const CHAIN_READ_STALE_MIN = w => (w === 'live' ? 720 : 2 * 1440);
// not `readHtml`: that is the page's own function (the read beside a market's call), and the Pair page below calls it
function chainReadHtml(links, vals) {
  const C = T.chain, w = C.win, st = (C.read[w] ??= { state: 'idle' });
  if (st.state === 'idle') { st.state = 'peek'; getJson(`/api/chain-read?window=${w}`).then(r => { C.read[w] = r?.ok ? { state: 'ready', data: r } : { state: 'none', data: r }; if (C.win === w) drawChain(); }); }
  const r = st.data?.read, age = st.data?.ageMin;
  // SHARED DAILY (owner 2026-11-13): one read per window per London day. The first press writes it for everyone and the button goes
  // for everyone; only the owner keeps a Refresh (it replaces the shared copy). The live window is an intraday snapshot: owner only.
  const vs = SR.stateOf(st.data?.ok ? st.data : { ...(st.data ?? {}), ok: false }, { liveSnapshot: w === 'live' });
  const btn = st.state === 'loading' ? `<button class="btn" disabled>reading… ${Math.round((Date.now() - (st.startedAt ?? Date.now())) / 1000)}s</button>`
    : SR.controlsHtml(vs, { genLabel: '✦ read the tape', genTitle: 'Writes the read from the numbers on screen. A model call. One read a day per window, shared: the first press writes it for everyone, then the button goes.' });
  if (vs.state === 'generating' && st.state !== 'loading' && !st.polling) {   // a colleague's generation is running: look again every ~5 s
    st.polling = true;
    SR.pollWhile(async () => { const r2 = await getJson(`/api/chain-read?window=${w}`); const done = !!r2 && !r2.inflight; if (done) { C.read[w] = r2.ok ? { state: 'ready', data: r2 } : { state: 'none', data: r2 }; if (C.win === w) drawChain(); } return done; }, { alive: () => C.win === w });
  }
  const head = `<div class="ch" style="margin:0"><span class="lbl">The read · ${CB.winWord(w)}</span><span class="chip gold">AI · not backtested</span>${age != null && age >= 1440 ? `<span class="chip dn" title="Each window (Live, 1D, 5D, 20D) has its own written read, each last written on its own day, so the age differs from window to window">this window's read · ${Math.round(age / 1440)}d old</span>` : ''}<span class="r">${btn}</span></div>`;
  if (!r) return `<div class="tt-read">${head}<div class="muted" style="margin-top:6px">${st.state === 'peek' ? 'Looking for a cached read…' : st.state === 'loading' ? 'Reading the tape (usually under a minute). Everyone sees it once it is written.' : vs.state === 'generating' ? `A colleague is writing today's ${CB.winWord(w)} read now. It will appear here.` : st.state === 'error' ? `Could not build the read: ${h(st.err ?? '')}` : `No ${CB.winWord(w)} read has been written today. The board above is the measured chain; the button writes the trader's-voice explanation of it, over this window only.`}</div></div>`;
  const paras = String(r.read ?? '').split(/\n\s*\n|\n/).map(x => x.trim()).filter(Boolean);
  const stories = (r.stories ?? []).filter(x => x?.name && x.status !== 'absent');
  const stale = age != null && age > CHAIN_READ_STALE_MIN(w);
  const when = st.data.generatedAt ? new Date(st.data.generatedAt).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', ...(stale ? { day: 'numeric', month: 'short' } : {}), hour: '2-digit', minute: '2-digit' }) : '';
  // a read older than its window can carry describes another market: it is folded away and says so, so it never sits under
  // today's board as if it were the read of it
  if (stale) {
    const days = Math.round(age / 1440);
    return `<div class="tt-read">${head}<details><summary><b>Stale read: written ${days} day${days === 1 ? '' : 's'} ago${when ? ` (${h(when)} London)` : ''}; the board above is today's.</b> <span class="muted">Its numbers are from then and can contradict the board. Open to see it anyway${vs.showGenerate ? ', or write today\'s with the button' : ''}.</span></summary>${r.hook ? `<div class="hook">“${h(r.hook)}”</div>` : ''}${paras.map(p => `<p>${h(p)}</p>`).join('')}</details></div>`;
  }
  return `<div class="tt-read">${head}${r.hook ? `<div class="hook">“${h(r.hook)}”</div>` : ''}
${stories.length ? `<div class="tt-stories">${stories.map(x => `<span class="chip ${x.status === 'dominant' ? 'gold' : x.status === 'reloading' ? 'pur' : ''}" title="${h(`${x.legs ?? ''}${x.evidence ? ' — ' + x.evidence : ''}`)}">${h(x.name)} · ${h(x.status)}</span>`).join('')}</div>` : ''}
${paras.map(p => `<p>${h(p)}</p>`).join('')}
${r.shouldHave ? `<div class="row"><b>Should be happening, isn't:</b> ${h(r.shouldHave)}</div>` : ''}${r.next ? `<div class="row"><b>Next:</b> ${h(r.next)}</div>` : ''}${r.forFx ? `<div class="row"><b>For FX:</b> ${h(r.forFx)}</div>` : ''}
<div class="tt-note">Written ${when ? `${h(when)} London` : ''}${age != null && age >= 2 ? ` (${age >= 120 ? `${Math.round(age / 60)}h` : `${age} min`} ago; the numbers in it are from then, the board above is current)` : ''}. An opinion in a trader's voice, not a forecast. One read per window per day, shared by everyone.</div></div>`;
}
async function writeRead(force = false) {
  const C = T.chain, w = C.win, cur = C.read[w] ?? {};
  if (cur.state === 'loading') return;
  if (force && !SR.confirmReplace('chain read')) return;
  if (w === 'live') await loadLive();
  const now = chainNow(); if (!now) return;
  C.read[w] = { ...cur, state: 'loading', startedAt: Date.now() }; drawChain();
  const tick = setInterval(() => { if (C.read[w]?.state !== 'loading') return clearInterval(tick); if (C.win === w) drawChain(); }, 5000);
  const rg = await J('/api/macro-regime-fx'), watch = T._watch;
  const setups = watch?.states ? watch.states.filter(t => t.claimId && t.firing).map(t => `  LIVE: ${String(t.label).replace(/^Setup watch · /, '')}`).join('\n') || null : null;
  await loadFedPath();
  const snapshot = CB.chainSnapshot({ links: now.links, vals: now.vals, win: w, policy: rg?.policy ?? null, events: D.nx ?? D.ev ?? [], setups, fedPath: fedPathChainLine(T.chain.fed, w) });
  const r = await fetch(`/api/chain-read${force ? '?force=1' : ''}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ snapshot }) }).then(x => x.json()).catch(e => ({ ok: false, error: e.message }));
  C.read[w] = r?.ok ? { state: 'ready', data: r } : { state: 'error', data: cur.data, err: r?.error ?? 'no read' };
  if (C.win === w) drawChain();
}

function onTodayClick(ev) {
  const C = T.chain, a = ev.target.closest?.('[data-act],[data-sr],[data-node],[data-link],[data-pair],[data-ccy2]'); if (!a) return;
  if (a.dataset.sr) { ev.preventDefault?.(); return writeRead(a.dataset.sr === 'refresh'); }
  if (a.dataset.pair) { ev.preventDefault(); return openPair(a.dataset.pair); }
  if (a.dataset.ccy2) { ev.preventDefault(); return ccyModal(a.dataset.ccy2); }
  if (a.dataset.node) { C.linkSel = null; C.nodeSel = C.nodeSel === a.dataset.node ? null : a.dataset.node; tip(null); return drawChain(); }
  if (a.dataset.link) { C.nodeSel = null; C.linkSel = C.linkSel === a.dataset.link ? null : a.dataset.link; tip(null); return drawChain(); }
  const act = a.dataset.act; ev.preventDefault?.();
  if (act === 'win') { const w = a.dataset.w === 'live' ? 'live' : Number(a.dataset.w); if (w === C.win) return; C.win = w; try { localStorage.setItem('deskTerminalChainWin', String(w)); } catch { /* private window */ } if (w === 'live') startLive(); else stopLive(); return drawChain(); }
  if (act === 'quiet') { C.showQuiet = !C.showQuiet; return drawChain(); }
  if (act === 'close') { C.nodeSel = null; C.linkSel = null; return drawChain(); }
  if (act === 'link') { C.nodeSel = null; C.linkSel = a.dataset.id; drawChain(); el('tt-cg')?.scrollIntoView?.({ block: 'nearest' }); return; }
  if (act === 'read') return writeRead();
}

// ── Global Read (today.html "Global Read — full detail, every engine weighted by its evidence") ──
const AXES = { risk: ['Risk appetite', 'risk-on', 'risk-off'], usd: ['Dollar', 'stronger', 'weaker'], rates: ['Rates', 'tightening', 'easing'], vol: ['Volatility', 'elevated', 'compressed'], credit: ['Credit', 'stress', 'easing'] };
const stanceChip = s0 => { const s = s0 === 'NO READ' ? 'NO RANGE READ' : s0; const t = String(s ?? ''); return `<span class="chip ${/fade/i.test(t) ? 'pur' : /follow|break/i.test(t) ? 'gold' : ''}" title="${h(t)}">${h(t || '—')}</span>`; };
// 2026-12-22 (owner: one bias on the site): the Global Read's direction reads (tested P(up), the story lean, the currency stronger/weaker lean) are not drawn;
// the read is shown for range and structure only. /api/global-read still computes and scores them.
function drawGR(g) {
  const box = el('tt-gr'); if (!box) return;
  if (!g?.cards) { box.innerHTML = `<div class="card muted">${h(g?.error ?? 'The Global Read is not available.')}</div>`; return; }
  const c = g.conviction ?? {}, dq = g.dataQuality ?? {}, probs = [...(dq.issues ?? []).map(i => `${i.problem}${i.where ? ` (${i.where})` : ''}`), ...(dq.feeds ?? []).map(f => `feed ${f.id}: ${f.state}`)];
  const tile = (l, v, s) => `<div class="tt-tile"><div class="lbl">${l}</div><div class="v">${v ?? 0}<small style="font-size:11px;color:var(--tx3)">/100</small></div><div class="s">${s}</div></div>`;
  // every range card on the chosen lines with nothing on top: P(beyond p75) is 25% by construction, so a 0 here is a definition
  const ranged = Object.values(g.cards).filter(k => k.range?.pAbove75 != null), allDef = ranged.length > 0 && ranged.every(k => isLinesDefault(k.range));
  const rangeTile = allDef ? `<div class="tt-tile"><div class="lbl">Range conviction</div><div class="v">—</div><div class="s">every market's lines already carry today's vol; nothing is added on top, so there is no separate range call (the size is in the lines)</div></div>` : tile('Range conviction', c.range, 'how far today sits from a normal day');
  const invNow = g.flags?.vixInv === true;
  const scen = s => (invNow && /no VIX inversion/i.test(s.name)
    ? `<div class="tt-row"><b>${h(s.name)}</b><span class="chip dn">does not apply</span><span class="muted" style="flex-basis:100%">The VIX curve is already inverted (VIX at or above VIX3M), so a base rate for a FIRST inversion within 5 sessions answers nothing today. ${h(s.text)}</span></div>`
    : invNow && /stress transmits/i.test(s.name)
      ? `<div class="tt-row"><b>Now: the VIX curve is inverted</b><span class="chip gold">current state</span><span class="muted" style="flex-basis:100%">${h(s.text)} The finding is for the first day of an inversion.</span></div>`
      : `<div class="tt-row"><b>${h(s.name)}</b><span class="chip ${s.p != null ? 'gold' : ''}" title="${h(s.pWhy ?? '')}">${s.p != null ? pctTxt(s.p) : 'p not measured'}</span><span class="muted" style="flex-basis:100%">${s.p != null && s.pWhy ? `${h(pctTxt(s.p))} = ${h(s.pWhy)}. ` : ''}${h(s.text)}</span></div>`);
  const axes = Object.entries(g.axes ?? {}).map(([k, a]) => { const [name, pos, neg] = AXES[k] ?? [k, '+', '−']; const wd = Math.abs(a.score) < 0.15 ? 'neutral' : a.score > 0 ? pos : neg;
    // each input names what it measures (the equity leg read "+0.4% over 20 daily bars" with no index), and the risk row says which scale it is on: the
    // same state reads R +1.00 on the header chip (−2 to +2) and +0.50 here (−1 to +1)
    const inTxt = i => (/moves priced \(/.test(String(i.text ?? '')) ? String(i.text).replace(/^([\d.−-]+) moves priced \((\w+)\)$/, 'the 2-year sits $1 quarter-point moves from the effective fed funds rate ($2; a yield gap that holds term premium, not the futures path)') : /^[+−-]?\d/.test(String(i.text ?? '')) && i.id ? `${i.id}: ${i.text}` : i.text);
    const src = k === 'risk' && /R [+−-]?\d/.test(a.source ?? '') ? `<div class="muted" style="font-size:11px;font-weight:400">= ${h(String(a.source).replace(/^core risk state \S+ \(/, 'the core risk state, ').replace(/ on -2\.\.\+2\)$/, ' on its own −2 to +2 scale, as on the header chip and the Regime tile'))}</div>` : k === 'credit' ? '<div class="muted" style="font-size:11px;font-weight:400">the 20-day change in spreads; the world stress tile grades their level</div>' : '';
    return `<tr><td><b>${h(name)}</b></td><td class="n" style="color:${Math.abs(a.score) < 0.15 ? 'var(--tx2)' : 'var(--pur2)'}">${sg(a.score)} · ${h(wd)}${src}</td><td class="n">${h(a.agree ?? '')}</td><td class="muted" style="font-size:12px">${h((a.inputs ?? []).map(inTxt).join(' · '))}</td></tr>`; }).join('');
  const ccys = Object.values(g.currencies ?? {}).map(x => { const s = x.state ?? {};
    return `<tr class="tt-click" data-ccy2="${h(x.ccy)}" tabindex="0"><td><b>${FLAG[x.ccy] ?? ''} ${h(x.ccy)}</b></td><td class="n">${pctTxt(x.rangePressure)}</td><td class="n ${dirCls(s.move20Pct)}">${s.move20Pct != null ? `${sg(s.move20Pct)}%` : '–'}</td><td class="n">${s.cb ? `${h(s.cb.regime)} ${s.cb.score}` : '–'}</td><td class="n">${s.cot ? `${ordinal(s.cot.pct ?? s.cot.specPct)}${x.ccy === 'USD' ? ' <span class="muted" style="font-size:10px" title="Speculators in the dollar index future itself. The Currencies factor scorecard shows another figure: 100 less the average of the other seven currencies.">dollar index</span>' : ''}` : '–'}</td><td class="n">${s.realYield != null ? `<span title="the 10-year yield less CPI, both monthly">${s.realYield}%</span>` : '–'}</td><td class="n">${sg(s.spreadZ)}</td><td class="muted" style="font-size:12px">${h((x.notes ?? []).join(' · ').replace(/\s*\(VR4h ([\d.]+)\)/g, ' (4-hour variance ratio $1; under 1 = moves tend to reverse)'))}</td></tr>`; }).join('');
  const pairs = (g.ranked ?? []).map(rk => { const k = g.cards[rk.sym]; if (!k) return '';
    return `<tr class="tt-click" data-pair="${h(rk.sym)}" tabindex="0"><td><b>${h(nice(rk.sym))}</b></td><td>${stanceChip(k.plan?.stance)}</td><td class="n"${isLinesDefault(k.range) ? ' title="The chosen lines already carry implied vol and nothing is added on top: 25% is how the p75 line is drawn, not a reading"' : ''}>${pctTxt(k.range?.pAbove75)}${isLinesDefault(k.range) ? ' <span class="muted">by def.</span>' : ''}</td><td class="n">${k.range?.mult != null ? `×${k.range.mult}` : '—'}</td><td class="muted" style="font-size:12px;min-width:220px">${h(isLinesDefault(k.range) ? String(k.plan?.lines ?? '').replace(/^Normal day \(beyond p75 25%\)\./, 'The size is in the lines (they already carry implied vol); beyond p75 is 25% by construction, not a call.') : (k.plan?.lines ?? ''))}</td></tr>`; }).join('');
  box.innerHTML = `<div class="card glow"><div class="synth" style="font-style:normal;margin-top:0"><b>${h(g.headline)}</b>${g.meta?.asOf ? ` <span class="muted">· ${h(hm(Date.parse(g.meta.asOf)))} London · <a href="/api/global-read/record" target="_blank" rel="noopener">forward record →</a></span>` : ''}</div>
<div class="tt-tiles">${rangeTile}${tile('<span title="This read\'s own check of the inputs it was built from, at the time in its headline. It is not the Data status count in the top bar (feeds to fix, late from the official source, ended), which checks every feed on the site against its own cadence.">Data quality of this read</span>', c.dataQuality, `${probs.length} problem${probs.length === 1 ? '' : 's'} in this read's own inputs${g.meta?.asOf ? `, checked ${h(hm(Date.parse(g.meta.asOf)))}` : ''} · a different count from Data status`)}</div>
<div class="lbl" style="margin-top:12px">Global — the state</div><div class="scroll"><table><thead><tr><th>Axis</th><th title="Each axis runs from −1 to +1; inside ±0.15 reads neutral">Reading (−1 to +1)</th><th title="How many of the axis's inputs point the way the reading does">Agree</th><th>Made of</th></tr></thead><tbody>${axes}</tbody></table></div>
<p class="tt-note" style="margin:4px 0 0">Two inputs above run to other dates than the map's: the stock index here counts 20 stored daily bars, which include Sunday evenings (the map's 20D chip counts 20 trading sessions), and the high-yield spread runs to the close printed beside it (the map's chip to its own date).</p>
${(g.scenarios ?? []).length ? `<div class="lbl" style="margin-top:14px">Scenarios</div>${g.scenarios.map(scen).join('')}` : ''}
<div class="lbl" style="margin-top:14px">Currencies — pairs rolled up · tap for the currency card</div><div class="scroll"><table style="min-width:760px"><thead><tr><th>Ccy</th><th class="n" title="The Global Read's figure: the average chance that this currency's pairs run past their 75th-percentile day range today (25% is an ordinary day). Not the bigger-day signals on the Overview, which count tested daily-close signals.">Avg chance past p75</th><th class="n" title="Each currency against an equal-weight basket of every pair it is in, summed over the last 20 daily bars of the desk's stored closes. Not the pair's own move: NZD/USD can be down while NZD is up against the basket. The stored bars can include Sunday-evening bars, so the span can be fewer than 20 trading days and differ from a 20-session figure elsewhere.">20 bars, vs its basket</th><th class="n">CB</th><th class="n">COT</th><th class="n"><span title="The 10-year government yield less the latest CPI year on year (monthly, backward-looking). Not the TIPS real yield, the market-traded one, which is on the Rates tab and the Gold and Nasdaq pair pages: for the US the two differ by more than a point.">10Y minus inflation</span></th><th class="n" title="The 2-year yield gap between this currency and the dollar, against its own history. The sign is the pair's as quoted: for EUR, GBP and AUD a positive z is the gap moving in that currency's favour; for JPY, CAD and CHF (quoted USD first) a positive z is the gap moving in the dollar's favour.">2Y spread z <span class="muted">(sign: the pair as quoted)</span></th><th>State</th></tr></thead><tbody>${ccys}</tbody></table></div>
<div class="lbl" style="margin-top:14px">Pairs — ranked by clarity · tap for the pair page</div><div class="scroll"><table style="min-width:680px"><thead><tr><th>Market</th><th>Stance</th><th class="n" title="P(today's high-low beyond the ladder's p75); 25% is a normal day">Beyond p75</th><th class="n">Range ×</th><th>Plan</th></tr></thead><tbody>${pairs}</tbody></table></div>
${(g.invalidation ?? []).length ? `<div class="lbl" style="margin-top:14px">What would change this read</div>${g.invalidation.map(x => `<div class="tt-row">${h(String(x).replace(/^Any 2Y spread \|z\| ≥ ([\d.]+) \(largest now ([\d.?]+)\) → a tested directional input switches on for that pair\.$/, (m0, thr, mx) => `2Y spread z (largest now ${mx}): the yield-spread input counts from |z| ≥ ${thr}${thr === '2.75' ? '' : ", the plan's own entry line; the validated rule is 2.75"}. ${+mx >= +thr ? 'It is on for at least one pair now, and too small on its own to make a directional view (the headline says when one is active).' : 'On for no pair now.'} A |z| of 2.75 or more → the validated input is on for that pair.`))}</div>`).join('')}` : ''}
<details><summary>Data problems (${probs.length})</summary>${probs.map(p => `<div class="tt-row muted">${h(CT.plainProblem(p))}</div>`).join('')}</details>
<details><summary>Context — read, not weighted (${(g.context ?? []).length})</summary>${(() => {
    // 2026-12-29: the chain read's hook and stories and the brief's headline sat here undated ("VIX at 28 with an inverted curve ... CPI tomorrow" under a
    // panel printing VIX 15.4 in contango). Each line written by a model on an earlier day now says how old it is, and one older than a week is marked old.
    const chAge = g.meta?.chain?.ageMin != null ? Math.round(g.meta.chain.ageMin / 1440) : null, old = d => (d == null ? '' : d >= 7 ? `<span class="chip dn" style="font-size:9px">old · written ${d} days ago, not today's market</span> ` : d >= 1 ? `<span class="chip" style="font-size:9px">written ${d} day${d === 1 ? '' : 's'} ago</span> ` : '');
    const ord = s => String(s).replace(/\b(\d+)th percentile/g, (m0, n) => `${ordinal(+n)} percentile`).replace(/vs policy ([\d.]+)%/, 'vs the effective fed funds rate $1% (the traded overnight rate inside the Fed\'s target range, not the range itself)');
    return (g.context ?? []).map(x => { const s = String(x), isChain = /^(Chain read|Story)\b/.test(s), isBrief = /^Brief\b/.test(s), bAge = isBrief && g.meta?.briefAt ? Math.round((Date.now() - Date.parse(g.meta.briefAt)) / 864e5) : null;
      const tag = isChain ? old(chAge) : isBrief ? (bAge != null ? old(bAge) : '<span class="chip" style="font-size:9px" title="The morning brief is written on demand; this line is its last headline, whenever that was written">date not held: may be old</span> ') : '';
      return `<div class="tt-row muted">${tag}${h(ord(s))}</div>`; }).join(''); })()}</details>
<p class="tt-note">Weight = P(real | evidence tier) × predictive value × sample-size shrink × freshness. A null is read and shown, never dropped; it carries no weight. Day-level continuation against reversal is a banked coin flip, so the read names the range regime and leaves continuation to the intraday rules.</p></div>`;
}
function drawDay(g) {
  const box = el('tt-day'); if (!box) return;
  if (!g?.cards) { box.innerHTML = '<div class="muted">No Global Read, so no Day Read.</div>'; return; }
  // the chain read's hook and stories lead the Day Read only while the read is fresh: an 18-day-old "growth scare" is not today's thesis
  const ch0 = g.meta?.chain, chStale = ch0?.ageMin != null && ch0.ageMin > CHAIN_READ_STALE_MIN(20), ch = chStale ? null : ch0, doms = (ch?.stories ?? []).filter(x => x.status === 'dominant').map(x => x.name);
  const rows = (g.ranked ?? []).map(rk => { const k = g.cards[rk.sym]; if (!k) return '';
    // no range row: say so;
    // the chosen lines with nothing on top: the size is in the lines, the 25% is by construction
    const p75 = k.range?.pAbove75, day = p75 == null ? '<span class="chip" title="No IV÷σ row for this market today, so no day-size read.">no range read</span>'
      : isLinesDefault(k.range) ? '<span class="chip" title="The chosen lines already carry implied vol and nothing is added on top, so P(beyond p75) is 25% by construction: the day\'s size is in the lines themselves (Pair tab).">In the lines</span>'
        : p75 >= 0.32 ? '<span class="chip gold">Wide</span>' : p75 <= 0.18 ? '<span class="chip pur">Capped</span>' : '<span class="chip">Normal</span>';
    return `<div class="tt-day tt-click" data-pair="${h(rk.sym)}" tabindex="0"><b>${h(nice(rk.sym))}</b>${day || '<span></span>'}</div>`; }).join('');
  // the forward record of these day-size calls, from the scorer itself (/api/global-read/record); the 25 Dec 2026 result until it answers
  const rs = T._grRec?.summary, res = rs?.R2?.n ? `Over ${rs.sessions} days, forward: ${/R1 FAIL/.test(rs.verdict) ? 'the day ranges were no better than the plain forecast lines (failed)' : /R1 PASS/.test(rs.verdict) ? 'the day ranges beat the plain forecast lines' : 'the day ranges were about level with the plain forecast lines'}; ${/R2 FAIL/.test(rs.verdict) ? 'the chance of a big day was no better than always saying 25% (failed)' : /R2 PASS/.test(rs.verdict) ? 'the chance of a big day beat always saying 25%' : 'the chance of a big day was not clearly better than always saying 25%'}.${rs.R2.expansionRate != null ? ` "Wide" calls ran past the line ${Math.round(rs.R2.expansionRate * 100)}% of the time.` : ''}`
    : 'As of 25 Dec 2026 it had failed both of its forward tests: the ranges were no better than the plain forecast lines, and the chance of a big day no better than always saying 25%.';
  if (!T._grRec) { T._grRec = {}; J('/api/global-read/record?days=1').then(r => { if (r?.summary) { T._grRec = r; drawDay(g); } }); }
  const ranged = (g.ranked ?? []).map(rk => g.cards[rk.sym]).filter(k => k?.range?.pAbove75 != null), plain = ranged.length > 0 && ranged.every(k => isLinesDefault(k.range));
  box.innerHTML = `${ch?.hook ? `<div class="thesis" style="margin-top:0">“${h(ch.hook)}”</div>` : `<div class="thesis" style="margin-top:0">${h(g.headline ?? '')}</div>`}${doms.length ? `<div class="muted">The live stories: ${doms.map(h).join(' · ')}</div>` : chStale ? `<div class="muted">The 20-session chain read (the one this panel takes its stories from) was last written ${Math.round(ch0.ageMin / 1440)} days ago, so its stories are not shown as today's. The other windows' reads have their own dates on the chain card.</div>` : ''}
${plain ? `<p>No market has a day-size call today. All ${ranged.length} rest on their forecast lines, which already hold implied volatility: see each one's lines on the Pair tab.</p>` : `<div class="tt-day" style="font:600 10px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--tx3)"><span>Market</span><span>Day size</span></div>${rows}`}
<p class="tt-note"><b>Day size</b> (wide / normal / capped, from the chance of a range past the p75 line) is a record, not a tested edge. ${h(res)}</p>`;
}
function drawWatch(w) {
  const box = el('tt-watch'); if (!box) return;
  if (!w?.states) { box.innerHTML = `<div class="muted">${h(w?.error ?? 'No desk watch.')}</div>`; return; }
  T._watch = w;
  const firing = w.states.filter(t => t.firing && !t.id.startsWith('chain-')), chain = w.states.filter(t => t.firing && t.id.startsWith('chain-'));
  const near = (w.gauges ?? []).filter(g => !g.firing && g.stage === 'approaching');
  const row = (t, tag) => `<div class="tt-row"><span class="chip ${tag === 'firing' ? 'gold' : tag === 'chain' ? 'gold' : 'pur'}">${tag === 'firing' ? (t.kind === 'tested' ? '✓ tested' : '~ ' + h(t.kind ?? '')) : tag}</span><b style="flex:1;min-width:0">${h(String(t.label).replace(/\bNR7\b/g, 'narrow day').replace(/^Setup watch · /, '').replace(/^Chain link broken: /, ''))}</b>${t.since ? `<span class="w" title="When the 15-minute check first found it on. The check runs at weekends too, on the last closes, so this can be a day with no session.">first seen on ${h(dayName(Date.parse(t.since)))}</span>` : ''}<span class="muted" style="flex-basis:100%">${(d => (d.length <= 260 ? h(d) : `${h(CT.clipWords(d, 260))} <details style="display:inline"><summary style="display:inline;cursor:pointer;color:var(--pur2)">show all</summary><span> ${h(d)}</span></details>`))(String(t.detail ?? t.lookFor ?? '').replace(/narrower than (\d) of the previous six sessions \(NR7 needs all six\)/, (m0, n) => (n === '6' ? 'narrower than all six sessions before it' : `narrower than ${n} of the six sessions before it (the test asks for all six)`)).replace(/\bNR7\b/g, 'narrow day'))}${t.expect?.length ? ` → expect ${t.expect.slice(0, 2).map(e => `${h(e.inst)} ~${h(e.after)}${h(e.unit ?? '')}`).join(', ')}` : ''}</span></div>`;
  box.innerHTML = `<div class="tt-counts"><span class="chip ${firing.length ? 'gold' : ''}">${firing.length} firing</span><span class="chip ${chain.length ? 'gold' : ''}">${chain.length} chain alert${chain.length === 1 ? '' : 's'}</span><span class="chip">${near.length} approaching</span>${w.lastTick ? `<span class="chip">checked ${h(hm(Date.parse(w.lastTick)))}</span>` : ''}</div>
${(() => { const all = [...firing.map(t => row(t, 'firing')), ...chain.map(t => row(t, 'chain')), ...near.slice(0, 6).map(t => row(t, 'approaching'))]; return all.slice(0, 6).join('') + (all.length > 6 ? `<details><summary>${all.length - 6} more</summary>${all.slice(6).join('')}</details>` : ''); })()}${!firing.length && !chain.length && !near.length ? '<div class="muted">Nothing firing and nothing approaching.</div>' : ''}
<p class="tt-note">Telegram on change. Each condition carries this desk's verdict on it: ${ownerLink('evidence.html', 'the evidence book', { target: '_blank', suffix: ' →' })}</p>`;
}
/** One regime cell as words, against the same pair's own usual (all days): a mean is not shown under the minimum, and a drift that is the usual drift is called that. */
function precVerdict(row, base = null) {
  // "enough" is judged on the INDEPENDENT count (overlapping 20-session windows): say so, with that count, beside the raw n
  if (!row?.all?.enough) return [row?.all?.nEffective != null ? `too few independent (~${row.all.nEffective})` : 'too few days', ''];
  if (row.unstable) return ['did not hold up', 'gold'];
  const m = row.all.mean; if (m == null || Math.abs(m) < 0.05) return ['no clear tendency', ''];
  // two standard errors of the up-share on the independent count: inside it, the days like today did what every day does
  if (base?.hitRate != null && row.all.hitRate != null && Math.abs(row.all.hitRate - base.hitRate) <= 100 / Math.sqrt(row.all.nEffective)) return ['no different from usual', ''];
  return [m > 0 ? 'drifted higher' : 'drifted lower', m > 0 ? 'up' : 'dn'];
}
const precUsual = b => (b?.hitRate != null ? `any day: ${b.hitRate}% up${b.mean != null ? `, ${sg(b.mean)}%` : ''}` : '');
function drawPrec(m) {
  const box = el('tt-prec'); if (!box) return;
  const st = m?.study, now = m?.now;
  if (!st?.ok || !now?.key) { box.innerHTML = `<div class="muted">${h(m?.error ?? 'No precedent study.')}</div>`; return; }
  const rows = (st.pairs ?? []).map(p => ({ p, row: st.regimes?.[now.key]?.[p]?.[20] })).filter(x => x.row);
  box.innerHTML = `<div style="font-size:13px">Today is <b>${h(now.describe)}</b>. That has happened on <b>${st.counts?.[now.key] ?? 0}</b> days since ${h(st.dates?.from ?? '')}${(() => { const c = st.counts?.[now.key], n = rows[0]?.row?.all?.n; return c != null && n != null && c > n ? ` (the newest ${c - n} have no 20-session outcome yet, so each row below counts ${n})` : ''; })()}.${rows.length && rows.every(x => !x.row.all.enough) ? ' <b>That is too short a record to say what usually follows</b>: no pair has the ten separate 20-session spells it takes.' : ''}</div>
${rows.map(({ p, row }) => { const base = st.base?.[p]?.[20], [w, c] = precVerdict(row, base), a = row.all, ok = a.enough; return `<div class="tt-row tt-click" data-pair="${h(p)}" tabindex="0" title="${h(`n=${a.n} (~${a.nEffective ?? '?'} independent) · median ${a.median ?? '–'}% · earlier half ${row.is?.mean ?? '–'}%, later half ${row.oos?.mean ?? '–'}%`)}"><b style="min-width:64px">${h(nice(p))}</b><span class="chip ${c}">${h(w)}</span>${ok ? `<span class="mono ${dirCls(a.mean)}">${a.mean != null ? `${sg(a.mean)}%` : '—'}</span>` : ''}<span class="w">${ok && a.hitRate != null ? `${a.hitRate}% up · ${precUsual(base)}${base ? ' · ' : ''}` : ''}n=${a.n}${a.nEffective != null ? ` (~${a.nEffective} independent)` : ''}${row.unstable ? ' ⚠' : ''}</span></div>`; }).join('') || '<div class="muted">No pair has enough history in this regime.</div>'}
<p class="tt-note">A historical base rate over the 20 sessions after, not a forecast. ⚠ = the sign flipped between the two halves of history. Windows overlap, so n days hold only about n÷20 independent outcomes; "too few" is judged on that count. No significance test is offered.</p>`;
}
function drawTimeline() {
  const box = el('tt-tl'); if (!box || !T.chain.inputs || typeof D === 'undefined' || !D.ev) return;
  // "three weeks ago -> last week" is the 15 sessions that END five sessions ago, not the whole 20-session window (which is what it
  // printed: the 20D chips' numbers): every series is cut at the date five sessions back and measured over 15 sessions from there
  const sess = (T.chain.inputs.ohlc?.nq ?? []).map(p => p.date), cut = sess.at(-6) ?? null, from20 = sess.at(-21) ?? null, last = sess.at(-1) ?? null;
  // both columns are measured between the dates they print; a series whose last print is earlier says so (2026-12-25: each used to count back its own prints, so
  // "17 to 24 Dec" held moves of 15 to 22 Dec and the same jump sat in both columns)
  const v20 = cut ? CB.chainVals(T.chain.inputs, { from: from20, to: cut }) : {}, v5 = cut ? CB.chainVals(T.chain.inputs, { from: cut, to: last }) : {}, w = T._watch;
  const md = d => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '?');
  const upTo = (n, to) => (n?.asOf && to && String(n.asOf).slice(0, 10) < to ? ` to ${md(String(n.asOf).slice(0, 10))}` : '');
  const rates = (v, to) => CB.timelineRates(v, to, md);
  const dollar = (v, to) => (v.dxy?.delta == null ? '' : Math.abs(v.dxy.delta) < 0.4 ? `; the dollar${v.dxy.label ? ' index (DXY)' : ''} barely moved${upTo(v.dxy, to)}` : `; the ${v.dxy.label ? 'dollar index (DXY)' : 'broad dollar'} ${v.dxy.delta > 0 ? 'up' : 'down'} ${Math.abs(v.dxy.delta).toFixed(1)}%${upTo(v.dxy, to)}`);
  const fear = v => (v.vix?.delta == null || Math.abs(v.vix.delta) < 1.5 ? '' : `; fear ${v.vix.delta > 0 ? 'rose' : 'eased'} (VIX ${sg(v.vix.delta, 1)})`);
  const now = Date.now(), dd = 864e5;
  const logIn = (a, b) => (w?.log ?? []).filter(e => { const t = Date.parse(e.at); return e.event === 'started' && t <= now - a * dd && t > now - b * dd; });
  const nr = s => s.replace(/\bNR7\b/g, 'narrow day');
  const logLines = (a, b) => { const L = logIn(a, b), seen = new Set(), u = L.filter(e => !seen.has(e.id) && seen.add(e.id)); return u.length ? `<div><span class="lbl">watch</span> ${u.slice(0, 4).map(e => h(nr(String(e.label).replace(/^Chain link broken: /, 'broke: ').replace(/^Setup watch · /, '')))).join(' · ')}${u.length > 4 ? ` · and ${u.length - 4} more` : ''}</div>` : ''; };
  const G10 = new Set(['US', 'EU', 'DE', 'GB', 'JP', 'CH', 'AU', 'CA', 'NZ']);
  // D.ev is the one calendar (core event-calendar): a week back to four weeks ahead, one copy of each release
  const ahead = CB.weekAheadRows(D.nx ?? D.ev ?? [], [], { now, days: 28, countries: G10 }).rows;
  const evIn = (a, b) => { const seen = new Set(); return ahead.filter(e => e.ms > now + a * dd && e.ms <= now + b * dd).sort((x, y) => x.ms - y.ms).filter(e => { const k = `${e.country}|${e.event}|${Math.round(e.ms / 36e5)}`; return !seen.has(k) && seen.add(k); }); };
  const evLines = L => (L.length ? L.slice(0, 5).map(e => `<div><span class="mono">${h(dayName(e.ms))} ${h(hm(e.ms))}</span> ${h(e.country)} ${h(e.event)}</div>`).join('') + (L.length > 5 ? `<div class="muted">+${L.length - 5} more</div>` : '') : '<div class="muted">No high-impact release on the calendar yet.</div>');
  const chainNowN = (w?.states ?? []).filter(t => t.id.startsWith('chain-') && t.firing), firing = (w?.states ?? []).filter(t => t.firing && !t.id.startsWith('chain-'));
  const book = (globalThis.callOfRecord?.rankCards(D.cards ?? {}) ?? []).filter(([, c]) => (DIR[c.rating] ?? 0) !== 0).slice(0, 4);   // the kept bias system's strongest calls: validated first, then by its score
  box.innerHTML = `<div class="tt-tl">
<div class="col"><h4>Three weeks ago → last week</h4><div class="muted" style="font-size:11px">20 to 5 sessions ago (${h(md(from20))} → ${h(md(cut))})</div><div class="lead">${h(rates(v20, cut) + dollar(v20, cut))}.</div>${logLines(5, 21)}</div>
<div class="col"><h4>This week</h4><div class="muted" style="font-size:11px">the last 5 sessions (${h(md(cut))} → ${h(md(last))})</div><div class="lead">${h(rates(v5, last) + dollar(v5, last) + fear(v5))}.</div>${logLines(0, 5)}</div>
<div class="col now"><h4>Today</h4><div class="lead">${chainNowN.length ? `${chainNowN.length} chain link${chainNowN.length === 1 ? '' : 's'} broken` : 'Nothing broken in the chain'}; ${firing.length ? `${firing.length} watch condition${firing.length === 1 ? '' : 's'} on` : 'no watch condition on'}.</div>${chainNowN.length ? `<div><span class="lbl">broken</span> ${chainNowN.map(t => h(String(t.label).replace('Chain link broken: ', ''))).join(' · ')}</div>` : ''}${book.length ? `<div><span class="lbl">book</span> ${book.map(([n, c]) => `<a href="#" data-pair="${h(n)}" class="${(DIR[c.rating] ?? 0) > 0 ? 'up' : 'dn'}" style="text-decoration:none">${h(n)} ${(DIR[c.rating] ?? 0) > 0 ? '▲' : '▼'}</a>`).join(' · ')}</div>` : ''}</div>
<div class="col ahead"><h4>The next 7 days</h4>${evLines(evIn(0, 7))}</div>
<div class="col ahead"><h4>Days 8 to 28</h4>${evLines(evIn(7, 28))}<div class="muted" style="margin-top:6px">Tested here: quiet stretches stay quiet and wild ones stay wild, more often than not.</div></div></div>
<p class="tt-note">The left is measured (moves, watch fires); the right is the calendar, London time. Moves on the left run between the dates printed over each column, so they can differ from the map's 5D and 20D chips, which count each series' own last prints. Nothing here predicts direction.</p>`;
}
function drawWeek(es) {
  const box = el('tt-week'); if (!box) return;
  const now = Date.now(), hist = es?.series ?? {}, C = new Set(['US', 'EU', 'DE', 'GB', 'JP', 'CH', 'AU', 'CA', 'NZ', 'CN']);
  // one copy per release; a forward row counts only with ForexFactory's own rating (chainBoard.weekAheadRows)
  const wk = CB.weekAheadRows(D.nx ?? D.ev ?? [], [], { now, days: 9, countries: C });
  // 2026-12-30: rows dated today were dropped here and the card said "No high-impact release left this week" with the Fed minutes due at 19:00 the same evening.
  // weekAheadRows keeps only what is still to come, so every row it returns belongs on the card; today's sit first under "Today".
  const rows = wk.rows, ldn = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), today = ldn(now);
  const droppedNote = '';
  if (!rows.length) { box.innerHTML = `<div class="muted">No high-impact release on the calendar in the next nine days.${h(droppedNote)}</div>`; drawTimeline(); return; }
  const byDay = {}; for (const e of rows) (byDay[ldn(e.ms) === today ? `Today, ${dayName(e.ms)}` : dayName(e.ms)] ??= []).push(e);
  const past = e => { const p = hist[`${String(e.country).toUpperCase()}|${String(e.event0 ?? e.event).trim().toLowerCase()}`] ?? []; if (!p.length) return e.estimate ? '<span class="muted" style="font-size:11px" title="This card reads the store of past prints against consensus, and it holds none for this release.">' + (e.prev ? `last ${h(e.prev)}; its earlier beats and misses are on the Calendar tab` : 'its past beats and misses are on the Calendar tab') + '</span>' : '<span class="muted" style="font-size:11px" title="This card reads the store of past prints against consensus, and a release with no number (minutes, a speech) has none. What the market did after its past issues is on the Calendar tab.">no number to beat or miss; past moves are on the Calendar tab</span>';
    return `<span class="mono" title="${h(p.map(x => `${String(x.time ?? '').slice(0, 10)}: ${x.actual} vs ${x.estimate ?? '—'}`).join(' · '))}">${p.slice(0, 6).map(x => (x.beat === 'above' ? '<b class="up">▲</b>' : x.beat === 'below' ? '<b class="dn">▼</b>' : '<span class="muted">=</span>')).join(' ')}</span>`; };
  box.innerHTML = Object.entries(byDay).map(([d, es2]) => `<div class="lbl" style="margin:10px 0 2px">${h(d)}</div>${es2.map(e => `<div class="tt-row"><span class="mono" style="min-width:44px">${h(hm(e.ms))}</span><b style="min-width:26px">${h(e.country)}</b><span style="flex:1;min-width:140px">${h(e.event)}${e.estimate ? ` <span class="muted">est ${h(e.estimate)}</span>` : ''}</span>${past(e)}</div>`).join('')}`).join('')
    + `<p class="tt-note">▲ above forecast · ▼ below · = in line, newest first. A run of beats or misses is the context that makes the next one readable; it is not a forecast of it.${h(droppedNote)}</p>`;
  drawTimeline();
}

// ═════════════════════════════════════════════ PAIR TAB ═════════════════════════════════════════════
const CHAIN_NODE_OF = { EURUSD: 'eurusd', GBPUSD: 'gbpusd', USDJPY: 'usdjpy', AUDUSD: 'audusd', USDCAD: 'usdcad', GOLD: 'gold', NQ: 'nq', SPX500: 'spx', BTCUSD: 'btc', COPPER: 'copper', WTI: 'oil' };
function pairList() {
  const s = new Set([...Object.keys(D.cards ?? {})]);
  // every cross of the eight and the other markets the server reads get a page too, even with no desk card (names only: desk-terminal.html load(), D.pairNames)
  for (const k of D.pairNames ?? []) if (groupOf(k) !== 'other') s.add(k);
  return [...s].sort((a, b) => (groupOf(a) === groupOf(b) ? a.localeCompare(b) : Object.keys(UNIVERSE).indexOf(groupOf(a)) - Object.keys(UNIVERSE).indexOf(groupOf(b))));
}
// A market the user picks adds a history entry, so Back returns to the previous market or to the tab it was opened from (js/terminal/pairHistory.js).
// { replace } is for a market the page FOLLOWS (linked selection); { fromHistory } is for Back/Forward itself: neither adds an entry.
function openPair(inst, { replace = false, fromHistory = false } = {}) {
  T.pair = String(inst).toUpperCase();
  if (T.tab !== 'pair') T.pairFrom = T.tab ?? null;
  const want = pairHash(T.pair), act = historyAction({ want, current: location.hash, replace, fromHistory });
  try { if (act === 'push') history.pushState(null, '', want); else if (act === 'replace') history.replaceState(null, '', want); } catch { /* a sandboxed frame */ }
  // Back / Forward onto a market: the linked selection takes that market too. Otherwise the Pair tab, on opening, "follows" the selection's last market and writes
  // it over the history entry just returned to (2026-12-29: Forward onto #pair=EURUSD showed GBP/USD and changed the entry).
  if (fromHistory) { try { const s = globalThis.deskSelection; if (s?.linked?.() && s.get?.().inst !== T.pair) s.set({ inst: T.pair }, 'ui'); } catch { /* no shared selection on this page */ } }
  const b = document.querySelector('#tabs [data-t="pair"]');
  if (b && b.getAttribute('aria-selected') !== 'true') b.click(); else renderPair();
  window.scrollTo?.({ top: 0 });
}
const FAV = getFavourites();
mountAssetFavourites();   // the Assets tab's stars and Favourites filter: globalThis.assetFav, the same list as FAV
const favEnabled = () => globalThis.deskSurfaceOn?.('panel.pair.favourites') ?? true;
// the market row of the Pair tab: the selector, a star for this market, the Favourites pill and the quick chips (the strongest eight, or your starred markets with the filter on)
function pickHtml(list, n, top) {
  const on = favEnabled(), onlyFav = on && FAV.only, star = x => (on && FAV.has(x));
  const shown = onlyFav ? list.filter(x => FAV.has(x) || x === n) : list;
  const sel = `<select id="tt-sel">${Object.entries(GROUPS).map(([g, gl]) => { const xs = shown.filter(x => groupOf(x) === g); return xs.length ? `<optgroup label="${h(gl)}">${xs.map(x => `<option value="${x}"${x === n ? ' selected' : ''}>${star(x) ? '★ ' : ''}${h(nice(x))}</option>`).join('')}</optgroup>` : ''; }).join('')}</select>`;
  const chips = onlyFav ? FAV.list().filter(x => D.cards?.[x]).map(x => [x, D.cards[x]]) : top;
  const chipHtml = chips.map(([x, cx]) => { const d = DIR[cx.rating] ?? 0; return `<span class="tt-chipwrap"><button class="chip ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}" data-p="${x}" style="cursor:pointer" title="${h(nice(x))}: open its page">${h(x)}${d ? ` ${d > 0 ? 'long' : 'short'}` : ''} <span class="mono" data-mv="${x}" title="today's move so far, in u"></span></button>${on ? FAVV.starHtml(x, FAV.has(x)) : ''}</span>`; }).join('');
  return `<div class="tt-pick"><label class="lbl" for="tt-sel">Market</label>${sel}${on ? FAVV.starHtml(n, FAV.has(n), nice(n)) + FAVV.pillHtml(FAV.count, onlyFav) : ''}${!chipHtml || (!leansOn() && !onlyFav) ? '' : onlyFav ? `<span class="muted" style="font-size:11.5px">starred:</span>${chipHtml}` : `<details class="tdy-n" data-keep="pick-calls" style="margin:0"><summary>Other markets where the site has a call</summary>${chipHtml}</details>`}<a class="muted" style="margin-left:auto" href="#pair=${h(n)}" title="The address of this page for ${h(nice(n))}: desk-terminal.html#pair=${h(n)}. Right-click to copy it.">link to this page</a></div>`;
}
// The 13 reference cards of a market (flow review item 5). Each loader is the line the Pair page always ran for that card, moved here unchanged so the
// Deep dive can load one section at a time. They find their card by id (tt-p-<key>), so they work wherever the card is drawn.
const CARD_LOAD = {
  gr: (n, c, legs, mine) => { J('/api/global-read').then(g => mine() && pairGR(n, g)); },
  rates: (n, c, legs, mine) => { Promise.all([J('/api/global-read'), J('/api/global-yields')]).then(([g, y]) => { if (!mine()) return; T.gy = y; pairRates(n, g); }); },
  fv: (n, c, legs, mine) => { J('/api/fair-value').then(fv => mine() && pairFair(n, fv)); },
  stfv: (n, c, legs, mine) => { if (legs?.[0]) J('/api/fx-fair-value').then(d => { const b = mine() && el('tt-p-stfv'); if (b) b.innerHTML = FVV.stfvPairCard(d, n); }); else el('tt-p-stfv')?.remove(); },
  pos: (n, c, legs, mine) => { pairPos(n); },
  ac: (n, c, legs, mine) => { J('/api/autocorrelation').then(d => { const b = mine() && el('tt-p-ac'); if (b) { b.innerHTML = ACV.pairCard(d, n); sayOnFold('ac', 'p'); } }); },
  ll: (n, c, legs, mine) => { J('/api/lead-lag').then(d => { const b = mine() && el('tt-p-ll'); if (b) { b.innerHTML = LLV.pairCard(d, n); sayOnFold('ll', 'p'); } }); },
  opt: (n, c, legs, mine) => { Promise.all([J('/api/oi-today'), J('/api/options-history'), J('/api/core/oi'), J('/api/options-skew')]).then(([oi, hist, core, skew]) => { const b = mine() && el('tt-p-opt'); if (!b) return; b.innerHTML = OPV.pairCard(n, { oi, hist, core, skew }); b.querySelector('[data-goto-options]')?.addEventListener('click', e => { e.preventDefault(); document.querySelector('#tabs [data-t="options"]')?.click(); }); }); },
  news: (n, c, legs, mine) => { newsFeed().then(() => { const b = mine() && el('tt-p-news'); if (!b) return; drawPairNews(b, n, c); }); },
  carry: (n, c, legs, mine) => { Promise.all([J('/api/carry-vol'), J('/api/options-skew')]).then(([cv, sk]) => mine() && pairCarry(n, cv, sk)); },
  hours: (n, c, legs, mine) => { Promise.all([J('/api/session-heat'), J(`/api/desk-season?inst=${n}`)]).then(([sh, ss]) => mine() && pairHours(n, sh, ss)); },
  prec: (n, c, legs, mine) => { Promise.all([J('/api/macro-regime-fx'), loadChain()]).then(([m]) => mine() && pairPrec(n, m)); },
  res: (n, c, legs, mine) => { Promise.all([J('/api/research-pod'), J('/api/research-pod/papers')]).then(([rp, pp]) => mine() && pairResearch(n, rp, pp)); },
};
function loadCards(n, c, legs, keys) {
  const mine = () => T.pair === n;
  for (const k of keys) { try { CARD_LOAD[k](n, c, legs, mine); } catch (e) { console.warn('market card', k, e); } }
}
// each card sits in a wrapper that names its own surface (panel.deep.<key>), so the Access page can switch it wherever it is drawn
const DEEP_WRAP = {
  gr: x => `<div class="sfc" data-surface="panel.deep.gr">${x}</div>`,
  rates: x => `<div class="sfc" data-surface="panel.deep.rates">${x}</div>`,
  fv: x => `<div class="sfc" data-surface="panel.deep.fv">${x}</div>`,
  stfv: x => `<div class="sfc" data-surface="panel.deep.stfv">${x}</div>`,
  pos: x => `<div class="sfc" data-surface="panel.deep.pos">${x}</div>`,
  carry: x => `<div class="sfc" data-surface="panel.deep.carry">${x}</div>`,
  hours: x => `<div class="sfc" data-surface="panel.deep.hours">${x}</div>`,
  ac: x => `<div class="sfc" data-surface="panel.deep.ac">${x}</div>`,
  ll: x => `<div class="sfc" data-surface="panel.deep.ll">${x}</div>`,
  opt: x => `<div class="sfc" data-surface="panel.deep.opt">${x}</div>`,
  news: x => `<div class="sfc" data-surface="panel.deep.news">${x}</div>`,
  prec: x => `<div class="sfc" data-surface="panel.deep.prec">${x}</div>`,
  res: x => `<div class="sfc" data-surface="panel.deep.res">${x}</div>`,
};
const deepCardsHtml = keys => keys.map(k => DEEP_WRAP[k](`<div class="card" id="tt-p-${k}">${loading(LOADING_WORDS[k])}</div>`)).join('');
// THE DEEP DIVE'S OWN ORDER (panel review, 1 Jan 2027: "Do 7 now too"): what the page is opened for stays open; cards that repeat Pair, or that tested as no guide, are one line until pressed. The line
// takes the card's own finding once it has loaded, so the answer is read without opening it. Nothing is removed: every card keeps its surface id (js/terminal/foldedPanels.js).
const DEEP_FOLDS = {
  stfv: ['Short-term fair value', 'a model of yields and the fear gauge. Price went back to it no more often than chance'],
  opt: ['Options', 'the same card is on this market\'s own page'],
  carry: ['Carry and option prices', 'what holding the pair pays, and whether options charge for more movement than it makes'],
  ac: ['Does one day say anything about the next?', 'how past moves have carried on or reversed'],
  ll: ['Does another market move first?', 'every other market tested against this one'],
  gr: ['Global Read', 'a size-of-day read that repeats the one on this market\'s own page'],
  res: ['Research that names this market', 'ideas and papers, not results'],
};
const deepPageCards = keys => keys.map(k => (DEEP_FOLDS[k] ? `<div>${memFold({ id: `deep.${k}`, title: DEEP_FOLDS[k][0], preview: DEEP_FOLDS[k][1], body: deepCardsHtml([k]) })}</div>` : deepCardsHtml([k]))).join('');
// the closed line takes the card's own first sentence
const sayOnFold = (k, sel) => { const p = el(`tt-p-${k}`)?.querySelector(sel)?.cloneNode(true); p?.querySelectorAll('.chip').forEach(c => c.remove()); const t = p?.textContent?.trim(); if (t && t.length > 20) setPreview(`deep.${k}`, h(globalThis.clipWords?.(t, 230) ?? t.slice(0, 230)), el('deep')); };
// While the Deep dive is a preview a desk login still gets every card on the Pair page; when the tab is on, the cards render there instead.
// Unknown access state (the page is still loading it) shows the full Pair page: never hide something a viewer had.
const deepOn = () => !!globalThis.deskAccessState && !!globalThis.deskSurfaceOn?.('tab.deep');
const deepLinksHtml = n => `<div class="card" style="margin-top:14px"><div class="ch"><span class="lbl">More on ${h(nice(n))}</span><span class="r muted">the first four open the Deep dive, the rest their own tab on this market</span></div><div class="tt-pills" style="display:flex;flex-wrap:wrap;gap:8px">${DEEP_SECTIONS.map(x => `<button type="button" class="btn" data-deep="${x.key}">${h(x.label)}</button>`).join('')}${[['kchart', 'Chart'], ['river', 'River'], ['options', 'Options']].filter(([t]) => { const b = document.querySelector(`#tabs [data-t="${t}"]`); return b && !b.hidden; }).map(([t, w]) => `<button type="button" class="btn" data-pl-tab="${t}">${w}</button>`).join('')}</div><p class="tt-note">${DEEP_SECTIONS.map(x => h(x.cards.map(k => CARD_LABELS[k].toLowerCase()).join(', '))).join('; ')}.</p></div>`;
// bias first (owner 2026-11-29): the plan is the trade layer, folded under the view in the one "Levels & trade plan" disclosure (js/terminal/biasLead.js)
const tradeOpen = () => !!globalThis.biasLead?.isOpen() && (globalThis.deskSurfaceOn?.('panel.asset.plan') ?? true);
const noPlan = c => (c ? { ...c, plan: null, invalidation: null } : c);
function pairPlanFold(n, c) {
  if (c?.call) return '';   // a card from the kept bias system has no plan and no size (owner 2026-12-22): nothing is folded under it
  const body = `<div class="sfc" data-surface="panel.asset.plan"><div style="margin:2px 0 6px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span data-twchip="${h(n)}">${globalThis.twChip?.(n) ?? ''}</span><button type="button" class="chip" id="tt-p-tv" style="cursor:pointer" title="Copy a TradingView (Pine) script that draws this card's lines, entry zone, invalidation and first target for today">TradingView</button></div><div class="pb">${globalThis.deskPlanNote?.(c) ?? ''}${c.plan?.zone ? `<div class="en"><b>Entry</b><span>${h(c.plan.zone)}</span></div>` : ''}${c.levels?.up ? `<div class="tg"><b>Lines</b><span class="mono">up ${c.levels.up.p50} / ${c.levels.up.p75} / ${c.levels.up.p90} · down ${c.levels.down.p50} / ${c.levels.down.p75} / ${c.levels.down.p90}</span></div>` : ''}<div class="iv"><b>Invalid</b><span>${h(c.plan?.invalidation ?? c.invalidation ?? '–')}</span></div>${c.plan?.timing ? `<div><b>Timing</b><span>${h(c.plan.timing)}</span></div>` : ''}</div></div>`
    + `<div class="sfc" data-surface="panel.asset.size"><div class="muted" style="margin-top:8px;font-size:12px">size ${c.size ?? '–'}${c.sizeBeforeCap && c.sizeBeforeCap !== c.size ? ` (from ${c.sizeBeforeCap}, capped by ${h((c.cappedBy ?? []).join(', '))})` : ''}</div></div>`;
  return globalThis.biasLead?.foldHtml(body, { hint: 'the plan as written: entry, invalidation, timing, size and its live state' }) ?? body;
}
// The Pair page leads with the market: price, the nearest levels, the chart and the ladder (owner yes, 2026-12-28). The call is one line under them,
// open on a click (the choice is remembered): its read, reasons, the desk commentary with what would change it (once), the reasoning, the drivers, the plan.
// Nothing left the page: the three short rows that repeated the call, the commentary's first sentence and "would change it" are the lines no longer drawn.
const PAIR_CALL_LS = 'desk.pair.call.v1', PAIR_LEAD = ['rates', 'opt'];
function pairCallFold(n, c) {
  if (!leansOn()) return '';   // kept whole in Record, Calls (owner, 2027-01-01)
  // a card with no desk commentary has nowhere else to say what would change it, and an older card carries its morning rows: both keep the call rows
  const rows = c.call && c.commentary ? '' : `<div data-lv-thennow="${h(n)}" data-part="call">${CT.thenNowHtml({ card: tradeOpen() ? c : noPlan(c), m: null, rows: [], change: '', part: 'call' })}</div>`;
  return `<details class="acall" id="tt-p-call"${(lsGet(PAIR_CALL_LS) ?? (DIR[c.rating] ? 'open' : 'shut')) === 'open' ? ' open' : ''}><summary title="The market's one call: the kept bias system (swing book and asset bias). The desk run explains it; it does not set it. Open it for the reasons, the desk commentary and the plan."><span class="lbl">The call</span>${c.call === 'FLAT' ? `<span class="chip" data-call="FLAT" title="${h(`The site's call: the kept bias system (swing book and asset bias). ${c.callWhy ?? ''}`)}">flat · no call</span>` : `${rateChipC(c)}${gradeChip(c)}`}${globalThis.deskUpdChip?.(n) ?? ''}<span class="muted" style="font-size:12px">${c.call === 'FLAT' ? 'a separate rule from the macro lean above: it speaks only when its own score is strong enough. Reasons and what would change it' : 'reasons, commentary and what would change it'}</span></summary>
<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${readHtml(c)}${keptScoreHtml(c)}</div>
${callLinesHtml(c, true)}${commentaryHtml(c, true, n)}${rows}${sources(c.why).length ? `<div class="drv">${sources(c.why).map(t => `<span>${t}</span>`).join('')}</div>` : ''}
${(() => {
    // the commentary above already prints its explanation in full: the fold shows only what it has not said, and says so when that is nothing
    const left = c.commentary ? CT.reasoningLeft(CT.tidyText(c.why), CT.tidyText([c.explains, c.agreeWhy, c.wouldChange, c.timing].filter(Boolean).join(' '))) : { text: CT.tidyText(c.why), same: false };
    return left.same ? '<p class="muted" style="margin:6px 0 0;font-size:12px" data-reason-same>The desk wrote no reasoning beyond the commentary above.</p>' : CT.details('The desk\'s full reasoning', `<p style="margin:0">${h(left.text)}</p>${left.text !== CT.tidyText(c.why) ? '<p class="muted" style="margin:4px 0 0;font-size:12px">The sentences already in the commentary above are not repeated here.</p>' : ''}`);
  })()}${pairPlanFold(n, c)}</details>`;
}
// What drives this follows the rates and options cards (2026-12-29), folded with the analysts' one-line sum on the closed line
function pairDrivesFold(n) {
  const body = whatDrivesHtml(n); if (!body) return '';
  let pre = ''; try { const x = HD.directional(cardDrivers(D.run, n, { cap: 12 })), pts = (x.analysts ?? []).reduce((a, b) => a + (b.points?.length ?? 0), 0); pre = `${pts} point${pts === 1 ? '' : 's'} from the site's AI analysts${globalThis.deskRunAt?.() ? `, ${h(globalThis.deskRunAt())}` : ''}. Read them for the reasons: their up or down marks have been right about half the time, and the count is in Record.`; } catch { /* the closed line stays bare */ }
  // 2026-12-30 (site map 2.8): "The desk's view" (the group analysts before the Head of Desk) is the first block inside this panel, not a fold of its own
  let desk = ''; try { const dv = globalThis.deskViewHtml?.(n) ?? ''; if (dv) desk = `<div class="pp-desk"><span class="lbl">The ${h(GROUPS[groupOf(n)] ?? '')} desk's view <span class="muted">· the group analysts before the Head of Desk${globalThis.deskRunAt?.() ? `, written ${h(globalThis.deskRunAt())}` : ''}</span></span>${dv}</div>`; } catch { /* the panel keeps the analysts' points */ }
  return memFold({ id: 'pair.drives', title: 'What the morning analysts said', preview: pre, body: desk + body, attrs: 'id="tt-p-drives" style="margin-top:14px"' });
}
// ── the first screen (2026-12-29): price, range used, the nearest levels, the call and the desk's read, the next release, what pushes the score. Every figure is one the page
// already holds; it is drawn again with each live read, in place.
const PAIR_GR = { cards: null }, marketCcys = n => (PV.isFx(n) ? PV.legsOf(n) : ccysOf(n));
// 2026-12-30 (owner: "use the qlike export lines"): the Pair page's forecast lines are today's QLIKE lines, the same copy the Morning sheet and the Chart tab read
// (js/terminal/qlikeDay.js). { card, qlike, why }: a market they do not cover keeps the desk card's own lines, and the page says so.
const pairCard = (n, c) => globalThis.deskQlike?.cardOf?.(n, c ?? null) ?? { card: c ?? null, qlike: false, covered: null, why: 'the QLIKE lines have not answered yet' };
const pairGo = (n, go) => { if (go === 'deep') return openDeep(n); const b = go.startsWith('g:') ? document.querySelector(`#tabsMerged button[data-g="${go.slice(2)}"]`) : document.querySelector(`#tabs [data-t="${go}"]`); b?.click(); };
function paintPairLinked(root, n) {
  const box = root?.querySelector('[data-pp-linked]'); if (!box) return;
  const s = globalThis.deskSelection ?? null, t = PP.linkedHtml({ inst: n, name: nice(n), sel: s ? { linked: !!s.linked?.(), inst: s.get?.()?.inst ?? null } : null, from: T.pairFrom });
  if (box.innerHTML !== t) box.innerHTML = t;
  if (s?.subscribe && !T.ppSub) T.ppSub = s.subscribe(() => { if (T.tab === 'pair') paintPairLinked(el('pair'), T.pair); });
}
function drawPairLead() {
  const n = T.pair, root = el('pair'), box = root?.querySelector('[data-pl-lead]'); if (!box || box.dataset.plLead !== n) return;
  const L = globalThis.liveLayer, live = L?.payload?.() ?? null, m = L?.move?.(n) ?? null, c = D.cards?.[n] ?? null, now = Date.now(), ccys = marketCcys(n);
  const q = pairCard(n, c), qc = q.card, mb = globalThis.pairStoryUi?.bias?.(n) ?? null;
  const shown = tradeOpen() ? qc : noPlan(qc), at = L?.at?.() ?? null, ev = PL.eventsAhead(D.cal ?? D.ev, ccys, { now, ccyOf: evCcy }), set = (e, t) => { if (e && e.innerHTML !== t) e.innerHTML = t; }, past = t => dayWords(t, live, now);
  const rows = CT.mergedLevels(shown, m, optionLevels(n));
  // the median day is core range used's own (the QLIKE lines' median): room left is read back from the share it reports, so the line and the tile cannot disagree
  const medianPct = q.qlike && qc?.levels?.medianPct > 0 ? qc.levels.medianPct : m && m.rangeUsed > 0 && m.open > 0 && m.hi > m.lo ? ((m.hi - m.lo) / m.open * 100) / m.rangeUsed : qc?.levels?.medianPct ?? null;
  set(root.querySelector('[data-pp-plan]'), past(PP.planHtml(PP.planLine({ inst: n, name: nice(n), card: c, bias: mb, m, medianPct, rows, events: ev, now, linesDate: qc?.levels?.date ?? null, lineWhy: qc?.levels ? '' : q.why }))));
  paintPairLinked(root, n);
  T.pairDue = { ev, ccys }; setPreview('pair.events', h(PP.dueLine({ events: ev, printed: T.pairPrinted?.n === n ? T.pairPrinted : null, ccys, now })), root);
  set(box, past(PL.leadHtml({ inst: n, m, card: c, bias: mb, now, rows, biases: D.ccy, ccys, runAt: globalThis.deskRunAt?.() ?? '', events: ev, readAt: at ? `${hm(at)} London` : '', against: againstCall(c?.rating, m),
    spark: m ? sparkSvg(m.path, m.open, 160, 30) : '', callHtml: c ? `${callChipHtml(c)}${gradeChip(c)}${globalThis.deskUpdChip?.(n) ?? ''}` : '<span class="chip">no card today</span>',
    drives: '<a href="#" class="pl-s" data-pl-goto="pair.drives">the analysts\' reasons ↓</a>' })));
  const sh = E?.['session-heat'];
  set(root.querySelector('[data-pl-row]'), `${past(PL.sessionsHtml(n, m))}${lastDay(live, now) ? '' : PL.hoursHtml(sh?.ok ? PV.rowFor(sh.rows, n) : null, { now, window: sh?.window ?? '' })}${PL.chipsHtml({ cot: D.cot?.instruments?.[n], retail: live?.retail?.[n], gr: PAIR_GR.cards?.[n], risk: live?.risk })}`);
  set(root.querySelector('[data-pl-news]'), D.news ? globalThis.newsLatestLine?.(D.news, n, c?.rating, m?.nowU) ?? '' : '');
  const evb = root.querySelector('[data-pl-events]'); set(evb, PL.eventsRows(ev, now, { moves: globalThis.fromHereUi?.held?.(n)?.releases ?? [], inst: n, last: m?.last ?? null }) || '<p class="muted" style="margin:0">Nothing of medium or high impact is on the calendar for this market\'s currencies in the next seven days.</p>');
  for (const e of root.querySelectorAll('[data-mv]')) { const q = L?.move?.(e.dataset.mv); const t = Number.isFinite(q?.nowU) ? `${sg(q.nowU, 1)}u` : ''; if (e.textContent !== t) e.textContent = t; }
}
addEventListener('marketlive', () => { if (T.tab === 'pair') { try { drawPairLead(); } catch (e) { console.warn('pair lead', e); } } });
addEventListener('macrobias', () => { if (T.tab === 'pair') { try { drawPairLead(); } catch (e) { console.warn('pair lead', e); } } });
addEventListener('sheetheld', () => { if (T.tab === 'options') { try { T.optDrawLead?.(); } catch (e) { console.warn('options lead', e); } } });
addEventListener('qlikeday', () => { if (T.tab === 'pair') { try { drawPairLead(); } catch (e) { console.warn('pair lead', e); } } });
// the pinned strip repeats the tiles, so it comes in only when they have scrolled away
function watchPairLead(root) {
  T.pairPin?.disconnect?.(); T.pairPin = null;
  const lead = root.querySelector('[data-pl-lead]'), pin = root.querySelector('[data-lv-pstrip]'); if (!lead || !pin) return;
  if (typeof IntersectionObserver !== 'function') { pin.classList.add('on'); return; }
  T.pairPin = new IntersectionObserver(es => { const e = es.at(-1); pin.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0); }, { rootMargin: '-120px 0px 0px 0px' });
  T.pairPin.observe(lead);
}
const callChipHtml = c => (c.call ? globalThis.callOfRecord?.callChip?.(c) ?? '' : rateChipC(c));
// The reference cards are found by id (tt-p-<key>), and the Pair page and the Deep dive can both hold one: a card left in the hidden tab took the loader's answer and the
// visible one stayed on "Loading rates…" for ever (found by the second walk, 2026-12-28, after the Pair page gained its own rates and options cards). The tab being
// drawn takes the ids: any left in the other tab are released first.
const releaseCardIds = other => el(other)?.querySelectorAll('[id^="tt-p-"]').forEach(x => x.removeAttribute('id'));
async function renderPair() {
  const root = el('pair'); if (!root) return;
  await ready();
  releaseCardIds('deep');
  const list = pairList();
  if (!T.pair || !list.includes(T.pair)) T.pair = (location.hash.match(/pair=([A-Z0-9]+)/i)?.[1] ?? '').toUpperCase() || Object.entries(D.cards ?? {}).sort((a, b) => (b[1].size ?? 0) - (a[1].size ?? 0))[0]?.[0] || 'EURUSD';
  // the address names the market as soon as the page shows one (2026-12-29: the Pair pill opened a market while the address still named the last tab)
  if (T.tab === 'pair' && !/pair=/.test(location.hash)) { try { history.replaceState(null, '', pairHash(T.pair)); } catch { /* a sandboxed frame */ } }
  const n = T.pair, c = D.cards?.[n], legs = PV.legsOf(n), deep = deepOn();
  // the picker's shortcuts: the kept bias system's strongest calls (validated rules first, then by its score); there is no size to order by
  const top = (globalThis.callOfRecord?.rankCards(D.cards ?? {}) ?? []).filter(([, x]) => (DIR[x.rating] ?? 0) !== 0).slice(0, 8);
  T.pairChart?.destroy?.(); T.pairChart = null;
  try { T.pairEngine?.destroy?.(); } catch { /* it had already gone */ } T.pairEngine = null; if (T.pairPrinted?.n !== n) T.pairPrinted = null;
  root.innerHTML = `<div class="pl-pick">${pickHtml(list, n, top)}${favEnabled() && FAV.count ? FAVV.toolsHtml(FAV) : ''}</div>
<div data-lv-pstrip="${h(n)}"></div>
<div class="card glow"><div class="pl-head"><h2>${h(nice(n))}</h2><span class="chip">${h(GROUPS[groupOf(n)] ?? '')}</span><span class="chip">${h(n)}</span><span data-pp-linked></span>${legs?.[0] ? `<span class="chip pur" data-ccy="${legs[0]}" style="cursor:pointer">${FLAG[legs[0]] ?? ''} ${legs[0]}</span><span class="chip pur" data-ccy="${legs[1]}" style="cursor:pointer">${FLAG[legs[1]] ?? ''} ${legs[1]}</span>` : ''}</div><div id="tt-p-tvmsg" class="muted" style="font-size:12px"></div>
<div data-pair-story="${h(n)}" data-pst-name="${h(nice(n))}" data-pst-legs="${h((legs ?? []).join(','))}"><p class="muted" style="margin:0 0 12px">Reading what is moving ${h(nice(n))}…</p></div>
${legs?.length === 2 && legs.every(c => /^(USD|EUR|GBP|JPY|CAD|AUD|NZD|CHF)$/.test(c)) ? `<div class="sfc" data-surface="panel.pair.economy"><div data-pair-economy="${h(n)}"><p class="muted" style="margin:12px 0 0">The two economies side by side: still loading…</p></div></div>` : ''}
<div data-pl-lead="${h(n)}"></div>
<div class="pp-stage"><div class="pp-col"><div class="sfc" data-surface="panel.pair.sheet"><div class="ms" data-ms-sheet="${h(n)}"><p class="muted" style="margin:0">Loading the morning sheet…</p></div></div>
${memFold({ id: 'pair.odds', title: 'What usually happens from here, and days like today', preview: 'past odds: how far, never which way', attrs: 'style="margin-top:12px"', body: `<div class="sfc" data-surface="panel.pair.fromhere"><div data-from-here="${h(n)}"><p class="muted" style="margin:12px 0 0">Gathering what usually happens from here…</p></div></div>
<div class="sfc" data-surface="panel.pair.dayslike"><div data-days-like="${h(n)}"><p class="muted" style="margin:12px 0 0">Counting the days that began like today…</p></div></div>` })}</div>
<div class="pp-col"><div class="tfp-host" id="tt-tf"></div><div class="tt-chart" id="tt-lc"></div><p class="tt-note" id="tt-lc-note" role="status"></p><p data-linerec="${h(n)}"></p>
<div class="lv" data-lv-asset="${h(n)}" data-lv-full data-lv-rest></div><div class="lv" data-sr-asset="${h(n)}"></div>
<div class="pl-row" data-pl-row></div>
${globalThis.deskSurfaceOn?.('tab.river') === false ? '' : `<p class="tt-note" style="margin:8px 0 0"><a href="#river" data-pp-go="river">How far days like this one went from 07:00: the River ›</a></p>`}
${memFold({ id: 'pair.events', title: 'Due and just printed', body: `${c ? impactLineHtml(D.impact?.[n], { full: true }) : ''}<div data-pl-events></div><div class="sfc" data-surface="panel.pair.surprises"><div id="tt-p-sp" style="margin-top:10px" hidden></div></div><p class="tt-note" style="margin:8px 0 0"><a href="#cal" data-pp-go="cal">The whole calendar ›</a></p>`, attrs: 'style="margin-top:12px"' })}
${memFold({ id: 'pair.sotoday', title: 'Today in one line', preview: leansOn() ? 'the lean, the range used, the next levels and the next release, as chips' : 'the range used, the next levels and the next release, as chips', cls: 'mf-small', body: '<div data-pp-plan></div>' })}
${memFold({ id: 'pair.engine', title: 'Level engine', preview: `the chance of any price on ${h(nice(n))} today or this week, and which of two prices comes first · how far, never which way`, cls: 'mf-small', body: '<div class="sfc" data-surface="panel.insight.reach"><div class="in-panel" data-pp-engine><p class="muted" style="margin:0">Opening the Level engine…</p></div></div>' })}
${memFold({ id: 'pair.headline', title: 'Latest headline', preview: 'what the news reader made of the newest headline on this market: a reading of the words, not what price has done', cls: 'mf-small', body: '<div class="pl-news" data-pl-news></div><p class="tt-note" style="margin:6px 0 0">The reading of a headline has been right about as often as chance. Every headline, with its time, is on the News tab.</p>' })}
${memFold({ id: 'pair.chartnote', title: 'About the chart', preview: 'which forecast lines these are, and the candle sizes', cls: 'mf-small', body: `<p class="tt-note" style="margin:0">Chart: candles in the size you pick (5m to 1d; the choice is remembered) and today's forecast lines, each tagged with its date. They are the QLIKE lines: the open, and how far the day's high and low usually reach from it (p50, p75, p90), each line from the method that scored best for that line. They are hung on the 00:00 London open and held all day, and they are the same prices as the Morning sheet beside the chart and the Chart tab. A market the QLIKE lines do not cover keeps the desk card's own lines, and the note under the chart says so${c?.call ? '. The site\'s calls carry a side and no entry, stop or size, so none is drawn' : '; with "Levels &amp; trade plan" open, also the entry zone and the invalidation where the plan names them'}.</p>` })}
${c ? pairCallFold(n, c) : '<div class="muted" style="margin-top:10px">There is no card for this market today.</div>'}</div></div>
${PP.handoffHtml(PP.handoffs({ inst: n, name: nice(n), legs: legs ?? [] }))}</div>
${deep ? `<div class="tt-own" style="margin-top:14px">${PAIR_LEAD.map(k => memFold({ id: `pair.sum.${k}`, title: k === 'rates' ? 'Rates and the rate gap' : 'Options, positioning and lines', preview: k === 'rates' ? 'what is priced on each side and the 2-year gap against price; the same card is in the Deep dive' : 'where the option book sits; a lens on positioning, never a signal; the same card is in the Deep dive and on Options', body: deepCardsHtml([k]) + (k === 'opt' ? '<div data-volsay></div>' : '') })).join('')}</div>` : ''}${c ? pairDrivesFold(n) : ''}
${memFold({ id: 'pair.deepread', title: 'Deep read · Desk version', preview: 'a written read of this market on request; each press is a paid call of about a cent', body: AAV.boxHtml(n) })}
${deep ? memFold({ id: 'pair.more', title: `More on ${h(nice(n))}`, preview: 'the Deep dive sections, Chart, River and Options on this market', body: deepLinksHtml(n) + (favEnabled() && !FAV.count ? `<div class="card" style="margin-top:10px">${FAVV.toolsHtml(FAV)}</div>` : '') }) : `<div class="tt-grid2" style="margin-top:14px">${deepCardsHtml(PAIR_ORDER)}</div>`}`;
  const mine = () => T.pair === n;
  const wirePick = () => {
    root.querySelector('#tt-sel').onchange = e => openPair(e.target.value);
    root.querySelectorAll('.tt-pick [data-p]').forEach(b => (b.onclick = () => openPair(b.dataset.p)));
  };
  wirePick();
  try { drawPairLead(); watchPairLead(root); } catch (e) { console.warn('pair lead', e); }
  root.querySelector('[data-pl-lead]').onclick = e => { const g = e.target.closest?.('[data-pl-goto]'); if (!g) return; e.preventDefault(); const d = root.querySelector(`[data-mf="${g.dataset.plGoto}"]`); if (d) { d.open = true; d.scrollIntoView({ block: 'center', behavior: 'smooth' }); } };
  root.querySelectorAll('[data-pl-tab]').forEach(b => (b.onclick = () => document.querySelector(`#tabs [data-t="${b.dataset.plTab}"]`)?.click()));
  // the hand-offs (why, evidence, due, were the lines right) and the linked-market chip (approved change 5: the header says which market is linked)
  root.querySelectorAll('[data-pp-go]').forEach(b => (b.onclick = e => { e.preventDefault(); pairGo(n, b.dataset.ppGo); }));
  root.querySelector('.pl-head').addEventListener('click', e => { if (!e.target.closest?.('[data-pp-link]')) return; const s = globalThis.deskSelection; if (!s) return; const on = !s.linked(); s.setLinked(on, 'ui'); if (on) s.set({ inst: n }, 'ui'); paintPairLinked(root, n); });
  // the Level engine (moved here from Insight, 2026-12-30): mounted on this market the first time its fold is open
  const engineFold = root.querySelector('[data-mf="pair.engine"]');
  const mountEngine = () => {
    const host = root.querySelector('[data-pp-engine]'); if (!host || host.dataset.on || !engineFold?.open) return; host.dataset.on = '1';
    if (!document.getElementById('inCss')) { const l = document.createElement('link'); l.id = 'inCss'; l.rel = 'stylesheet'; l.href = 'js/terminal/insight.css'; document.head.appendChild(l); }
    window.deskLevelWant = { ...(window.deskLevelWant ?? {}), inst: n };
    import('./levelEngineView.js').then(m => { if (!mine() || !host.isConnected) return; T.pairEngine = m.mountLevelEngine(host, { win: window, fetchJson: getJson });
      // a market the engine holds no forecast for opens on another one: say so, never leave another market's chances under this page's name
      let k = 0; const chk = setInterval(() => { const v = host.querySelector('#le-sym')?.value; if (v || ++k > 40) clearInterval(chk); if (v && v !== n && host.isConnected) host.insertAdjacentHTML('afterbegin', `<p class="in-cap gold">The Level engine holds no forecast for ${h(nice(n))}, so it opened on ${h(nice(v))}. Pick a market in its box.</p>`); }, 500); }).catch(e => { host.innerHTML = `<p class="muted" style="margin:0">The Level engine did not load (${h(e?.message ?? e)}).</p>`; });
  };
  // a REACH command or the Insight pointer asked for the engine: its fold opens and comes into view
  const wanted = !!window.deskLevelWant; if (wanted && engineFold) engineFold.open = true;
  engineFold?.addEventListener('toggle', mountEngine); mountEngine();
  if (wanted) setTimeout(() => { if (mine()) engineFold?.scrollIntoView({ block: 'center' }); window.deskLevelWant = null; }, 1500);
  globalThis.openPairEngine = () => { const d = el('pair')?.querySelector('[data-mf="pair.engine"]'); if (!d) return false; d.open = true; d.scrollIntoView({ block: 'center' }); return true; };
  // the two cards folded to a line each (the cards themselves are in the Deep dive): the closed line takes the card's own headline sentence once it has loaded
  for (const [k, sel] of [['rates', '[data-rg-say], .rg-say, p b'], ['opt', 'p']]) { let tries = 0; const t = setInterval(() => { if (!mine()) return clearInterval(t); const card = el(`tt-p-${k}`), x = card?.querySelector(sel), txt = x?.textContent?.trim(); if (!mine() || ++tries > 60) return clearInterval(t); if (txt && txt.length > 20 && !/^Loading/.test(txt)) { clearInterval(t); setPreview(`pair.sum.${k}`, h(globalThis.clipWords?.(txt, 190) ?? txt.slice(0, 190)), root); } }, 700); }
  // what options charge against what the pair has been making: the one useful line of the Deep dive's carry card, beside the options it is about
  if (legs?.[0]) Promise.all([J('/api/carry-vol'), J('/api/options-skew')]).then(([cv, sk]) => { const b = mine() && root.querySelector('[data-volsay]'); if (b) b.innerHTML = carryVolSay(sk?.ok ? PV.rowFor(sk.rows, n) : null, cv?.ok ? PV.rowFor(cv.rows, n) : null); });
  J('/api/global-read').then(g => { if (g?.cards) { PAIR_GR.cards = g.cards; if (mine()) drawPairLead(); } });   /* the Rates card reads the same answer */
  root.querySelectorAll('[data-deep]').forEach(b => (b.onclick = () => openDeep(n, b.dataset.deep)));
  // a star, the Favourites pill, or a STAR / UNSTAR / FAV command repaints only the market row and the tools line (not the chart and the cards)
  const repaintPick = () => {
    const row = root.querySelector('.tt-pick'); if (!row) return;
    row.outerHTML = pickHtml(list, n, top); wirePick(); drawPairLead();
    if (FAV.count && !root.querySelector('.pl-pick .fav-tools')) { const was = root.querySelector('.fav-tools'); if (was) { const c = was.closest('.card'); root.querySelector('.pl-pick')?.append(was); if (c && !c.querySelector('*')) c.remove(); } }
    const sm = root.querySelector('.fav-tools summary span'); if (sm) sm.textContent = FAV.count ? `${FAV.count} starred` : 'none yet';
    for (const b of root.querySelectorAll('.fav-tools [data-fav-act="copy"], .fav-tools [data-fav-act="clear"]')) b.disabled = !FAV.count;
  };
  FAVV.wireFavourites(root, FAV, { repaint: repaintPick });
  window.deskFavouritesRefresh = () => { if (T.pair === n && el('pair')) repaintPick(); };
  const tv = el('tt-p-tv');
  if (tv) tv.onclick = async () => {
    // the morning card as written (desk-run.html exports the whole book); description, not the scored test (prereg H1)
    const txt = pineForCard(n, c, { date: D.run?.date ?? '' }), o = oandaOf(n), msg = el('tt-p-tvmsg');
    let ok = false; try { await navigator.clipboard.writeText(txt); ok = true; } catch { /* clipboard blocked: download the file instead */ }
    if (!ok) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = `desk-${n}-${D.run?.date ?? 'today'}.pine`; document.body.appendChild(a); a.click(); a.remove(); }
    if (msg) msg.innerHTML = `${ok ? 'Pine script copied.' : 'The clipboard is blocked here, so the script was downloaded as a .pine file.'} In TradingView: Pine Editor → new indicator → paste → Save → Add to chart${o ? `, on OANDA:${h(o.replace('_', ''))}` : ''}. Today only; description, not the scored test.`;
  };
  wire(root);
  AAV.mount(root.querySelector('[data-aa]')).catch(e => console.warn('analyse', e));
  pairChart(n, c);
  // an option price in the commentary gets the site's level now beside it, once the core option book is in
  J('/api/core/oi').then(core => { if (setOptionBook(core, OPV.idOf)) { fillOptionQuotes(document); if (mine()) drawPairLead(); globalThis.liveLayer?.patch?.(); } });
  if (!deep) loadCards(n, c, legs, PAIR_ORDER);
  else loadCards(n, c, legs, PAIR_LEAD);   // what is priced and where the option levels sit stay on the page; the other reference cards are one click away
  const fold = el('tt-p-call'); if (fold) fold.querySelector('summary')?.addEventListener('click', () => lsSet(PAIR_CALL_LS, fold.open ? 'shut' : 'open'));   /* the reader's own click only: a fold drawn open because the market has a call is not a choice */
  // the last 24 h of high-impact surprises for this market's own currencies (js/terminal/surpriseRollup.js); no print, no card
  getJson('/api/release-surprises?n=300').then(r => {
    const b = mine() && el('tt-p-sp'); if (!b || !r?.ok || !legs) return;
    const html = pairStripHtml(r.log, Date.now(), legs);
    // nothing printed: say so in one line, so an empty place is not taken for a panel that failed
    if (html && /No high-impact print/.test(html)) { b.className = 'muted'; b.style.cssText = 'margin:10px 2px 0;font-size:12px'; b.textContent = `Just printed: no high-impact release for ${legs.filter(Boolean).join(' or ')} in the last 24 hours.`; b.hidden = false; T.pairPrinted = { n, any: false }; }
    if (html && !/No high-impact print/.test(html)) { b.innerHTML = `<div class="ch"><span class="lbl">Just printed: surprises since the last close</span><span class="r muted">${legs.filter(Boolean).join(' / ')} · high-impact prints only</span></div>${html}`; b.hidden = false; T.pairPrinted = { n, any: true }; }
    drawPairLead();
  }).catch(() => {});
}
async function pairChart(n, c) {
  const box = el('tt-lc'); if (!box) return;
  if (!window.LightweightCharts) { box.innerHTML = '<p class="muted" style="padding:12px">The chart library did not load.</p>'; return; }
  T.pairTf?.stop(); T.pairShade?.stop();
  let v = null, shade = null, lastBar = null, nowTf = null, barSec = 0, redraw = null, lineKey = '';
  // the lines are today's QLIKE lines (pairCard): they arrive with the board and the 00:00 open, so the chart draws them again when either changes
  const lineSig = () => { const q = pairCard(n, c); return `${q.qlike}|${q.card?.levels?.open ?? ''}|${q.card?.levels?.date ?? ''}`; };
  const onLines = () => { if (T.pair !== n || !el('tt-lc') || (v && T.pairChart !== v)) { removeEventListener('qlikeday', onLines); return; } const k = lineSig(); if (redraw && k !== lineKey) redraw(); };
  addEventListener('qlikeday', onLines);
  // the strip's live price is newer than the last bar the chart loaded: between bar reloads the last candle follows it, so the chart's price tag and the strip agree
  const follow = () => {
    if (T.pair !== n || !el('tt-lc') || !v || T.pairChart !== v) { removeEventListener('marketlive', follow); return; }
    const m = globalThis.liveLayer?.move?.(n), at = Date.parse(globalThis.liveLayer?.at?.() ?? '') / 1000, p = m?.last;
    if (!(p > 0) || !lastBar || !(at >= lastBar.time) || at >= lastBar.time + barSec || Math.abs(p / lastBar.close - 1) > 0.02) return;   // a price from another candle is never drawn into this one
    lastBar = { ...lastBar, close: p, high: Math.max(lastBar.high, p), low: Math.min(lastBar.low, p) };
    try { v.series.update(lastBar); } catch { /* the chart has gone */ }
    onLines();
  };
  addEventListener('marketlive', follow);
  // the candle size is the pills' (js/terminal/timeframePills.js); the chart is built from the first bars it gets, then only re-fed
  const build = b => {
    const dp = b[0].close >= 1000 ? 1 : b[0].close >= 100 ? 2 : b[0].close >= 10 ? 3 : 5;
    // Lightweight-Charts parses colours itself and throws on a CSS var(): read the live theme values instead (the same way the other desk charts do)
    const tc = k => (typeof themeColor === 'function' ? themeColor(k) : getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim());
    const up = tc('up'), dn = tc('dn'), grid = `rgba(${tc('line2rgb')},.35)`;
    v = createLevelChart(box, { height: 430, priceDigits: dp, quietAxis: true, chartOptions: { layout: { background: { color: tc('bg1') }, textColor: tc('tx2'), fontFamily: 'JetBrains Mono' }, grid: { vertLines: { color: grid }, horzLines: { color: grid } }, rightPriceScale: { borderColor: tc('line2') }, timeScale: { borderColor: tc('line2'), timeVisible: true } },
      candleColors: { upColor: up, downColor: dn, wickUpColor: up, wickDownColor: dn } });
    T.pairChart = v;
    v.setCandles(b); shade?.attach(v.chart, v.series);
    // 2026-12-30 (owner): the lines are today's QLIKE lines, dated on every tag, the same copy as the Morning sheet and the Chart tab. A market they do not cover keeps the desk
    // card's lines: an earlier run's are drawn faint with their date, and today's own open beside them. Worked out at each drawing, so a page left open over midnight changes too.
    const lineCard = () => pairCard(n, c);
    const dayLines = () => {
      const q = lineCard(), L = q.card?.levels, old = q.qlike ? null : globalThis.deskOldLines?.(c, n) ?? null, w = q.qlike ? `${lineDay(L.date)} ` : old ? `${old.day} ` : '', lv = [], k = (a, b) => (old ? b : a);
      if (L) { lv.push({ price: L.open, kind: k('daily_open', 'vbIdle'), label: `${w}open` }); for (const q of ['p50', 'p75', 'p90']) { lv.push({ price: L.up?.[q], kind: k('pdl', 'vbIdle'), label: plainLines(`${w}high ${q}`) }); lv.push({ price: L.down?.[q], kind: k('pdh', 'vbIdle'), label: plainLines(`${w}low ${q}`) }); } }
      const o = old ? globalThis.liveLayer?.move?.(n)?.open : null; if (Number.isFinite(o)) lv.push({ price: o, kind: 'daily_open', label: 'today\'s open' });
      return lv;
    };
    const inRange = x => { const L = lineCard().card?.levels; return !L?.down?.p90 || (x > L.down.p90 * 0.97 && x < L.up.p90 * 1.03); };
    // the plan's entry and invalidation are the trade layer: on the chart only while "Levels & trade plan" is open (js/terminal/biasLead.js)
    const tl = [], pl = CT.planLevels(c, b.at(-1)?.close), z = (pl.zone ?? []).filter(inRange);   // one rule for the card and the chart (cardTidy.js)
    if (z.length) { tl.push({ price: Math.min(...z), kind: 'zone', label: 'entry' }); if (z.length > 1) tl.push({ price: Math.max(...z), kind: 'zone', label: 'entry' }); }
    const inv = pl.invalid; if (Number.isFinite(inv) && inRange(inv)) tl.push({ price: inv, kind: 'resistance', label: 'invalid' });
    let extra = [], sig = '';
    const all = () => [...dayLines(), ...(globalThis.biasLead?.isOpen() ? tl : []), ...extra].filter(x => Number.isFinite(x.price));
    // a squeezed scale (4h, 1d, a zoom out) stacked seven tags on one spot: lines closer than a label's height are one tag, and the note names what is off the scale
    const scale = () => { try { const ht = 430 - (v.chart.timeScale().height?.() ?? 26), hi = v.series.coordinateToPrice(0), lo = v.series.coordinateToPrice(ht); return Number.isFinite(hi) && Number.isFinite(lo) && hi > lo ? { lo, hi, perPx: (hi - lo) / ht } : null; } catch { return null; } };
    const draw = () => {
      const s = scale(), tol = (s?.perPx ?? 0) * 15, xs = all(), groups = [];
      for (const x of xs.slice().sort((a, b) => b.price - a.price)) { const g = groups.at(-1); if (g && Math.abs(g[0].price - x.price) <= tol) g.push(x); else groups.push([x]); }
      v.setLevels(groups.map(g => ({ ...g[0], label: g.length <= 2 ? g.map(x => x.label).join(' · ') : `${g[0].label} to ${g.at(-1).label} · ${g.length} lines` })));
      sig = `${tol}`; lineKey = lineSig(); note(); return v;
    };
    const note = () => {
      const box2 = el('tt-lc-note'), s = scale(); if (!box2 || T.pairChart !== v) return;
      const names = all().filter(x => !/^ST fair/.test(x.label ?? '')).map(x => ({ price: x.price, title: x.label })), out = [s ? outOfView(names, s.lo, s.hi, lastBar?.close) : ''];
      const q = lineCard(), old = q.qlike ? null : globalThis.deskOldLines?.(c, n); out.push(q.qlike ? `Forecast lines: the QLIKE lines for ${lineDay(q.card.levels.date)}, hung on the 00:00 London open and held all day; the same prices as the Morning sheet and the Chart tab.` : linesNote(q, { market: nice(n), fallback: !!q.card?.levels })); if (old) out.push(old.note);
      if (nowTf === '4h' || nowTf === '1d') out.push(old ? 'The lines are one day\'s only: on this candle size they mean nothing for the candles before it.' : 'The lines are today\'s only: on this candle size they mean something for the last candle, not the ones before it.');
      if (extra.length) out.push('"ST fair" is the short-term fair value model\'s price (Deep dive, Rates and value). It has done no better than chance and is not one of the day\'s levels.');
      const t = out.filter(Boolean).join(' '); if (box2.textContent !== t) box2.textContent = t;
    };
    draw().fit(); redraw = draw;
    let zt = 0; try { v.chart.timeScale().subscribeVisibleLogicalRangeChange(() => { clearTimeout(zt); zt = setTimeout(() => { if (T.pairChart !== v) return; const p = (scale()?.perPx ?? 0) * 15, was = Number(sig); if (p > 0 && (!was || p / was > 1.33 || was / p > 1.33)) draw(); else note(); }, 180); }); } catch { /* an older library build */ }
    setTimeout(() => { if (T.pairChart === v) draw(); }, 500);
    const onFold = () => { if (T.pairChart !== v) { removeEventListener('tradefold', onFold); return; } draw(); };
    addEventListener('tradefold', onFold);
    // the short-term fair value as a line (description only: its label carries the verdict word)
    if (PV.isFx(n)) J('/api/fx-fair-value').then(d => { const f = FVV.fairLevel(d, n), lastC = b.at(-1)?.close; if (f && T.pairChart === v && lastC && Math.abs(f.price / lastC - 1) < 0.03) { extra = [f]; draw(); } });
  };
  T.pairTf = mountTfBar(el('tt-tf'), { family: 'pair', inst: n, days: { '1h': 8 }, fetchJson: getJson,
    apply: (raw, { fit, tf }) => { if (T.pair !== n || !el('tt-lc')) { T.pairTf?.stop(); return; } nowTf = tf; barSec = { '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400 }[tf] ?? 3600; const rl = raw.at(-1); lastBar = rl ? { time: rl.time, open: +rl.open, high: +rl.high, low: +rl.low, close: +rl.close } : null; const b = shade ? shade.bars(raw, tf) : raw; if (!v) { build(b); shade?.bars(raw, tf); return; } v.setCandles(b); shade?.bars(raw, tf); if (fit) v.fit(); follow(); },
    onError: msg => { if (!v && el('tt-lc')) box.innerHTML = `<p class="muted" style="padding:12px">${h(msg)}</p>`; } });
  shade = T.pairShade = mountShade(el('tt-tf'), { inst: n, fetchJson: getJson });   // the signal / noise background, off until switched on
}
// ── DEEP DIVE (preview tab.deep): the Pair page's reference cards, one section at a time ──
const DEEP_LS = 'desk.deep.section.v1';
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };
function openDeep(inst, section, { replace = false, fromHistory = false } = {}) {
  if (!deepOn()) { openPair(inst ?? T.pair); return; }   // the tab is off for this login: land on the Pair page, which still carries every card
  if (inst) T.pair = String(inst).toUpperCase();
  const sec = sectionOf(section) ?? sectionOf(T.deepSection) ?? sectionOf(lsGet(DEEP_LS)) ?? DEEP_SECTIONS[0];
  T.deepSection = sec.key; lsSet(DEEP_LS, sec.key);
  if (T.tab !== 'deep') T.deepFrom = T.tab ?? null;
  const want = deepHash(T.pair, sec.key), act = historyAction({ want, current: location.hash, replace, fromHistory });
  try { if (act === 'push') history.pushState(null, '', want); else if (act === 'replace') history.replaceState(null, '', want); } catch { /* a sandboxed frame */ }
  if (fromHistory) { try { const s = globalThis.deskSelection; if (s?.linked?.() && s.get?.().inst !== T.pair) s.set({ inst: T.pair }, 'ui'); } catch { /* no shared selection on this page */ } }
  const b = document.querySelector('#tabs [data-t="deep"]');
  if (b && b.getAttribute('aria-selected') !== 'true') b.click(); else renderDeep();
  window.scrollTo?.({ top: 0 });
}
async function renderDeep() {
  const root = el('deep'); if (!root) return;
  await ready();
  const list = pairList(), hashed = parseDeepHash(location.hash);
  if (hashed?.inst && list.includes(hashed.inst)) T.pair = hashed.inst;
  else if (!T.pair || !list.includes(T.pair)) T.pair = Object.entries(D.cards ?? {}).sort((a, b) => (b[1].size ?? 0) - (a[1].size ?? 0))[0]?.[0] || 'EURUSD';
  const sec = sectionOf(hashed?.section) ?? sectionOf(T.deepSection) ?? sectionOf(lsGet(DEEP_LS)) ?? DEEP_SECTIONS[0];
  T.deepSection = sec.key;
  if (T.tab === 'deep' && !parseDeepHash(location.hash)) { try { history.replaceState(null, '', deepHash(T.pair, sec.key)); } catch { /* a sandboxed frame */ } }
  const n = T.pair, c = D.cards?.[n], legs = PV.legsOf(n);
  releaseCardIds('pair');
  const opts = Object.entries(GROUPS).map(([g, gl]) => { const xs = list.filter(x => groupOf(x) === g); return xs.length ? `<optgroup label="${h(gl)}">${xs.map(x => `<option value="${x}"${x === n ? ' selected' : ''}>${h(nice(x))}</option>`).join('')}</optgroup>` : ''; }).join('');
  root.innerHTML = `<div class="tt-pick"><label class="lbl" for="dd-sel">Market</label><select id="dd-sel">${opts}</select><button type="button" class="btn" id="dd-pair">&larr; ${h(nice(n))} page</button><span class="muted" style="margin-left:auto">the reference cards for one market, one section at a time or all of them</span></div>
<h2 style="margin:10px 0 8px;font:700 22px var(--sans)">${h(nice(n))} <span class="muted" style="font-weight:500;font-size:15px">deep dive</span></h2>
<div data-deep-digest="${h(n)}" data-dd-name="${h(nice(n))}" data-dd-legs="${h((PV.legsOf(n) ?? []).join(','))}"></div>
<div class="tt-pills" role="tablist" aria-label="Deep dive sections" style="display:flex;flex-wrap:wrap;gap:8px">${[...DEEP_SECTIONS, DEEP_ALL].map(x => `<button type="button" class="btn" role="tab" data-dsec="${x.key}" aria-selected="${x.key === sec.key}" aria-pressed="${x.key === sec.key}">${h(x.label)}</button>`).join('')}</div>
<div class="tt-grid2 tt-own dd-cols" style="margin-top:14px">${deepPageCards(sec.cards)}</div>`;
  root.querySelector('#dd-sel').onchange = e => openDeep(e.target.value, sec.key);
  root.querySelector('#dd-pair').onclick = () => openPair(n);
  root.querySelectorAll('[data-dsec]').forEach(b => (b.onclick = () => openDeep(n, b.dataset.dsec)));
  wire(root);
  loadCards(n, c, legs, sec.cards);
}
addEventListener('marketlive', () => { const sp = el('opt-spot'), v = T.optMkt ? globalThis.liveLayer?.last?.(T.optMkt) : null; if (sp && sp.offsetParent && Number.isFinite(v)) sp.textContent = ORD.px(v); });   // the Options bar's big figure is the live price
addEventListener('marketlive', () => fillOptionQuotes(document));   // the quoted option levels follow the live price
globalThis.openDeepPage = openDeep;
globalThis.deskPairMarket = () => T.pair ?? null;   // the market chosen on Pair / Deep dive: the Chart and River tabs open on it
globalThis.deskDeepInst = () => el('dd-sel')?.value ?? null;
// the access state arrives after the first paint: a Pair page drawn before it must be drawn again if the Deep dive turns out to be on (or off)
addEventListener('deskaccess', () => { if (T.tab === 'pair') renderPair(); else if (T.tab === 'deep' && !deepOn()) openPair(T.pair); else if (/^#deep/.test(location.hash) && deepOn()) fromHash(); });   // a #deep link opened before the access state arrived is followed now
function pairGR(n, g) {
  const box = el('tt-p-gr'); if (!box) return;
  const k = g?.cards?.[n];
  if (!k) { box.innerHTML = `<div class="lbl">Global Read · the pair drill</div><p class="muted">The Global Read covers ${h(Object.keys(g?.cards ?? {}).join(', ') || 'no markets')} today, not ${h(n)}.</p>`; return; }
  const drv = (k.range?.drivers ?? []).map(d => `${h(d.why)} ×${d.mult}`).join(' · ') || 'no conditioner active';
  box.innerHTML = `<div class="ch"><span class="lbl">Global Read · the pair drill</span><span class="r">${stanceChip(k.plan?.stance)}</span></div>
<div style="font-size:13px"><b>${h(londonHours(k.plan?.lines ?? ''))}</b></div>
<div class="tt-tiles"><div class="tt-tile"><div class="lbl">Beyond p75</div><div class="v">${pctTxt(k.range?.pAbove75)}</div><div class="s">25% is a normal day</div></div>${(() => { const ml = globalThis.liveLayer?.move?.(n), ql = pairCard(n, D.cards?.[n]), md = ql.qlike && ql.card?.levels?.medianPct > 0 ? ql.card.levels.medianPct : ml && ml.rangeUsed > 0 && ml.hi > ml.lo && ml.open > 0 ? (ml.hi - ml.lo) / ml.open * 100 / ml.rangeUsed : null; return `<div class="tt-tile" title="The site's one size of day: half of days travel less than this from high to low, half more. Range used is measured against it.${k.range?.hlP50 ? ` The Global Read is scored on its own older range line, ${k.range.hlP50}% for today; that figure is kept for its record only.` : ''}"><div class="lbl">Median day, high to low</div><div class="v">${md ? `${md.toFixed(2)}%` : '–'}</div><div class="s">${md ? 'the size of day used everywhere on the site' : 'needs a live price and today\'s forecast'}</div></div>`; })()}</div>
<div class="muted">${drv}</div>
<p class="tt-note">${h(k.behaviour?.label ?? '')}${k.behaviour?.why ? ` — ${h(k.behaviour.why)}` : ''}${g?.meta?.asOf ? ` · worked out ${h(new Date(g.meta.asOf).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} London` : ''}. The fast-start rule in the text is a rule to watch for; this card does not check it for today.</p>`;
}
function pairRates(n, g) {
  const box = el('tt-p-rates'); if (!box) return;
  const legs = PV.legsOf(n);
  // 2026-12-29: the rows are named for what they are (the bare word "real" stood for the 10-year TIPS yield here and for "10y minus inflation" on the Chain),
  // and "20d" is 20 trading sessions to the last print with its start date (the site's one 20-day change for yields; /api/rates change20dFrom).
  if (!legs?.[0]) { const R = D.rates?.now ?? {}, ch = D.rates?.change20d ?? {}, fr = D.rates?.change20dFrom ?? {};
    const NM = { us2y: ['US 2y', 'US 2-year Treasury yield'], us10y: ['US 10y', 'US 10-year Treasury yield'], real: ['TIPS real yield, 10y', 'The 10-year TIPS yield (the market-traded real yield, FRED DFII10). Not the same figure as "10y minus inflation" on the Chain and the currency cards, which is the 10-year yield less the latest CPI.'] };
    box.innerHTML = `<div class="lbl">Rates</div><p class="muted">${h(nice(n))} has no currency pair of rates. The US curve it trades against:</p><div class="tt-kv">${['us2y', 'us10y', 'real'].filter(k => R[k]).map(k => `<b title="${h(NM[k][1])}">${h(NM[k][0])}${R[k].date ? ` <span class="muted" style="font-weight:400">${h(dMon(R[k].date))}</span>` : ''}</b><span class="mono" title="${h(`last print ${R[k].date ?? ''}${ch[k] != null ? `; change over 20 trading sessions${fr[k] ? ` (from ${fr[k]})` : ''}` : ''}`)}">${R[k].value}% ${ch[k] != null ? `<span class="${dirCls(ch[k])}">${sg(ch[k], 0)}bp / 20 sessions</span>` : ''}</span>`).join('')}</div>`; return; }
  const gap = PV.rateGap(n, { rd: D.rd, ry: D.ry, policy: D.pr?.rates }), [a, b] = legs, ca = g?.currencies?.[a]?.state, cb = g?.currencies?.[b]?.state;
  // the page's bundle can carry a rate-diff answer from before the server had built it ("No rate differential data yet"): ask once more
  if (!D.rd?.ok && !T.rdRetry) { T.rdRetry = true; J('/api/rate-diff').then(r => { if (r?.ok) { D.rd = r; if (T.pair === n) pairRates(n, g); } }); }
  // 2026-12-22: the "Short leg" and "Short-leg gap z" rows (the rate-diff engine's monthly short rates: a US 2-YEAR against overnight or 3-month rates elsewhere)
  // are replaced on this card by the like-for-like 2-year gap for the pair, on a date both legs hold, with its 1/5/20-day change (core dataset rates-read,
  // js/terminal/ratesReadView.js). /api/rate-diff itself and the engines that read it are unchanged.
  const RRV = globalThis.ratesRead;
  if (RRV && !RRV.data() && !T.rrRetry) { T.rrRetry = true; RRV.get().then(() => { if (T.pair === n) pairRates(n, g); }); }
  // a blank says why (review 2026-11-27: REAL 10Y, 10Y and USD 2Y z showed "–"): the feed did not load, or it has no row for a leg
  const miss = (m, k, word) => { if (!m?.ok) return 'not loaded'; const L = [a, b].filter(x => m.byCcy?.[x]?.[k] == null); return L.length ? `no ${L.join('/')} ${word}` : '–'; };
  const row = (l, v, unit = 'pp', title = '', why = '–') => `<b title="${h(title)}">${l}</b><span class="mono ${dirCls(v)}">${v == null ? `<span class="muted" style="font-family:var(--sans)">${h(why)}</span>` : `${sg(v)}${unit}`}</span>`;
  // 2026-12-29: the 10-year row was the MONTHLY average (/api/real-yield, 1.67pp) with no date, while the text above quoted the daily gap; JPY and the rest had no row
  // at all. It is now the daily same-day gap the World, Macro and Currencies pages read (/api/global-yields), in basis points like the 2-year row, with its date.
  const g10 = T.gy?.ok ? gap10For(T.gy.rows, a, b) : null, cpiMon = [a, b].map(x => D.ry?.byCcy?.[x]?.latestDate).filter(Boolean).sort()[0];
  const row10 = `<b data-rg10l="${h(n)}" title="10-year government yields, ${h(a)} minus ${h(b)}, on the newest day both sides published (/api/core/rate-gap, from the series of /api/global-yields)">10-year gap${g10?.ok && g10.date ? `, as of ${h(dMon(g10.date))}` : ''}</b><span class="mono" data-rg10="${h(n)}">${g10?.ok ? `${sg(g10.bp, 1)} bp` : `<span class="muted" style="font-family:var(--sans)">${h(g10 ? `no daily ${g10.miss.join('/')} 10-year yield on this site` : 'not loaded')}</span>`}</span>`;
  const zs = ca?.spreadZ != null || cb?.spreadZ != null;
  box.innerHTML = `<div class="lbl">Rates · ${a} minus ${b}</div>
<div class="tt-kv" style="margin-top:8px">${row('Policy', gap.policy, 'pp', 'policy rates from each bank (/api/policy-rates)')}${RRV?.pairRowsHtml?.(RRV.data(), a, b) ?? '<b>2-year gap</b><span class="muted">not loaded</span>'}${row10}${row(`10-year minus inflation${gap.real != null && cpiMon ? `, ${h(new Date(`${cpiMon}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }))} (monthly)` : ''}`, gap.real, 'pp', '10Y yield minus CPI y/y, monthly (/api/real-yield): backward-looking, not the TIPS / index-linked real yield', miss(D.ry, 'latestReal', '10Y minus CPI in the feed (it covers USD, EUR and CHF)'))}${zs ? `<b title="In standard deviations of its own past (z). The LEVEL of each currency's short-rate gap to the US against its own past levels (Global Read, monthly series for some legs). The z on the row above is for the CHANGE.">The gap against its own past</b><span class="mono">${a} ${a === 'USD' ? 'is the base' : sg(ca?.spreadZ)} · ${b} ${b === 'USD' ? 'is the base' : sg(cb?.spreadZ)}</span>` : ''}</div>
<div class="tt-kv" style="margin-top:10px">${[a, b].map(x => `<b>${x}</b><span>${pol(x) ? `policy ${typeof polTxt === 'function' ? polTxt(x) : pct(pol(x).rate)}` : ''}${D.sc?.cbSentiment?.[x] ? ` · <span title="tone score ${h(D.sc.cbSentiment[x].score)}">its statements lean ${({ hawkish: 'towards higher rates', dovish: 'towards lower rates' })[D.sc.cbSentiment[x].regime.toLowerCase()] ?? h(D.sc.cbSentiment[x].regime.toLowerCase())}</span>` : ''}${D.ry?.byCcy?.[x]?.latestReal != null ? ` · <span title="the 10-year yield less CPI year on year, monthly: not the TIPS real yield">10y minus inflation ${D.ry.byCcy[x].latestReal}%</span>` : ''}</span>`).join('')}</div>
${(t => (t ? `<p style="margin:10px 0 0;font-size:13.5px">${h(t)}</p>` : ''))(sinceSay(RRV?.data?.(), n))}
<div class="rg-two" data-rglegs="${h(n)}"></div>
${T.tab === 'deep' ? memFold({ id: 'deep.rategap', cls: 'mf-small', title: 'The gap against price', preview: 'the chart on this market\'s own page', body: `<div class="sfc" data-surface="panel.pair.rategap"><div class="rg" data-rg="${h(n)}"></div></div>` }) : `<div class="sfc" data-surface="panel.pair.rategap"><div class="rg" data-rg="${h(n)}"></div></div>`}
${memFold({ id: 'pair.ratesnote', cls: 'mf-small', title: 'How to read the rates', preview: 'context: rate gaps were tested here as a guide to direction and did not work', body: `<p class="tt-note" style="margin:0">Two different z figures: on the change row, z compares that change with the gap's own usual change over the same number of days (which is not zero, so a small rise can carry a small minus z)${zs ? '; on the level row it compares where the gap stands with its own past levels' : ''}. ${a === 'EUR' || b === 'EUR' ? 'The euro 2-year is the ECB\'s curve of AAA euro-area bonds; the 10-year is the German Bund. ' : ''}${a === 'USD' || b === 'USD' ? fedWords() : ''}Rate gaps were tested here as a guide to direction and did not work, so this is context.</p>` })}`;
  // the gap and the price on one dated chart (js/terminal/rateGapView.js, /api/core/rate-gap)
  globalThis.rateGap?.fill(box);
}
/** When a currency was last this dear or this cheap after inflation, from the five years of months the board holds; '' when it is near its average. */
function dearSay(c, r) {
  const S = r?.spark ?? [], v = S.at(-1); if (!(S.length > 12) || !Number.isFinite(v) || Math.abs(r.devPct ?? 0) < 5 || !/^\d{4}-\d{2}/.test(r.period ?? '')) return ''; const up = r.devPct > 0, mon = k => { const d = new Date(`${r.period.slice(0, 7)}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - k); return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  let i = S.length - 2; while (i >= 0 && !(up ? S[i] >= v : S[i] <= v)) i--; const pk = up ? Math.max(...S) : Math.min(...S), at = S.length - 1 - S.lastIndexOf(pk), w = up ? 'dear' : 'cheap';
  return `${c} was last this ${w} in ${i < 0 ? 'more than five years' : mon(S.length - 1 - i)}${at > 0 ? `; its ${up ? 'high' : 'low'} of the last five years was ${mon(at)}, ${Math.abs((pk / v - 1) * 100).toFixed(0)}% ${up ? 'dearer' : 'cheaper'} than now` : `, its ${up ? 'dearest' : 'cheapest'} of the last five years`}.`.replace('last this dear in more than five years', 'not this dear at any time in the last five years').replace('last this cheap in more than five years', 'not this cheap at any time in the last five years');
}
function pairFair(n, fv) {
  const box = el('tt-p-fv'); if (!box) return;
  const legs = PV.legsOf(n), ccys = legs?.[0] ? legs : ['USD'];
  if (!fv?.ok) { box.innerHTML = `<div class="lbl">Fair value</div><p class="muted">${h(fv?.error ?? 'No BIS fair-value board.')}</p>`; return; }
  const rows = ccys.map(c => [c, (fv.rows ?? []).find(r => r.ccy === c)]);
  box.innerHTML = `<div class="lbl">Fair value · ${ccys.length > 1 ? 'both legs' : 'the dollar only'}</div>${rows.map(([c, r]) => (r ? `<div class="tt-row"><b style="min-width:44px">${FLAG[c] ?? ''} ${c}</b><span class="chip ${r.devPct > 5 ? 'dn' : r.devPct < -5 ? 'up' : ''}">${h(r.label)}</span><span class="mono ${r.devPct > 0 ? 'dn' : 'up'}">${sg(r.devPct, 1)}%</span><span class="w">vs ${Math.round(r.years)}y avg · 12m ${sg(r.chg12m, 1)}%</span><span style="flex-basis:100%">${spk(r.spark, 260, 30, r.devPct > 0 ? 'var(--dn)' : 'var(--up)')}</span></div>` : `<div class="tt-row"><b>${c}</b><span class="muted">no BIS row</span></div>`)).join('')}
${rows.map(([c, r]) => dearSay(c, r)).filter(Boolean).map(t => `<p style="margin:6px 0 0;font-size:13px">${h(t)}</p>`).join('')}
<p class="tt-note">BIS real effective exchange rate against its own average (${h(fv.asOf ?? '')}${fv.savedCopy ? `; BIS is not answering, copy saved ${h(String(fv.fetchedAt ?? '').slice(0, 10))}` : ''}): a slow anchor, not timing. The small line under each currency is that rate over the last five years. ${legs?.[0] ? `The pair is at its most stretched when ${h(ccys[0])} is dear and ${h(ccys[1])} is cheap at the same time, or the other way round.` : `${h(nice(n))} has no exchange rate of its own on this board, so only the dollar it is priced in is shown.`}</p>`;
}
// whose long it is: the report is about the currency, so USD/JPY's row is turned to the yen's own side before it is said (panel review, 1 Jan 2027)
const COT_NAME = { EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', CHF: 'the franc', CAD: 'the Canadian dollar', AUD: 'the Aussie', NZD: 'the kiwi', GOLD: 'gold', SILVER: 'silver', NQ: 'the Nasdaq', SPX: 'the S&P 500', SPX500: 'the S&P 500', ES: 'the S&P 500' }, cotTurn = ct => pctToCcyTerms(ct?.sym ?? '', 0) === 100;
const cotWho = ct => { const s = (cotTurn(ct) ? -1 : 1) * (Number(ct.share) || 0); return `Funds are net ${s < 0 ? 'short' : 'long'} ${COT_NAME[ct.sym] ?? 'this market'}`; };
const cotPlace = ct => { const p = pctToCcyTerms(ct.sym ?? '', ct.pct), s = (cotTurn(ct) ? -1 : 1) * (Number(ct.share) || 0); return p == null ? '' : `${p <= 0 ? 'the most short in 3 years' : p >= 100 ? 'the most long in 3 years' : `${ordinal(Math.round(p))} percentile of 3 years, 100 = most long`} · net ${sg(s, 1)}% of all contracts`; };
async function pairPos(n) {
  const box = el('tt-p-pos'); if (!box) return;
  const ct = D.cot?.instruments?.[n], cr = PV.crowdFor(D.retail, n)   /* D.book holds the desk's cards */;
  const hist = ct ? await J('/api/desk-cot-history?weeks=156') : null;
  if (T.pair !== n || !el('tt-p-pos')) return;
  const key = { EURUSD: 'EUR', GBPUSD: 'GBP', USDJPY: 'JPY', AUDUSD: 'AUD', USDCAD: 'CAD', USDCHF: 'CHF', NZDUSD: 'NZD', GOLD: 'GOLD', NQ: 'NQ', SPX500: 'SPX' }[n], S = hist?.series?.[key];
  box.innerHTML = `<div class="lbl">Positioning</div>
${ct ? `<div class="tt-row"><b>${h(cotWho(ct))}</b><span class="chip">${h(ct.label ?? ct.zone ?? '–')}</span><span class="mono" title="Where the net share stands among the last three years of reports (156 weeks): 0 = the most short of them, 100 = the most long">${h(cotPlace(ct))}</span><span class="muted" style="flex-basis:100%">${ct.sym ? `<span data-cotweek="${h(ct.sym)}" data-rep="${h(ct.reportDate ?? '')}" data-long="1"></span> ` : ''}${h(ct.line ?? '')} <span class="chip" style="font-size:9px">${h(ct.verdict ?? '')}</span> · positions as of ${h(ct.reportDate ?? '')}, ${ct.reportDate && D.cot?.reportDate && ct.reportDate < D.cot.reportDate ? `older than the newest report held (${h(D.cot.reportDate)})` : 'the newest report held'}</span></div>${S ? `<div>${spk(S.specShare.map(Number), 300, 40, 'var(--pur2)')}<div class="muted" style="font-size:11px">speculators' net share, ${h(S.dates[0])} → ${h(S.dates.at(-1))}${['USDJPY', 'USDCAD', 'USDCHF'].includes(n) ? ` (in ${n} terms: above zero is net long the dollar against the ${key})` : ''}</div></div>` : ''}` : '<div class="muted">No COT row for this market.</div>'}
${cr ? `<div class="tt-row"><b>Retail (OANDA)</b><span style="flex:1;min-width:120px"><span class="gauge" style="display:flex"><i style="width:${cr.long}%;background:var(--up)"></i><i style="width:${100 - cr.long}%;background:var(--dn)"></i></span></span><span class="mono">${cr.long.toFixed(0)}% long${cr.d24 != null ? ` <span class="${dirCls(cr.d24)}" title="change in the share long over the last 24 hours, percentage points">${sg(cr.d24, 1)}pp in 24 h</span>` : ''}</span>${globalThis.dataAge?.bookChip(cr.at) ?? ''}</div>` : `<div class="muted">${D.retail?.instruments ? 'No retail book for this market.' : 'The retail book did not load.'}</div>`}
<p class="tt-note">Context, not a signal: the COT positioning factor tested null for direction here.</p>`;
  globalThis.fillCotWeek?.(box);
}
/** What options charge for the pair's movement against what it has been doing: one sentence on size (issue B04-131, 2026-12-31). */
function carryVolSay(s, r) {
  const a = s?.atm, v = r?.vol; if (!(a > 0) || !(v > 0)) return '';
  const q = a / v;
  return `<p style="margin:8px 0 0">Options price movement of ${a.toFixed(1)}% a year; the pair has been moving at ${(+v).toFixed(1)}%. ${q > 1.15 ? 'They charge for more movement than it has been making.' : q < 0.87 ? 'They charge for less movement than it has been making.' : 'The two are about the same.'} That is about size, not direction.</p>`;
}
function pairCarry(n, cv, sk) {
  const box = el('tt-p-carry'); if (!box) return;
  // the skew board keys its rows by its own ids (NQ, ES, WTI ...), so the Nasdaq and the S&P were told "no options row" while the board held one (2026-12-30)
  const SK_ID = { NQ: 'NQ', NAS100: 'NQ', SPX500: 'ES', US500: 'ES', WTI: 'WTI', GOLD: 'GOLD', XAUUSD: 'GOLD' }[n];
  const r = cv?.ok ? PV.rowFor(cv.rows, n) : null, s = sk?.ok ? PV.rowFor(sk.rows, n) ?? (SK_ID ? (sk.rows ?? []).find(x => x.id === SK_ID) ?? null : null) : null;
  box.innerHTML = `<div class="lbl">Carry against vol</div>${r ? `<div class="tt-kv" style="margin-top:8px"><b>Carry</b><span class="mono ${dirCls(r.carry)}">${sg(r.carry)}% a year (${h(r.base)} ${cv.rates?.[r.base] ?? '?'}% − ${h(r.quote)} ${cv.rates?.[r.quote] ?? '?'}%)</span><b title="How much the pair has actually moved: the last 20 daily moves, scaled to a year">Realised vol, 20 days</b><span class="mono">${r.vol}% a year</span><b>Carry / vol</b><span class="mono">${r.ratio} · the side that receives it is ${h(r.side)}</span></div>${carryVolSay(s, r)}` : `<p class="muted">${h(cv?.ok ? `${nice(n)} pays no interest difference, so it is not on the carry board.` : cv?.error ?? 'No carry board.')}</p>`}
<div class="lbl" style="margin-top:14px">Options skew${s && sk?.asOf ? ` <span class="muted" style="text-transform:none;letter-spacing:0">CME options${s.data === 'delayed' ? ', delayed' : ''}, read ${h(new Date(sk.asOf).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} London</span>` : ''}</div>${s ? `<div class="tt-kv" style="margin-top:8px">${['1w', '1m', '3m'].map(t => `<b>RR ${t}</b><span class="mono ${dirCls(s.tenors?.[t]?.rr25 != null ? s.tenors[t].rr25 * (s.sign ?? 1) : null)}">${s.tenors?.[t]?.rr25 != null ? sg(s.tenors[t].rr25 * (s.sign ?? 1)) : '–'}</span>`).join('')}<b>ATM ${h(s.tenor ?? '1m')}</b><span class="mono">${s.atm != null ? s.atm.toFixed(1) : '–'}</span><b>Reading</b><span>${h(s.reading ?? s.lean ?? s.label ?? '')}</span></div>` : `<p class="muted">${h(sk?.ok ? 'No options row for this market.' : sk?.error ?? 'No options pull.')}</p>`}
${n === 'GOLD' && s ? '<p class="tt-note">ATM is the price of a one-month option on the CME gold future at the money. The gold vol in the analysts\' text is the GVZ index, on the gold ETF and over many strikes, so it reads higher.</p>' : ''}<p class="tt-note">Risk reversals shown for the pair as traded: call vol minus put vol, so positive (green) = calls on the pair dearer, negative (red) = puts dearer, as on every panel of the site. RR = risk reversal, ATM = the vol of an at-the-money option.</p>`;
}
/** Whether any month stands clear of chance, in one sentence; the bars are coloured only for a month that does. */
const seasonSay = (ss, usual) => { const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], x = ss.months.map((m, i) => [m, i]).filter(([m]) => !seasonNoise(m, usual)); return x.length ? `${x.map(([, i]) => M[i]).join(' and ')} ${x.length > 1 ? 'stand' : 'stands'} out from the rest. With twelve months to look at, about four markets in ten show one by luck.` : 'No month is clear of chance.'; };
function pairHours(n, sh, ss) {
  const box = el('tt-p-hours'); if (!box) return;
  const r = sh?.ok ? PV.rowFor(sh.rows, n) : null, mx = r ? Math.max(...r.share) : 1;
  const MON = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'], cm = new Date().getUTCMonth();
  const usual = seasonUsual(ss);
  const mm = ss?.ok ? Math.max(...ss.months.map(m => Math.abs(m.mean ?? 0)), 0.01) : 1;
  // the clock hour now, and how much of a usual day's movement comes after it (the same figure as the Pair page's strip, pairLead.hoursHtml)
  const hr = Number(new Date().toLocaleString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' })), min = new Date().getUTCMinutes(), tot = r ? r.share.reduce((a, b) => a + b, 0) || 1 : 1;
  const toCome = r ? Math.round((r.share.slice(hr + 1).reduce((a, b) => a + b, 0) + r.share[hr] * (1 - min / 60)) / tot * 100) : null;
  box.innerHTML = `<div class="lbl">When it moves · London hours</div>${r ? `<div class="tt-hours">${r.share.map((v, i) => `<i title="${String(i).padStart(2, '0')}:00 London · ${v}% of the day's range" style="background:rgba(var(--goldrgb),${(0.08 + (v / mx) * 0.85).toFixed(2)});${i === r.peakHour ? 'outline:1px solid var(--tx);' : ''}${i === hr ? 'box-shadow:0 5px 0 -1px var(--pur2)' : ''}"></i>`).join('')}</div><div class="ladlab"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div><div style="font-size:12.5px;margin-bottom:4px"><b>Now ${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}</b> (underlined): ${toCome}% of a usual day's hourly movement is still to come.</div><div class="muted">busiest hour (outlined) ${String(r.peakHour).padStart(2, '0')}:00 London · last ${h(sh.window)}. Brighter = a larger share of the day's range; hover an hour for its figure${r.share.some(v => v === 0) ? '. An hour at 0% is the market\'s daily break' : ''}</div>` : `<p class="muted">${h(sh?.ok ? 'Not on the session board (it covers EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, GOLD, NQ, WTI).' : sh?.error ?? 'No session board.')}</p>`}
<div class="lbl" style="margin-top:14px">Seasonality · mean monthly return</div>${ss?.ok ? `<p style="margin:4px 0 8px">${h(seasonSay(ss, usual))}</p><div class="tt-months">${ss.months.map((m, i) => `<div title="${MON[i]}: mean ${m.mean ?? '–'}% · up ${Math.round((m.up ?? 0) * 100)}% of ${m.n} years"><i style="height:${Math.max(2, Math.abs(m.mean ?? 0) / mm * 64)}px;background:${seasonNoise(m, usual) ? 'var(--tx3)' : (m.mean ?? 0) >= 0 ? 'var(--up)' : 'var(--dn)'};opacity:${i === cm ? 1 : 0.55};${i === cm ? 'box-shadow:0 0 10px var(--gold)' : ''}"></i><span style="${i === cm ? 'color:var(--gold)' : ''}">${MON[i]}</span></div>`).join('')}</div><div class="muted">${h(ss.from)} → ${h(ss.to)} · the average ${new Date(Date.UTC(2026, cm, 15)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })} in those years: ${ss.months[cm]?.mean != null ? `${sg(ss.months[cm].mean)}%, up in ${Math.round((ss.months[cm].up ?? 0) * 100)}% of ${ss.months[cm].n} years (past years only, not this month so far)${usual != null ? `; its average month is ${sg(usual)}%, and the difference is ${seasonNoise(ss.months[cm], usual) ? 'inside the noise' : 'more than the usual noise'}` : ''}` : '–'}. History, not a forecast.</div>` : `<p class="muted">${h(ss?.error ?? 'No daily history.')}</p>`}`;
}
function pairPrec(n, m) {
  const box = el('tt-p-prec'); if (!box) return;
  const st = m?.study, key = m?.now?.key, rows = [5, 20].map(hz => [hz, st?.regimes?.[key]?.[n]?.[hz]]).filter(([, r]) => r);
  const node = CHAIN_NODE_OF[n];
  // each end shows its own latest 20-session move, as on the Chain tab; a link judged on an earlier common date says so under it (gold read -1.6% and +1.3% in one list)
  const own = (l, k) => (l.alignedTo && l[k + '0'] ? l[k + '0'] : l[k]);
  const links = node && T.chain.inputs ? CB.chainLinks(T.chain.inputs, 20, { today: new Date().toISOString().slice(0, 10) }).filter(l => l.a?.key === node || l.b?.key === node) : [];
  box.innerHTML = `<div class="lbl">Past days in the same macro state${m?.now?.date ? ` · state on ${h(dMon(m.now.date))}` : ''} <span class="chip" style="font-size:9px" title="Background: how past days in the same state went. It is not a call.">reference</span></div>${rows.length ? `<div class="muted" style="margin:6px 0">${h(m.now.describe)}</div>${rows.map(([hz, r]) => { const base = st.base?.[n]?.[hz], ok = r.all.enough, [w, c] = precVerdict(r, base); return `<div class="tt-row"><b>${hz} sessions</b><span class="chip ${c}">${h(w)}</span>${ok ? `<span class="mono ${dirCls(r.all.mean)}">${r.all.mean != null ? `${sg(r.all.mean)}%` : '–'}</span>` : ''}<span class="w" title="${h(`${r.all.n} days like today, but ${hz}-session moves from days close together overlap: about ${Math.max(1, Math.floor((r.all.n ?? 0) / hz))} independent ${hz}-session spells`)}">${ok ? `${r.all.hitRate ?? '–'}% up · ${precUsual(base)}${base ? ' · ' : ''}` : ''}${hz > 1 ? `about ${r.all.nEffective ?? Math.max(1, Math.floor((r.all.n ?? 0) / hz))} separate spells` : `${r.all.n} days`}${r.unstable ? ' ⚠' : ''}</span></div>`; }).join('')}` : '<p class="muted">The past-days study behind this card covers currency pairs only, so there is no row for this market.</p>'}
<div class="lbl" style="margin-top:14px">On the chain · change over 20 sessions</div>${node ? (links.length ? links.map(l => `<div class="tt-row"><span class="vchip ${CB.VCLS[l.verdict]}">${CB.vword(l)}</span><span style="flex:1;min-width:0">${h(l.short)} · ${h(l.a.label)} ${h(endTxt(own(l, 'a')))} → ${h(l.b.label)} ${h(endTxt(own(l, 'b')))}</span>${l.alignedTo ? `<span class="muted" style="flex-basis:100%;font-size:11px">the line above is each market's own latest 20 sessions; the verdict compares the two over the same dates, to ${h(dMon(l.alignedTo))}: ${h(endTxt(l.a))} → ${h(endTxt(l.b))}</span>` : ''}${l.punch ? `<span class="muted" style="flex-basis:100%">${h(l.punch)}</span>` : ''}</div>`).join('') : '<p class="muted">Loading the chain…</p>') : '<p class="muted">Not a chip on the chain.</p>'}`;
}
function pairResearch(n, rp, pp) {
  const box = el('tt-p-res'); if (!box) return;
  const r = PV.researchFor(n, { library: rp?.library ?? [], papers: pp?.papers ?? [] });
  // folded by default behind one line: proposals and papers are not results (review 2026-11-27: eight PROPOSED ideas and three papers filled Context)
  const cnt = [r.proposals.length ? `${r.proposals.length} research idea${r.proposals.length === 1 ? '' : 's'} (${[...new Set(r.proposals.map(p => p.lifecycle?.stage ?? 'proposed'))].join(', ')})` : '', r.papers.length ? `${r.papers.length} paper${r.papers.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ');
  box.innerHTML = `<div class="lbl">Research that names ${h(PV.pairLabel(n))}</div>
<details${cnt ? '' : ' open'}><summary class="muted" style="cursor:pointer">${cnt ? `${h(cnt)} name it: ideas and reading, not results. The titles and wording are the research tool's own drafts` : 'Nothing in the research library names it'}</summary>
${r.proposals.length ? r.proposals.map(p => `<div class="tt-row"><span class="chip ${['passed', 'paper', 'live'].includes(p.lifecycle?.stage) ? 'up' : p.lifecycle?.stage === 'failed' ? 'dn' : 'pur'}">${h(p.lifecycle?.stage ?? 'proposed')}</span><b style="flex:1;min-width:0">${h(resText(p.title))}</b><span class="w">${h(p.lens ?? '')}</span>${p.thesis ? `<span class="muted" style="flex-basis:100%">${h(CT.clipWords(resText(p.thesis), 200))}</span>` : ''}</div>`).join('') : '<div class="muted">No research pod proposal names it.</div>'}
${r.papers.length ? `<div class="lbl" style="margin-top:12px">Papers</div>${r.papers.map(p => `<div class="tt-row"><span class="w" style="margin-left:0">${h(p.year ?? 'year not given')}</span>${p.url ? `<a href="${h(p.url)}" target="_blank" rel="noopener" style="flex:1;min-width:0">${h(resText(p.title))}</a>` : `<b style="flex:1;min-width:0">${h(resText(p.title))}</b>`}${p.notes?.claim ? `<span class="muted" style="flex-basis:100%">${h(CT.clipWords(resText(p.notes.claim), 200))}</span>` : ''}</div>`).join('')}` : `<div class="muted" style="margin-top:8px">No paper in the library (${pp?.count ?? 0}) names it.</div>`}
</details>
<p class="tt-note">Proposals and papers, not results. <a href="research.html" data-surface="nav.research">The research pipeline →</a></p>`;
}

// ═════════════════════════════════════════════ CHANGED TAB ═════════════════════════════════════════════
async function renderChanged() {
  const root = el('changed'); if (!root) return;
  if (!root.dataset.built) { root.dataset.built = '1'; root.innerHTML = `<div class="card glow">${loading('the previous book')}</div>`; }
  await ready();
  const idx = await J('/api/desk-run/index'), days = (idx?.days ?? []).filter(d => d.headOk);
  const curDate = D.run?.date ?? days.at(-1)?.date, prevDate = days.filter(d => d.date < curDate).at(-1)?.date;
  const [prevRun, snap, watch] = await Promise.all([prevDate ? J(`/api/desk-run?date=${prevDate}`) : null, J('/api/terminal/stress-snap'), J('/api/desk-watch')]);
  const curStress = snap?.ok ? snap.now : (E?.['world-stress']?.ok ? E['world-stress'] : null), prevStress = snap?.ok ? snap.previous : null;
  const r = whatChanged({ prevRun: prevRun?.ok ? prevRun : null, curRun: D.run, curCards: D.cards, prevStress, curStress, watchLog: watch?.log ?? [] });
  if (!globalThis.deskSurfaceOn('panel.changed.cards')) r.items = r.items.filter(x => x.kind !== 'card');   // a card flip is a position change: not shown to the desk login
  r.items = withoutLeans(r.items);   // the desk's own leans and currency opinions are in Record (owner, 2027-01-01)
  const maxW = Math.max(1, ...r.items.map(x => x.weight)), KIND = { tone: 'mood', card: 'lean', bias: 'currency', stress: 'stress', chain: 'chain' };
  const prevB = prevRun?.ok ? publishedBiases(prevRun) : {}, bar = (v, col) => `<i style="display:block;height:8px;border-radius:3px;width:${Math.abs(v) * 25}%;margin-left:${v >= 0 ? 50 : 50 - Math.abs(v) * 25}%;background:${col}"></i>`;
  const biasRows = CCYS.map(c => { const a = numOrNull(prevB[c]), b = numOrNull(D.ccy?.[c]?.bias); return `<b>${c}</b><span style="background:var(--bg3);border-radius:4px;position:relative" title="previous ${a ?? 'no ruling (no data)'}">${a == null ? '' : bar(a, 'rgba(var(--flatrgb),.6)')}</span><span style="background:var(--bg3);border-radius:4px" title="now ${b ?? 'no ruling (no data)'}">${b == null ? '' : bar(b, b > 0 ? 'var(--up)' : b < 0 ? 'var(--dn)' : 'var(--flat)')}</span>`; }).join('');
  // one assignment for the whole tab (2026-12-30): the page skips an innerHTML identical to the last (js/terminal/stableRender.js), so with the two lower panels
  // appended afterwards every return to the tab left the old ones in place and added another pair stuck on "Loading"
  const main = `${memFold({ id: 'changed.runs', title: 'This morning\'s desk run against the last', preview: `${[r.summary.stress ? `${r.summary.stress} stress light${r.summary.stress === 1 ? '' : 's'}` : '', r.summary.chain ? `${r.summary.chain} chain link${r.summary.chain === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ') || 'nothing'} changed`, attrs: 'style="margin-top:14px"', body: `<div class="card glow"><div class="tt-head"><span class="lbl">What changed</span><h2 style="flex-basis:100%">The newest morning run against the one before${r.prevDate ? ` (${h(r.prevDate)})` : ''}</h2></div>
<div class="tt-counts">${leansOn() ? `<span class="chip gold">${r.summary.book} in the desk's view</span>` : ''}<span class="chip">${r.summary.stress} stress tiles</span><span class="chip pur">${r.summary.chain} chain links</span><span class="chip">run of ${h(r.curDate ?? '–')}</span>${prevStress ? `<span class="chip" title="World stress is compared with the last saved stress snapshot before today; the book with the previous book.">world stress vs ${h(prevStress.date)}${r.prevDate && prevStress.date !== r.prevDate ? ' (latest stress snapshot, not the previous book\'s day)' : ''}</span>` : ''}</div>
${!prevDate ? '<p class="muted">There is no earlier book to compare with.</p>' : !prevRun?.ok ? `<p class="muted">Could not load the ${h(prevDate)} book: ${h(prevRun?.error ?? '')}</p>` : ''}
${r.items.length ? (() => { const items = mergeLeans(r.items), one = x => `<div class="tt-chg${x.kind === 'card' ? ' tt-click' : ''}"${x.kind === 'card' ? ` data-pair="${h(x.key)}" tabindex="0"` : x.kind === 'bias' ? ` data-ccy="${h(x.key)}" tabindex="0"` : ''}><span class="chip ${x.kind === 'chain' ? 'pur' : x.kind === 'stress' ? (x.dir > 0 ? 'dn' : 'up') : x.dir > 0 ? 'up' : x.dir < 0 ? 'dn' : 'gold'}">${KIND[x.kind] ?? x.kind}</span><span class="t"><b>${h(chgTitle(x))}</b></span><span class="tt-wbar" title="weight ${x.weight}"><i style="width:${(x.weight / maxW) * 100}%"></i></span><span class="d">${h(chgDetail(x, { day: r.curDate }))}</span></div>`; return items.slice(0, 15).map(one).join('') + (items.length > 15 ? `<details><summary>${items.length - 15} smaller changes</summary>${items.slice(15).map(one).join('')}</details>` : ''); })() : prevRun?.ok ? '<p class="muted">Nothing moved between the two books.</p>' : '<p class="muted">World stress and the chain links have not changed; the calls and currency reads could not be compared without the previous book.</p>'}
<details><summary>How this list is ordered</summary><p class="tt-note">Ranked by how much it matters to the book: a call that appeared, went or turned comes first (less when its score hardly moved), then a currency bias by how far it moved (more if it changed sides), then world-stress tiles that changed colour${prevStress ? '' : ' (the first comparison appears once a snapshot from an earlier day exists: the server keeps the first look of each day)'}, then chain links that broke or came back in the desk watch since the previous book (more when they end on a market with a call). A reading order, not a model. The coloured chip is the kind of change; on a call it is green when the score rose and red when it fell (not the side of the call), and the bar is the item's weight in this reading order. Chain rows are judged on 20-session moves.</p></details></div>` })}
${memFold({ id: 'changed.twobooks', title: 'The desk run\'s currency read, and the stress tiles', preview: 'the last two morning runs side by side; the stress tiles are the same as the strip at the top', attrs: 'style="margin-top:14px"', body: `<div class="tt-grid2"><div class="card"><div class="ch"><span class="lbl">Currency read · previous → now</span><span class="r muted">the desk run's commentary, untested; the calls are on the cards</span></div><div class="tt-bias">${biasRows}</div><div class="muted" style="margin-top:6px">left: ${h(r.prevDate ?? '–')} · right: ${h(r.curDate ?? '–')} · −2 … +2</div><div style="margin-top:6px;font-size:12.5px">${(() => { const ch = CCYS.filter(c => numOrNull(prevB[c]) !== numOrNull(D.ccy?.[c]?.bias)), f = v => (v == null ? 'no ruling' : sg(v, 0)), now = CCYS.filter(c => numOrNull(D.ccy?.[c]?.bias)).map(c => `${c} ${f(numOrNull(D.ccy[c].bias))}`).join(', ');
    return !prevRun?.ok ? '' : ch.length ? `<b>Changed:</b> ${ch.map(c => `${c} ${f(numOrNull(prevB[c]))} → ${f(numOrNull(D.ccy?.[c]?.bias))}`).join(', ')}.` : `<b>Unchanged between the two books.</b> ${now ? `Both read ${h(now)}; the rest 0.` : 'Every currency reads 0 in both.'}`; })()}</div></div>
<div class="card"><div class="ch"><span class="lbl">World stress now</span>${curStress ? `<span class="r chip ${curStress.overall === 'stress' ? 'dn' : curStress.overall === 'watch' ? 'gold' : 'up'}">${h(curStress.overall)}</span>` : ''}</div>${(curStress?.tiles ?? []).map(t => { const p = prevStress?.tiles?.find(x => x.id === t.id); return `<div class="tt-row"><span class="chip ${t.level === 'stress' ? 'dn' : t.level === 'watch' ? 'gold' : 'up'}">${h(t.level)}</span><b>${h(t.label)}</b>${p && p.level !== t.level ? `<span class="chip pur">was ${h(p.level)}</span>` : ''}<span class="w">${h(t.detail)}${t.asOf && !String(t.detail).includes(t.asOf) ? ` · print of ${h(t.asOf)}` : ''}</span></div>`; }).join('') || '<div class="muted">No world-stress board.</div>'}</div></div>` })}`;
  root.innerHTML = '<div data-new-since></div><div data-week-line data-surface="panel.changed.week"></div>' + main + `<div class="sfc" data-surface="panel.changed.thesis">${memFold({ id: 'changed.thesis', title: 'Morning thesis vs evening reality', preview: 'the desk run\'s claims laid against the day after the evening score · a record, not today\'s news', attrs: 'style="margin-top:14px"', body: `<div class="card" id="tt-tr">${loading('the thesis against reality')}</div>` })}</div><div class="sfc" data-surface="panel.changed.paper">${(c => globalThis.biasLead?.foldHtml(c, { hint: 'the paper trades on the watcher\'s alerts' }) ?? c)(`<div class="card" id="tt-pp" style="margin-top:10px">${loading('the paper trades')}</div>`)}</div>`;
  wire(root);
  root.querySelectorAll('[data-pair]').forEach(x => { x.onclick = () => openPair(x.dataset.pair); x.onkeydown = e => { if (e.key === 'Enter') openPair(x.dataset.pair); }; });
  if (globalThis.deskSurfaceOn('panel.changed.thesis')) drawThesisReality(el('tt-tr'));
  if (globalThis.deskSurfaceOn('panel.changed.paper')) drawPaperLine(el('tt-pp'));
}

// the paper-trade running total (GET /api/desk-paper/history): one line beside the thesis-vs-reality panel
async function drawPaperLine(box) {
  if (!box) return;
  const r = await getJson('/api/desk-paper/history').catch(() => null), t = r?.total;
  const note = "Description of trading the watcher's alerts, not the pre-registered test; few days so far.";
  box.innerHTML = `<div class="ch"><span class="lbl">Paper trades · the alerts' own rules</span></div>${t?.days
    ? `<div class="mono" style="font-size:13px">${t.trades} trades over ${t.days} day${t.days === 1 ? '' : 's'} · ${t.wins} won${t.hitRate != null ? ` (${Math.round(t.hitRate * 100)}%)` : ''} · mean ${sg(t.meanR)} u · size × R <b class="${t.sumSizeR > 0 ? 'up' : t.sumSizeR < 0 ? 'dn' : ''}">${sg(t.sumSizeR)}</b> after costs</div>`
    : `<div class="muted">${h(r?.ok === false ? (/login required|owner/i.test(r.error ?? '') ? 'Sign in as the owner to see the paper trades: they are the owner\'s own record.' : r.error ?? 'Could not load.') : 'No finished day yet: the first is saved after the evening score (21:10 London).')}</div>`}
<div class="muted" style="font-size:12px;margin-top:4px">${h(note)} In at the entry zone, out at the first target, the invalidation or 21:00 London, one spread per trade. ${ownerOnly(`Each day: ${ownerLink('desk-run.html', 'Desk Run')}.`)}</div>`;
}

// ═════════════════════════════════════════════ WHAT DRIVES THIS (each card's modal and the Pair page) ═════════════
// From the stored run only (js/terminal/cardExplain.js): the analysts' points that moved the card, the data dates
// and the stale feeds behind them, and the invalidation.
const lt2 = iso => (iso ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '–');
function whatDrivesHtml(n) {
  if (typeof D === 'undefined' || !D.run?.head?.ok) return '';
  const x = cardDrivers(D.run, n, { cap: 12 }); if (!x.rating) return '';
  HDV.ensureCss();
  const mkt = typeof nice === 'function' ? nice(n) : n;
  const body = x.analysts.length ? HDV.humanDriversHtml(x, { market: mkt, esc: t => h(CT.tidyText(t)) })
    : `<p class="hd-empty">No analyst named ${h(mkt)} or its currencies this morning, so the card rests on the desks' reading of the rulings and the levels.</p>`;
  return `<div class="sec"><h2>What drives this</h2><span class="lbl">how this morning's analysts read ${h(mkt)} · it explains their thinking, it is not a tested signal</span></div>
<div class="card hd" style="padding:10px 14px">${body}
<div class="drv hd-when"><span>Data gathered ${h(lt2(x.data.packBuiltAt))}</span><span>book written ${h(lt2(x.data.bookAt))} London</span><span>forecast lines for ${h(x.data.linesFor ?? '–')}</span></div>
<div class="sfc" data-surface="panel.asset.plan"><div class="pb" style="margin-top:8px"><div class="iv"><b title="the card's invalidation: what would prove the view wrong today">Would change it</b><span>${h(x.invalidation ?? '–')}</span></div></div></div></div>`;
}
globalThis.whatDrivesHtml = whatDrivesHtml;
// An analyst writes each point once, about the world, and the run attaches it to every market it touches: the same paragraph then stands on several markets' pages
// (site review 2026-12-29: the Fed statement and the 2-year gap, word for word on EUR/USD, gold and the Nasdaq). Those points are marked "shared across markets".
let SHARED_CLAIMS = null, SHARED_FOR = null;
function sharedClaims() {
  const run = typeof D === 'undefined' ? null : D.run, key = run?.finishedAt ?? run?.head?.at ?? null;
  if (SHARED_CLAIMS && SHARED_FOR === key) return SHARED_CLAIMS;
  const count = new Map();
  for (const m of Object.keys(run?.head?.book?.instruments ?? {})) {
    const seen = new Set();
    try { const x = cardDrivers(run, m, { cap: 12 }); for (const a of x.analysts ?? []) for (const p of a.points ?? []) seen.add(p.claim); } catch { /* a market with no drivers */ }
    for (const cl of seen) count.set(cl, (count.get(cl) ?? 0) + 1);
  }
  SHARED_CLAIMS = new Set([...count].filter(([, k]) => k > 1).map(([cl]) => cl)); SHARED_FOR = key;
  return SHARED_CLAIMS;
}
globalThis.deskSharedClaim = claim => { try { return sharedClaims().has(claim); } catch { return false; } };

// ═════════════════════════════════════════════ MORNING THESIS vs EVENING REALITY (Changed tab) ═════════════════════
const VCH = { right: 'up', wrong: 'dn', push: '', 'no call': '', 'no data': '' };
const vchip = v => `<span class="chip ${VCH[v] ?? ''}">${h(v ?? '–')}</span>`;
const pctS = v => (v == null ? '–' : `${Math.round(v * 100)}%`);
async function drawThesisReality(box, date = null, auto = false) {
  if (!box) return;
  const [r, sc, ruEnv] = await Promise.all([getJson(`/api/thesis-reality${date ? `?date=${date}` : ''}`), date && !auto ? null : getJson('/api/desk-score'), getJson('/api/core/range-used').catch(() => null)]);
  const t = r?.tally, d = r?.day;
  // WHY THIS RANGE FIGURE IS NOT THE SITE'S 50% (2026-12-29: "32% · calibrated ≈ 50%" here, 52% on Markets, the reason only on Record). This record scores the
  // forecaster's older median line (hl_median), which runs wide; the site's range figures use the QLIKE lines' normal range since 2026-12-30, the fitted median only where they do not cover a market (the core's range-used check counts both). Both are said where either is printed.
  const ruChk = (ruEnv?.data ?? ruEnv)?.check, fitPct = Number.isFinite(ruChk?.fitted?.share) ? `${Math.round(ruChk.fitted.share * 100)}%` : null;
  const rangeWhy = `This is the forecaster's older median line, which runs wide${Number.isFinite(ruChk?.older?.share) ? ` (the core counts it exceeded on ${Math.round(ruChk.older.share * 100)}% of its market-days)` : ''}. The site's figures use the QLIKE lines since 30 Dec 2026. Before that they used the fitted median line${fitPct ? `: exceeded on ${fitPct} of ${Number(ruChk.fitted.n).toLocaleString('en-GB')} market-days (target 50%)` : ' (target 50%)'}.`;
  // 25 December and 1 January have no session: the newest day is never one of them by default (site review, 2026-12-27: the panel opened on Christmas Day as a wall of
  // dashes, called "a counted day"). Picked by hand it still opens, and says the markets were closed.
  const shutDay = d ? boardClosed(d.date) : null;
  if (shutDay && !date) { const prev = (r.dates ?? []).filter(x => x < d.date && !boardClosed(x)).at(-1); if (prev) return drawThesisReality(box, prev, true); }
  // scored days with no record yet say so, instead of the list just stopping (review 2026-11-27: the list ended at 24 Nov while 25 and 26 Nov were scored)
  const lastTr = (r?.dates ?? []).at(-1), lastScored = sc?.score?.date ?? null;
  const gapHtml = lastTr && lastScored && lastScored > lastTr ? `<p class="muted" style="font-size:12px;color:var(--gold)">Days scored after ${h(lastTr)} (up to ${h(lastScored)}) have no thesis-vs-reality record yet: the build after the evening score did not finish for them${r?.lastError?.date ? ` (last failure ${h(r.lastError.date)}: ${h(r.lastError.error)})` : ''}. The server catches them up on its next restart.</p>` : '';
  const tallyHtml = t?.days ? `<div class="tt-tiles" style="margin-top:8px">${[
    ['Strongest call right', t.strongest.n ? `${t.strongest.right}/${t.strongest.n}` : '–', 'finished in the realised top half'],
    ['Weakest call right', t.weakest.n ? `${t.weakest.right}/${t.weakest.n}` : '–', 'finished in the bottom half'],
    ['Regime call right', t.regime.n ? `${t.regime.right}/${t.regime.n}` : '–', 'against the risk basket'],
    ['Card hit rate', pctS(t.cards.hitRate), `${t.cards.right} right · ${t.cards.wrong} wrong`],
    ['Rank correlation', t.rankCorr.mean == null ? '–' : sg(t.rankCorr.mean), `mean over ${t.rankCorr.n} day${t.rankCorr.n === 1 ? '' : 's'}`],
    ['Range over the older p50', pctS(t.range.over50), `${rangeWhy} Over its p75: ${pctS(t.range.over75)} (a calibrated line: 25%).`]].map(([k, v, s]) => `<div class="tt-tile"><div class="lbl">${h(k)}</div><div class="v">${v}</div><div class="s muted">${h(s)}</div></div>`).join('')}</div>
<div class="muted" style="font-size:12px;margin-top:6px">Card hit rate by grade: ${Object.entries(t.cards.byGrade ?? {}).sort().map(([g, b]) => `<b>${h(g)}</b> ${b.hitRate == null ? '–' : pctS(b.hitRate)} (${b.right}/${b.right + b.wrong})`).join(' · ') || '–'}. Over ${t.days} day${t.days === 1 ? '' : 's'} (${h(t.from)} to ${h(t.to)}).${(() => {
    // what the tally adds up to, from its own counts: a hit rate within two standard errors of a half is a coin flip
    const n = (t.cards.right ?? 0) + (t.cards.wrong ?? 0), p = t.cards.hitRate; if (!n || p == null) return '';
    const flip = Math.abs(p - 0.5) < 2 * Math.sqrt(0.25 / n);
    return flip ? ` ${pctS(p)} over ${n} calls cannot be told from a coin flip.` : ''; })()}</div>` : '';
  if (!d) { box.innerHTML = `<div class="ch"><span class="lbl">Morning thesis vs evening reality</span></div><p class="muted">${h(r?.error && !/JSON|token/i.test(r.error) ? r.error : 'Not built yet: the first record appears after the evening score (21:00 London).')}</p>${tallyHtml}`; return; }
  const cs = d.currencies ?? {}, sm = d.cardSummary ?? {};
  const ccyRow = c => `<tr><td class="mono"><b>${h(c.ccy)}</b></td><td class="n mono ${c.bias > 0 ? 'up' : c.bias < 0 ? 'dn' : ''}">${c.bias == null ? '–' : (c.bias > 0 ? '+' : '') + c.bias}</td><td class="n mono">${(cs.ranking ?? []).indexOf(c.ccy) + 1 || '–'}</td><td class="n mono ${dirCls(c.realised)}">${c.realised == null ? '–' : sg(c.realised)}</td><td class="n mono">${(cs.realisedRanking ?? []).indexOf(c.ccy) + 1 || '–'}</td><td>${vchip(c.verdict)}</td></tr>`;
  // 2026-12-29: "P50 ✓ 08:00" on seven of eight rows, the day's worst loser among them. A line timed at the window's first minute had already traded before the
  // 08:00 window opened: that is where price started, not something the call reached, and the cell now says so.
  const tick = (v, at) => (v == null ? '<span class="muted">–</span>' : v ? (at && hm(at) === '08:00' ? '<span class="muted" title="The line had already traded before the 08:00 London window opened, so price started the window past it. Not a target the call reached.">past it at the 08:00 start</span>' : `<span class="gold" title="${at ? h(hm(at)) + ' London: first traded inside the 08:00 to 21:00 window' : ''}">✓${at ? ` ${h(hm(at))}` : ''}</span>`) : '<span class="muted">no</span>');
  const cardRow = c => `<tr class="tt-click" data-pair="${h(c.inst)}" tabindex="0"><td class="mono"><b>${h(c.inst)}</b></td><td class="${c.dir > 0 ? 'up' : 'dn'}">${c.dir > 0 ? '▲' : '▼'} ${h(String(c.rating).replace('_', ' ').toLowerCase())}</td><td class="mono">${h(c.grade ? `${c.grade}` : '–')}</td><td class="n mono">${c.size}</td><td class="n mono ${dirCls(c.R)}">${c.R == null ? '–' : sg(c.R)}</td><td class="n mono ${dirCls(c.sizeR)}">${c.sizeR == null ? '–' : sg(c.sizeR, 3)}</td><td>${vchip(c.verdict)}</td><td title="${h(c.invalidation.text ?? '')}${c.invalidation.level != null ? ` · level ${c.invalidation.level}` : ' · no level parsed'}">${c.invalidation.level == null ? '<span class="muted">–</span>' : tick(c.invalidation.touched, c.invalidation.at)}</td><td>${tick(c.p50.reached, c.p50.at)}</td><td>${tick(c.p75.reached, c.p75.at)}</td></tr>`;
  const dates = (r.dates ?? []).slice().reverse();
  box.innerHTML = `<div class="ch"><span class="lbl" title="The forward record of the desk run's OWN paper book (its dissent: its own rating and size per market). It is recorded and scored, and it is not the site's call: the cards show the kept bias system's call.">Morning thesis vs evening reality · the desk's paper record, not the site's call</span><span class="r">${dates.length > 1 ? `<select id="tt-tr-date" aria-label="day">${dates.map(x => `<option ${x === d.date ? 'selected' : ''}>${h(x)}</option>`).join('')}</select>` : `<span class="chip">${h(d.date)}</span>`}</span></div>
${gapHtml}<div class="muted" style="font-size:12px">${h(String(d.label ?? '').replace(/\s*\(prereg[^)]*\)/i, '').replace(/^description, not a scored cell$/i, 'a description of the day, not a scored result'))}. Book written ${h(lt2(d.bookAt))} London; ${shutDay ? `markets closed (${h(shutDay.name)}): no session to score` : d.counts ? 'a counted day' : 'not a counted day'}; day score ${d.dayScore == null ? '–' : sg(d.dayScore) + ' u'}. ${h(d.window)}.</div>
<div class="tt-grid2" style="margin-top:10px">
<div><div class="lbl">The regime call</div><div class="tt-row"><b>${h(String(d.regime.tone ?? '–').replace('_', '-'))}</b><span class="muted">global ruling conviction ${h(d.regime.conviction ?? '–')}</span>${vchip(d.regime.verdict)}<span class="w">risk basket ${d.regime.realised == null ? '–' : sg(d.regime.realised) + ' u'} (${d.regime.basket} markets)</span></div>
<div class="lbl" style="margin-top:10px">Strongest and weakest</div>
<div class="tt-row"><b>${h(cs.strongest?.ccy ?? '–')}</b><span class="muted">called strongest · realised #${cs.strongest?.realisedRank ?? '–'} of ${cs.strongest?.of ?? '–'}, ${cs.strongest?.realised == null ? '–' : sg(cs.strongest.realised) + ' u'}</span>${vchip(cs.strongest?.verdict)}</div>
<div class="tt-row"><b>${h(cs.weakest?.ccy ?? '–')}</b><span class="muted">called weakest · realised #${cs.weakest?.realisedRank ?? '–'} of ${cs.weakest?.of ?? '–'}, ${cs.weakest?.realised == null ? '–' : sg(cs.weakest.realised) + ' u'}</span>${vchip(cs.weakest?.verdict)}</div>
<div class="muted" style="font-size:12px">Rank correlation, morning order against realised: <b class="mono">${cs.rankCorr == null ? '–' : sg(cs.rankCorr)}</b> (1 = the same order, −1 = reversed).</div></div>
<div class="scroll"><p class="muted" style="font-size:12px;margin:0 0 4px">Two different tests, so one currency can pass one and fail the other: on the left, whether the currency called strongest (or weakest) finished in that half of the ranking; here, whether each currency went the way its own bias pointed.</p><table><thead><tr><th>Ccy</th><th class="n">Bias</th><th class="n">#am</th><th class="n">Move u</th><th class="n">#pm</th><th></th></tr></thead><tbody>${(cs.perCcy ?? []).slice().sort((a, b) => ((cs.ranking ?? []).indexOf(a.ccy) + 99) % 99 - ((cs.ranking ?? []).indexOf(b.ccy) + 99) % 99).map(ccyRow).join('')}</tbody></table></div></div>
<div class="lbl" style="margin-top:12px">Every sized card of the desk's own paper book · ${sm.right ?? 0} right, ${sm.wrong ?? 0} wrong${sm.push ? `, ${sm.push} push` : ''}${sm.noData ? `, ${sm.noData} no data` : ''} · size-weighted R ${sm.sizeWeightedR == null ? '–' : sg(sm.sizeWeightedR)} · invalidation touched ${sm.invalidTouched ?? 0}/${sm.withPath ?? 0}, ${(() => { const cs = d.cards ?? [], pre = cs.filter(c => c.p50?.reached && c.p50.at && hm(c.p50.at) === '08:00').length, inW = cs.filter(c => c.p50?.reached).length - pre; return `p50 on the call's side first traded inside the window on ${inW}/${sm.withPath ?? 0}${pre ? ` (${pre} more started the window already past it)` : ''}`; })()}</div>
<div class="scroll"><table style="min-width:640px"><thead><tr><th>Market</th><th>View</th><th>Grade</th><th class="n">Size</th><th class="n">R (u)</th><th class="n">Size×R</th><th></th><th title="Did price trade the level the card named as proving it wrong, inside the window?">Invalid hit</th><th title="The forecast median line on the call's own side (below the open for a short, above for a long): when it first traded inside the 08:00 to 21:00 London window">p50, call's side</th><th title="The 75% line on the call's own side">p75, call's side</th></tr></thead><tbody>${(d.cards ?? []).map(cardRow).join('') || '<tr><td colspan="10" class="muted">No sized card.</td></tr>'}</tbody></table></div>
${d.range?.n ? `<div class="lbl" style="margin-top:12px">The range forecast · ${d.range.n} markets</div><div class="muted" style="font-size:12px">London-day high-to-low over the forecaster's older p50 on <b>${pctS(d.range.over50)}</b> of markets, over its p75 on <b>${pctS(d.range.over75)}</b> (a calibrated line would give 50% and 25%). ${h(rangeWhy)} Here: median realised / p50 ${d.range.medianRatio ?? '–'}. Widest: ${d.range.rows.slice(0, 4).map(x => `${h(x.inst)} ${x.ratio}×`).join(', ')}; quietest: ${d.range.rows.slice(-3).map(x => `${h(x.inst)} ${x.ratio}×`).join(', ')}.</div>` : '<div class="muted" style="margin-top:10px;font-size:12px">No archived range forecast for this day.</div>'}
${d.events?.length ? `<div class="lbl" style="margin-top:12px">Releases the economist named</div>${d.events.map(e => `<div class="tt-row"><b>${h(e.country)} ${h(e.event)}</b><span class="w">${h(lt2(e.at))} · est ${h(e.estimate ?? '–')} · actual ${h(e.actual ?? 'not stored')}${e.surprise ? ` · ${e.surprise > 0 ? 'above' : 'below'}` : ''}</span></div>`).join('')}` : ''}
<div class="lbl" style="margin-top:14px">Running tally</div>${tallyHtml || '<p class="muted">Builds up one day at a time.</p>'}
<p class="tt-note">The morning's claims are quoted from the stored run and never rewritten. Right/wrong uses the desk score's window and unit; a move within ±0.05 u is a push. "Invalid hit" means the level the invalidation names traded inside the window ("–" when no level could be read from its wording). Description of the desk's own record, not a scored cell and not evidence about markets.</p>`;
  box.querySelector('#tt-tr-date')?.addEventListener('change', e => drawThesisReality(box, e.target.value));
  box.querySelectorAll('[data-pair]').forEach(x => { x.onclick = () => openPair(x.dataset.pair); x.onkeydown = e => { if (e.key === 'Enter') openPair(x.dataset.pair); }; });
}

// ═════════════════════════════════════════════ wiring ═════════════════════════════════════════════
// ═════════════════════════════════════════════ OPTIONS TAB ═════════════════════════════════════════════
// Options as a lens on positioning (js/terminal/optionsView.js): gauges, lines, the path, dealers, skew, VIX.
// a reference panel of this tab as a remembered fold: its own name, and today's figure on the closed line once the book is read (2026-12-29)
const optFold = (k, title, sub, body) => memFold({ id: `opt.${k}`, title: `<span title="${h(sub)}">${title}</span>`, preview: h(sub), body, attrs: 'style="margin-top:14px"' });
async function renderOptions() {
  const root = el('options'); if (!root) return;
  if (!root.dataset.built) {
    root.dataset.built = '1';
    // 2026-12-30, site map step 7 (owner: "Yes to all six", change 4): the bar and one "So, today" line answer the tab's question for the market the reader arrived with;
    // the first screen is the live gamma chart (first, owner 2026-12-17) beside The read, then The day ahead (moved up from Path & time), then where the next question is answered.
    // Zones near price sits under the chart it describes, the fear gauge beside The read on the indices, Option walls arrives from Macro in Levels. Nothing left the tab.
    root.innerHTML = `<div class="card" id="opt-mkt-bar" style="position:sticky;top:0;z-index:5;padding:9px 12px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-top:0"><span class="omb-spot"><b id="opt-spot">–</b><i id="opt-asof">book –</i></span><label class="lbl" for="opt-mkt" style="margin:0">Market</label><select id="opt-mkt" style="background:var(--bg3);color:var(--tx);border:1px solid var(--line2);border-radius:5px;padding:4px 6px;font-size:14px;font-weight:600"></select><span data-opt-linked></span><span class="omb-r">${OG.pillsHtml(OG.DEFAULT_GROUP)}</span><span id="opt-mkt-cov" class="muted" style="flex:1 1 420px;font-size:11.5px"></span><details class="opt-how" style="flex:0 1 auto;font-size:12.5px"><summary style="text-transform:none;letter-spacing:0;font-family:var(--sans)"><b style="font-size:12px">What the options market is positioned for</b> <span class="muted">· how to read this tab</span></summary><p style="margin:6px 0 0">Price shows two dimensions: up and down. Options add a third, the <b>path</b>: every contract has a strike and an expiry, so the book shows at what price, by what date, the market is protected or speculating. Read it as positioning, one lens among several: every reading below carries what the Evidence Book found when it was tested. Dealer gamma and Calls against puts list every market; Level orders opens on this market with the rest one click away.</p><p class="muted opt-grp-note" id="opt-grp-note" style="font-size:12px;margin:8px 0 0"></p></details></div>
<div data-opt-say></div><p class="muted" data-opt-dates style="margin:10px 0 0;font-size:13px"></p><details class="tdy-n" data-keep="opt-figs"><summary>The figures behind this</summary><span id="opt-today" style="display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px;margin:8px 0"></span><div data-opt-lead></div></details>
${OSE.navHtml(OSE.DEFAULT_SECTION)}<p class="opt-secnote" id="opt-sec-note"></p><div class="opt-stage"><div class="opt-col">
<div class="sfc" data-surface="panel.opt.read">${optFold('read', 'Six more questions about these options', 'the next week, the walls, the dealers, calm or nervous, puts against calls, and which side costs more', `<div id="opt-read">${loading('the read')}</div>`)}</div>
<div class="sfc" data-surface="panel.opt.vix">${optFold('vix', 'Fear gauge', 'the VIX and its term structure', `<div id="opt-vix">${loading('the VIX')}</div>`)}</div></div><div class="opt-col">
<div class="sfc" data-surface="panel.opt.gammalive">${optFold('gammalive', 'Live gamma chart', 'price over the levels where option dealers are estimated to buy or sell. These levels tested no better than lines drawn beside them', gammaLiveHtml())}</div>
<div class="sfc" data-surface="panel.opt.zones">${optFold('zones', 'Zones near price', 'the biggest gamma zones above and below spot', `<div class="card" id="opt-zones">${loading('the zones')}</div>`)}</div></div></div>
<div class="sfc" data-surface="panel.opt.ahead">${optFold('ahead', 'The day ahead, simulated', 'where simulated prices go over the next hours. The option levels on it tested no better than lines drawn beside them, and its live chances have not been checked', `<div class="card" id="opt-ahead">${loading('the day ahead')}</div>`)}</div><div data-opt-hand></div>
<div class="sfc" data-surface="panel.opt.tape">${sec('Order flow, minute by minute', 'S&amp;P 500 and Nasdaq options expiring that day')}<div class="card" id="opt-tape"></div></div>
<div class="sfc" data-surface="panel.opt.srzones">${sec('S/R zones', 'the desk-note ladder of support and resistance zones')}<div class="card" id="opt-srzones">${loading('the S/R zones')}</div></div>
<div class="sfc" data-surface="panel.opt.lines">${sec('Option lines', 'walls, max pain and gamma lines around the price')}<div id="opt-lad">${loading('option lines')}</div></div><div class="sfc" data-surface="panel.macro.walls" data-opt-guest="levels">${optFold('walls', 'Option walls in expected moves', 'how far the biggest call and put walls sit from the price, in each market\'s own expected daily move', `<div id="opt-walls">${loading('the option walls')}</div>`)}</div>
<div class="sfc" data-surface="panel.opt.orders"><details class="tt-fold"><summary style="cursor:pointer;list-style:none">${sec('Level orders (textbook) \u25B8', 'folded 2026-12-30: its levels tested no better than chance. Shadow, not live: the textbook orders on the OI levels. Press to open')}</summary><div class="card" id="opt-orders">${loading('the textbook plan')}</div></details></div>
<div class="sfc" data-surface="panel.opt.dealers">${sec('Dealer gamma', 'the one gamma state per market: dealers estimated long or short gamma, at which price and when')}<div id="opt-dl">${loading('dealer hedging')}</div></div>
<div class="sfc" data-surface="panel.opt.gammaprice">${sec('Gamma by price level', 'net dealer gamma at each price: the whole book, and the part expiring within three days when there is one')}<div class="card" id="opt-gammaprice">${loading('gamma by price')}</div></div>
<div class="sfc" data-surface="panel.opt.ripple">${optFold('ripple', 'What each level is made of', 'each band\'s gamma split by how soon it expires', `<div class="card" id="opt-ripple">${loading('the ripple')}</div>`)}</div>
<div class="sfc" data-surface="panel.opt.heat">${optFold('heat', 'Strike against expiry', 'every strike in every expiry, by share of the book\'s gamma', `<div class="card" id="opt-heat">${loading('the strike map')}</div>`)}</div>
<div class="sfc" data-surface="panel.opt.hedgeflow">${optFold('hedgeflow', 'Dealer hedge flow', 'what dealers must trade on the way to each price', `<div class="card" id="opt-hedgeflow">${loading('the hedge flow')}</div>`)}</div>
<div class="sfc" data-surface="panel.opt.greeks">${optFold('greeks', 'Greek layers', 'each Greek by strike, switchable', `<div class="card" id="opt-greeks">${loading('the Greek layers')}</div>`)}</div>
<div class="sfc" data-surface="panel.opt.putcall">${sec('Calls against puts', 'how many puts and calls are open in every market, all expiries together')}<div id="opt-pos">${loading('open interest')}</div></div>
<div class="sfc" data-surface="panel.opt.skew"><div id="opt-skew"></div></div>
<div class="sfc" data-surface="panel.opt.terrain">${sec('The terrain', 'open interest, the IV smile or gamma by expiry, and the labelled levels on one price axis')}${terrainHtml()}</div>
<div class="sfc" data-surface="panel.opt.smile">${memFold({ id: 'opt.smile', title: 'The IV smile', preview: 'implied vol against strike, one curve per expiry, with the IV and realised-vol reference lines', open: true, attrs: 'style="margin-top:14px"', body: `<div id="opt-smile-none" class="card muted" hidden></div><div id="opt-smile">${smilePanelHtml()}</div>` })}</div>
<div class="sfc" data-surface="panel.opt.path">${sec('The path', 'where each option expiry\'s open interest sits, by expiry date')}<div class="card" id="opt-path">${loading('the path')}</div></div>
<div class="sfc" data-surface="panel.opt.expiry">${sec('When the gamma expires', 'how much of the book\'s gamma leaves at each expiry')}<div class="card" id="opt-expiry">${loading('the expiry split')}</div></div>
<div class="sfc" data-surface="panel.opt.intraday">${optFold('intraday', 'Through the day', 'gamma and the hedge the clock alone forces, stepped forward', `<div class="card" id="opt-intraday">${loading('the day surface')}</div>`)}</div>
<div class="sfc" data-surface="panel.opt.export">${sec('Exports', 'the TradingView pastes (every paste, as one panel)')}<div class="card" id="opt-export"></div></div>`;
  }
  const goPair = box => box?.querySelectorAll('[data-pair]').forEach(b => (b.onclick = () => openPair(b.dataset.pair)));
  // the read reads the CORE open-interest dataset (layer 1, js/core/oi.js): the same numbers the rest of the tab shows,
  // already flattened and quality-checked, so the six cards and the panels under them cannot drift apart
  let [oi, hist, sk, tKeys, store, core] = await Promise.all([J('/api/oi-today'), J('/api/options-history'), J('/api/options-skew'), terrainKeys(J), terrainStore(J), J('/api/core/oi').catch(() => null)]);
  let rows = oi?.pairs ?? [];
  // when the 15-minute captures last ran: read afresh each time the tab is drawn, never holds the tab up
  delete T.cache['/api/fop-intraday']; J('/api/fop-intraday').then(f => { if (f?.ok && f.last) { T.optFop = f.last; if (T.optMkt) drawLead(T.optMkt); } }).catch(() => {});
  // the stored books' expiries (contract code and open interest per DTE): the lines' expiry dates and the front expiry
  const legsOf = pair => { try { return store?.[pair] ? bookLegs(store[pair]) : []; } catch { return []; } };
  const fronts = Object.fromEntries(rows.map(r => [r.pair, OPV.frontOf(legsOf(r.pair), { pair: r.pair, capture: OPV.captureDateOf(store?.[r.pair] ?? r) })]));
  // one market for the whole tab (owner 2026-11-10: "I was looking at something which I thought was gold but turned out
  // to be EURUSD"): a market is listed only where at least one panel has data for it (GBP/JPY had none), and the bar says
  // which panels cover it; each panel maps it to its own key and says when it has no book
  const tIds = tKeys.map(OPV.idOf), lineIds = rows.map(r => OPV.idOf(r.pair));
  const cov = OPV.marketCoverage({ terrain: tIds, smile: SMILE_SYMS.map(OPV.idOf), lines: lineIds, path: OPV.PATH_MARKETS.filter(id => tIds.includes(id)),
    pc: rows.filter(r => Number.isFinite(r.pcRatio)).map(r => OPV.idOf(r.pair)), dealers: Object.values(core?.data?.markets ?? {}).filter(m => m.gamma?.state).map(m => OPV.idOf(m.key)),
    skew: (sk?.rows ?? []).map(r => OPV.SKEW_TO_ID[r.id] ?? OPV.idOf(r.pair)) });
  const allMarkets = OPV.optionMarkets([...cov.keys()]);
  const nameOf = id => OPV.NAME[id] ?? id;
  // two sub-sections (js/terminal/optionsGroups.js, 2026-11-29 declutter): the tab opens on FX & commodity options; the equity-index boards are one click away
  if (!T.optGroup) { try { T.optGroup = OG.pickGroup(localStorage.getItem(OG.LS_KEY)); } catch { T.optGroup = OG.DEFAULT_GROUP; } }
  if (!T.optLayers) { try { T.optLayers = ODL.cleanLayers(JSON.parse(localStorage.getItem('deskOptLayers'))); } catch { T.optLayers = ODL.cleanLayers(null); } }
  const optHashSec = () => { const w = location.hash.match(/^#tab\/options\/([a-z]+)/i)?.[1]; return w && OSE.SECTION_KEYS.includes(w.toLowerCase()) ? w.toLowerCase() : null; };
  if (optHashSec()) T.optSection = optHashSec();
  if (!T.optSection) { try { T.optSection = OSE.pickSection(localStorage.getItem(OSE.LS_KEY)); } catch { T.optSection = OSE.DEFAULT_SECTION; } }
  if (!T.optMkt) { try { T.optMkt = localStorage.getItem('deskOptMarket'); } catch { /* private window */ } }
  // the market the walk is on (js/terminal/pairPlanCore.js linkedMarket): a market pressed on Today, Currencies or Pair is the one this tab opens on, when an option panel covers it
  { const lm = PP.linkedMarket(); if (lm && allMarkets.includes(lm)) { T.optMkt = lm; T.optGroup = OG.groupOf(lm); } }
  let markets = OG.marketsFor(T.optGroup, allMarkets);
  T.optMkt = OG.pickMarket(T.optGroup, allMarkets, T.optMkt);
  const msel = el('opt-mkt');
  const fillSel = () => {
    if (!msel) return;
    msel.innerHTML = markets.map(id => `<option value="${h(id)}"${id === T.optMkt ? ' selected' : ''}>${h(nameOf(id))}</option>`).join('');
    msel.onchange = () => { T.optMkt = msel.value; try { localStorage.setItem('deskOptMarket', T.optMkt); } catch { /* ignore */ } shareMkt(); drawMarket(); };
  };
  fillSel();
  // one selector per tab, shared (owner, 2026-12-30, change 5): a market picked here moves the linked selection, and the chip beside the selector says which market is linked, in the Pair page's words
  const shareMkt = () => { try { const sl = globalThis.deskSelection; if (sl?.linked?.() && sl.get?.().inst !== T.optMkt) sl.set({ inst: T.optMkt }, 'ui'); } catch { /* no shared selection on this page */ } };
  const paintLinked = () => {
    const box = root.querySelector('[data-opt-linked]'); if (!box) return;
    const sl = globalThis.deskSelection ?? null, held = sl?.get?.()?.inst ?? null, sel = sl ? { linked: !!sl.linked?.(), inst: held && allMarkets.includes(held) ? held : null } : null;
    const miss = sel?.linked && held && !allMarkets.includes(held) ? ` <span class="muted" style="font-size:11.5px">no option book is held for ${h(OLC.niceName(held))}, the linked market, so this tab keeps ${h(nameOf(T.optMkt))}</span>` : '';
    const t = PP.linkedHtml({ inst: T.optMkt, name: nameOf(T.optMkt), sel }) + miss; if (box.innerHTML !== t) box.innerHTML = t;
  };
  // the core's markets, keyed by the terminal's market id (the core keys them as the store does: 'EUR/USD', 'NAS100_USD' ...)
  const coreOf = id => {
    const m = core?.data?.markets ?? core?.markets ?? null; if (!m) return null;
    const k = Object.keys(m).find(x => OPV.idOf(x) === id);
    return k ? m[k] : null;
  };
  // ── the OI Lab book panels (js/terminal/optionsBook.js) ──────────────────────────────────────────────────────────
  // deriveBook + gammaField are the gamma chart's own maths (js/gammaLiveChart.js); running them here keeps the panels
  // on one book rather than a second parse of the store.
  // the width each drawn box was built at, and one observer that redraws the book panels (or the day-ahead map) when a
  // box's real width moves away from it: the tab was hidden at draw time, the window changed, or a Workspace tile resized.
  T.optDrawnW ??= {};
  const watchBox = (boxId, cw) => {
    T.optDrawnW[boxId] = cw;
    if (typeof ResizeObserver !== 'function') return;
    T.optRO ??= new ResizeObserver(entries => {
      let book = false, ahead = false;
      for (const en of entries) {
        const k = en.target.id, now = en.target.clientWidth;
        if (!now || !(k in T.optDrawnW) || Math.abs(now - T.optDrawnW[k]) <= 24) continue;
        if (k === 'opt-ahead') ahead = true; else book = true;
      }
      if (!book && !ahead) return;
      clearTimeout(T.optROt);
      T.optROt = setTimeout(() => { if (book) T.optRedraw?.book(T.optMkt); if (ahead) T.optRedraw?.ahead(T.optMkt)?.catch?.(() => {}); }, 120);
    });
    const b = el(boxId); if (b) T.optRO.observe(b);
  };
  // the closed lines of the folded panels, and the share of the book's gamma that expires within three days in the bar at the top: each from the same derived book the panel draws
  const drawPreviews = (id, D, peaks) => {
    const C = coreOf(id), day = C?.oiAsOf ? ` · book of ${h(dMon(C.oiAsOf))}` : '', px = ORD.px, set = (k, html) => setPreview(`opt.${k}`, html);
    if (!D?.L) { for (const k of ['zones', 'ripple', 'hedgeflow', 'greeks', 'heat', 'intraday']) set(k, `no option book with strikes for ${h(nameOf(id))} today`); T.optNear = null; return; }
    const up = peaks.filter(p => p.P > D.spot).sort((x, y) => x.P - y.P)[0], dn = peaks.filter(p => p.P < D.spot).sort((x, y) => y.P - x.P)[0], j = D.share?.length ? D.share.indexOf(Math.max(...D.share)) : -1, big = j >= 0 ? D.ser[j] : null;
    set('zones', `${dn ? `nearest below ${h(px(dn.P))}` : 'none below'} · ${up ? `nearest above ${h(px(up.P))}` : 'none above'}${day}`);
    set('ripple', `${D.nearNone ? 'nothing in this book expires' : `${D.nearShare.toFixed(1)}% of the gamma expires`} within three days${day}`);
    set('heat', `${D.ser.length} expiries${big ? `, the biggest ${big.rest ? 'is everything later' : `${big.dte} days out`} with ${Math.round(D.share[j])}% of the gamma` : ''}${day}`);
    set('hedgeflow', `dealers estimated ${h(C?.gamma?.state ?? 'not read')}${C?.gamma?.state ? ' gamma' : ''}: what the model has them trade on the way up and down${day}`);
    set('greeks', `${ODL.cleanLayers(T.optLayers).length} layer${ODL.cleanLayers(T.optLayers).length === 1 ? '' : 's'} on, by strike${day}`);
    set('intraday', `a what-if for the clock alone, with price held still${day}`);
    T.optNear = { id, none: D.nearNone, share: D.nearShare }; drawToday(id);
  };
  // today in this market, in one line: the gamma state, the nearest option line each side, today's size from the options against the forecast, and the gamma about to expire
  const drawToday = id => {
    const box = el('opt-today'); if (!box) return;
    const C = coreOf(id), sp = C?.spot, bit = (l, v, tip = '') => `<span${tip ? ` title="${h(tip)}"` : ''}><span class="lbl" style="margin-right:6px">${l}</span>${v}</span>`;
    if (!Number.isFinite(sp)) { box.innerHTML = ''; return; }
    // the live chart's own lines count too (2026-12-30: EUR/USD's nearest below read 0.9868, 7% away, with a line at 1.0617 on the chart under it)
    const G = T.gammaLive?.id === id ? T.gammaLive : null, own = (G?.profile?.lines ?? []).filter(l => Number.isFinite(l.price) && !['exp_hi', 'exp_lo'].includes(l.type)).map(l => { const n = profileLineName(l.type, { rank: +(/(\d)$/.exec(l.label ?? '')?.[1] ?? 0) || null, group: G.profile.meta?.book }); return { price: l.price, words: n.name }; });
    const ls = [...levelsOf(C).filter(l => l.book !== 'day' && Number.isFinite(l.price)), ...own].sort((x, y) => x.price - y.price), up = ls.find(l => l.price > sp), dn = ls.filter(l => l.price < sp).at(-1);
    if (T.gammaLive) T.gammaLive.onProfile = k => { if (k === T.optMkt) drawToday(k); };
    const lv = l => (l ? `<b class="mono">${h(ORD.px(l.price))}</b> ${h(l.words ?? namedAt(l, sp).name)} <span class="muted mono">${sg((l.price / sp - 1) * 100)}%</span>` : '<span class="muted">none held</span>');
    const v = (typeof E !== 'undefined' ? E?.['vol-clock']?.tiles : null)?.find(x => x.sym === id), near = T.optNear?.id === id ? T.optNear : null;
    box.innerHTML = [C.gamma?.state ? bit('Dealers', `<b>${h(C.gamma.state)} gamma</b> <span class="muted">(estimated)</span>`) : '', bit('Nearest above', lv(up), 'The nearest line above the price, of any expiry (the headline walls are in the line under this bar), from the Option lines table (Levels) and the live chart. Tested: no better than placebo lines beside them.'), bit('Nearest below', lv(dn), 'The nearest line below the price, of any expiry (the headline walls are in the line under this bar), from the Option lines table (Levels) and the live chart. Tested: no better than placebo lines beside them.'),
      T.optLeadHasSize ? '' : Number.isFinite(v?.ratio) && Number.isFinite(v?.sigma) ? bit('Today', `<b class="mono">±${(v.ratio * v.sigma).toFixed(2)}%</b> priced by options, <span class="mono">±${v.sigma.toFixed(2)}%</span> forecast`, 'One standard deviation of today\'s move, from the options and from the forecast before its event adjustment: the same two figures as the market\'s dial on Assets.') : !v && (typeof E !== 'undefined') && E?.['vol-clock']?.tiles?.length ? bit('Today', '<span class="muted">no size here for this market: Assets has no volatility dial for it</span>') : '',
      near ? bit('Expiring', near.none ? 'nothing within three days' : `<b class="mono">${near.share.toFixed(1)}%</b> of the gamma within three days`, 'When the gamma expires (Path & time) shows every expiry.') : ''].join('');
  };
  // the closed line of the option walls that arrived from Macro: this market's own two distances
  const wallsPre = id => { const r = (T.optWalls?.walls ?? []).find(x => OPV.idOf(x.name) === id), f1 = x => `${x > 0 ? '+' : ''}${x.toFixed(1)}`;
    setPreview('opt.walls', r && (Number.isFinite(r.putWallD) || Number.isFinite(r.callWallD)) ? `${h(nameOf(id))}: ${[Number.isFinite(r.putWallD) ? `put wall ${f1(r.putWallD)}` : '', Number.isFinite(r.callWallD) ? `call wall ${f1(r.callWallD)}` : ''].filter(Boolean).join(', ')} expected daily moves from the price · moved here from Macro` : 'every market on one scale, in expected daily moves · moved here from Macro'); };
  // "So, today" (js/terminal/optionsLeadCore.js): how far, the dealers' state, the headline wall each side and the crowd, from figures this tab already prints
  const drawLead = id => {
    const box = root.querySelector('[data-opt-lead]'), hand = root.querySelector('[data-opt-hand]'); if (!box) return;
    const C = coreOf(id), m = globalThis.liveLayer?.move?.(id) ?? null, book = T.optBook?.instruments ?? null;
    // 2026-12-30: the options' day is the Morning sheet's own figure, so this line and the Pair page print one number (they read 0.41% and 0.44%); the size of day is the QLIKE median the share used is measured against
    const osz = globalThis.morningSheet?.want?.(id)?.sizes, oday = osz?.clock?.options?.pct ?? osz?.implied?.pct;
    const inp = { name: nameOf(id), live: globalThis.liveLayer?.payload?.()?.markets?.[id]?.last ?? null, core: C, used: Number.isFinite(m?.rangeUsed) ? m.rangeUsed : null, today: Number.isFinite(oday) ? { opt: oday } : null,
      cot: T.optCot?.instruments?.[id] ?? null, cotDate: T.optCot?.reportDate ?? null, retail: book?.[OLC.retailKey(id, book ?? {})] ?? null, skew: (sk?.rows ?? []).find(r => (OPV.SKEW_TO_ID[r.id] ?? OPV.idOf(r.pair)) === id) ?? null }, p = OLC.leadLine(inp), sayBox = root.querySelector('[data-opt-say]');
    // plain words first (owner, 2026-12-31): the same figures said once; the line of figures and the bar's readings are the fold under it
    if (sayBox) { const say = OLC.plainLead(inp), of = k => say.find(x => x.key === k), L = globalThis.liveLayer?.payload?.()?.markets?.[id], r = rulerOf({ now: L?.last, open: L?.open, hi: L?.hi, lo: L?.lo, pct: oday, pins: of('walls')?.pins ?? [] });
      const st = r ? dayWords(rulerHtml({ r, name: nameOf(id), px: v => v.toFixed(OLC.dp(v)), dealers: C?.gamma?.state ?? null, crowd: of('crowd')?.text ?? '', say, far: (x => farSay(id, boardNow(), x?.live, x?.lines?.data))(globalThis.deskStoryInputs?.()), shut: globalThis.deskStoryInputs?.()?.live?.open === false }), globalThis.liveLayer?.payload?.()) : say.map((x, i) => `<p class="${i ? 'opt-say2' : 'lnk-say'}" data-say="${x.key}">${h(x.text)}</p>`).join('');
      if (sayBox.was !== st) { const op = sayBox.querySelector('details')?.open; sayBox.innerHTML = st; sayBox.was = st; if (op) sayBox.querySelector('details')?.setAttribute('open', ''); } }
    const t = PP.planHtml(p); if (box.innerHTML !== t) box.innerHTML = t;
    { const db = root.querySelector('[data-opt-dates]'), dl = OLC.datesLine({ id, asOf: C?.oiAsOf ?? null, savedAt: C?.savedAt ?? null, fop: T.optFop ?? null }); if (db && db.textContent !== dl) db.textContent = dl; }
    { const had = !!T.optLeadHasSize; T.optLeadHasSize = !!t; if (had !== T.optLeadHasSize) drawToday(id); }
    if (hand) { const ht = PP.handoffHtml(OLC.handoffs({ name: nameOf(id) })); if (hand.innerHTML !== ht) hand.innerHTML = ht; hand.style.display = T.optSection === 'read' ? '' : 'none'; }
    paintLinked();
  };
  T.optDrawLead = () => drawLead(T.optMkt);
  const drawBookPanels = id => {
    const sym = Object.keys(store ?? {}).find(k => store[k]?.spot > 0 && OPV.idOf(k) === id) ?? null;
    let D = null, peaks = [], ripple = null;
    try { D = sym ? deriveBook(unexpiredBook(sym, store[sym]), true) : null; } catch (e) { console.warn('book', e); }
    try { if (D?.L) peaks = gammaField(D, null).peaks ?? []; } catch (e) { console.warn('peaks', e); }
    try { if (D?.e) ripple = oiRippleBook(D.e); } catch { /* no per-expiry book: the panel says so */ }
    const none = what => store == null ? LF.html('The stored option books', null, { inline: true }) : `<div class="card muted">No option book with strikes for ${h(nameOf(id))} today, so ${what} cannot be drawn.</div>`;
    // each drawing is built at the width of its own box. A box drawn while its tab is hidden has no width; the drawing
    // then falls back to 760 and the browser stretches it to the panel, text and all (owner, 2026-12-21: "absolutely
    // huge"). watchBox redraws a box once its real width is known, and again whenever that width changes.
    const w = (boxId = 'opt-gammaprice') => { const cw = el(boxId)?.clientWidth || 0; watchBox(boxId, cw); return Math.max(460, (cw || el('opt-gammaprice')?.clientWidth || 760) - 36); };
    const put = (boxId, html) => { const b = el(boxId); if (b) b.innerHTML = html; };
    drawPreviews(id, D, peaks);
    put('opt-zones', D?.L ? OBK.zonesHtml(D, peaks, { core: coreOf(id) }) : none('the zones'));
    put('opt-expiry', D?.L ? OBK.expiryHtml(D, { core: coreOf(id) }) : none('the expiry split'));
    put('opt-gammaprice', D?.L ? OBK.gammaPriceHtml(D, { width: w(), core: coreOf(id) }) : none('gamma by price'));
    put('opt-ripple', D?.L ? OBK.rippleHtml(D, ripple, { width: w('opt-ripple') }) : none('the ripple'));
    put('opt-heat', D?.L ? OBK.heatHtml(D, { width: w('opt-heat') }) : none('the strike map'));
    // the Greek layers and the hedge-flow schedule run on the per-expiry legs (js/oi.js oiBookLegs), not on the ladder
    let legs = null;
    try { if (D?.e) legs = oiLegsOf(D.e); } catch { /* no per-expiry book: both panels say so */ }
    const isIdx = OG.isIndex(id);
    T.optLayers = ODL.cleanLayers(T.optLayers);
    put('opt-greeks', ODL.pickerHtml(T.optLayers) + ODL.greekLayersHtml(legs, D, { keys: T.optLayers, width: w('opt-greeks'), isIndex: isIdx, market: id, size: D?.e ? oiMoneySize(sym, D.spot) : null }));
    // the hedge-flow panel also carries OI Lab 05c: the same book re-priced at several implied-vol shifts
    // cmeBookContracts returns { contracts, spot, ... }, NOT an array: the first cut of this tested `cons?.length` and
    // passed `cons` itself, so hedgingScenario's Array.isArray guard refused it and the vol-shift view (OI Lab 05c)
    // silently drew nothing from the day it shipped. One parse of the book, reused by the vol shift and the day surface.
    let cmeBook = null;
    try { cmeBook = sym && D?.e ? cmeBookContracts(sym, D.e) : null; } catch (e) { console.warn('cme book', e); }
    const cons = cmeBook?.contracts ?? null;
    let scen = null;
    try {
      if (cons?.length && D?.spot > 0 && D?.rm > 0) scen = hedgingScenario(cons, { spot: D.spot, lo: D.spot - 2 * D.rm, hi: D.spot + 2 * D.rm });
    } catch (e) { console.warn('hedging scenario', e); }
    put('opt-hedgeflow', ODL.hedgeFlowHtml(legs, D, { width: w('opt-hedgeflow'), isIndex: isIdx, market: id, gamma: coreOf(id)?.gamma, size: D?.e ? oiMoneySize(sym, D.spot) : null }) + ODL.volShiftHtml(scen, D, { width: w('opt-hedgeflow') }));
    // the day surface (OI Lab 05g) off the same contracts
    put('opt-intraday', OIN.surfaceDayHtml(cons, D, { width: w('opt-intraday'), isIndex: isIdx, market: id, gamma: coreOf(id)?.gamma ?? null }));
    const gp = el('opt-greeks');
    gp?.querySelectorAll('[data-glayer]').forEach(b => (b.onclick = () => {
      const k = b.dataset.glayer, on = new Set(ODL.cleanLayers(T.optLayers));
      if (on.has(k)) on.delete(k); else on.add(k);
      T.optLayers = ODL.cleanLayers([...on]);
      try { localStorage.setItem('deskOptLayers', JSON.stringify(T.optLayers)); } catch { /* private window */ }
      drawBookPanels(id);
    }));
  };

  // ── S/R zones (OI Lab 05s): one fetch per market, kept for five minutes as the page does ──────────────────────────
  const drawSrZones = async id => {
    const box = el('opt-srzones'); if (!box) return;
    const sym = Object.keys(store ?? {}).find(k => OPV.idOf(k) === id) ?? null;
    if (!sym) { box.innerHTML = `<div class="card muted">No option book for ${h(nameOf(id))}, so there are no S/R zones.</div>`; return; }
    T.srz ??= { at: {}, data: {} };
    let it = T.srz.data[sym] && Date.now() - (T.srz.at[sym] ?? 0) < 300_000 ? T.srz.data[sym] : null;
    if (!it) {
      box.innerHTML = loading('the S/R zones');
      const j = await J(`/api/sr-zones?pair=${encodeURIComponent(sym)}`).catch(e => ({ ok: false, error: e?.message }));
      if (T.optMkt !== id) return;                       // the market changed while this loaded
      if (!j?.ok || !j.items?.length) { box.innerHTML = `<div class="card muted">S/R zones unavailable for ${h(nameOf(id))}${j?.error ? `: ${h(j.error)}` : ''}.</div>`; return; }
      it = j.items[0]; T.srz.data[sym] = it; T.srz.at[sym] = Date.now();
    }
    if (T.optMkt !== id) return;
    // the CFTC age is the Positioning tab's one age (site map section 3: "8 days" on one tab and "9D OLD" here for the same report)
    const one = OLC.cotAge(T.optCot?.reportDate)?.words;
    box.innerHTML = OLV.srZonesHtml(one && typeof it.cot === 'string' ? { ...it, cot: it.cot.replace(/\b\d+\s?d(ays?)? old\b/i, one) } : it);
    drawLines(id);   // the lines table measures its distances in this reply's one-day size
  };

  // ── the export panel (OI Lab's seven header buttons, as one panel) ───────────────────────────────────────────────
  const drawExports = () => {
    const box = el('opt-export'); if (!box) return;
    T.exOpts ??= OEX.defaultOptions();
    box.innerHTML = OEX.exportHtml({ opts: T.exOpts, busy: T.exBusy ?? null })
      + (T.exText ? `<div class="oe-out"><div class="oe-outhead"><b>${h(T.exTitle ?? 'Paste')}</b><button type="button" class="btn" data-excopy="1">Copy</button></div><textarea readonly class="oe-ta">${h(T.exText)}</textarea></div>` : '');
    box.querySelectorAll('[data-exopt]').forEach(b => (b.onclick = () => { T.exOpts[b.dataset.exopt] = !T.exOpts[b.dataset.exopt]; drawExports(); }));
    box.querySelector('[data-excopy]')?.addEventListener('click', () => { navigator.clipboard?.writeText(T.exText ?? '').catch(() => {}); });
    box.querySelectorAll('[data-export]').forEach(b => (b.onclick = async () => {
      const e = OEX.exportById(b.dataset.export); if (!e || T.exBusy) return;
      const sym = Object.keys(store ?? {}).find(k => OPV.idOf(k) === T.optMkt) ?? null;
      const url = OEX.routeFor(e.id, { pair: sym, opts: T.exOpts });
      if (!url) { T.exTitle = e.title; T.exText = `This paste needs a market with an option book; ${nameOf(T.optMkt)} has none today.`; drawExports(); return; }
      T.exBusy = e.id; T.exTitle = e.title; T.exText = ''; drawExports();
      try { const r = await fetch(url, { cache: 'no-store' }); T.exText = await r.text(); }
      catch (err) { T.exText = `The export failed: ${err?.message ?? err}`; }
      T.exBusy = null; drawExports();
    }));
  };

  // ── the day ahead (OI Lab 02): the path simulation, one run per market and horizon, kept for two minutes ─────────
  const drawAhead = async id => {
    const box = el('opt-ahead'); if (!box) return;
    const sym = Object.keys(store ?? {}).find(k => OPV.idOf(k) === id) ?? null;
    if (!sym) { box.innerHTML = `<div class="card muted">No option book for ${h(nameOf(id))}, so there is no day-ahead map.</div>`; return; }
    T.ahH = OAH.pickHorizon(T.ahH ?? OAH.DEFAULT_H);
    T.ah ??= { at: {}, data: {} };
    const key = `${sym}|${T.ahH}`;
    const pills = () => {
      box.querySelectorAll('[data-ahead]').forEach(b => (b.onclick = () => { T.ahH = OAH.pickHorizon(b.dataset.ahead); drawAhead(id); }));
    };
    let R = T.ah.data[key] && Date.now() - (T.ah.at[key] ?? 0) < 120_000 ? T.ah.data[key] : null;
    if (!R) {
      box.innerHTML = OAH.horizonPillsHtml(T.ahH) + loading('the path simulation');
      pills();
      R = await J(`/api/oi-reachability?pair=${encodeURIComponent(sym)}&h=${T.ahH}`).catch(e => ({ ok: false, error: e?.message }));
      if (T.optMkt !== id) return;                       // the market changed while this ran
      if (R?.ok) { T.ah.data[key] = R; T.ah.at[key] = Date.now(); }
    }
    if (T.optMkt !== id) return;
    const spot = coreOf(id)?.spot ?? null;
    watchBox('opt-ahead', box.clientWidth || 0);
    box.innerHTML = OAH.horizonPillsHtml(T.ahH)
      + OAH.dayAheadHtml(R, { ref: spot, core: coreOf(id), width: Math.max(460, (box.clientWidth || 860) - 36), horizon: T.ahH });
    pills();
  };

  T.optRedraw = { book: drawBookPanels, ahead: drawAhead };
  // ── the textbook level orders (OI Lab 00b). Hidden under the `trade` reason. Every market comes in one call, so it
  //    is fetched once for the tab rather than again on each market change.
  const drawOrders = async () => {
    const box = el('opt-orders'); if (!box) return;
    if (!T.oiPlan || Date.now() - (T.oiPlanAt ?? 0) > 5 * 60_000) { T.oiPlanAt = Date.now(); T.oiPlan = await J('/api/hedging-plan-oi').catch(e => ({ ok: false, error: e?.message })); }
    // the panel opens on the market the tab is showing (site review 2026-12-28: the tab said every chart shows this market while this one listed them all); every market is one click away
    const mk = T.optMkt;
    box.innerHTML = OOR.ordersHtml(T.oiPlan, { nameOf: pr => OPV.NAME[OPV.idOf(pr)] ?? pr, gammaFor: pr => coreOf(OPV.idOf(pr))?.gamma ?? null, withheldFor: pr => coreOf(OPV.idOf(pr))?.withheld ?? null, only: T.ordAll ? true : m => OPV.idOf(m.pair) === mk, onlyName: nameOf(mk) });
    box.onclick = e => { const b = e.target.closest?.('[data-ord-all]'); if (!b) return; T.ordAll = b.dataset.ordAll === '1'; drawOrders().catch(() => {}); };
  };

  // the market bar and the read: the core's price, the gamma state and the main expiry's figures. Drawn again on the five-minute refresh below, so the bar's price and every distance move together
  const drawHead = id => {
    const name = nameOf(id);
    // the context bar: the spot the book was read against, and when the book was saved
    const C = coreOf(id);
    const sp = el('opt-spot'); const live = globalThis.liveLayer?.last?.(id) ?? null; if (sp) sp.textContent = Number.isFinite(live) ? ORD.px(live) : Number.isFinite(C?.spot) ? ORD.px(C.spot) : '–';
    // two times, each named (site review 2026-12-28: a price sat over "BOOK 2026-12-28 06:45" as if the price were the book's): when this price was read, and when the option book was captured
    const ldn = (ms, o) => (Number.isFinite(ms) ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', ...o }).format(ms) : null);
    const readAt = ldn(C?.gamma?.priceAt ?? C?.basisAt, { hour: '2-digit', minute: '2-digit' }), capAt = ldn(Date.parse(C?.savedAt ?? ''), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const ao = el('opt-asof'); if (ao) { ao.textContent = [readAt ? (Number.isFinite(live) ? `${globalThis.deskStoryInputs?.()?.live?.open === false ? 'last price, market shut' : 'live price'}` : `price the distances use, read ${readAt} London`) : null, capAt ? `option book captured ${capAt}` : 'option book: no capture time'].filter(Boolean).join(' · '); ao.title = 'The big figure is the live price. The gamma state and the distances on this tab are worked out from the price and time named beside it. The option book is the CME open interest as captured that morning.'; }
    drawToday(id); drawLead(id);
    // the read: six questions, each carrying its Evidence Book verdict
    const rd = el('opt-read');
    if (rd) {
      rd.innerHTML = C ? ORD.readHtml(ORD.readCards(C, { id, skew: (sk?.rows ?? []).find(r => (OPV.SKEW_TO_ID[r.id] ?? OPV.idOf(r.pair)) === id) ?? null }), { asOf: C.savedAt ?? C.oiAsOf ?? null })
        : LF.failed(core) ? LF.html('The read', core) : `<div class="card muted">No core option book for ${h(name)} today, so there is no read. The panels below show whatever each one holds.</div>`;
      rd.querySelectorAll('[data-goto]').forEach(b => (b.onclick = () => {
        // the panel may sit in another section of the tab: open that one first
        const to = b.dataset.goto, sec = OSE.sectionOfCard(to)?.key; if (sec && sec !== T.optSection) root.querySelector(`[data-optsec="${sec}"]`)?.click();
        const p = root.querySelector(`.sfc[data-surface="${to}"]`);
        const fd = p?.querySelector('details.mfold'); if (fd) fd.open = true;
        if (p && p.style.display !== 'none') p.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
    }
  };
  // the option lines, off the core's one level list (js/core/oiLevels.js); /api/oi-today adds the touch odds
  const drawLines = id => {
    const lad = el('opt-lad'), row = rows.find(r => OPV.idOf(r.pair) === id), name = nameOf(id), sym = Object.keys(store ?? {}).find(k => OPV.idOf(k) === id);
    if (lad) lad.innerHTML = LF.failed(oi) ? LF.html('Option lines', oi) : row ? (OPV.ladderHtml(row, { legs: legsOf(row.pair), core: coreOf(id), sigma: T.srz?.data?.[sym]?.sigma ?? null }) || `<div class="card muted">No option lines for ${h(name)}.</div>`) : `<div class="card muted">No CME option lines for ${h(name)} today. Option lines cover ${h(rows.map(r => nameOf(OPV.idOf(r.pair))).join(', ') || 'no market today')}.</div>`;
  };
  const drawMarket = () => {
    const id = T.optMkt, name = nameOf(id);
    const cv = el('opt-mkt-cov'); if (cv) cv.textContent = OPV.coverageLine(id, cov);
    drawHead(id); wallsPre(id);
    // the live gamma chart
    mountGammaLive(root, (T.gammaLive ??= {}), { id, store, gamma: coreOf(id)?.gamma ?? null, core: coreOf(id), idOf: OPV.idOf, nameOf }).catch(e => console.warn('gamma chart', e));
    // the OI Lab book panels (zones, expiry, gamma by price, ripple, strike map): all pure functions of the SAME derived
    // book the gamma chart uses, so the two can never disagree about where the levels are
    drawBookPanels(id);
    drawSrZones(id).catch(e => console.warn('sr zones', e));
    drawAhead(id).catch(e => console.warn('day ahead', e));
    drawOrders().catch(e => console.warn('level orders', e));
    drawExports();
    // the terrain
    (T.terrain ??= {}).id = id;
    mountTerrain(root, J, T.terrain, { idOf: OPV.idOf, nameOf }).catch(e => console.warn('terrain', e));
    // the smile: Cboe index chains only. It folds itself when its pull is more than a day old (site map 2.19); the reader's own choice wins
    const smileAge = j => { const ageH = Number.isFinite(j?.ageH) ? j.ageH : Number.isFinite(j?.asOfMs) ? (Date.now() - j.asOfMs) / 36e5 : null, d = root.querySelector('details[data-mf="opt.smile"]'); if (!d || ageH == null) return;
      const old = ageH > 24, when = Number.isFinite(j?.asOfMs) ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' }).format(j.asOfMs) : null;
      setPreview('opt.smile', old ? `the chain was last pulled ${when ? `on ${h(when)}, ` : ''}${Math.round(ageH / 24)} day${Math.round(ageH / 24) === 1 ? '' : 's'} ago: folded because it is more than a day old` : 'implied vol against strike, one curve per expiry');
      if (old && !('opt.smile' in foldMap())) d.open = false; };
    const smSym = SMILE_SYMS.find(k => OPV.idOf(k) === id), smBox = el('opt-smile'), smNone = el('opt-smile-none');
    if (smBox && smNone) {
      smBox.hidden = !smSym; smNone.hidden = !!smSym;
      smNone.textContent = smSym ? '' : `No IV smile for ${name}. The smile needs a live Cboe chain with many strikes: S&P 500, Nasdaq 100 and Russell 2000 only. The terrain above can draw a rougher one for this market from CME settlements, once a day; the skew table reads the same settlements.`;
      if (smSym) { if (!T.smile) { try { T.smile = mountSmile(smBox.querySelector('[data-sm="root"]'), { sym: smSym, fixed: true, sourceHtml: j => { smileAge(j); return OPV.smileSourceHtml(j); },
        // no Cboe chain: the CME at-the-money term structure from the same nightly capture, labelled as such
        fallback: k => { const ts = store?.[k]?.ivTermStructure; return ts?.points?.length ? { points: ts.points.map(p => [p.dte, p.iv]), asOf: store[k].savedAt ?? null } : null; } }); } catch (e) { console.warn('smile', e); } } else T.smile.setSym(smSym); }
    }
    // option lines
    drawLines(id);
    // the path
    if (OPV.PATH_MARKETS.includes(id) && tIds.includes(id)) drawPath(id);
    else { const box = el('opt-path'); if (box) box.innerHTML = `<div class="ch"><span class="lbl">The path · ${h(name)}</span></div><p class="muted" style="margin:0">No path for ${h(name)}: the Swing Map covers ${h(OPV.PATH_MARKETS.map(nameOf).join(', '))}.</p>`; }
    // the all-market panels: mark the chosen market
    root.querySelectorAll('#opt-pos [data-pair], #opt-dl [data-pair]').forEach(b => { b.style.outline = b.dataset.pair === id ? '2px solid var(--pur2)' : ''; });
  };
  // the all-market tables keep the rows of the open sub-section (the index rows sit under Equity index options)
  const drawTables = () => {
    const g = T.optGroup;
    const pos = el('opt-pos'); if (pos) { pos.innerHTML = OPV.positioningHtml(oi ? { ...oi, pairs: OG.rowsFor(g, oi.pairs ?? [], r => OPV.idOf(r.pair)) } : oi, hist, { fronts }); goPair(pos); }
    const dl = el('opt-dl'); if (dl) { dl.innerHTML = OPV.dealersHtml(core?.data?.markets ? { ...core, data: { ...core.data, markets: Object.fromEntries(OG.rowsFor(g, Object.values(core.data.markets), m => OPV.idOf(m.key)).map(m => [m.key, m])) } } : core); goPair(dl); }
  };
  // show the open sub-section's panels (the rest stay in the page, one click away), the pills and the note
  const showGroup = () => {
    const g = T.optGroup;
    root.querySelectorAll('[data-optgrp]').forEach(b => { const on = b.dataset.optgrp === g; b.setAttribute('aria-selected', String(on)); b.setAttribute('aria-pressed', String(on)); b.tabIndex = on ? 0 : -1; });
    // a panel is drawn only when its SECTION is open and its MARKET CLASS allows it (js/terminal/optionsSections.js shows)
    for (const id of OG.ALL_PANELS) { const p = root.querySelector(`.sfc[data-surface="${id}"]`); if (p) p.style.display = OSE.shows(T.optSection, id, x => OG.shows(g, x)) ? '' : 'none'; }
    { const tb = el('opt-tape'); if (tb) { let ls = null; try { ls = localStorage; } catch { /* private window */ } T.optTape ??= attachTape({ host: tb, store: ls, getJson }); T.optTape.show(T.optSection === 'flow'); } }
    root.querySelectorAll('[data-opt-guest]').forEach(p => { p.style.display = OSE.guestsOf(T.optSection).includes(p.dataset.surface) ? '' : 'none'; });
    { const hd = root.querySelector('[data-opt-hand]'); if (hd) hd.style.display = T.optSection === 'read' ? '' : 'none'; }
    root.querySelectorAll('[data-optsec]').forEach(b => { const on = b.dataset.optsec === T.optSection; b.setAttribute('aria-selected', String(on)); b.setAttribute('aria-pressed', String(on)); b.tabIndex = on ? 0 : -1; });
    const sn = el('opt-sec-note'); if (sn) sn.textContent = OSE.noteOf(T.optSection);
    // the address names the open section, so a reload or a shared link lands on it (2026-12-29)
    if (T.tab === 'options' && /^(#tab\/options(\/.*)?)?$/.test(location.hash) && location.hash !== `#tab/options/${T.optSection}`) { try { history.replaceState(null, '', `#tab/options/${T.optSection}`); } catch { /* a sandboxed frame */ } }
    const note = el('opt-grp-note'); if (note) note.textContent = g === 'fx' ? 'FX and commodity options: the live gamma chart, risk reversals, the option lines, the terrain and path of the market you pick, calls against puts and dealer hedging. The S&P, Nasdaq, Dow and Russell boards (gamma terrain, the IV smile, the VIX) are under Equity index options.' : 'Equity index options: gamma and open interest for the S&P 500, Nasdaq 100, Dow and Russell 2000, the IV smile from the Cboe index chains, dealer hedging and the VIX fear gauge.';
    markets = OG.marketsFor(g, allMarkets); T.optMkt = OG.pickMarket(g, allMarkets, T.optMkt); fillSel();
    drawTables(); drawSkew();
  };
  // the skew board keeps the open sub-section's rows too: FX and commodities under FX, the Nasdaq and S&P under Equity index (OG.skewFor)
  const drawSkew = () => {
    const skb = el('opt-skew'); if (!skb || typeof E === 'undefined' || !E) return;
    E['options-skew'] ??= sk;
    const s = OG.skewFor(T.optGroup, E['options-skew'], r => OPV.SKEW_TO_ID[r.id] ?? OPV.idOf(r.pair));
    skb.innerHTML = s?.ok && !s.rows.length ? `<div class="card muted">No options skew for ${T.optGroup === 'index' ? 'the equity indices' : 'FX or commodities'} in the latest pull.</div>` : globalThis.skewHtml?.(s) ?? '';
  };
  if (!root.dataset.grpBound) {
    root.dataset.grpBound = '1';
    root.addEventListener('click', e => { const b = e.target.closest?.('[data-optgrp]'); if (!b || b.dataset.optgrp === T.optGroup) return; T.optGroup = OG.pickGroup(b.dataset.optgrp); try { localStorage.setItem(OG.LS_KEY, T.optGroup); } catch { /* private window */ } T.optRedraw?.(); try { const sl = globalThis.deskSelection; if (sl?.linked?.() && T.optMkt && sl.get?.().inst !== T.optMkt) sl.set({ inst: T.optMkt }, 'ui'); } catch { /* no shared selection */ } });
    root.addEventListener('keydown', e => { const b = e.target.closest?.('[data-optgrp]'); if (!b || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); const next = OG.GROUP_IDS.find(x => x !== b.dataset.optgrp); root.querySelector(`[data-optgrp="${next}"]`)?.click(); root.querySelector(`[data-optgrp="${next}"]`)?.focus(); });
    root.addEventListener('click', e => { const b = e.target.closest?.('[data-optsec]'); if (!b || b.dataset.optsec === T.optSection) return; T.optSection = OSE.pickSection(b.dataset.optsec); try { localStorage.setItem(OSE.LS_KEY, T.optSection); } catch { /* private window */ } T.optRedraw?.(); root.querySelector('#opt-mkt-bar')?.scrollIntoView({ block: 'nearest' }); });
    root.addEventListener('keydown', e => { const b = e.target.closest?.('[data-optsec]'); if (!b || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); const ks = OSE.SECTION_KEYS, i = ks.indexOf(b.dataset.optsec); const next = ks[(i + (e.key === 'ArrowRight' ? 1 : ks.length - 1)) % ks.length]; root.querySelector(`[data-optsec="${next}"]`)?.click(); root.querySelector(`[data-optsec="${next}"]`)?.focus(); });
  }
  T.optRedraw = Object.assign(() => { showGroup(); drawMarket(); }, { book: drawBookPanels, ahead: drawAhead });   // a function that also carries the two width redraws watchBox calls (assigning a bare function here dropped them)
  showGroup();
  // the level, percentile and ratio are the core risk state's (the risk chip's figures): read once, then the card is drawn again with it
  const vixPre = () => { const c = T.coreRisk?.data?.components?.vixLevel, l = (hist?.vix?.vix ?? []).at(-1), v = Number.isFinite(c?.level) ? c.level : l?.value, d = Number.isFinite(c?.level) ? c.asOf : l?.date; if (Number.isFinite(v)) setPreview('opt.vix', `VIX ${v.toFixed(1)}${d ? ` on ${h(dMon(d))}` : ''}${Number.isFinite(c?.pct1y) ? `, above ${Math.round(c.pct1y)}% of the past year` : ''}`); };
  vixPre();
  const vx = el('opt-vix'); if (vx) { vx.innerHTML = OPV.vixHtml(hist, T.coreRisk ?? null) || '<div class="card muted">No VIX series.</div>';
    if (!T.coreRisk && !T.coreRiskAsked) { T.coreRiskAsked = true; J('/api/core/risk-state').then(r => { if (r?.ok) { T.coreRisk = r; vixPre(); const e2 = el('opt-vix'), h2 = OPV.vixHtml(hist, r); if (e2 && h2) e2.innerHTML = h2; } }).catch(() => {}); } }
  const drawPath = async (inst, anchor = T.optAnchor ?? 'gammaCentre') => {
    const box = el('opt-path'); if (!box) return;
    box.innerHTML = loading(`the ${inst} path`);
    // the source (CME, the Cboe chain, or both) is kept for the session; a market without a Cboe book reads CME
    const src = OPV.pathSourceFor(inst, T.optSrc);
    // each expiry dated from its contract code, days counted from today, and today's expired books dropped (js/optionExpiry.js)
    const sm = OPV.freshExpiries(OPV.placeExpiries(await J(`/api/swing-map?inst=${encodeURIComponent(inst)}${src !== 'cme' ? `&source=${src}` : ''}`), (store ?? {})[Object.keys(store ?? {}).find(k => OPV.idOf(k) === inst)]));
    if (T.optMkt !== inst) return;   // the market changed while this loaded
    let walk = null;
    const o = (T.optWalk ??= { ...OPV.WALK_OPTS_DEFAULT });   // the walk options (Swing Map's), kept for the session
    try { if (sm?.ok) walk = OPV.expiryMarks(sm.expiries ?? [], OPV.walkOptsFor(sm, anchor, o)); } catch (e) { console.warn('options walk', e); }
    // drawn at the card's own width, so a phone gets full-size text rather than a shrunken chart
    const width = Math.max(300, (box.clientWidth || 460) - 26), view = (T.optPathView ??= {});   // zoom, range and "hide small books", kept for the session
    view.hideSmall ??= window.innerWidth < 600;
    box.innerHTML = OPV.pathHtml(sm, inst, { walk, anchor, width, o, hideSmall: view.hideSmall, pickMarket: false, book: Object.values(core?.data?.markets ?? {}).find(m => OPV.idOf(m.key) === inst) ?? null });
    try { mountPathChart(box, { sm, walk, anchor, o, width, inst, state: view }); } catch (e) { console.warn('path chart zoom', e); }
    box.querySelectorAll('[data-wopt]').forEach(c => (c.onchange = () => { o[c.dataset.wopt] = c.checked; drawPath(inst, T.optAnchor ?? anchor); }));
    const pq = box.querySelector('#opt-path-src'); if (pq) pq.onchange = () => { T.optSrc = pq.value; drawPath(inst, T.optAnchor ?? anchor); };
    const pa = box.querySelector('#opt-path-anchor'); if (pa) pa.onchange = () => { T.optAnchor = pa.value; drawPath(inst, pa.value); };
  };
  drawMarket();
  // the crowd figures of the lead line (the Positioning tab's own two payloads), and the option walls that arrived from Macro (its own payload): read once per visit, cached
  Promise.all([J('/api/cot-state').catch(() => null), J('/api/oanda-book/history').catch(() => null)]).then(([c, b]) => { T.optCot = c?.instruments ? c : null; T.optBook = b?.instruments ? b : null; drawLead(T.optMkt); if (T.srz?.data) drawSrZones(T.optMkt).catch(() => {}); }).catch(() => {});
  J('/api/markets-extra').then(mx => { const w = el('opt-walls'); if (!w) return; const t = mx ? globalThis.paperBoardById?.('panel.macro.walls', { 'markets-extra': mx }) ?? '' : ''; w.innerHTML = t || '<div class="card muted">The option-wall distances did not load.</div>';
    T.optWalls = mx ?? null; wallsPre(T.optMkt); }).catch(() => {});
  // follow the linked market while the tab is in view (js/terminal/pairPlanCore.js followLinked). A market pressed on another tab is picked up when this tab is next opened:
  // the tab is drawn again on every open and reads the linked market first, so nothing is fetched or drawn while it is hidden
  T.optFollowOff?.(); T.optFollowOff = PP.followLinked(n => { if (n === T.optMkt) { paintLinked(); return; } if (T.tab !== 'options') return; T.optMkt = n; T.optGroup = OG.groupOf(n); try { localStorage.setItem('deskOptMarket', n); } catch { /* ignore */ } T.optRedraw?.(); }, { accepts: n => allMarkets.includes(n) });
  T.optLinkOff?.(); T.optLinkOff = globalThis.deskSelection?.subscribe?.(() => paintLinked()) ?? null;
  if (!root.dataset.linkBound) { root.dataset.linkBound = '1'; root.addEventListener('click', e => {
    if (e.target.closest?.('[data-pp-link]')) { const sl = globalThis.deskSelection; if (!sl) return; const on = !sl.linked(); sl.setLinked(on, 'ui'); if (on) sl.set({ inst: T.optMkt }, 'ui'); return; }
    const g = e.target.closest?.('[data-opt-hand] [data-pp-go]')?.dataset.ppGo; if (!g) return;
    if (g === 'pair') openPair(T.optMkt); else (g.startsWith('g:') ? document.querySelector(`#tabsMerged button[data-g="${g.slice(2)}"]`) : document.querySelector(`#tabs [data-t="${g}"]`))?.click();
  }); }
  // 2026-12-29: the bar's price, the gamma state, the read and the lines were read once per visit and kept while the tab stood open. Read again every five minutes while the tab is in view.
  clearInterval(T.optRefresh);
  T.optRefresh = setInterval(async () => {
    if (T.tab !== 'options' || document.hidden || globalThis.__deskAsof?.active) return;
    for (const u of ['/api/core/oi', '/api/oi-today']) delete T.cache[u];
    const [c2, o2] = await Promise.all([J('/api/core/oi').catch(() => null), J('/api/oi-today').catch(() => null)]);
    if (!c2?.data?.markets) return;
    core = c2; if (o2?.ok) { oi = o2; rows = oi.pairs ?? []; }
    const id = T.optMkt; drawHead(id); drawLines(id);
    if (T.gammaLive) { T.gammaLive.gamma = coreOf(id)?.gamma ?? null; T.gammaLive.core = coreOf(id); }
  }, 5 * 60_000);
  if (!T.optResize) { let last = window.innerWidth; T.optResize = true; window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - last) > 60 && el('options') && !el('options').hidden && OPV.PATH_MARKETS.includes(T.optMkt)) { last = window.innerWidth; drawPath(T.optMkt); } }); }
}
// ═════════════════════════════════════════════ NEWS TAB ═════════════════════════════════════════════
// The wire as a scannable list (js/terminal/newsView.js): top stories, filters, newest first; refreshed every 2 min
// while the tab is open. The Pair tab's "Latest news" card and the Assets cards' "latest:" line read the same feed.
const NS = { tier: 2, keys: [], market: null, onlyBook: false, q: '', items: null, at: 0, updatedAt: null, err: null, timer: null, loading: null };
const NEWS_EVERY_MS = 120_000;
function newsFeed(force = false) {
  if (!force && NS.items && Date.now() - NS.at < NEWS_EVERY_MS - 5_000) return Promise.resolve(NS.items);
  return (NS.loading ??= getJson('/api/desk-news?hours=72&tier=3').then(r => {
    // the read cut to the currencies each title names, the markets capped at the book + 3, near-identical stories folded (newsView.tidyHeadline / dedupeNews)
    if (r?.ok) { NS.raw = r.items ?? []; NS.items = newsTidyAll(NS.raw); globalThis.deskStoryLoad?.(); NS.at = Date.now(); NS.updatedAt = r.updatedAt ?? null; NS.err = null; } else NS.err = r?.error ?? 'not available';
    newsPrinted();
    return NS.items ?? [];
  }).finally(() => { NS.loading = null; }));
}
// the calendar's printed rows, so a headline about a print shows actual against consensus beside it (newsView.printFor); every 10 min at most
function newsPrinted() {
  if (Date.now() - (NS.printedAt ?? 0) < 10 * 60e3) return;
  NS.printedAt = Date.now();
  getJson('/api/calendar-feed').then(c => { NS.printed = c?.printed?.rows ?? null; if (T.tab === 'news') drawNews(); globalThis.repaintWireCard?.(); }).catch(() => {});
}
// the stance ("supports / against your card") is worked out against the cards on the page: the kept bias system's calls (js/terminal/callOfRecord.js)
// the checks need the day's prices and strengths; when those arrive after the headlines, or are read again, the headlines are checked again and what shows them is redrawn (2026-12-31:
// headlines that came first were never checked at all)
globalThis.deskStoryLoaded = () => { if (NS.raw) { NS.items = newsTidyAll(NS.raw); if (T.tab === 'news') drawNews(); } globalThis.repaintWireCard?.(); };
const newsTidyAll = items => { const bk = liveBook(); return checkItems(NV.dedupeNews((items ?? []).map(x => NV.tidyHeadline(x, Object.keys(D?.cards ?? {}).length ? bk : null))), globalThis.deskStoryInputs?.() ?? null); };
const liveBook = () => Object.fromEntries(Object.entries(D?.cards ?? {}).filter(([, x]) => (DIR[x.rating] ?? 0) !== 0 && (x.call || x.size > 0)).map(([k, x]) => [k, x.rating]));   // the kept system's long and short calls (no size)
function drawPairNews(box, n, c) {
  const live = c && (DIR[c.rating] ?? 0) !== 0 && (c.call || c.size > 0) ? c.rating : null;
  box.innerHTML = NS.items ? NV.pairCard(NS.items, n, { rating: live, now: Date.now(), name: nice(n) }) : `<div class="ch"><span class="lbl">Latest news for ${h(nice(n))}</span></div><p class="muted">The news wire is not available right now${NS.err ? ` (${h(NS.err)})` : ''}.</p>`;
  box.querySelector('[data-news-more]')?.addEventListener('click', e => { e.preventDefault(); openNews({ market: n }); });
}
function openNews({ market = null } = {}) {
  if (market) { NS.market = market; NS.keys = NV.newsKeysFor(market); NS.tier = Math.max(NS.tier, 2); }
  const b = document.querySelector('#tabs [data-t="news"]');
  if (b && b.getAttribute('aria-selected') !== 'true') b.click(); else renderNews();
  window.scrollTo?.({ top: 0 });
}
async function renderNews() {
  const root = el('news'); if (!root) return;
  if (!root.dataset.built) {
    root.dataset.built = '1';
    root.innerHTML = `<div class="card glow"><div class="tt-head"><span class="lbl">News</span><h2 style="flex-basis:100%">The wire</h2><span class="r"><span class="muted" id="nt-upd"></span><button class="btn" data-newsrec style="padding:3px 8px" title="How often the market moved the way the direction read implied, beside the same count at unrelated times">Track record</button></span></div>
<div id="nt-rank"></div><div data-lnk="news"></div><div id="nt-top"></div><div id="nt-f"></div><div id="nt-n" class="muted" style="margin-bottom:4px"></div><div id="nt-list">${loading('the wire')}</div><details class="pfold" data-k="news-saved"><summary><h2>Saved searches</h2><span class="lbl">keep a filter under a name; needs a desk login</span></summary><div id="nt-saved" data-surface="panel.news.saved"></div></details>
<p class="tt-note">Headlines from the last 72 hours. The top stories are the ones rated market-moving in the last 24 hours, or since the last trading day began while the markets are shut; under them, one card a story or subject with its newest headline, then the headlines on their own. A chip names a currency or market the headline is about, and a market chip opens its Pair page. No up or down arrow is drawn: on this wire's own record the direction read was right as often as chance (Track record keeps the count). The sending settings (Telegram feeds, shared channel) moved to More, Data status. Context, never a signal.</p></div>`;
    root.querySelector('[data-newsrec]').onclick = () => globalThis.newsRecord?.();
    // the sending settings moved to More, Data status (site map 2.18, 30 Dec 2026): the same two windows, opened from there (js/terminal/dataStatusView.js)
    el('nt-list').addEventListener('click', e => { const p = e.target.closest?.('[data-nt-pair]'); if (p) { e.preventDefault(); openPair(p.dataset.ntPair); } });
    el('nt-list').addEventListener('keydown', e => { const p = e.key === 'Enter' ? e.target.closest?.('[data-nt-pair]') : null; if (p) openPair(p.dataset.ntPair); });
    globalThis.deskNewsSavedMount?.(el('nt-saved'));   // the saved-searches bar (preview feature; js/terminal/newsSearchView.js)
    const f = el('nt-f');
    // the arrows' own record, read once per visit, in one line beside them (it used to sit behind the button only)
    getJson('/api/desk-news/record').then(r => { const t = r?.ok === false ? '' : NV.recordLine(r); if (t) { NS.record = t; drawNews(true); } }).catch(() => {});
    f.addEventListener('click', e => {
      if (e.target.closest('[data-nt-rec]')) { e.preventDefault(); globalThis.newsRecord?.(); return; }
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ntTier) NS.tier = +b.dataset.ntTier;
      else if (b.dataset.ntKey !== undefined) { const k = b.dataset.ntKey; NS.market = null; NS.keys = !k || (NS.keys.length === 1 && NS.keys[0] === k) ? [] : [k]; }
      else if (b.dataset.ntPreset !== undefined) NS.preset = NS.preset === b.dataset.ntPreset ? null : b.dataset.ntPreset;
      else if (b.dataset.ntClear !== undefined) { NS.market = null; NS.keys = []; }
      else return;
      drawNews(true);
    });
    f.addEventListener('change', e => { if (e.target.matches('[data-nt-book]')) { NS.onlyBook = e.target.checked; drawNews(); } });
    f.addEventListener('input', e => { if (e.target.matches('[data-nt-q]')) { NS.q = e.target.value; drawNews(); } });
  }
  drawNews(true);
  if (!NS.items) el('nt-list').innerHTML = loading('the wire');
  await newsFeed();
  drawNews(true);
  clearInterval(NS.timer);
  NS.timer = setInterval(async () => { if (T.tab !== 'news' || document.hidden) return; await newsFeed(true); drawNews(); }, NEWS_EVERY_MS);
}
// the News filter, readable and settable from outside (saved searches, js/terminal/newsSearchView.js)
globalThis.deskNewsChannel = () => NCV.mount({ open: openModal }).show();
globalThis.deskNews = {
  state: () => ({ tier: NS.tier, keys: [...NS.keys], onlyBook: NS.onlyBook, q: NS.q }),
  apply: st => { NS.market = null; NS.preset = null; NS.tier = [1, 2, 3].includes(+st?.tier) ? +st.tier : 2; NS.keys = (Array.isArray(st?.keys) ? st.keys : []).filter(k => NV.NEWS_KEYS.includes(k)); NS.onlyBook = !!st?.onlyBook; NS.q = String(st?.q ?? ''); drawNews(true); },
};
function drawNews(filters = false) {
  if (!el('nt-list')) return;
  const now = Date.now();
  if (!NS.items) { if (filters) el('nt-f').innerHTML = NV.filtersHtml(NS); if (NS.err) el('nt-list').innerHTML = `<p class="muted">The news wire is not available right now (${h(NS.err)}).</p>`; return; }
  const xs = NV.filterNews(NS.items, { tier: NS.tier, keys: NS.keys, onlyBook: NS.onlyBook, book: liveBook(), q: NS.q }).filter(x => NV.inPreset(x, NS.preset));
  if (filters) el('nt-f').innerHTML = NV.filtersHtml(NS);
  // shut: the last trading day's big headlines stay at the top, and the ranking names the day its prices are from
  const live = globalThis.liveLayer?.payload?.() ?? null, shut = lastDay(live, now);
  el('nt-rank').innerHTML = NV.rankHtml(live, shut ? `on ${shut}` : 'today');
  keepFolds(el('nt-top'), () => { el('nt-top').innerHTML = NV.topStripHtml(NS.items, now, shut ? { from: Date.parse(`${live.date}T00:00:00Z`), name: shut } : null); });
  // grouped by story (js/terminal/newsStories.js): one card per story, the rest of its headlines one click away; a story the reader opened stays open across the refresh
  NS.openStories ??= new Set();
  if (!el('nt-list').dataset.storyWired) { el('nt-list').dataset.storyWired = '1'; el('nt-list').addEventListener('toggle', e => { const s = e.target.closest?.('.nt-story')?.dataset.story; if (!s || !e.target.matches?.('.nt-story-more')) return; if (e.target.open) NS.openStories.add(s); else NS.openStories.delete(s); }, true); }
  // the lone headlines are one fold; it opens by itself when the reader has narrowed the wire (a market, a word, a quick view), and the choice made by hand is remembered
  if (NS.singles === undefined) { try { NS.singles = localStorage.getItem('desk.news.singles.v1'); } catch { NS.singles = null; } }
  if (filters) NS.shutNow = false;
  const narrowed = !NS.shutNow && !!(NS.q || NS.keys.length || NS.preset || NS.onlyBook);
  if (!el('nt-list').dataset.loneWired) { el('nt-list').dataset.loneWired = '1'; el('nt-list').addEventListener('click', e => { const s = e.target.closest?.('.nt-singles > summary'); if (!s) return; NS.singles = s.parentElement.open ? 'shut' : 'open'; NS.shutNow = NS.singles === 'shut'; try { localStorage.setItem('desk.news.singles.v1', NS.singles); } catch { /* private window */ } }); }
  el('nt-list').innerHTML = NV.storyListHtml(xs, { now, printed: NS.printed, open: NS.openStories, board: true, singlesOpen: narrowed || NS.singles === 'open' });
  el('nt-n').textContent = `${NV.storyCountText(NV.groupStories(xs, { topics: true }))}${NS.onlyBook ? `. ${NV.bookNote(liveBook(), xs.length, nice)}` : ''}`;
  el('nt-upd').textContent = NS.updatedAt ? `wire ${new Date(NS.updatedAt).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })} London · refreshes every 2 min` : '';
}

// the Assets cards were drawn before this module loaded: draw them again once so each gets its "latest:" line
const assetsNews = () => { if (typeof assets === 'function' && D?.cards && D.news?.length && !document.querySelector('#assets .nt-latest')) assets(); };
const RENDER = { today: renderToday, pair: renderPair, deep: renderDeep, changed: renderChanged, options: renderOptions, news: renderNews, assets: assetsNews,
  // the Trader's Read: the podcast hosts' eight questions and checks on the desk's own chain (js/traderRead.js)
  read: () => import('./traderReadView.js').then(V => V.render(el('read'), { getJson, openModal })).catch(e => { el('read').innerHTML = `<div class="card"><p class="muted">The Trader's Read did not load: ${h(e.message)}</p></div>`; }),
  // the Info map: every information family the repo holds against what the terminal draws (js/infoMap.js, built by scripts/build_info_map.mjs)
  infomap: () => import('./infoMapView.js').then(V => { const r = el('infomap'); if (!r.dataset.built) { r.dataset.built = '1'; V.mount(r); } }).catch(e => { el('infomap').innerHTML = `<div class="card"><p class="muted">The Info map did not load: ${h(e.message)}</p></div>`; }),
  // the Data status tab (owner only): stopped and late data, sorted by who has to act (js/terminal/dataStatusView.js)
  datastatus: () => import('./dataStatusView.js').then(V => V.mount(el('datastatus'), { getJson })).catch(e => { el('datastatus').innerHTML = `<div class="card"><p class="muted">Data status did not load: ${h(e.message)}</p></div>`; }),
  // the Replay tab (the time machine): pick a London session and play it forward; the view loads on first use (js/terminal/replayView.js)
  replay: () => import('./replayView.js').then(V => V.mount(el('replay'))).catch(e => { el('replay').innerHTML = `<div class="card"><p class="muted">The Replay tab did not load: ${h(e.message)}</p></div>`; }),
  // the Media tab (owner only): every H.E.L.I.X. video by day and the podcast player (js/terminal/mediaView.js, GET /api/helix/media); mounted once, kept while you switch tabs
  media: () => { const r = el('media'); if (r.dataset.built) { r.__mxWake?.(); return; } r.dataset.built = '1'; import('./mediaView.js').then(V => V.mount(r, { variant: 'desk' })).catch(e => { r.dataset.built = ''; r.innerHTML = `<div class="card"><p class="muted">The Media tab did not load: ${h(e.message)}</p></div>`; }); },
  corr: () => import('./corrView.js').then(V => V.render(el('corr'), { getJson, book: () => D })).catch(e => { el('corr').innerHTML = `<div class="card"><p class="muted">Correlations &amp; hedges did not load: ${h(e.message)}</p></div>`; }) };
globalThis.onTerminalTab = t => { T.tab = t; if (t !== 'today') stopLive(); if (t !== 'news') { clearInterval(NS.timer); NS.timer = null; } if ((t !== 'pair' && /pair=/.test(location.hash)) || (t !== 'deep' && /^#deep/.test(location.hash))) history.replaceState(null, '', location.pathname + location.search); try { RENDER[t]?.(); } catch (e) { console.warn('terminal tab', t, e); } };
globalThis.openPairPage = openPair;
// The address a tab shows when it is opened without one of its own (desk-terminal.html, the tab handler): the market on the Pair and Deep dive pages, the last
// replay moment, the Options section. A tab that cannot name its view yet gets #tab/<id>, and its renderer writes the full address once it knows.
globalThis.deskTabAddress = t => {
  if (t === 'pair' && T.pair) return pairHash(T.pair);
  if (t === 'deep' && T.pair && T.deepSection) return deepHash(T.pair, T.deepSection);
  if (t === 'replay' && globalThis.__replayHash) return globalThis.__replayHash;
  if (t === 'options') { let s = T.optSection; if (!s) { try { s = OSE.pickSection(localStorage.getItem(OSE.LS_KEY)); } catch { s = OSE.DEFAULT_SECTION; } } return `#tab/options/${s}`; }
  if (t === 'overview') return globalThis.deskOverviewSections?.hash?.() ?? null;
  if (t === 'today') return '#tab/chain';   // the Chain tab: its raw id is the group's name, its address is its own (desk-terminal.html TAB_ALIAS reads it back)
  return null;
};
// The time machine moved to another moment: every answer kept here is for the old one. Drop them and redraw the tab on screen, so no board keeps the
// earlier moment's "no record at ..." line or the live span (2026-12-29).
addEventListener('deskasof', () => {
  T.cache = {}; T.chain.inputs = null; T.chain.loading = null; T.chain.fed = null; T.chain.read = {}; T._watch = null; T._grRec = null;
  for (const id of ['today', 'changed']) { const r = el(id); if (r) delete r.dataset.built; }
  try { if (T.tab && RENDER[T.tab] && ['today', 'changed'].includes(T.tab)) RENDER[T.tab](); } catch (e) { console.warn('asof redraw', e); }
});
// Back / Forward (or a pasted link) onto another Options section while the tab is up: open that section
addEventListener('hashchange', () => { const w = location.hash.match(/^#tab\/options\/([a-z]+)/i)?.[1]?.toLowerCase(); if (w && T.tab === 'options' && OSE.SECTION_KEYS.includes(w) && w !== T.optSection) { T.optSection = w; try { localStorage.setItem(OSE.LS_KEY, w); } catch { /* private window */ } T.optRedraw?.(); } });
installReplayLink();                               // globalThis.openReplay(inst, ts) and the #replay/NQ/2026-11-12T14:30 deep link
// the asset card pop-up (desk-terminal.html assetCard) carries the same Analyse box
globalThis.analyseBoxHtml = AAV.boxHtml;
globalThis.mountAnalyse = box => AAV.mount(box).catch(e => console.warn('analyse', e));
globalThis.openNewsTab = openNews;
// the Assets cards' one-line latest headline (desk-terminal.html assetCard reads it; D.news is tier 1-2, 24 h)
// nowU = the day's move from the open: with it the line says when price has gone the other way (2026-12-30: the wrapper dropped it, so no card ever said it)
globalThis.newsChecked = items => checkItems(items ?? [], globalThis.deskStoryInputs?.() ?? { live: globalThis.liveLayer?.payload?.() ?? null });
globalThis.newsLatestLine = (items, inst, rating, nowU) => NV.latestLine(globalThis.newsChecked(items), inst, rating, nowU ?? null);
// the ONE RULE for an earlier day's forecast lines (js/terminal/forecastRecord.js), for the asset cards, their pop-up chart and the sparklines: null = today's, else the day they are of
globalThis.deskOldLines = (card, inst) => { const was = oldForecast(card?.levels, globalThis.liveLayer?.move?.(inst) ?? null); return was ? { was, day: lineDay(card.levels.date), note: oldLinesNote(card.levels.date) } : null; };
// the Overview wire card (desk-terminal.html wireCard): the same tidied read, and the book line worked out from the arrows and the cards
globalThis.newsTidyAll = newsTidyAll;
globalThis.newsStories = NV.groupStories;   // the Overview wire card groups by story the same way
globalThis.newsRecordHtml = NV.recordHtml;
globalThis.newsBookNote = NV.bookNoteHtml;
globalThis.newsPrintChip = x => NV.printChip(NV.printFor(x, NS.printed));
globalThis.newsMixedRead = NV.mixedRead;
newsPrinted();
function fromHash() {
  const go = backTarget({ hash: location.hash, tab: T.tab, from: T.tab === 'deep' ? T.deepFrom : T.pairFrom });
  if (go?.pair) { if (go.pair !== T.pair || T.tab !== 'pair') openPair(go.pair, { fromHistory: true }); }
  else if (go?.deep) { if (deepOn()) openDeep(go.deep.inst ?? T.pair, go.deep.section, { fromHistory: true }); }
  else if (go?.tab) document.querySelector(`#tabs [data-t="${go.tab}"]`)?.click();
}
addEventListener('hashchange', fromHash);
if (/pair=|^#deep/.test(location.hash)) fromHash();
else { const sel = document.querySelector('#tabs [aria-selected="true"]')?.dataset.t; if (RENDER[sel]) globalThis.onTerminalTab(sel); }
// the Macro tab's short-term fair value table (desk-terminal.html driverBlocks(), a classic script) reads this
globalThis.stfvHtml = FVV.stfvTable;
// the Macro tab's central-bank statement board (desk-terminal.html enrichMacro, a classic script) reads this
globalThis.cbBoardHtml = CBV.boardHtml;
globalThis.cbToneStrip = CBV.toneStrip;   // the Currency modal's tone timeline (js/terminal/toneTimelineView.js)
globalThis.acBoardHtml = ACV.boardHtml;
globalThis.llGridHtml = LLV.gridHtml;
// the Macro tab's Rates & policy board (desk-terminal.html enrichMacro): the curve, its slopes, the priced Fed path beside them
// CORE BRAIN (2026-12-03): core = /api/core/cb-pricing data.banks; the policy-path card reads the core's Fed path (fpWithCore); core null = no path card
globalThis.ratesBoardHtml = (rb, fp, gy, core, o = {}) => { try { return RBV.boardHtml(rb, core === undefined ? fp : fpWithCore(fp, core), gy, { esc, spk, sgn, ...o }); } catch (e) { console.warn('rates board', e); return ''; } };
// ...and the Fed path against the yields (js/fedPathYieldsCore.js): the priced path, the 2Y / 2s10s / 10Y and the Atlanta window odds, same dates
// the real-yield layer (js/terminal/realYieldsView.js): TIPS, breakevens and the AU indexed bond beside the nominal boards, behind a toggle
globalThis.realYieldsHtml = (ry, o = {}) => { try { return RYV.boardHtml(ry, o); } catch (e) { console.warn('real yields', e); return ''; } };
globalThis.macroMoreHtml = (E, extra) => macroMoreHtml(E, extra);
globalThis.macroMoreBoard = (key, E, extra) => macroMoreBoard(key, E, extra);
globalThis.plumbingChainHtml = pl => {
  if (typeof document !== 'undefined' && !document.getElementById('pl-css')) { const st = document.createElement('style'); st.id = 'pl-css'; st.textContent = PLUMBING_CSS; document.head.appendChild(st); }
  return plumbingChainHtml(pl);
};
globalThis.yieldGapHtml = (rows, o) => { try { const h = yieldGapHtml(rows, o); return h ? `<style>${YGV_CSS}</style>${h}` : ''; } catch { return ''; } }; globalThis.tenYearDay = ry => { try { return tenYearDay(ry, undefined, true); } catch { return ''; } };
globalThis.creditWords = creditWords; globalThis.creditTail = creditTail; globalThis.gapWithFx = gapWithFx; globalThis.gapLines = gapLines; globalThis.bvGlowLine = bvGlowLine;
globalThis.headlineWordsHtml = (which, inputs) => {
  if (typeof document !== 'undefined' && !document.getElementById('pl-css')) { const st = document.createElement('style'); st.id = 'pl-css'; st.textContent = PLUMBING_CSS; document.head.appendChild(st); }
  return headlineWordsHtml(which, inputs);
};
globalThis.macroSubs = MacroSubs;
globalThis.macroFoldLines = macroFoldLines;
// the sentences that lead a section, each one its own board's words: the board leaves its copy out when the section prints it (extra.sayAbove)
globalThis.macroSay = { curve: cb => { try { return cb?.ok ? describeCurve(cb) : null; } catch { return null; } }, curvePlain: (cb, rb) => { try { return plainCurve(cb, rb); } catch { return null; } }, releases: releasesSay, creditHtml: (cl, cb) => { try { const s = cl?.ok ? describeCredit(cl, cb?.ok ? cb : null) : null; return s ? creditSayHtml(s) : ''; } catch { return ''; } } };
globalThis.cbSummary = CbSummary;
globalThis.bpWhole = bpWhole;
globalThis.boeCurveAgeText = curveAgeText;
globalThis.yieldWaitReason = waitReason;
globalThis.clipWords = clipAtWord;
const ldnDay = (ms = Date.now()) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
globalThis.sessionsBehindToday = d => sessionsBehind(d, ldnDay());
// "Holidays this week: Christmas Day, Boxing Day": the closures from three days back to seven ahead, by name, or ''
globalThis.closuresNear = now => { const x = [...new Set(closuresBetween(ldnDay(now - 3 * 864e5), ldnDay(now + 7 * 864e5)).filter(c => /closed|holiday/.test(c.kind)).map(c => c.name))]; return x.length ? `Holidays around now: ${x.join(', ')}` : ''; };
globalThis.cbPricing = CbPricing;   // Macro > Rates & central banks: meeting-by-meeting pricing, all eight banks (/api/cb-pricing)
globalThis.riskFlagRetired = flagRetired;                       // a risk light retired from the boards (js/riskFlagStripCore.js): the Overview risk card leaves it out                                // Macro > Rates & central banks: the summary row per bank
globalThis.paperBoardById = (surface, E, line = '') => paperBoardById(surface, E, line);                // the paper-ideas boards (js/terminal/paperBoardsView.js): FOMC day, path gap, JGB, inflation, auctions, coverage, connectedness ...
globalThis.volClockHtml = VCV.boardHtml;                           // the Assets tab's vol clock board (js/terminal/volClockView.js)
globalThis.volClockMount = VCV.mount;
globalThis.overviewMoreHtml = overviewMoreHtml;                   // the Overview's live currency strength slot
globalThis.liveLayerMount = getAnalyst => { try { mountLive(getJson, getAnalyst); } catch (e) { console.warn('live layer', e); } };   // intraday overlay + the price read (js/terminal/liveLayerView.js)
globalThis.liveEmCell = liveEmCell; globalThis.liveWiderChip = liveWiderChip;
globalThis.ccyStrengthMount = () => { try { mountOverview(getJson); } catch (e) { console.warn('ccy strength', e); } };
globalThis.ccyStrengthSummary = () => { try { fillStrengthSummaries(getJson); } catch (e) { console.warn('ccy strength summary', e); } };   // the Assets tab's one line + link ([data-cs-sum])
globalThis.ccyStrengthSummary();   // a slot the page drew before this module loaded
// the Currencies tab's strength board: "who has out-run whom" under the live board (js/terminal/fxMatrixView.js); one mount at a time, the old one is stopped
let FXM = null;
globalThis.ccyMatrixMount = host => { try { FXM?.destroy?.(); FXM = null; if (host) FXM = mountFxMatrix(host, { fetchJson: getJson, win: window, doc: document, go: () => false }, { matrixOnly: true }); } catch (e) { console.warn('ccy matrix', e); } };   // the newer Macro boards (js/terminal/moreBoards.js)
globalThis.boePathHtml = (doc, extra = {}) => { try { return BOEV.boePathHtml(doc, { esc, ...extra }); } catch (e) { console.warn('boe path', e); return ''; } };
globalThis.fedYieldsHtml = (fp, rb, tp, core) => { try { return FYV.boardHtml(fp, rb, tp, { esc, ...(core !== undefined ? { core } : {}) }); } catch (e) { console.warn('fed path yields', e); return ''; } };
// a "source stale since" chip on the boards whose feed the Info map flags (js/terminal/staleChips.js), once the page has settled
setTimeout(() => import('./staleChips.js').then(m => m.install(document, window)).catch(e => console.warn('stale chips', e)), 8000);
dispatchEvent(new Event('terminalmodule'));   // every hook above now exists: the classic page repaints what it drew before they did (the Macro sections need macroSubs)
