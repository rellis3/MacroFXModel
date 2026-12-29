// js/terminal/asofClock.js: the whole-terminal as-of clock (Desk Terminal, PREVIEW feature, registry id widget.asof).
//
// Pick a moment and every board redraws as the saved records showed it then, under a banner "Viewing Thu 12 Nov 14:30 UTC, not live". How: js/terminal/asofBoot.js
// wraps fetch; this module installs the answerer that gate calls. The answerer serves each market-data read from the daily FULL record of the feeds taken at or
// before the as-of time (with the five-minute strength scores laid over it), cuts candles at the time, reads the morning book by date, passes the person's own
// saved settings through, and REFUSES everything else with a plain "no record at that time". Nothing live is shown in a past view; the rules are in js/asofCore.js.
//
// A desk login whose switch is off never loads this file (terminalFeel.js), so it sees no button, no banner and no hold on its page.
import * as C from '../asofCore.js';
import * as K from '../asofDock.js';
import { readSnapshots } from './snapshotBlocks.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonResp = (obj, Resp) => new Resp(JSON.stringify(obj), { status: 200, headers: { 'content-type': 'application/json' } });
const PLAY_KEY = 'deskAsofPlay';

export function mountAsof({ doc = globalThis.document, win = globalThis.window ?? globalThis, now = () => Date.now(), Resp = globalThis.Response, store = null } = {}) {
  const A = win.__deskAsof;
  const btn = doc?.getElementById?.('asofbtn');
  if (!A || !btn) return false;
  const real = A.realFetch ?? win.fetch.bind(win);
  const ss = store ?? (() => { try { return win.sessionStorage; } catch { return null; } })();
  const st = { cv: null, index: null, indexP: null, scoreDays: new Map(), runDays: null, fulls: new Map(), playing: false, speed: 10, timer: null, last: 0, log: new Map(), popOpen: false };

  // ── coverage: what the saved records hold (loaded once, when the control opens or an as-of time is set) ──
  async function readJson(url) { const r = await real(url, { cache: 'no-store' }); try { return await r.json(); } catch { return null; } }
  // which days are held: all a past view needs before it can start. The points themselves are read in loadHeat (the bar, the slider) and scoresAt (one time's scores).
  function loadIndex() {
    if (st.indexP) return st.indexP;
    st.indexP = (async () => {
      const index = await readJson('/api/desk-snapshots/index');
      if (!index?.ok) throw new Error('the snapshot index did not answer');
      st.index = index; return index;
    })().catch(e => { st.indexP = null; throw e; });
    return st.indexP;
  }
  const firstHeld = () => { if (st.cv?.firstCore) return st.cv.firstCore; const d = st.index?.coreDays?.[0] ?? st.index?.fullDays?.[0]; return d ? Date.parse(d) : null; };
  /** The strength scores saved at or before the as-of time, at full detail: the as-of UTC day and the day before, each read once. Throws when a day could not be read. */
  async function scoresAt(asOf) {
    const d0 = Math.floor(asOf / 86_400_000) * 86_400_000;
    for (const d of [d0, d0 - 86_400_000]) {
      const day = new Date(d).toISOString().slice(0, 10), over = now() > d + 86_400_000;
      if (!st.scoreDays.has(day)) {
        const p = readSnapshots(readJson, { fields: 'strength', step: 1, from: d, to: d + 86_400_000 }).then(r => r.points);
        st.scoreDays.set(day, p); p.catch(() => st.scoreDays.delete(day)); if (!over) p.then(() => st.scoreDays.delete(day), () => {});   // today is still being written, so it is read again
      }
      const at = C.pointAtOrBefore(await st.scoreDays.get(day), asOf); if (at) return at;
    }
    return null;
  }
  /** The desk run a past view may see: { date } or { date: null } when none had finished by then. The run index carries each book's finish time. */
  async function bookFor(pathSearch, asOf) {
    if (!st.runDays) { const j = await readJson('/api/desk-run/index'); if (Array.isArray(j?.days) && j.days.length) st.runDays = j.days; }
    return C.pickBook(st.runDays, pathSearch, asOf);
  }
  /** The FULL daily record taken at or before the as-of time: try London dates newest first until one was taken early enough. */
  async function fullFor(asOf) {
    await loadIndex();
    const loaded = [];
    for (const ld of C.fullCandidates(st.index.fullDays, asOf)) {
      if (!st.fulls.has(ld)) { const j = await readJson(`/api/desk-snapshots/full?date=${ld}`); st.fulls.set(ld, j?.ok ? j.snapshot : null); }
      const snap = st.fulls.get(ld); if (snap) loaded.push(snap);
      const pick = C.chooseFull(loaded, asOf); if (pick) return pick;
    }
    return null;
  }

  // ── the answerer ──
  const note = (key, how, extra = {}) => { st.log.set(key, { key, how, ...extra }); A.log = [...st.log.values()]; paintSoon(); };
  async function answer(pathSearch, realF) {
    const asOf = A.t, c = C.classify(pathSearch, 'GET');
    if (c.kind === 'pass') { note(pathSearch, 'pass'); return realF(pathSearch, { cache: 'no-store' }); }
    if (c.kind === 'bars') {
      const r = await realF(pathSearch, { cache: 'no-store' }); let j = null; try { j = await r.json(); } catch { /* refused below */ }
      if (!j?.ok) { note(pathSearch, 'refused'); return jsonResp(C.refusal(asOf, firstHeld(), pathSearch), Resp); }
      note(pathSearch, 'cut'); return jsonResp(C.truncateBars(j, asOf), Resp);
    }
    if (c.kind === 'deskrun') {
      const date = await bookFor(pathSearch, asOf); let j = null;
      if (date) { const r = await realF(C.deskRunUrl(pathSearch, asOf, date), { cache: 'no-store' }); try { j = await r.json(); } catch { /* refused below */ } }
      if (!j?.ok || Date.parse(j.finishedAt) > asOf) { note(pathSearch, 'refused'); return jsonResp(C.refusal(asOf, firstHeld(), pathSearch), Resp); }
      note(pathSearch, 'deskrun', { date }); return jsonResp(j, Resp);
    }
    if (c.kind === 'deskindex') {
      const r = await realF(pathSearch, { cache: 'no-store' }); let j = null; try { j = await r.json(); } catch { /* refused below */ }
      if (!j?.ok) { note(pathSearch, 'refused'); return jsonResp(C.refusal(asOf, firstHeld(), pathSearch), Resp); }
      note(pathSearch, 'deskrun'); return jsonResp({ ...j, days: C.finishedBooks(j.days, asOf) }, Resp);
    }
    await loadIndex();
    const snap = await fullFor(asOf);
    const m = snap ? C.matchFeed(snap.feeds, c.key) : null;
    if (!m || !m.feed?.ok || m.feed.json == null) { note(c.key, 'refused'); return jsonResp(C.refusal(asOf, firstHeld(), c.key), Resp); }
    let body = m.feed.json;
    let core = null, scoresFailed = false;
    if (c.key === 'ccy-strength') { try { core = await scoresAt(asOf); } catch { scoresFailed = true; } }
    if (scoresFailed) note(c.key, 'noscores', { ts: snap.ts, ld: snap.ld });
    else if (core && core.ts > snap.ts) { body = C.overlayStrength(body, core); note(c.key, 'overlay', { ts: core.ts, base: snap.ts }); }
    else note(c.key, 'snapshot', { ts: snap.ts, ld: snap.ld, approx: m.approx });
    if (body && typeof body === 'object' && !Array.isArray(body)) body = { ...body, asofRecord: { ts: snap.ts, ld: snap.ld, asOf: C.formatAsofParam(asOf), approx: m.approx } };
    return jsonResp(body, Resp);
  }

  // ── the page: button, banner, panel ──
  const header = doc.querySelector('header.top');
  const bar = doc.createElement('div'); bar.id = 'asofbar'; bar.className = 'asof-bar'; bar.setAttribute('role', 'status'); bar.setAttribute('aria-live', 'polite'); bar.setAttribute('data-surface', 'widget.asof'); bar.hidden = true;
  if (header?.after) header.after(bar); else doc.body.appendChild(bar);
  const pop = doc.createElement('div'); pop.id = 'asofpop'; pop.className = 'asof-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Time machine'); pop.setAttribute('data-surface', 'widget.asof'); pop.hidden = true;
  doc.body.appendChild(pop);

  let paintT = null;
  function paintSoon() { if (paintT) return; paintT = (win.setTimeout ?? setTimeout)(() => { paintT = null; paintLog(); paintBar(); }, 250); }
  function counts() {
    const v = [...st.log.values()], n = h => v.filter(x => x.how === h).length;
    return { rec: n('snapshot') + n('noscores') + n('overlay') + n('deskrun') + n('cut'), none: n('refused'), pass: n('pass') };
  }
  function paintBar() {
    if (!A.active && !A.holding) { bar.hidden = true; return; }
    const k = counts();
    bar.hidden = false;
    try { const h = header?.getBoundingClientRect?.().height; if (h) bar.style.top = `${Math.round(h)}px`; } catch { /* fine */ }
    bar.innerHTML = `<b class="asof-t">${esc(C.bannerText(A.t))}</b><span class="asof-s">${A.active ? `${k.rec} reading${k.rec === 1 ? '' : 's'} from the record${k.none ? `, ${k.none} with no record at that time` : ''}` : 'loading the saved records…'}</span>
<span class="asof-b"><button type="button" class="btn" data-asof="open">Time controls</button><button type="button" class="btn" data-asof="live">Back to live</button></span>`;
  }
  function paintBtn() {
    btn.hidden = false;
    btn.textContent = A.active || A.holding ? `As of ${C.formatClock(A.t).replace(' UTC', '')}` : 'Time machine';
    btn.setAttribute('aria-expanded', String(st.popOpen));
    btn.classList?.toggle?.('asof-live', !!A.active);
    updateDock();
  }
  function logHtml() {
    const by = C.describeLog([...st.log.values()]);
    const rows = Object.entries(C.HOW_LABEL).map(([h, label]) => {
      const list = by[h] ?? []; if (!list.length) return '';
      const keys = list.slice(0, 12).map(x => `<code>${esc(String(x.key).replace(/^\/api\//, ''))}</code>`).join(' ');
      return `<div class="asof-lr"><b>${esc(label)}: ${list.length}</b><div class="asof-keys">${keys}${list.length > 12 ? ` and ${list.length - 12} more` : ''}</div></div>`;
    }).join('');
    return rows || '<p class="muted">Nothing has been read yet.</p>';
  }
  function paintLog() { const el = pop.querySelector('#asof-log'); if (el) el.innerHTML = logHtml(); }
  function paintPop() {
    const cv = st.cv, t = A.t ?? now();
    const pos = cv ? C.position(cv, t) : 'empty';
    const warn = !cv ? '' : pos === 'before' ? `<p class="asof-warn">That is before the first snapshot (${esc(C.formatClock(cv.firstCore))}). Every board would say there is no record.</p>` : pos === 'after' ? '<p class="asof-warn">That is after the last snapshot. Use Back to live for now.</p>' : '';
    pop.innerHTML = `<div class="asof-h"><b>Time machine</b><span class="chip">preview</span><button type="button" class="btn" data-asof="close" aria-label="Close the time controls">×</button></div>
<p class="asof-p">Pick a moment and the whole terminal redraws as the saved records showed it then. Nothing live is shown in a past view: a board with no record at that time says so. It describes what was shown; it is not a forecast.</p>
<div class="asof-row"><button type="button" class="btn asof-livebtn" data-asof="live"${A.active || A.holding ? '' : ' disabled'}>${A.active || A.holding ? '⮌ Back to live' : 'You are on the live terminal'}</button></div>
<div class="asof-row"><label for="asof-dt">Date and time (UTC)</label><input id="asof-dt" type="datetime-local" value="${esc(C.formatLocalInput(t))}"${cv?.firstCore ? ` min="${esc(C.formatLocalInput(cv.firstCore))}"` : ''}><button type="button" class="btn" data-asof="go">Go</button></div>
<div class="asof-row asof-q" role="group" aria-label="Move the time">${[['-1d', '−1 day'], ['-1h', '−1 hour'], ['+1h', '+1 hour'], ['+1d', '+1 day']].map(([o, l]) => `<button type="button" class="btn" data-asof-off="${o}">${l}</button>`).join('')}</div>
${cv?.nCore ? `<div class="asof-row"><input id="asof-scrub" type="range" aria-label="Scrub through the snapshots" min="${cv.firstCore}" max="${cv.lastCore}" step="300000" value="${Math.min(Math.max(t, cv.firstCore), cv.lastCore)}"><span id="asof-scrubl" class="asof-sl">${esc(C.formatClock(Math.min(Math.max(t, cv.firstCore), cv.lastCore)))}</span></div>` : ''}
<div class="asof-row asof-play" role="group" aria-label="Play forward"><button type="button" class="btn" data-asof="play" aria-pressed="${st.playing}">${st.playing ? '❚❚ Pause' : '▶ Play'}</button>${C.SPEEDS.map(s => `<button type="button" class="btn" data-asof-speed="${s}" aria-pressed="${s === st.speed}">x${s}</button>`).join('')}</div>
${warn}<p class="asof-p muted" id="asof-cov">${esc(cv ? C.coverageText(cv) : st.histErr ?? 'Reading what the snapshots cover…')}</p>
<details class="asof-d"><summary>What you are seeing</summary><div id="asof-log">${logHtml()}</div></details>
<p class="asof-p muted">Your own settings (alerts, monitors, saved searches, favourites) are not market data, so they stay live and keep working. Candles are cut at the time. Boards built from a daily feed show that feed as it stood at the day's record, not minute by minute; only the currency strength scores are laid over at five-minute detail.</p>`;
  }
  function openPop() { st.popOpen = true; pop.hidden = false; paintPop(); paintBtn(); loadHeat().then(() => { if (st.popOpen) paintPop(); }); }
  function closePop() { st.popOpen = false; pop.hidden = true; paintBtn(); }

  // ── moving the clock ──
  const urlWith = ms => { const u = new URL(win.location.href); if (ms == null) { u.searchParams.delete('asof'); if (/^#asof=/.test(u.hash)) u.hash = ''; } else u.searchParams.set('asof', C.formatAsofParam(ms)); return u.toString(); };
  /** Set a time: a fresh load under the clock, so every board (including ones built lazily) is built from the record. */
  function setTime(ms, { play = false } = {}) {
    if (!Number.isFinite(ms)) return false;
    try { if (play && ss) ss.setItem(PLAY_KEY, JSON.stringify({ speed: st.speed })); else ss?.removeItem?.(PLAY_KEY); } catch { /* fine */ }
    win.location.assign(urlWith(ms)); return true;
  }
  function goLive() { st.playing = false; stopLoop(); try { ss?.removeItem?.(PLAY_KEY); } catch { /* fine */ } A.deactivate(); win.location.assign(urlWith(null)); return true; }
  /** Move while playing or scrubbing: redraw the boards that load() builds, without a page load. Boards built lazily redraw when they next load. */
  function inPlace(ms) {
    A.t = ms; st.log.clear(); A.log = [];
    try { win.history?.replaceState?.(null, '', urlWith(ms).replace(win.location.origin, '')); } catch { /* the address stays */ }
    paintBar(); paintBtn();
    const dt = pop.querySelector('#asof-dt'); if (dt) dt.value = C.formatLocalInput(ms);
    const sl = pop.querySelector('#asof-scrubl'); if (sl) sl.textContent = C.formatClock(ms);
    const sc = pop.querySelector('#asof-scrub'); if (sc) sc.value = String(ms);
    try { win.load?.(); } catch (e) { console.warn('asof redraw', e); }
    try { win.dispatchEvent?.(new win.Event('deskasof')); } catch { /* no events here */ }
  }
  function step(offMs) {
    if (!Number.isFinite(offMs)) return false;
    if (A.active) { inPlace(A.t + offMs); return true; }
    return setTime(now() + offMs);
  }
  function stopLoop() { if (st.timer) { (win.clearTimeout ?? clearTimeout)(st.timer); st.timer = null; } }
  function loop() {
    stopLoop(); if (!st.playing || !A.active) return;
    st.timer = (win.setTimeout ?? setTimeout)(() => {
      const t = now(), dt = t - st.last; st.last = t;
      const last = st.cv?.lastCore ?? now();
      const nt = C.advance(A.t, dt, st.speed, last);
      inPlace(nt);
      if (nt >= last) { st.playing = false; paintPop(); updateDock(); return; }
      loop();
    }, 1500);
  }
  function togglePlay() {
    if (!A.active) { const v = pop.querySelector('#asof-dt')?.value; const t = C.parseAsofValue(v ? `${v}Z` : null) ?? (st.cv?.firstCore ?? null); return t != null ? setTime(t, { play: true }) : false; }
    st.playing = !st.playing; st.last = now(); paintPop(); updateDock(); loop(); return true;
  }

  // ── the docked time bar: pinned to the bottom of the page whenever the feature is on, in live mode too (collapsible to a small tab, remembered) ──
  const DOCK_KEY = 'deskAsofDock';
  const ls = () => { try { return win.localStorage; } catch { return null; } };
  // closed until opened, on every screen (review 2026-11-27: open by default it took ~125px of every screen and covered the Chart pane); the LIVE tab and the
  // top-bar chip open it, and the choice is remembered
  { const saved = ls()?.getItem?.(DOCK_KEY); st.dockOpen = saved == null ? false : saved !== '0'; }   // phone: the time bar starts as a small LIVE tab until you open it
  st.heat = null; st.heatP = null; st.histErr = null; st.preview = null; st.loading = false; st.loadT = null;
  const chip = doc.getElementById('asofchip');
  const dock = doc.createElement('div'); dock.id = 'asofdock'; dock.className = 'asof-dock'; dock.setAttribute('role', 'region'); dock.setAttribute('aria-label', 'Time machine: the recorded history and where you are in it'); dock.setAttribute('data-surface', 'widget.asof'); dock.hidden = true;
  dock.innerHTML = `<div class="ad-main"><span class="ad-livewrap" id="ad-livewrap"></span>
<span class="ad-steps" role="group" aria-label="Step the time">${K.STEP_BUTTONS.map(([o, l]) => `<button type="button" class="btn" data-asof-off="${o}">${l}</button>`).join('')}</span>
<span class="ad-play" role="group" aria-label="Play forward"><button type="button" class="btn" id="ad-play" data-asof="play" aria-pressed="false">▶ Play</button>${K.SPEEDS.map(s => `<button type="button" class="btn" data-asof-speed="${s}" aria-pressed="${s === st.speed}">x${s}</button>`).join('')}</span>
<button type="button" class="ad-read" id="ad-read" data-asof="open" title="Pick an exact date and time">Now · pick a time</button>
<button type="button" class="btn ad-x" data-asof="dock-close" aria-label="Collapse the time bar" title="Collapse the time bar">▾</button></div>
<div class="ad-trackwrap"><div class="ad-track" id="asof-track" role="slider" tabindex="0" aria-label="Time: drag to go back or forward through the recorded history. Arrow keys step, Home is the first record, End is back to live." aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="Now">
<svg class="ad-heat" id="ad-heat" viewBox="0 0 1000 20" preserveAspectRatio="none" aria-hidden="true"></svg><span class="ad-marks" id="ad-marks" aria-hidden="true"></span><span class="ad-handle" id="ad-handle" aria-hidden="true"></span></div>
<div class="ad-ticks" id="ad-ticks" aria-hidden="true"></div></div>
<div class="ad-cov" id="ad-cov">Reading what is recorded…</div>`;
  doc.body.appendChild(dock);
  const tab = doc.createElement('button'); tab.type = 'button'; tab.id = 'asofdocktab'; tab.className = 'asof-tab'; tab.setAttribute('data-surface', 'widget.asof'); tab.setAttribute('data-asof', 'dock-open'); tab.setAttribute('aria-label', 'Open the time bar'); tab.hidden = true;
  doc.body.appendChild(tab);
  const isPast = () => !!(A.active || A.holding);
  const range = () => K.trackRange(st.cv, now());
  const setVar = (k, v) => { try { doc.documentElement?.style?.setProperty?.(k, v); } catch { /* fine */ } };
  function renderHeat() {
    const h = st.heat, { from, to } = range();
    const svg = dock.querySelector('#ad-heat'), marks = dock.querySelector('#ad-marks'), ticks = dock.querySelector('#ad-ticks'), cov = dock.querySelector('#ad-cov');
    if (svg) svg.innerHTML = K.heatBins(h?.pts ?? [], from, to, { stepMin: h?.stepMin ?? 5 }).map(b => `<rect x="${(b.left * 1000).toFixed(1)}" y="0" width="${Math.max(1.5, (b.right - b.left) * 1000).toFixed(1)}" height="20" class="hl hl${b.level < 0 ? 'n' : b.level}"/>`).join('');
    if (marks) marks.innerHTML = K.fullMarks(h?.cv?.fullDays, from, to).map(m => `<i style="left:${(m.frac * 100).toFixed(2)}%" title="A full daily record of the feeds (about 10:00 London)"></i>`).join('');
    if (ticks) ticks.innerHTML = K.dayTicks(from, to).map(t => `<span style="left:${(t.frac * 100).toFixed(2)}%">${esc(t.label)}</span>`).join('');
    if (cov) cov.textContent = h ? K.firstRecordText(h.cv) : 'Reading what is recorded…';
  }
  function updateDock() {
    const open = st.dockOpen, past = isPast(), { from, to } = range();
    dock.hidden = !open; tab.hidden = open;
    doc.documentElement?.classList?.toggle?.('asof-dock-open', open);
    dock.className = `asof-dock${past ? ' ad-pastmode' : ''}${st.loading ? ' ad-loading' : ''}`;
    if (st.loading) dock.setAttribute('aria-busy', 'true'); else dock.removeAttribute('aria-busy');
    const lw = dock.querySelector('#ad-livewrap');
    if (lw) lw.innerHTML = past ? '<button type="button" class="ad-live ad-past" data-asof="live" title="Go back to the live terminal (End or Esc)">⮌ Back to live</button>' : '<span class="ad-live ad-isLive" title="You are looking at the live terminal"><i></i>LIVE</span>';
    const shown = st.loading ? (st.loadT ?? A.t) : A.t;
    const rd = dock.querySelector('#ad-read'); if (rd) rd.textContent = K.readout({ active: past, t: shown, loading: st.loading, preview: st.preview });
    const pl = dock.querySelector('#ad-play'); if (pl) { pl.textContent = st.playing ? '❚❚ Pause' : '▶ Play'; pl.setAttribute('aria-pressed', String(st.playing)); }
    for (const b of dock.querySelectorAll('[data-asof-speed]')) b.setAttribute('aria-pressed', String(Number(b.dataset.asofSpeed) === st.speed));
    const t = st.preview ?? (past ? (st.loading ? shown : A.t) : now());
    const f = K.fracOf(t ?? now(), from, to);
    const handle = dock.querySelector('#ad-handle'); if (handle) handle.setAttribute('style', `left:${(f * 100).toFixed(2)}%`);
    const track = dock.querySelector('#asof-track');
    if (track) { track.setAttribute('aria-valuemin', String(from)); track.setAttribute('aria-valuemax', String(to)); track.setAttribute('aria-valuenow', String(Math.round(t ?? now()))); track.setAttribute('aria-valuetext', past || st.preview != null ? C.formatClock(t) : 'Now (live)'); }
    const shut = !past && doc.documentElement?.dataset?.market === 'closed';
    tab.textContent = past ? `⏱ PAST · ${C.formatClock(A.t ?? now()).replace(' UTC', '')}` : shut ? '⏱ CLOSED' : '⏱ LIVE';
    tab.className = `asof-tab${past ? ' ad-pastmode' : ''}`;
    // markets shut (js/terminal/marketStateView.js stamps <html data-market>): the chip never says LIVE over Thursday's close (site review, 2026-12-27)
    if (chip) { chip.hidden = false; chip.textContent = past ? 'PAST' : shut ? 'CLOSED' : 'LIVE'; chip.className = `chip ${past || shut ? 'gold' : 'up'} asof-chip`; chip.setAttribute('title', past ? `Viewing ${C.formatClock(A.t ?? now())}: click to go back to live` : shut ? 'Markets are closed: the terminal shows the last prices. Click to show or hide the time bar' : 'Live. Click to show or hide the time bar'); chip.setAttribute('aria-label', past ? 'Past view. Go back to live.' : shut ? 'Markets closed. Show or hide the time bar.' : 'Live. Show or hide the time bar.'); }
    setVar('--asof-dock-h', open ? `${Math.max(64, dock.offsetHeight || 96)}px` : '0px');
  }
  function openDock(on) { st.dockOpen = on; try { ls()?.setItem?.(DOCK_KEY, on ? '1' : '0'); } catch { /* fine */ } updateDock(); if (on) loadHeat(); }
  function loadHeat() {
    if (st.heatP) return st.heatP;
    st.heatP = (async () => {
      const index = await loadIndex(), first = firstHeld();
      const { points: pts, stepMin } = first ? await readSnapshots(readJson, { fields: 'stress', step: 5, from: first, to: now() }) : { points: [], stepMin: 0 };
      st.cv = C.coverage(index, pts, { stepMin }); st.histErr = null;
      st.heat = { cv: st.cv, pts, stepMin: stepMin || 5 };
      renderHeat(); updateDock();
    })().catch(e => { st.heatP = null; st.histErr = `The recorded history could not be read (${e.message}). You can still type a date and time.`; for (const c of [dock.querySelector('#ad-cov'), pop.querySelector('#asof-cov')]) if (c) c.textContent = st.histErr; });
    return st.heatP;
  }
  /** Where a drag or a key sends the time. Live to past reloads under the clock (so no live board survives); past to past redraws in place. */
  function commitTime(t) {
    const { to } = range();
    if (t >= to - 5 * 60_000) { if (isPast()) goLive(); return true; }
    st.loading = true; st.loadT = t; st.preview = null; updateDock();
    if (A.active) { inPlace(t); (win.setTimeout ?? setTimeout)(() => { st.loading = false; st.loadT = null; updateDock(); }, 1200); return true; }
    return setTime(t);
  }
  function scrubTo(frac, commit) {
    const { from, to } = range(), t = K.timeAtFrac(frac, from, to);
    if (!commit) { st.preview = t; updateDock(); return t; }
    st.preview = null; commitTime(t); return t;
  }
  function jumpFirst() { const cv = st.cv; if (!cv?.nCore) return false; return commitTime(cv.firstCore); }
  function runKey(a) {
    switch (a?.op) {
      case 'step': return step(a.ms);
      case 'first': return jumpFirst();
      case 'live': if (isPast()) goLive(); return true;
      case 'play': return togglePlay();
      default: return false;
    }
  }
  const track = dock.querySelector('#asof-track');
  let dragging = false;
  const fracOfEvent = e => { const r = track.getBoundingClientRect?.() ?? { left: 0, width: 0 }; return r.width > 0 ? (e.clientX - r.left) / r.width : 0; };
  track.addEventListener('pointerdown', e => { dragging = true; try { track.setPointerCapture?.(e.pointerId); } catch { /* fine */ } scrubTo(fracOfEvent(e), false); e.preventDefault?.(); });
  track.addEventListener('pointermove', e => { if (dragging) scrubTo(fracOfEvent(e), false); });
  track.addEventListener('pointerup', e => { if (!dragging) return; dragging = false; scrubTo(fracOfEvent(e), true); });
  track.addEventListener('pointercancel', () => { dragging = false; st.preview = null; updateDock(); });
  dock.addEventListener('keydown', e => {
    if (e.target?.closest?.('input, select, textarea')) return;
    if (e.key === ' ' && e.target?.id !== 'asof-track') return;   // Space on a button presses that button
    const a = K.keyAction(e.key, { shift: e.shiftKey, ctrl: e.ctrlKey, meta: e.metaKey, alt: e.altKey });
    if (!a) return;
    if ((e.key === 'Enter') && e.target?.id !== 'asof-track') return;
    e.preventDefault?.(); runKey(a);
  });

  // ── events ──
  const onClick = e => {
    const t = e.target?.closest?.('[data-asof],[data-asof-off],[data-asof-speed]'); if (!t) return;
    if (t.dataset.asofOff) { const off = C.parseOffset(t.dataset.asofOff); if (A.active) step(off); else setTime(now() + off); return; }
    if (t.dataset.asofSpeed) {
      const picked = Number(t.dataset.asofSpeed), narrow = !!win.matchMedia?.('(max-width: 700px)')?.matches && dock.contains?.(t);
      st.speed = narrow && picked === st.speed ? K.SPEEDS[(K.SPEEDS.indexOf(picked) + 1) % K.SPEEDS.length] : picked;   // on a phone only the chosen speed shows: tapping it moves to the next
      if (st.playing) st.last = now(); paintPop(); updateDock(); return;
    }
    switch (t.dataset.asof) {
      case 'close': closePop(); btn.focus?.(); break;
      case 'dock-close': openDock(false); break;
      case 'dock-open': openDock(true); break;
      case 'open': openPop(); break;
      case 'live': goLive(); break;
      case 'play': togglePlay(); break;
      case 'go': { const v = pop.querySelector('#asof-dt')?.value; const ms = C.parseAsofValue(v ? `${v}Z` : null); if (ms != null) setTime(ms); break; }
      default: break;
    }
  };
  pop.addEventListener('click', onClick); bar.addEventListener('click', onClick); dock.addEventListener('click', onClick); tab.addEventListener('click', onClick);
  const onBtn = () => openDock(!st.dockOpen);   // the top-bar button shows or hides the time bar; the bar's readout opens the exact-time box
  btn.addEventListener('click', onBtn);
  // Escape: closes the exact-time box first; otherwise, in a past view, goes back to live, unless another dialog is open (captured first so the command line's own Escape is not mistaken for ours)
  const dialogOpen = () => [...(doc.querySelectorAll?.('[role="dialog"]') ?? [])].some(d => d !== pop && !d.hidden);
  const onKey = e => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (st.popOpen) { closePop(); btn.focus?.(); return; }
    if (isPast() && !dialogOpen() && !/INPUT|TEXTAREA|SELECT/.test(String(doc.activeElement?.tag ?? doc.activeElement?.tagName ?? '').toUpperCase())) goLive();
  };
  doc.addEventListener('keydown', onKey, true);
  if (chip) chip.addEventListener('click', () => { if (isPast()) goLive(); else openDock(!st.dockOpen); });
  win.addEventListener?.('marketstate', () => updateDock());   // the Friday close and the Sunday reopen change the chip's word
  pop.addEventListener('input', e => { const t = e.target; if (t?.id === 'asof-scrub') { const sl = pop.querySelector('#asof-scrubl'); if (sl) sl.textContent = C.formatClock(Number(t.value)); } });
  pop.addEventListener('change', e => { const t = e.target; if (t?.id === 'asof-scrub' && A.active) inPlace(Number(t.value)); else if (t?.id === 'asof-scrub') setTime(Number(t.value)); });

  const api = {
    set: ms => setTime(ms), live: goLive, step, open: openPop, close: closePop, dock: openDock, key: e => runKey(K.keyAction(e.key, { shift: e.shiftKey })), scrub: scrubTo,
    act(a) {
      switch (a?.op) {
        case 'live': return goLive();
        case 'set': return setTime(a.t);
        case 'step': return step(a.ms);
        case 'open': openPop(); return true;
        default: return false;
      }
    },
    state: () => ({ active: !!A.active, holding: !!A.holding, t: A.t, playing: st.playing, speed: st.speed, coverage: st.cv, dockOpen: st.dockOpen, preview: st.preview, loading: st.loading }),
    _answer: answer,
  };
  win.deskAsof = api;

  // ── start: with an as-of time in the address, bring the clock up and let the held reads go ──
  paintBar(); paintBtn(); renderHeat(); if (st.dockOpen || isPast()) loadHeat();
  doc.documentElement?.classList?.add?.('asof-ready');
  if (A.requested && A.t != null && A.holding) {
    loadIndex().then(() => {
      A.activate((p, realF) => answer(p, realF), A.t);
      doc.documentElement?.classList?.add?.('asof-on'); paintBar(); paintBtn(); updateDock();
      let resume = null; try { resume = ss?.getItem?.(PLAY_KEY); ss?.removeItem?.(PLAY_KEY); } catch { /* fine */ }
      if (resume) { try { const r = JSON.parse(resume); if (C.SPEEDS.includes(r.speed)) st.speed = r.speed; } catch { /* default */ } st.playing = true; st.last = now(); win.setTimeout?.(loop, 4000); }
    }).catch(e => { A.abandon(`the snapshots could not be read (${e.message})`); paintBtn(); const n = doc.createElement('div'); n.className = 'asof-toast'; n.setAttribute('role', 'status'); n.textContent = `The time machine could not load (${e.message}), so this page is live.`; doc.body.appendChild(n); win.setTimeout?.(() => n.remove(), 8000); });
  }
  return true;
}
