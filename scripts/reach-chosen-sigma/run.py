"""Scores forge/REACH_CHOSEN_SIGMA_PREREG.md.   python scripts/reach-chosen-sigma/run.py"""
import json
import re
from pathlib import Path
import numpy as np
import pandas as pd
import psutil
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
SEED, B, BLOCK = 20261230, 2000, 20
OUT = Path("analysis/output/reach-chosen-sigma")
P = json.loads(re.search(r"REACH_PARAMS = (\{.*\});", Path("js/levelReachParams.js").read_text(encoding="utf-8")).group(1))
C = pd.read_parquet("analysis/output/big-day-tomorrow/chosen.parquet")[["inst", "date", "sig_ch"]]
C["inst"] = C.inst.replace({"DOW": "US30"})
L = pd.concat([pd.read_parquet(f, columns=["date", "h", "dist", "t_min", "used", "D", "sig", "oos", "v05", "v1", "v2", "v4", "vend", "inst", "cls"])
               for f in sorted(Path("data/levels/p2").glob("*_levels.parquet"))], ignore_index=True)
L["inst"] = L.inst.replace({"DOW": "US30"})
L = L[(L.date >= "2022-01-01") & (L.date <= "2026-08-20") & (L.oos == 1)]
d0 = L.dist.abs()
L = L[(d0 >= 0.05) & (d0 <= 3)]
n0 = len(L)
L = L.merge(C, on=["inst", "date"], how="inner")
L = L[(L.sig_ch > 0) & (L.sig > 0)].reset_index(drop=True)
print("rows", n0, "with a chosen sigma", len(L), "instruments", L.inst.nunique(), flush=True)
k = (L.sig / L.sig_ch).to_numpy()
print("k (plain / chosen): median %.3f, 5th %.3f, 95th %.3f" % tuple(np.percentile(k, [50, 5, 95])))
HZ = {"end": ("vend", None), "30": ("v05", 30), "60": ("v1", 60), "120": ("v2", 120), "240": ("v4", 240)}
d, used, h, cls = L.dist.abs().to_numpy(), L.used.to_numpy(), L.h.to_numpy(), L.cls.to_numpy()
ext = (np.sign(L.dist.to_numpy()) == np.sign(L.D.to_numpy())).astype(float)
tm = L.t_min.to_numpy()


def m1(hz, kk):
    m, v = P["horizons"][hz], np.clip(L[HZ[hz][0]].to_numpy(), 1e-6, None)
    c = m["coef"]
    z = d * kk / np.sqrt(v)
    s = m["intercept"] + c["z"] * z + c["lz"] * np.log(np.clip(z, 1e-3, None)) + c["lv"] * np.log(np.clip(v, 1e-4, None)) + c["used"] * used * kk + c["ext"] * ext
    for q in P["hours_fitted"]:
        s = s + c[f"h_{q}"] * (h == q)
    for q in P["classes"]:
        s = s + c[f"c_{q}"] * (cls == q)
    return 1 / (1 + np.exp(-s))


dates = np.sort(L.date.unique())
nd = len(dates)
di = pd.Series(np.arange(nd), index=dates)[L.date].to_numpy()
rng = np.random.default_rng(SEED)


def weights(ix):
    n = len(ix)
    W = np.zeros((B, nd), np.float32)
    for b in range(B):
        i = rng.integers(n)
        jump, start = rng.random(n) < 1 / BLOCK, rng.integers(n, size=n)
        idx = np.empty(n, int)
        for t in range(n):
            if t and jump[t]:
                i = start[t]
            idx[t] = i
            i = (i + 1) % n
        W[b] = np.bincount(ix[idx], minlength=nd)
    return W


blocks = {"all": np.arange(nd), "2022-24": np.flatnonzero(dates < "2025-01-01"), "2025-26": np.flatnonzero(dates >= "2025-01-01")}
WW = {b: weights(ix) for b, ix in blocks.items()}
inb = {b: np.isin(di, ix) for b, ix in blocks.items()}


def ece(p, y):
    o = np.argsort(p)
    return float(np.mean([abs(p[q].mean() - y[q].mean()) for q in np.array_split(o, 10)]) * 100)


def skill(la, lb, y, pa, pb, block, sub=None):
    m = inb[block] if sub is None else inb[block] & sub
    a, b = np.bincount(di[m], weights=la[m], minlength=nd), np.bincount(di[m], weights=lb[m], minlength=nd)
    r = 1 - (WW[block] @ b) / (WW[block] @ a)
    lo, hi = np.percentile(r, [2.5, 97.5])
    return {"skill_pct": round(100 * (1 - b.sum() / a.sum()), 2), "lo": round(100 * float(lo), 2), "hi": round(100 * float(hi), 2), "n": int(m.sum()), "dates": int(len(set(di[m]))),
            "mde_pct": round(280 * float(r.std()), 2), "p": round(float(min(1, max(1 / B, 2 * min((r <= 0).mean(), (r >= 0).mean())))), 4),
            "ece_plain": round(ece(pa[m], y[m]), 2), "ece_chosen": round(ece(pb[m], y[m]), 2), "said_plain": round(100 * float(pa[m].mean()), 1), "said_chosen": round(100 * float(pb[m].mean()), 1), "happened": round(100 * float(y[m].mean()), 1)}


R, S = {}, {}
for hz, (_, mins) in HZ.items():
    y = (np.isfinite(tm) & ((tm < mins) if mins else True)).astype(float)
    pa, pb = m1(hz, 1.0), m1(hz, k)
    la, lb = (pa - y) ** 2, (pb - y) ** 2
    if hz == "end":
        R["primary"] = {b: skill(la, lb, y, pa, pb, b) for b in ("2022-24", "2025-26")}
        R["pooled"] = skill(la, lb, y, pa, pb, "all")
        pm = m1(hz, 1 / k)
        R["mirror_inverted"] = skill(la, (pm - y) ** 2, y, pa, pm, "all")
        far = np.maximum(k, 1 / k) >= 1.2
        S["sizes 20% or more apart"], S["sizes closer than that"] = skill(la, lb, y, pa, pb, "all", far), skill(la, lb, y, pa, pb, "all", ~far)
        S["20%+ apart, chosen bigger"], S["20%+ apart, chosen smaller"] = skill(la, lb, y, pa, pb, "all", k <= 1 / 1.2), skill(la, lb, y, pa, pb, "all", k >= 1.2)
        for c in sorted(set(cls)):
            S["class " + c] = skill(la, lb, y, pa, pb, "all", cls == c)
        for q in sorted(set(h)):
            S[f"from {q:02d}:00"] = skill(la, lb, y, pa, pb, "all", h == q)
    else:
        S[f"next {hz} minutes"] = skill(la, lb, y, pa, pb, "all")
ps = sorted((s["p"], q) for q, s in S.items())
cut = max([i for i, (p, _) in enumerate(ps, 1) if p <= 0.10 * i / len(ps)], default=0)
for q in S:
    S[q]["bh"] = q in {x for _, x in ps[:cut]}
R["slices"] = S
pr = R["primary"]
G = {"interval above zero in both blocks": all(x["lo"] > 0 for x in pr.values()), "calibration not worse by over 0.5pp": all(x["ece_chosen"] <= x["ece_plain"] + 0.5 for x in pr.values()),
     "better in 3 of 4 classes": sum(S["class " + c]["skill_pct"] > 0 for c in set(cls)) >= 3, "inverted ratio is worse": R["mirror_inverted"]["skill_pct"] < 0}
R["gate"] = G = {q: bool(x) for q, x in G.items()}
R["verdict"] = "VALIDATED" if all(G.values()) else "NULL" if max(x["mde_pct"] for x in pr.values()) <= 0.5 else "UNDERPOWERED"
R["meta"] = {"seed": SEED, "B": B, "block": BLOCK, "rows": len(L), "dates": nd, "instruments": int(L.inst.nunique()), "from": dates[0], "to": dates[-1]}
(OUT / "results.json").write_text(json.dumps(R, indent=1))
print(json.dumps(R, indent=1))
