// js/terminal/signalNoiseView.js: draws "Signal or noise" from the core dataset state-horizon (/api/core/state-horizon, js/core/stateHorizon.js). No figure is
// worked out here. One row per market: the ratio, a bar splitting its last 63 sessions into the three drivers and what was left over, the leading driver and
// the way the link ran, where that sits in the market's own past, five years of it, and the day it runs to. Description only.
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), fin = Number.isFinite;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const day = d => (/^\d{4}-\d{2}-\d{2}$/.test(String(d ?? '')) ? `${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}` : '');
export const WORD = { 'driver-led': 'Driver-led', 'part-led': 'Part-led', noise: 'Mostly noise' };
const SHORT = { yield: 'yields', dollar: 'the dollar', risk: 'risk mood' }, cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const pct = v => (fin(v) ? `${Math.round(v)}%` : '–');

/** Five years of month-end readings, then today's. The line at half marks a ratio of 1. */
export function spark(it, w = 110, h = 26) {
  const m = (it.history ?? []).slice(-60).map(x => x[1]), now = fin(it.explainedPct) ? it.explainedPct / 100 : null;
  if (m.length < 6) return '';
  const xs = i => (i / m.length * (w - 6)).toFixed(1), y = v => (h - 2 - v * (h - 4)).toFixed(1);
  const say = `Share explained, month ends to ${it.historyTo}${now == null ? '' : `, then ${pct(it.explainedPct)} on ${it.asOf}`}`;
  return `<svg class="sn-sp" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(say)}"><title>${esc(say)}</title><line x1="0" x2="${w}" y1="${y(0.5)}" y2="${y(0.5)}"/><polyline points="${m.map((v, i) => `${xs(i)},${y(v)}`).join(' ')}"/>${now == null ? '' : `<circle cx="${w - 3}" cy="${y(now)}" r="2.6"/>`}</svg>`;
}
export function barHtml(it) {
  const seg = it.components.filter(c => c.held).map(c => `<i class="sn-${c.id}" style="width:${Math.max(0, c.value).toFixed(1)}%" title="${esc(c.name)}: ${pct(c.value)}"></i>`).join('');
  return `<div class="sn-bar" role="img" aria-label="${esc(it.components.map(c => `${c.name} ${pct(c.value)}`).join(', '))}, left over ${pct(100 - it.explainedPct)}">${seg}</div>`;
}
const sg = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}` : '–');
/** The market's own move over the window, then the drivers' part and the rest. */
export function moveHtml(m) {
  if (!m) return '<span class="sn-sub">not held</span>';
  const u = m.unit === '%' ? '%' : ' bp of yield';
  return `<b class="sn-mv">${sg(m.total)}${u}</b><span class="sn-sub">drivers ${sg(m.explained)}, <span class="${m.outsized ? 'sn-big' : ''}">left over ${sg(m.left)}</span></span><span class="sn-sub">${m.outsized ? 'more than' : 'within'} the usual ±${(2 * m.usual).toFixed(1)}</span>`;
}
function rowHtml(it, newest) {
  if (!it.state) return `<div class="sn-row sn-off" data-m="${esc(it.id)}"><div class="sn-m"><b>${esc(it.name)}</b></div><div class="sn-why">Not read: ${esc(it.why)}.</div></div>`;
  // a market five or more days behind the newest row is marked, whatever its own engine calls stale (2026-12-29: GBP/USD and the FTSE stood on 17 Dec unmarked)
  const old = it.stale || (newest && Date.parse(newest) - Date.parse(it.asOf) >= 5 * 864e5), px = it.id === 'US10Y' ? 'The price: ' : '';
  const lead = it.components.find(c => c.id === it.lead), also = it.components.find(c => c.id === it.alsoLead);
  const by = lead ? `<b>${esc(cap(SHORT[lead.id]))}${also ? ` and ${esc(SHORT[also.id])}` : ''}</b><span class="sn-sub">${px}${esc(px ? lead.link : cap(lead.link))}</span>` : '<b>None clear</b><span class="sn-sub">No more than luck would give</span>';
  const own = it.ownThird ? `<b>${esc(cap(it.ownThird))}</b><span class="sn-sub">${it.lasts ? 'Readings here tend to last' : 'Readings here have not lasted well'}</span>` : '<span class="sn-sub">not held</span>';
  return `<div class="sn-row" data-m="${esc(it.id)}"><div class="sn-m"><b>${esc(it.name)}</b><span class="sn-sub${old ? ' sn-old' : ''}">${old ? 'old: ' : ''}to ${esc(day(it.asOf))}</span></div>
<div class="sn-r"><b class="sn-num">${it.score.toFixed(it.score >= 10 ? 0 : 1)}</b><span class="sn-w sn-${esc(it.state)}">${esc(WORD[it.state])}</span></div>
<div class="sn-b">${barHtml(it)}<span class="sn-sub">${pct(it.explainedPct)} explained</span></div>
<div class="sn-v" data-l="The move, and what is left over">${moveHtml(it.move)}</div><div class="sn-l" data-l="Led by">${by}</div><div class="sn-o" data-l="Against its own past">${own}</div><div class="sn-h" data-l="Five years">${spark(it)}</div></div>`;
}

/** The panel. env = the /api/core/state-horizon answer; null = still loading. */
export function panelHtml(env) {
  const head = sub => `<div class="ch"><span class="lbl">Signal or noise: what has been moving each market</span>${sub ? `<span class="r muted">${esc(sub)}</span>` : ''}</div>`;
  if (!env) return `<div class="card sn-card">${head('')}<p class="muted">Loading…</p></div>`;
  if (!env.data?.items) return `<div class="card sn-card">${head('')}<p class="muted">${esc(env.error ?? 'This read is not available.')}</p></div>`;
  const its = [...env.data.items].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)), c = env.data.carry, newest = its.map(i => i.asOf).filter(Boolean).sort().at(-1), from = its.find(i => i.asOf === newest && i.from)?.from;
  return `<div class="card sn-card">${head(`last 63 sessions${from ? `, ${day(from)} to ${day(newest)}` : ''}`)}
<p class="sn-lead">How much of each market's daily movement lined up with yields, the dollar and risk mood, divided by how much did not. <b>Above 1, the drivers led. Below 1, more of it was noise.</b></p>
<div class="sn-key"><span><i class="sn-yield"></i>2-year yields</span><span><i class="sn-dollar"></i>Dollar</span><span><i class="sn-risk"></i>Risk mood</span><span><i class="sn-rest"></i>Left over</span></div>
<div class="sn-row sn-hdr"><div>Market</div><div>Signal ÷ noise</div><div>What moved it</div><div>The move</div><div>Led by</div><div>Against its own past</div><div>Five years</div></div>${its.map(it => rowHtml(it, newest)).join('')}
<p class="muted sn-foot">Every move here is over 63 sessions, about three months. The 20-session moves elsewhere on this page can point the other way: a market can be down over three months and up over the last one.</p>
<details class="sn-how"><summary class="muted">How to read the columns, and what this does not say</summary><p class="muted sn-foot">The move is how far price went over the same sessions (the 10-year note: its yield). Drivers is the part its usual links to the three account for; left over is the rest. The usual size is what daily noise alone adds up to 19 times in 20. A left-over move is not a sign that price will come back: we tested that and found no reliable edge.
<br>Noise means not explained by these three; something else, such as earnings or a supply shock, may have led. For a dollar pair, a high reading mostly says the whole dollar was moving, not that pair alone. It is a same-day link: it does not say which way price goes next, and a big driver move has not predicted the months after it in our tests.
A market in the high third of its own past was there again ${c.month.afterHigh}% of the time a month later, against ${c.month.afterLow}% after a low one. The Nasdaq rates read elsewhere uses 120 sessions, so its figure differs. Five-year lines are month ends from the study, with the dot for the latest reading.</p></details></div>`;
}

// ── mount: one fetch shared by every host on the page ──
export const REFRESH_MS = 30 * 60_000;
let state = { at: 0, data: null, p: null };
const on = id => (typeof globalThis.deskSurfaceOn === 'function' ? globalThis.deskSurfaceOn(id) !== false : true);
async function getJson(url) { try { const r = await fetch(url, { credentials: 'same-origin' }); return r.ok ? await r.json() : { ok: false, error: `${url} answered HTTP ${r.status}` }; } catch (e) { return { ok: false, error: `${url}: ${e.message}` }; } }
export function get() {
  if (state.data?.data && Date.now() - state.at < REFRESH_MS - 5_000) return Promise.resolve(state.data);
  state.p ??= getJson('/api/core/state-horizon').then(d => { state = { at: Date.now(), data: d, p: null }; fill(); return d; });
  return state.p;
}
export const inner = surface => { if (!on(surface)) return ''; if (typeof document !== 'undefined' && !state.data) get(); return panelHtml(state.data); };
export function fill() { for (const h of document.querySelectorAll('[data-sn-host]')) { const open = !!h.querySelector('details[open]'); h.innerHTML = inner(h.dataset.snHost); if (open) h.querySelector('details')?.setAttribute('open', ''); } }
if (typeof document !== 'undefined') {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'js/terminal/signal-noise.css'; document.head.appendChild(l);
  globalThis.signalNoise = { get, inner, fill }; fill();
  setInterval(() => { if (!document.hidden && document.querySelector('[data-sn-host]')) get(); }, REFRESH_MS);
}
