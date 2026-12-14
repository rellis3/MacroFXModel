"""C1 curvature confirm (book section 50, owner go 2026-12-14): does the curvature family add to the strong control at the
next-1-hour >= 1.5x vol expansion on the ten section 48 markets no fit has seen? Spec copied from c1_verify.py (rows, strong
control, families, walk-forward, bootstrap); nothing tuned. Primary outcome next 60 min >= 1.5x clock-implied; check outcome
next 120 min >= 1.5x (the registered section 38 one, o2).
Pass per market: 95% range clear of 0 and both halves > 0 at the primary outcome. VALIDATED >= 6 of 10, UNDERPOWERED 3-5,
NULL <= 2. Writes tables/c1_curv_confirm_<I>.json; log data/c1_curv_confirm_<I>.log.

    python scripts/vol-term-structure/c1_curv_confirm.py USDJPY
    python scripts/vol-term-structure/c1_curv_confirm.py SUMMARY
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

from common import TABLES

MK = ["USDJPY", "AUDUSD", "USDCAD", "EURGBP", "GBPJPY", "SPX500", "DE30", "UK100", "DOW", "US2000"]


def summary():
    out, n = {}, 0
    for m in MK:
        f = TABLES / f"c1_curv_confirm_{m}.json"
        if not f.exists():
            out[m] = None
            continue
        r = json.loads(f.read_text(encoding="utf-8"))
        p = r["primary"]["strong + curvature"]
        n += bool(p["pass"])
        out[m] = {"pass": p["pass"], "primary": p, "check_2h": r["check"]["strong + curvature"]}
        c = r["check"]["strong + curvature"]
        print(f"{m:7s} {'PASS' if p['pass'] else 'fail'}  1h {p['lift_pct']:+.2f} {p['ci']} {p['halves']}  |  2h {c['lift_pct']:+.2f} {c['ci']}")
    v = "VALIDATED" if n >= 6 else ("UNDERPOWERED" if n >= 3 else "NULL")
    res = {"markets_pass": n, "of": len(MK), "verdict": v, "markets": out}
    (TABLES / "c1_curv_confirm_summary.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(f"{n} of {len(MK)}: {v}")


def run(name):
    import c1_calibration as C1
    import strong_ctrl as SC
    import c1_verify as V
    C1.LOG = open(C1.DATA / f"c1_curv_confirm_{name}.log", "a", encoding="utf-8")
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
    fam = [c for c in R.columns if C1.FAM["accel"](c) and not c.endswith("*s")]
    full = fam + [c + "*s" for c in fam]
    OUT = V.outcomes(X, fc, R)
    for k, y in OUT.items():
        R[f"y_{k[0]}_{k[1]}"] = y
    D0 = R.dropna(subset=sorted(set(weak + strong + full))).copy()
    res = {"instrument": name, "rows_all": int(len(D0)), "strong_control": strong, "curvature": full}
    for tag, ycol in (("primary", "y_60_1.5"), ("check", "y_120_1.5")):
        D = D0[D0[ycol] >= 0]
        res[tag] = {"outcome": ycol, "rows": int(len(D)), "share_yes": round(float(D[ycol].mean() * 100), 1)}
        ix, lf, lb = SC.oos_ll(D, ycol, 2, strong, strong + full)
        res[tag]["strong + curvature"] = a = SC.score(D, ix, lf, lb)
        C1.log(f"  {name} curv confirm [{ycol}]: {a['lift_pct']} {a['ci']} halves {a['halves']} pass={a['pass']}  {time.time() - t0:.0f}s")
        (TABLES / f"c1_curv_confirm_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")


if __name__ == "__main__":
    if sys.argv[1] == "SUMMARY":
        summary()
    else:
        for n in sys.argv[1:]:
            run(n)
