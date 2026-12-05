"""A3: level, slope, speed, acceleration and build-up, from 30 minutes up (plus slot-relative 5m). Exploratory, not
pre-registered. Briefs: book section 11 (A3) as revised in section 12, owner go 2026-11-29, with the pre-run notes
written in section 12 before this script existed. No forward PRICE outcome is scored.

Inputs : data/a1_grid_<INSTR>.npz (raw r), data/a2_rtilde_<INSTR>_run3.npz (run-3 adjusted r~)
Outputs: tables/a3_state_<INSTR>.json, data/a3_canon_<INSTR>.npz (canonical variables, for A4; gitignored)

Grid: 5-minute marks (window ends at each 5-minute mark, minute 4, 9, ... of the session), sessions concatenated in
grid time. y_h = log(mean r~^2 over the trailing h grid minutes), NaN while any minute in the window is unavailable
(the A2 warm-up). Horizons 30m, 2h, 1d, 1w, 2w, 4w on r~. Slot-relative 5m and 2h on raw r (A1b) for the
5m-slot/2h-slot pair.
  level L_h    = percentile of y_h among the previous 252 sessions' values sampled every 30 minutes
  slope S_ab   = y_a - y_b  (pairs 30m/1d, 2h/1w, 1d/4w; and log rel5 - log rel2h)
  speed V      = EMA_span( x(t) - x(t - lag) ), lag = {0.5, 1, 2} x h, span = {3, 5, 10} x h (grid steps, min 1)
  accel A      = EMA_span( V(t) - V(t - lag) ), same lag and span
  build-up     = pct(V^S) >= 0.8 and pct(S) < 0.8 (trailing-year percentiles), per slope pair, canonical (1, 5)

Pass rules (book section 11/12, fixed before running):
  clock check : daily-cycle bump of S_30m/1d < 0.05 per instrument (else intraday readings labelled 'partly clock')
  live        : every value at every cut-off (2019-06-28, 2022-03-31, 2025-01-31) matches full history within 1e-9,
                r~ itself rebuilt from the cut-off data; any mismatch -> stop
  stable      : Pearson corr >= 0.8 with each neighbouring setting (span 3-5, 5-10 at lag 1; lag 0.5-1, 1-2 at span 5)
  separate    : R^2 of A on (L, V, V lagged) >= 0.95 -> acceleration dropped (mechanical, see the pre-run note;
                the book-original R^2 on (L, V) is reported alongside)

  python scripts/vol-term-structure/a3_state_vars.py [INSTR ...] [--nolive]
"""
import sys
import time

import numpy as np
import pandas as pd

import a2_seasonal as A2
from common import DATA_END, DATA, FUT_CFD, INSTRUMENTS, NMIN, TABLES, london_minutes_to_key, save_json

A2.RUN = 3
HZ = {"30m": 30, "2h": 120, "1d": NMIN, "1w": 5 * NMIN, "2w": 10 * NMIN, "4w": 20 * NMIN}
PAIRS = [("5m", "2h"), ("30m", "1d"), ("2h", "1w"), ("1d", "4w")]
SHORT_MIN = {"5m": 5, **HZ}
LAGS, SPANS, CANON = (0.5, 1.0, 2.0), (3, 5, 10), (1.0, 5)
NEIGH = [((1.0, 3), (1.0, 5)), ((1.0, 5), (1.0, 10)), ((0.5, 5), (1.0, 5)), ((1.0, 5), (2.0, 5))]
NEED = {s for pr in NEIGH for s in pr}
CUTS = ["2019-06-28", "2022-03-31", "2025-01-31"]
STEP = 5
PER = NMIN // STEP                      # 264 samples per session
POOL_EVERY = 6                          # percentile pool: every 30 minutes
YEAR = 252
STATS_FROM = pd.Timestamp("2017-10-02")
TINY = 1e-300


def nan_rolling_mean(x, k):
    """mean over the trailing k values; NaN if any is NaN."""
    bad = ~np.isfinite(x)
    cs = np.concatenate([[0.0], np.cumsum(np.where(bad, 0.0, x))])
    cb = np.concatenate([[0], np.cumsum(bad)])
    out = np.full(len(x), np.nan)
    s = (cs[k:] - cs[:-k]) / k
    nb = cb[k:] - cb[:-k]
    out[k - 1:] = np.where(nb == 0, s, np.nan)
    return out


def ema(x, span):
    return pd.Series(x).ewm(span=max(span, 1), adjust=False, ignore_na=True).mean().to_numpy()


def lagdiff(x, lag):
    out = np.full_like(x, np.nan)
    out[lag:] = x[lag:] - x[:-lag]
    return out


def steps(minutes):
    return max(1, int(round(minutes / STEP)))


def trailing_pct(x, valid_s):
    """x: flat (S*PER). Percentile vs the previous YEAR valid sessions' values every 30 min."""
    X = x.reshape(-1, PER)
    out = np.full(X.shape, np.nan)
    idx = np.where(valid_s)[0]
    for p in range(YEAR, len(idx)):
        i = idx[p]
        pool = X[idx[p - YEAR:p]][:, ::POOL_EVERY].ravel()
        pool = np.sort(pool[np.isfinite(pool)])
        if len(pool) < 500:
            continue
        xi = X[i]
        ok = np.isfinite(xi)
        out[i, ok] = np.searchsorted(pool, xi[ok], side="right") / len(pool)
    return out.ravel()


def slot_rel(rflat2, S, dates, h):
    """raw r^2 flat (S*NMIN) -> slot-relative vol^2 at the 5-min marks (A1b method: trailing 60-session median of
    the same clock key, needs 20)."""
    v = nan_rolling_mean(rflat2, h).reshape(S, NMIN)[:, STEP - 1::STEP]          # (S, PER)
    off = london_minutes_to_key(dates)
    B = np.arange(0, NMIN, STEP)
    keys = np.where(B[None, :] >= 720, B[None, :] + off[:, None], B[None, :])
    df = pd.DataFrame({"s": np.repeat(np.arange(S), PER), "b": np.tile(np.arange(PER), S), "k": keys.ravel(), "v": v.ravel()})
    df = df.sort_values(["k", "s"], kind="stable")
    ref = df.groupby("k")["v"].transform(lambda z: z.shift(1).rolling(60, min_periods=20).median()).to_numpy()
    out = np.full((S, PER), np.nan)
    out[df["s"].to_numpy(), df["b"].to_numpy()] = df["v"].to_numpy() / np.where(ref > 0, ref, np.nan)
    return out.ravel()


class Inputs:
    def __init__(self, r, rt, warm, dates, valid_s):
        self.S = r.shape[0]
        self.dates, self.valid_s = dates, valid_s
        rt2 = (rt ** 2).copy()
        rt2[warm] = np.nan                                   # A2 warm-up sessions: unavailable
        f = rt2.ravel()
        self.y = {h: np.log(np.maximum(nan_rolling_mean(f, k), TINY)).reshape(self.S, NMIN)[:, STEP - 1::STEP].ravel()
                  for h, k in HZ.items()}
        for h in HZ:                                          # keep NaN where the window touched the warm-up
            m = ~np.isfinite(nan_rolling_mean(f, HZ[h]).reshape(self.S, NMIN)[:, STEP - 1::STEP].ravel())
            self.y[h][m] = np.nan
        rr = (r ** 2).ravel()
        self.rel = {h: slot_rel(rr, self.S, dates, k) for h, k in (("5m", 5), ("2h", 120))}

    def slope(self, a, b):
        if a == "5m":
            return np.log(np.maximum(self.rel["5m"], TINY)) - np.log(np.maximum(self.rel["2h"], TINY))
        return self.y[a] - self.y[b]


def speed_acc(x, hmin, lm, sm):
    lag, span = steps(lm * hmin), steps(sm * hmin)
    V = ema(lagdiff(x, lag), span)
    A = ema(lagdiff(V, lag), span)
    return V, A, lag


def load(name, cut=None):
    g = np.load(DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    z = np.load(DATA / f"a2_rtilde_{name}_run3.npz", allow_pickle=True)
    zd = [str(x) for x in z["dates"]]
    pos = {str(d): i for i, d in enumerate(g["dates"])}
    gi = np.array([pos[d] for d in zd])
    r, present, utc0 = np.nan_to_num(g["r"][gi]), g["present"][gi], g["utc0"][gi]
    dates = pd.DatetimeIndex(pd.to_datetime(zd))
    if cut is None:
        rt = np.nan_to_num(z["rt"])
    else:
        k = int(np.searchsorted(dates, pd.Timestamp(cut), side="right"))
        r, present, utc0, dates = r[:k], present[:k], utc0[:k], dates[:k]
        rt, _, _ = A2.deseasonalise(r, present, dates, utc0, INSTRUMENTS[name][1], A2.N_MAIN)   # rebuilt from cut data
    warm = np.arange(len(dates)) < A2.N_MAIN
    valid_s = (dates >= STATS_FROM) & (dates <= DATA_END) & (present.mean(1) >= 0.5)
    return Inputs(r, rt, warm, dates, valid_s), rt


def variables(inp):
    """Yield (name, flat array) for every variable in the family, in a fixed order."""
    for h in HZ:
        yield f"y|{h}", inp.y[h]
        yield f"L|{h}", trailing_pct(inp.y[h], inp.valid_s)
    for a, b in PAIRS:
        S = inp.slope(a, b)
        yield f"S|{a}/{b}", S
        yield f"pS|{a}/{b}", trailing_pct(S, inp.valid_s)
    for lm in LAGS:
        for sm in SPANS:
            for h, hmin in HZ.items():
                V, A, _ = speed_acc(inp.y[h], hmin, lm, sm)
                yield f"V|{h}|{lm}|{sm}", V
                yield f"A|{h}|{lm}|{sm}", A
            for a, b in PAIRS:
                V, A, _ = speed_acc(inp.slope(a, b), SHORT_MIN[a], lm, sm)
                yield f"VS|{a}/{b}|{lm}|{sm}", V
                yield f"AS|{a}/{b}|{lm}|{sm}", A


def corr(x, y, m):
    o = m & np.isfinite(x) & np.isfinite(y)
    return float(np.corrcoef(x[o], y[o])[0, 1]) if o.sum() > 100 else None


def spearman(x, y, m):
    o = m & np.isfinite(x) & np.isfinite(y)
    if o.sum() < 100:
        return None
    return float(np.corrcoef(pd.Series(x[o]).rank().to_numpy(), pd.Series(y[o]).rank().to_numpy())[0, 1])


def r2(yv, Xs, m):
    X = np.column_stack(Xs)
    o = m & np.isfinite(yv) & np.all(np.isfinite(X), axis=1)
    X1 = np.column_stack([np.ones(o.sum()), X[o]])
    beta, *_ = np.linalg.lstsq(X1, yv[o], rcond=None)
    res = yv[o] - X1 @ beta
    return float(1 - res.var() / yv[o].var())


def acf_bump(s, m):
    s = np.where(m, s, np.nan)
    s = s[np.isfinite(s)]
    s = s - s.mean()
    den = (s * s).mean()
    a = {lag: float((s[:-lag] * s[lag:]).mean() / den) for lag in (PER // 2, PER, 3 * PER // 2)}
    return float(a[PER] - 0.5 * (a[PER // 2] + a[3 * PER // 2]))


def run(name, live=True):
    t0 = time.time()
    full, _ = load(name)
    S_ = full.S
    mask = np.repeat(full.valid_s, PER)
    cuts = []
    if live:
        for c in CUTS:
            ic, _ = load(name, c)
            cuts.append((c, ic, ic.S * PER))
        print(f"[A3] {name}: inputs + {len(cuts)} cut-off rebuilds in {time.time() - t0:.0f}s", flush=True)
    res = {"instrument": name, "label": "exploratory, not pre-registered; no forward price outcome",
           "stats_sessions": int(full.valid_s.sum()), "grid": "5-minute marks", "cuts": CUTS}
    # clock check
    res["clock_check_30m_1d"] = {"bump": acf_bump(full.slope("30m", "1d"), mask)}
    res["clock_check_30m_1d"]["pass"] = res["clock_check_30m_1d"]["bump"] < 0.05
    res["clock_check_other_pairs"] = {f"{a}/{b}": acf_bump(full.slope(a, b), mask) for a, b in PAIRS}
    # live test + keep what the stats need
    store = {}
    live_res = {c: {"n_vars": 0, "max_abs_diff": 0.0, "nan_mismatch": 0, "worst": None} for c in CUTS}
    gens = [variables(full)] + [variables(ic) for _, ic, _ in cuts]
    for items in zip(*gens):
        nm, xf = items[0]
        for (c, _, n), (nm2, xc) in zip(cuts, items[1:]):
            assert nm == nm2
            a, b = xf[:n], xc
            nan_mm = int((np.isfinite(a) != np.isfinite(b)).sum())
            both = np.isfinite(a) & np.isfinite(b)
            d = float(np.max(np.abs(a[both] - b[both]))) if both.any() else 0.0
            L = live_res[c]
            L["n_vars"] += 1
            L["nan_mismatch"] += nan_mm
            if d > L["max_abs_diff"] or (nan_mm and L["worst"] is None):
                L["max_abs_diff"] = max(L["max_abs_diff"], d)
                L["worst"] = nm
        parts = nm.split("|")
        if len(parts) < 4 or (float(parts[2]), int(parts[3])) in NEED:
            store[nm] = xf if len(parts) < 4 else xf.astype(np.float32)     # memory: speeds/accels kept as float32
    for c in CUTS:
        live_res[c]["pass"] = bool(live_res[c]["max_abs_diff"] <= 1e-9 and live_res[c]["nan_mismatch"] == 0) if live else None
    res["live"] = live_res
    res["live_pass"] = all(v["pass"] for v in live_res.values()) if live else None
    print(f"[A3] {name}: variables + live test done in {time.time() - t0:.0f}s; live pass={res['live_pass']}", flush=True)

    # stability
    stab = {}
    series = [("V", h) for h in HZ] + [("A", h) for h in HZ] + [("VS", f"{a}/{b}") for a, b in PAIRS] + [("AS", f"{a}/{b}") for a, b in PAIRS]
    for kind, h in series:
        rows = []
        for (l1, s1), (l2, s2) in NEIGH:
            x, y = store[f"{kind}|{h}|{l1}|{s1}"], store[f"{kind}|{h}|{l2}|{s2}"]
            rows.append({"a": f"lag {l1} span {s1}", "b": f"lag {l2} span {s2}", "pearson": corr(x, y, mask),
                         "spearman": spearman(x, y, mask)})
        mn = min(r["pearson"] for r in rows)
        stab[f"{kind}|{h}"] = {"pairs": rows, "min_pearson": mn, "stable": mn >= 0.8}
    res["stability"] = stab

    # overlap / separate
    sep = {}
    lc, sc = CANON
    for h, hmin in HZ.items():
        V, A = store[f"V|{h}|{lc}|{sc}"], store[f"A|{h}|{lc}|{sc}"]
        lag = steps(lc * hmin)
        Vl = np.full_like(V, np.nan)
        Vl[lag:] = V[:-lag]
        Lh = store[f"L|{h}"]
        sep[h] = {"r2_L_V_Vlag": r2(A, [Lh, V, Vl], mask), "r2_L_V": r2(A, [Lh, V], mask),
                  "r2_y_V": r2(A, [store[f"y|{h}"], V], mask)}
        sep[h]["redundant_written_rule"] = sep[h]["r2_L_V_Vlag"] >= 0.95
    for a, b in PAIRS:
        k = f"{a}/{b}"
        V, A = store[f"VS|{k}|{lc}|{sc}"], store[f"AS|{k}|{lc}|{sc}"]
        lag = steps(lc * SHORT_MIN[a])
        Vl = np.full_like(V, np.nan)
        Vl[lag:] = V[:-lag]
        sep[k] = {"r2_L_V_Vlag": r2(A, [store[f"pS|{k}"], V, Vl], mask), "r2_L_V": r2(A, [store[f"pS|{k}"], V], mask)}
        sep[k]["redundant_written_rule"] = sep[k]["r2_L_V_Vlag"] >= 0.95
    res["separate"] = sep

    # correlations among canonical variables (per horizon) and level/slope matrix
    cm = {}
    for h in HZ:
        names = [f"L|{h}", f"V|{h}|{lc}|{sc}", f"A|{h}|{lc}|{sc}"]
        cm[h] = {"L_V": corr(store[names[0]], store[names[1]], mask), "L_A": corr(store[names[0]], store[names[2]], mask),
                 "V_A": corr(store[names[1]], store[names[2]], mask)}
    res["corr_within_horizon"] = cm

    # build-up
    bu = {}
    canon = {}
    for a, b in PAIRS:
        k = f"{a}/{b}"
        pS = store[f"pS|{k}"]
        flags = {}
        for lm in LAGS:
            for sm in SPANS:
                if (lm, sm) not in {CANON, (1.0, 3), (1.0, 10), (0.5, 5), (2.0, 5)}:
                    continue
                pV = trailing_pct(store[f"VS|{k}|{lm}|{sm}"], full.valid_s)
                flags[(lm, sm)] = np.where(np.isfinite(pV) & np.isfinite(pS), ((pV >= 0.8) & (pS < 0.8)).astype(float), np.nan)
        F = flags[CANON]
        lag = steps(CANON[0] * SHORT_MIN[a])
        # does a build-up become a gap? pS >= 0.8 at any of the next `lag` steps
        hi = (pS >= 0.8).astype(float)
        hi[~np.isfinite(pS)] = np.nan
        nxt = pd.Series(hi[::-1]).rolling(lag, min_periods=1).max().to_numpy()[::-1]
        nxt = np.concatenate([nxt[1:], [np.nan]])
        base = mask & np.isfinite(F) & np.isfinite(nxt) & (pS < 0.8)
        on = base & (F == 1)
        off = base & (F == 0)
        rows = []
        for (l1, s1), (l2, s2) in NEIGH:
            rows.append({"a": f"lag {l1} span {s1}", "b": f"lag {l2} span {s2}", "phi": corr(flags[(l1, s1)], flags[(l2, s2)], mask)})
        mn = min(r["phi"] for r in rows)
        bu[k] = {"share_on": float(np.nanmean(F[mask])), "next_gap_open_if_on": float(nxt[on].mean()),
                 "next_gap_open_if_off": float(nxt[off].mean()), "lookahead_steps": lag,
                 "neighbours": rows, "min_phi": mn, "stable": mn >= 0.8}
        canon[f"build|{k}"] = F
    res["build_up"] = bu

    # forecast-baseline availability (amendment 3): list only
    fhn = FUT_CFD.get(name, name)  # futures use their CFD twin's forecast history (sigma source)
    fh = pd.read_csv(TABLES.parents[1] / "forecast_history" / f"{fhn}.csv", usecols=["date", "oos", "pit_sig_daily"])
    res["forecast_baseline"] = {"file": f"analysis/output/forecast_history/{fhn}.csv", "first": str(fh["date"].min()),
                                "last": str(fh["date"].max()), "rows": int(len(fh)),
                                "out_of_sample_from": str(fh.loc[fh["oos"] == 1, "date"].min()),
                                "pit_sigma_missing": int(fh["pit_sig_daily"].isna().sum())}

    save_json(res, TABLES / f"a3_state_{name}.json")
    keep = {k.replace("|", "_").replace("/", "-").replace(".", "p"): store[k].astype(np.float32) for k in store
            if k.startswith(("L|", "S|", "pS|", "y|")) or k.endswith(f"|{lc}|{sc}")}
    keep.update({k.replace("|", "_").replace("/", "-"): v.astype(np.float32) for k, v in canon.items()})
    np.savez_compressed(DATA / f"a3_canon_{name}.npz", dates=np.array([str(d.date()) for d in full.dates]),
                        valid=full.valid_s, **keep)
    print(f"[A3] {name}: done in {time.time() - t0:.0f}s | clock {res['clock_check_30m_1d']['bump']:.3f} | live {res['live_pass']} | "
          f"unstable {[k for k, v in stab.items() if not v['stable']]} | acc R2(L,V,Vlag) "
          f"{ {h: round(v['r2_L_V_Vlag'], 3) for h, v in sep.items()} } R2(L,V) { {h: round(v['r2_L_V'], 3) for h, v in sep.items()} } | "
          f"build-up { {k: (round(v['share_on'], 3), round(v['min_phi'], 2), round(v['next_gap_open_if_on'], 3), round(v['next_gap_open_if_off'], 3)) for k, v in bu.items()} }",
          flush=True)


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    for n in (args or list(INSTRUMENTS)):
        run(n, live="--nolive" not in sys.argv)
