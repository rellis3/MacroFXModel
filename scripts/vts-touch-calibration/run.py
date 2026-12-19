"""vts-touch-calibration: the real run. G5 (placebo + MDE) and H1 / H1b / H2 (does the layer cut the gap?).

    python scripts/vts-touch-calibration/run.py GOLD        one market -> markets/GOLD.json
    python scripts/vts-touch-calibration/run.py ALL         every market not already done
    python scripts/vts-touch-calibration/run.py SUMMARY     judge against the pre-registered gates

Pre-registration forge/VTS_TOUCH_CALIBRATION_PREREG.md (2026-12-16, seed 20261216; amendments A1 and A2 both
PRE-RESULTS). G4 passed before any of this ran. G5 is computed here per market and blocks every verdict word.

WHAT IS RECALIBRATED: exactly what the live engine ships. Inside touches use N (the live which-way columns); return
touches use S (N + the distance to each target), which went live at section 54. The big-move odds use the engine's own
strong-control columns. Nothing here changes an engine input - the layer only rescales the odds the engine gives, so
the ranking is untouched and only the calibration term of the log score can move.

THE LAYER is fitted on CROSS-FITTED predictions over the calibration window (5 date-contiguous folds), so it trains
against a model fitted on about as much data as the one it will correct, and never sees a test row.

Below-normal priority is set on import: this laptop also records the H.E.L.I.X. broadcasts.
"""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
CHAIN = ROOT / "scripts" / "vol-term-structure"
OUT = ROOT / "analysis" / "output" / "vts-touch-calibration"
MKDIR = OUT / "markets"
HALF = pd.Timestamp("2023-10-01").to_datetime64()
MK = sys.argv[1] if len(sys.argv) > 1 else "SUMMARY"   # captured before chain() rewrites sys.argv

sys.path.insert(0, str(Path(__file__).resolve().parent))
import calib_common as C

MARKETS = ["GOLD", "EURUSD", "GBPUSD", "NQ", "USDJPY", "AUDUSD", "USDCAD", "EURGBP", "GBPJPY", "SPX500", "DOW", "US2000",
           "DE30", "UK100", "AUDCAD", "AUDCHF", "AUDJPY", "AUDNZD", "CADCHF", "CADJPY", "CHFJPY", "EURAUD", "EURCAD",
           "EURCHF", "EURJPY", "EURNZD", "GBPAUD", "GBPCAD", "GBPCHF", "GBPNZD", "NZDCAD", "NZDJPY", "NZDUSD", "USDCHF",
           "SILVER", "COPPER", "WTI", "BRENT", "PLATINUM", "PALLADIUM"]


def chain(name):
    """be10_which_return reads sys.argv at import, so one market per process, as the research chain itself does."""
    if str(CHAIN) not in sys.path:
        sys.path.insert(0, str(CHAIN))
    sys.argv = ["be10", name, "qlike"]
    os.environ["BE1_GAP"] = "off"
    import be10_which_return as B10
    import c1_calibration as C1
    import be2_whichway as W
    import be1_base_engine as B
    return B10, C1, W, B


def crossfit(C1, X, y, dates, K, best, nb, folds=5):
    ud = np.unique(dates)
    P = np.zeros((len(y), K))
    for cut in np.array_split(ud, folds):
        m = np.isin(dates, cut)
        if m.all() or not m.any():
            continue
        P[m] = C1.fit_pred(X[~m], y[~m], X[m], best, K, nb)
    return P


def pass_blocks(C1, T, cols, ycol, K, want_rv, nb):
    """One walk of the chain's blocks. Fits the engine, its cross-fitted twin and every layer inside the same block."""
    out = {k: [] for k in ("ix", "y", "dates", "raw", "bench", "flat", "alt", "rv")}
    for c0, t0, t1 in C1.blocks():
        cal, te = T[(T.date >= c0) & (T.date < t0)], T[(T.date >= t0) & (T.date < t1)]
        if len(te) == 0 or len(cal) < 200:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        if len(tr) < 100 or len(va) < 50:
            tr = va = cal
        X = lambda d: d[cols].to_numpy()
        best = min(C1.CS, key=lambda c: C1.ll_rows(C1.fit_pred(X(tr), tr[ycol].to_numpy(), X(va), c, K, nb),
                                                   va[ycol].to_numpy()).mean())
        Xc, yc, dc = X(cal), cal[ycol].to_numpy(), cal["date"].to_numpy()
        Pte = C1.fit_pred(Xc, yc, X(te), best, K, nb)
        Poof = crossfit(C1, Xc, yc, dc, K, best, nb)
        sh = cal.groupby("cell")[ycol].apply(lambda v: np.bincount(v, minlength=K) + 1).to_dict()
        al = np.bincount(yc, minlength=K) + 1
        out["bench"].append(np.array([(lambda z: z / z.sum())(sh.get(c, al)) for c in te.cell]))
        out["raw"].append(Pte)
        if K == 3:
            out["flat"].append(C.temp_apply(Pte, C.temp_fit(Poof, yc)))
            out["alt"].append(C.vec_apply(Pte, C.vec_fit(Poof, yc)))
            if want_rv:
                par = C.temp_rv_fit(Poof, yc, cal["rvday"].to_numpy())
                out["rv"].append(C.temp_rv_apply(Pte, par, te["rvday"].to_numpy()))
        else:
            ab = C.platt_fit(Poof[:, 1], yc)
            p = C.platt_apply(Pte[:, 1], ab)
            out["flat"].append(np.column_stack([1 - p, p]))
            iso = C.iso_apply(Pte[:, 1], C.iso_fit(Poof[:, 1], yc))
            out["alt"].append(np.column_stack([1 - iso, iso]))
        out["ix"].append(te.index.to_numpy())
        out["y"].append(te[ycol].to_numpy())
        out["dates"].append(te["date"].to_numpy())
    if not out["ix"]:
        return None
    return {k: (np.concatenate(v) if v else None) for k, v in out.items()}


def ll(P, y):
    return -np.log(np.clip(P[np.arange(len(y)), y], C.EPS, 1.0))


def gates(B, W, K, label):
    """G1 reduction, G2 absolute against this market's own floor, G3 the lift must not fall."""
    y, raw, cal, bench, dates = W["y"], W["raw"], W["flat"], W["bench"], W["dates"]
    g = C.boot_gap(dates, y, raw, cal, HALF, K=K)
    floor = C.floor_from_P(raw, K=K)
    D = pd.DataFrame({"date": dates})
    ixs = np.arange(len(y))
    lift_raw = B.score(D, ixs, ll(raw, y), ll(bench, y))
    lift_cal = B.score(D, ixs, ll(cal, y), ll(bench, y))
    dlift = (lift_cal["lift_pct"] - lift_raw["lift_pct"]) if (lift_raw and lift_cal) else None
    out = {"n": int(len(y)), "G1": g, "floor": floor,
           "gap_raw_worst": g["gap_raw"], "gap_cal_worst": g["gap_cal"],
           "headroom_raw": round(g["gap_raw"] - floor["median_pp"], 3),
           "lift_raw": lift_raw, "lift_cal": lift_cal, "lift_change_pp": None if dlift is None else round(dlift, 2)}
    # Diagnostic, no pass weight: the ORACLE layer, fitted with hindsight on the TEST outcomes. It is the ceiling the
    # registered layer could reach if the calibration window told it the truth. If the oracle does not close the gap
    # either, the defect is not the shape this layer can fix, and no amount of fitting would have helped.
    if K == 3:
        out["gap_raw_class"] = C.gap3(B, y, raw)
        out["gap_cal_class"] = C.gap3(B, y, cal)
        out["worst_class_switched"] = bool(
            max(range(3), key=lambda k: out["gap_raw_class"][("through", "rejected", "neither")[k]])
            != max(range(3), key=lambda k: out["gap_cal_class"][("through", "rejected", "neither")[k]]))
        oracle = C.temp_apply(raw, C.temp_fit(raw, y))
        out["oracle_T"] = round(float(C.temp_fit(raw, y)), 4)
        out["oracle_gap"] = round(float(C._worst3(y, oracle)), 3)
    else:
        ab = C.platt_fit(C._poscol(raw), y)
        out["oracle_slope"] = round(float(ab[0]), 4)
        out["oracle_gap"] = round(float(C._worst2(y.astype(float), C.platt_apply(C._poscol(raw), ab))), 3)
    out["oracle_beats_raw"] = bool(out["oracle_gap"] < g["gap_raw"])
    out["G2"] = bool(g["gap_cal"] <= 3.0)
    out["G2_underpowered"] = bool(out["headroom_raw"] < 0.5)       # amendment A1
    out["G3"] = bool(dlift is not None and dlift > -1.0)
    out["pass"] = bool(g["G1"] and out["G2"] and out["G3"] and not out["G2_underpowered"])
    # alternates, reported, never used to rescue a fail
    out["alt_gap"] = round(float(C._worst3(y, W["alt"]) if K == 3 else C._worst2(y.astype(float), W["alt"][:, 1])), 3)
    if W.get("rv") is not None:
        out["H2_gap"] = round(float(C._worst3(y, W["rv"])), 3)
        out["H2_minus_flat_pp"] = round(out["H2_gap"] - g["gap_cal"], 3)
    return out


def g5(B, W, K, seed, block_se):
    """G5a full shuffle: no log-loss lift over the calibration base rate. G5b calibrated-input null: the MDE."""
    y, raw, dates = W["y"], W["raw"], W["dates"]
    rng = np.random.default_rng(seed)
    ysh = rng.permutation(y)
    base = np.repeat((np.bincount(ysh, minlength=K) / len(ysh))[None, :], len(ysh), axis=0)
    if K == 3:
        fixed = C.temp_apply(raw, C.temp_fit(raw, ysh))
    else:
        ab = C.platt_fit(raw[:, 1], ysh)
        p = C.platt_apply(raw[:, 1], ab)
        fixed = np.column_stack([1 - p, p])
    lift = B.score(pd.DataFrame({"date": dates}), np.arange(len(ysh)), ll(fixed, ysh), ll(base, ysh))
    nul = C.null_from_P(dates, raw, HALF, method="temperature" if K == 3 else "platt", K=K, seed=seed)
    mde = round(2.8 * float(block_se), 4)        # same 2.8 x SE convention null_from_P uses, on the honest SE
    return {"G5a_shuffled_lift_over_base": lift,
            "G5a_pass": bool(lift is None or lift["ci"][0] <= 0),
            "G5a_degenerate": bool(K == 2),       # see RESULTS: Platt drives the slope to 0 on shuffled labels, so
                                                  # the recalibrated odds ARE the benchmark and the lift is
                                                  # identically 0. The binary arm of this gate cannot fail.
            "G5b_calibrated_input_null": nul,
            "G5b_pass": bool(nul["p2.5"] <= 0 <= nul["p97.5"]),
            "mde_pp": mde, "mde_null_only_pp": nul["mde_pp"], "mde_block_se_pp": round(float(block_se), 4),
            "powered": bool(mde <= 0.5)}


def one(name):
    t0 = time.time()
    B10, C1, W, B = chain(name)
    res = {"instrument": name, "seed": C.SEED, "built": time.strftime("%Y-%m-%dT%H:%M:%S")}
    for tag, ret in (("inside", False), ("return", True)):
        T, slim, old = B10.table(ret)
        # S = BASE + DIST for BOTH touch kinds: that is the chain's own selection and the only which-way engine it
        # ships (be10_summary.json use="S"). nb matches the chain exactly: len(W.BASE) + 2 for S, len(old) for big.
        cols, nbw = W.BASE + B10.DIST, len(W.BASE) + 2
        res[tag] = {}
        w = pass_blocks(C1, T, cols, "w", 3, want_rv=("rvday" in T), nb=nbw)
        if w:
            gw = gates(B, w, 3, "which")
            res[tag]["which"] = gw | g5(B, w, 3, C.SEED + 1, gw["G1"]["se"])
            res[tag]["which"]["version"] = "S"
        wb = pass_blocks(C1, T[T.y >= 0], slim, "y", 2, want_rv=False, nb=len(old))
        if wb:
            gb = gates(B, wb, 2, "big")
            res[tag]["big"] = gb | g5(B, wb, 2, C.SEED + 2, gb["G1"]["se"])
        print(f"  {name} {tag}: which gap {res[tag].get('which',{}).get('gap_raw_worst')} -> "
              f"{res[tag].get('which',{}).get('gap_cal_worst')}  ({time.time()-t0:.0f}s)", flush=True)
    MKDIR.mkdir(parents=True, exist_ok=True)
    (MKDIR / f"{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(f"{name} done in {time.time()-t0:.0f}s", flush=True)


if __name__ == "__main__":
    if MKDIR.exists() and MK == "ALL":
        todo = [m for m in MARKETS if not (MKDIR / f"{m}.json").exists()]
        print(f"{len(todo)} markets to do", flush=True)
        for m in todo:
            subprocess.run([sys.executable, str(Path(__file__)), m], check=False)
    elif MK in MARKETS:
        one(MK)
    elif MK == "ALL":
        MKDIR.mkdir(parents=True, exist_ok=True)
        for m in MARKETS:
            subprocess.run([sys.executable, str(Path(__file__)), m], check=False)
    else:
        print("give a market, ALL, or SUMMARY")
