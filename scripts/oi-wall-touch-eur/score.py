#!/usr/bin/env python3
"""oi-wall-touch-eur: oi-wall-touch-patterns score.py with seed 20261211 (H1 = Asia cell, H2 = GEX flip cell of family A). Original:
(forge/OI_WALL_TOUCH_PATTERNS_PREREG.md §3-4).
    python scripts/oi-wall-touch-patterns/score.py <touches.parquet> <out.json> [--counts]
--counts: touch counts per cell only (power table, no outcome read).
E = hold rate (back / (back + through)) at real sites minus their shifted placebo copies in the same cell.
Date-clustered bootstrap B = 2000, seed 20261210 (the Scorer is oi-profile-gold-history's, unchanged apart from the seed).
"""
import itertools
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
COUNTS = "--counts" in sys.argv
SEED, B = 20261211, 2000
LDN = "Europe/London"
MIN_N_B = 60

FACTORS = {
    "D": ["0-5", "6-15", "16+"],
    "S": ["Asia", "London", "NewYork"],
    "T": ["1", "2", "3+"],
    "L": ["call_wall", "put_wall", "gamma_peak", "gex_flip"],
    "R": ["PIN", "BREAKOUT"],
}
NAMES = {"D": "DTE", "S": "session", "T": "touch", "L": "line", "R": "regime"}


def load(p):
    d = pd.read_parquet(p).reset_index(drop=True)
    d["resolved"] = d.res.isin(["back", "through"]) if "res" in d else True
    d["y"] = (d.res == "back").astype(float) if "res" in d else 0.0
    tl = pd.to_datetime(d.t, utc=True).dt.tz_convert(LDN)
    hm = tl.dt.hour + tl.dt.minute / 60.0
    d["S"] = np.where(hm < 6, "Asia", np.where(hm < 13.5, "London", "NewYork"))
    d["D"] = pd.cut(d.dte_front, [-1, 5, 15, 10_000], labels=FACTORS["D"]).astype(str)
    d["T"] = np.where(d.n == 1, "1", np.where(d.n == 2, "2", "3+"))
    d["R"] = d.regime
    return d


def masks(d):
    m = {}
    for f in ("D", "S", "T", "R"):
        for lv in FACTORS[f]:
            m[(f, lv)] = (d[f] == lv).values
    tl = d.types.str.split("|")
    for lv in FACTORS["L"]:
        m[("L", lv)] = tl.map(lambda s, t=lv: t in s).values
    return m


class Scorer:
    def __init__(self, d):
        self.d = d
        self.dates = np.array(sorted(d.date.unique()))
        self.di = d.date.map({x: i for i, x in enumerate(self.dates)}).values
        rng = np.random.default_rng(SEED)
        nd = len(self.dates)
        self.W = np.stack([np.bincount(rng.integers(0, nd, nd), minlength=nd) for _ in range(B)]).astype(float)
        self.h1 = np.arange(nd) < nd // 2
        self.res = d.resolved.values
        self.y = d.y.values

    def per_date(self, m):
        m = m & self.res
        nd = len(self.dates)
        return np.bincount(self.di[m], weights=self.y[m], minlength=nd), np.bincount(self.di[m], minlength=nd).astype(float)

    def cell(self, m, real, plc):
        br, nr = self.per_date(m & real)
        bp, npl = self.per_date(m & plc)
        out = {"n_real": int(nr.sum()), "n_plc": int(npl.sum()), "dates_real": int((nr > 0).sum())}
        if nr.sum() == 0 or npl.sum() == 0:
            return {**out, "E_pp": None, "ci_pp": [None, None], "p": None, "halves_pp": [None, None], "held_real": None, "held_plc": None}
        with np.errstate(invalid="ignore", divide="ignore"):
            E = br.sum() / nr.sum() - bp.sum() / npl.sum()
            boot = (self.W @ br) / (self.W @ nr) - (self.W @ bp) / (self.W @ npl)
            hv = [br[h].sum() / nr[h].sum() - bp[h].sum() / npl[h].sum() for h in (self.h1, ~self.h1)]
        bt = boot[np.isfinite(boot)]
        lo, hi = (np.percentile(bt, [2.5, 97.5]) if len(bt) > 100 else (np.nan, np.nan))
        p = float(min(1.0, 2 * min((bt <= 0).mean(), (bt >= 0).mean()))) if len(bt) > 100 else np.nan
        return {**out, "E_pp": r2(100 * E), "ci_pp": [r2(100 * lo), r2(100 * hi)], "p": r2(p, 4), "halves_pp": [r2(100 * x) for x in hv],
                "held_real": r2(100 * br.sum() / nr.sum(), 1), "held_plc": r2(100 * bp.sum() / npl.sum(), 1)}


def r2(x, k=2):
    return None if x is None or not np.isfinite(x) else round(float(x), k)


def bh(ps, q=0.10):
    ps = np.array([np.nan if p is None else p for p in ps], float)
    n = np.isfinite(ps).sum()
    o = np.argsort(np.where(np.isfinite(ps), ps, 9))
    k = 0
    for r, i in enumerate(o, 1):
        if np.isfinite(ps[i]) and ps[i] <= q * r / n:
            k = r
    out = np.zeros(len(ps), bool)
    out[o[:k]] = True
    return out


def gate(c, bar, half_min):
    lo, hi = c["ci_pp"]
    h = c["halves_pp"]
    if c["E_pp"] is None or lo is None or None in h:
        return False
    s = np.sign(c["E_pp"])
    return abs(c["E_pp"]) >= bar and (lo > 0 or hi < 0) and np.sign(h[0]) == np.sign(h[1]) == s and min(abs(h[0]), abs(h[1])) >= half_min


def combos():
    fs = list(FACTORS)
    for k in range(2, 6):
        for fset in itertools.combinations(fs, k):
            for lv in itertools.product(*[FACTORS[f] for f in fset]):
                yield tuple(zip(fset, lv))


def label(key):
    return " · ".join(f"{NAMES[f]} {v}" for f, v in key)


def family_b(S, M, real, plc, nrow):
    cells = []
    for key in combos():
        m = np.ones(nrow, bool)
        for kv in key:
            m &= M[kv]
        n_real = int((m & real & S.res).sum())
        if n_real < MIN_N_B:
            continue
        c = S.cell(m, real, plc)
        cells.append({"cell": label(key), "k": len(key), **c})
    ok = bh([c["p"] for c in cells])
    for c, b in zip(cells, ok):
        c["bh_q10"] = bool(b)
        c["pass"] = bool(b and gate(c, 8, 4))
    ps = np.array([c["p"] for c in cells if c["p"] is not None])
    return {"eligible": len(cells), "passes": sum(c["pass"] for c in cells), "bh_q10": int(ok.sum()),
            "nominal_p05_share": r2(float((ps < 0.05).mean()), 4) if len(ps) else None, "cells": cells}


def main():
    d = load(SRC)
    M = masks(d)
    real = (d.kind == "real").values
    plc = (d.kind == "placebo").values
    if COUNTS:
        res = real & d.resolved.values if "res" in d else real
        cnt = {f"{f}={lv}": int((M[(f, lv)] & real).sum()) for (f, lv) in M}
        elig = 0
        for key in combos():
            m = np.ones(len(d), bool)
            for kv in key:
                m &= M[kv]
            elig += int((m & real).sum() >= MIN_N_B)
        out = {"real_touches": int(real.sum()), "placebo_touches": int(plc.sum()), "dates": int(d.date.nunique()),
               "family_A_counts": cnt, "family_B_cells_with_60_touches_before_resolution": elig}
        OUT.write_text(json.dumps(out, indent=1))
        print(json.dumps(out, indent=1))
        return
    S = Scorer(d)
    res = {"source": SRC.name, "seed": SEED, "B": B, "dates": len(S.dates),
           "counts": {f"{k[0]}:{k[1]}": int(v) for k, v in d.groupby(["kind", "res"]).size().items()}}
    A = []
    for f in FACTORS:
        for lv in FACTORS[f]:
            A.append({"cell": f"{NAMES[f]} {lv}", **S.cell(M[(f, lv)], real, plc)})
    ok = bh([c["p"] for c in A])
    for c, b in zip(A, ok):
        c["bh_q10"] = bool(b)
        c["verdict"] = "VALIDATED" if (b and gate(c, 5, 0)) else ("NULL" if (c["ci_pp"][0] is not None and c["ci_pp"][0] > -5 and c["ci_pp"][1] < 5) else "UNDERPOWERED")
    res["all_touches"] = S.cell(np.ones(len(d), bool), real, plc)
    res["family_A"] = A
    res["family_B"] = family_b(S, M, real, plc, len(d))
    sh = d["shift"].values
    mir = family_b(S, M, plc & (sh == 0.25), plc & (sh != 0.25), len(d))
    res["mirror_B"] = {k: v for k, v in mir.items() if k != "cells"}
    res["mirror_B"]["passing_cells"] = [c for c in mir["cells"] if c["pass"]]
    P05 = plc & (np.abs(sh) == 0.5)
    res["pm05_family_A"] = [{"cell": f"{NAMES[f]} {lv}", **S.cell(M[(f, lv)], real, P05)} for f in FACTORS for lv in FACTORS[f]]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(res, indent=1, default=str))
    brief = {"all": {k: res["all_touches"][k] for k in ("E_pp", "ci_pp", "held_real", "held_plc", "n_real")},
             "A": [{k: c[k] for k in ("cell", "E_pp", "ci_pp", "halves_pp", "held_real", "held_plc", "n_real", "bh_q10", "verdict")} for c in A],
             "B": {k: res["family_B"][k] for k in ("eligible", "passes", "bh_q10", "nominal_p05_share")},
             "B_pass": [c for c in res["family_B"]["cells"] if c["pass"]],
             "mirror": {k: res["mirror_B"][k] for k in ("eligible", "passes", "bh_q10", "nominal_p05_share")}}
    print(json.dumps(brief, indent=1))


if __name__ == "__main__":
    main()
