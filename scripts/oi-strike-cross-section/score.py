#!/usr/bin/env python3
"""oi-strike-cross-section: the six registered cells per data set, their controls and the descriptive map.
  python score.py <dataRoot> own|hist --power              null draws only (other-session price paths): bias, SE, MDE. No real outcome is read.
  python score.py <dataRoot> own|hist --outcomes <outDir>  the registered run
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT, SRC = Path(sys.argv[1]), sys.argv[2]
D = ROOT / "data" / "oi_strike_xs"
SEED, B, PERM = 20261215, 2000, 500
BAR = {"hold": 0.10, "move": 0.10}
Q = ["Q1", "Q2", "Q3"]


def prep(df):
    df = df.copy()
    df["hold"] = np.where(df.res == "back", 1.0, np.where(df.res == "through", 0.0, np.nan)) if "res" in df else np.nan
    df["move"] = np.log(np.maximum(df.back60 + df.thru60, .01) / df.exp60) if "back60" in df else np.nan
    df["pin"] = (df.regime == "PIN").astype(float)
    df["week"] = pd.to_datetime(df.date).dt.strftime("%G-%V")
    return df


def base(df, rnd):
    X = [np.ones(len(df)), df.side.to_numpy(float)]
    b = np.digitize(df.x.abs(), [.5, 1., 1.5])
    X += [(b == i).astype(float) for i in (1, 2, 3)]
    X += [(df.fk == f).to_numpy(float) for f in sorted(df.fk.unique())[1:]]
    if rnd:
        X.append(df["round"].to_numpy(float))
    return X


def design(df, q, rnd=False):
    X = base(df, rnd)
    if q == "Q1":
        lead, c = [df.r_size], [1]
    elif q == "Q2":
        lead, c = [df.r_near, df.r_far], [1, -1]
    else:
        lead, c = [df.r_size * df.pin, df.r_size * (1 - df.pin), df.pin], [1, -1, 0]
    M = np.column_stack([np.asarray(z, float) for z in lead] + X)
    return M, np.array(c + [0] * len(X), float)


def rows(df, q, y):
    m = df.touched & df[y].notna()
    if q == "Q2":
        m &= df.has_near & df.has_far
    return df[m]


def coef(df, q, y, rnd=False):
    M, c = design(df, q, rnd)
    return float(c @ np.linalg.lstsq(M, df[y].to_numpy(float), rcond=None)[0])


def boot(df, q, y, cl, rng):
    M, c = design(df, q)
    v = df[y].to_numpy(float)
    g, u = pd.factorize(df[cl])
    k, n = M.shape[1], len(u)
    XX, Xy = np.zeros((n, k, k)), np.zeros((n, k))
    for i in range(n):
        m = M[g == i]
        XX[i], Xy[i] = m.T @ m, m.T @ v[g == i]
    W = np.stack([np.bincount(rng.integers(0, n, n), minlength=n) for _ in range(B)]).astype(float)
    A = np.tensordot(W, XX, 1) + 1e-9 * np.eye(k)
    return np.linalg.solve(A, (W @ Xy)[..., None])[..., 0] @ c


def ci(b):
    return [float(z) for z in np.percentile(b, [2.5, 97.5])]


def power():
    fs = sorted(D.glob(f"{SRC}_shift*.parquet"))
    out, rng = {}, np.random.default_rng(SEED)
    dfs = [prep(pd.read_parquet(f)) for f in fs]
    for q in Q:
        for y in BAR:
            e = [coef(rows(d, q, y), q, y) for d in dfs]
            bs = [float(np.std(boot(rows(d, q, y), q, y, "date", rng))) for d in dfs[:3]]
            se = max(np.std(e, ddof=1), np.mean(bs))
            out[f"{q}-{y}"] = dict(draws=len(e), n=int(np.mean([len(rows(d, q, y)) for d in dfs])), null_mean=round(float(np.mean(e)), 4),
                                   null_sd=round(float(np.std(e, ddof=1)), 4), boot_se=round(float(np.mean(bs)), 4), mde=round(2.8 * float(se), 4), bar=BAR[y])
    # positive control: plant +0.10 hold (smallest to largest strike) into the null draws; the pipeline must read ~0.10 back
    got = []
    for d in dfs:
        g = rows(d, "Q1", "hold").copy()
        add, u = .10 * (g.r_size - .5), rng.random(len(g))
        g["hold"] = np.where(add > 0, np.where((g.hold == 0) & (u < add / (1 - g.hold.mean())), 1., g.hold), np.where((g.hold == 1) & (u < -add / g.hold.mean()), 0., g.hold))
        got.append(coef(g, "Q1", "hold"))
    out["planted_0.10"] = round(float(np.mean(got)), 4)
    print(json.dumps(out, indent=1))
    (D / f"{SRC}_power.json").write_text(json.dumps(out, indent=1))


def holm(p):
    o, r, m = sorted(p, key=p.get), {}, 0.
    for i, k in enumerate(o):
        m = max(m, min(1., (len(o) - i) * p[k]))
        r[k] = m
    return r


def score(outdir):
    rng = np.random.default_rng(SEED)
    df = prep(pd.read_parquet(D / f"{SRC}_outcomes.parquet"))
    pw = json.loads((D / f"{SRC}_power.json").read_text())
    dates = np.array(sorted(df.date.unique()))
    h1 = set(dates[: len(dates) // 2])
    cells = {}
    for q in Q:
        for y in BAR:
            d = rows(df, q, y)
            est = coef(d, q, y)
            bd, bw = boot(d, q, y, "date", rng), boot(d, q, y, "week", rng)
            halves = [coef(d[d.date.isin(h1)], q, y), coef(d[~d.date.isin(h1)], q, y)]
            by = {}
            for f, g in d.groupby("fk"):
                if len(g) >= 40 and (q != "Q3" or g.pin.sum() >= 10 <= (1 - g.pin).sum()):
                    by[f] = round(coef(g, q, y), 4)
            cells[f"{q}-{y}"] = dict(n=len(d), dates=int(d.date.nunique()), est=est, ci=ci(bd), ci_week=ci(bw), se=float(np.std(bd)),
                                     p=float(min(1, 2 * min((bd <= 0).mean(), (bd >= 0).mean()) + 1 / B)), halves=halves, by_market=by,
                                     round_controlled=coef(d, q, y, True), mde=max(pw[f"{q}-{y}"]["mde"], 2.8 * float(np.std(bd))), bar=BAR[y])
    # shuffled strike sizes: permute the size columns among ALL of the session's cells, touched or not
    df = df.sort_values(["fk", "date"]).reset_index(drop=True)
    cols = ["r_size", "r_near", "r_far"]
    V, gid = df[cols].to_numpy(), df.groupby(["fk", "date"]).ngroup().to_numpy()
    perm = {k: [] for k in cells}
    for _ in range(PERM):
        o = np.lexsort((rng.random(len(df)), gid))
        s = df.copy()
        s[cols] = V[o]
        for q in Q:
            for y in BAR:
                perm[f"{q}-{y}"].append(coef(rows(s, q, y), q, y))
    H = holm({k: c["p"] for k, c in cells.items()})
    for k, c in cells.items():
        P = np.array(perm[k])
        c["perm_pctile"] = float(100 * (P < c["est"]).mean())
        c["perm_mean_sd"] = [float(P.mean()), float(P.std())]
        c["holm_p"] = H[k]
        s = np.sign(c["est"])
        same = sum(np.sign(v) == s for v in c["by_market"].values())
        g = dict(size=abs(c["est"]) >= c["bar"], ci=c["ci"][0] * c["ci"][1] > 0, ci_week=c["ci_week"][0] * c["ci_week"][1] > 0, holm=H[k] < .05,
                 halves=bool(np.sign(c["halves"][0]) == s == np.sign(c["halves"][1])), markets=same >= 2 / 3 * len(c["by_market"]),
                 shuffle=c["perm_pctile"] > 97.5 or c["perm_pctile"] < 2.5,
                 round=bool(np.sign(c["round_controlled"]) == s and abs(c["round_controlled"]) >= abs(c["est"]) / 2))
        c["same_sign_markets"] = f"{same}/{len(c['by_market'])}"
        c["gates"] = {a: bool(b) for a, b in g.items()}
        lo, hi = min(c["ci"][0], c["ci_week"][0]), max(c["ci"][1], c["ci_week"][1])
        c["verdict"] = "validated" if all(g.values()) else "null" if lo > -c["bar"] and hi < c["bar"] and c["mde"] <= c["bar"] else "underpowered"
    # descriptive map: thirds of size, per attribute
    t = df[df.touched].copy()
    t["third"] = pd.cut(t.r_size, [-.01, 1 / 3, 2 / 3, 1.01], labels=["small", "mid", "big"]).astype(str)
    t["dist"] = np.digitize(t.x.abs(), [.5, 1.])
    t["near_share"] = np.where(t["size"] > 0, t.near / t["size"], 0)
    t["group"] = t.fk.map(lambda f: "index" if f in ("NQ", "US30", "SPX500", "US2000") else "gold" if f == "GOLD" else "fx")
    attr = {"all": pd.Series("all", t.index), "regime": t.regime, "group": t.group, "expiry": pd.Series(np.where(t.near_share >= .5, "mostly 0-7 DTE", "mostly 8+ DTE"), t.index),
            "type": pd.Series(np.where(t.call_share >= .7, "call heavy", np.where(t.call_share <= .3, "put heavy", "mixed")), t.index),
            "oi_change": pd.Series(np.where(t.doi > .05, "growing 5%+", np.where(t.doi < -.05, "shrinking 5%+", "flat")), t.index),
            "distance": pd.Series(np.array(["0.25-0.5", "0.5-1", "1-2"])[t.dist], t.index), "regime x expiry": t.regime + " / " + np.where(t.near_share >= .5, "0-7", "8+")}
    mp = []
    for a, col in attr.items():
        for v, g in t.groupby(col):
            r = dict(attr=a, value=v)
            for th in ("small", "mid", "big"):
                z = g[g.third == th]
                r[th] = dict(n=int(z.hold.notna().sum()), hold=round(100 * float(z.hold.mean()), 1), move=round(float(np.exp(z.move.median())), 3),
                             back=round(float(z.back60.median()), 3), thru=round(float(z.thru60.median()), 3))
            d = g[g.hold.notna()]
            if len(d) >= 80:
                b = boot(d, "Q1", "hold", "date", rng)
                r["slope_hold"], r["slope_ci"] = round(coef(d, "Q1", "hold"), 4), [round(z, 4) for z in ci(b)]
                r["p"] = float(min(1, 2 * min((b <= 0).mean(), (b >= 0).mean()) + 1 / B))
            mp.append(r)
    res = t.res.value_counts().to_dict()
    out = dict(src=SRC, seed=SEED, B=B, perms=PERM, dates=[str(dates[0]), str(dates[-1]), len(dates)], touches=int(len(t)), race=res, cells=cells, map=mp)
    Path(outdir).mkdir(parents=True, exist_ok=True)
    (Path(outdir) / f"score_{SRC}.json").write_text(json.dumps(out, indent=1))
    for k, c in cells.items():
        print(k, c["verdict"], "n", c["n"], "est %.3f ci %.3f %.3f wk %.3f %.3f mde %.3f holm %.3f perm %.1f" % (c["est"], *c["ci"], *c["ci_week"], c["mde"], c["holm_p"], c["perm_pctile"]),
              "halves %.3f %.3f" % tuple(c["halves"]), "mk", c["same_sign_markets"], "rnd %.3f" % c["round_controlled"], [a for a, b in c["gates"].items() if not b])
    print(res)


power() if "--power" in sys.argv else score(sys.argv[sys.argv.index("--outcomes") + 1])
