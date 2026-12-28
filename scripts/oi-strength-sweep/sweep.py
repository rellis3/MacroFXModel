#!/usr/bin/env python3
"""oi-strength-sweep (EXPLORATORY, not pre-registered). Owner 2026-12-28: do option levels ABOVE a strength cut-off react when price first touches them?
Own nightly captures only. Touches, cells and outcomes are scripts/oi-strike-cross-section/build.py, unchanged.

  python sweep.py <dataRoot> <outDir>

Cut-offs (fixed here before any outcome was read; every one is reported):
  gamma share  the level's share of the session's listed gamma within 2 sigma        >= 5, 10, 15, 20, 30, 40 %
  near share   same, counting only options with 0-7 days left                         >= 10, 20, 30 %
  OI share     share of the session's open interest (contracts)                       >= 10, 20, 30 %
  rank         largest, two largest, three largest of the session; top quarter, top tenth
Outcomes at the first touch:
  hold    1 = price went 0.25 sigma back before 0.25 sigma through
  move    log of the next 60 minutes' range over the normal range for that market and hour
  bounce  how far price closed back from the level 60 minutes later, in sigma (negative = went through)
Effect = flagged level minus the other levels, with the base controls of the parent study (side, distance band, market).
Controls: date-cluster bootstrap B 2000; the flag handed to random other levels of the same session (500); the same flags on other days' price paths.
A cut-off with under 40 flagged touches is listed as too few. Benjamini-Hochberg at 10% over every scored cell. Seed 20261228.
"""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
ROOT, OUTD = Path(sys.argv[1]), Path(sys.argv[2])
D = ROOT / "data" / "oi_strike_xs"
SEED, B, PERM, MINN = 20261228, 2000, 500, 40
IDX = ("NQ", "US30", "SPX500", "US2000")
Y = ("hold", "move", "bounce")


def prep(f):
    d = pd.read_parquet(f).sort_values(["fk", "date", "cell"]).reset_index(drop=True)
    d["hold"] = np.where(d.res == "back", 1.0, np.where(d.res == "through", 0.0, np.nan))
    d["move"] = np.log(np.maximum(d.back60 + d.thru60, .01) / d.exp60)
    d["bounce"] = d.net60
    g = d.groupby(["fk", "date"])
    d["sh"], d["sh_near"], d["sh_oi"] = d["size"] / g["size"].transform("sum"), d.near / g.near.transform("sum").replace(0, np.nan), d.oi / g.oi.transform("sum")
    d["rk"] = g["size"].rank(ascending=False, method="first")
    return d


def flags(d):
    F = {f"gamma share {c}%+": d.sh >= c / 100 for c in (5, 10, 15, 20, 30, 40)}
    F.update({f"near-dated share {c}%+": d.sh_near.fillna(0) >= c / 100 for c in (10, 20, 30)})
    F.update({f"OI share {c}%+": d.sh_oi >= c / 100 for c in (10, 20, 30)})
    F.update({"largest level": d.rk == 1, "two largest": d.rk <= 2, "three largest": d.rk <= 3, "top quarter": d.r_size >= .75, "top tenth": d.r_size >= .9})
    return {k: v.to_numpy(bool) for k, v in F.items()}


def X(d):
    b = np.digitize(d.x.abs(), [.5, 1., 1.5])
    return np.column_stack([np.ones(len(d)), d.side.to_numpy(float)] + [(b == i).astype(float) for i in (1, 2, 3)] +
                           [(d.fk == f).to_numpy(float) for f in sorted(d.fk.unique())[1:]])


def eff(v, M, fl):
    return float(np.linalg.lstsq(np.column_stack([fl.astype(float), M]), v, rcond=None)[0][0])


def boot(v, M, fl, dates, rng):
    A = np.column_stack([fl.astype(float), M]); g, u = pd.factorize(dates); n, k = len(u), A.shape[1]
    XX, Xy = np.zeros((n, k, k)), np.zeros((n, k))
    for i in range(n):
        m = A[g == i]; XX[i], Xy[i] = m.T @ m, m.T @ v[g == i]
    W = np.stack([np.bincount(rng.integers(0, n, n), minlength=n) for _ in range(B)]).astype(float)
    return np.linalg.solve(np.tensordot(W, XX, 1) + 1e-9 * np.eye(k), (W @ Xy)[..., None])[..., 0][:, 0]


rng = np.random.default_rng(SEED)
real = prep(D / "own_outcomes.parquet")
shifts = [prep(f) for f in sorted(D.glob("own_shift*.parquet"))]
out = dict(slug="oi-strength-sweep", status="EXPLORATORY, not pre-registered", seed=SEED, B=B, perms=PERM, dates=[real.date.min(), real.date.max(), int(real.date.nunique())],
           touches=int(real.touched.sum()), cells=[])
for scope in ("all markets", "indices"):
    sel = lambda d: d if scope == "all markets" else d[d.fk.isin(IDX)].reset_index(drop=True)
    d = sel(real); F = flags(d); gid = d.groupby(["fk", "date"]).ngroup().to_numpy()
    SF = [(s, flags(s)) for s in map(sel, shifts)]
    perms = [np.lexsort((rng.random(len(d)), gid)) for _ in range(PERM)]
    for y in Y:
        q = (d.touched & d[y].notna()).to_numpy(); t = d[q]; v, M, dates = t[y].to_numpy(float), X(t), t.date.to_numpy()
        for name, fl in F.items():
            f = fl[q]; n1 = int(f.sum())
            c = dict(scope=scope, outcome=y, cut=name, n=int(q.sum()), flagged=n1, flagged_mean=None if not n1 else round(float(v[f].mean()), 4), rest_mean=round(float(v[~f].mean()), 4))
            if n1 >= MINN and (~f).sum() >= MINN:
                e = eff(v, M, f); bs = boot(v, M, f, dates, rng)
                P = np.array([eff(v, M, fl[o][q]) for o in perms])
                sh = []
                for s, sf in SF:
                    qs = (s.touched & s[y].notna()).to_numpy(); ts = s[qs]
                    if sf[name][qs].sum() >= 10: sh.append(eff(ts[y].to_numpy(float), X(ts), sf[name][qs]))
                h = np.sort(np.unique(dates)); h1 = np.isin(dates, h[: len(h) // 2])
                halves = [round(eff(v[m], M[m], f[m]), 4) if f[m].sum() >= 10 else None for m in (h1, ~h1)]
                c.update(est=round(e, 4), ci=[round(float(z), 4) for z in np.percentile(bs, [2.5, 97.5])], se=round(float(bs.std()), 4), mde=round(2.8 * float(bs.std()), 4),
                         p=float(min(1, 2 * min((bs <= 0).mean(), (bs >= 0).mean()) + 1 / B)), random_level_mean=round(float(P.mean()), 4),
                         random_level_95=[round(float(z), 4) for z in np.percentile(P, [2.5, 97.5])], random_level_pctile=round(float(100 * (P < e).mean()), 1),
                         other_day_mean=round(float(np.mean(sh)), 4) if sh else None, halves=halves)
            else:
                c["note"] = "too few"
            out["cells"].append(c)
sc = [c for c in out["cells"] if "p" in c]
o = sorted(sc, key=lambda c: c["p"]); m = len(o); keep = 0
for i, c in enumerate(o, 1):
    if c["p"] <= .10 * i / m: keep = i
for i, c in enumerate(o, 1): c["bh10"] = i <= keep
out["scored"], out["bh_survivors"] = m, keep
OUTD.mkdir(parents=True, exist_ok=True)
(OUTD / "results.json").write_text(json.dumps(out, indent=1))
for c in out["cells"]:
    print(f"{c['scope'][:3]} {c['outcome']:6} {c['cut']:22} n {c['flagged']:4}/{c['n']:4} flag {c['flagged_mean']} rest {c['rest_mean']}", end=" ")
    print("too few" if "note" in c else f"est {c['est']:+.3f} ci [{c['ci'][0]:+.3f},{c['ci'][1]:+.3f}] p {c['p']:.3f} rand {c['random_level_mean']:+.3f} pct {c['random_level_pctile']} other-day {c['other_day_mean']} halves {c['halves']} bh {c['bh10']}")
print("scored", m, "BH survivors", keep)
