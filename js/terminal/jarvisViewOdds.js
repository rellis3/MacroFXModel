// js/terminal/jarvisViewOdds.js: Helix's THE ODDS (view id 'odds'): what the prediction market (Kalshi) priced for a release in the 15 minutes before it, as bars, with the
// consensus and the print marked. The release special's "The Odds" chapter (owner 2026-12-10: "add weight to what the day expects"; "new visuals to show this off").
//
// ENCODING
//   bar height  = the chance the market gave that outcome, LINEAR from 0 to the tallest bar; the number sits on every bar of 5% or more
//   bar order   = the outcome's value, low to high (a decision: cut big, cut 25, no change, hike 25, hike big)
//   ▼ flag      = the bucket that printed (or the decision delivered), drawn brighter; the flag carries the words, so it never rests on colour
//   ▲ tick      = the consensus bucket, under the axis, labelled
// Data: /api/event-odds (js/eventOddsRoutes.js), shaped by js/eventOdds.js (oddsBars, tested). Only liquid markets play; a thin one never reaches the scene.
// CONTEXT, NOT A FORECAST: how surprising the print was by the market's own odds; nothing here says which way any market goes.
import { registerJarvisModule } from './jarvisModules.js';
import { registerShowScene } from './showCore.js';
import { londonParts } from './dayAheadCore.js';
import { oddsBars, countryOf, pickReleased, pickAhead, aheadScript, oddsFigures } from '../eventOdds.js';
import { isEvening } from './eveningCore.js';

const ID = 'odds';
const S = { block: null, ahead: [], mode: 'one', key: null, busy: null, showP: -1, showAt: 0 };
const W0 = { at: 0, busy: null, j: null };
const F10 = '10px ui-monospace,monospace', F11 = '11px ui-monospace,monospace', F13 = '600 13px ui-monospace,monospace', F16 = '600 16px ui-monospace,monospace';
const KEY = 'bars = the chance the prediction market (Kalshi) gave each outcome in the 15 minutes before the print · ▼ what printed · ▲ consensus · context, not a forecast';
const KEY_AHEAD = 'bars = the chance the prediction market (Kalshi) gives each outcome now · ▲ consensus · context, not a forecast';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const nowMs = api => (Number.isFinite(api?.st?.swNow) ? api.st.swNow : Date.now());       // st.swNow pins the clock (lab fixtures)
const dayOf = e => (Number.isFinite(e?.ms) ? londonParts(e.ms) : null);

/** The week's odds list (/api/event-odds), shared by both scenes, kept 2 minutes. */
function week(api) {
  if (W0.j && Date.now() - W0.at < 120_000) return Promise.resolve(W0.j);
  if (W0.busy) return W0.busy;
  W0.busy = Promise.resolve().then(() => api.jf('/api/event-odds', { cache: 'no-store', timeoutMs: 60_000 }))
    .then(j => { Object.assign(W0, { at: Date.now(), busy: null, j }); return j; }).catch(() => { W0.busy = null; return null; });
  return W0.busy;
}

/**
 * The released print the scene plays. In a special: the special's release (window.__helixRelease.key 'YYYY-MM-DD|CCY|HH:MM'). In the evening programme (no special):
 * today's releases. Either way a decision first, else the print that surprised most by its own odds; liquid markets only.
 */
export function loadOdds(api) {
  const key = api.win?.__helixRelease?.key, now = nowMs(api);
  if (!key && !isEvening(now)) return Promise.resolve(null);
  const k = key ?? `evening|${londonParts(now).date}`;
  if (S.key === k && (S.block || S.busy)) return S.busy ?? Promise.resolve(S.block);
  S.key = k;
  let keep;
  if (key) { const [date, ccy, hm] = String(key).split('|'), ctry = countryOf(ccy); keep = e => e.country === ctry && dayOf(e)?.date === date && dayOf(e)?.hm === hm; }
  else { const today = londonParts(now).date; keep = e => dayOf(e)?.date === today && e.ms <= now; }
  S.busy = week(api).then(j => { S.block = pickReleased(j?.events, keep); S.busy = null; return S.block; }).catch(() => { S.busy = null; return null; });
  return S.busy;
}

/** The morning's priced releases still to come today (at most two). */
export function loadAhead(api) {
  const now = nowMs(api); if (isEvening(now)) return Promise.resolve([]);
  const today = londonParts(now).date;
  return week(api).then(j => pickAhead(j?.events, e => dayOf(e)?.date === today && e.ms > now, 2)).catch(() => []);
}

/** The scene's spoken line: for a print, the range going in and how surprising it was; for a decision, the odds on what was delivered. */
export function oddsScript(b) {
  if (!b?.say) return null;
  return b.odds.kind === 'decision' ? b.say.post : [b.say.pre, b.say.post].filter(Boolean).join(' ') || null;
}

/** One release's bars in a box [x0, x0+span] between top and bot. */
function drawBlock(ctx, g, b, cx, maxSpan, top, bot, p, ahead) {
  const { C, fade, compact } = g, bars = oddsBars(b.odds), n = bars.length, o = b.odds; if (!n) return;
  const span = Math.min(maxSpan, n * (compact ? 70 : 110)), x0 = cx - span / 2, bw = span / n, gap = Math.max(2, bw * 0.12), max = Math.max(0.05, ...bars.map(x => x.p));
  const Y = v => bot - (bot - top) * v / max;
  ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.font = F16; ctx.textAlign = 'center';
  const when = ahead && Number.isFinite(b.ms) ? ` · ${londonParts(b.ms).hm} UK` : '';
  ctx.fillText(`${ahead ? 'PRICED NOW' : 'THE ODDS GOING IN'} · ${String(b.country)} ${String(b.event).toUpperCase()}${when}`, cx, top - 70);
  ctx.globalAlpha = fade * 0.75; ctx.fillStyle = C.tx2; ctx.font = F11;
  const sub = o.kind === 'decision' ? (ahead ? `favourite: ${Math.round((o.favourite?.p ?? 0) * 100)}%` : `${Math.round((o.pDelivered ?? 0) * 100)}% on what was delivered`)
    : `market middle ${oddsFigures(o)?.middle ?? o.middle}${o.range80 ? ` · 80% between ${oddsFigures(o)?.lo} and ${oddsFigures(o)?.hi}` : ''}${!ahead && o.tail ? ` · a print this ${o.tail.side} or further: ${Math.round(o.tail.p * 100)}%` : ''}`;
  ctx.fillText(sub, cx, top - 48);
  ctx.globalAlpha = fade * 0.5; ctx.strokeStyle = C.tx2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, bot + 0.5); ctx.lineTo(x0 + span, bot + 0.5); ctx.stroke();
  bars.forEach((x, i) => {
    const bx = x0 + i * bw + gap / 2, w = bw - gap, h = (bot - Y(x.p)) * p, y = bot - h, r = Math.min(4, w / 2, h);
    ctx.globalAlpha = fade * (x.printed ? 1 : 0.72); ctx.fillStyle = x.printed ? C.tx : C.blue;
    ctx.beginPath(); ctx.moveTo(bx, bot); ctx.lineTo(bx, y + r); ctx.quadraticCurveTo(bx, y, bx + r, y); ctx.lineTo(bx + w - r, y); ctx.quadraticCurveTo(bx + w, y, bx + w, y + r); ctx.lineTo(bx + w, bot); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.textAlign = 'center';
    if (x.p >= 0.05 && p > 0.6) { ctx.font = F13; ctx.fillText(`${Math.round(x.p * 100)}%`, bx + w / 2, y - 12); }
    ctx.font = F11; ctx.fillStyle = C.tx2; ctx.globalAlpha = fade * 0.9; ctx.fillText(x.label, bx + w / 2, bot + 16);
    if (x.consensus) { ctx.fillStyle = C.tx2; ctx.beginPath(); ctx.moveTo(bx + w / 2 - 6, bot + 40); ctx.lineTo(bx + w / 2, bot + 32); ctx.lineTo(bx + w / 2 + 6, bot + 40); ctx.closePath(); ctx.fill(); ctx.font = F10; ctx.fillText('CONSENSUS', bx + w / 2, bot + 52); }
    if (!ahead && x.printed && (S.showP < 0 || S.showP > 0.5)) {
      ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.font = F13;
      ctx.fillText(o.kind === 'decision' ? '▼ DELIVERED' : `▼ PRINTED ${o.actual}`, bx + w / 2, Y(x.p) - 31);
    }
  });
}

function draw(ctx, g) {
  const { W, H, C, fade, compact } = g; ctx.save(); ctx.textBaseline = 'middle';
  const ahead = S.mode === 'ahead', list = ahead ? S.ahead : S.block ? [S.block] : [];
  if (!list.length) { ctx.globalAlpha = fade; ctx.fillStyle = C.tx2; ctx.font = F13; ctx.textAlign = 'center'; ctx.fillText(ahead ? 'No liquid prediction market on today\'s releases.' : 'No liquid prediction market for this release.', W / 2, H / 2); ctx.restore(); return; }
  const p = S.showP < 0 ? 1 : clamp(S.showP * 1.6, 0, 1);                 // the bars rise over the first part of the line, then the print is flagged
  const gut = compact ? 16 : 60, top = compact ? 180 : 230, bot = H - (compact ? 200 : 290),      // bot clear of the burned-in subtitles and the chapter card (10 Dec test special: labels were hidden)
    n = list.length, cell = (W - gut * 2) / n;
  list.forEach((b, i) => drawBlock(ctx, g, b, gut + cell * (i + 0.5), cell - (n > 1 ? 40 : 0), top, bot, p, ahead));
  ctx.globalAlpha = fade * 0.8; ctx.fillStyle = C.tx2; ctx.font = F10; ctx.textAlign = 'left';
  const vol = list.reduce((a, b) => a + (Number(b.odds.volume) || 0), 0);
  ctx.fillText(`${ahead ? KEY_AHEAD : KEY} · ${vol.toLocaleString('en-GB')} contracts traded`, gut, H - (compact ? 60 : 70));
  ctx.restore();
}

const view = {
  id: ID, label: 'THE ODDS', env: { accent: 'blue2' },
  onEnter: api => { Object.assign(api.st, { spin: false }); loadOdds(api); },
  onLeave: () => { S.showP = -1; S.mode = 'one'; },
  headline: () => (S.mode === 'ahead' ? (S.ahead.length ? { hero: 'Priced now: today\'s releases', sub: 'prediction-market odds (Kalshi)', asOf: null } : null) : S.block ? { hero: oddsScript(S.block)?.split('. ')[0] ?? 'The odds going in', sub: 'prediction-market odds (Kalshi), 15 minutes before the print', asOf: null } : null),
  draw,
};

registerJarvisModule({
  id: ID, label: 'THE ODDS', views: [view],
  async render(pane, api) {
    pane.innerHTML = '<h3>THE ODDS</h3><p>What the prediction markets priced for a release in the 15 minutes before it, with consensus and the print marked. It plays in a release special; the full list is on the Release Odds page (event-odds.html).</p>';
  },
});

registerShowScene({
  id: ID, after: 'relsnap3',
  prepare: api => loadOdds(api).then(b => (b ? { b } : null)).catch(() => null),
  build: (inp, data) => {
    if (!data?.b) return null; const text = oddsScript(data.b); if (!text) return null; const o = data.b.odds;
    const fig = o.kind === 'decision' ? { value: `${Math.round((o.pDelivered ?? 0) * 100)}%`, label: 'priced for what was delivered' } : o.tail ? { value: `${Math.round(o.tail.p * 100)}%`, label: `odds of a print this ${o.tail.side} or further` } : null;
    return { title: 'The odds', view: ID, cam: null, text, figure: fig,
      enter: () => { S.mode = 'one'; S.block = data.b; S.showP = 0; S.showAt = Date.now(); },
      motion: (api, p) => { S.showP = clamp(p, 0, 1); S.showAt = Date.now(); } };
  },
});

// THE MORNING (owner 2026-12-10, "add weight to what the day expects"): today's priced releases still to come, as bars with consensus marked; the Outlook chapter
registerShowScene({
  id: 'oddsahead', after: 'dayahead',
  prepare: api => loadAhead(api).then(list => (list.length ? { list } : null)).catch(() => null),
  build: (inp, data) => {
    if (!data?.list?.length) return null; const text = aheadScript(data.list); if (!text) return null; const o = data.list[0].odds;
    const fig = o.kind === 'decision' ? { value: `${Math.round((o.favourite?.p ?? 0) * 100)}%`, label: `priced for the ${data.list[0].event} favourite` } : o.range80 ? { value: `${oddsFigures(o).lo}–${oddsFigures(o).hi}`, label: `80% range priced for ${data.list[0].event}` } : null;
    return { title: 'The odds today', view: ID, cam: null, text, figure: fig,
      enter: () => { S.mode = 'ahead'; S.ahead = data.list; S.showP = 0; S.showAt = Date.now(); },
      motion: (api, p) => { S.showP = clamp(p, 0, 1); S.showAt = Date.now(); } };
  },
});
