#!/usr/bin/env python3
"""gex-sign-vs-size: does the assumed dealer sign say anything about next-session range beyond the size of the book?
Prereg: forge/GEX_SIGN_VS_SIZE_PREREG.md (the authority).
  python scripts/gex-sign-vs-size/score.py --power   design only: how entangled sign and size are (no range is read)
  python scripts/gex-sign-vs-size/score.py           the scored run
"""
import importlib.util, json, sys
from math import erf, sqrt
from pathlib import Path
import numpy as np
import pandas as pd
ROOT = Path(__file__).resolve().parents[2]
_s = importlib.util.spec_from_file_location("p32", ROOT / "oi_research_book/scripts/32_gex_range_iv.py")
q = importlib.util.module_from_spec(_s); _s.loader.exec_module(q)
m, SEED, B = q.m, 20261222, 4000
RET = ["r5", "r20", "dd60"]
SUF = "_basis" if "--basis" in sys.argv else ""          # amendment A1: strikes moved to CFD terms, sign re-read from the corrected book


def frame(name):
    d = q.build(name, m.first_date(None))
    g = pd.read_parquet(ROOT / "data/oi_papers" / f"gex_parts_{name}{SUF}.parquet").sort_values("date")
    ls = np.log(g.call + g.put)
    # percentile of the book's gross gamma in its own previous 120 readings (minimum 60), centred: coefficient = bottom to top
    g["size"] = [np.nan if i < 60 else float((ls.to_numpy()[max(0, i - 120):i] < ls.iloc[i]).mean()) - .5 for i in range(len(g))]
    g["ldte"] = np.log(g.min_dte + 1.0)
    g["sign2"] = (g.call < g.put).astype(float)
    d = d.merge(g[["date", "size", "ldte", "sign2"]], on="date", how="left")
    return d


def design(d, cols):
    X = pd.get_dummies(m.strata(d["sig"]), prefix="s", drop_first=True).astype(float)
    X.insert(0, "c", 1.0)
    for c in cols:
        X[c] = d[c].to_numpy(float)
    return X


def ols(X, y):
    return np.linalg.lstsq(X, y, rcond=None)[0]


def main():
    res = {"id": "gex-sign-vs-size", "seed": SEED, "B": B, "prereg": "forge/GEX_SIGN_VS_SIZE_PREREG.md", "ranAt": pd.Timestamp.now("UTC").isoformat(), "cells": [], "checks": {}, "descriptive": {}}
    rng = np.random.default_rng(SEED)
    for name in ("ES", "NQ"):
        d0 = frame(name)
        d0["short"] = d0.is_short.astype(float)
        base0 = d0[np.isfinite(d0[["dr", *RET]]).all(axis=1)]
        d = d0[np.isfinite(d0[["dr", *RET, "size", "ldte"]]).all(axis=1)].reset_index(drop=True)
        if SUF: d["short"] = d.sign2
        d["shortXsize"] = (d.short - d.short.mean()) * d["size"]
        if "--power" in sys.argv:
            X = design(d, RET + ["ldte", "size"])
            r2 = 1 - np.var(d.short - X.to_numpy() @ ols(X.to_numpy(), d.short.to_numpy())) / np.var(d.short)
            X2 = design(d, RET + ["ldte", "short"])
            r2s = 1 - np.var(d["size"] - X2.to_numpy() @ ols(X2.to_numpy(), d["size"].to_numpy())) / np.var(d["size"])
            print(name, "n", len(d), "short", int(d.short.sum()), "corr sign-size", round(float(d.short.corr(d["size"])), 3), "R2 of sign on the rest", round(r2, 3),
                  "sd left: sign", round(float(np.sqrt(np.var(d.short) * (1 - r2))), 3), "size", round(float(np.sqrt(np.var(d["size"]) * (1 - r2s))), 3))
            continue
        y0 = base0.dr.to_numpy(); X = design(base0, RET + ["short"])
        b0 = float(ols(X.to_numpy(), y0)[-1])
        res["checks"][name] = {"reproduces_banked": abs(b0 - q.BANKED_B0[name]) <= .005, "b0": b0, "banked": q.BANKED_B0[name]}
        assert res["checks"][name]["reproduces_banked"], (name, b0)
        y = d.dr.to_numpy()
        X1 = design(d, RET + ["ldte", "short", "size"]).to_numpy(); X2 = design(d, RET + ["ldte", "short", "size", "shortXsize"]).to_numpy()
        Xs = design(d, RET + ["ldte", "short"]).to_numpy(); Xz = design(d, RET + ["ldte", "size"]).to_numpy()
        f = lambda ix: [*ols(X1[ix], y[ix])[-2:], ols(X2[ix], y[ix])[-1], ols(Xs[ix], y[ix])[-1], ols(Xz[ix], y[ix])[-1]]
        est = np.array(f(np.arange(len(y))))
        bs = np.array([f(ix) for ch in m.s18._boot_stats(len(y), B, rng, chunk=500) for ix in ch])
        se = bs.std(0)
        # placebo: the book's columns moved in time together, range and controls left in place
        pl = []
        for k in range(60, len(y) - 60, 5):
            Z1, Z2 = X1.copy(), X2.copy()
            Z1[:, -3:] = np.roll(X1[:, -3:], k, axis=0); Z2[:, -4:] = np.roll(X2[:, -4:], k, axis=0)
            pl.append([*ols(Z1, y)[-2:], ols(Z2, y)[-1]])
        pl = np.array(pl)
        h = len(y) // 2
        half = [f(np.arange(h)), f(np.arange(h, len(y)))]
        for i, lab in enumerate(("S1 sign given size", "S2 size given sign", "S3 sign x size")):
            t = est[i] / se[i]
            res["cells"].append(dict(name=f"{name} {lab}", n=len(y), est=float(est[i]), lo=float(est[i] - 1.96 * se[i]), hi=float(est[i] + 1.96 * se[i]), se=float(se[i]), mde=float(3.4 * se[i]),
                                     p=2 * (1 - .5 * (1 + erf(abs(t) / sqrt(2)))), halves=[float(half[0][i]), float(half[1][i])], placebo_mean=float(pl[:, i].mean()), placebo_sd=float(pl[:, i].std()),
                                     pctile=float((pl[:, i] < est[i]).mean())))
        v = d[np.isfinite(d.v)].reset_index(drop=True)
        Xv = design(v, RET + ["ldte", "v", "short", "size"]).to_numpy(); Xv2 = design(v, RET + ["ldte", "v", "short", "size", "shortXsize"]).to_numpy()
        drop = d.dr < d.dr.quantile(.99)
        res["descriptive"][name] = dict(n=len(y), n_short=int(d.short.sum()), sign_alone=float(est[3]), sign_alone_se=float(se[3]), size_alone=float(est[4]), size_alone_se=float(se[4]),
            sign_kept_share=float(est[0] / est[3]), sign_drop_ci=[float(x) for x in np.quantile(bs[:, 3] - bs[:, 0], [.025, .975])], with_iv=dict(zip(("sign", "size"), map(float, ols(Xv, v.dr.to_numpy())[-2:])), inter=float(ols(Xv2, v.dr.to_numpy())[-1])),
            drop_top1pct=[float(x) for x in ols(X1[drop], y[drop])[-2:]],
            dr_by_cell={f"{a}/{b}": [float(z.dr.mean()), len(z)] for (a, b), z in d.assign(a=np.where(d.short > 0, "short", "long"), b=pd.cut(d["size"], [-1, -1/6, 1/6, 1], labels=["small", "mid", "big"])).groupby(["a", "b"], observed=True)},
            put_share_corr=None)
    if "--power" in sys.argv:
        return
    adj = m.holm([c["p"] for c in res["cells"]])
    for c, a in zip(res["cells"], adj):
        c["p_holm"] = float(a)
        s = -1 if (" S2" in c["name"] and c["est"] < 0) else 1     # S2 is two-sided; S1 and S3 are signed (the hedging story says > 0)
        two = " S2" in c["name"]
        tail = c["pctile"] >= .975 or c["pctile"] <= .025 if two else c["pctile"] >= .95
        g = {"size": s * c["est"] >= .05, "holm": a < .05 and s * c["est"] > 0, "placebo": bool(tail), "halves": all(s * z > 0 for z in c["halves"])}
        c["gate"] = g
        c["verdict"] = ("context" if " S1" in c["name"] else "validated") if all(g.values()) else "null" if (max(abs(c["lo"]), abs(c["hi"])) < .10 if two else c["hi"] < .10) else "underpowered"
    o = ROOT / "analysis/output/gex-sign-vs-size"; o.mkdir(parents=True, exist_ok=True)
    (o / f"results{SUF}.json").write_text(json.dumps(res, indent=1, default=lambda z: z.item() if hasattr(z, "item") else str(z)))
    print(json.dumps(res, indent=1, default=lambda z: z.item() if hasattr(z, "item") else str(z)))


main()
