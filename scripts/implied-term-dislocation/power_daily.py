"""implied-term-dislocation, power step (forge/IMPLIED_TERM_DISLOCATION_PREREG.md). No implied feature is read or built.

Daily rows (London sessions) on OANDA SPX500, outcome = session realised variance >= 1.5 x forecast daily variance,
daily strong control, walk-forward as c1_calibration / strong_ctrl. Per family width: placebo draws (persistent random
columns) and planted draws (one column carries a dose of the outcome's surprise vs the control).

    python scripts/implied-term-dislocation/power_daily.py WIDTH      (WIDTH = 3 or 6)
"""
import os
import sys
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import time
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.signal import lfilter
from scipy.stats import rankdata

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "vol-term-structure"))
import b1_resolution as B1  # noqa: E402
import c1_calibration as C1  # noqa: E402
from common import CAL_END, NMIN, WINDOW_START, build_grid, load_m1, returns_from_grid  # noqa: E402

SEED = 20261231
NAME = "SPX500"
OUT = ROOT / "analysis" / "output" / "implied-term-dislocation"
HALF = np.datetime64("2023-10-01")
FIRST_ROW = C1.FIRST_TEST - pd.DateOffset(years=C1.CAL_YEARS)
DOSES = {0.3: 200, 0.6: 50, 1.0: 50, 2.0: 50}
N_PLACEBO = 200


def build():
    g = build_grid(load_m1(NAME))
    r, present = returns_from_grid(g)
    dates = g["dates"]
    ok = present.mean(1) >= 0.5
    fc = C1.forecast(NAME, dates)
    sig2 = (fc["pit_sig_daily"].to_numpy() / 100) ** 2
    rv = (r ** 2).sum(1)
    rel = B1.releases(NAME, dates)
    idx = np.where(ok)[0]                                    # previous sessions = previous good sessions
    rows = []
    for k, s in enumerate(idx):
        d = dates[s]
        if k < 22 or d < FIRST_ROW or d > CAL_END or not np.isfinite(sig2[s]) or sig2[s] <= 0:
            continue
        prev = idx[k - 22:k]
        lr = lambda ss: float(np.log((rv[ss].mean() + 0.05 * sig2[ss].mean()) / sig2[ss].mean()))
        if not np.all(np.isfinite(sig2[prev])):
            continue
        rows.append({"date": d, "y": int(rv[s] >= 1.5 * sig2[s]), "lsig": 0.5 * np.log(sig2[s]),
                     "rv1": lr(prev[-1:]), "rv5": lr(prev[-5:]), "rv22": lr(prev),
                     "rel": float(len(rel[s]) > 0), **{f"wd{w}": float(d.weekday() == w) for w in range(1, 5)}})
    D = pd.DataFrame(rows).reset_index(drop=True)
    return D


def oos(D, base, full):
    nb = len(base)
    ix, ll = [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) == 0 or len(cal) < 200 or cal.y.nunique() < 2:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[full].to_numpy(), tr.y.to_numpy(), va[full].to_numpy(), C, 2, nb),
                                                   va.y.to_numpy()).mean())
        P = C1.fit_pred(cal[full].to_numpy(), cal.y.to_numpy(), te[full].to_numpy(), best, 2, nb)
        ix.append(te.index.to_numpy())
        ll.append(C1.ll_rows(P, te.y.to_numpy()))
    return np.concatenate(ix), np.concatenate(ll)


def score(dates, lf, lb, rng):
    h = dates < HALF
    lift = lambda m: float((1 - lf[m].sum() / lb[m].sum()) * 100)
    bs = rng.integers(0, len(lf), (1000, len(lf)))        # one row per session: session bootstrap = row bootstrap
    r = (1 - lf[bs].sum(1) / lb[bs].sum(1)) * 100
    lo, hi = np.percentile(r, [2.5, 97.5])
    a, h1, h2 = lift(np.ones(len(lf), bool)), lift(h), lift(~h)
    return {"add": a, "lo": float(lo), "hi": float(hi), "h1": h1, "h2": h2, "pass": bool(lo > 0 and h1 > 0 and h2 > 0)}


def ar_unif(n, rng):
    z = lfilter([1.0], [1.0, -0.95], rng.standard_normal(n)) * np.sqrt(1 - 0.95 ** 2)
    return z, (rankdata(z) - 0.5) / n


def main(width):
    OUT.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    rng = np.random.default_rng([SEED, width])
    D = build()
    base = ["lsig", "rv1", "rv5", "rv22", "rel", "wd1", "wd2", "wd3", "wd4"]
    D = D.dropna(subset=base).reset_index(drop=True)
    ixb, lb = oos(D, base, base)
    d_test = D.loc[ixb, "date"].to_numpy()
    y = D.y.to_numpy()
    res = {"study": "implied-term-dislocation", "step": "power (daily)", "seed": SEED, "width": width, "rows": int(len(D)),
           "from": str(D.date.min().date()), "to": str(D.date.max().date()), "test_days": int(len(ixb)),
           "test_halves": [int((d_test < HALF).sum()), int((d_test >= HALF).sum())], "share_yes": round(float(y.mean() * 100), 1),
           "control": base}
    print(f"width {width}: rows {len(D)} test {len(ixb)} yes {res['share_yes']}%  {time.time() - t0:.0f}s", flush=True)
    # dose calibration (one in-sample fit per step, on the control + one planted column)
    p0 = C1.fit_pred(D[base].to_numpy(), y, D[base].to_numpy(), 1.0, 2, len(base))[:, 1]
    u = (y - p0) / (y - p0).std()
    llb_in = C1.ll_rows(np.c_[1 - p0, p0], y).sum()
    eps0, _ = ar_unif(len(D), np.random.default_rng([SEED, 999]))

    def lift_in(lam):
        Xz = np.c_[D[base].to_numpy(), (rankdata(eps0 + lam * u) - 0.5) / len(D)]
        P = C1.fit_pred(Xz, y, Xz, 1.0, 2, len(base))
        return (1 - C1.ll_rows(P, y).sum() / llb_in) * 100

    lams = {}
    for dose in DOSES:
        lo_l, hi_l = 0.0, 0.5
        while lift_in(hi_l) < dose:
            hi_l *= 2
        for _ in range(14):
            mid = (lo_l + hi_l) / 2
            lo_l, hi_l = (mid, hi_l) if lift_in(mid) < dose else (lo_l, mid)
        lams[dose] = (lo_l + hi_l) / 2
    res["doses"] = {str(k): {"lambda": round(v, 4), "in_sample_add": round(float(lift_in(v)), 3)} for k, v in lams.items()}
    print(f"doses {res['doses']}  {time.time() - t0:.0f}s", flush=True)
    cols = [f"x{i}" for i in range(width)]
    lb_s = pd.Series(lb, index=ixb)

    def draw(dose):
        eps, uu = ar_unif(len(D), rng)
        for i, c in enumerate(cols):
            D[c] = uu if i == 0 else ar_unif(len(D), rng)[1]
        if dose is not None:
            D["x0"] = (rankdata(eps + lams[dose] * u) - 0.5) / len(D)
        ix, lf = oos(D, base, base + cols)
        return score(D.loc[ix, "date"].to_numpy(), lf, lb_s.loc[ix].to_numpy(), rng)

    arms = {"placebo": [draw(None) for _ in range(N_PLACEBO)]}
    print(f"placebo done  {time.time() - t0:.0f}s", flush=True)
    for dose, n in DOSES.items():
        arms[f"planted_{dose}"] = [draw(dose) for _ in range(n)]
        print(f"planted {dose} done  {time.time() - t0:.0f}s", flush=True)
    summ = {}
    for k, v in arms.items():
        a = np.array([x["add"] for x in v])
        summ[k] = {"draws": len(v), "add_mean": round(float(a.mean()), 3), "add_sd": round(float(a.std()), 3),
                   "se_mean": round(float(np.mean([(x["hi"] - x["lo"]) / 3.92 for x in v])), 3),
                   "share_pass": round(float(np.mean([x["pass"] for x in v])), 3)}
    res["summary"] = summ
    (OUT / f"power_daily_w{width}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(json.dumps(summ, indent=1), flush=True)


if __name__ == "__main__":
    main(int(sys.argv[1]))
