"""U2: U1 (every level a level) rerun with the audit fixes and a strong control, on our QLIKE lines and on C.OG's own lines
(owner go 2026-12-09, brief vts-fix-strongctrl: "fix and run ... to see if cog's lines react better").

Fixes against U1:
  * big move next hour starts the minute AFTER the touch (U1 counted the touch minute: audit finding 3);
  * strong control (strong_ctrl.py): forecast size, range so far, side, level type/quantile, 15-min clock, recent realised
    vol 30m / 2h / day so far (each vs what that clock window usually carries), 30m-vs-2h ratio, releases before/after.
Then each C.OG family on top of the strong control, alone and together: vol level 5m-4w (L|), gaps (G|), speed (V|, VG|),
curvature (A|, AG|); and the touch pattern (number, time since, pullback) for comparison.
Same walk-forward as U1/C4 (3-year calibration, 6-month test blocks from 2020-10, C picked on the last 6 calibration
months, base columns lightly penalised), the same rows for every model (rows missing any input dropped, so releases end the
sample at 2026-07-02), out-of-sample log-loss lift with a day bootstrap; halves split 2023-10-01.
An add counts if its 95% range clears 0 and it is > 0 in both halves.

    python scripts/vol-term-structure/u2_strong.py qlike GOLD EURUSD NQ GBPUSD
    python scripts/vol-term-structure/u2_strong.py cog GOLD EURUSD NQ
"""
import os
import sys

LSET = sys.argv[1] if len(sys.argv) > 1 else "qlike"
os.environ["VTS_U1_LINES"] = LSET
os.environ["VTS_U1_EOFF"] = "1"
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
import c3_sweep as C3
import c4_replay as C4
import strong_ctrl as SC
import u1_levels as U1

assert U1.E_OFF == 1 and U1.LSET == LSET
TABLES = U1.TABLES
oos_ll, score = SC.oos_ll, SC.score


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = U1.lines(name, X["dates"])
    Fd = {k: v for k, v in X["F"].items() if any(C1.FAM[f](k) for f in ("dist", "speed", "accel"))}
    T = C4.prep(U1.build(X, fc), X, Fd)
    T["since_f"] = T["log_since"]
    for t in (2, 3, 4):
        T[f"tn_{t}"] = (T["tn"] == t).astype(float)
    T["is_open"], T["is_proj"] = (T.fam == "open").astype(float), (T.fam == "proj").astype(float)
    T["is75"], T["is90"] = (T.q == "p75").astype(float), (T.q == "p90").astype(float)
    ST = SC.Strong(name, X, fc["pit_sig_daily"].to_numpy() / 100, tod_from=U1.T0, tod_to=U1.T1)
    S2 = ST.at(T["s"].to_numpy(), T["m"].to_numpy())
    for c in ST.cols:
        T[c] = S2[c].to_numpy()
    T = T.replace([np.inf, -np.inf], np.nan)
    weak = ["lsig", "rng", "side_f", "is_open", "is_proj", "is75", "is90"] + [f"hr_{h}" for h in range(3, 20)]
    strong = ["lsig", "rng", "side_f", "is_open", "is_proj", "is75", "is90"] + ST.cols
    touch = ["tn_2", "tn_3", "tn_4", "since_f", "pull"]
    fams = {"level": [k for k in Fd if k.startswith("L|")], "gaps": [k for k in Fd if k.startswith("G|")],
            "speed": [k for k in Fd if C1.FAM["speed"](k)], "curvature": [k for k in Fd if C1.FAM["accel"](k)]}
    fams = {k: C3.side_terms(T, v) for k, v in fams.items()}
    cog = [c for v in fams.values() for c in v]
    models = {"weak: U1 layers (touch+level+gaps+speed) over weak control": (weak, weak + touch + fams["level"] + fams["gaps"] + fams["speed"]),
              "strong control over weak control": (weak, strong)}
    for k, v in fams.items():
        models[f"strong + {k}"] = (strong, strong + v)
    models["strong + all C.OG families"] = (strong, strong + cog)
    models["strong + touch pattern"] = (strong, strong + touch)
    allc = sorted(set(weak + strong + touch + cog))
    res = {"instrument": name, "lines": U1.LSET, "big_move_start": "minute after the touch", "families": {k: len(v) for k, v in fams.items()},
           "strong_control": strong, "targets": {}}
    for ycol, K, lab in (("e60", 2, "big_move_1h"), ("y240", 3, "which_way_4h")):
        D = T[T[ycol] >= 0].dropna(subset=allc)
        out = {"rows": int(len(D)), "from": str(D.date.min().date()), "to": str(D.date.max().date()),
               "share_yes" if K == 2 else "shares": (round(float(D[ycol].mean() * 100), 1) if K == 2 else
                                                    {U1.OUTN[k]: round(float((D[ycol] == k).mean() * 100), 1) for k in range(3)}), "models": {}}
        for mn, (b, f) in models.items():
            ix, lf, lb = oos_ll(D, ycol, K, b, f)
            out["models"][mn] = {"all": score(D, ix, lf, lb), **{fam: score(D, ix, lf, lb, fam) for fam in ("open", "close", "proj")}}
            a = out["models"][mn]["all"]
            C1.log(f"  {name} {LSET} {lab} {mn}: {a['lift_pct']} {a['ci']} halves {a['halves']} pass={a['pass']}  {time.time() - t0:.0f}s")
        res["targets"][lab] = out
    (TABLES / f"u2_strong_{LSET}_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    C1.log(f"  {name} {LSET} U2 done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[2:] or ["GOLD", "EURUSD", "NQ"]
    C1.LOG = open(C1.DATA / f"u2_{LSET}_{'_'.join(names)}.log", "a", encoding="utf-8")
    U1.C3B.LOG = C1.LOG
    C1.log(f"U2 start {pd.Timestamp.now()} {LSET} {names}")
    for n in names:
        run(n)
