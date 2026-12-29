// js/terminal/signalShade.js: "Signal / noise" shading behind a candle chart (owner 2026-12-26: "add it as an option to turn on and off on the chart, for each asset").
// The background takes the colour of the driver that led the market's last 63 sessions (2-year yields, the dollar, risk mood), stronger the more of the daily
// movement the three explained; nothing is drawn while they explained no more than luck would. The figures are the core's (/api/core/state-horizon/series,
// js/core/stateHorizon.js seriesOf); nothing is worked out here. Off until switched on; the choice is remembered in this browser. Description of the past only.
import { WORD, day } from './signalNoiseView.js';

const KEY = 'deskSignalShade', LEAD = ['yields', 'the dollar', 'risk mood'], TOKEN = ['gold', 'blue', 'teal'];
const store = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
export const isOn = (s = store()) => { try { return s?.getItem(KEY) === '1'; } catch { return false; } };
const save = (v, s = store()) => { try { s?.setItem(KEY, v ? '1' : '0'); } catch { /* storage blocked */ } };

/** The trading day a bar belongs to: OANDA's day runs 17:00 to 17:00 New York and takes the date it ends on, so a bar after 17:00 is tomorrow's. */
const NY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }), memo = new Map();
export function sessionDate(sec) {
  let d = memo.get(sec); if (d) return d;
  d = NY.format(new Date((sec + 7 * 3600) * 1000)); if (memo.size > 20_000) memo.clear(); memo.set(sec, d); return d;
}
/** A daily candle opens at 17:00 New York the evening before: stamp it with the day it ends, so the axis says the day traders mean. */
export const dailyBars = bars => bars.map(b => ({ ...b, time: Date.parse(sessionDate(b.time)) / 1000 }));
const dateOf = (t, daily) => (daily ? new Date(t * 1000).toISOString().slice(0, 10) : sessionDate(t));
/** How strong the tint is: from the share explained, 0 to 1. */
export const alphaOf = x => Math.round((0.04 + 0.2 * x) * 100) / 100;
/** bars + the series -> runs of neighbouring bars with one colour: [{ from, to (bar times), lead, a }]. A noise reading breaks the run. A day with no reading
 * (a bank holiday: no yield was published) keeps the colour before it when a reading follows, so a holiday does not look like noise; after the last reading nothing is drawn. */
export function runsOf(bars, by, daily) {
  const out = [], end = [...by.keys()].at(-1) ?? ''; let cur = null;
  for (const b of bars) {
    const d = dateOf(b.time, daily), r = by.get(d), lead = r ? r[2] : -1;
    if (!r && d < end) { if (cur) cur.to = b.time; continue; }
    if (lead < 0) { cur = null; continue; }
    const a = alphaOf(r[1]);
    if (cur && cur.lead === lead && cur.a === a) cur.to = b.time; else out.push(cur = { from: b.time, to: b.time, lead, a });
  }
  return out;
}
/** One reading in words. */
export function sayOf(r) {
  if (!r) return '';
  const [d, x, lead] = r, word = lead < 0 ? 'noise' : x >= 0.5 ? 'driver-led' : 'part-led', q = x / (1 - x);
  return `${day(d)} ${d.slice(0, 4)}: signal ÷ noise ${q.toFixed(q >= 10 ? 0 : 1)}, ${WORD[word].toLowerCase()}${lead < 0 ? '' : `, ${LEAD[lead]} led`}`;
}

/** The latest reading with its age: the study needs that day's yields, so it stops at the last day every yield it uses was published. */
export function latestWords(r, now = Date.now()) {
  if (!r) return '';
  const [d, x, lead] = r, q = x / (1 - x), age = Math.floor((now - Date.parse(`${d}T12:00:00Z`)) / 864e5);
  return `${lead < 0 ? 'Mostly noise' : `${['Yields', 'Dollar', 'Risk mood'][lead]} led`}, signal ${q.toFixed(q >= 10 ? 0 : 1)}× noise, to ${day(d)}${age >= 2 ? ` (${age} days old: the yields it needs after that are not published yet)` : ''}`;
}

/** Lightweight Charts primitive: the runs, full height, behind everything else on the chart. */
class Bands {
  constructor() { this.runs = []; this.view = { zOrder: () => 'bottom', renderer: () => ({ draw: t => t.useBitmapCoordinateSpace(s => this.draw(s)) }) }; }
  attached({ chart, requestUpdate }) { this.chart = chart; this.update = requestUpdate; }
  detached() { this.chart = null; }
  paneViews() { return [this.view]; }
  draw({ context: c, bitmapSize, horizontalPixelRatio: k }) {
    if (!this.chart || !this.runs.length) return;
    const ts = this.chart.timeScale(), half = ts.options().barSpacing / 2, css = getComputedStyle(document.documentElement), col = TOKEN.map(t => css.getPropertyValue(`--${t}`).trim());
    c.save();
    for (const r of this.runs) {
      const a = ts.timeToCoordinate(r.from), b = ts.timeToCoordinate(r.to); if (a == null || b == null) continue;
      const x0 = Math.round((a - half) * k), x1 = Math.round((b + half) * k); if (x1 < 0 || x0 > bitmapSize.width) continue;
      c.globalAlpha = r.a; c.fillStyle = col[r.lead]; c.fillRect(x0, 0, x1 - x0, bitmapSize.height);
    }
    c.restore();
  }
}

/**
 * Put the switch and its key under a chart's candle-size pills.
 *   host       the pills' host (mountTfBar has already drawn into it)
 *   fetchJson  the page's own getJson
 * Returns { attach(chart, series), bars(bars, tf) -> the bars to draw (daily candles re-dated), stop() }.
 */
export function mountShade(host, { inst, fetchJson }) {
  if (typeof globalThis.deskSurfaceOn === 'function' && globalThis.deskSurfaceOn('panel.chart.signalnoise') === false) return { attach() {}, bars: (b, tf) => (tf === '1d' ? dailyBars(b) : b), stop() {} };
  if (!document.getElementById('snCss')) { const l = document.createElement('link'); l.id = 'snCss'; l.rel = 'stylesheet'; l.href = 'js/terminal/signal-noise.css'; document.head.appendChild(l); }
  const box = document.createElement('div'); box.className = 'sn-shade';
  box.innerHTML = '<button type="button" class="tfp-chip sn-sw" title="Colour the background by what was moving this market over the 63 sessions to each day">Signal / noise</button><span class="sn-k" hidden><span class="sn-key"><span><i class="sn-yield"></i>Yields led</span><span><i class="sn-dollar"></i>Dollar led</span><span><i class="sn-risk"></i>Risk mood led</span><span><i class="sn-rest"></i>Blank: noise, or not out yet</span></span><span class="sn-say" aria-live="off"></span><span class="sn-sub">Stronger colour means the drivers explained more of the 63 sessions to that day. It lags, and does not say where price goes next. Clearest on 1d.</span></span>';
  host.appendChild(box);
  const btn = box.querySelector('.sn-sw'), key = box.querySelector('.sn-k'), say = box.querySelector('.sn-say'), bands = new Bands();
  let on = isOn(), by = null, rows = null, last = [], daily = false, chart = null, asked = null, stopped = false;
  const tell = t => {   // the day under the crosshair, or the latest reading
    if (!rows) return; if (t == null) { say.textContent = latestWords(rows.at(-1)); return; }
    const d = dateOf(t, daily), r = by.get(d); say.textContent = r ? sayOf(r) : `${day(d)} ${d.slice(0, 4)}: ${d > rows.at(-1)[0] ? 'yields not published yet' : 'no reading'}`;
  };
  const paint = () => {
    btn.setAttribute('aria-pressed', String(on)); key.hidden = !on;
    bands.runs = on && by ? runsOf(last, by, daily) : []; bands.update?.();
  };
  async function load() {
    say.textContent = 'Loading…';
    asked ??= fetchJson(`/api/core/state-horizon/series?m=${encodeURIComponent(inst)}`);
    let r; try { r = await asked; } catch (e) { r = { error: e?.message }; }
    if (stopped) return;
    if (!r?.rows?.length) { asked = null; say.textContent = r?.error ?? 'No history could be read for this market.'; return; }
    rows = r.rows; by = new Map(rows.map(x => [x[0], x])); tell(null); paint();
  }
  btn.addEventListener('click', () => { on = !on; save(on); paint(); if (on && !by) load(); });
  paint(); if (on) load();
  return {
    attach(c, series) { chart = c; series.attachPrimitive(bands); c.subscribeCrosshairMove(p => { if (on) tell(p?.time); }); paint(); },
    bars(b, tf) { daily = tf === '1d'; last = daily ? dailyBars(b) : b; chart?.applyOptions({ timeScale: { timeVisible: !daily } }); paint(); return last; },
    stop() { stopped = true; },
  };
}
