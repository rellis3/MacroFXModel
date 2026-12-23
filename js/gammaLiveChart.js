/**
 * The live gamma chart: candles with the dealer-gamma bands behind them, strength bars on the left edge and the gamma-by-price curve beside them.
 * Extracted on 2026-12-17 from oi-dashboard-v2.html ("01 Live gamma terrain") so OI Lab and the Desk Terminal's Options tab (js/terminal/gammaLivePanel.js)
 * draw the same picture from the same code. Display only: it reads a stored OI entry and the OI Profile export and never changes a level.
 *
 *   deriveBook(e, near)                  the stored entry -> the per-expiry ladder, the expiries in use (near = 3 days or less) and the named levels
 *   gexCurve(sym, e, lo, hi, n)          net dealer gamma if price were at P, near-expiry and whole book (its zero crossings are flips)
 *   parseProfileText(text) / profileBars the OI Profile export: its meta, its lines and its by-price rows
 *   gammaField(D, bars, useProfile)      the smoothed bands: { field (array, .m scale, .src 'profile' | 'page'), peaks }
 *   paintBands / paintCurve / paintStrengthBars   canvas drawing, mapped to a lightweight-charts series' own price scale
 *
 * What the evidence says: the lines held a first touch no more often than made-up lines beside them (Evidence Book: oi-profile-lines-s1, wall-placebo),
 * so this shows where option positioning sits, never where price will go. Tested by js/gammaLiveChart.test.mjs.
 */
import { oiMatrixExpiryLegs, oiContractSize, oiFlatVol } from './oi.js';
import { bsGamma } from './gammaGreeks.js';

export const LONG = '70,184,122', SHORT = '232,97,95';
export const INVERTED = new Set(['USD/JPY', 'USD/CAD', 'USD/CHF']);
/** The stored book's key -> OANDA's symbol for its candles. */
export const OANDA = { 'XAU/USD': 'XAU_USD', NAS100_USD: 'NAS100_USD', SPX500_USD: 'SPX500_USD', US2000_USD: 'US2000_USD', US30_USD: 'US30_USD', 'EUR/USD': 'EUR_USD', 'GBP/USD': 'GBP_USD', 'USD/JPY': 'USD_JPY', 'AUD/USD': 'AUD_USD', 'USD/CAD': 'USD_CAD', 'USD/CHF': 'USD_CHF',
  'XAG/USD': 'XAG_USD', 'XCU/USD': 'XCU_USD', 'XPT/USD': 'XPT_USD', 'XPD/USD': 'XPD_USD', WTICO_USD: 'WTICO_USD', BCO_USD: 'BCO_USD', NATGAS_USD: 'NATGAS_USD', SOYBN_USD: 'SOYBN_USD', CORN_USD: 'CORN_USD', WHEAT_USD: 'WHEAT_USD' };
/** Profile line type -> [colour, lightweight-charts line style]. */
export const LINE_STYLE = { call_wall: ['rgb(232,97,95)', 0], put_wall: ['rgb(70,184,122)', 0], zero_gamma: ['#f0b04a', 0], gex_flip: ['#a487f0', 0], max_pain: ['#d9c04a', 2], gamma_peak: ['#ffffff', 0],
  short_gamma_node: ['#e8615f', 2], long_gamma_node: ['#46b87a', 2], vanna_flip: ['#4fd1c5', 3], charm_flip: ['#38b2ac', 3], oi_volume: ['#8b95a5', 3], exp_hi: ['#6b7585', 1], exp_lo: ['#6b7585', 1] };
export const MINOR_LINES = new Set(['vanna_flip', 'charm_flip', 'oi_volume', 'gamma_peak']);
/** [switch, Profile row letter, heading, signed] */
export const BAR_LANES = [['gex', 'G', 'GEX', 1], ['vol', 'O', 'VOLUME', 0], ['chg', 'C', 'OI CHG', 1], ['van', 'V', 'VANNA', 1], ['vega', 'W', 'VEGA', 0]];
/** The chart's own dark look, the same on both pages whatever the theme (the bands are drawn for a dark plot). */
export const CHART_LOOK = { bg: '#080b10', accent: '#f0b04a', vol: '#5cc8ff', options: {
  layout: { background: { type: 'solid', color: 'transparent' }, textColor: '#a8b1bd', fontSize: 12 },
  grid: { vertLines: { color: 'rgba(255,255,255,.035)' }, horzLines: { color: 'rgba(255,255,255,.035)' } },
  rightPriceScale: { borderColor: '#2a323d', scaleMargins: { top: .08, bottom: .08 } },
  timeScale: { borderColor: '#2a323d', timeVisible: true, secondsVisible: false, rightOffset: 8 }, crosshair: { mode: 0 } },
  candles: { upColor: '#46b87a', downColor: '#e8615f', borderVisible: false, wickUpColor: '#46b87a', wickDownColor: '#e8615f' } };

const pctl = (arr, q) => { const a = arr.filter(v => v > 0).sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : 1; };
const MONO = 'ui-monospace,Consolas,monospace';

/** Everything the chart (and OI Lab's other panels) need from one stored entry. L is null when the entry carries no per-expiry ladder. */
export function deriveBook(e, near = true) {
  if (!e) return null;
  const L = e.gexLadder; if (!L || !Array.isArray(L.series) || !L.series.length) return { e, L: null, spot: e.spot, rm: e.refMove?.move || e.spot * 0.01, flip: e.gexFlip, mp: e.maxPain, cw: e.callWall, pw: e.putWall, nearShare: 0 };
  const spot = e.spot, rm = e.refMove?.move || spot * 0.01;
  const ser = L.series.map(s => ({ ...s, dteN: s.rest ? 90 : s.dte }));
  const nearIdx = ser.map((s, i) => (!s.rest && Number.isFinite(s.dte) && s.dte <= 3) ? i : -1).filter(i => i >= 0).slice(0, 3);
  const nearUse = nearIdx.length ? nearIdx : ser.map((s, i) => i).filter(i => !ser[i].rest).slice(0, 3);
  const use = near ? nearUse : ser.map((s, i) => i);
  const idx = L.strikes.map((k, i) => i).filter(i => Math.abs(L.strikes[i] - spot) <= 3 * rm);
  const absTot = ser.map(s => idx.reduce((a, i) => a + Math.abs(s.net[i] || 0), 0));
  const total = absTot.reduce((a, b) => a + b, 0) || 1;
  const share = absTot.map(v => v / total * 100);
  const nearShare = nearUse.reduce((a, i) => a + share[i], 0);
  const dEx = e.dayExpiry && Number.isFinite(e.dayExpiry.exposures?.gex) ? e.dayExpiry : null;
  return { e, L, ser, spot, rm, use, nearUse, idx, total, share, nearShare, dEx, flip: e.gexFlip, mp: e.maxPain, cw: e.callWall, pw: e.putWall };
}

/** Total net dealer gamma if spot were P: [{ P, near, all }], or null without a book. */
export function gexCurve(sym, e, lo, hi, n = 150) {
  try {
    const basis = Number.isFinite(e.basis) ? e.basis : 0;
    let legs = e.rawOI ? oiMatrixExpiryLegs(e.rawOI, { basis, inverted: INVERTED.has(sym), minOI: e.minOI ?? 1 }) : null;
    if (!legs || !legs.length) return null;
    if (e.cpSwapped) legs = legs.map(l => ({ ...l, calls: l.puts, puts: l.calls }));
    const pts = (e.ivTermStructure?.points || []).filter(p => p && p.iv > 0 && Number.isFinite(p.dte));
    const flat = oiFlatVol(sym), mult = oiContractSize(sym);
    const sig = d => pts.length && Number.isFinite(d) ? pts.slice().sort((a, b) => Math.abs(a.dte - d) - Math.abs(b.dte - d))[0].iv / 100 : flat;
    legs.sort((a, b) => (a.dte ?? 1e9) - (b.dte ?? 1e9));
    const nearLegs = legs.filter(l => Number.isFinite(l.dte) && l.dte <= 3).slice(0, 3);
    const total = (set, P) => { let t = 0; for (const l of set) { const T = Math.max(1, l.dte ?? 14) / 365, s = sig(l.dte);
      for (let i = 0; i < l.strikes.length; i++) { if (Math.abs(l.strikes[i] - P) > P * 0.12) continue; const g = bsGamma(P, l.strikes[i], T, s); if (g != null) t += g * ((l.calls[i] || 0) - (l.puts[i] || 0)) * mult * P; } } return t; };
    const out = [];
    for (let i = 0; i <= n; i++) { const P = lo + (hi - lo) * i / n; out.push({ P, near: nearLegs.length ? total(nearLegs, P) : null, all: total(legs, P) }); }
    return out;
  } catch (err) { return null; }
}

/** The OI Profile export (the paste for the TradingView indicator) -> { meta, lines: [{ type, price, label, strength }], G / V / O / C / W: [{ p, v }] }. */
export function parseProfileText(text) {
  const out = { meta: {}, lines: [] };
  for (const raw of String(text).split(/\r?\n/)) {
    const p = raw.split('|');
    if (p[0] === 'M') { for (let i = 1; i + 1 < p.length; i += 2) out.meta[p[i]] = p[i + 1]; }
    else if (p[0] === 'L' && p.length >= 5 && Number.isFinite(+p[2])) out.lines.push({ type: p[1], price: +p[2], label: p[3], strength: +p[4] });
    else if ('GVOCW'.includes(p[0]) && p[0].length === 1 && p.length >= 3 && Number.isFinite(+p[1]) && Number.isFinite(+p[2])) (out[p[0]] ||= []).push({ p: +p[1], v: +p[2] });
  }
  return out;
}
/** The export's by-price rows with the bin width, or null when it has none. */
export function profileBars(p, stamp) {
  const ps = (p.G || p.O || p.C || p.V || []).map(r => r.p).sort((a, b) => a - b), df = ps.slice(1).map((v, i) => v - ps[i]).filter(v => v > 0).sort((a, b) => a - b);
  return ps.length ? { G: p.G || [], V: p.V || [], O: p.O || [], C: p.C || [], W: p.W || [], mid: ps[Math.floor(ps.length / 2)], step: +p.meta.binw > 0 ? +p.meta.binw : (df[Math.floor(df.length / 2)] || 1), stamp } : null;
}
export function barNearest(rows, P, step) { let best = null, bd = Infinity; for (const r of rows) { const d = Math.abs(r.p - P); if (d < bd) { bd = d; best = r; } } return best && bd <= step * 0.75 ? best.v : 0; }

/** The bands: gamma smoothed over price from the Profile's own rows (useProfile, when they are loaded) or from the entry's ladder, and the strongest zones. */
export function gammaField(D, bars = null, useProfile = true) {
  const FIELD = [], PEAKS = []; if (!D || !D.L) return { field: FIELD, peaks: PEAKS };
  const ks = D.L.strikes, vals = ks.map((k, i) => D.use.reduce((a, j) => a + (D.ser[j].net[i] || 0), 0));
  const lo = D.spot - 3 * D.rm, hi = D.spot + 3 * D.rm, sg = D.rm * 0.05, NR = 420;
  const B = bars && bars.G && bars.G.length ? bars : null, useProf = useProfile && !!B, sgp = B ? Math.max(B.step * 0.6, D.rm * 0.02) : 1;
  for (let r = 0; r < NR; r++) { const P = lo + (hi - lo) * r / (NR - 1); let v = 0;
    if (useProf) { for (const b of B.G) { const d = (b.p - P) / sgp; if (d > 4 || d < -4) continue; v += b.v * Math.exp(-d * d / 2); } }
    else for (let i = 0; i < ks.length; i++) { const d = (ks[i] - P) / sg; if (d > 4 || d < -4) continue; v += vals[i] * Math.exp(-d * d / 2); }
    FIELD.push({ P, v }); }
  FIELD.src = useProf ? 'profile' : 'page';
  const m = pctl(FIELD.map(f => Math.abs(f.v)), 0.93) || 1; FIELD.m = m;
  const pk = []; for (let r = 3; r < FIELD.length - 3; r++) { const f = FIELD[r], a = Math.abs(f.v);
    if (a > m * 0.5 && [-3, -2, -1, 1, 2, 3].every(d => a >= Math.abs(FIELD[r + d].v))) pk.push(f); }
  pk.sort((x, y) => Math.abs(y.v) - Math.abs(x.v)); for (const f of pk) if (PEAKS.every(g => Math.abs(g.P - f.P) > D.rm * 0.15) && PEAKS.length < 10) PEAKS.push(f);
  return { field: FIELD, peaks: PEAKS };
}

/** The green and red bands behind the candles, and the names of the biggest zones. series = the candle series (priceToCoordinate); fmt = price -> label text; labelX = draw the zone names from this x instead of at the right edge. */
export function paintBands(bg, { series: S, w, h, plotW, field, peaks, on = true, fmt = String, labelX = null }) {
  const dpr = globalThis.devicePixelRatio || 1;
  bg.width = w * dpr; bg.height = h * dpr; const c = bg.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!on || !field.length || !(plotW > 0)) return;
  const m = field.m, off = document.createElement('canvas'); off.width = plotW * dpr; off.height = h * dpr; const oc = off.getContext('2d'); oc.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (let r = 0; r < field.length; r++) { const f = field[r], y = S.priceToCoordinate(f.P), yn = S.priceToCoordinate(field[Math.min(field.length - 1, r + 1)].P); if (y == null || yn == null) continue;
    if (y < -10 || y > h + 10) continue; const a = Math.min(1, Math.pow(Math.abs(f.v) / m, 0.7)); if (a < 0.04) continue;
    oc.fillStyle = `rgba(${f.v >= 0 ? LONG : SHORT},${(0.10 + 0.55 * a).toFixed(3)})`; oc.fillRect(0, Math.min(y, yn) - 0.5, plotW, Math.abs(yn - y) + 1.2); }
  oc.globalCompositeOperation = 'destination-in'; const gr = oc.createLinearGradient(0, 0, plotW, 0); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); oc.fillStyle = gr; oc.fillRect(0, 0, plotW, h);
  c.drawImage(off, 0, 0, plotW, h);
  c.font = `600 11px ${MONO}`; c.textAlign = labelX == null ? 'right' : 'left'; const lx = labelX ?? plotW - 10;
  peaks.slice(0, 6).forEach(f => { const y = S.priceToCoordinate(f.P); if (y == null || y < 14 || y > h - 14) return; const t = (f.v >= 0 ? 'LONG GAMMA ' : 'SHORT GAMMA ') + fmt(f.P); c.lineWidth = 4; c.strokeStyle = 'rgba(6,8,12,.92)'; c.strokeText(t, lx, y + 4); c.fillStyle = f.v >= 0 ? 'rgb(120,230,164)' : 'rgb(255,140,138)'; c.fillText(t, lx, y + 4); });
}

/** The curve on the right: dealer gamma if price were at each level, on the candles' own price scale. */
export function paintCurve(cu, { series: S, h, curve, spot, near = true }) {
  const dpr = globalThis.devicePixelRatio || 1;
  cu.width = cu.clientWidth * dpr; cu.height = h * dpr; const k = cu.getContext('2d'); k.setTransform(dpr, 0, 0, dpr, 0, 0); const cw = cu.clientWidth;
  k.strokeStyle = 'rgba(255,255,255,.08)'; k.strokeRect(0.5, 0.5, cw - 1, h - 1);
  k.fillStyle = '#6b7585'; k.font = `10.5px ${MONO}`; k.textAlign = 'center'; k.fillText(cw < 150 ? 'gamma' : 'gamma if price were here', cw / 2, 13);
  if (!curve || !curve.length) { k.fillText('n/a for this pair', cw / 2, h / 2); return; }
  const key = (near && curve[0].near != null) ? 'near' : 'all'; let mx = 0; curve.forEach(p => mx = Math.max(mx, Math.abs(p[key]))); mx = mx || 1;
  const zx = cw / 2, X = v => zx + v / mx * (cw / 2) * 0.92;
  const pts = curve.map(p => ({ x: X(p[key]), y: S.priceToCoordinate(p.P) })).filter(p => p.y != null);
  if (pts.length > 2) {
    k.save(); k.beginPath(); pts.forEach((p, i) => i ? k.lineTo(p.x, p.y) : k.moveTo(p.x, p.y)); k.lineTo(zx, pts[pts.length - 1].y); k.lineTo(zx, pts[0].y); k.closePath();
    const g = k.createLinearGradient(0, 0, cw, 0); g.addColorStop(0, `rgba(${SHORT},.55)`); g.addColorStop(.5, 'rgba(255,255,255,.04)'); g.addColorStop(1, `rgba(${LONG},.55)`); k.fillStyle = g; k.fill(); k.restore();
    k.save(); k.shadowColor = '#fff'; k.shadowBlur = 8; k.strokeStyle = '#e8edf5'; k.lineWidth = 1.6; k.beginPath(); pts.forEach((p, i) => i ? k.lineTo(p.x, p.y) : k.moveTo(p.x, p.y)); k.stroke(); k.restore();
    k.strokeStyle = 'rgba(255,255,255,.25)'; k.setLineDash([3, 4]); k.beginPath(); k.moveTo(zx, 18); k.lineTo(zx, h - 4); k.stroke(); k.setLineDash([]);
    const sp = curve.reduce((b, p) => Math.abs(p.P - spot) < Math.abs(b.P - spot) ? p : b), sy = S.priceToCoordinate(sp.P);
    if (sy != null) { k.fillStyle = '#fff'; k.beginPath(); k.arc(X(sp[key]), sy, 4.5, 0, 7); k.fill(); }
    k.font = `10.5px ${MONO}`; k.fillStyle = `rgba(${SHORT},.9)`; k.textAlign = 'left'; k.fillText('short', 6, h - 8); k.fillStyle = `rgba(${LONG},.9)`; k.textAlign = 'right'; k.fillText('long', cw - 6, h - 8);
  }
}

/** The strength bars on the left edge, one per price bin. D = profileBars(); show = { gex, vol, chg, van, vega }; stack marks prices where 2+ lanes are at least half strength. */
export function paintStrengthBars(cv, { series: S, w, h, plotW, bars: D, show = {}, stack = true }) {
  const lanes = D ? BAR_LANES.filter(l => show[l[0]] && (D[l[1]] || []).length) : [];
  const yA = D ? S.priceToCoordinate(D.mid) : null, yB = D ? S.priceToCoordinate(D.mid + D.step) : null;
  const dpr = globalThis.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  if (!lanes.length || yA == null || yB == null) return;
  const laneW = Math.max(54, Math.min(92, plotW * 0.08)), bh = Math.max(2, Math.abs(yA - yB) * 0.82);
  const x0 = 6, xEnd = x0 + lanes.length * laneW;      // lanes sit on the left edge, over old history, so the latest candles and the line labels stay clear
  if (stack && lanes.length >= 2) {
    const prices = new Set(); for (const l of lanes) for (const r of D[l[1]]) prices.add(r.p);
    for (const P of prices) {
      const n = lanes.reduce((a, l) => a + (Math.abs(barNearest(D[l[1]], P, D.step)) >= 500 ? 1 : 0), 0); if (n < 2) continue;
      const y = S.priceToCoordinate(P); if (y == null || y < 0 || y > h) continue;
      c.fillStyle = `rgba(240,176,74,${n >= 3 ? 0.2 : 0.1})`; c.fillRect(x0, y - bh * 0.62, plotW - x0, bh * 1.24);
      if (n >= 3) { c.fillStyle = 'rgba(240,176,74,.9)'; c.font = `600 9.5px ${MONO}`; c.textAlign = 'left'; c.fillText('stacked ×' + n, xEnd + 6, y + 3); }
    }
  }
  lanes.forEach((l, li) => {
    const lx = x0 + li * laneW, signed = l[3] === 1, mid = lx + laneW / 2;
    c.fillStyle = 'rgba(8,11,16,.6)'; c.fillRect(lx, 0, laneW - 3, h);
    c.fillStyle = '#7f8a98'; c.font = `600 9.5px ${MONO}`; c.textAlign = 'center'; c.fillText(l[2], lx + (laneW - 3) / 2, 12);
    if (signed) { c.strokeStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(mid - 1.5, 16); c.lineTo(mid - 1.5, h); c.stroke(); }
    for (const r of D[l[1]]) {
      const y = S.priceToCoordinate(r.p); if (y == null || y < 16 || y > h) continue;
      const f = Math.min(1, Math.abs(r.v) / 1000), pos = r.v >= 0;
      const col = l[0] === 'gex' ? (pos ? `rgba(${LONG},.9)` : `rgba(${SHORT},.9)`) : l[0] === 'vol' ? 'rgba(143,181,255,.85)' : l[0] === 'vega' ? 'rgba(192,132,252,.85)' : l[0] === 'chg' ? (pos ? 'rgba(79,209,197,.9)' : 'rgba(240,176,74,.9)') : (pos ? 'rgba(92,200,255,.85)' : 'rgba(199,125,255,.85)');
      c.fillStyle = col;
      if (signed) { const wd = f * (laneW / 2 - 5); c.fillRect(pos ? mid : mid - wd, y - bh / 2, Math.max(1, wd), bh); }
      else { const wd = f * (laneW - 8); c.fillRect(lx + 2, y - bh / 2, Math.max(1, wd), bh); }
    }
  });
}

/** Candle rows as /api/oanda_ohlc5m returns them (newest first, strings) -> ascending unique bars. mv moves a price (OI Lab's futures view). */
export function candleRows(values, mv = x => x) {
  const seen = new Set();
  return (values ?? []).map(v => ({ time: +v.t, open: mv(+v.open), high: mv(+v.high), low: mv(+v.low), close: mv(+v.close) }))
    .sort((x, y) => x.time - y.time).filter(c => !seen.has(c.time) && seen.add(c.time));
}
