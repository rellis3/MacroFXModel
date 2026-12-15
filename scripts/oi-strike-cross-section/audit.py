#!/usr/bin/env python3
"""Bug audit + descriptive decomposition (POST-HOC, results seen; no verdict rests on this).  python audit.py <dataRoot> <outDir>"""
import json
import sys
from pathlib import Path
import numpy as np
import pandas as pd
ROOT, OUTD = Path(sys.argv[1]), Path(sys.argv[2])
sys.argv = ["score.py", str(ROOT), "own", "--import"]
src = (Path(__file__).parent / "score.py").read_text(encoding="utf8").rsplit('\npower() if', 1)[0]
exec(src)                                          # reuse the registered model code unchanged
rng = np.random.default_rng(SEED)
out = {}

# 1. Independent recompute of 300 own touches from raw files: own loop, own strike arithmetic, no shared code
raw = {}
for line in open(D / "strikes.jsonl"):
    r = json.loads(line)
    raw[(r["fk"], r["date"])] = r
own = prep(pd.read_parquet(D / "own_outcomes.parquet"))
m1 = {f: pd.read_parquet(ROOT / "data/oi_profile_lines/m1" / f"{f}.parquet") for f in own.fk.unique()}
bad = dict(res=0, strike=0, move=0); n = 0
for e in own[own.touched].sample(300, random_state=SEED).itertuples():
    r = raw[(e.fk, e.date)]
    t0 = pd.Timestamp(r["savedAtMs"], unit="ms", tz="UTC").ceil("min")
    b = m1[e.fk].loc[t0:pd.Timestamp(e.date + " 21:59", tz="Europe/London").tz_convert("UTC")]
    U, L = r["U"], e.price
    px = [(1 / e.k if r["inv"] else e.k) - l["off"] for l in r["legs"] if e.k in l["k"]]
    if not (min(px) - 1e-9 <= L <= max(px) + 1e-9):
        bad["strike"] += 1
    up = L > b.open.iloc[0]
    state, res, after = "wait", "none", []
    for o, h, l in zip(b.open, b.high, b.low):
        hit = h >= L - 1e-9 * U if up else l <= L + 1e-9 * U
        if state == "wait":
            if not hit:
                continue
            state = "on"
            if (h >= L + .25 * U) if up else (l <= L - .25 * U):
                res = "through"
            continue
        if len(after) < 60:
            after.append((h, l))
        if res == "none":
            t, k = (h >= L + .25 * U, l <= L - .25 * U) if up else (l <= L - .25 * U, h >= L + .25 * U)
            res = "both" if t and k else "through" if t else "back" if k else "none"
    n += 1
    bad["res"] += res != e.res
    if not np.isnan(e.back60):
        hh, ll = max(x[0] for x in after), min(x[1] for x in after)
        bad["move"] += abs((max(L - ll, 0) + max(hh - L, 0)) / U - (e.back60 + e.thru60)) > 1e-6
out["recompute"] = dict(checked=n, mismatches=bad)

# 2. are strikes placed right? OI-heavy strikes should be listed multiples and the book should straddle spot
hist = prep(pd.read_parquet(D / "hist_outcomes.parquet"))
out["hold_rate"] = {s: round(float(d[d.touched].hold.mean()), 4) for s, d in (("own", own), ("hist", hist))}

# 3. coefficients taken apart
def lead(d, y, cols):
    d = d[d.touched & d[y].notna() & d.has_near & d.has_far]
    M = np.column_stack([d[c].to_numpy(float) for c in cols] + base(d, False))
    e = np.linalg.lstsq(M, d[y].to_numpy(float), rcond=None)[0][: len(cols)]
    g, u = pd.factorize(d.date)
    XX = np.stack([M[g == i].T @ M[g == i] for i in range(len(u))]); Xy = np.stack([M[g == i].T @ d[y].to_numpy(float)[g == i] for i in range(len(u))])
    W = np.stack([np.bincount(rng.integers(0, len(u), len(u)), minlength=len(u)) for _ in range(1000)]).astype(float)
    bt = np.linalg.solve(np.tensordot(W, XX, 1) + 1e-9 * np.eye(M.shape[1]), (W @ Xy)[..., None])[:, : len(cols), 0]
    return {c: [round(float(e[i]), 3)] + [round(float(z), 3) for z in np.percentile(bt[:, i], [2.5, 97.5])] for i, c in enumerate(cols)} | {"n": len(d)}
out["near_far"] = {}
for s, d in (("own", own), ("hist", hist)):
    grp = {"all": d, "index": d[d.fk.isin(["NQ", "US30", "SPX500", "US2000"])], "fx": d[~d.fk.isin(["NQ", "US30", "SPX500", "US2000", "GOLD"])], "gold": d[d.fk == "GOLD"],
           "PIN": d[d.regime == "PIN"], "BREAKOUT": d[d.regime == "BREAKOUT"]}
    for g, x in grp.items():
        out["near_far"][f"{s} {g}"] = {y: lead(x, y, ["r_near", "r_far"]) for y in ("hold", "move")}

# 4. "a few good walls": only the very largest strikes
out["giants"] = {}
for s, d in (("own", own), ("hist", hist)):
    d = d.copy(); d["share"] = d["size"] / d.groupby(["fk", "date"])["size"].transform("sum")
    for nm, m in (("share of session gamma 20%+", d.share >= .2), ("share 30%+", d.share >= .3), ("largest strike", d.r_size == 1)):
        d["flag"] = m.astype(float); r = {}
        for y in ("hold", "move"):
            q = d[d.touched & d[y].notna()]
            M = np.column_stack([q.flag] + base(q, False)); v = q[y].to_numpy(float)
            g, u = pd.factorize(q.date); XX = np.stack([M[g == i].T @ M[g == i] for i in range(len(u))]); Xy = np.stack([M[g == i].T @ v[g == i] for i in range(len(u))])
            W = np.stack([np.bincount(rng.integers(0, len(u), len(u)), minlength=len(u)) for _ in range(1000)]).astype(float)
            bt = np.linalg.solve(np.tensordot(W, XX, 1) + 1e-9 * np.eye(M.shape[1]), (W @ Xy)[..., None])[:, 0, 0]
            r[y] = [round(float(np.linalg.lstsq(M, v, rcond=None)[0][0]), 3)] + [round(float(z), 3) for z in np.percentile(bt, [2.5, 97.5])]
        out["giants"][f"{s} {nm}"] = dict(n=int((m & d.touched).sum()), **r)

# 5. the map: BH at 0.10 within each data set
out["map_bh"] = {}
for s in ("own", "hist"):
    mp = [x for x in json.loads((OUTD / f"score_{s}.json").read_text())["map"] if "p" in x]
    mp.sort(key=lambda x: x["p"]); k = max([i + 1 for i, x in enumerate(mp) if x["p"] <= .10 * (i + 1) / len(mp)], default=0)
    out["map_bh"][s] = dict(cells=len(mp), survive=[f"{x['attr']}: {x['value']} {x['slope_hold']:+.3f} p {x['p']:.4f}" for x in mp[:k]], lowest=[f"{x['attr']}: {x['value']} {x['slope_hold']:+.3f} p {x['p']:.3f}" for x in mp[:4]])
(OUTD / "audit.json").write_text(json.dumps(out, indent=1))
print(json.dumps(out, indent=1))
