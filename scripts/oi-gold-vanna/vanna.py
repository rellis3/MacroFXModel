#!/usr/bin/env python3
"""oi-gold-vanna (forge/OI_GOLD_VANNA_PREREG.md): dealer-short vanna flow (V1 same day, V2 next day) and charm into expiry (V3) on gold OG monthlies.
    python scripts/oi-gold-vanna/vanna.py <dataDir> <outDir> [--controls-only]
dataDir = data/oi_gold_history (sessions_T1.jsonl, sessions_T2.jsonl: per-OI-date D records built by oi-profile-gold-history/prep.py).
--controls-only runs the positive control and the Greek sign check, nothing scored on real returns.
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import norm, spearmanr

D, OUT = Path(sys.argv[1]), Path(sys.argv[2])
CONTROLS_ONLY = "--controls-only" in sys.argv
OUT.mkdir(parents=True, exist_ok=True)
SEED, B, BLOCK, NPERM, BURN, LAM = 20261130, 2000, 5, 500, 60, 0.94
MINT = 1 / 365


def greeks(F, K, s, T):
    sq = s * np.sqrt(T)
    d1 = (np.log(F / K) + 0.5 * s * s * T) / sq
    d2 = d1 - sq
    vanna = -norm.pdf(d1) * d2 / s
    return norm.cdf(d1), vanna


def load_panel():
    recs = {}
    for f in ("sessions_T1.jsonl", "sessions_T2.jsonl"):   # T1 first: it wins on a duplicate D
        for line in open(D / f):
            r = json.loads(line)
            recs.setdefault(r["D"], r)
    rows, dropped = [], {"no_iv_or_short_T": 0}
    for Dd in sorted(recs):
        r = recs[Dd]
        ex = {}
        for e in r["expiries"]:
            if not e.get("iv") or not e.get("F") or e["T_D"] < MINT:
                dropped["no_iv_or_short_T"] += 1
                continue
            K = np.asarray(e["strikes"], float)
            c, p = np.asarray(e["c"], float), np.asarray(e["p"], float)
            dc, va = greeks(e["F"], K, e["iv"], e["T_D"])
            ex[e["code"]] = {"exp": e["exp_date"], "F": e["F"], "iv": e["iv"], "T": e["T_D"], "K": K, "c": c, "p": p,
                             "V": float(((c + p) * va).sum() * 100),
                             "otm_call_share": float(c[K > e["F"]].sum() / max(c[K > e["F"]].sum() + p[K < e["F"]].sum(), 1))}
        if ex:
            rows.append({"D": Dd, "ex": ex})
    return rows, dropped


def build_series(rows):
    out = []
    for a, b in zip(rows[:-1], rows[1:]):
        if np.busday_count(a["D"], b["D"]) > 3:
            continue   # a gap in the panel: no D->D+1 pair
        common = [k for k in a["ex"] if k in b["ex"]]
        if not common:
            continue
        front = min(common, key=lambda k: a["ex"][k]["exp"])
        H = sum(a["ex"][k]["V"] * (b["ex"][k]["iv"] - a["ex"][k]["iv"]) for k in common)
        out.append({"D": a["D"], "D1": b["D"], "front": front, "ret": np.log(b["ex"][front]["F"] / a["ex"][front]["F"]),
                    "div_front": b["ex"][front]["iv"] - a["ex"][front]["iv"], "H": H,
                    "V": sum(a["ex"][k]["V"] for k in a["ex"]), "otm_call_share": a["ex"][front]["otm_call_share"]})
    s = pd.DataFrame(out)
    # EWMA sigma of front log returns, using returns up to D only (the return ending at D is the previous row's)
    var, sig = None, []
    for i, r in enumerate(s.ret.values):
        sig.append(np.sqrt(var) if var is not None else np.nan)
        var = r * r if var is None else LAM * var + (1 - LAM) * r * r
    s["sig"] = sig
    s["y"] = s.ret / s.sig
    sdH = s.H.shift(1).rolling(BURN, min_periods=BURN).std()
    sdI = s.div_front.shift(1).rolling(BURN, min_periods=BURN).std()
    s["x"] = s.H / sdH
    s["z_iv"] = s.div_front / sdI
    s["x_prev"] = s.x.shift(1)
    s["year"] = s.D.str[:4]
    return s


def ols_c(y, z, x):
    X = np.column_stack([np.ones_like(y), z, x])
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    return beta


def block_idx(n, rng):
    k = int(np.ceil(n / BLOCK))
    st = rng.integers(0, n - BLOCK + 1, k)
    return (st[:, None] + np.arange(BLOCK)[None, :]).ravel()[:n]


def r3(x):
    return None if x is None or not np.isfinite(x) else round(float(x), 4)


def v1(s, ycol="y"):
    d = s.dropna(subset=[ycol, "x", "z_iv"]).reset_index(drop=True)
    y, z, x = d[ycol].values, d.z_iv.values, d.x.values
    b = ols_c(y, z, x)
    rng = np.random.default_rng(SEED)
    boot = np.array([ols_c(y[i], z[i], x[i])[2] for i in (block_idx(len(d), rng) for _ in range(B))])
    h = len(d) // 2
    halves = [ols_c(y[:h], z[:h], x[:h])[2], ols_c(y[h:], z[h:], x[h:])[2]]
    return d, {"c": r3(b[2]), "b_volspot": r3(b[1]), "ci": [r3(np.percentile(boot, 2.5)), r3(np.percentile(boot, 97.5))],
               "halves": [r3(v) for v in halves], "n": len(d), "first": d.D.iloc[0], "last": d.D.iloc[-1]}


def verdict_c(c, bar, perm_ok=True):
    lo, hi = c["ci"]
    if c["c"] >= bar and lo > 0 and all(v > 0 for v in c["halves"]) and perm_ok:
        return "VALIDATED"
    if lo > -bar and hi < bar:
        return "NULL"
    return "UNDERPOWERED"


def wilson(k, n, z=1.96):
    p = k / n
    den = 1 + z * z / n
    c = (p + z * z / (2 * n)) / den
    h = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
    return c - h, c + h


def charm(rows):
    byD = {r["D"]: r for r in rows}
    Ds = sorted(byD)
    exps = sorted({e["exp"] for r in rows for e in r["ex"].values()})
    out = []
    for E in exps:
        # D0 = last panel date with busday_count(D0, E) >= 5; Dend = last panel date before E carrying the same code
        cand0 = [d for d in Ds if np.busday_count(d, E) >= 5]
        if not cand0:
            continue
        D0 = cand0[-1]
        if np.busday_count(D0, E) > 7:
            continue
        code = next((k for k, e in byD[D0]["ex"].items() if e["exp"] == E), None)
        if code is None:
            continue
        ends = [d for d in Ds if D0 < d < E and code in byD[d]["ex"]]
        if not ends:
            continue
        Dend = ends[-1]
        e0 = byD[D0]["ex"][code]
        dt = (pd.Timestamp(Dend) - pd.Timestamp(D0)).days / 365
        T1 = max(e0["T"] - dt, 0.5 / 365)
        d_now, _ = greeks(e0["F"], e0["K"], e0["iv"], e0["T"])
        d_later, _ = greeks(e0["F"], e0["K"], e0["iv"], T1)
        # customer delta change from time decay (calls: N(d1); puts: N(d1)-1, the -1 cancels in the change)
        cust = float((e0["c"] * (d_later - d_now)).sum() + (e0["p"] * (d_later - d_now)).sum()) * 100
        trade = cust   # dealers short: their delta changes by -cust, so they trade +cust to stay flat
        ret = np.log(byD[Dend]["ex"][code]["F"] / e0["F"])
        out.append({"exp": E, "D0": D0, "Dend": Dend, "code": code, "trade_oz": trade, "ret": float(ret),
                    "hit": float(np.sign(trade) == np.sign(ret)) if trade != 0 and ret != 0 else np.nan})
    return pd.DataFrame(out)


def main():
    rows, dropped = load_panel()
    s = build_series(rows)
    res = {"seed": SEED, "B": B, "block": BLOCK, "panel_dates": len(rows), "pairs": len(s), "dropped": dropped,
           "burn_in_rows": int(s.x.isna().sum())}
    # controls (no real outcome)
    s["y_syn"] = s.y + 0.10 * s.x
    _, pc = v1(s, "y_syn")
    pc["pass"] = abs(pc["c"] - 0.10) <= 0.03
    res["positive_control"] = pc
    res["sign_check"] = {"corr_sign_V_vs_otm_call_share": r3(np.corrcoef(np.sign(s.V), s.otm_call_share)[0, 1]),
                         "share_days_V_pos": r3((s.V > 0).mean())}
    print("controls:", json.dumps({k: res[k] for k in ("positive_control", "sign_check")}))
    if CONTROLS_ONLY or not pc["pass"]:
        (OUT / "results.json").write_text(json.dumps(res, indent=1))
        sys.exit(0 if CONTROLS_ONLY else 2)

    d, c1 = v1(s)
    rng = np.random.default_rng(SEED)
    perm = []
    for _ in range(NPERM):
        xp = d.groupby("year").x.transform(lambda v: rng.permutation(v.values)).values
        perm.append(ols_c(d.y.values, d.z_iv.values, xp)[2])
    c1["perm_band"] = [r3(np.percentile(perm, 2.5)), r3(np.percentile(perm, 97.5))]
    c1["outside_perm"] = bool(c1["c"] > c1["perm_band"][1] or c1["c"] < c1["perm_band"][0])
    c1["verdict"] = verdict_c(c1, 0.05, c1["outside_perm"])
    c1["note"] = "CONTEXT: consistent with dealers net long the gold book" if c1["ci"][1] < 0 else None
    res["V1"] = c1

    d2 = s.dropna(subset=["x_prev", "y"]).reset_index(drop=True)
    ic = spearmanr(d2.x_prev, d2.y).statistic
    boot = []
    for _ in range(B):
        i = block_idx(len(d2), rng)
        boot.append(spearmanr(d2.x_prev.values[i], d2.y.values[i]).statistic)
    h = len(d2) // 2
    c2 = {"c": r3(ic), "ci": [r3(np.percentile(boot, 2.5)), r3(np.percentile(boot, 97.5))],
          "halves": [r3(spearmanr(d2.x_prev[:h], d2.y[:h]).statistic), r3(spearmanr(d2.x_prev[h:], d2.y[h:]).statistic)], "n": len(d2)}
    c2["verdict"] = verdict_c(c2, 0.05)
    c2["note"] = "CONTEXT: consistent with dealers net long the gold book" if c2["ci"][1] < 0 else None
    res["V2"] = c2

    ch = charm(rows)
    chv = ch.dropna(subset=["hit"]).reset_index(drop=True)
    k, n = int(chv.hit.sum()), len(chv)
    lo, hi = wilson(k, n)
    hh = n // 2
    halves = [chv.hit[:hh].mean(), chv.hit[hh:].mean()]
    v3 = {"hit": r3(k / n), "wilson": [r3(lo), r3(hi)], "halves": [r3(v) for v in halves], "n": n,
          "share_trade_buy": r3((chv.trade_oz > 0).mean()), "share_ret_up": r3((chv.ret > 0).mean())}
    if k / n >= 0.65 and lo > 0.5 and all(v >= 0.55 for v in halves):
        v3["verdict"] = "VALIDATED"
    elif hi < 0.65:
        v3["verdict"] = "NULL"
    else:
        v3["verdict"] = "UNDERPOWERED"
    v3["note"] = "CONTEXT: consistent with dealers net long the gold book" if hi < 0.5 else None
    res["V3"] = v3
    ch.to_csv(OUT / "charm_windows.csv", index=False)

    # reported, not gated
    rep = {}
    d["Vt"] = pd.qcut(d.V.abs(), 3, labels=["low", "mid", "high"])
    rep["c_by_absV_tercile"] = {str(t): r3(ols_c(g.y.values, g.z_iv.values, g.x.values)[2]) for t, g in d.groupby("Vt", observed=True)}
    rep["b_volspot"] = c1["b_volspot"]
    rep["share_days_V_pos"] = res["sign_check"]["share_days_V_pos"]
    rep["median_abs_H_oz"] = r3(s.H.abs().median())
    res["reported"] = rep
    (OUT / "results.json").write_text(json.dumps(res, indent=1, default=str))
    for k_ in ("V1", "V2", "V3"):
        print(k_, json.dumps(res[k_]))
    print("reported", json.dumps(rep))


if __name__ == "__main__":
    main()
