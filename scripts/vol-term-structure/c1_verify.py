"""C1 verify (2026-12-13, owner: "do them all"): two checks on the section 38 checkpoint result, on exactly c1_strong.py's
rows, strong control and walk-forward (3-year fits, 6-month blocks from 2020-10, day bootstrap, halves at 2023-10-01).

 (1) Placebo. The gap percentiles (G|*, and separately the speed family) are shuffled across sessions within each 30-minute
     checkpoint slot: the clock structure is kept, the link to the day is broken. Expectation written before the run: the
     shuffled add sits within +-0.2 of 0 and does not pass on any market. A pass would mean the pipeline leaks.
 (2) Outcome sweep. The same adds (gaps, speed, curvature over the strong control) on other definitions of "vol expansion":
     next 2 h >= 1.25x and 2x the clock-implied variance; next 1 h >= 1.5x and 2x. Expectation: the gap add keeps its sign
     at every threshold and horizon. An add that lives only at the registered 1.5x / 2 h is noise shaped to that threshold.
     The registered outcome is recomputed here and checked against c1_strong's o2 column (must match row for row).

Reads the frozen 2026-12-01 chain through VTS_INPUT_ROOT (a copy), so the chain rebuild for the forward score can run at the
same time. Table tables/c1_verify_<I>.json, log data/c1_verify_<I>.log (in the copy root when set).

    VTS_INPUT_ROOT=<copy root> python scripts/vol-term-structure/c1_verify.py GOLD
"""
import os
import sys
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import time

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import strong_ctrl as SC
from common import NMIN, TABLES

PRNG = np.random.default_rng(20261213)
SWEEP = [(120, 1.25), (120, 2.0), (60, 1.5), (60, 2.0)]


def outcomes(X, fc, R):
    """vol-expansion outcomes for the rows of R: next W minutes' realised variance >= k x the clock-implied variance
    (forecast daily variance x the trailing-252-session share of that window, sessions before only). As build_rows."""
    S = len(X["dates"])
    r2 = X["r"] ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    sig = fc["pit_sig_daily"].to_numpy() / 100
    ok_s = X["valid"] & (X["present"].mean(1) >= 0.5)
    s, j, m = R["s"].to_numpy(), R["j"].to_numpy(), R["m"].to_numpy()
    out = {}
    for W in (120, 60):
        nxt = np.stack([cps[:, min(mm + W, NMIN)] - cps[:, mm] for mm in C1.CP_MIN], 1)
        share = nxt / np.where(day > 0, day, np.nan)[:, None]
        sh = pd.DataFrame(np.where(ok_s[:, None], share, np.nan)).shift(1).rolling(252, min_periods=120).mean().to_numpy()
        imp = sig[s] ** 2 * sh[s, j]
        good = np.isfinite(imp) & (imp > 0) & (m + W <= NMIN)
        for k in ((1.5, 1.25, 2.0) if W == 120 else (1.5, 2.0)):
            out[(W, k)] = np.where(good, (nxt[s, j] >= k * imp).astype(int), -1)
    return out


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = C1.forecast(name, X["dates"])
    R, _ = C1.build_rows(name, X, fc)
    R = C1.attach(X, R)
    hr = (R["m"] // 60).clip(1, 19)
    for h in sorted(hr.unique())[1:]:
        R[f"hr_{h}"] = (hr == h).astype(float)
    C1.add_side_terms(R)
    ST = SC.Strong(name, X, fc["pit_sig_daily"].to_numpy() / 100, tod_from=420, tod_to=1200)
    S2 = ST.at(R["s"].to_numpy(), R["m"].to_numpy())
    for c in ST.cols:
        R[c] = S2[c].to_numpy()
    R = R.replace([np.inf, -np.inf], np.nan)
    weak = C1.cols_for("base", R, "cp")
    strong = [c for c in weak if not c.startswith("hr_")] + ST.cols
    fk = lambda f: [c for c in R.columns if f(c) and not c.endswith("*s")]
    fams = {"gaps": fk(lambda c: c.startswith("G|")), "speed": fk(C1.FAM["speed"]), "curvature": fk(C1.FAM["accel"])}
    full = {k: v + [c + "*s" for c in v] for k, v in fams.items()}
    allc = [c for v in full.values() for c in v]
    OUT = outcomes(X, fc, R)
    for k, y in OUT.items():
        R[f"y_{k[0]}_{k[1]}"] = y
    both = (R["o2"] >= 0) & (R["y_120_1.5"] >= 0)
    mism = int((R.loc[both, "o2"] != R.loc[both, "y_120_1.5"]).sum())
    C1.log(f"  {name} verify: registered outcome recomputed, mismatches vs c1_strong o2 = {mism} of {int(both.sum())}  {time.time() - t0:.0f}s")
    D0 = R.dropna(subset=sorted(set(weak + strong + allc))).copy()

    def shuffle(cols, tag):
        V = D0[cols].to_numpy().copy()
        for _, idx in D0.groupby("j").indices.items():
            V[idx] = V[idx[PRNG.permutation(len(idx))]]
        names = []
        for i, c in enumerate(cols):
            n = f"{tag}:{c}"
            D0[n] = V[:, i]
            D0[n + "*s"] = (V[:, i] - 0.5) * D0["side_f"].to_numpy()
            names += [n, n + "*s"]
        return names

    shuf = {k: shuffle(fams[k], "shuf") for k in ("gaps", "speed")}
    res = {"instrument": name, "rows_all": int(len(D0)), "o2_recompute_mismatches": mism, "strong_control": strong,
           "placebo": {"outcome": "O2 vol expansion next 2h >= 1.5x (c1_strong)", "models": {}}, "sweep": {}}

    def fit(D, ycol, models, store):
        for mn, (b, f) in models.items():
            ix, lf, lb = SC.oos_ll(D, ycol, 2, b, f)
            store[mn] = SC.score(D, ix, lf, lb)
            a = store[mn]
            C1.log(f"  {name} verify [{ycol}] {mn}: {a['lift_pct']} {a['ci']} halves {a['halves']} pass={a['pass']}  {time.time() - t0:.0f}s")

    D = D0[D0.o2 >= 0]
    res["placebo"]["rows"] = int(len(D))
    fit(D, "o2", {"strong + gaps (real)": (strong, strong + full["gaps"]),
                  "strong + gaps (shuffled within slot)": (strong, strong + shuf["gaps"]),
                  "strong + speed (real)": (strong, strong + full["speed"]),
                  "strong + speed (shuffled within slot)": (strong, strong + shuf["speed"])}, res["placebo"]["models"])
    (TABLES / f"c1_verify_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    for W, k in SWEEP:
        ycol = f"y_{W}_{k}"
        D = D0[D0[ycol] >= 0]
        key = f"next {W} min >= {k}x clock-implied"
        res["sweep"][key] = {"rows": int(len(D)), "share_yes": round(float(D[ycol].mean() * 100), 1), "models": {}}
        models = {"strong control over weak control": (weak, strong)}
        for fam in ("gaps", "speed", "curvature"):
            models[f"strong + {fam}"] = (strong, strong + full[fam])
        fit(D, ycol, models, res["sweep"][key]["models"])
        (TABLES / f"c1_verify_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    C1.log(f"  {name} verify done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["GOLD", "EURUSD", "NQ", "GBPUSD"]
    C1.LOG = open(C1.DATA / f"c1_verify_{'_'.join(names)}.log", "a", encoding="utf-8")
    for n in names:
        run(n)
