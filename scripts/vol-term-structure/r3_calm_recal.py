"""R3: targeted calm-day recalibration of the HL lines (C.OG snippet 15: residuals not around 0 -> targeted recalibration).
Brief: book section 30 (owner go 2026-12-05). Market finding, exploratory. A removable layer; base lines untouched.

Calm day = C.OG's ATR(14) percentile vs the previous 252 sessions < 25 (R1's regime, yesterday's close).
Layer: on a calm day, HL p50/p75/p90 x exp(median log(actual HL / p50) over all EARLIER calm days, at least 60), only when
that trailing median is beyond +-3% (targeted). Score: calm days from 2020-10-01, pinball loss (p50/75/90 summed), layer vs
base, day bootstrap; beyond rates vs 50/25/10. Pass: pinball better with interval clear of 0 on >= 3 of DOW, SPX500, US2000, NQ,
and no instrument worse by more than 1%.

    VTS_BASE=qlike python scripts/vol-term-structure/r3_calm_recal.py
"""
import json
import os
import sys

os.environ.setdefault("VTS_BASE", "qlike")
import numpy as np
import pandas as pd

import r1_residuals as R1
from common import TABLES

START = pd.Timestamp("2020-10-01")
IDX = ["DOW", "SPX500", "US2000", "NQ"]
RNG = np.random.default_rng(20261205)
QS = {"p50": 0.5, "p75": 0.75, "p90": 0.9}


def pinball(a, q, tau):
    d = a - q
    return np.where(d >= 0, tau * d, (tau - 1) * d)


def run(name):
    f = R1.frame(name)
    a = f["r_hl"].to_numpy(float)
    P = {k: f[f"pit_hl_{k}"].to_numpy(float) for k in QS}
    calm = f["regime"].to_numpy() == 0
    ok = np.isfinite(a) & np.isfinite(P["p50"]) & (P["p50"] > 0) & (a > 0)
    lr = np.where(ok, np.log(np.where(ok, a, 1) / np.where(ok, P["p50"], 1)), np.nan)
    fac = np.ones(len(f))
    hist = []
    for t in range(len(f)):
        if calm[t] and len(hist) >= 60:
            med = float(np.median(hist))
            if abs(med) > np.log(1.03):
                fac[t] = np.exp(med)
        if calm[t] and np.isfinite(lr[t]):
            hist.append(lr[t])                       # added after day t is scored: only earlier days set the factor
    sel = calm & ok & (f["date"] >= START).to_numpy()
    for k in QS:
        if not np.isfinite(P[k][sel]).all():
            sel &= np.isfinite(P[k])
    if sel.sum() < 30:
        return None
    lb = sum(pinball(a[sel], P[k][sel], tau) for k, tau in QS.items())
    ll = sum(pinball(a[sel], P[k][sel] * fac[sel], tau) for k, tau in QS.items())
    bs = RNG.integers(0, sel.sum(), (2000, sel.sum()))
    imp = (1 - ll[bs].sum(1) / lb[bs].sum(1)) * 100
    beyond = lambda m: {k: round(float((a[sel] > P[k][sel] * m).mean() * 100), 1) for k in QS}
    return {"instrument": name, "calm_days": int(sel.sum()), "layer_on_days": int((fac[sel] != 1).sum()),
            "factor_last": round(float(fac[sel][-1]), 3) if sel.any() else None,
            "pinball_better_pct": round(float((1 - ll.sum() / lb.sum()) * 100), 2),
            "ci": [round(float(np.percentile(imp, 2.5)), 2), round(float(np.percentile(imp, 97.5)), 2)],
            "beyond_base": beyond(1.0), "beyond_layer": {k: round(float((a[sel] > P[k][sel] * fac[sel]).mean() * 100), 1) for k in QS}}


if __name__ == "__main__":
    names = sorted(p.stem for p in R1.FH.glob("*.csv"))
    out = {}
    for n in names:
        try:
            r = run(n)
        except FileNotFoundError:
            r = None
        if r:
            out[n] = r
            print(n, r["calm_days"], r["layer_on_days"], r["factor_last"], r["pinball_better_pct"], r["ci"],
                  r["beyond_base"]["p50"], "->", r["beyond_layer"]["p50"], flush=True)
    idx_pass = sum(1 for n in IDX if n in out and out[n]["ci"][0] > 0)
    worst = min(v["pinball_better_pct"] for v in out.values())
    res = {"rule": "pass if pinball CI > 0 on >= 3 of DOW/SPX500/US2000/NQ and no instrument worse than -1%",
           "index_passes": idx_pass, "worst_pct": worst, "pass": bool(idx_pass >= 3 and worst > -1), "instruments": out}
    (TABLES / "r3_calm_recal.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print("R3:", idx_pass, "of 4 indices; worst", worst, "pass", res["pass"])
