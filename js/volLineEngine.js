/**
 * Vol line engine (layer 3): "how big is the next move" at every touch of the day's QLIKE lines (owner, 2026-12-10:
 * "build the live engine which sits and monitors moves as price closes into a line").
 *
 * A port of the research base engine BE1, touch rows (plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md section 39;
 * scripts/vol-term-structure/be1_base_engine.py, u1_levels.py build(), strong_ctrl.py Strong). Frozen weights:
 * js/volLineEngineParams.json (exported from engine/be1_touch_qlike_<I>.json, fitted on sessions to 2026-12-01).
 * js/volLineEngine.test.mjs rebuilds the research rows from raw minutes (js/volLineEngine.fixture.json, be2_fixture.py).
 *
 * Levels: the 00:00 London open; Close+ / Close- p50/75/90 (open x (1 +- width)); Proj H / Proj L p50/75/90 (low so far +
 * HL width / high so far - HL width). A touch = a minute bar's high (low) reaches the level from inside; re-armed after
 * price moves back 0.1 x the day's sigma; the open needs price to have left it first. Rows 02:05-20:00 London.
 * RETURN touches (opts.ret, book section 53): price first trades beyond a Close / Proj line by 0.1 x sigma, then comes back to
 * it from outside. Their own rows and their own frozen fits (params.ret, and params.ret.which for through / rejected, section 54);
 * side stays the line's own side. THROUGH / REJECTED are named by the way price is TRAVELLING, for every touch: through = it
 * carries on (a return touch: the level behind first), rejected = it turns back (a return touch: the next line out first).
 * Forecast: chance of a BIG MOVE in the 60 minutes from the minute after the touch (realised variance >= 1.5 x what the
 * clock usually carries at that time, sigma^2 x trailing-252-session time-of-day share). SIZE ONLY: it says nothing about
 * which way. Inputs at touch minute m use minutes < m only (the touch bar's close is not read), so the forecast is known
 * when bar m closes and the outcome window starts at m + 1.
 *
 * Pure: no fetch, no store, no clock. The day object:
 *   { open, sig (daily, fraction), widths { hl_p50 .. cdn_p90 (fractions of the open) }, releases [London minutes, US
 *     majors], profile [1320 mean time-of-day variance shares or null], high[], low[], close[], open_[] (per London
 *     minute 0-1319, null = no bar), r[] optional (the research's minute returns, else built from open_/close) }
 */
export const VLE = { NMIN: 1320, T0: 125, T1: 1200, K: 0.1, WIN: 60, WIN4: 240, EOFF: 1, BIG: 1.5, MIN_SESS: 120, PROF_N: 252 };
const QS = ['p50', 'p75', 'p90'];
const fin = v => typeof v === 'number' && Number.isFinite(v);

/** 1-minute log returns on the London grid (common.py returns_from_grid): missing minute -> 0; first bar log(close/open). */
export function minuteReturns(open_, close) {
  const n = close.length, r = new Array(n).fill(0), present = close.map(fin);
  let prev = null;
  for (let i = 0; i < n; i++) {
    if (!present[i]) continue;
    r[i] = prev == null ? (fin(open_?.[i]) && open_[i] > 0 ? Math.log(close[i] / open_[i]) : 0) : Math.log(close[i] / prev);
    if (!Number.isFinite(r[i])) r[i] = 0;
    prev = close[i];
  }
  return { r, present };
}

/** A finished session's time-of-day variance shares (strong_ctrl.py), or null when the profile skips it (< 50% bars, no variance). */
export function dayShares(r, present) {
  const n = r.length;
  if (present.filter(Boolean).length / n < 0.5) return null;
  let day = 0;
  for (const x of r) day += x * x;
  if (!(day > 0)) return null;
  return r.map(x => x * x / day);
}

/** Mean of the last 252 sessions' shares (null sessions skipped, at least 120), as the research's rolling(252, min 120). */
export function profileFrom(sessions) {
  const last = sessions.slice(-VLE.PROF_N).filter(Boolean);
  if (last.length < VLE.MIN_SESS) return null;
  const n = last[0].length, out = new Array(n).fill(0);
  for (const s of last) for (let i = 0; i < n; i++) out[i] += s[i];
  return out.map(x => x / last.length);
}

const cumsum = a => { const c = new Array(a.length + 1); c[0] = 0; for (let i = 0; i < a.length; i++) c[i + 1] = c[i] + a[i]; return c; };
const nxt = (mask, start) => { for (let i = Math.max(0, start); i < mask.length; i++) if (mask[i]) return i; return null; };

/** Probability from one frozen logistic fit { columns, mean, scale, weight, coef, intercept }; null when a feature is missing. */
export function prob(fit, f) {
  let z = fit.intercept;
  for (let k = 0; k < fit.columns.length; k++) {
    const v = f[fit.columns[k]];
    if (!fin(v)) return null;
    z += ((v - fit.mean[k]) / fit.scale[k]) * fit.weight[k] * fit.coef[k];
  }
  return 1 / (1 + Math.exp(-z));
}

/** Which-way odds [through, rejected, neither] from the frozen multinomial fit { columns, mean, scale, weight, coef[3][], intercept[3] }. */
export function prob3(fit, f) {
  if (!fit) return null;
  const z = [0, 1, 2].map(k => fit.intercept[k]);
  for (let j = 0; j < fit.columns.length; j++) {
    const v = f[fit.columns[j]];
    if (!fin(v)) return null;
    const x = ((v - fit.mean[j]) / fit.scale[j]) * fit.weight[j];
    for (let k = 0; k < 3; k++) z[k] += x * fit.coef[k][j];
  }
  const mx = Math.max(...z), e = z.map(v => Math.exp(v - mx)), t = e[0] + e[1] + e[2];
  return e.map(v => v / t);
}

/**
 * Every touch row of the day up to minute `upTo` (inclusive; default the whole grid), with features, the outcome when
 * known (y: 1 big move, 0 not, -1 window not finished / no clock profile) and, given params, the engine and old-control
 * probabilities. Levels are returned too (prices at the last minute) for display.
 */
export function touchRows(day, params = null, upTo = VLE.NMIN - 1, opts = {}) {
  const ret = !!opts.ret;
  const { NMIN, T0, T1, K } = VLE;
  const o = day.open, sg = day.sig, W = day.widths;
  if (!fin(o) || !(o > 0) || !fin(sg) || !(sg > 0)) return { rows: [], levels: null, why: 'no open or sigma' };
  for (const q of ['hl', 'cup', 'cdn']) for (const p of QS) if (!fin(W?.[`${q}_${p}`])) return { rows: [], levels: null, why: `no ${q}_${p} width` };
  const lim = Math.min(upTo, NMIN - 1);
  const hi = day.high.map((v, i) => (i <= lim && fin(v) ? v : -Infinity));
  const lo = day.low.map((v, i) => (i <= lim && fin(v) ? v : Infinity));
  const r = Array.isArray(day.r) ? day.r.map((v, i) => (i <= lim && fin(v) ? v : 0)) : minuteReturns(day.open_ ?? [], day.close.map((v, i) => (i <= lim ? v : null))).r;
  const cps = cumsum(r.map(x => x * x));
  const prof = Array.isArray(day.profile) && day.profile.length === NMIN && day.profile.every(fin) ? day.profile : null;
  const cpp = prof ? cumsum(prof) : null;
  const sig2 = sg * sg;
  const hmax = new Array(NMIN), lmin = new Array(NMIN);
  for (let i = 0; i < NMIN; i++) { hmax[i] = Math.max(i ? hmax[i - 1] : -Infinity, hi[i]); lmin[i] = Math.min(i ? lmin[i - 1] : Infinity, lo[i]); }
  const lprev = new Array(NMIN), hprev = new Array(NMIN);
  lprev[0] = o; hprev[0] = o;
  for (let i = 1; i < NMIN; i++) { lprev[i] = Math.min(o, lmin[i - 1]); hprev[i] = Math.max(o, hmax[i - 1]); }
  const w = (q, p) => W[`${q}_${p}`] * o;
  const hl = Object.fromEntries(QS.map(p => [p, w('hl', p)])), cu = Object.fromEntries(QS.map(p => [p, w('cup', p)])), cd = Object.fromEntries(QS.map(p => [p, w('cdn', p)]));
  const lr = (a, b) => {
    if (!cpp) return null;
    const rv = cps[b] - cps[a], ex = sig2 * (cpp[b] - cpp[a]);
    if (!(ex > 0)) return null;
    const v = Math.log((rv + 0.05 * ex) / ex);
    return Number.isFinite(v) ? v : null;
  };
  const rel = Array.isArray(day.releases) ? day.releases : [];
  const outcome = m => {
    const a = m + VLE.EOFF, j = Math.floor(m / 5), b = a + VLE.WIN;
    if (b > NMIN || !cpp || b - 1 > lim) return -1;
    const imp = sig2 * (cpp[5 * j + VLE.WIN] - cpp[5 * j]);
    if (!(imp > 0)) return -1;
    return (cps[b] - cps[a]) >= VLE.BIG * imp ? 1 : 0;
  };
  // display only (not model inputs): the usual next-hour move (1 sigma, price), the big-move bar, and what the hour did
  const hourView = m => {
    const a = m + VLE.EOFF, j = Math.floor(m / 5), b = a + VLE.WIN;
    const imp = cpp ? sig2 * (cpp[Math.min(5 * j + VLE.WIN, NMIN)] - cpp[5 * j]) : null;
    const v = { usual: imp > 0 ? o * Math.sqrt(imp) : null, bigAt: imp > 0 ? o * Math.sqrt(VLE.BIG * imp) : null };
    if (b <= NMIN && b - 1 <= lim) {
      const c0 = [...Array(m + 1).keys()].reverse().map(i => day.close[i]).find(fin);
      let up = -Infinity, dn = Infinity, cl = null;
      for (let i = a; i < b; i++) { if (fin(day.high[i])) up = Math.max(up, day.high[i]); if (fin(day.low[i])) dn = Math.min(dn, day.low[i]); if (fin(day.close[i])) cl = day.close[i]; }
      v.real = o * Math.sqrt(Math.max(0, cps[b] - cps[a]));
      if (fin(c0)) { v.up = Number.isFinite(up) ? up - c0 : null; v.down = Number.isFinite(dn) ? c0 - dn : null; v.net = fin(cl) ? cl - c0 : null; }
    }
    return v;
  };
  // which way within 4 h (u1_levels.py, c3_sweep.label): THROUGH = the next level out first (0), REJECTED = the level behind
  // first (1), NEITHER (2, also when both on the same bar); -1 = not known yet. From the minute after the touch.
  // Returns { w, at }: `at` is the minute the race resolved, so a reader can draw the exit without replaying the race
  // itself (display only; `w` is unchanged and is what every fit and score reads).
  const which = (m, side, out, inn) => {
    const a = m + 1, b = Math.min(a + VLE.WIN4, NMIN);
    let ib = Infinity, ir = Infinity;
    for (let i = a; i < b; i++) {
      if (ib === Infinity && (side > 0 ? hi[i] >= out : lo[i] <= out)) ib = i;
      if (ir === Infinity && (side > 0 ? lo[i] <= inn : hi[i] >= inn)) ir = i;
      if (ib !== Infinity && ir !== Infinity) break;
    }
    const first = Math.min(ib, ir);
    if (first === Infinity) return { w: b - 1 <= lim ? 2 : -1, at: null };
    if (first > lim) return { w: -1, at: null };
    return { w: ib === ir ? 2 : ib < ir ? 0 : 1, at: first };
  };
  for (const t of [cu, cd, hl]) t.x = 2 * t.p90 - t.p75;
  const NX = { p50: 'p75', p75: 'p90', p90: 'x' }, BK = { p75: 'p50', p90: 'p75' };
  const specs = [];
  const lvConst = v => () => v;
  for (const p of QS) {
    specs.push({ key: `C+${p.slice(1)}`, fam: 'close', q: p, side: 1, lv: lvConst(o + cu[p]), thr: () => o + cu[NX[p]], rej: () => (p === 'p50' ? o : o + cu[BK[p]]) });
    specs.push({ key: `C-${p.slice(1)}`, fam: 'close', q: p, side: -1, lv: lvConst(o - cd[p]), thr: () => o - cd[NX[p]], rej: () => (p === 'p50' ? o : o - cd[BK[p]]) });
    specs.push({ key: `PH${p.slice(1)}`, fam: 'proj', q: p, side: 1, lv: m => lprev[m] + hl[p], thr: m => lprev[m] + hl[NX[p]], rej: m => (p === 'p50' ? o : lprev[m] + hl[BK[p]]) });
    specs.push({ key: `PL${p.slice(1)}`, fam: 'proj', q: p, side: -1, lv: m => hprev[m] - hl[p], thr: m => hprev[m] - hl[NX[p]], rej: m => (p === 'p50' ? o : hprev[m] - hl[BK[p]]) });
  }
  if (!ret) {                    // the open is scored from both sides already
    specs.push({ key: 'open', fam: 'open', q: 'p50', side: 1, lv: lvConst(o), thr: () => o + cu.p50, rej: () => o - cd.p50 });
    specs.push({ key: 'open', fam: 'open', q: 'p50', side: -1, lv: lvConst(o), thr: () => o - cd.p50, rej: () => o + cu.p50 });
  }
  const rows = [], pre = [];     // pre: touches before 02:05 (T0), shown on the chart, never scored (book section 42)
  for (const sp of specs) {
    const lvA = Array.from({ length: NMIN }, (_, m) => sp.lv(m));
    const ts = ret ? -sp.side : sp.side;        // travel side: the way price is moving when it reaches the line
    const at = lvA.map((v, m) => (ts > 0 ? hi[m] >= v : lo[m] <= v));
    const rearm = lvA.map((v, m) => (ts > 0 ? lo[m] <= v - K * sg * o : hi[m] >= v + K * sg * o));
    let m;
    if (sp.fam === 'open' || ret) { const a0 = nxt(rearm, 0); m = a0 == null ? null : nxt(at, a0 + 1); } else m = nxt(at, 0);
    let n = 0;
    while (m != null && m <= T1) {
      n++;
      if (m < T0 && m <= lim && !(sp.fam === 'proj' && sp.side * (lvA[m] - o) <= 0)) pre.push({ key: sp.key, side: sp.side, m, n, level: lvA[m] });
      if (m >= T0 && !(sp.fam === 'proj' && sp.side * (lvA[m] - o) <= 0)) {
        const rng = ((hmax[m - 1] - lmin[m - 1]) / o) / W.hl_p50;
        const hr = Math.min(19, Math.max(2, Math.floor(m / 60)));
        const f = {
          lsig: Math.log(sg), rng: Number.isFinite(rng) ? rng : null, side_f: sp.side,
          is_open: sp.fam === 'open' ? 1 : 0, is_proj: sp.fam === 'proj' ? 1 : 0, is75: sp.q === 'p75' ? 1 : 0, is90: sp.q === 'p90' ? 1 : 0,
          rv30: lr(Math.max(m - 30, 0), m), rvday: lr(0, m),
          rel_b30: rel.some(x => x >= m - 30 && x < m) ? 1 : 0, rel_a60: rel.some(x => x >= m && x < m + 60) ? 1 : 0,
        };
        for (let h = 3; h <= 19; h++) f[`hr_${h}`] = hr === h ? 1 : 0;
        const out = sp.thr(m), inn = sp.rej(m);              // the next line out, the level behind
        if (ret) for (const [c, v] of [['ld_out', out], ['ld_in', inn]]) f[c] = Math.log(Math.max(Math.abs(v - lvA[m]) / (sg * o), 0.01));
        const w4 = which(m, sp.side, out, inn), wy = w4.w, thr = ret ? inn : out, rej = ret ? out : inn;
        const row = { key: sp.key, fam: sp.fam, q: sp.q, side: sp.side, m, n, level: lvA[m], f, y: outcome(m), hour: hourView(m), thr, rej,
          y240: ret && (wy === 0 || wy === 1) ? 1 - wy : wy, m240: w4.at };
        if (params) { row.p = prob(params, f); row.p_old = prob(params.old_control, f); row.pw = prob3(params.which, f); }
        rows.push(row);
      }
      const ra = nxt(rearm, m + 1);
      if (ra == null) break;
      m = nxt(at, ra + 1);
    }
  }
  rows.sort((a, b) => a.m - b.m || a.key.localeCompare(b.key) || a.side - b.side);
  const L = Math.max(0, Math.min(lim, NMIN - 1));
  const levels = { open: o };
  for (const p of QS) {
    levels[`C+${p.slice(1)}`] = o + cu[p]; levels[`C-${p.slice(1)}`] = o - cd[p];
    levels[`PH${p.slice(1)}`] = lprev[L] + hl[p]; levels[`PL${p.slice(1)}`] = hprev[L] - hl[p];
  }
  // the Proj lines through the day (price per minute up to the last bar), for drawing; the Close/Open lines are flat
  const path = {};
  for (const p of QS) { path[`PH${p.slice(1)}`] = lprev.slice(0, L + 1).map(v => v + hl[p]); path[`PL${p.slice(1)}`] = hprev.slice(0, L + 1).map(v => v - hl[p]); }
  pre.sort((a, b) => a.m - b.m);
  return { rows, levels, path, pre };
}

/**
 * The 2-hour checkpoint engine (BE1 cp, book sections 39 and 45; c1_calibration.build_rows + strong_ctrl + C.OG's gaps): at
 * 07:00, 07:30 ... 20:00 London, the chance that the next 2 hours carry at least 1.5 x the variance this clock usually
 * carries (sigma^2 x the trailing-252-session share of minutes m .. m+119). SIZE ONLY. Inputs at checkpoint m use minutes
 * < m only (the last close is bar m-1's), so the odds are known when bar m-1 closes.
 * The day object is the touch engine's plus: cw { oh_p50, ol_p50, hl_p50 } (the Vol Forecast ladder widths the research
 * used, fractions of the open, at the forecast sigma), G [264 marks of { '5m-2h': pct, ... }] (the vol distribution's gap
 * percentiles; mark b covers minutes to 5b+4, the research's b_of(m) = (m-5)/5).
 */
export const CP = { FROM: 420, TO: 1200, STEP: 30, WIN: 120, BIG: 1.5, GAPS: ['5m-2h', '30m-1d', '2h-1w', '1d-4w'] };
export function cpRows(day, params = null, upTo = VLE.NMIN - 1) {
  const { NMIN } = VLE;
  const o = day.open, sg = day.sig, cw = day.cw;
  if (!fin(o) || !(o > 0) || !fin(sg) || !(sg > 0)) return { rows: [], why: 'no open or sigma' };
  if (!['oh_p50', 'ol_p50', 'hl_p50'].every(k => fin(cw?.[k]) && cw[k] > 0)) return { rows: [], why: 'no Vol Forecast widths' };
  const lim = Math.min(upTo, NMIN - 1);
  const hi = day.high.map((v, i) => (i <= lim && fin(v) ? v : -Infinity));
  const lo = day.low.map((v, i) => (i <= lim && fin(v) ? v : Infinity));
  const r = Array.isArray(day.r) ? day.r.map((v, i) => (i <= lim && fin(v) ? v : 0)) : minuteReturns(day.open_ ?? [], day.close.map((v, i) => (i <= lim ? v : null))).r;
  const cps = cumsum(r.map(x => x * x));
  const prof = Array.isArray(day.profile) && day.profile.length === NMIN && day.profile.every(fin) ? day.profile : null;
  const cpp = prof ? cumsum(prof) : null;
  const sig2 = sg * sg;
  const hmax = new Array(NMIN), lmin = new Array(NMIN);
  for (let i = 0; i < NMIN; i++) { hmax[i] = Math.max(i ? hmax[i - 1] : -Infinity, hi[i]); lmin[i] = Math.min(i ? lmin[i - 1] : Infinity, lo[i]); }
  const lr = (a, b) => {
    if (!cpp) return null;
    const rv = cps[b] - cps[a], ex = sig2 * (cpp[b] - cpp[a]);
    if (!(ex > 0)) return null;
    const v = Math.log((rv + 0.05 * ex) / ex);
    return Number.isFinite(v) ? v : null;
  };
  const rel = Array.isArray(day.releases) ? day.releases : [];
  const G = Array.isArray(day.G) ? day.G : [];
  const rows = [];
  for (let m = CP.FROM; m <= CP.TO; m += CP.STEP) {
    if (m - 1 > lim) break;
    let p0 = null;
    for (let i = m - 1; i >= 0; i--) if (fin(day.close[i])) { p0 = day.close[i]; break; }
    if (!fin(p0) || p0 === o) continue;
    const side = p0 > o ? 1 : -1;
    const rng = ((hmax[m - 1] - lmin[m - 1]) / o) / cw.hl_p50;
    const f = {
      lsig: Math.log(sg), rng: Number.isFinite(rng) ? rng : null, dist_line: (p0 - o) / ((side > 0 ? cw.oh_p50 : cw.ol_p50) * o), side_f: side,
      rv30: lr(m - 30, m), rvday: lr(0, m),
      rel_b30: rel.some(x => x >= m - 30 && x < m) ? 1 : 0, rel_a60: rel.some(x => x >= m && x < m + 60) ? 1 : 0,
    };
    const q = Math.min(80, Math.max(28, Math.floor(m / 15)));
    for (let k = 29; k <= 80; k++) f[`q15_${k}`] = q === k ? 1 : 0;
    const hr = Math.min(19, Math.max(1, Math.floor(m / 60)));
    for (let h = 8; h <= 19; h++) f[`hr_${h}`] = hr === h ? 1 : 0;
    const g = G[Math.floor((m - 5) / 5)];
    for (const p of CP.GAPS) {
      const v = g?.[p];
      f[`G|${p}`] = fin(v) ? v : null;
      f[`G|${p}*s`] = fin(v) ? (v - 0.5) * side : null;
    }
    const b = m + CP.WIN;
    const imp = cpp && b <= NMIN ? sig2 * (cpp[b] - cpp[m]) : null;
    const known = b <= NMIN && b - 1 <= lim && imp > 0;
    const row = { m, side, p0, f, y: known ? ((cps[b] - cps[m]) >= CP.BIG * imp ? 1 : 0) : -1,
      usual: imp > 0 ? o * Math.sqrt(imp) : null, bigAt: imp > 0 ? o * Math.sqrt(CP.BIG * imp) : null,
      real: known ? o * Math.sqrt(Math.max(0, cps[b] - cps[m])) : null };
    if (params) { row.p = prob(params, f); row.p_old = prob(params.old_control, f); }
    rows.push(row);
  }
  return { rows };
}

/** The usual chance of a big move at this clock (the old control's view is per row; this is a plain base rate for display). */
export function describe(p, pOld) {
  if (!fin(p)) return 'no forecast (a feature is missing)';
  const pct = Math.round(p * 100), base = fin(pOld) ? Math.round(pOld * 100) : null;
  return base == null ? `${pct}% chance of a big move in the next hour` : `${pct}% chance of a big move in the next hour (forecast and clock alone: ${base}%)`;
}
