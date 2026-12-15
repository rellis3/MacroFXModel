"""BE9 (book section 53, owner go 2026-12-15): do RETURN touches of the Close / Proj lines (price coming back to a line from
outside) carry usable big-move odds? The live engine scores only touches arriving from the open's side.

Benchmark for both tests: the old control (core + hour) refitted walk-forward on the return touches themselves.
  A  today's engine as it is: the section 48 touch spec fitted on INSIDE touches only, scored on the return touches;
  B  the same spec (same columns) refitted on the return touches.
Same target, blocks, C search and day bootstrap as BE8. Controls: the inside rows must be unchanged by the new switch, and the
inside lift must reproduce tables/be8_touch_<I>.json. Writes tables/be9_return_<I>.json only; nothing live.

    python scripts/vol-term-structure/be9_return_touch.py GOLD
    python scripts/vol-term-structure/be9_return_touch.py SUMMARY
"""
import json
import os
import sys

CORE = ["GOLD", "EURUSD", "GBPUSD", "NQ"]
MK = CORE + ["USDJPY", "AUDUSD", "USDCAD", "EURGBP", "GBPJPY", "SPX500", "DOW", "US2000", "DE30", "UK100",
             "AUDCAD", "AUDCHF", "AUDJPY", "AUDNZD", "CADCHF", "CADJPY", "CHFJPY", "EURAUD", "EURCAD", "EURCHF", "EURJPY", "EURNZD",
             "GBPAUD", "GBPCAD", "GBPCHF", "GBPNZD", "NZDCAD", "NZDJPY", "NZDUSD", "USDCHF",
             "SILVER", "COPPER", "WTI", "BRENT", "PLATINUM", "PALLADIUM"]
MIN_N, CAL_MAX, NEED, PART = 500, 3.0, 28, 20
NAME = sys.argv[1]

if NAME == "SUMMARY":
    from common import TABLES
    R = {n: json.loads((TABLES / f"be9_return_{n}.json").read_text(encoding="utf-8")) for n in MK}
    good = lambda r, k: bool(r["oos_rows"] >= MIN_N and r[k]["over_old_control"]["pass"])
    a = [n for n in MK if good(R[n], "A") and R[n]["A"]["calibration"]["mean_abs_gap_pp"] <= CAL_MAX]
    b = [n for n in MK if good(R[n], "B")]
    use = "A" if len(a) >= NEED else "B"
    live = a if use == "A" else b
    word = lambda k: "VALIDATED" if k >= NEED else ("partial" if k >= PART else "NULL")
    out = {"A_pass": len(a), "B_pass": len(b), "of": len(MK), "use": use, "verdict": word(len(live)), "markets_eligible": live,
           "B_flagged_calibration": [n for n in MK if R[n]["B"]["calibration"]["mean_abs_gap_pp"] > CAL_MAX],
           "under_min_rows": [n for n in MK if R[n]["oos_rows"] < MIN_N],
           "control_fail": [n for n in MK if not R[n]["control"]["ok"]]}
    (TABLES / "be9_summary.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    g = lambda x: f"{x['lift_pct']:+6.1f} {x['ci']} {x['halves']}"
    for n in MK:
        r = R[n]
        print(f"{n:9s} n {r['oos_rows']:5d} big {r['share_yes']:4.1f}% (in {r['share_yes_inside']:4.1f}) | A {g(r['A']['over_old_control'])} cal {r['A']['calibration']['mean_abs_gap_pp']}"
              f" | B {g(r['B']['over_old_control'])} cal {r['B']['calibration']['mean_abs_gap_pp']} | B over A {g(r['B_over_A'])} | ctl {r['control']['ok']}")
    print(json.dumps(out))
    sys.exit(0)

sys.argv = ["be1", "final", "touch", "qlike"]
os.environ["BE1_GAP"] = "off"
import be1_base_engine as B  # noqa: E402  (below-normal priority, U1 line set, intrabar offset)
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import c1_calibration as C1  # noqa: E402
import strong_ctrl as SC  # noqa: E402
import u1_levels as U1  # noqa: E402

_orig = SC.INSTRUMENTS


class _USD(dict):
    def __getitem__(self, k):
        return (_orig[k][0], ("USD",))


SC.INSTRUMENTS = _USD()          # US majors for every market (engine definition, as BE8)
KEEP = ["rv30", "rvday", "rel"]


def table(ret):
    orig = U1.build
    U1.build = lambda X, fc: orig(X, fc, ret=ret)
    try:
        T, C = B.rows(NAME)
    finally:
        U1.build = orig
    slim = B.strong_cols(C, KEEP)
    return T.dropna(subset=sorted(set(slim + C["gaps"] + C["hours"]))), slim, C["core"] + C["hours"]


def cross(Din, Dout, cols, nb):
    """B.oos with the fit (and the C search) on one table and the scoring on another, same blocks."""
    ix, ll, pp = [], [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = Din[(Din.date >= c0) & (Din.date < t0)], Dout[(Dout.date >= t0) & (Dout.date < t1)]
        if len(te) == 0 or len(cal) < 200 or cal.y.nunique() < 2:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        best = min(C1.CS, key=lambda c: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr.y.to_numpy(), va[cols].to_numpy(), c, 2, nb), va.y.to_numpy()).mean())
        P = C1.fit_pred(cal[cols].to_numpy(), cal.y.to_numpy(), te[cols].to_numpy(), best, 2, nb)
        ix.append(te.index.to_numpy())
        ll.append(C1.ll_rows(P, te.y.to_numpy()))
        pp.append(P[:, 1])
    return pd.DataFrame({"ll": np.concatenate(ll), "p": np.concatenate(pp)}, index=np.concatenate(ix))


def main():
    C1.LOG = open(C1.DATA / f"be9_{NAME}.log", "a", encoding="utf-8")
    U1.C3B.LOG = C1.LOG
    I, slim, old = table(False)
    R, _, _ = table(True)
    nb = len(old)
    # control: the inside engine as published
    ix, lf, lb, _ = B.oos(I, old, slim)
    mine = B.score(I, ix, lf, lb)
    f = B.TABLES / f"be8_touch_{NAME}.json"
    ref = json.loads(f.read_text(encoding="utf-8"))["final_over_old_control"] if f.exists() else \
        json.loads((B.TABLES / f"be1_final_touch_qlike_{NAME}.json").read_text(encoding="utf-8"))["final_over_old_control"]
    ctl = {"inside_lift": mine["lift_pct"], "n": mine["n"], "published_lift": ref["lift_pct"], "published_n": ref["n"],
           "ok": mine["n"] == ref["n"] and abs(mine["lift_pct"] - ref["lift_pct"]) <= 0.05}
    base, A, Bf = cross(R, R, old, nb), cross(I, R, slim, nb), cross(R, R, slim, nb)
    j = base.index.intersection(A.index).intersection(Bf.index)
    base, A, Bf = base.loc[j], A.loc[j], Bf.loc[j]
    ix = j.to_numpy()
    y, dd = R.loc[ix, "y"].to_numpy(), R.loc[ix, "date"].to_numpy()
    after = lambda d: d >= B.JOIN
    res = {"instrument": NAME, "rows": int(len(R)), "inside_rows": int(len(I)), "oos_rows": int(len(ix)), "from": str(R.date.min().date()),
           "to": str(R.date.max().date()), "share_yes": round(float(y.mean() * 100), 1), "share_yes_inside": round(float(I.y.mean() * 100), 1),
           "by_line": {k: int(v) for k, v in R["key"].value_counts().items()}, "columns": slim, "control": ctl}
    for k, M in (("A", A), ("B", Bf)):
        res[k] = {"over_old_control": B.score(R, ix, M.ll.to_numpy(), base.ll.to_numpy()),
                  "after_join": B.score(R, ix, M.ll.to_numpy(), base.ll.to_numpy(), after),
                  "calibration": B.calib(y, M.p.to_numpy())}
    res["B_over_A"] = B.score(R, ix, Bf.ll.to_numpy(), A.ll.to_numpy())
    (B.TABLES / f"be9_return_{NAME}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(NAME, ctl, "done")


main()
