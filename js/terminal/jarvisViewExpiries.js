// js/terminal/jarvisViewExpiries.js: Helix's OPTION EXPIRIES (view id 'expiries'): the FX options expiring today near the price, one column per market (owner 2026-12-10: "Yes"
// to the daily option-expiry feed). The morning Outlook chapter.
//
// ENCODING
//   column      = one market (the biggest expiries near its price first, at most four)
//   y           = price, linear, the price now ± 0.8% (the window the list is drawn from); the white line is the price now
//   bar length  = the size expiring at that strike, LINEAR, one scale for every column (base currency, so a euro amount and a dollar amount are each their own pair's money)
//   bright bar  = the biggest near the price (the one Helix names); dim bars = the other strikes in the window of 100 million or more
// Data: /api/fx-expiries (server.js; DTCC public FX options pushed daily by scripts/fx_expiries/fx_expiries.py), maths in js/fxExpiries.js (tested).
// A SHARE OF THE MARKET (US-reported trades only) and DESCRIPTION ONLY: where the expiries sit, never which way the market goes.
import { registerJarvisModule } from './jarvisModules.js';
import { registerShowScene } from './showCore.js';
import { londonParts } from './dayAheadCore.js';
import { nearSpot, expiriesScript, sizeShort, dpOf, PAIR_SAY } from '../fxExpiries.js';

const ID = 'expiries';
const S = { j: null, busy: null, at: 0, showP: -1 };
const F10 = '10px ui-monospace,monospace', F11 = '11px ui-monospace,monospace', F13 = '600 13px ui-monospace,monospace', F16 = '600 16px ui-monospace,monospace';
const WIN = 0.8;      // percent either side of the price
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const nowMs = api => (Number.isFinite(api?.st?.swNow) ? api.st.swNow : Date.now());
const NAME = p => (PAIR_SAY[p] ?? p).replace(/\b\w/g, c => c.toUpperCase());

export function loadExpiries(api) {
  if (S.j && Date.now() - S.at < 120_000) return Promise.resolve(S.j);
  if (S.busy) return S.busy;
  S.busy = Promise.resolve().then(() => api.jf('/api/fx-expiries', { cache: 'no-store', timeoutMs: 45_000 }))
    .then(j => { S.j = j?.ok ? j : null; S.at = Date.now(); S.busy = null; return S.j; }).catch(() => { S.busy = null; return null; });
  return S.busy;
}

/** The columns: each headline pair with every strike of 100 million or more in the window. */
function columns(j) {
  const list = j?.today?.list ?? [], day = (j?.days ?? []).find(d => d.date === j?.today?.date);
  return list.map(h => ({ ...h, strikes: nearSpot({ pairs: { [h.pair]: day?.pairs?.[h.pair] } }, { [h.pair]: h.spot }, { pct: WIN, minN: 100e6 }) }));
}

function draw(ctx, g) {
  const { W, H, C, fade, compact } = g; ctx.save(); ctx.textBaseline = 'middle';
  const cols = columns(S.j);
  if (!cols.length) { ctx.globalAlpha = fade; ctx.fillStyle = C.tx2; ctx.font = F13; ctx.textAlign = 'center'; ctx.fillText('No sizeable FX option expiries near the price today.', W / 2, H / 2); ctx.restore(); return; }
  const p = S.showP < 0 ? 1 : clamp(S.showP * 1.5, 0, 1);
  const gut = compact ? 16 : 80, top = compact ? 170 : 210, bot = H - (compact ? 200 : 290), n = cols.length, cell = (W - gut * 2) / n;
  const maxN = Math.max(...cols.flatMap(c => c.strikes.map(s => s.n)), 1);
  ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.font = F16; ctx.textAlign = 'center';
  ctx.fillText(`OPTION EXPIRIES TODAY · NEAR THE PRICE · ${S.j?.today?.date ?? ''}`, W / 2, top - 80);
  ctx.globalAlpha = fade * 0.8; ctx.fillStyle = C.tx2; ctx.font = F11;
  ctx.fillText('bar = options expiring today at that strike (most at 10:00 New York) · longer = bigger · white line = the price now', W / 2, top - 58);
  cols.forEach((c, i) => {
    const x0 = gut + cell * i + 20, x1 = x0 + cell - 40, ax = x0 + (compact ? 58 : 78), barMax = x1 - ax - (compact ? 56 : 70);
    const lo = c.spot * (1 - WIN / 100), hi = c.spot * (1 + WIN / 100), Y = v => bot - (bot - top) * (v - lo) / (hi - lo), dp = dpOf(c.pair), ccy = c.pair.slice(0, 3);
    ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.font = F13; ctx.textAlign = 'center'; ctx.fillText(NAME(c.pair), (x0 + x1) / 2, top - 26);
    ctx.globalAlpha = fade * 0.35; ctx.strokeStyle = C.tx2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax + 0.5, top); ctx.lineTo(ax + 0.5, bot); ctx.stroke();
    // the price now
    const ys = Y(c.spot); ctx.globalAlpha = fade * 0.9; ctx.strokeStyle = C.tx; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(ax, ys); ctx.lineTo(x1, ys); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.font = F11; ctx.textAlign = 'right'; ctx.fillText(`now ${c.spot.toFixed(dp)}`, ax - 6, ys);
    for (const s of c.strikes) {
      const y = Y(s.k), len = Math.max(3, barMax * s.n / maxN * p), lead = s.k === c.k, h = compact ? 8 : 12;
      ctx.globalAlpha = fade * (lead ? 1 : 0.55); ctx.fillStyle = C.gold;
      const r = Math.min(4, h / 2, len / 2); ctx.beginPath(); ctx.moveTo(ax, y - h / 2); ctx.lineTo(ax + len - r, y - h / 2); ctx.quadraticCurveTo(ax + len, y - h / 2, ax + len, y - h / 2 + r); ctx.lineTo(ax + len, y + h / 2 - r); ctx.quadraticCurveTo(ax + len, y + h / 2, ax + len - r, y + h / 2); ctx.lineTo(ax, y + h / 2); ctx.closePath(); ctx.fill();
      if (Math.abs(y - ys) > 9 || lead) { ctx.globalAlpha = fade * (lead ? 1 : 0.75); ctx.fillStyle = lead ? C.tx : C.tx2; ctx.font = lead ? F11 : F10; ctx.textAlign = 'right'; ctx.fillText(s.k.toFixed(dp), ax - 6, Math.abs(y - ys) <= 9 ? y + (y > ys ? 11 : -11) : y); }
      if (p > 0.7) { ctx.globalAlpha = fade * (lead ? 1 : 0.7); ctx.fillStyle = lead ? C.tx : C.tx2; ctx.font = lead ? F13 : F10; ctx.textAlign = 'left'; ctx.fillText(`${sizeShort(s.n, ccy)}${s.cap ? '+' : ''}`, ax + len + 6, y); }
    }
  });
  ctx.globalAlpha = fade * 0.75; ctx.fillStyle = C.tx2; ctx.font = F10; ctx.textAlign = 'center';
  ctx.fillText(`DTCC public data: trades reported to the US repository only, a share of the market · capped sizes shown with + · window ±${WIN}% of the price · description, not a forecast`, W / 2, bot + 30);
  ctx.restore();
}

const view = {
  id: ID, label: 'OPTION EXPIRIES', env: { accent: 'blue2' },
  onEnter: api => { Object.assign(api.st, { spin: false }); loadExpiries(api); },
  onLeave: () => { S.showP = -1; },
  headline: () => (S.j?.today?.list?.length ? { hero: 'Option expiries today', sub: 'near the price, DTCC public data', asOf: S.j.asOf ? Date.parse(S.j.asOf) : null } : null),
  draw,
};

registerJarvisModule({
  id: ID, label: 'OPTION EXPIRIES', views: [view],
  async render(pane) {
    pane.innerHTML = '<h3>OPTION EXPIRIES</h3><p>FX options expiring today near the price, from trades reported to the US data repository (DTCC). One column per market; bars are the size expiring at each strike. It plays in the morning Outlook.</p>';
  },
});

// THE MORNING only: the expiries are done by 10:00 New York (15:00 London)
registerShowScene({
  id: ID, after: 'oddsahead',
  prepare: api => { const t = londonParts(nowMs(api)); if (t.mins >= 14 * 60 + 30) return null; return loadExpiries(api).then(j => (j?.today?.list?.length ? { j } : null)).catch(() => null); },
  build: (inp, data) => {
    if (!data?.j) return null; const text = expiriesScript(data.j.today.list); if (!text) return null; const L = data.j.today.list[0];
    return { title: 'Option expiries', view: ID, cam: null, text, figure: { value: `${sizeShort(L.n, L.pair.slice(0, 3))}${L.cap ? '+' : ''}`, label: `${NAME(L.pair)} at ${L.k.toFixed(dpOf(L.pair))}, expiring today` },
      enter: () => { S.j = data.j; S.showP = 0; },
      motion: (api, p) => { S.showP = clamp(p, 0, 1); } };
  },
});
