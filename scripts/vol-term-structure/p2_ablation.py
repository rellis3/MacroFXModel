"""P2b ablation + SPX500 on top (C.OG M7). Brief: book section 32 (owner go 2026-12-06). Exploratory.

Rebuilds the P2b hazard rows exactly as p2_hazard.py (its walk is intercepted at the first P2b call), target +15..+60 min.
(1) each input group alone on the base; (2) drop-one: full vs full minus the group; (3) SPX500 features on top of full.

    VTS_LINES=qlike python scripts/vol-term-structure/p2_ablation.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import sys

import numpy as np
import pandas as pd

import c1_calibration as C1
import p2_cross as PX
import p2_hazard as P2
from common import TABLES

GROUPS = {"level": ["L|5m", "L|30m", "L|2h", "L|1d", "L|1w"], "gaps": ["G|5m-2h", "G|30m-1d", "G|2h-1w", "G|1d-4w"],
          "compression": ["nr", "since", "comp", "bu"], "forecaster": ["eca", "ecb"]}
FULL = sum(GROUPS.values(), [])


class _Got(Exception):
    pass


def frame(name):
    box = {}
    orig = P2.walk

    def grab(D, ycol, base, full):
        box["D"] = D.copy()
        raise _Got
    P2.walk = grab
    try:
        P2.run(name)
    except _Got:
        pass
    finally:
        P2.walk = orig
    return box["D"]


def spx_feats(D):
    dL, rL, pL = PX.grid("SPX500")
    q, t = PX.burst30(dL, rL, pL)
    hit = (q >= t[:, None]) & np.isfinite(q)
    rec = np.zeros_like(hit)
    for k in range(6):                                            # crossed within the last 30 min (marks m-25..m)
        rec[:, k:] |= hit[:, :hit.shape[1] - k]
    ix = pd.Index(dL).get_indexer(pd.DatetimeIndex(D["date"]))
    j = ((D["m"].to_numpy() - PX.MK[0]) // 5).astype(int)
    okk = ix >= 0
    lq, ev = np.full(len(D), np.nan), np.full(len(D), np.nan)
    with np.errstate(all="ignore"):
        lq[okk] = np.log(q[ix[okk], j[okk]])
    ev[okk] = rec[ix[okk], j[okk]]
    ev[~np.isfinite(lq)] = np.nan
    return lq, ev


def run(name):
    D = frame(name)
    hrs = [f"hr_{h}" for h in range(8, 20)]
    base = ["lsig", "rel60"] + hrs
    out = {"instrument": name, "alone": {}, "drop_one": {}}
    for g, cols in GROUPS.items():
        out["alone"][g] = P2.walk(D, "y60", base, cols)
        rest = [c for c in FULL if c not in cols]
        out["drop_one"][g] = P2.walk(D, "y60", base + rest, cols)
        C1.log(f"  {name} {g}: alone {out['alone'][g]}  drop-one {out['drop_one'][g]}")
    if name != "NQ":
        D["spx_q"], D["spx_ev"] = spx_feats(D)
        out["spx_on_full"] = P2.walk(D, "y60", base + FULL, ["spx_q", "spx_ev"])
        C1.log(f"  {name} SPX500 on full: {out['spx_on_full']}")
    (TABLES / f"p2_ablation_{name}.json").write_text(json.dumps(out, indent=1, default=float), encoding="utf-8")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    C1.LOG = open(C1.DATA / f"p2_ablation_{'_'.join(names)}.log", "a", encoding="utf-8")
    for n in names:
        run(n)
