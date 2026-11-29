"""A1b: how the timeframes relate to each other. Exploratory, not pre-registered. Brief: book section 12 (owner go
2026-11-29). Same-moment description only: nothing is scored against what happens next.

Inputs : data/a1_grid_<INSTR>.npz (raw r), data/a2_rtilde_<INSTR>_run3.npz (run-3 adjusted r~).
Output : tables/a1b_cross_horizon_<INSTR>.json

Vol at horizon h at grid minute t = sqrt(mean of r^2 over the trailing h grid minutes, t inclusive), so every horizon
is on one per-minute scale. Sessions 2016-10-03 -> 2026-08-20 with >= 50% of grid minutes (NQ closure days are not
in the run-3 file). Snapshots every 30 minutes 07:00-21:30 London; day-end snapshot (21:59) for 1d and up.

Steps (as briefed):
 1-2 correlation of log vol between every pair of horizons: raw; run-3 adjusted; slot-relative short end. Plus a
     NON-overlapping version (short window vs the rest of the long window) to strip out the shared-minutes arithmetic.
 3   short given long: 30m (adjusted) and 1d distributions by the 4w level's trailing-year quintile, where the 4w
     reading is taken at the PREVIOUS session's end (point-in-time and not overlapping the short window).
 4   disagreement: share of snapshots with the short horizon in its own trailing-year top 10% while the long one is
     in its bottom half ("ignition shape"), and the reverse ("cooling shape"); independence would give 5% each.
     Plus the distribution of the short/long vol ratio and how often it reaches 1.5x, 2x, 2.5x, 3x (the B1 k family).
 5   slot-relative 5m: v5 / trailing-60-session median of v5 at the same clock key (hybrid key: London before 12:00,
     New York-equivalent after). Daily-cycle bump of log(slot-rel 5m) - log(slot-rel 2h), the A2 statistic, and each
     London hour's share of the top-10% slot-relative 5m readings against its even share.
     PASS RULE (fixed before running): bump < 0.05 AND every hour 01:00-21:00 within 0.5x-2x of even share.

  python scripts/vol-term-structure/a1b_cross_horizon.py
"""
import numpy as np
import pandas as pd

from common import DATA, INSTRUMENTS, NMIN, TABLES, WINDOW_START, london_minutes_to_key, rolling_sum, save_json

HZ = {"5m": 5, "30m": 30, "2h": 120, "1d": NMIN, "1w": 5 * NMIN, "2w": 10 * NMIN, "4w": 20 * NMIN}
SNAP = np.arange(420, 1291, 30)          # 07:00 .. 21:30 London
DAYEND = NMIN - 1
PAIRS_INTRA = [("5m", "2h"), ("30m", "1d"), ("2h", "1w")]
PAIRS_DAY = [("1d", "4w"), ("1d", "2w"), ("1w", "4w")]
YEAR = 252
SLOT_N, SLOT_MIN = 60, 20


def vol_all(x2):
    flat = x2.ravel()
    return {h: np.sqrt(np.maximum(rolling_sum(flat, k) / k, 0)).reshape(x2.shape) for h, k in HZ.items()}


def slot_relative(v, keys, n=SLOT_N):
    """v: (S, B) values sampled on a 5-min grid; keys: (S, B) clock keys. Divide by the trailing median of the
    previous n sessions' values at the same key (needs >= SLOT_MIN of them; else NaN). Point-in-time."""
    out = np.full_like(v, np.nan)
    S, B = v.shape
    df = pd.DataFrame({"s": np.repeat(np.arange(S), B), "b": np.tile(np.arange(B), S),
                       "k": keys.ravel(), "v": v.ravel()})
    df = df.sort_values(["k", "s"], kind="stable")
    ref = df.groupby("k")["v"].transform(lambda z: z.shift(1).rolling(n, min_periods=SLOT_MIN).median())
    rel = df["v"].to_numpy() / np.where(ref.to_numpy() > 0, ref.to_numpy(), np.nan)
    out[df["s"].to_numpy(), df["b"].to_numpy()] = rel
    return out


def acf_bump(s):
    s = s[np.isfinite(s)]
    s = s - s.mean()
    L = NMIN // 5
    den = (s * s).mean()
    a = {lag: float((s[:-lag] * s[lag:]).mean() / den) for lag in (L // 2, L, (3 * L) // 2)}
    return float(a[L] - 0.5 * (a[L // 2] + a[(3 * L) // 2])), a


def trailing_pct(x, valid):
    """x: (S, J) snapshot values. Percentile of each value within the pooled values of the previous YEAR valid
    sessions (all J snapshots). NaN until a full year is available."""
    S = x.shape[0]
    out = np.full(x.shape, np.nan)
    idx = np.where(valid)[0]
    for p, i in enumerate(idx):
        if p < YEAR:
            continue
        pool = x[idx[p - YEAR:p]].ravel()
        pool = np.sort(pool[np.isfinite(pool)])
        if len(pool) < 100:
            continue
        xi = x[i]
        ok = np.isfinite(xi)
        out[i, ok] = np.searchsorted(pool, xi[ok], side="right") / len(pool)
    return out


def corr_matrix(d, names, sel):
    M = np.column_stack([np.log(d[n][sel].ravel()) for n in names])
    ok = np.all(np.isfinite(M), axis=1)
    C = np.corrcoef(M[ok].T)
    return {"names": names, "n": int(ok.sum()), "corr": np.round(C, 3).tolist()}


def qstats(v):
    v = v[np.isfinite(v) & (v > 0)]
    if len(v) < 30:
        return None
    p = np.percentile(v, [10, 50, 90, 99])
    return {"n": int(len(v)), "p10": p[0], "median": p[1], "p90": p[2], "p99": p[3], "p90_p10": p[2] / p[0],
            "p99_p50": p[3] / p[1]}


def run(name):
    g = np.load(DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    z = np.load(DATA / f"a2_rtilde_{name}_run3.npz", allow_pickle=True)
    gd = [str(x) for x in g["dates"]]
    zd = [str(x) for x in z["dates"]]
    pos = {d: i for i, d in enumerate(gd)}
    gi = np.array([pos[d] for d in zd])
    r = np.nan_to_num(g["r"][gi])
    cov = g["present"][gi].mean(1)
    rt = np.nan_to_num(z["rt"])
    dates = pd.DatetimeIndex(pd.to_datetime(zd))
    valid = (dates >= WINDOW_START) & (dates <= pd.Timestamp("2026-08-20")) & (cov >= 0.5)
    S = len(zd)

    raw, adj = vol_all(r ** 2), vol_all(rt ** 2)
    # 5-minute sampling grid for slot-relative series
    B5 = np.arange(0, NMIN, 5)
    off = london_minutes_to_key(dates)
    keys = np.where(B5[None, :] >= 720, B5[None, :] + off[:, None], B5[None, :])
    rel = {h: slot_relative(raw[h][:, B5], keys) for h in ("5m", "30m", "2h")}

    # ---- step 5: slot-relative 5m check
    floor = np.nanpercentile(rel["2h"][valid][rel["2h"][valid] > 0], 0.1)
    s = np.log(np.maximum(rel["5m"], floor)) - np.log(np.maximum(rel["2h"], floor))
    bump, acfs = acf_bump(s[valid].ravel())
    braw, _ = acf_bump((np.log(np.maximum(raw["5m"][:, B5], 1e-12)) - np.log(np.maximum(raw["2h"][:, B5], 1e-12)))[valid].ravel())
    v5 = rel["5m"][valid]
    thr = np.nanpercentile(v5, 90)
    hours = np.repeat((B5 // 60)[None, :], v5.shape[0], 0)
    ok = np.isfinite(v5)
    top = ok & (v5 >= thr)
    hour_ratio = {}
    for hh in range(1, 22):
        m = ok & (hours == hh)
        hour_ratio[f"{hh:02d}"] = float((top & m).sum() / top.sum() / (m.sum() / ok.sum()))
    hr = np.array(list(hour_ratio.values()))
    step5 = {"bump_slot_relative": bump, "acf": acfs, "bump_raw_same_stat": braw, "top10_threshold": float(thr),
             "hour_share_ratio": hour_ratio, "hour_ratio_min": float(hr.min()), "hour_ratio_max": float(hr.max()),
             "pass_bump": bump < 0.05, "pass_hours": bool((hr >= 0.5).all() and (hr <= 2).all())}
    step5["pass"] = bool(step5["pass_bump"] and step5["pass_hours"])

    # ---- snapshots
    snap_raw = {h: raw[h][:, SNAP] for h in HZ}
    snap_adj = {h: adj[h][:, SNAP] for h in HZ}
    sb = SNAP // 5
    snap_rel = {h: rel[h][:, sb] for h in rel}
    mixed = {"5m": snap_rel["5m"], "30m": snap_rel["30m"], "2h": snap_rel["2h"],
             **{h: snap_adj[h] for h in ("1d", "1w", "2w", "4w")}}
    hn = list(HZ)
    corr = {"intraday_raw": corr_matrix(snap_raw, hn, valid), "intraday_adjusted": corr_matrix(snap_adj, hn, valid),
            "intraday_slotrel_short": corr_matrix(mixed, hn, valid),
            "dayend_adjusted": corr_matrix({h: adj[h][:, [DAYEND]] for h in ("1d", "1w", "2w", "4w")},
                                           ["1d", "1w", "2w", "4w"], valid)}

    def nonoverlap(var_a, var_b, a, b):
        """corr(log vol_a, log vol over the part of window b that is NOT in window a)."""
        ka, kb = HZ[a], HZ[b]
        va2, vb2 = var_a ** 2 * ka, var_b ** 2 * kb
        rest = np.sqrt(np.maximum(vb2 - va2, 0) / (kb - ka))
        x, y = np.log(var_a[valid].ravel()), np.log(rest[valid].ravel())
        o = np.isfinite(x) & np.isfinite(y)
        return float(np.corrcoef(x[o], y[o])[0, 1])

    overlap = {}
    for a, b in PAIRS_INTRA:
        overlap[f"{a}/{b}"] = {"overlapping": corr["intraday_adjusted"]["corr"][hn.index(a)][hn.index(b)],
                               "non_overlapping": nonoverlap(snap_adj[a], snap_adj[b], a, b)}
    for a, b in PAIRS_DAY:
        overlap[f"{a}/{b}"] = {"overlapping": float(np.corrcoef(np.log(adj[a][valid, DAYEND]), np.log(adj[b][valid, DAYEND]))[0, 1]),
                               "non_overlapping": nonoverlap(adj[a][:, [DAYEND]], adj[b][:, [DAYEND]], a, b)}

    # ---- step 3: short given long (4w at the previous session's end, trailing-year quintile)
    l4 = np.log(adj["4w"][:, DAYEND])[:, None]
    p4 = trailing_pct(l4, valid)[:, 0]
    p4_prev = np.full(S, np.nan)
    p4_prev[1:] = p4[:-1]
    qn = np.floor(np.clip(p4_prev, 0, 0.99999) * 5)
    sgl = {}
    for q in range(5):
        m = valid & (qn == q)
        s30 = qstats(1e4 * snap_adj["30m"][m].ravel())
        s30rel = qstats(snap_rel["30m"][m].ravel())
        s1d = qstats(100 * np.sqrt(NMIN) * raw["1d"][m, DAYEND])
        sgl[f"Q{q + 1}"] = {"sessions": int(m.sum()), "vol30_adjusted_bp_per_min": s30, "vol30_slot_relative": s30rel,
                            "vol1d_raw_pct": s1d}
    q1, q5 = sgl["Q1"], sgl["Q5"]
    sgl["summary"] = {k: {"median_Q5_over_Q1": q5[k]["median"] / q1[k]["median"],
                          "width_Q1": q1[k]["p90_p10"], "width_Q5": q5[k]["p90_p10"],
                          "tail_Q1": q1[k]["p99_p50"], "tail_Q5": q5[k]["p99_p50"]}
                      for k in ("vol30_adjusted_bp_per_min", "vol30_slot_relative", "vol1d_raw_pct")}

    # ---- step 4: disagreement
    pct = {}
    for h in ("30m", "2h", "1d", "1w"):
        pct[h] = trailing_pct(np.log(snap_adj[h]), valid)
    pct["5m"] = trailing_pct(np.log(snap_rel["5m"]), valid)
    dis = {}

    def shares(ps, pl, ratio):
        o = np.isfinite(ps) & np.isfinite(pl)
        rr = ratio[np.isfinite(ratio) & (ratio > 0)]
        return {"n": int(o.sum()),
                "ignition_shape": float(((ps >= 0.9) & (pl <= 0.5))[o].mean()),
                "cooling_shape": float(((pl >= 0.9) & (ps <= 0.5))[o].mean()),
                "both_top10": float(((ps >= 0.9) & (pl >= 0.9))[o].mean()),
                "ratio_quantiles": dict(zip(["p50", "p75", "p90", "p95", "p99"], np.percentile(rr, [50, 75, 90, 95, 99]).tolist())),
                "share_ratio_ge": {str(k): float((rr >= k).mean()) for k in (1.5, 2.0, 2.5, 3.0)}}

    for a, b in PAIRS_INTRA:
        va = snap_rel["5m"] if a == "5m" else snap_adj[a]
        # ratio in vol units; for the slot-relative 5m, against slot-relative 2h so both are clock-free
        vb = snap_rel["2h"] if a == "5m" else snap_adj[b]
        sel = valid[:, None] & np.ones_like(va, bool)
        dis[f"{a}/{b}"] = shares(pct[a][sel], pct[b][sel] if b in pct else np.nan, (va / vb)[sel])
    # day-end pairs
    d1, d4 = np.log(adj["1d"][:, [DAYEND]]), np.log(adj["4w"][:, [DAYEND]])
    p1d, p4d = trailing_pct(d1, valid), trailing_pct(d4, valid)
    sel = valid[:, None]
    dis["1d/4w"] = shares(p1d[sel], p4d[sel], (adj["1d"][:, [DAYEND]] / adj["4w"][:, [DAYEND]])[sel])

    res = {"instrument": name, "label": "exploratory, not pre-registered; same-moment description, no forward outcome",
           "sessions": int(valid.sum()), "snapshots_london": [int(x) for x in SNAP],
           "step5_slot_relative_5m": step5, "correlation": corr, "overlap_check": overlap,
           "short_given_long": sgl, "disagreement": dis}
    save_json(res, TABLES / f"a1b_cross_horizon_{name}.json")
    print(f"[A1b] {name}: step5 bump {bump:.3f} (raw {braw:.3f}) hours {hr.min():.2f}-{hr.max():.2f} pass={step5['pass']}")
    for k, v in overlap.items():
        print(f"   {k}: corr {v['overlapping']:.2f}, non-overlap {v['non_overlapping']:.2f}")
    for k, v in dis.items():
        print(f"   {k}: ignition {v['ignition_shape']:.3f} cooling {v['cooling_shape']:.3f} ratio p95 {v['ratio_quantiles']['p95']:.2f} >=2x {v['share_ratio_ge']['2.0']:.3f}")
    print("   short|long:", {k: round(v["median_Q5_over_Q1"], 2) for k, v in sgl["summary"].items()},
          {k: (round(v["width_Q1"], 2), round(v["width_Q5"], 2)) for k, v in sgl["summary"].items()})


if __name__ == "__main__":
    import sys
    for n in (sys.argv[1:] or INSTRUMENTS):
        run(n)
