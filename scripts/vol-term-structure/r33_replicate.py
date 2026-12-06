"""Section 33: are the round 2 passes big enough to use, and do they hold on markets never looked at? (owner go 2026-12-06)

Exploratory, not pre-registered beyond the book's section 33 brief (spec frozen there; nothing tuned here).

Part A (core 4, mode "A"):
  P2b  the same rows / target (+15..+60 min) / walk-forward / C search as p2_hazard.py, predictions kept. Models: base
       (hour + forecast size + release in window), full (section 31), slim (section 32 layer: base + level L|5m..L|1w +
       forecaster eca, ecb). Burst rate by decile of the predicted chance (pooled out-of-sample cut points) and the honest
       top tenth (threshold = the 90th pct of the model's own calibration-window predictions, per block).
       Usable if the slim layer's top tenth >= 2x the base rate.
  D2c  peak within 30 min, k = 15 / 30 / 60, as d2_curvature.py (C = 1.0), predictions kept. Rate by decile at k = 30 vs
       the ~63% base; usable if the top tenth >= base + 10 pp. Day-bootstrap lift and p at every k.
  Holm across round 2's 8 tests (P2a-d, D2a-d): per market p (bootstrap where it exists, else normal approx from the
       saved interval, else exact sign test on the block shares; tests that need every k take the largest p over k);
       per test p = the k-th smallest market p, k = markets the pass rule needs (2 for P2, 3 for D2a-c, 2 for D2d).
Part B (mode "B", 8 markets): the A1-A3 build is run first (a1_surface, a2_seasonal --run 3, a3_state_vars). Then P2b slim
  vs base (pass = interval clear of 0 and both halves > 0) and D2c peak30 at k = 15/30/60 (pass = gain > 0 in >= 80% of
  blocks at all three k). Replication confirmed if each passes on >= 6 of 8; 4-5 partial; <= 3 withdraws the layer.

    VTS_LINES=qlike python scripts/vol-term-structure/r33_replicate.py A
    VTS_LINES=qlike python scripts/vol-term-structure/r33_replicate.py B USDJPY AUDUSD ...
    python scripts/vol-term-structure/r33_replicate.py HOLM
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import math
import sys
import time

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import d2_curvature as D2
import l1_horizons as L1H
import p2_ablation as AB
import p2_hazard as P2
import u1_levels as U1
from common import NMIN, TABLES

RNG = np.random.default_rng(20261207)
HALF = P2.HALF
HRS = [f"hr_{h}" for h in range(8, 20)]
BASE = ["lsig", "rel60"] + HRS
SLIM = AB.GROUPS["level"] + AB.GROUPS["forecaster"]
FULL = AB.FULL
NB = 20000


def stats(y, pf, pb, dates):
    """log-loss lift of pf over pb (%), day bootstrap CI, halves, one-sided p (share of draws <= 0) + normal approx."""
    lf, lb = -np.log(np.where(y == 1, pf, 1 - pf)), -np.log(np.where(y == 1, pb, 1 - pb))
    ud, inv = np.unique(dates, return_inverse=True)
    sf, sb = np.bincount(inv, lf), np.bincount(inv, lb)
    bs = RNG.integers(0, len(ud), (NB, len(ud)))
    r = (1 - sf[bs].sum(1) / sb[bs].sum(1)) * 100
    h1 = dates < np.datetime64(HALF)
    half = [round(float((1 - lf[h].sum() / lb[h].sum()) * 100), 3) for h in (h1, ~h1)]
    lift = float((1 - lf.sum() / lb.sum()) * 100)
    sd = float(r.std())
    o = {"n": int(len(y)), "days": int(len(ud)), "base_rate_pct": round(float(y.mean() * 100), 2), "lift_pct": round(lift, 3),
         "ci": [round(float(np.percentile(r, 2.5)), 3), round(float(np.percentile(r, 97.5)), 3)], "halves": half,
         "p_boot": float((r <= 0).mean()), "p_normal": float(0.5 * math.erfc(lift / sd / math.sqrt(2))) if sd > 0 else None}
    o["pass"] = bool(o["ci"][0] > 0 and min(half) > 0)
    return o


def deciles(y, p, top_flag=None):
    q = np.quantile(p, np.linspace(0, 1, 11))
    d = np.clip(np.searchsorted(q, p, side="right") - 1, 0, 9)
    out = {"rate_pct": [round(float(y[d == k].mean() * 100), 2) for k in range(10)],
           "mean_pred_pct": [round(float(p[d == k].mean() * 100), 2) for k in range(10)], "n": [int((d == k).sum()) for k in range(10)]}
    if top_flag is not None:
        out["honest_top_tenth"] = {"rate_pct": round(float(y[top_flag].mean() * 100), 2), "share_rows_pct": round(float(top_flag.mean() * 100), 1),
                                   "rest_rate_pct": round(float(y[~top_flag].mean() * 100), 2)}
    return out


def walk_pred(D, ycol, models):
    """models: {tag: extra cols}; base always fitted. Same block / tr-va / C search as P2.walk. Rows: dropna over all cols."""
    allc = BASE + sorted({c for v in models.values() for c in v})
    D = D.dropna(subset=allc + [ycol]).copy()
    D[ycol] = D[ycol].astype(int)
    out = {t: [] for t in ["base", *models]}
    thr = {t: [] for t in ["base", *models]}
    ys, ds = [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) < 20 or len(cal) < 300 or cal[ycol].nunique() < 2:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        if len(tr) < 100 or len(va) < 50 or tr[ycol].nunique() < 2:
            continue
        for tag, extra in [("base", []), *models.items()]:
            cols = BASE + extra
            best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr[ycol].to_numpy(), va[cols].to_numpy(), C, 2, len(BASE)),
                                                       va[ycol].to_numpy()).mean())
            P = C1.fit_pred(cal[cols].to_numpy(), cal[ycol].to_numpy(), np.vstack([te[cols].to_numpy(), cal[cols].to_numpy()]), best, 2, len(BASE))[:, 1]
            out[tag].append(P[:len(te)])
            thr[tag].append(np.full(len(te), np.quantile(P[len(te):], 0.9)))
        ys.append(te[ycol].to_numpy())
        ds.append(te.date.to_numpy())
    y, dates = np.concatenate(ys), np.concatenate(ds)
    return y, dates, {t: np.concatenate(v) for t, v in out.items()}, {t: np.concatenate(v) for t, v in thr.items()}


def p2b(name, mode):
    t0 = time.time()
    D = AB.frame(name)
    res = {"instrument": name}
    if mode == "A":
        y, d, P, T = walk_pred(D, "y60", {"full": FULL, "slim": SLIM})        # full rows: reproduces section 31, slim kept share
        res["full_rows"] = {t: stats(y, P[t], P["base"], d) for t in ("full", "slim")}
        res["full_rows"]["slim_keeps_pct_of_full"] = round(res["full_rows"]["slim"]["lift_pct"] / res["full_rows"]["full"]["lift_pct"] * 100, 1)
        res["full_rows"]["deciles"] = {t: deciles(y, P[t], P[t] >= T[t]) for t in ("base", "full")}
    y, d, P, T = walk_pred(D, "y60", {"slim": SLIM})                            # slim's own rows: the headline
    res["slim"] = stats(y, P["slim"], P["base"], d)
    res["slim"]["deciles"] = {t: deciles(y, P[t], P[t] >= T[t]) for t in ("base", "slim")}
    top = res["slim"]["deciles"]["slim"]["honest_top_tenth"]["rate_pct"]
    res["slim"]["usable"] = {"top_tenth_pct": top, "base_rate_pct": res["slim"]["base_rate_pct"],
                             "ratio": round(top / res["slim"]["base_rate_pct"], 2), "rule_2x": bool(top >= 2 * res["slim"]["base_rate_pct"])}
    C1.log(f"  {name} P2b slim {json.dumps({k: v for k, v in res['slim'].items() if k != 'deciles'})}  {time.time() - t0:.0f}s")
    return res


def d2c(name):
    """D2c peak30 at k = 15/30/60, exactly d2_curvature.py's design, predictions kept."""
    t0 = time.time()
    X = C1.features(name)
    fc = U1.lines(name, X["dates"])
    V = L1H.Vol(X, fc)
    S = len(X["dates"])
    good = np.where(X["valid"] & np.isfinite(V.sig2))[0]
    MARKS, NMK = D2.MARKS, D2.NMK
    ss, mm = np.repeat(good, NMK), np.tile(MARKS, len(good))
    F = L1H.feats_intraday(V, ss, mm)
    F["s"], F["m"] = ss, mm
    F = F.replace([np.inf, -np.inf], np.nan).reset_index(drop=True)
    col = ((F["m"] - MARKS[0]) // 5).to_numpy()
    sF = F["s"].to_numpy()
    H = 30

    def grid(c):
        G = np.full((S, NMK), np.nan)
        G[sF, col] = F[c].to_numpy()
        return G
    R = grid(f"r{H}")
    lagH = np.full_like(R, np.nan)
    lagH[:, H // 5:] = R[:, :-(H // 5)]
    nxt = np.full_like(R, np.nan)
    nxt[:, :-(H // 5)] = R[:, H // 5:]
    rs, rj = np.where(np.isfinite(R) & np.isfinite(lagH) & np.isfinite(nxt) & (R > lagH) & (MARKS[None, :] >= 420) & (MARKS[None, :] + H <= NMIN))
    D = pd.DataFrame({"date": X["dates"][rs], "y": (nxt[rs, rj] < R[rs, rj]).astype(int), "lsig": np.log(V.sig2[rs]),
                      "lvl": R[rs, rj] - np.log(V.sig2[rs] / 22 * 1)})
    for w_ in (5, 15):
        D[f"a{w_}"] = grid(f"r{w_}")[rs, rj] - R[rs, rj]
    Rold = np.full_like(R, np.nan)
    Rold[:, H // 10:] = R[:, :-(H // 10)]
    D["aold"] = Rold[rs, rj] - R[rs, rj]
    del F
    hr = (MARKS[rj] // 60).clip(7, 19)
    for h in range(8, 20):
        D[f"hr_{h}"] = (hr == h).astype(float)
    base = ["lsig", "lvl", "a5", "a15", "aold"] + HRS
    res = {"instrument": name}
    for k in D2.KS:
        sp, cu = D2.sg(R, 2 * k // 5 + 1)
        D["sp"], D["cu"] = sp[rs, rj], cu[rs, rj]
        Dk = D.dropna()
        g, ys, ds, p1s, p2s, th = [], [], [], [], [], []
        for c0, tb, t1 in C1.blocks():
            cal, te = Dk[(Dk.date >= c0) & (Dk.date < tb)], Dk[(Dk.date >= tb) & (Dk.date < t1)]
            if len(cal) < 2000 or len(te) < 300:
                continue
            a1, a2 = base + ["sp"], base + ["sp", "cu"]
            P1 = C1.fit_pred(cal[a1].to_numpy(), cal.y.to_numpy(), te[a1].to_numpy(), 1.0, 2, len(base))
            P2_ = C1.fit_pred(cal[a2].to_numpy(), cal.y.to_numpy(), np.vstack([te[a2].to_numpy(), cal[a2].to_numpy()]), 1.0, 2, len(base))
            yt = te.y.to_numpy()
            g.append(1 - C1.ll_rows(P2_[:len(te)], yt).sum() / C1.ll_rows(P1, yt).sum())
            ys.append(yt), ds.append(te.date.to_numpy()), p1s.append(P1[:, 1]), p2s.append(P2_[:len(te), 1])
            th.append(np.full(len(te), np.quantile(P2_[len(te):, 1], 0.9)))
        y, d, p1, p2, thr = map(np.concatenate, (ys, ds, p1s, p2s, th))
        g = np.array(g)
        o = {"blocks": len(g), "share_positive": round(float((g > 0).mean()), 2), "mean_gain": round(float(g.mean() * 100), 3),
             "pass_block": bool((g > 0).mean() >= 0.8), **stats(y, p2, p1, d)}
        if k == 30:
            o["deciles"] = {"speed_only": deciles(y, p1), "with_curvature": deciles(y, p2, p2 >= thr)}
            top = o["deciles"]["with_curvature"]["honest_top_tenth"]["rate_pct"]
            o["usable"] = {"top_tenth_pct": top, "base_rate_pct": o["base_rate_pct"], "gap_pp": round(top - o["base_rate_pct"], 1),
                           "rule_10pp": bool(top >= o["base_rate_pct"] + 10)}
        res[f"k{k}"] = o
        C1.log(f"  {name} D2c k{k}: {json.dumps({a: b for a, b in o.items() if a != 'deciles'})}")
    res["pass"] = all(res[f"k{k}"]["pass_block"] for k in D2.KS)
    C1.log(f"  {name} D2c done {time.time() - t0:.0f}s")
    return res


def binom_p(n, k):
    """one-sided exact sign test: P(X >= k | n, 0.5)."""
    return float(sum(math.comb(n, i) for i in range(k, n + 1)) / 2 ** n)


def ci_p(lift, ci):
    sd = (ci[1] - ci[0]) / (2 * 1.96)
    return float(0.5 * math.erfc(lift / sd / math.sqrt(2))) if sd > 0 else 1.0


def holm():
    core = ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    A = {n: json.loads((TABLES / f"r33_partA_{n}.json").read_text()) for n in core}
    tests = {}
    hz = {n: json.loads((TABLES / f"p2_hazard_{n}.json").read_text()) for n in core}
    tests["P2a"] = ({n: min(ci_p(v["lift_pp"], v["ci"]) for v in hz[n]["P2a"].values() if v["ci"][1] > v["ci"][0]) for n in core}, 2,
                    "normal approx from the saved interval, best signal x window per market (favours P2a)")
    tests["P2b"] = ({n: max(A[n]["p2b"]["full_rows"]["full"]["p_boot"], 1 / NB) for n in core}, 2, "day bootstrap, 20,000 draws, full model +15..+60")
    tests["P2c"] = ({n: min(ci_p(hz[n]["P2c"][k]["lift_pct"], hz[n]["P2c"][k]["ci"]) for k in hz[n]["P2c"] if hz[n]["P2c"][k]) for n in core}, 2,
                    "normal approx from the saved interval, best window per market (favours P2c)")
    x = json.loads((TABLES / "p2_cross.json").read_text())["leaders"]
    tests["P2d"] = ({n: min(ci_p(L["followers"][n]["lift_pp"], L["followers"][n]["ci"]) for L in x.values() if n in L["followers"]) for n in core}, 2,
                    "normal approx from the saved interval, best leader per follower (favours P2d)")
    d2 = {n: json.loads((TABLES / f"d2_curvature_{n}.json").read_text()) for n in core}
    for t in ("D2a", "D2b"):
        tests[t] = ({n: max(binom_p(v["blocks"], round(v["share_positive"] * v["blocks"])) for v in d2[n][t].values()) for n in core}, 3,
                    "exact sign test on blocks, largest over k (rule needs every k)")
    tests["D2c"] = ({n: max(max(A[n]["d2c"][f"k{k}"]["p_boot"], 1 / NB) for k in D2.KS) for n in core}, 3,
                    "day bootstrap, 20,000 draws, largest over k = 15/30/60 (rule needs every k)")
    imp = json.loads((TABLES / "d2_implied.json").read_text())["instruments"]
    tests["D2d"] = ({n: min(max(binom_p(v["blocks"], round(v["share_positive"] * v["blocks"])) for v in hz_.values())
                            for hz_ in imp[n]["horizons"].values()) for n in imp}, 2, "exact sign test on blocks, largest over k, best horizon")
    rows = []
    for t, (pm, k, how) in tests.items():
        ps = sorted(pm.values())
        rows.append({"test": t, "market_p": {a: round(b, 6) for a, b in pm.items()}, "needs": k, "p_test": ps[k - 1], "how": how})
    order = sorted(range(len(rows)), key=lambda i: rows[i]["p_test"])
    m, stop = len(rows), False
    for rank, i in enumerate(order):
        thr = 0.05 / (m - rank)
        rej = (not stop) and rows[i]["p_test"] <= thr
        stop = stop or not rej
        rows[i]["holm_threshold"], rows[i]["holm_reject"] = round(thr, 5), bool(rej)
    out = {"alpha": 0.05, "tests": rows}
    (TABLES / "r33_holm.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    for r in rows:
        print(r["test"], r["p_test"], r["holm_threshold"], r["holm_reject"])


if __name__ == "__main__":
    mode, names = sys.argv[1], sys.argv[2:]
    if mode == "HOLM":
        holm()
        sys.exit()
    names = names or (["EURUSD", "GBPUSD", "GOLD", "NQ"] if mode == "A" else list(__import__("common").REPL))
    C1.LOG = open(C1.DATA / f"r33_{mode}_{'_'.join(names)}.log", "a", encoding="utf-8")
    for n in names:
        res = {"instrument": n, "mode": mode, "p2b": p2b(n, mode), "d2c": d2c(n)}
        (TABLES / f"r33_part{mode}_{n}.json").write_text(json.dumps(res, indent=1, default=float), encoding="utf-8")
