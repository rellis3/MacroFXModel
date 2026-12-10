"""BE4: touch rules for the live line engine (owner go 2026-12-10, brief in chat: "run from midnight London as that's the
anchor"; "is it wise going all the way back?"). Market finding + engine settings; book section 42.

Two questions, pre-registered in the brief:
  1. START: touches scored from 00:01 London (VTS_T0=1, hours 0 and 1 get their own time-of-day buckets) instead of 02:05
     (125, the untested C3b choice). Same 0.1 sigma re-arm. Pass (per market): the new 00:01-02:04 touches are calibrated
     (said vs happened within 3 pp in every fifth) and beat the old control on their own (day-bootstrap CI > 0); the 02:05+
     touches lose no more than 2 points of lift vs the 02:05 engine; which-way base rates stay calibrated on the new touches.
     Adopt if it passes on >= 3 of 4 markets.
  2. FIT WINDOW: the frozen fit on every row since 2016 vs the last 3 years (the walk-forward's own window), scored on the
     blocks from 2025-04 (each block's fits use only data before it). Use 3 years if it is at least as good (log-loss
     difference CI includes or favours it, calibration no worse) on >= 3 of 4; all data only if clearly better.

This script does one market under one start rule (VTS_T0 from the environment) and writes the per-row out-of-sample
predictions; be4_summary.py compares the rule sets.

    VTS_T0=125 python scripts/vol-term-structure/be4_touch_rules.py GOLD
    VTS_T0=1   python scripts/vol-term-structure/be4_touch_rules.py GOLD
"""
import os
import sys

NAME = sys.argv[1]
sys.argv = [sys.argv[0], "final", "touch", "qlike"]          # be1_base_engine reads its mode from argv at import
import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import be1_base_engine as BE1
import c1_calibration as C1
from common import HOURS, ROOT, TOUCH_T0

OUT = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine" / "be4"
OUT.mkdir(parents=True, exist_ok=True)
C1.LOG = open(OUT / f"be4_{NAME}_t{TOUCH_T0}.log", "a", encoding="utf-8")
BE1.U1.C3B.LOG = C1.LOG
KEEP = ["rv30", "rvday", "rel"]                     # the frozen BE1 touch engine's pieces (book section 39)
WSTART = pd.Timestamp("2025-04-01")                 # fit-window test: blocks from here
WHICH = ["lsig", "rng", "side_f", "is_open", "is_proj", "is75", "is90"] + HOURS


def fitp(tr, va, fit, te, cols, K, nb):
    best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr.y.to_numpy(), va[cols].to_numpy(), C, K, nb),
                                               va.y.to_numpy()).mean())
    return C1.fit_pred(fit[cols].to_numpy(), fit.y.to_numpy(), te[cols].to_numpy(), best, K, nb)


def walk(D, cols, K, nb, window="3y"):
    """walk-forward out of sample: per row the probabilities; window '3y' = the C1 blocks, 'all' = every row before the block"""
    out = []
    for c0, t0, t1 in C1.blocks():
        if window == "all":
            if t0 < WSTART:
                continue
            c0 = D.date.min()
        elif window == "3y-late" and t0 < WSTART:
            continue
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) == 0 or len(cal) < 200 or cal.y.nunique() < 2:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        P = fitp(cal[cal.date < v0], cal[cal.date >= v0], cal, te, cols, K, nb)
        out.append(pd.DataFrame(P, index=te.index, columns=[f"p{k}" for k in range(K)]))
    return pd.concat(out)


def main():
    T, C = BE1.rows(NAME)
    slim = BE1.strong_cols(C, KEEP)
    old = C["core"] + C["hours"]
    D = T.dropna(subset=sorted(set(slim + old))).copy()
    C1.log(f"[BE4] {NAME} T0={TOUCH_T0}: {len(D)} touch rows {D.date.min().date()} to {D.date.max().date()}, "
           f"{int((D.m < 125).sum())} before 02:05, hours {C['hours'][0]}..{C['hours'][-1]}")
    keys = D[["date", "s", "m", "key", "side", "touch_n", "y"]].copy()
    keys["y240"] = D["y240"].to_numpy()
    pe = walk(D, slim, 2, len(slim))["p1"]
    po = walk(D, old, 2, len(old))["p1"]
    keys["p_eng"], keys["p_old"] = pe, po
    pa = walk(D, slim, 2, len(slim), "all")["p1"]
    pl = walk(D, slim, 2, len(slim), "3y-late")["p1"]
    keys["p_eng_all"], keys["p_eng_3y"] = pa, pl
    # which way (4 h), the BE2 base-rate model
    W = D[D.y240 >= 0].copy()
    W["y"] = W["y240"].astype(int)
    pw = walk(W, WHICH, 3, len(WHICH))
    pwa = walk(W, WHICH, 3, len(WHICH), "all")
    pwl = walk(W, WHICH, 3, len(WHICH), "3y-late")
    for k in range(3):
        keys[f"w{k}"] = pw[f"p{k}"]
        keys[f"w{k}_all"] = pwa[f"p{k}"]
        keys[f"w{k}_3y"] = pwl[f"p{k}"]
    f = OUT / f"rows_{NAME}_t{TOUCH_T0}.parquet"
    keys.to_parquet(f)
    C1.log(f"[BE4] {NAME} T0={TOUCH_T0}: wrote {f.name}, {keys.p_eng.notna().sum()} rows with engine odds out of sample")


if __name__ == "__main__":
    main()
