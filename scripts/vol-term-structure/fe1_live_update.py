"""FE1: the day's forecast error as a live update to the HL line (C.OG's feedback loop). Brief: book section 30 (owner go
2026-12-05). Market finding, exploratory.

At 10:00 / 12:00 / 14:00 / 16:00 London: ratio = realised variance since 00:00 / (forecast daily variance x trailing-252
average share of daily variance up to that minute). Updated HL p50 = max(range so far, p50 x ratio^beta); beta per checkpoint
= OLS slope through the origin of log(final HL / p50) on log(ratio) over the calibration window (walk-forward, C1 blocks).
Benchmarks: static p50; naive dynamic = max(range so far, p50) (what Proj H/L does). Score: mean squared log error of the
final 00:00-22:00 HL; p50 beyond rate. Pass: beats naive dynamic, day-bootstrap interval clear of 0, both halves (2023-10-01),
on >= 3 of the core 4.

    python scripts/vol-term-structure/fe1_live_update.py
"""
import json
import sys

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import u1_levels as U1
from common import NMIN, TABLES

CPS = (600, 720, 840, 960)
HALF = pd.Timestamp("2023-10-01")
RNG = np.random.default_rng(20261205)


def grid(name):
    z = np.load(C1.DATA / f"a3_canon_{name}.npz", allow_pickle=True)
    dates = pd.DatetimeIndex(pd.to_datetime([str(x) for x in z["dates"]]))
    g = np.load(C1.DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    pos = {str(d): i for i, d in enumerate(g["dates"])}
    gi = np.array([pos[str(d.date())] for d in dates])
    return dates, z["valid"], np.nan_to_num(g["r"][gi]), g["present"][gi], g["high"][gi], g["low"][gi]


def run(name):
    dates, valid, r, present, hi, lo = grid(name)
    fc = U1.lines(name, dates)
    S = len(dates)
    o = fc["open"].to_numpy()
    p50 = fc["pit_hl_p50"].to_numpy()
    sig2 = (fc["pit_sig_daily"].to_numpy() / 100) ** 2
    r2 = r ** 2
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    day = cps[:, -1]
    ok = valid & (present.mean(1) >= 0.5)
    hmax = np.fmax.accumulate(np.where(np.isnan(hi), -np.inf, hi), 1)
    lmin = np.fmin.accumulate(np.where(np.isnan(lo), np.inf, lo), 1)
    final = (hmax[:, -1] - lmin[:, -1]) / o * 100
    good = ok & np.isfinite(o) & np.isfinite(p50) & (p50 > 0) & np.isfinite(sig2) & np.isfinite(final) & (final > 0)
    res = {"instrument": name, "checkpoints": {}}
    for c in CPS:
        share = pd.Series(np.where(ok, cps[:, c] / np.where(day > 0, day, np.nan), np.nan)).shift(1).rolling(252, min_periods=120).mean().to_numpy()
        ratio = cps[:, c] / (sig2 * share)
        rng = (hmax[:, c - 1] - lmin[:, c - 1]) / o * 100
        D = pd.DataFrame({"date": dates, "lr": np.log(np.maximum(ratio, 1e-6)), "y": np.log(final / p50), "p50": p50,
                          "rng": rng, "final": final})
        D = D[good & np.isfinite(D.lr) & np.isfinite(D.rng)]
        rows = []
        for c0, t0, t1 in C1.blocks():
            cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
            if len(cal) < 250 or len(te) == 0:
                continue
            beta = float((cal.lr * cal.y).sum() / (cal.lr ** 2).sum())
            up = np.maximum(te.rng, te.p50 * np.exp(beta * te.lr))
            nv = np.maximum(te.rng, te.p50)
            for d, f_, u, n, s in zip(te.date, te.final, up, nv, te.p50):
                rows.append((d, np.log(f_ / u) ** 2, np.log(f_ / n) ** 2, np.log(f_ / s) ** 2, f_ > u, f_ > n, f_ > s, beta))
        R = pd.DataFrame(rows, columns=["date", "e_up", "e_naive", "e_static", "b_up", "b_naive", "b_static", "beta"])
        diff = (R.e_naive - R.e_up).to_numpy()
        bs = RNG.integers(0, len(R), (2000, len(R)))
        imp = (diff[bs].sum(1) / R.e_naive.to_numpy()[bs].sum(1)) * 100
        h1 = (R.date < HALF).to_numpy()
        half = [round(float(diff[h].sum() / R.e_naive[h].sum() * 100), 2) for h in (h1, ~h1)]
        out = {"days": int(len(R)), "beta_last": round(float(R.beta.iloc[-1]), 3),
               "msle": {"updated": round(float(R.e_up.mean()), 4), "naive": round(float(R.e_naive.mean()), 4), "static": round(float(R.e_static.mean()), 4)},
               "better_than_naive_pct": round(float(diff.sum() / R.e_naive.sum() * 100), 2),
               "ci": [round(float(np.percentile(imp, 2.5)), 2), round(float(np.percentile(imp, 97.5)), 2)], "halves": half,
               "beyond_p50_pct": {"updated": round(float(R.b_up.mean() * 100), 1), "naive": round(float(R.b_naive.mean() * 100), 1),
                                  "static": round(float(R.b_static.mean() * 100), 1)}}
        out["pass"] = bool(out["ci"][0] > 0 and min(half) > 0)
        res["checkpoints"][f"{c // 60:02d}:00"] = out
        print(name, f"{c // 60:02d}:00", out["better_than_naive_pct"], out["ci"], half, "beta", out["beta_last"], out["beyond_p50_pct"], flush=True)
    res["pass_all_checkpoints"] = all(v["pass"] for v in res["checkpoints"].values())
    return res


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    out = {n: run(n) for n in names}
    npass = {cp: sum(out[n]["checkpoints"][cp]["pass"] for n in out) for cp in next(iter(out.values()))["checkpoints"]}
    res = {"rule": "pass at a checkpoint if it beats naive dynamic (CI > 0, both halves) on >= 3 of the core 4",
           "passes_by_checkpoint": npass, "pass": {cp: v >= 3 for cp, v in npass.items()}, "instruments": out}
    (TABLES / "fe1_live_update.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print("FE1:", npass)
