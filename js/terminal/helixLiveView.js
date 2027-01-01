// js/terminal/helixLiveView.js: the Desk Terminal's HELIX LIVE tab (surface tab.live). Rebuilt 2026-12-23 (owner: "looks a little boring ... market checks,
// cycling the markets, news cycling across the bottom ... different panels ... like a news channel reporting live on my dashboard").
//
// A ROTATING PROGRAMME: a dozen screens (market checks, a candle chart with VWAP, the EMAs and the levels, headlines, level watch, VWAP stretch, the option
// book, US stocks and sectors, currency strength, the calendar) shown in turn, cut into when something happens. Three pure files do the thinking:
//   helixLiveCore.js    what changed on the live layer and the wire (forecast lines, data, the risk tape, headlines)
//   helixLiveProducer.js  how unusual a reading is, several markets as one story, the scorecard, the timeline's dots
//   helixLiveDesk.js    what changed on the scan (VWAP, levels, option levels, EMA crosses) and on US stocks; and the programme
//   helixLiveRelease.js release mode: the countdown, the number and the moves after it (/api/core/release-mode)
//   helixLiveScenes.js  the pictures
// WHAT HAPPENED TODAY comes from the server's day log (/api/core/live-desk, js/helixLiveRecorder.js), so the timeline under the picture is whole however late you tune in.
// This file polls, directs and speaks. It reads /api/market-live, /api/desk-news, /api/core/live-scan (+ /chart), /api/oi-today, /api/core/stock-tape,
// /api/events and /api/earnings-ahead, and ONLY while on air. NO MODEL CALL. It keeps running when another tab is open.
// DESCRIPTION ONLY, and every technical item carries what the desk's own tests found about it (helixLiveDesk.js RECORD).
import { plainLog, plainUnusual } from './helixLogPlain.js';
import * as H from './helixLiveCore.js';
import * as D from './helixLiveDesk.js';
import * as P from './helixLiveProducer.js';
import * as R from './helixLiveRelease.js';
import * as W from './helixLiveShow.js';
import { openByMarket } from '../core/callMarkets.js';
import { sceneHtml, drawChart, barsToChart } from './helixLiveScenes.js';
import { marketName } from './jarvisNames.js';
import { lastDay } from './shutDay.js';

const LS = 'helixLive:v1', MIN = 60_000, REVEAL_MS = 900, CHIPS = 16;
const FAMS = [['story', 'Several markets at once'], ['news', 'Headlines'], ['data', 'Data'], ['moves', 'Big moves and forecast lines'], ['vwap', 'VWAP'], ['level', 'Levels'], ['oi', 'Option levels'], ['ema', 'EMA crosses'], ['stocks', 'Stocks']];
const famOf = P.famOf;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fin = v => typeof v === 'number' && Number.isFinite(v);
const sg = (v, d = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}` : '–');
const cls = v => (fin(v) ? (v > 0.05 ? 'up' : v < -0.05 ? 'dn' : '') : '');
const safeHref = u => (/^https?:\/\/[^\s"'<>]+$/i.test(String(u ?? '')) ? String(u) : null);

/** The last n weekdays before today, newest first, as London dates; and a date in words. */
export function lastDays(t, n) { const out = []; for (let k = 1; out.length < n && k < 20; k++) { const d = new Date(t - k * 864e5), s = d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' }); if (new Date(`${s}T12:00:00Z`).getUTCDay() % 6) out.push(s); } return out; }
export const dayName = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export function mountHelixLive({ doc = document, win = window, fetchJson = null, now = () => Date.now() } = {}) {
  const sec = doc.getElementById('live');
  if (!sec || sec.dataset.mounted) return null;
  sec.dataset.mounted = '1';
  const getJson = fetchJson ?? (async url => { try { const r = await win.fetch(url, { credentials: 'same-origin' }); return await r.json(); } catch { return { ok: false, error: 'The server did not answer.' }; } });
  const tc = n => win.themeColor?.(n) || win.getComputedStyle(doc.documentElement).getPropertyValue(`--${n}`).trim();
  const DEF = { quiet: false, line: 'flip', focus: true, pace: 'normal', voice: 'off', readAll: false, chime: true, mute: [] };
  const prefs = (() => { try { return { ...DEF, ...(JSON.parse(win.localStorage.getItem(LS) || '{}') || {}) }; } catch { return { ...DEF }; } })();
  if (!Array.isArray(prefs.mute)) prefs.mute = [];
  const save = () => { try { win.localStorage.setItem(LS, JSON.stringify(prefs)); } catch { /* storage blocked */ } };

  // off air the picture is folded to a strip and the day's list, the only content then, is open under it
  sec.classList.add('hl-offair');
  sec.innerHTML = `<div class="hl-bar">
<button type="button" class="hl-air" id="hl-air" aria-pressed="false" title="Start or stop the channel. On air, it keeps running while you use other tabs."><span class="dot"></span><span id="hl-air-t">GO ON AIR</span></button>
<button type="button" class="hl-set" id="hl-set" aria-expanded="false">⚙ Settings</button>
<label class="keep">Voice <select id="hl-voice"><option value="off">Off</option><option value="browser">Browser voice (free)</option><option value="helix">Helix voice</option></select></label>
<label title="Off: the voice reads breaking items only. On: it reads every screen too."><input type="checkbox" id="hl-readall"> Read every screen</label>
<label>Pace <select id="hl-pace"><option value="fast">Fast</option><option value="normal">Normal</option><option value="slow">Slow</option></select></label>
<label title="The picture stays on Right now and changes only when something happens."><input type="checkbox" id="hl-quiet"> Quiet mode</label>
<label>News line <select id="hl-line"><option value="flip">One at a time</option><option value="scroll">Scrolling</option></select></label>
<label title="While you are on air and on this tab, the terminal's own price and headline carousels, the stress strip and the globe step aside. They come back when you go off air or change tab."><input type="checkbox" id="hl-focus"> Hide the terminal's tickers</label>
<label><input type="checkbox" id="hl-chime"> Chime</label>
<details class="hl-what"><summary>What breaks in</summary><div>${FAMS.map(([k, l]) => `<label><input type="checkbox" data-fam="${k}"> ${esc(l)}</label>`).join('')}</div></details>
<span class="hl-st" id="hl-st" role="status" aria-live="polite"></span></div>
<div class="hl-jump" id="hl-jump" aria-label="Play one screen now"><span>Play now, then carry on:</span>${[['story', 'Top story'], ...D.RUN].map(([k, l]) => `<button type="button" data-seg="${k}">${esc(l)}</button>`).join('')}</div>
<div class="hl-full" id="hl-full"><div class="hl-grid">
<div class="hl-screen" id="hl-screen">
<div class="hl-bg" aria-hidden="true"><i></i><i></i><i></i></div>
<div class="hl-top"><span class="hl-ck" id="hl-ck"></span><span class="hl-next" id="hl-next"></span><span class="hl-bug"><b>●</b> H.E.L.I.X. LIVE</span><button type="button" class="hl-fs" id="hl-fs" title="Full screen" aria-label="Full screen">⛶</button></div>
<div class="hl-mid"><div class="hl-stage" id="hl-stage"><div class="hl-scene" id="hl-scene"></div><div class="hl-chart" id="hl-chart" hidden><div class="hl-ch"><span class="n" id="hl-mn"></span><span class="p" id="hl-mp"></span><span class="v" id="hl-mv"></span><span class="k"><i class="vw"></i>VWAP <i class="ef"></i>20 EMA <i class="es"></i>50 EMA <i class="oi"></i>options</span></div><div class="cvw"><canvas id="hl-cv" aria-label="Today's candles with VWAP, averages and levels"></canvas></div></div><div class="hl-fl none" id="hl-fl" aria-live="off"></div></div>
<div class="hl-side" id="hl-side"></div></div>
<div class="hl-pg" aria-hidden="true"><i id="hl-pg"></i></div>
<div class="hl-l3" id="hl-l3"><div class="show"><b id="hl-sh1"></b><span id="hl-sh2"></span></div><div class="bd"><div class="k" id="hl-k"></div><div class="h" id="hl-h"></div><div class="s" id="hl-s"></div><div class="un" id="hl-un"></div><div class="rec" id="hl-rec"></div></div></div>
<div class="hl-cap" id="hl-cap"></div>
<div class="hl-news"><b>TOP NEWS</b><div class="w"><div class="hl-run1" id="hl-news"></div></div></div>
<div class="hl-crawl"><div class="hl-run1" id="hl-crawl"></div></div>
<div class="hl-sting" id="hl-sting"><span id="hl-sting-t"></span></div>
<div class="hl-off" id="hl-off"><h3>OFF AIR</h3><p>Helix Live tells the stories of the day market by market, with the facts flashing up as it goes, and cuts in when something happens: headlines, data, big moves, and prices reaching levels that traders watch.</p><button type="button" class="hl-air" id="hl-air2"><span class="dot"></span>GO ON AIR</button></div>
</div>
</div>
<div class="hl-tl" id="hl-tl" aria-label="Today so far: every event on a time line"><div class="ses" id="hl-ses"></div><svg id="hl-act" preserveAspectRatio="none" aria-hidden="true"></svg><div class="done" id="hl-done"></div><div class="trk" id="hl-trk"></div><div class="hrs" id="hl-hrs"></div><div class="tip" id="hl-tip" role="tooltip" hidden></div></div></div>
<details class="hl-list" open><summary id="hl-cnt" title="The server writes this list as the day runs and saves it every 15 minutes and before a restart. After a crash it can miss the minutes since the last save">Today's log</summary><p class="hl-leg" data-noexport><span class="f-news">headline</span><span class="f-data">data release</span><span class="f-moves">price move</span><span class="f-vwap">stretch from the day's average price</span><span class="f-oi">option strike</span><span class="f-ema">moving-average cross</span><span class="f-stocks">single stock</span><span class="f-story">story</span> <i>press a line to see it again · saved every 15 minutes, so after a server restart it can miss the last few minutes</i></p><div class="filters hl-days" id="hl-days" role="group" aria-label="Which day's log"></div><ol id="hl-log"></ol></details>
<div class="hl-board" id="hl-board" aria-label="Markets: click one to play its story"></div>
<p class="hl-note">What this is: a rolling description of today. Moves are measured against each market's own normal day, so they compare across markets. The average price and the busiest-price levels use OANDA's count of price changes, not traded volume. What it is not: a forecast, a signal or advice. Levels traders watch are shown because they are watched, and each comes with what our own tests found. A headline beside a stock is the latest on file, not the reason it moved. No model is called, so it costs nothing to leave on.</p>`;
  const $ = id => sec.querySelector(`#${id}`);
  $('hl-voice').value = prefs.voice; $('hl-chime').checked = !!prefs.chime; $('hl-pace').value = prefs.pace; $('hl-focus').checked = !!prefs.focus; $('hl-quiet').checked = !!prefs.quiet; $('hl-line').value = prefs.line; $('hl-readall').checked = !!prefs.readAll;
  for (const c of sec.querySelectorAll('[data-fam]')) c.checked = !prefs.mute.includes(c.dataset.fam);

  const S = { on: false, visible: !sec.hidden, snap: null, scan: null, oi: null, stocks: null, earn: null, news: [], events: [], rev: 0, date: null, from: null, day: [], score: [], loaded: false, seen: new Set(), queue: [], focus: null,
    slot: null, told: [], fl: { beats: [], alerts: [], i: 0, at: 0, inst: null }, brkAt: 0, pinSeg: null, busy: false, token: 0, startedAt: 0, current: null, seg: null, turns: {}, lastEndAt: 0, timers: [], ctl: null, voice: null, actx: null, err: null, spoken: 0, charts: {}, cutAt: 0, raf: 0, n: 0, lock: null, rel: null, relAt: 0, relBusy: false, relSt: { told: null, since: 0 }, relSaid: new Set(), lines: { news: { items: [], i: 0, at: 0, key: '' }, px: { items: [], i: 0, at: 0, key: '' } }, allChips: false, scene: null };
  const ctx = () => ({ snap: S.snap, scan: S.scan, oi: S.oi, stocks: S.stocks, earn: S.earn, news: S.news, rel: S.rel, events: S.events, score: S.score, calls: S.calls, day: shown(), told: S.told, pinned: S.pinSeg, now: now(), focus: S.focus });
  const shown = () => S.day.filter(i => !prefs.mute.includes(famOf(i)));

  // ── the picture ──
  const chartData = k => S.charts[k]?.c ?? null;
  function paint() {
    if (!S.visible || S.scene !== 'chart') return;
    const cv = $('hl-cv'), r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
    const dpr = Math.min(2.5, win.devicePixelRatio || 1), W = Math.round(r.width * dpr), Hh = Math.round(r.height * dpr); if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); const c = chartData(S.focus), t = now();
    if (!c) { g.clearRect(0, 0, r.width, r.height); g.fillStyle = tc('tx3'); g.font = '13px sans-serif'; g.textAlign = 'center'; g.fillText('Loading the chart…', r.width / 2, r.height / 2); return; }
    const seen = [], lv = D.levelsFor(S.focus, S.scan, S.oi).filter(l => { const dup = seen.some(p => Math.abs(p - l.price) < 0.015 * (S.scan?.markets?.[S.focus]?.adr ?? 0)); if (!dup) seen.push(l.price); return !dup; }).slice(0, 7);
    drawChart(g, r.width, r.height, c, lv, { tc, time: H.londonTime, mark: S.current?.kind !== 'segment' ? S.current?.at : null, ease: 1 - (1 - Math.min(1, (t - S.cutAt) / REVEAL_MS)) ** 3, phase: (t % 1800) / 1800 });
  }
  function chartHead() {
    const m = S.snap?.markets?.[S.focus], q = S.scan?.markets?.[S.focus], last = m?.last ?? q?.last;
    $('hl-mn').textContent = S.focus ? marketName(S.focus) : ''; $('hl-mp').textContent = fin(last) ? H.fmtPx(last) : '';
    const v = $('hl-mv'); v.textContent = [fin(m?.chgPct) && `${sg(m.chgPct)}% since midnight`, fin(q?.z) && `${sg(q.z, 1)}σ from VWAP`, fin(q?.used) && `${Math.round(q.used * 100)}% of a usual day used`].filter(Boolean).join(' · '); v.className = `v ${fin(m?.chgPct) ? (m.chgPct >= 0 ? 'up' : 'dn') : ''}`;
  }
  function loop() { S.raf = 0; if (!S.on || !S.visible || S.scene !== 'chart') return; paint(); S.raf = win.requestAnimationFrame(loop); }
  const startLoop = () => { if (!S.raf && S.on && S.visible && S.scene === 'chart') S.raf = win.requestAnimationFrame(loop); };
  async function fetchChart(inst) {
    if (!inst) return; const hit = S.charts[inst]; if (hit && now() - hit.at < MIN) return; S.charts[inst] = { at: now(), c: hit?.c ?? null };
    let c = null; if (S.scan?.markets?.[inst]) { const j = await getJson(`/api/core/live-scan/chart?inst=${encodeURIComponent(inst)}`); if (j?.ok) c = j; }
    if (!c) { const j = await getJson(`/api/desk-bars?inst=${encodeURIComponent(inst)}&tf=5m&days=1`); if (j?.ok) c = barsToChart(j.bars, S.snap?.markets?.[inst]); }
    if (c) { S.charts[inst] = { at: now(), c }; if (inst === S.focus) paint(); }
  }
  function showScene(it) {
    const sc = it.scene === 'chart' || !sceneHtml(it) ? 'chart' : it.scene, el = $('hl-scene'), ch = $('hl-chart');
    if (it.focus) { if (S.focus !== it.focus) S.cutAt = now(); S.focus = it.focus; }
    S.scene = sc; ch.hidden = sc !== 'chart'; el.hidden = sc === 'chart';
    if (sc === 'chart') { S.cutAt = now(); fetchChart(S.focus); chartHead(); paint(); startLoop(); } else el.innerHTML = sceneHtml(it);
    const st = $('hl-stage'); st.dataset.tone = it.seg ?? famOf(it); st.classList.remove('in'); st.classList.toggle('still', !!it.still); if (!it.still) { void st.offsetWidth; st.classList.add('in'); } side(); board();
  }
  function lowerThird(it) {
    const el = $('hl-l3'), brk = it.kind !== 'segment' && (it.pri ?? 0) >= H.PRI.tape, [a, b] = D.showName(now()); $('hl-sh1').textContent = a; $('hl-sh2').textContent = b;
    $('hl-k').textContent = it.kicker ?? ''; const hEl = $('hl-h'); hEl.textContent = '';
    if (safeHref(it.link)) { const n = doc.createElement('a'); n.href = safeHref(it.link); n.target = '_blank'; n.rel = 'noopener'; n.textContent = it.headline ?? ''; hEl.appendChild(n); }   // an http(s) news source only, built as a node
    else hEl.textContent = it.headline ?? '';
    $('hl-s').textContent = [it.also?.length && `also ${it.also.join(', ')}`, it.sub].filter(Boolean).join(' · '); $('hl-un').textContent = it.unusual ?? ''; $('hl-rec').textContent = [it.record, P.recordLine(S.score, it.kind)].filter(Boolean).join(' '); $('hl-cap').textContent = voiceFor(it) === 'off' ? '' : it.say ?? '';
    el.classList.toggle('brk', brk); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  }
  /** A crawl whose text changes in place each minute, so it does not jump back to the start. */
  function runLine(el, parts, secs) {
    const flip = prefs.line !== 'scroll'; el.classList.toggle('flip', flip);
    if (flip) { const px = el.id === 'hl-crawl', L = S.lines[px ? 'px' : 'news'], w = el.parentElement.clientWidth || 900, per = px ? Math.max(2, Math.floor(w / 150)) : 1, pages = []; for (let i = 0; i < parts.length; i += per) pages.push(parts.slice(i, i + per)); const top = parts[0]?.k; if (!px && L.items.length && top !== L.top) { L.i = 0; L.at = 0; } L.top = top; L.items = pages; flipLine(el, L); return; }
    const key = parts.map(p => p.k).join('|');
    if (el.dataset.k !== key) { el.dataset.k = key; const h = parts.map((p, i) => `<span data-i="${i}">${p.h}</span>`).join(''); el.innerHTML = h + h; el.style.animationDuration = `${secs}s`; return; }
    for (const s of el.querySelectorAll('[data-i]')) { const h = parts[+s.dataset.i].h; if (s.dataset.h !== h) { s.dataset.h = h; s.innerHTML = h; } }
  }
  /** One headline (or one page of prices) at a time: it holds long enough to read, then the next fades in. A new top headline is shown next. */
  function flipLine(el, L, step = false) {
    if (!L.items.length) return; if (step) L.i = (L.i + 1) % L.items.length; if (L.i >= L.items.length) L.i = 0; const h = L.items[L.i].map(p => `<span>${p.h}</span>`).join(''), k = L.items[L.i].map(p => p.k).join('|');
    if (el.dataset.k !== k) { L.at = now(); el.dataset.k = k; delete el.dataset.h; el.innerHTML = h; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); } else if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  }
  function turnLines(t) { if (prefs.line === 'scroll' || $('hl-screen').matches(':hover') && !win.matchMedia?.('(hover:none)').matches) return; for (const [id, k, ms] of [['hl-news', 'news', 7000], ['hl-crawl', 'px', 9000]]) if (S.lines[k].items.length > 1 && t - S.lines[k].at >= ms) flipLine($(id), S.lines[k], true); }
  function crawl() { const t = H.ticker(S.snap); if (t.length) runLine($('hl-crawl'), t.map(x => ({ k: x.key, h: `${esc(x.label)} <b class="${cls(x.u ?? x.pct)}">${fin(x.pct) ? `${x.pct > 0 ? '▲' : x.pct < 0 ? '▼' : ''} ${Math.abs(x.pct).toFixed(2)}%` : ''}</b>` })), Math.max(60, t.length * 5)); }
  function newsLine() {   // tier 1 and 2 for twelve hours, then the rest of the wire (tier 3: company and general stories) for four, marked OTHER; tier 3 never breaks in
    const t = now(), by = [...S.news].filter(h => h?.title).sort((a, b) => b.ms - a.ms), top = by.filter(h => H.newsTier(h) <= 2 && t - h.ms < 12 * 60 * MIN).slice(0, 14), rest = by.filter(h => H.newsTier(h) === 3 && t - h.ms < 4 * 60 * MIN).slice(0, 8);
    const n = [...top, ...rest].map(h => { const q = H.newsTier(h); return { k: H.newsId(h), h: `${q === 1 ? '<i class="t1">TOP</i>' : q === 3 ? '<i class="t3">OTHER</i>' : ''}<em>${esc(H.londonTime(h.ms))}</em>${esc(h.title)}` }; });
    for (const s of (S.stocks?.stocks ?? []).filter(q => q.news?.length).slice(0, 4)) n.push({ k: `s${s.sym}${s.news[0].ms}`, h: `<i class="t3">${esc(s.sym)} ${sg(s.pct, 1)}%</i>${esc(s.news[0].title)}` });
    if (n.length) runLine($('hl-news'), n, Math.max(50, n.reduce((a, x) => a + x.h.length, 0) / 11)); else $('hl-news').innerHTML = '<span>The wire has nothing for the last few hours, or did not answer.</span>';
  }
  function side() {
    const el = $('hl-side'), rows = H.ticker(S.snap).filter(x => fin(x.u)).sort((a, b) => Math.abs(b.u) - Math.abs(a.u)).slice(0, 5), mx = Math.max(1, ...rows.map(x => Math.abs(x.u))), near = D.watchList(S.scan, S.oi, 4);
    el.innerHTML = `<div class="hl-pan al"><h4>LIVE ALERTS</h4>${shown().filter(a => !a.inStory).sort((a, b) => b.at - a.at).slice(0, 4).map(a => `<p class="${a.fam ?? famOf(a)}"><em>${esc(H.londonTime(a.at))}</em>${esc(plainLog(a.headline, a.kind))}</p>`).join('') || '<p class="no">Watching. Nothing yet today.</p>'}</div>
${rows.length ? `<div class="hl-pan"><h4>FURTHEST FROM THE OPEN</h4>${rows.map(x => `<div class="row${x.key === S.focus && S.scene === 'chart' ? ' on' : ''}"><span class="n">${esc(x.label)}</span><span class="bar"><i class="${x.u >= 0 ? 'up' : 'dn'}" style="width:${Math.round(Math.abs(x.u) / mx * 100)}%"></i></span><span class="v ${x.u >= 0 ? 'up' : 'dn'}">${sg(x.u, 1)}u</span></div>`).join('')}</div>` : ''}
${near.length ? `<div class="hl-pan nr"><h4>CLOSEST TO A LEVEL</h4>${near.map(r => `<div class="row"><span class="n">${esc(marketName(r.inst, { short: true }))}</span><span class="l">${esc(r.label.replace('prior day', 'yest.'))}</span><span class="v">${Math.abs(r.dist * 100).toFixed(0)}%</span></div>`).join('')}</div>` : ''}`;
  }
  /** The strip under the picture: small alerts first, then the facts about whatever is on screen, one at a time. */
  const FLASH_MS = 3300;
  function flash(t) {
    const F = S.fl, el = $('hl-fl'); if (F.at && t - F.at < FLASH_MS) return; while (F.alerts.length && t - F.alerts[0].at > 6 * MIN) F.alerts.shift();
    const al = F.alerts.shift(), b = al ? { al: true, label: `ALERT ${H.londonTime(al.at)}`, text: al.headline, tone: famOf(al) } : F.beats.length ? F.beats[F.i++ % F.beats.length] : null; F.at = t; el.classList.toggle('none', !b); if (!b) { el.innerHTML = ''; return; } if (!al && F.beats.length === 1 && el.dataset.k === b.text) return;
    el.dataset.k = b.text; el.innerHTML = `<b class="${b.al ? 'al' : b.tone || ''}">${esc(b.label)}</b><span>${b.who ? `<em>${esc(b.who)}</em>` : ''}${esc(b.text)}</span>${!al && F.beats.length > 1 ? `<i aria-hidden="true">${F.beats.map((_, i) => `<u class="${i === (F.i - 1) % F.beats.length ? 'on' : ''}"></u>`).join('')}</i>` : ''}`; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  }
  function nextUp() { const up = H.comingUp(S.events, now(), 1)[0]; $('hl-next').innerHTML = up ? `<b>NEXT</b>${esc(up.at)} ${esc(up.who)} ${esc(up.name)} <span>${esc(H.inWords(up.inMin))}</span>` : ''; }
  function sting(text) { const el = $('hl-sting'); $('hl-sting-t').textContent = text; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }
  function board() {
    const t = H.ticker(S.snap).sort((a, b) => Math.abs(b.u ?? 0) - Math.abs(a.u ?? 0)), show = S.allChips ? t : t.slice(0, CHIPS);
    $('hl-board').innerHTML = show.map(x => `<button type="button" class="hl-chip" data-inst="${esc(x.key)}" title="Play the story on ${esc(marketName(x.key))}, then carry on"><b>${esc(x.label)}</b> <span class="${cls(x.u ?? x.pct)}">${fin(x.u) ? `${sg(x.u)}u` : `${sg(x.pct)}%`}</span></button>`).join('') + (t.length > CHIPS ? `<button type="button" class="hl-chip" data-more="1">${S.allChips ? 'fewer' : `all ${t.length}`}</button>` : '');
    for (const b of sec.querySelectorAll('#hl-jump [data-seg]')) b.classList.toggle('now', S.current?.seg === b.dataset.seg);
  }
  // ── the timeline: the day on one bar, like a video's. Dots are events (close ones share a dot), the hump line is how busy it was, hollow marks are releases still to come ──
  const after = o => (o ? `In the hour after: a ${o.sz >= 1.5 ? 'much bigger' : o.sz > 1 ? 'bigger' : 'smaller'} move than usual (${o.sz.toFixed(1)}×)${o.cont == null ? '' : o.cont > 0 ? ', and it carried on' : o.cont < 0 ? ', and it turned back' : ''}.` : '');
  const tl = { dots: [], ahead: [], open: null };
  function timeline() {
    const el = $('hl-tl'), w = el.clientWidth; if (!S.from || !w) return; const from = S.from + P.DAY_START_H * 3600e3, to = S.from + P.DAY_END_H * 3600e3, t = now(), X = ms => ((ms - from) / (to - from)) * 100, its = shown();
    $('hl-ses').innerHTML = [[0, 6, 'Asia'], [7, 12, 'London'], [12, 21, 'New York']].map(([a, b, n]) => `<span style="left:${X(from + a * 3600e3)}%;width:${((b - a) / 22) * 100}%">${n}</span>`).join('');
    $('hl-hrs').innerHTML = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22].map(h => `<span style="left:${X(from + h * 3600e3)}%">${String(h).padStart(2, '0')}:00</span>`).join('');
    const a = P.activity(its.filter(i => i.at <= t), { from, to }); $('hl-act').setAttribute('viewBox', `0 0 ${a.length - 1} 1`); $('hl-act').innerHTML = `<path d="M0,1 ${a.map((v, i) => `L${i},${(1 - v * 0.95).toFixed(3)}`).join(' ')} L${a.length - 1},1Z"/>`;
    $('hl-done').style.width = `${Math.max(0, Math.min(100, X(t)))}%`;
    tl.dots = P.clusters(its, { from, to, width: w, gap: 40 }); tl.ahead = (Array.isArray(S.events) ? S.events : []).filter(e => +e?.ms > t && +e.ms <= to && /high|medium/i.test(e.impact ?? '')).map(e => ({ ms: +e.ms, who: e.country ?? '', name: e.event, high: /high/i.test(e.impact) })); const byMs = new Map(); for (const e of tl.ahead) byMs.set(e.ms, [...(byMs.get(e.ms) ?? []), e]); tl.ahead = [...byMs.values()];
    $('hl-trk').innerHTML = tl.dots.map((c, i) => `<button type="button" data-d="${i}" class="f-${c.fam}${c.pri >= 80 ? ' big' : c.pri >= 56 ? ' mid' : ''}${c.items.some(q => q.rare) ? ' rare' : ''}${c.items.includes(S.current) ? ' now' : ''}" style="left:${(c.x / w * 100).toFixed(2)}%" aria-label="${esc(`${H.londonTime(c.top.at)} ${plainLog(c.top.headline, c.top.kind)}`)}">${c.items.length > 1 ? c.items.length : ''}</button>`).join('') + tl.ahead.map((g, i) => `<button type="button" data-a="${i}" class="ah${g.some(e => e.high) ? ' hi' : ''}" style="left:${X(g[0].ms).toFixed(2)}%" aria-label="${esc(`Due ${H.londonTime(g[0].ms)} ${g[0].who} ${g[0].name}`)}"></button>`).join('');
    const lst = S.past ? S.past.items.filter(i => !prefs.mute.includes(famOf(i))) : its; $('hl-cnt').textContent = S.past ? `${dayName(S.past.date)}: the log (${lst.length})` : `Today's log (${its.length})`;
    $('hl-days').innerHTML = [null, ...lastDays(now(), 5)].map(d => `<button type="button" data-hl-day="${d ?? ''}" aria-pressed="${(S.past?.date ?? null) === d}">${d ? esc(dayName(d)) : 'Today'}</button>`).join('');
    if (!lst.length) $('hl-log').innerHTML = `<li><span class="t"></span><span class="muted">${S.past ? 'Nothing was logged for that day, or it is no longer kept.' : 'Nothing has been logged today.'}</span></li>`;
    else $('hl-log').innerHTML = [...lst].sort((p, q) => q.at - p.at).map(it => `<li data-id="${esc(it.id)}" class="f-${famOf(it)}"><span class="t">${esc(H.londonTime(it.at))}</span><span><b>${esc(plainLog(it.headline, it.kind))}</b>${it.unusual ? ` <em>${esc(plainUnusual(it.unusual))}</em>` : ''}${it.o ? ` <small>${esc(after(it.o))}</small>` : ''}</span></li>`).join('');
  }
  function tip(btn) {
    const el = $('hl-tip'); if (!btn) { el.hidden = true; return; }
    const c = tl.dots[btn.dataset.d], g = tl.ahead[btn.dataset.a], line = q => `<div class="i f-${famOf(q)}"><em>${esc(H.londonTime(q.at))} · ${esc(q.kicker)}</em><b>${esc(plainLog(q.headline, q.kind))}</b>${q.sub ? `<span>${esc(q.sub)}</span>` : ''}${q.unusual ? `<span class="un">${esc(plainUnusual(q.unusual))}</span>` : ''}${q.o ? `<span>${esc(after(q.o))}</span>` : ''}</div>`;
    el.innerHTML = c ? [...c.items].sort((a, b) => b.pri - a.pri).slice(0, 4).map(line).join('') + (c.items.length > 4 ? `<p>and ${c.items.length - 4} more, in the list below</p>` : '') + '<p>Click to put it back on screen</p>' : g ? g.slice(0, 5).map(e => `<div class="i"><em>DUE ${esc(H.londonTime(e.ms))}</em><b>${esc(e.who)} ${esc(e.name)}</b></div>`).join('') : '';
    el.hidden = false; const w = $('hl-tl').clientWidth, x = btn.offsetLeft, tw = el.offsetWidth; el.style.left = `${Math.max(4, Math.min(w - tw - 4, x - tw / 2))}px`;
  }
  /** Put a past item back on the screen, for one reading. */
  async function replay(it) { if (!it) return; if (it.kind === 'release') { const j = await getJson(`/api/core/release-mode?ms=${it.at}`), b = j?.ok && !j.none && j.lead?.event && String(it.id).includes(j.lead.event) ? R.relItem(j, 'board', now()) : null; if (b) it = b; } if (!S.on) goOn(); stopVoice(); $('hl-tip').hidden = true; present({ ...it, replayed: true }); }

  // ── the sound ──
  function actx() { try { S.actx ??= new (win.AudioContext || win.webkitAudioContext)(); if (S.actx.state === 'suspended') S.actx.resume(); } catch { S.actx = null; } return S.actx; }
  function chime() {
    if (!prefs.chime) return; const a = actx(); if (!a) return;
    [[880, 0], [1174.7, 0.16]].forEach(([f, t]) => { const o = a.createOscillator(), gn = a.createGain(); o.type = 'sine'; o.frequency.value = f; gn.gain.setValueAtTime(0, a.currentTime + t); gn.gain.linearRampToValueAtTime(0.07, a.currentTime + t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t + 0.5); o.connect(gn).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.55); });
  }
  const PACE = { fast: [4500, 7500, 170], normal: [6500, 11_000, 240], slow: [9000, 16_000, 330] };   // least ms, most ms, ms a word
  const dwell = text => { const [lo, hi, w] = PACE[prefs.pace] ?? PACE.normal; return Math.max(lo, Math.min(hi, String(text ?? '').split(/\s+/).length * w)); };
  function stopVoice() { try { S.ctl?.stop?.(); } catch { /* idle */ } S.ctl = null; try { win.speechSynthesis?.cancel(); } catch { /* none */ } }
  function browserSay(text, done) {
    const ss = win.speechSynthesis; if (!ss || !win.SpeechSynthesisUtterance) return false;
    const u = new win.SpeechSynthesisUtterance(text), v = ss.getVoices().find(x => /en-GB/i.test(x.lang)) ?? ss.getVoices().find(x => /^en/i.test(x.lang));
    if (v) u.voice = v; u.rate = 1.03; u.onend = done; u.onerror = done; ss.speak(u); return true;
  }
  /** Who reads a line: a programme screen is read by the free browser voice; the Helix voice reads breaking items only unless told to read everything (the server voice has a daily budget). */
  const voiceFor = it => (prefs.voice === 'off' || (it?.kind === 'segment' && !prefs.readAll) ? 'off' : prefs.voice);
  async function say(text, done, voice = prefs.voice, hold = 0) {
    let ended = false; const end = () => { if (ended) return; ended = true; win.clearTimeout(guard); done(); };
    const guard = win.setTimeout(end, dwell(text) + 25_000);   // a voice that never reports its end must not stop the channel
    if (voice === 'helix') {
      try {
        S.voice ??= (await import('./jarvisVoiceClient.js')).makeNeuralVoice(win);
        const ctl = await S.voice.play(text, 1, end);
        if (ctl) { S.ctl = ctl; return; }
      } catch (e) { S.err = `Helix voice: ${e?.message ?? e}`; }
      if (browserSay(text, end)) return;
    } else if (voice === 'browser' && browserSay(text, end)) return;
    win.clearTimeout(guard); win.setTimeout(end, Math.max(hold, dwell(text)));   // captions only: hold the item for as long as it takes to read
  }

  // ── the director ──
  function present(it) {
    const seg = it.kind === 'segment', tok = ++S.token; S.current = it; S.busy = true; S.startedAt = now(); S.spoken += 1; S.relSt.since = it.rel === 'num' ? 9 : it.rel ? 0 : S.relSt.since + 1;   // the moves come straight after the number
    if (seg && !it.mode) { S.seg = it.seg; S.turns[it.seg] = (S.turns[it.seg] ?? 0) + 1; if (it.slot != null) S.slot = it.slot; if (it.story) S.told = [...S.told, it.story].slice(-6); } if (!seg && !it.replayed) S.brkAt = now();
    S.fl.beats = W.beatsFor(it, ctx()); S.fl.i = 0; S.fl.at = 0; flash(now());
    $('hl-screen').dataset.seg = it.rel ? 'release' : seg ? it.seg : 'break'; lowerThird(it); showScene(it); timeline();
    const bar = $('hl-pg'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = `hl-pg ${dwell(it.say)}ms linear forwards`;
    if (!seg && (it.pri ?? 0) >= H.PRI.tape) { chime(); sting(it.kind === 'news' ? 'HEADLINE' : it.kind === 'release' ? 'DATA' : it.kicker); }
    const fin1 = () => { if (tok !== S.token) return; S.busy = false; S.lastEndAt = now(); S.ctl = null; }, until = S.startedAt + (it.hold ?? 0);
    say(it.say, () => { const left = until - now(); if (left > 300 && tok === S.token) win.setTimeout(fin1, left); else fin1(); }, it.mute ? 'off' : voiceFor(it), it.hold ?? 0);
  }
  /** Release mode's screen, when it wants one (helixLiveRelease.js nextRelease). The countdown and the wait hold; everything else is an ordinary reading. */
  function releaseScreen(t) {
    const k = R.nextRelease(S.rel, S.relSt, t); if (!k) return null; const it = R.relItem(S.rel, k, t); if (!it) return null;
    if (k === 'num') { S.relSt.told = R.relKey(S.rel); for (const e of [S.rel.lead, ...S.rel.others]) S.relSaid.add(`rel|${e.ccy}|${e.event}|${S.rel.ms}`); }
    const left = S.rel.ms - t; return { ...it, mode: true, hold: k === 'pre' && left <= R.HOLD_BEFORE ? left : k === 'wait' ? Math.max(1000, S.rel.ms + R.LATE - t) : k === 'num' ? 12_000 : 0 };
  }
  async function pollRelease(force = false) {
    const t = now(), ms = [...new Set((Array.isArray(S.events) ? S.events : []).filter(e => /high/i.test(e?.impact ?? '')).map(e => +e.ms))]; if (S.relBusy || (!force && t - S.relAt < R.pollEvery(ms, t) - 500)) return;
    S.relBusy = true; S.relAt = t; const j = await getJson('/api/core/release-mode'); S.relBusy = false; if (!j?.ok) return; S.rel = j.none ? null : j;
    if (S.on && S.rel?.active && S.rel.lead.actual && S.relSt.told !== R.relKey(S.rel)) { if (now() - S.rel.ms < 15 * MIN) { stopVoice(); const it = releaseScreen(now()); if (it) present(it); } else S.relSt.told = R.relKey(S.rel); }   // the number does not wait its turn; one from before you tuned in is not announced as new
  }
  function programme() {
    const rs = releaseScreen(now()); if (rs) return rs;
    if (prefs.quiet) { const g = D.segment('now', ctx()); if (g) return { ...g, hold: 60_000, mute: true, still: S.current?.seg === 'now' }; }
    return W.next(S.slot, ctx(), S.turns);
  }
  /** One screen (or one market's story) on request: it plays once and the show goes on from where it was. Nothing is ever held. */
  function play(seg, inst = null) {
    if (!S.on) goOn(); if (!S.snap) { S.ask = [seg, inst]; return; } S.ask = null; S.pinSeg = seg; const c = ctx();
    const it = inst ? W.storyOf(inst, c, { kicker: 'ON REQUEST' }) ?? { kind: 'segment', seg: 'story', scene: 'chart', pri: 0, at: now(), focus: inst, kicker: 'ON THE CHART', headline: marketName(inst), sub: '', say: marketName(inst) } : W.segment(seg, { ...c, turn: S.turns[seg] ?? 0 });
    S.pinSeg = null; if (it) { stopVoice(); present(it); }
  }
  function tick() {
    const t = now(), hm = z => new Date(t).toLocaleTimeString('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit' });
    $('hl-ck').innerHTML = `<b>LON</b>${hm('Europe/London')} <b>NY</b>${hm('America/New_York')} <b>TYO</b>${hm('Asia/Tokyo')}`;
    const cd = $('hl-cd'); if (cd) { const left = +cd.dataset.ms - t; cd.textContent = left > 99 * MIN ? H.londonTime(+cd.dataset.ms) : R.clock(left); cd.classList.toggle('hot', left < 60_000); }
    turnLines(t); if (!S.on) return; flash(t); pollRelease();
    if (S.rel?.active && R.holding(S.rel, S.relSt, t)) {   // the last two minutes and the wait: nothing else takes the screen (it still lands on the timeline)
      const k = R.nextRelease(S.rel, S.relSt, t); if (k && (S.current?.rel !== k || !S.busy)) { stopVoice(); const it = releaseScreen(t); if (it) present(it); } return; }
    const { item, rest } = H.nextUp(S.queue, t); S.queue = rest;
    if (item) {
      if (!W.cutsIn(item, t - S.brkAt)) { S.fl.alerts.push(item); if (S.fl.alerts.length > 4) S.fl.alerts.shift(); return; }   // a small one flashes up under the picture and the screen stays
      if (!S.busy) { present(item); return; }
      if (S.current?.kind === 'segment' && t - S.startedAt > (S.current.rel ? 7000 : 4000)) { stopVoice(); present(item); return; }   // breaking news cuts into a screen, never into another breaking item
      S.queue.unshift(item);
    }
    if (S.busy || !S.snap || t - S.lastEndAt < 600) return;
    const p = programme(); if (p) present(p);
  }
  const status = () => { $('hl-st').textContent = S.err ? S.err : S.on ? `on air · prices ${S.snap?.at ? H.londonTime(Date.parse(S.snap.at)) : '–'} · scan ${S.scan?.at ? H.londonTime(Date.parse(S.scan.at)) : '–'} · ${S.queue.length} waiting` : ''; };
  const push = items => { for (const it of items) if (it && !prefs.mute.includes(famOf(it)) && !S.relSaid.has(it.id)) { S.queue.push({ ...it, queuedAt: now() }); if (voiceFor(it) === 'helix') try { S.voice?.prefetch?.(it.say); } catch { /* fetched when it is read */ } } status(); };
  async function pollMarkets() {
    const j = await getJson('/api/market-live');
    if (!j?.ok || !j.markets) { S.err = j?.error ? `Live layer: ${j.error}` : 'The live layer did not answer.'; status(); return; }
    S.err = null; S.snap = j; if (!S.focus) S.focus = Object.keys(j.markets)[0] ?? null;
    crawl(); board(); side(); nextUp(); if (S.scene === 'chart') { chartHead(); fetchChart(S.focus); } if (S.ask) play(...S.ask);
  }
  async function pollScan() {
    const j = await getJson('/api/core/live-scan'); if (!j?.ok) return;
    S.scan = j; side();
  }
  /** The day log. The first answer fills the timeline and breaks nothing in; after that, what is new goes on air (at most four a minute, the strongest; an item inside a story is left to the story). */
  async function pollDay() {
    const j = await getJson(`/api/core/live-desk?rev=${S.rev}&date=${S.date ?? ''}`); if (!j?.ok) return;
    const first = !S.loaded || j.date !== S.date; if (j.all) { S.day = []; } const at = new Map(S.day.map((x, i) => [x.id, i])), fresh = [];
    for (const it of j.items) { if (at.has(it.id)) S.day[at.get(it.id)] = it; else S.day.push(it); if (!S.seen.has(it.id)) { S.seen.add(it.id); if (!first && !it.earlier && !it.inStory && now() - it.at < 8 * MIN) fresh.push(it); } }
    Object.assign(S, { rev: j.rev, date: j.date, from: j.from, score: j.score ?? [], loaded: true }); if (fresh.length) push(fresh.sort((a, b) => b.pri - a.pri).slice(0, 4)); if (j.items.length || first) { timeline(); side(); }
  }
  /** A finished day's log in place of today's: the picker, and by itself on a day the markets are shut (panel review, 1 Jan 2027: the list held one headline on New Year's Day). */
  async function showDay(d) { if (!d) S.past = null; else { const j = await getJson(`/api/core/live-desk?day=${d}`); S.past = j?.ok && j.past ? { date: d, items: j.items ?? [] } : S.past; } S.picked = true; timeline(); }
  async function shutDay() { if (S.picked) return; const l = win.liveLayer?.payload?.() ?? await getJson('/api/market-live'); if (S.picked || !lastDay(l, now())) return; await showDay(l.date); S.picked = false; }
  async function pollOi() { const j = await getJson('/api/oi-today?reach=0'); if (j?.ok) S.oi = j; }
  async function pollStocks() { const j = await getJson('/api/core/stock-tape'); if (!j?.ok) return; S.stocks = j; newsLine(); }
  async function pollEvents() { const j = await getJson('/api/events'); S.events = Array.isArray(j) ? j : Array.isArray(j?.events) ? j.events : []; nextUp(); timeline(); }
  async function pollEarn() { const j = await getJson('/api/earnings-ahead'); if (j?.ok) S.earn = j; }
  async function pollCalls() { const j = await getJson('/api/core/oracle-ledger'); if (j?.ok) S.calls = openByMarket(j.calls, j.asOf); }   // open calls from the Oracle Ledger (the owner's: refused for anyone else, and then simply absent)
  async function pollNews() {
    const j = await getJson('/api/desk-news?hours=12&tier=3'); if (!j?.ok || !Array.isArray(j.items)) return;
    S.news = j.items; newsLine();
  }
  function goOn() {
    if (S.on) return; S.on = true; actx(); $('hl-air').setAttribute('aria-pressed', 'true'); $('hl-air-t').textContent = 'ON AIR'; $('hl-off').style.display = 'none'; sec.classList.remove('hl-offair');
    Object.assign(S, { loaded: false, rev: 0, queue: [], busy: false, lastEndAt: 0, seg: null, slot: null, told: [] });
    pollNews().then(pollMarkets); pollOi().then(pollScan).then(pollDay); pollStocks(); pollEvents().then(() => pollRelease(true)); pollEarn(); pollCalls();
    const every = (f, m) => win.setInterval(f, m * MIN); S.timers = [every(pollMarkets, 1), every(pollScan, 1), every(pollDay, 0.5), every(timeline, 1), every(pollNews, 1.5), every(pollStocks, 3), every(pollOi, 10), every(pollEvents, 10), every(pollEarn, 120), every(pollCalls, 60), every(nextUp, 0.5)]; status(); awake(); focusMode();
  }
  function goOff() {
    if (!S.on) return; S.on = false; S.token++; S.timers.forEach(t => win.clearInterval(t)); S.timers = []; stopVoice(); S.busy = false; S.queue = [];
    $('hl-air').setAttribute('aria-pressed', 'false'); $('hl-air-t').textContent = 'GO ON AIR'; $('hl-off').style.display = ''; sec.classList.add('hl-offair'); status(); awake(); focusMode();
  }
  /** Swipe or arrow keys: the screen after this one (1) or before it (-1). */
  const step = d => { if (!S.on || !S.snap) return; stopVoice(); const p = W.next(S.slot, ctx(), S.turns, d); if (p) present(p); };
  /** Full screen: the browser's own where it has one, else (an iPhone) the same layout pinned over the page. The timeline comes with it. */
  const full = $('hl-full'), setMax = on => { full.classList.toggle('hl-max', on); $('hl-fs').textContent = on ? '✕' : '⛶'; win.setTimeout(() => { paint(); timeline(); $('hl-crawl').dataset.k = ''; crawl(); }, 60); };
  async function toggleFull() { if (full.classList.contains('hl-max')) { if (doc.fullscreenElement) await doc.exitFullscreen().catch(() => {}); setMax(false); return; } setMax(true); try { await full.requestFullscreen?.(); } catch { /* the pinned layout stands in */ } }
  /** FOCUS (C.OG through the owner, 2026-12-23: the carousels draw the eye away in the smaller view): on air and on this tab, the page around the picture goes quiet. */
  function focusMode() { const el = doc.documentElement, on = !!(prefs.focus && S.on && S.visible); if (el.classList.contains('hl-live') === on) return; el.classList.toggle('hl-live', on); win.dispatchEvent(new win.Event('resize')); }   // resize: the header's height changed and sticky parts measure it
  /** Keep the phone awake while the channel is on air and in view. */
  async function awake() { try { if (S.on && doc.visibilityState === 'visible') { if (!S.lock) { S.lock = await win.navigator.wakeLock?.request('screen') ?? null; S.lock?.addEventListener?.('release', () => { S.lock = null; }); } } else { const l = S.lock; S.lock = null; await l?.release(); } } catch { S.lock = null; } }
  const cutTo = () => { if (!S.on || !S.snap) return; stopVoice(); const p = programme(); if (p) present(p); };

  $('hl-air').addEventListener('click', () => (S.on ? goOff() : goOn())); $('hl-air2').addEventListener('click', goOn);
  $('hl-voice').addEventListener('change', e => { prefs.voice = e.target.value; save(); stopVoice(); if (prefs.voice === 'browser') try { win.speechSynthesis?.getVoices(); } catch { /* none */ } });
  $('hl-set').addEventListener('click', e => { const on = sec.querySelector('.hl-bar').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(on)); });
  $('hl-quiet').addEventListener('change', e => { prefs.quiet = e.target.checked; save(); cutTo(); });
  $('hl-line').addEventListener('change', e => { prefs.line = e.target.value; save(); for (const k of ['hl-news', 'hl-crawl']) { $(k).dataset.k = ''; $(k).innerHTML = ''; } newsLine(); crawl(); });
  $('hl-readall').addEventListener('change', e => { prefs.readAll = e.target.checked; save(); });
  $('hl-chime').addEventListener('change', e => { prefs.chime = e.target.checked; save(); });
  for (const c of sec.querySelectorAll('[data-fam]')) c.addEventListener('change', () => { prefs.mute = FAMS.map(f => f[0]).filter(f => !sec.querySelector(`[data-fam="${f}"]`).checked); save(); timeline(); side(); });
  $('hl-jump').addEventListener('click', e => { const k = e.target.closest('[data-seg]')?.dataset.seg; if (k) play(k); });
  $('hl-board').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.more) { S.allChips = !S.allChips; board(); return; } play('story', b.dataset.inst); });
  $('hl-log').addEventListener('click', e => { const id = e.target.closest('li[data-id]')?.dataset.id; if (id) replay((S.past?.items ?? S.day).find(i => i.id === id)); });
  $('hl-days').addEventListener('click', e => { const b = e.target.closest('[data-hl-day]'); if (b) showDay(b.dataset.hlDay || null); });
  for (const k of ['mouseover', 'focusin']) $('hl-trk').addEventListener(k, e => tip(e.target.closest('button')));
  $('hl-tl').addEventListener('mouseleave', () => tip(null)); $('hl-trk').addEventListener('focusout', () => tip(null));
  $('hl-trk').addEventListener('click', e => { const b = e.target.closest('button'); if (b?.dataset.d) replay(tl.dots[b.dataset.d]?.top); else tip(b); });
  for (const b of doc.querySelectorAll('#tabs [data-t]')) b.addEventListener('click', e => { S.visible = (e.currentTarget ?? e.target).dataset.t === 'live'; focusMode(); if (S.visible) win.setTimeout(() => { paint(); timeline(); startLoop(); if (!S.on && !S.loaded) { pollDay(); pollEvents(); } if (!S.past) shutDay(); }, 0); });
  win.addEventListener('resize', () => { paint(); timeline(); }); if (S.visible) { pollDay(); pollEvents(); shutDay(); }
  $('hl-fs').addEventListener('click', toggleFull); doc.addEventListener('fullscreenchange', () => { if (!doc.fullscreenElement) setMax(false); });
  doc.addEventListener('visibilitychange', awake); $('hl-focus').addEventListener('change', e => { prefs.focus = e.target.checked; save(); focusMode(); }); $('hl-pace').addEventListener('change', e => { prefs.pace = e.target.value; save(); });
  let sx = null; const stg = $('hl-stage'); stg.addEventListener('touchstart', e => { const t = e.touches[0]; sx = [t.clientX, t.clientY]; }, { passive: true });
  stg.addEventListener('touchend', e => { if (!sx) return; const t = e.changedTouches[0], dx = t.clientX - sx[0], dy = t.clientY - sx[1]; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 1.6 * Math.abs(dy)) step(dx < 0 ? 1 : -1); }, { passive: true });
  $('hl-scene').addEventListener('click', e => { const k = e.target.closest('[data-seg]')?.dataset.seg; if (k) play(k); });
  doc.addEventListener('keydown', e => { if (!full.classList.contains('hl-max')) return; if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'Escape') setMax(false); });
  win.setInterval(tick, 1000); tick();
  win.deskHelixLive = { on: goOn, off: goOff, show: k => play(k), state: () => ({ on: S.on, seg: S.current?.seg ?? null, kind: S.current?.kind ?? null, scene: S.scene, focus: S.focus, slot: S.slot, story: S.current?.story ?? null, beats: S.fl.beats.length, queued: S.queue.length, logged: S.day.length, dots: tl.dots.length, spoken: S.spoken, current: S.current?.headline ?? null }) };
  return true;
}
