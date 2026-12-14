"""C1: vol state map + first outcomes, rolling walk-forward calibration. Brief: book section 14 (owner go 2026-11-30).
Market finding. Exploratory calibration, not a final verdict (a final confirmation is a separate pre-registered step).

State (point-in-time, from the A3 store + raw grid), read at every 30-minute checkpoint 07:00-20:00 London and at the
first midnight-open retouch of each session. Every feature uses data up to the minute BEFORE the checkpoint/retouch.
Layers (each model adds one to the previous; the layer's lift is what that layer adds):
  base   : forecast alone + time of day (hour dummies, log forecast sigma, range so far / forecast H-L p50,
           distance from open / forecast median line, signed)
  +dist  : vol distribution: level percentile per timeframe (5m same-slot, 30m, 2h, 1d, 1w, 2w, 4w) and the four
           short-vs-long gap percentiles
  +speed : speed percentile (vs its own timeframe's history) per timeframe and per gap, lags 0.5 / 1 / 2 x h (span 5)
  +accel : acceleration percentile, same set
  +open  : position against the midnight open in short-vol units (distance / trailing 30-min raw vol)
Outcomes (from the minute after the checkpoint):
  O1 continue / revert / neither: barriers +-0.5 x that side's forecast median line (O-H / O-L p50) around the last
     price, oriented by the side of the open price is on; further-from-open first = continue; neither within 4 hours
     (cut at 22:00). A minute touching both counts as neither.
  O2 vol expansion: next 2h raw realised variance >= 1.5 x the forecast-implied variance for that slot (forecast daily
     variance x the slot's average share of daily variance over the previous 252 sessions).
  O3 day vs forecast: final 00:00-22:00 H-L below p50 / p50-p75 / p75-p90 / above p90 of the forecast H-L lines.
  O4 retouch (first per session): price first trades >= halfway from the open to that side's median line, then a LATER
     minute trades the open. Entry at the open in the breakaway direction, stop 0.1 forecast-sigma beyond the open,
     target the 75th line (O-H/O-L p75) in the breakaway direction, else marked at 22:00. Label: target first (hold).
     Two fill bounds: optimistic (stop checked from the next minute) and pessimistic (the retouch minute's own extreme
     can stop it). O4b: the open still holding 2 hours after the retouch (stop not hit), same two bounds.
Walk-forward: calibrate on the trailing 3 years, score on the next 6 months, step 6 months; test blocks 2020-10 ->
2026-08-20 (lockbox untouched). Regularisation chosen inside the calibration window (last 6 months as validation).
Score: log-loss improvement over base (%), per block, pooled, 2025-26 pooled; session-bootstrap 95% interval.

  python scripts/vol-term-structure/c1_calibration.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")   # one BLAS thread: oversubscription made each fit ~40x slower
import sys
import time
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

import a3_state_vars as A3
from common import DATA_END, DATA, NMIN, ROOT, TABLES, save_json

warnings.filterwarnings("ignore")
# inputs (gitignored arrays, forecast history) can live in another checkout of the repo: VTS_INPUT_ROOT=<repo root>
IN_ROOT = Path(os.environ.get("VTS_INPUT_ROOT", ROOT))
DATA = IN_ROOT / "analysis" / "output" / "vol-term-structure-surface" / "data"
SMOKE = os.environ.get("C1_SMOKE") == "1"
STEP, PER = 5, NMIN // 5
CP_MIN = np.arange(420, 1201, 30)                   # 07:00 ... 20:00 London
HZL = {"30m": 30, "2h": 120, "1d": NMIN, "1w": 5 * NMIN, "4w": 20 * NMIN}
LAGS = (0.5, 1.0, 2.0)
SPAN = 5
HORIZON_O1 = 240
COST = {"EURUSD": 0.008, "GBPUSD": 0.010, "GOLD": 0.020, "NQ": 0.008}   # % round trip
FIRST_TEST = pd.Timestamp("2020-10-01")
LAST = DATA_END
CAL_YEARS = 3
CS = (0.001, 0.01, 0.1, 1.0)
LAYERS = ["base", "dist", "speed", "accel", "open"]
RNG = np.random.default_rng(20261130)
LOG = None


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def b_of(m):
    """5-min mark index whose window ends at or before minute m-1."""
    return (m - 5) // 5


# ---------------------------------------------------------------- features
def features(name):
    z = np.load(DATA / f"a3_canon_{name}.npz", allow_pickle=True)
    dates = pd.DatetimeIndex(pd.to_datetime([str(x) for x in z["dates"]]))
    S = len(dates)
    valid = z["valid"]
    g = np.load(DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    pos = {str(d): i for i, d in enumerate(g["dates"])}
    gi = np.array([pos[str(d.date())] for d in dates])
    r = np.nan_to_num(g["r"][gi])
    present = g["present"][gi]
    hi, lo, cl = g["high"][gi], g["low"][gi], g["close"][gi]
    F = {}
    pct = lambda x: A3.trailing_pct(x.astype(np.float64), valid)
    for h in ("30m", "2h", "1d", "1w", "2w", "4w"):
        F[f"L|{h}"] = z[f"L_{h}"].astype(np.float64)
    rel5 = A3.slot_rel((r ** 2).ravel(), S, dates, 5)
    F["L|5m"] = pct(np.log(np.maximum(rel5, 1e-300)))
    del rel5
    pairs = ["5m-2h", "30m-1d", "2h-1w", "1d-4w"]
    for p in pairs:
        F[f"G|{p}"] = z[f"pS_{p}"].astype(np.float64)
    short = {"5m-2h": 5, "30m-1d": 30, "2h-1w": 120, "1d-4w": NMIN}
    t0 = time.time()
    for lm in LAGS:
        for h, hm in HZL.items():
            V, Ac, _ = A3.speed_acc(z[f"y_{h}"].astype(np.float64), hm, lm, SPAN)
            F[f"V|{h}|{lm}"], F[f"A|{h}|{lm}"] = pct(V), pct(Ac)
        for p in pairs:
            V, Ac, _ = A3.speed_acc(z[f"S_{p}"].astype(np.float64), short[p], lm, SPAN)
            F[f"VG|{p}|{lm}"], F[f"AG|{p}|{lm}"] = pct(V), pct(Ac)
    log(f"  {name}: speed/accel percentiles {time.time() - t0:.0f}s")
    sv30 = np.sqrt(A3.nan_rolling_mean((r ** 2).ravel(), 30) * 30)            # trailing 30-min raw vol, per minute
    return dict(dates=dates, valid=valid, r=r, present=present, hi=hi, lo=lo, cl=cl, F=F, sv30=sv30.reshape(S, NMIN))


def forecast(name, dates):
    f = pd.read_csv(IN_ROOT / "analysis" / "output" / "forecast_history" / f"{name}.csv",
                    usecols=["date", "open", "pit_sig_daily", "pit_oh_p50", "pit_ol_p50", "pit_oh_p75", "pit_ol_p75",
                             "pit_hl_p50", "pit_hl_p75", "pit_hl_p90", "oos"])
    f["date"] = pd.to_datetime(f["date"])
    return f.set_index("date").reindex(dates)


FAM = {"dist": lambda k: k.startswith("L|") or k.startswith("G|"),
       "speed": lambda k: k.startswith("V|") or k.startswith("VG|"),
       "accel": lambda k: k.startswith("A|") or k.startswith("AG|")}


# ---------------------------------------------------------------- outcomes + rows
def build_rows(name, X, fc):
    S = len(X["dates"])
    hi, lo, cl, r = X["hi"], X["lo"], X["cl"], X["r"]
    op = fc["open"].to_numpy()
    sig = fc["pit_sig_daily"].to_numpy() / 100
    up50, dn50 = fc["pit_oh_p50"].to_numpy() / 100, fc["pit_ol_p50"].to_numpy() / 100
    up75, dn75 = fc["pit_oh_p75"].to_numpy() / 100, fc["pit_ol_p75"].to_numpy() / 100
    hl = fc[["pit_hl_p50", "pit_hl_p75", "pit_hl_p90"]].to_numpy() / 100
    # slot share of daily variance (2h windows starting at each checkpoint), trailing 252 sessions, causal
    r2 = r ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    nxt2h = np.stack([cps[:, min(m + 120, NMIN)] - cps[:, m] for m in CP_MIN], 1)      # minutes m .. m+119
    share = nxt2h / np.where(day > 0, day, np.nan)[:, None]
    ok_s = X["valid"] & (X["present"].mean(1) >= 0.5)
    sh = pd.DataFrame(np.where(ok_s[:, None], share, np.nan)).shift(1).rolling(252, min_periods=120).mean().to_numpy()
    hmax = np.fmax.accumulate(np.where(np.isnan(hi), -np.inf, hi), 1)
    lmin = np.fmin.accumulate(np.where(np.isnan(lo), np.inf, lo), 1)
    clf = pd.DataFrame(cl).ffill(axis=1).to_numpy()
    dayH, dayL = hmax[:, -1], lmin[:, -1]
    rows, ev = [], []
    for s in range(S):
        if not (X["valid"][s] and np.isfinite(op[s]) and np.isfinite(sig[s]) and np.isfinite(up50[s])):
            continue
        o = op[s]
        dayr = (dayH[s] - dayL[s]) / o
        o3 = int(np.searchsorted(hl[s], dayr, side="right")) if np.all(np.isfinite(hl[s])) else -1
        for j, m in enumerate(CP_MIN):
            p0 = clf[s, m - 1]
            if not np.isfinite(p0) or p0 == o:
                continue
            side = 1 if p0 > o else -1
            B = 0.5 * (up50[s] if side > 0 else dn50[s]) * o
            end = min(m + HORIZON_O1, NMIN)
            H, Lw = hi[s, m:end], lo[s, m:end]
            if side > 0:
                cont, rev = H >= p0 + B, Lw <= p0 - B
            else:
                cont, rev = Lw <= p0 - B, H >= p0 + B
            ic = np.argmax(cont) if cont.any() else 10 ** 6
            ir = np.argmax(rev) if rev.any() else 10 ** 6
            o1 = 2 if ic == ir else (0 if ic < ir else 1)          # 0 continue, 1 revert, 2 neither/both
            imp = sig[s] ** 2 * sh[s, j]
            o2 = int(nxt2h[s, j] >= 1.5 * imp) if np.isfinite(imp) and imp > 0 and m + 120 <= NMIN else -1
            rng_sf = (hmax[s, m - 1] - lmin[s, m - 1]) / o
            rows.append((s, j, m, b_of(m), side, o1, o2, o3, np.log(sig[s]), rng_sf / hl[s, 0],
                         (p0 - o) / ((up50[s] if side > 0 else dn50[s]) * o),
                         np.log(p0 / o) / X["sv30"][s, m - 1] if X["sv30"][s, m - 1] > 0 else np.nan))
        # O4: first retouch of the session
        uthr, dthr = o * (1 + 0.5 * up50[s]), o * (1 - 0.5 * dn50[s])
        away_u = np.where(hi[s] >= uthr)[0]
        away_d = np.where(lo[s] <= dthr)[0]
        fa_u = away_u[0] if len(away_u) else 10 ** 6
        fa_d = away_d[0] if len(away_d) else 10 ** 6
        if min(fa_u, fa_d) >= 1200 or fa_u == fa_d:
            continue
        sd, fa = (1, fa_u) if fa_u < fa_d else (-1, fa_d)
        later = np.arange(fa + 1, 1201)
        touch = (lo[s, later] <= o) if sd > 0 else (hi[s, later] >= o)
        touch &= np.isfinite(hi[s, later])
        if not touch.any():
            continue
        mt = later[np.argmax(touch)]
        if b_of(mt) < 0:
            continue
        far = ((hmax[s, mt - 1] - o) if sd > 0 else (o - lmin[s, mt - 1])) / ((up50[s] if sd > 0 else dn50[s]) * o)
        stop = o - sd * 0.1 * sig[s] * o
        tgt = o + sd * (up75[s] if sd > 0 else dn75[s]) * o
        res = {}
        for bound, start in (("opt", mt + 1), ("pes", mt)):
            H, Lw = hi[s, start:], lo[s, start:]
            st = (Lw <= stop) if sd > 0 else (H >= stop)
            tg = (H >= tgt) if sd > 0 else (Lw <= tgt)
            if bound == "pes":
                tg[0] = False                                         # the retouch minute can stop, not target
            ist = np.argmax(st) if st.any() else 10 ** 6
            itg = np.argmax(tg) if tg.any() else 10 ** 6
            risk = abs(o - stop)
            if itg < ist:
                lab, R = 1, abs(tgt - o) / risk
            elif ist < 10 ** 6:
                lab, R = 0, -1.0
            else:
                lab, R = 0, sd * (clf[s, -1] - o) / risk
            R -= COST.get(name, np.nan) / 100 * o / risk   # no cost on file (section 48/50 markets): trade R is NaN, outcome rows unaffected
            surv = int(not st[:120].any())                           # open still holding 2 hours later
            res[bound] = (lab, R, surv)
        reach75 = bool(((hi[s, mt:] >= o * (1 + up75[s])) if sd > 0 else (lo[s, mt:] <= o * (1 - dn75[s]))).any())
        ev.append((s, mt, b_of(mt), sd, res["opt"][0], res["opt"][1], res["pes"][0], res["pes"][1], res["opt"][2], res["pes"][2], reach75,
                   np.log(sig[s]), ((hmax[s, mt - 1] - lmin[s, mt - 1]) / o) / hl[s, 0], far,
                   far * (up50[s] if sd > 0 else dn50[s]) * o / o / (X["sv30"][s, mt - 1] or np.nan)))
    R = pd.DataFrame(rows, columns=["s", "j", "m", "b", "side", "o1", "o2", "o3", "lsig", "rng", "dist_line", "dist_vol"])
    E = pd.DataFrame(ev, columns=["s", "m", "b", "side", "hold_opt", "R_opt", "hold_pes", "R_pes", "surv2h_opt", "surv2h_pes", "reach75",
                                  "lsig", "rng", "far_line", "far_vol"])
    return R, E


def attach(X, df):
    F = X["F"]
    idx = df["s"].to_numpy() * PER + df["b"].to_numpy()
    side = df["side"].to_numpy()
    for k, v in F.items():
        x = v[idx]
        if k.startswith(("V|", "VG|", "A|", "AG|")):
            pass
        df[k] = x
    df["date"] = X["dates"][df["s"].to_numpy()]
    df["side_f"] = side
    return df


# ---------------------------------------------------------------- walk-forward
def cols_for(layer, df, kind):
    base = ["lsig", "rng"] + (["dist_line", "side_f"] if kind == "cp" else ["far_line", "side_f"])
    hours = [c for c in df.columns if c.startswith("hr_")]
    out = base + hours
    order = LAYERS[1:LAYERS.index(layer) + 1] if layer != "base" else []
    for L in order:
        if L == "open":
            out += ["dist_vol"] if kind == "cp" else ["far_vol"]
        else:
            fk = [c for c in df.columns if FAM[L](c) and not c.endswith("*s")]
            out += fk
            # direction-aware copies: speed/accel/level x side, so "vol rising while price is up" can differ from down
            out += [c + "*s" for c in fk]
    return out


def add_side_terms(df):
    for c in [c for c in df.columns if any(FAM[L](c) for L in FAM)]:
        df[c + "*s"] = (df[c] - 0.5) * df["side_f"]
    return df


BASE_W = 10.0   # base (forecast + time of day) columns scaled x10 after standardising: their L2 penalty is 100x
                # weaker, so regularisation shrinks the added layer, not the forecast, and a layer is judged on what it adds


def fit_pred(Xtr, ytr, Xte, C, K, nb=0):
    sc = StandardScaler().fit(Xtr)
    w = np.ones(Xtr.shape[1])
    w[:nb] = BASE_W
    m = LogisticRegression(C=C, max_iter=2000)
    m.fit(sc.transform(Xtr) * w, ytr)
    P = np.zeros((len(Xte), K))
    P[:, m.classes_] = m.predict_proba(sc.transform(Xte) * w)
    return np.clip(P, 1e-6, 1)


def ll_rows(P, y):
    return -np.log(P[np.arange(len(y)), y])


def blocks():
    out, t = [], FIRST_TEST
    while t <= LAST and not (SMOKE and len(out) >= 2):
        out.append((t - pd.DateOffset(years=CAL_YEARS), t, min(t + pd.DateOffset(months=6), LAST + pd.Timedelta(days=1))))
        t = t + pd.DateOffset(months=6)
    return out


def walk(df, ycol, K, kind):
    df = df[df[ycol] >= 0].copy()
    df = df.dropna(subset=cols_for("open", df, kind))
    per_block, rows = [], []
    for c0, t0, t1 in blocks():
        cal = df[(df.date >= c0) & (df.date < t0)]
        te = df[(df.date >= t0) & (df.date < t1)]
        if len(te) < 30 or len(cal) < 200 or cal[ycol].nunique() < K:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr_in, va = cal[cal.date < v0], cal[cal.date >= v0]
        pr = {"s": te["s"].to_numpy(), "date": te["date"].to_numpy(), "y": te[ycol].to_numpy()}
        info = {"test_from": str(t0.date()), "test_to": str((t1 - pd.Timedelta(days=1)).date()), "n_test": len(te),
                "n_cal": len(cal), "cal_from": str(max(c0, cal.date.min()).date())}
        for L in LAYERS:
            cols = cols_for(L, df, kind)
            nb = len(cols_for("base", df, kind))
            best = 0.1 if SMOKE else min(CS, key=lambda C: ll_rows(fit_pred(tr_in[cols].to_numpy(), tr_in[ycol].to_numpy(),
                                                          va[cols].to_numpy(), C, K, nb), va[ycol].to_numpy()).mean())
            P = fit_pred(cal[cols].to_numpy(), cal[ycol].to_numpy(), te[cols].to_numpy(), best, K, nb)
            pr[L] = ll_rows(P, te[ycol].to_numpy())
            pr["P_" + L] = P
            info["C_" + L] = best
        for L in LAYERS[1:]:
            info["lift_" + L] = float(100 * (1 - pr[L].mean() / pr["base"].mean()))
            prev = LAYERS[LAYERS.index(L) - 1]
            info["adds_" + L] = float(100 * (1 - pr[L].mean() / pr[prev].mean()))
        per_block.append(info)
        rows.append(pr)
    return per_block, rows


def pooled(rows, sel=None):
    """pooled lift vs base and per-layer add, with a session bootstrap."""
    cat = {k: np.concatenate([r[k] for r in rows]) for k in ["s", "date"] + LAYERS}
    m = np.ones(len(cat["s"]), bool) if sel is None else sel(cat["date"])
    if m.sum() < 30:
        return None
    sess = pd.Series(cat["date"][m]).astype(str).to_numpy()
    u, inv = np.unique(sess, return_inverse=True)
    out = {"n": int(m.sum()), "sessions": len(u)}
    sums = {L: np.bincount(inv, cat[L][m], len(u)) for L in LAYERS}
    cnt = np.bincount(inv, minlength=len(u))
    B = RNG.integers(0, len(u), (1000, len(u)))
    for L in LAYERS[1:]:
        prev = LAYERS[LAYERS.index(L) - 1]
        for tag, ref in (("lift", "base"), ("adds", prev)):
            pt = 100 * (1 - sums[L].sum() / sums[ref].sum())
            bs = 100 * (1 - sums[L][B].sum(1) / sums[ref][B].sum(1))
            out[f"{tag}_{L}"] = [round(pt, 3), round(float(np.percentile(bs, 2.5)), 3), round(float(np.percentile(bs, 97.5)), 3)]
    return out


def calib(rows, L, K):
    y = np.concatenate([r["y"] for r in rows])
    P = np.concatenate([r["P_" + L] for r in rows])
    out = []
    for k in range(K):
        q = pd.qcut(P[:, k], 5, duplicates="drop")
        t = pd.DataFrame({"p": P[:, k], "hit": (y == k).astype(float), "q": q}).groupby("q", observed=True).mean()
        out.append([[round(a, 3), round(b, 3)] for a, b in zip(t["p"], t["hit"])])
    return out


def state_map(R):
    """Plain-words map on the test period rows: short gap (30m vs 1d) percentile x its speed, O1 shares."""
    d = R[(R.date >= FIRST_TEST) & (R.o1 >= 0)].copy()
    d["gap"] = pd.cut(d["G|30m-1d"], [-0.01, 0.2, 0.8, 1.01], labels=["gap low", "gap normal", "gap high"])
    d["gspd"] = np.where(d["VG|30m-1d|1.0"] >= 0.8, "widening fast", np.where(d["VG|30m-1d|1.0"] <= 0.2, "narrowing fast", "steady"))
    t = d.groupby(["gap", "gspd"], observed=True)["o1"].agg(
        n="size", cont=lambda x: (x == 0).mean(), rev=lambda x: (x == 1).mean(), neither=lambda x: (x == 2).mean())
    allr = {"n": len(d), "cont": float((d.o1 == 0).mean()), "rev": float((d.o1 == 1).mean()), "neither": float((d.o1 == 2).mean())}
    exp = d.groupby(["gap", "gspd"], observed=True)["o2"].apply(lambda x: float((x[x >= 0] == 1).mean()))
    return {"all": allr, "cells": [{"gap": a, "speed": b, **{k: float(v) for k, v in row.items()}, "expansion_next2h": float(exp.loc[(a, b)])}
                                   for (a, b), row in t.iterrows()],
            "expansion_all": float((d.o2[d.o2 >= 0] == 1).mean())}


def run(name):
    t0 = time.time()
    X = features(name)
    fc = forecast(name, X["dates"])
    R, E = build_rows(name, X, fc)
    log(f"  {name}: {len(R)} checkpoint rows, {len(E)} retouch events, {time.time() - t0:.0f}s")
    R, E = attach(X, R), attach(X, E)
    for D in (R, E):
        hr = (D["m"] // 60).clip(1, 19)
        for h in sorted(hr.unique())[1:]:
            D[f"hr_{h}"] = (hr == h).astype(float)
        add_side_terms(D)
    del X
    recent = lambda d: d >= np.datetime64("2025-01-01")
    out = {"instrument": name, "label": "C1 calibration (exploratory walk-forward), market finding", "outcomes": {},
           "forecast_oos_from": "2020-08-24", "first_test": str(FIRST_TEST.date())}
    specs = [("O1_continue_revert", R, "o1", 3, "cp"), ("O2_vol_expansion", R, "o2", 2, "cp"),
             ("O3_day_vs_forecast", R, "o3", 4, "cp"), ("O4_retouch_hold_opt", E, "hold_opt", 2, "ev"),
             ("O4_retouch_hold_pes", E, "hold_pes", 2, "ev"), ("O4b_retouch_open_holds_2h_opt", E, "surv2h_opt", 2, "ev"),
             ("O4b_retouch_open_holds_2h_pes", E, "surv2h_pes", 2, "ev")]
    for key, D, y, K, kind in specs:
        tb = time.time()
        pb, rows = walk(D, y, K, kind)
        if not rows:
            out["outcomes"][key] = {"skipped": "too few rows"}
            continue
        out["outcomes"][key] = {"blocks": pb, "pooled": pooled(rows), "pooled_2025_26": pooled(rows, recent),
                                "base_rate": [float((np.concatenate([r["y"] for r in rows]) == k).mean()) for k in range(K)],
                                "calibration_full": calib(rows, "open", K), "calibration_base": calib(rows, "base", K)}
        p = out["outcomes"][key]["pooled"]
        log(f"  {name} {key}: blocks {len(pb)}  lift dist/speed/accel/open = " +
            " / ".join(f"{p['lift_' + L][0]:+.2f}" for L in LAYERS[1:]) + f"  ({time.time() - tb:.0f}s)")
    # retouch description (test period)
    e = E[E.date >= FIRST_TEST]
    out["retouch"] = {"n_test": len(e), "sessions_test": int(R[R.date >= FIRST_TEST].s.nunique()),
                      "hold_opt": float(e.hold_opt.mean()), "hold_pes": float(e.hold_pes.mean()),
                      "meanR_opt": float(e.R_opt.mean()), "meanR_pes": float(e.R_pes.mean()),
                      "reach75": float(e.reach75.mean()), "surv2h_opt": float(e.surv2h_opt.mean()), "surv2h_pes": float(e.surv2h_pes.mean()), "median_minute": float(e.m.median()),
                      "by_year": {str(y): {"n": len(g), "hold_opt": float(g.hold_opt.mean()), "hold_pes": float(g.hold_pes.mean()),
                                           "meanR_opt": float(g.R_opt.mean()), "meanR_pes": float(g.R_pes.mean())}
                                  for y, g in e.groupby(e.date.dt.year)}}
    out["state_map"] = state_map(R)
    save_json(out, TABLES / f"c1_calibration_{name}.json")
    log(f"  {name}: done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    LOG = open(DATA / f"c1_{'smoke_' if SMOKE else ''}{'_'.join(names)}.log", "a", encoding="utf-8")
    log(f"C1 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
