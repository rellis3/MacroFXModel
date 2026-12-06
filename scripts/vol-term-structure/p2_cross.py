"""P2d: cross-market lead for pre-positioning (C.OG M7, B4 cross-asset). Brief: book section 31 (owner go 2026-12-06).

Leader vol event at mark m (minutes < m only): the leader's last-30-min realised variance / its own same-slot average over
the previous 252 sessions crosses up through the 90th percentile of that ratio (earlier sessions). Leaders: SPX500, NQ,
USDJPY, GOLD. Followers: the core 4 (not itself). Follower target: a burst onset (as P2) within +15..+60 min, counted only
when the follower is not itself bursting at m (its own 30-min ratio below its 90th percentile) and had no burst in the 60 min
before, so a shared news shock hitting both at once is not counted as a lead. Dummy: same minute, another session, no leader
event, same follower conditions. Precision lift, day bootstrap, halves (2023-10-01).
Pass: a leader passes when it leads >= 2 core followers (interval clear of 0, both halves > 0).

    VTS_LINES=qlike python scripts/vol-term-structure/p2_cross.py
"""
import json
import os

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import b2_lead as B2
import c1_calibration as C1
import u1_levels as U1
from common import MAIN, NMIN, TABLES, build_grid, returns_from_grid

MK = B2.MK
NM = len(MK)
HALF = pd.Timestamp("2023-10-01")
RNG = np.random.default_rng(20261206)
LEAD = ["SPX500", "NQ", "USDJPY", "GOLD"]
CORE = ["EURUSD", "GBPUSD", "GOLD", "NQ"]


def grid(name):
    f = C1.DATA / f"a1_grid_{name}.npz"
    if f.exists():
        g = np.load(f, allow_pickle=True)
        return pd.DatetimeIndex(pd.to_datetime([str(x) for x in g["dates"]])), np.nan_to_num(g["r"]), g["present"]
    df = pd.read_parquet(MAIN / "VolRangeForecaster" / "data" / "m1" / f"{name.lower()}_m1.parquet")
    if isinstance(df.index, pd.DatetimeIndex):
        t = df.index.tz_localize("UTC") if df.index.tz is None else df.index.tz_convert("UTC")
    else:
        tcol = "datetime" if "datetime" in df.columns else "time"
        t = pd.DatetimeIndex(pd.to_datetime(df[tcol], utc=True))
    df.index = t
    g = build_grid(df[["open", "high", "low", "close"]].astype("float64"))
    r, present = returns_from_grid(g)
    return g["dates"], r, present


def burst30(dates, r, present):
    """per (session, mark): the last-30-min variance vs its same-slot trailing mean; and the trailing 90th pct."""
    S = len(dates)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r ** 2], 1), 1)
    v = np.stack([cps[:, m] - cps[:, m - 30] for m in MK], 1)
    ok = present.mean(1) >= 0.5
    v[~ok] = np.nan
    base = pd.DataFrame(v).shift(1).rolling(252, min_periods=120).mean().to_numpy()
    q = v / base
    thr = B2.trailing_q(q, 0.9)
    return q, thr


def follower(name):
    X = C1.features(name)
    fc = U1.lines(name, X["dates"])
    dates, S = X["dates"], len(X["dates"])
    sig = fc["pit_sig_daily"].to_numpy() / 100
    r2 = X["r"] ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    ok = X["valid"] & (X["present"].mean(1) >= 0.5) & np.isfinite(sig) & np.isfinite(fc["open"].to_numpy())
    nx = np.stack([cps[:, m + 60] - cps[:, m] for m in range(0, NMIN - 59, 5)], 1)
    SH = pd.DataFrame(np.where(ok[:, None], nx / np.where(day > 0, day, np.nan)[:, None], np.nan)).shift(1).rolling(252, min_periods=120).mean().to_numpy()
    Z = np.full((S, NM), np.nan)
    for j, m in enumerate(MK):
        if m + 60 <= NMIN:
            Z[:, j] = (cps[:, m + 60] - cps[:, m]) / (sig ** 2 * SH[:, min(m // 5, SH.shape[1] - 1)])
    Z[~ok] = np.nan
    thr = B2.trailing_q(Z, 0.9)
    burst = (Z >= thr[:, None]) & np.isfinite(Z)
    onset = burst.copy()
    for j in range(NM):
        onset[:, j] &= ~burst[:, max(0, j - 12):j].any(1)
    q30, t30 = burst30(dates, X["r"], X["present"])
    quiet = (q30 < t30[:, None]) & np.isfinite(q30)
    for j in range(NM):
        quiet[:, j] &= ~burst[:, max(0, j - 12):j].any(1)
    fut = np.zeros_like(onset)
    for k in range(3, 13):
        fut[:, :NM - k] |= onset[:, k:]
    inT = (dates >= C1.FIRST_TEST) & ok & np.isfinite(thr)
    return dates, fut, quiet & inT[:, None]


if __name__ == "__main__":
    C1.LOG = open(C1.DATA / "p2_cross.log", "a", encoding="utf-8")
    FOL = {n: follower(n) for n in CORE}
    res = {"leaders": {}}
    for L in LEAD:
        dL, rL, pL = grid(L)
        q, t = burst30(dL, rL, pL)
        hit = (q >= t[:, None]) & np.isfinite(q)
        ev = hit & ~np.concatenate([np.zeros((len(dL), 1), bool), hit[:, :-1]], 1)
        evS = pd.DataFrame(ev, index=dL)
        out = {}
        for F_ in CORE:
            if F_ == L:
                continue
            dF, fut, elig = FOL[F_]
            E = evS.reindex(dF).fillna(False).to_numpy().astype(bool)
            Ev = E & elig
            fs, fj = np.where(Ev)
            y = fut[fs, fj].astype(float)
            ps = np.full(len(fs), np.nan)
            pool = {}
            for i, (s, j) in enumerate(zip(fs, fj)):
                if j not in pool:
                    pool[j] = np.where(elig[:, j] & ~E[:, j])[0]
                c = pool[j]
                if len(c):
                    ps[i] = fut[c[RNG.integers(len(c))], j]
            okp = np.isfinite(ps)
            diff = y[okp] - ps[okp]
            dd = dF[fs[okp]]
            ud, inv = np.unique(dd, return_inverse=True)
            sd, cn = np.bincount(inv, diff), np.bincount(inv)
            bs = RNG.integers(0, len(ud), (1000, len(ud)))
            bt = sd[bs].sum(1) / cn[bs].sum(1) * 100
            hh = np.asarray(dd < np.datetime64(HALF))
            o = {"events": int(len(fs)), "follower_burst_pct": round(float(y.mean() * 100), 2), "dummy_pct": round(float(np.nanmean(ps) * 100), 2),
                 "lift_pp": round(float(diff.mean() * 100), 2), "ci": [round(float(np.percentile(bt, 2.5)), 2), round(float(np.percentile(bt, 97.5)), 2)],
                 "halves_pp": [round(float(diff[hh].mean() * 100), 2), round(float(diff[~hh].mean() * 100), 2)]}
            o["pass"] = bool(o["ci"][0] > 0 and min(o["halves_pp"]) > 0)
            out[F_] = o
            C1.log(f"  {L} -> {F_}: {o}")
        res["leaders"][L] = {"followers": out, "pass": sum(v["pass"] for v in out.values()) >= 2}
    (TABLES / "p2_cross.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    C1.log("P2d: " + str({k: v["pass"] for k, v in res["leaders"].items()}))
