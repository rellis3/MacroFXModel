"""BE2 step 1: can the live engine use the site's live QLIKE lines? (owner go 2026-12-10: build the live line engine.)

The base engine (BE1, touch rows) was fitted on touches of the daily-rebuilt QLIKE lines (Q3, Python only). The server draws
the live QLIKE CFD lines (js/ladderV2QlikeCfdParams.json: one arm per line, widths fitted 2020 -> 2026-08-20). Tool check:
  1. replay the live lines day by day (Q2's replay: same spec_sigma the site's parity test checks) and write them in the Q3
     layout to qlike_daily/live/<I>.csv;
  2. build the touch rows on both line sets (be1 rows(), lines qlike / live) and score the FROZEN qlike engine and its frozen
     old control on each: rows, big-move share, log-loss lift of engine over old control, calibration by tenth. Both fits
     saw every row to 2026-12-01 (in sample), so this compares the two INPUTS, not the engine's edge. Read on all rows and
     on 2026-08-21 -> 2026-12-01 (after the live params were fitted).
Pass (pre-set): on every market the live-line lift is within 3 points of the Q3-line lift and the calibration gap within
1.5 pp; then the live engine reads the live lines. Fail: the live engine needs the Q3 lines (a nightly export).

    python scripts/vol-term-structure/be2_live_lines.py [INSTR ...]      (cwd = main repo)
"""
import json
import os
import sys

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import q1_qlike_lines as Q1
import q2_live_check as Q2

SURF = Q1.OUT
LIVE_DIR = SURF / "qlike_daily" / "live"
QS = ("p50", "p75", "p90")
SPLIT = np.datetime64("2026-08-21")


def write_live(sym):
    bd = Q1.BUILD / sym.lower()
    Q2.BP.base = lambda s: bd
    rows = pd.read_parquet(bd / "rows_C.parquet").set_index("date")
    P = Q2.LIVE[sym]
    sig = {}
    for q in ("hl", "cup", "cdn"):
        arm = P["lines"][q]["arm"]
        if arm not in sig:
            sig[arm] = Q2.BP.spec_sigma(sym, arm, rows)[1]
    q3 = pd.read_csv(SURF / "qlike_daily" / "cfd" / f"{sym}.csv", parse_dates=["date"]).set_index("date")
    out = pd.DataFrame(index=q3.index)
    out["open"] = q3["open"]
    for q in ("hl", "cup", "cdn"):
        s = sig[P["lines"][q]["arm"]].reindex(out.index)
        for p in QS:
            out[f"pit_{q}_{p}"] = P["widths"][q][p[1:]] * s
    LIVE_DIR.mkdir(parents=True, exist_ok=True)
    out.reset_index().to_csv(LIVE_DIR / f"{sym}.csv", index=False)
    return out


def prob(e, D):
    x = (D[e["columns"]].to_numpy() - np.array(e["mean"])) / np.array(e["scale"]) * np.array(e["weight"])
    return 1 / (1 + np.exp(-(x @ np.array(e["coef"]) + e["intercept"])))


def calib(y, p):
    q = np.quantile(p, np.linspace(0, 1, 11))
    b = np.clip(np.searchsorted(q[1:-1], p, side="right"), 0, 9)
    return round(float(sum(abs(p[b == k].mean() - y[b == k].mean()) * (b == k).sum() for k in range(10)) / len(y) * 100), 2)


def ll(y, p):
    p = np.clip(p, 1e-6, 1 - 1e-6)
    return -(y * np.log(p) + (1 - y) * np.log(1 - p))


def score(eng, T):
    D = T.dropna(subset=eng["columns"])
    out = {}
    for tag, m in (("all", np.ones(len(D), bool)), ("2026-08-21_on", D.date.to_numpy() >= SPLIT)):
        d = D[m]
        y = d.y.to_numpy()
        pe, po = prob(eng, d), prob(eng["old_control"], d)
        out[tag] = {"rows": int(len(d)), "big_move_pct": round(float(y.mean() * 100), 1),
                    "lift_pct": round(float((1 - ll(y, pe).sum() / ll(y, po).sum()) * 100), 2),
                    "calib_gap_pp": calib(y, pe), "mean_forecast_pct": round(float(pe.mean() * 100), 1)}
    return out


if __name__ == "__main__":
    names = sys.argv[1:] or ["GOLD", "EURUSD", "NQ", "GBPUSD"]
    res = {}
    for n in names:
        lv = write_live(n)
        eng = json.loads((SURF / "engine" / f"be1_touch_qlike_{n}.json").read_text())
        r = {}
        for lset in ("qlike", "live"):
            os.environ["VTS_U1_LINES"] = lset
            sys.argv = ["be1", "final", "touch", lset]
            for mod in ("be1_base_engine", "u1_levels"):
                sys.modules.pop(mod, None)
            import be1_base_engine as BE
            BE.C1.LOG = open(os.devnull, "w")
            BE.U1.C3B.LOG = BE.C1.LOG
            T, _ = BE.rows(n)
            r[lset] = score(eng, T)
            print(n, lset, r[lset], flush=True)
        q3 = pd.read_csv(SURF / "qlike_daily" / "cfd" / f"{n}.csv", parse_dates=["date"]).set_index("date")
        k = lv.index[(lv.index >= "2020-10-01")]
        r["width_ratio_live_over_q3_median"] = {c: round(float((lv.loc[k, c] / q3.loc[k, c]).median()), 3)
                                                for c in ("pit_hl_p50", "pit_cup_p50", "pit_cdn_p50")}
        d = {t: (r["live"][t]["lift_pct"] - r["qlike"][t]["lift_pct"], r["live"][t]["calib_gap_pp"] - r["qlike"][t]["calib_gap_pp"]) for t in ("all", "2026-08-21_on")}
        r["pass"] = all(abs(a) <= 3 and b <= 1.5 for a, b in d.values())
        res[n] = r
    (SURF / "tables" / f"be2_live_lines_{'_'.join(names)}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(json.dumps({n: res[n]["pass"] for n in res}))
