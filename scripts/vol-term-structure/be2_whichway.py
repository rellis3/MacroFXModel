"""BE2 step 1b: the "normal" which-way odds at a line touch, frozen for the live engine (owner 2026-12-10: "Yes" to adding
breakout / reversion odds to the live chart). Tool, then base rates.

Model: the U1 normal (base) layer, exactly as the replay's "normal" odds: forecast size (lsig), range so far (rng), side,
level family (open / close / proj), quantile (p75 / p90), hour of day; outcome within 4 hours of the touch (from the minute
after): THROUGH = reaches the next level out first, REJECTED = back to the level behind first, NEITHER. Multinomial
logistic, base columns x BASE_W (C1.fit_pred). Section 38: C.OG's vol layers did not beat this on which way (beyond a
~1% Proj H/L lead on gold and EURUSD, in forward test), so these are labelled BASE RATES, not an edge.

  1. walk-forward out of sample (C1 blocks): calibration of each outcome by fifth, and log-loss vs the plain outcome shares
     of each level (key x side) from the calibration window (how much forecast + clock + range add to a lookup table);
  2. the frozen fit on every touch to the data end (C on the last 6 months) -> js/volLineEngineParams.json "which".

    python scripts/vol-term-structure/be2_whichway.py              (cwd = main repo)
"""
import json
import os
import sys

os.environ.setdefault("VTS_U1_LINES", "qlike")
os.environ["VTS_U1_EOFF"] = "1"
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import c4_replay as C4
import u1_levels as U1
from common import ROOT

C1.LOG = open(os.devnull, "w")
U1.C3B.LOG = C1.LOG
PAR = ROOT / "js" / "volLineEngineParams.json"
TAB = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "tables"
BASE = ["lsig", "rng", "side_f", "is_open", "is_proj", "is75", "is90"] + [f"hr_{h}" for h in range(3, 20)]
OUTN = ["through", "rejected", "neither"]


def rows(name):
    X = C1.features(name)
    fc = U1.lines(name, X["dates"])
    T = C4.prep(U1.build(X, fc), X, {})
    T["is_open"], T["is_proj"] = (T.fam == "open").astype(float), (T.fam == "proj").astype(float)
    T["is75"], T["is90"] = (T.q == "p75").astype(float), (T.q == "p90").astype(float)
    T = T[T.y240 >= 0].dropna(subset=BASE).copy()
    T["y"] = T["y240"].astype(int)
    T["cell"] = T["key"] + "|" + T["side"].astype(str)
    return T


def fifths(P, y):
    out = {}
    for k in range(3):
        p, h = P[:, k], (y == k).astype(float)
        q = np.quantile(p, np.linspace(0, 1, 6))
        b = np.clip(np.searchsorted(q[1:-1], p, side="right"), 0, 4)
        out[OUTN[k]] = [[round(float(p[b == i].mean() * 100), 1), round(float(h[b == i].mean() * 100), 1), int((b == i).sum())] for i in range(5)]
    return out


def run(name):
    T = rows(name)
    nb = len(BASE)
    Ps, ys, lt, dd = [], [], [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = T[(T.date >= c0) & (T.date < t0)], T[(T.date >= t0) & (T.date < t1)]
        if len(te) == 0 or len(cal) < 200:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[BASE].to_numpy(), tr.y.to_numpy(), va[BASE].to_numpy(), C, 3, nb), va.y.to_numpy()).mean())
        Ps.append(C1.fit_pred(cal[BASE].to_numpy(), cal.y.to_numpy(), te[BASE].to_numpy(), best, 3, nb))
        ys.append(te.y.to_numpy())
        sh = cal.groupby("cell").y.apply(lambda v: np.bincount(v, minlength=3) + 1).to_dict()       # lookup table, +1 smoothing
        allsh = np.bincount(cal.y, minlength=3) + 1
        lt.append(np.array([(lambda c: c / c.sum())(sh.get(c, allsh)) for c in te.cell]))
        dd.append(te.date.to_numpy())
    P, y, L, d = np.concatenate(Ps), np.concatenate(ys), np.concatenate(lt), np.concatenate(dd)
    llm, llt = C1.ll_rows(P, y), C1.ll_rows(np.clip(L, 1e-6, 1), y)
    after = d >= np.datetime64("2026-07-03")
    res = {"instrument": name, "touches_oos": int(len(y)), "outcome_shares_pct": {OUTN[k]: round(float((y == k).mean() * 100), 1) for k in range(3)},
           "lift_over_level_table_pct": round(float((1 - llm.sum() / llt.sum()) * 100), 2),
           "lift_over_level_table_after_join_pct": round(float((1 - llm[after].sum() / llt[after].sum()) * 100), 2) if after.sum() > 200 else None,
           "calibration_fifths_said_happened_n": fifths(P, y)}
    # frozen fit on every touch
    v0 = T.date.max() - pd.DateOffset(months=6)
    tr, va = T[T.date < v0], T[T.date >= v0]
    best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[BASE].to_numpy(), tr.y.to_numpy(), va[BASE].to_numpy(), C, 3, nb), va.y.to_numpy()).mean())
    sc = StandardScaler().fit(T[BASE].to_numpy())
    w = np.full(len(BASE), C1.BASE_W)
    m = LogisticRegression(C=best, max_iter=2000).fit(sc.transform(T[BASE].to_numpy()) * w, T.y.to_numpy())
    assert list(m.classes_) == [0, 1, 2]
    res["frozen"] = {"columns": BASE, "mean": sc.mean_.tolist(), "scale": sc.scale_.tolist(), "weight": w.tolist(), "coef": m.coef_.tolist(),
                     "intercept": m.intercept_.tolist(), "C": best, "classes": OUTN, "frozen_through": str(T.date.max().date()), "touches": int(len(T)),
                     "target": "within 4 h of the touch (from the next minute): through = next level out first, rejected = level behind first, neither"}
    print(name, json.dumps({k: v for k, v in res.items() if k not in ("frozen", "calibration_fifths_said_happened_n")}), flush=True)
    return res


if __name__ == "__main__":
    names = sys.argv[1:] or ["GOLD", "EURUSD", "NQ", "GBPUSD"]
    par = json.loads(PAR.read_text())
    out = {}
    for n in names:
        r = run(n)
        out[n] = r
        par["instruments"][n]["which"] = r["frozen"]
    PAR.write_text(json.dumps(par, indent=0))
    (TAB / "be2_whichway.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
