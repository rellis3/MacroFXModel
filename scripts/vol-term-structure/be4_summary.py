"""BE4 summary: compares the touch-rule runs written by be4_touch_rules.py (rule set A: 02:05 start, B: 00:01 start) and the
fit window (all rows since 2016 vs last 3 years). Rules as pre-registered in be4_touch_rules.py; book section 42.

    python scripts/vol-term-structure/be4_summary.py
"""
import json
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, __file__.rsplit("\\", 1)[0].rsplit("/", 1)[0])
from common import ROOT

E = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine" / "be4"
TAB = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "tables"
RNG = np.random.default_rng(20261210)
NAMES = ["GOLD", "EURUSD", "NQ", "GBPUSD"]
OUTN = ["through", "rejected", "neither"]


def ll2(p, y):
    p = np.clip(p, 1e-6, 1 - 1e-6)
    return -(y * np.log(p) + (1 - y) * np.log(1 - p))


def ll3(P, y):
    return -np.log(np.clip(P[np.arange(len(y)), y], 1e-6, 1))


def lift(dates, la, lb):
    """1 - sum la / sum lb, in %, with a day-bootstrap 95% CI"""
    ud, inv = np.unique(dates, return_inverse=True)
    sa, sb = np.bincount(inv, la), np.bincount(inv, lb)
    bs = RNG.integers(0, len(ud), (1000, len(ud)))
    r = (1 - sa[bs].sum(1) / sb[bs].sum(1)) * 100
    return {"lift_pct": round(float((1 - la.sum() / lb.sum()) * 100), 2), "ci": [round(float(np.percentile(r, 2.5)), 2), round(float(np.percentile(r, 97.5)), 2)]}


def fifths(p, y):
    q = np.quantile(p, np.linspace(0, 1, 6))
    b = np.clip(np.searchsorted(q[1:-1], p, side="right"), 0, 4)
    rows = [[round(float(p[b == i].mean() * 100), 1), round(float(y[b == i].mean() * 100), 1), int((b == i).sum())] for i in range(5)]
    return {"said_happened_n": rows, "max_gap_pp": round(max(abs(a - h) for a, h, _ in rows), 1), "min_n": min(n for *_, n in rows)}


def deciles_ece(p, y):
    q = np.quantile(p, np.linspace(0, 1, 11))
    b = np.clip(np.searchsorted(q[1:-1], p, side="right"), 0, 9)
    return round(float(sum(abs(p[b == k].mean() - y[b == k].mean()) * (b == k).sum() for k in range(10)) / len(y) * 100), 2)


def market(name):
    A = pd.read_parquet(E / f"rows_{name}_t125.parquet")
    B = pd.read_parquet(E / f"rows_{name}_t1.parquet")
    res = {"instrument": name, "rows_A": int(A.p_eng.notna().sum()), "rows_B": int(B.p_eng.notna().sum())}
    # ---- 1. start time
    Bn = B[(B.m < 125) & B.p_eng.notna() & B.p_old.notna()]
    y = Bn.y.to_numpy()
    res["new_touches"] = {"n": int(len(Bn)), "days": int(Bn.date.nunique()), "share_big_pct": round(float(y.mean() * 100), 1),
                          "calibration_fifths": fifths(Bn.p_eng.to_numpy(), y),
                          "over_old_control": lift(Bn.date.to_numpy(), ll2(Bn.p_eng.to_numpy(), y), ll2(Bn.p_old.to_numpy(), y))}
    k = ["date", "m", "key", "side"]
    J = A[A.p_eng.notna() & A.p_old.notna()].merge(B[B.p_eng.notna() & B.p_old.notna()], on=k, suffixes=("_a", "_b"))
    J = J[J.m >= 125]
    ya = J.y_a.to_numpy()
    la, lb = lift(J.date.to_numpy(), ll2(J.p_eng_a.to_numpy(), ya), ll2(J.p_old_a.to_numpy(), ya)), \
        lift(J.date.to_numpy(), ll2(J.p_eng_b.to_numpy(), ya), ll2(J.p_old_a.to_numpy(), ya))
    res["late_touches"] = {"n": int(len(J)), "lift_A_over_old": la, "lift_B_engine_over_same_old": lb,
                           "B_over_A_direct": lift(J.date.to_numpy(), ll2(J.p_eng_b.to_numpy(), ya), ll2(J.p_eng_a.to_numpy(), ya))}
    Wn = Bn[(Bn.y240 >= 0) & Bn.w0.notna()]
    yw = Wn.y240.astype(int).to_numpy()
    P = Wn[["w0", "w1", "w2"]].to_numpy()
    res["new_which"] = {"n": int(len(Wn)), "shares_pct": {OUTN[i]: round(float((yw == i).mean() * 100), 1) for i in range(3)},
                        "calibration_fifths": {OUTN[i]: fifths(P[:, i], (yw == i).astype(float)) for i in range(3)}}
    nt, lt = res["new_touches"], res["late_touches"]
    cal_ok = nt["calibration_fifths"]["max_gap_pp"] <= 3
    beats = nt["over_old_control"]["ci"][0] > 0
    late_ok = lt["lift_B_engine_over_same_old"]["lift_pct"] >= lt["lift_A_over_old"]["lift_pct"] - 2
    which_ok = all(v["max_gap_pp"] <= 3 for v in res["new_which"]["calibration_fifths"].values())
    res["start_rule"] = {"new_calibrated": cal_ok, "new_beat_old": beats, "late_within_2": late_ok, "which_calibrated": which_ok,
                         "pass": bool(cal_ok and beats and late_ok and which_ok)}
    # ---- 2. fit window, on both rule sets
    res["window"] = {}
    for tag, R in (("A_0205", A), ("B_0001", B)):
        R = R[R.p_eng_all.notna() & R.p_eng_3y.notna()]
        yy = R.y.to_numpy()
        l3, la_ = ll2(R.p_eng_3y.to_numpy(), yy), ll2(R.p_eng_all.to_numpy(), yy)
        W = R[(R.y240 >= 0) & R.w0_all.notna() & R.w0_3y.notna()]
        y3 = W.y240.astype(int).to_numpy()
        w3, wa = ll3(W[["w0_3y", "w1_3y", "w2_3y"]].to_numpy(), y3), ll3(W[["w0_all", "w1_all", "w2_all"]].to_numpy(), y3)
        o = {"n": int(len(R)), "from": str(R.date.min().date()), "to": str(R.date.max().date()),
             "big_3y_over_all": lift(R.date.to_numpy(), l3, la_),
             "big_ece_3y_all_pp": [deciles_ece(R.p_eng_3y.to_numpy(), yy), deciles_ece(R.p_eng_all.to_numpy(), yy)],
             "which_3y_over_all": lift(W.date.to_numpy(), w3, wa)}
        b = o["big_3y_over_all"]
        o["verdict"] = "all clearly better" if b["ci"][1] < 0 else ("3y at least as good" if o["big_ece_3y_all_pp"][0] <= o["big_ece_3y_all_pp"][1] + 0.5
                                                                     else "3y log-loss tie but worse calibration")
        res["window"][tag] = o
    return res


if __name__ == "__main__":
    out = {n: market(n) for n in NAMES if (E / f"rows_{n}_t1.parquet").exists() and (E / f"rows_{n}_t125.parquet").exists()}
    passes = sum(v["start_rule"]["pass"] for v in out.values())
    out["_verdict"] = {"start_from_0001_passes": f"{passes} of {len(out)}", "adopt_start": passes >= 3,
                       "window_3y_ok_on": sum(v["window"]["A_0205"]["verdict"] == "3y at least as good" for k, v in out.items() if not k.startswith("_"))}
    (TAB / "be4_touch_rules.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    for n, v in out.items():
        if n.startswith("_"):
            print(n, v)
            continue
        nt, lt = v["new_touches"], v["late_touches"]
        print(f"{n}: new 00:01-02:04 touches {nt['n']} on {nt['days']} days, big {nt['share_big_pct']}%, calib max gap {nt['calibration_fifths']['max_gap_pp']}pp "
              f"(min n {nt['calibration_fifths']['min_n']}), over old {nt['over_old_control']}; late lift A {lt['lift_A_over_old']['lift_pct']} "
              f"B {lt['lift_B_engine_over_same_old']['lift_pct']}; which max gaps {[x['max_gap_pp'] for x in v['new_which']['calibration_fifths'].values()]}; "
              f"PASS {v['start_rule']['pass']} {v['start_rule']}")
        for t, w in v["window"].items():
            print(f"   window {t}: n {w['n']} {w['from']}..{w['to']} big 3y over all {w['big_3y_over_all']} ece 3y/all {w['big_ece_3y_all_pp']} "
                  f"which 3y over all {w['which_3y_over_all']} -> {w['verdict']}")
