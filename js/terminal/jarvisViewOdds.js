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
import { oddsBars, countryOf } from '../eventOdds.js';

const ID = 'odds';
const S = { block: null, key: null, busy: null, showP: -1, showAt: 0 };
const F10 = '10px ui-monospace,monospace', F11 = '11px ui-monospace,monospace', F13 = '600 13px ui-monospace,monospace', F16 = '600 16px ui-monospace,monospace';
const KEY = 'bars = the chance the prediction market (Kalshi) gave each outcome in the 15 minutes before the print · ▼ what printed · ▲ consensus · context, not a forecast';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The special's release (window.__helixRelease.key 'YYYY-MM-DD|CCY|HH:MM') -> its liquid odds block: a decision first, else the print that surprised most by its own odds. */
export function loadOdds(api) {
  const key = api.win?.__helixRelease?.key; if (!key) return Promise.resolve(null);
  if (S.key === key && (S.block || S.busy)) return S.busy ?? Promise.resolve(S.block);
  S.key = key;
  const [date, ccy, hm] = String(key).split('|'), ctry = countryOf(ccy);
  S.busy = Promise.resolve().then(() => api.jf('/api/event-odds', { cache: 'no-store', timeoutMs: 60_000 })).then(j => {
    const at = (j?.events ?? []).filter(e => e.country === ctry && Number.isFinite(e.ms) && londonParts(e.ms).date === date && londonParts(e.ms).hm === hm && e.phase === 'released' && e.odds?.liquid);
    const dec = at.find(e => e.odds.kind === 'decision' && e.odds.delivered);
    const lad = at.filter(e => e.odds.kind === 'ladder' && e.odds.tail).sort((a, b) => a.odds.tail.p - b.odds.tail.p)[0];
    S.block = dec ?? lad ?? null; S.busy = null; return S.block;
  }).catch(() => { S.busy = null; return null; });
  return S.busy;
}

/** The scene's spoken line: for a print, the range going in and how surprising it was; for a decision, the odds on what was delivered. */
export function oddsScript(b) {
  if (!b?.say) return null;
  return b.odds.kind === 'decision' ? b.say.post : [b.say.pre, b.say.post].filter(Boolean).join(' ') || null;
}

function draw(ctx, g) {
  const { W, H, C, fade, compact } = g; ctx.save(); ctx.textBaseline = 'middle';
  const b = S.block, bars = b ? oddsBars(b.odds) : [];
  if (!bars.length) { ctx.globalAlpha = fade; ctx.fillStyle = C.tx2; ctx.font = F13; ctx.textAlign = 'center'; ctx.fillText('No liquid prediction market for this release.', W / 2, H / 2); ctx.restore(); return; }
  const p = S.showP < 0 ? 1 : clamp(S.showP * 1.6, 0, 1);                 // the bars rise over the first part of the line, then the print is flagged
  const gut = compact ? 16 : 60, top = compact ? 150 : 190, bot = H - (compact ? 120 : 150), n = bars.length;
  const span = Math.min(W - gut * 2, n * (compact ? 70 : 110)), x0 = (W - span) / 2, bw = span / n, gap = Math.max(2, bw * 0.12), max = Math.max(0.05, ...bars.map(x => x.p));
  const Y = v => bot - (bot - top) * v / max;
  // title
  ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.font = F16; ctx.textAlign = 'center';
  ctx.fillText(`THE ODDS GOING IN · ${String(b.country)} ${String(b.event).toUpperCase()}`, W / 2, top - 70);
  ctx.globalAlpha = fade * 0.75; ctx.fillStyle = C.tx2; ctx.font = F11;
  const o = b.odds, sub = o.kind === 'decision' ? `${Math.round((o.pDelivered ?? 0) * 100)}% on what was delivered` : `market middle ${o.middle}${o.range80 ? ` · 80% between ${o.range80[0]} and ${o.range80[1]}` : ''}${o.tail ? ` · a print this ${o.tail.side} or further: ${Math.round(o.tail.p * 100)}%` : ''}`;
  ctx.fillText(sub, W / 2, top - 48);
  // axis
  ctx.globalAlpha = fade * 0.5; ctx.strokeStyle = C.tx2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, bot + 0.5); ctx.lineTo(x0 + span, bot + 0.5); ctx.stroke();
  bars.forEach((x, i) => {
    const bx = x0 + i * bw + gap / 2, w = bw - gap, h = (bot - Y(x.p)) * p, y = bot - h, r = Math.min(4, w / 2, h);
    ctx.globalAlpha = fade * (x.printed ? 1 : 0.72); ctx.fillStyle = x.printed ? C.tx : C.blue;
    ctx.beginPath(); ctx.moveTo(bx, bot); ctx.lineTo(bx, y + r); ctx.quadraticCurveTo(bx, y, bx + r, y); ctx.lineTo(bx + w - r, y); ctx.quadraticCurveTo(bx + w, y, bx + w, y + r); ctx.lineTo(bx + w, bot); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.textAlign = 'center';
    if (x.p >= 0.05 && p > 0.6) { ctx.font = F13; ctx.fillText(`${Math.round(x.p * 100)}%`, bx + w / 2, y - 12); }
    ctx.font = F11; ctx.fillStyle = C.tx2; ctx.globalAlpha = fade * 0.9; ctx.fillText(x.label, bx + w / 2, bot + 16);
    if (x.consensus) { ctx.fillStyle = C.tx2; ctx.beginPath(); ctx.moveTo(bx + w / 2 - 6, bot + 40); ctx.lineTo(bx + w / 2, bot + 32); ctx.lineTo(bx + w / 2 + 6, bot + 40); ctx.closePath(); ctx.fill(); ctx.font = F10; ctx.fillText('CONSENSUS', bx + w / 2, bot + 52); }
    if (x.printed && (S.showP < 0 || S.showP > 0.5)) {
      ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.font = F13;
      ctx.fillText(o.kind === 'decision' ? '▼ DELIVERED' : `▼ PRINTED ${o.actual}`, bx + w / 2, Y(x.p) - 36);
    }
  });
  ctx.globalAlpha = fade * 0.8; ctx.fillStyle = C.tx2; ctx.font = F10; ctx.textAlign = 'left';
  ctx.fillText(`${KEY} · ${Number(o.volume).toLocaleString('en-GB')} contracts traded`, gut, H - (compact ? 60 : 70));
  ctx.restore();
}

const view = {
  id: ID, label: 'THE ODDS', env: { accent: 'blue2' },
  onEnter: api => { Object.assign(api.st, { spin: false }); loadOdds(api); },
  onLeave: () => { S.showP = -1; },
  headline: () => (S.block ? { hero: oddsScript(S.block)?.split('. ')[0] ?? 'The odds going in', sub: 'prediction-market odds (Kalshi), 15 minutes before the print', asOf: null } : null),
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
      enter: () => { S.block = data.b; S.showP = 0; S.showAt = Date.now(); },
      motion: (api, p) => { S.showP = clamp(p, 0, 1); S.showAt = Date.now(); } };
  },
});
