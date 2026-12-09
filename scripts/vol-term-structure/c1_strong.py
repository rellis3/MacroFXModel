"""C1-strong: C1's vol-expansion outcome (O2: next 2 h realised variance >= 1.5 x the forecast-implied variance for that slot)
rerun against the strong control (owner go 2026-12-09, brief vts-fix-strongctrl; audit finding 1).

Same rows, outcome and walk-forward as c1_calibration.py (30-min checkpoints 07:00-20:00, inputs to the minute before).
Weak control = C1's base (forecast size, range so far, distance to the median line, side, hour). Strong control = the same
without hour dummies + strong_ctrl.py (recent realised vol 30m / 2h / day so far vs the clock, 30m-vs-2h, releases, 15-min
clock). Then each C.OG family on top: vol level (L|), gaps (G|), speed (V|, VG|), curvature (A|, AG|); rows after the
calendar's end (2026-07-02) drop out. Add counts if its 95% range clears 0 and > 0 in both halves (2023-10-01).

    python scripts/vol-term-structure/c1_strong.py GOLD EURUSD NQ GBPUSD
"""
import os
import sys
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import time

import numpy as np

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import strong_ctrl as SC
from common import TABLES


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
    fams = {"level": fk(lambda c: c.startswith("L|")), "gaps": fk(lambda c: c.startswith("G|")),
            "speed": fk(C1.FAM["speed"]), "curvature": fk(C1.FAM["accel"])}
    fams = {k: v + [c + "*s" for c in v] for k, v in fams.items()}
    cog = [c for v in fams.values() for c in v]
    models = {"weak: level+gaps+speed+curvature over weak control": (weak, weak + cog),
              "strong control over weak control": (weak, strong)}
    for k, v in fams.items():
        models[f"strong + {k}"] = (strong, strong + v)
    models["strong + all C.OG families"] = (strong, strong + cog)
    D = R[R.o2 >= 0].dropna(subset=sorted(set(weak + strong + cog)))
    res = {"instrument": name, "outcome": "O2 vol expansion next 2h", "rows": int(len(D)), "from": str(D.date.min().date()),
           "to": str(D.date.max().date()), "share_yes": round(float(D.o2.mean() * 100), 1), "strong_control": strong, "models": {}}
    for mn, (b, f) in models.items():
        ix, lf, lb = SC.oos_ll(D, "o2", 2, b, f)
        res["models"][mn] = SC.score(D, ix, lf, lb)
        a = res["models"][mn]
        C1.log(f"  {name} C1-strong {mn}: {a['lift_pct']} {a['ci']} halves {a['halves']} pass={a['pass']}  {time.time() - t0:.0f}s")
    (TABLES / f"c1_strong_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")


if __name__ == "__main__":
    names = sys.argv[1:] or ["GOLD", "EURUSD", "NQ", "GBPUSD"]
    C1.LOG = open(C1.DATA / f"c1_strong_{'_'.join(names)}.log", "a", encoding="utf-8")
    for n in names:
        run(n)
