"""pa-bias-model: scorecard A and walk-forward logistic B, scored per call and as a book (forge/PA_BIAS_MODEL_PREREG.md).
Run: python scripts/pa-bias-model/model.py [--mirror N]   -> analysis/output/pa-bias-model/{results.json, preds.parquet}"""
import json
import sys
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pa-bias-baseline"))
import pabias as pb  # noqa: E402
from features import FAMILIES  # noqa: E402

warnings.filterwarnings("ignore")
SEED, BLOCK, REPS = 20261208, 20, 2000
OUT = pb.REPO / "analysis" / "output" / "pa-bias-model"
TEST_YEARS = list(range(2019, 2027))
CLASS_FAMS = {"fx": ["T", "Q", "S", "R", "I", "X", "C"], "metal": ["T", "Q", "S", "R", "I", "C"], "index": ["T", "Q", "S", "R", "I", "C"]}


def boot(per_date: pd.Series, rng, reps=REPS):
    v = per_date.sort_index().values
    n = len(v)
    nb = int(np.ceil(n / BLOCK))
    starts = rng.integers(0, n - BLOCK + 1, size=(reps, nb))
    idx = (starts[:, :, None] + np.arange(BLOCK)[None, None, :]).reshape(reps, -1)[:, :n]
    return v[idx]


def paired(df, side, fz="fz5", drift="s_drift5", rng=None):
    x = df[df[side].notna() & df[drift].notna() & df[fz].notna()]
    d = (x[side] - x[drift]) * x[fz]
    pdm = d.groupby(x.date).mean()
    bs = boot(pdm, rng).mean(axis=1)
    yr = pdm.groupby(pdm.index.year).mean()
    h1 = pdm[pdm.index.year <= 2022].mean(); h2 = pdm[pdm.index.year >= 2023].mean()
    raw = (x[side] * x[fz])
    tb = x["tb5"].values; s = x[side].values; dec = tb != 0
    return {"n": int(len(x)), "paired": float(d.mean()), "ci": [float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5))],
            "p": float(min(1.0, 2 * min((bs <= 0).mean(), (bs >= 0).mean()))), "half_2019_22": float(h1), "half_2023_26": float(h2),
            "years_pos": int((yr > 0).sum()), "years": int(len(yr)), "by_year": {int(k): round(float(v), 4) for k, v in yr.items()},
            "z_side": float(raw.mean()), "z_drift": float((x[drift] * x[fz]).mean()),
            "hit_honest_tb5": float(((tb == s) & (tb != 2))[dec].mean()), "long_share": float((x[side] > 0).mean())}


def family_means(P, cls):
    for fam in CLASS_FAMS[cls]:
        P[f"F_{fam}"] = P[FAMILIES[fam]].mean(axis=1)
    return P


def fit_predict(P, cls, fz_col="fz5"):
    """Walk-forward B for one class. Returns p for test rows (index-aligned)."""
    cols = [c for fam in CLASS_FAMS[cls] for c in FAMILIES[fam]]
    X = P[cols].copy()
    X["ix_TV"] = P["F_T"] * P["v_rvratio"]; X["ix_RV"] = P["F_R"] * P["v_rvratio"]
    X["v_rvratio"] = P["v_rvratio"]; X["v_lev"] = P["v_lev"]
    dums = pd.get_dummies(P.inst, prefix="i", dtype=float)
    X = pd.concat([X, dums], axis=1)
    y = (P[fz_col] > 0).astype(float)
    p = pd.Series(np.nan, index=P.index)
    for Y in TEST_YEARS:
        start = pd.Timestamp(f"{Y}-01-01")
        tr = P.tend5.notna() & (P.tend5 < start - pd.Timedelta(days=7)) & P[fz_col].notna()
        te = (P.date >= start) & (P.date < pd.Timestamp(f"{Y + 1}-01-01"))
        if tr.sum() < 1000 or te.sum() == 0:
            continue
        m = LogisticRegression(C=0.1, max_iter=3000)
        m.fit(X[tr].values, y[tr].values)
        p[te] = m.predict_proba(X[te].values)[:, 1]
    return p


def book(P, pos_col, rng):
    """Vol-scaled daily book from London midnight to the next; returns stats incl. P(Sharpe > 0)."""
    Q = P.sort_values(["inst", "date"]).copy()
    Q["r"] = Q.groupby("inst").p0.transform(lambda s: np.log(s.shift(-1) / s))
    Q["r"] = Q.r.where(Q.r.abs() < 0.25)
    Q["vol"] = Q.groupby("inst").r.transform(lambda s: s.ewm(com=60, min_periods=60).std().shift(1))
    Q["pos"] = Q[pos_col] * (0.10 / np.sqrt(252)) / Q.vol
    Q["turn"] = Q.groupby("inst").pos.diff().abs()
    Q["pnl"] = Q.pos * Q.r - Q.turn.fillna(0) * 1e-4
    Q = Q[Q.pnl.notna()]
    n = Q.groupby("date").pnl.count()
    daily = Q.groupby("date").pnl.sum() / np.sqrt(n)
    return daily


def sharpe(x):
    return float(x.mean() / x.std() * np.sqrt(252)) if x.std() > 0 else np.nan


def book_stats(dB, dD, rng):
    j = pd.concat([dB.rename("b"), dD.rename("d")], axis=1).dropna().sort_index()
    v = j.values; n = len(v); nb = int(np.ceil(n / BLOCK))
    starts = rng.integers(0, n - BLOCK + 1, size=(REPS, nb))
    idx = (starts[:, :, None] + np.arange(BLOCK)[None, None, :]).reshape(REPS, -1)[:, :n]
    S = v[idx]
    sb = S[:, :, 0].mean(1) / S[:, :, 0].std(1) * np.sqrt(252)
    sd = S[:, :, 1].mean(1) / S[:, :, 1].std(1) * np.sqrt(252)
    yr = j.groupby(j.index.year).sum()
    return {"sharpe_model": sharpe(j.b), "sharpe_drift": sharpe(j.d), "diff": sharpe(j.b) - sharpe(j.d),
            "diff_ci": [float(np.percentile(sb - sd, 2.5)), float(np.percentile(sb - sd, 97.5))],
            "p_diff": float(min(1.0, 2 * min(((sb - sd) <= 0).mean(), ((sb - sd) >= 0).mean()))),
            "P_sharpe_model_gt0": float((sb > 0).mean()), "P_beats_drift": float((sb > sd).mean()),
            "ann_ret_model": float(j.b.mean() * 252), "by_year_model": {int(k): round(float(x), 4) for k, x in yr.b.items()},
            "by_year_drift": {int(k): round(float(x), 4) for k, x in yr.d.items()}}


def holm(ps):
    order = np.argsort(ps); m = len(ps); adj = np.empty(m); run = 0
    for r, i in enumerate(order):
        run = max(run, (m - r) * ps[i]); adj[i] = min(1, run)
    return adj


def bh(ps):
    ps = np.asarray(ps); m = len(ps); order = np.argsort(ps); adj = np.empty(m); prev = 1
    for r in range(m - 1, -1, -1):
        i = order[r]; prev = min(prev, ps[i] * m / (r + 1)); adj[i] = prev
    return adj


def main():
    pb.below_normal()
    rng = np.random.default_rng(SEED)
    F = pd.read_parquet(OUT / "features.parquet")
    F["date"] = F.date.astype("datetime64[ns]")
    res = {"seed": SEED, "test_years": TEST_YEARS, "cells": {}, "books": {}, "components": {}, "descriptive": {}}
    preds = []
    for cls in ("fx", "metal", "index"):
        P = F[F.cls == cls].copy().reset_index(drop=True)
        P = family_means(P, cls)
        P["A"] = P[[f"F_{f}" for f in CLASS_FAMS[cls]]].mean(axis=1)
        P["s_A"] = np.sign(P.A).replace(0, np.nan)
        P["pB"] = fit_predict(P, cls)
        P["s_B"] = np.sign(P.pB - 0.5).replace(0, np.nan)
        T = P[P.date.dt.year.isin(TEST_YEARS)].copy()
        for arm in ("A", "B"):
            res["cells"][f"{arm}:{cls}"] = paired(T, f"s_{arm}", rng=rng)
            for H in (1, 20):
                res["descriptive"][f"{arm}:{cls}:fz{H}"] = paired(T, f"s_{arm}", fz=f"fz{H}", drift=f"s_drift{H}", rng=rng)
        for fam in CLASS_FAMS[cls]:
            T[f"s_F{fam}"] = np.sign(T[f"F_{fam}"]).replace(0, np.nan)
            res["components"][f"{fam}:{cls}"] = paired(T, f"s_F{fam}", rng=rng)
        T["posB"] = ((T.pB - 0.5) / 0.05).clip(-1, 1)
        T["posA"] = T.s_A
        T["posD"] = T.s_drift5
        dD = book(T, "posD", rng)
        res["books"][f"B:{cls}"] = book_stats(book(T, "posB", rng), dD, rng)
        res["books"][f"A:{cls}"] = book_stats(book(T, "posA", rng), dD, rng)
        preds.append(T[["inst", "cls", "date", "A", "pB", "s_A", "s_B", "s_drift5", "fz5", "tb5"] + [f"F_{f}" for f in CLASS_FAMS[cls]]])
        print(cls, "done", flush=True)
    # multiplicity
    keys = list(res["cells"]); adj = holm(np.array([res["cells"][k]["p"] for k in keys]))
    for k, a in zip(keys, adj):
        c = res["cells"][k]; c["p_holm"] = float(a)
        c["gate"] = bool(c["ci"][0] > 0 and a < 0.05 and c["half_2019_22"] > 0 and c["half_2023_26"] > 0 and c["years_pos"] >= 5)
    bk = [k for k in res["books"] if k.startswith("B:")]; adjb = holm(np.array([res["books"][k]["p_diff"] for k in bk]))
    for k, a in zip(bk, adjb):
        res["books"][k]["p_holm"] = float(a); res["books"][k]["gate"] = bool(res["books"][k]["diff_ci"][0] > 0 and a < 0.05)
    ck = list(res["components"]); adjc = bh([res["components"][k]["p"] for k in ck])
    for k, a in zip(ck, adjc):
        c = res["components"][k]; c["q_bh"] = float(a)
        c["candidate"] = bool(a < 0.10 and c["paired"] > 0 and c["half_2019_22"] > 0 and c["half_2023_26"] > 0)
    pd.concat(preds).to_parquet(OUT / "preds.parquet")
    (OUT / "results.json").write_text(json.dumps(res, indent=1))
    for k, c in res["cells"].items():
        print(f"{k:9s} paired {c['paired']:+.4f} [{c['ci'][0]:+.3f},{c['ci'][1]:+.3f}] holm {c['p_holm']:.3f} halves {c['half_2019_22']:+.3f}/{c['half_2023_26']:+.3f} yrs {c['years_pos']}/{c['years']} z {c['z_side']:+.3f} vs drift {c['z_drift']:+.3f} hit {c['hit_honest_tb5']:.3f} long {c['long_share']:.2f} GATE {c['gate']}")
    for k, b in res["books"].items():
        print(f"book {k:9s} Sharpe {b['sharpe_model']:+.2f} vs drift {b['sharpe_drift']:+.2f} diff [{b['diff_ci'][0]:+.2f},{b['diff_ci'][1]:+.2f}] P(S>0) {b['P_sharpe_model_gt0']:.2f} P(beats drift) {b['P_beats_drift']:.2f}")
    for k, c in res["components"].items():
        print(f"comp {k:9s} paired {c['paired']:+.4f} [{c['ci'][0]:+.3f},{c['ci'][1]:+.3f}] q {c['q_bh']:.3f} halves {c['half_2019_22']:+.3f}/{c['half_2023_26']:+.3f} cand {c['candidate']}")
    for k, c in res["descriptive"].items():
        print(f"desc {k:14s} paired {c['paired']:+.4f} [{c['ci'][0]:+.3f},{c['ci'][1]:+.3f}]")


if __name__ == "__main__":
    main()
