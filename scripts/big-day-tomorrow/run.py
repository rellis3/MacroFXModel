"""Scores forge/BIG_DAY_TOMORROW_PREREG.md.   python scripts/big-day-tomorrow/run.py"""
import json
from pathlib import Path
import numpy as np
import pandas as pd
import psutil
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
SEED, B, BLOCK, NPL = 20261230, 2000, 20, 500
OUT = Path("analysis/output/big-day-tomorrow")
T = pd.read_parquet(OUT / "chosen.parquet").sort_values(["inst", "date"]).reset_index(drop=True)
T = T[T.date <= "2026-08-20"].reset_index(drop=True)
g = T.groupby("inst")
T["ratio"] = T.r_hl / T.ch_p50
for c, k in (("ratio_prev", "ratio"), ("date_prev", "date"), ("ratioP_prev", None)):
    if k:
        T[c] = g[k].shift(1)
gap = (pd.to_datetime(T.date) - pd.to_datetime(T.date_prev)).dt.days
T["y"], T["yP"] = np.log(T.r_hl / T.ch_p50), np.log(T.r_hl / T.P_p50)
T["over75"] = (T.r_hl > T.ch_p75).astype(float)
n0 = len(T)
D = T[(gap <= 4) & T.ratio_prev.notna() & (T.r_hl > 0)].copy()
print("rows", n0, "scored", len(D), "dropped (first row, or a gap over 4 days)", n0 - len(D))
for c in ("y", "yP"):
    D[c + "c"] = D[c] - D.groupby("inst")[c].transform("mean")
dates = np.sort(D.date.unique())
nd = len(dates)
di = pd.Series(np.arange(nd), index=dates)[D.date].to_numpy()
rng = np.random.default_rng(SEED)
W = np.zeros((B, nd))
for b in range(B):
    i = rng.integers(nd)
    jump, start = rng.random(nd) < 1 / BLOCK, rng.integers(nd, size=nd)
    idx = np.empty(nd, int)
    for t in range(nd):
        if t and jump[t]:
            i = start[t]
        idx[t] = i
        i = (i + 1) % nd
    W[b] = np.bincount(idx, minlength=nd)


def eff(flag, col="yc", sub=None, base=None):
    sub = np.ones(len(D), bool) if sub is None else sub
    base = ~flag if base is None else base
    v = D[col].to_numpy()
    f, o = flag & sub, base & sub
    a = [np.bincount(di[m], weights=w[m], minlength=nd) for m, w in ((f, v), (f, np.ones(len(v))), (o, v), (o, np.ones(len(v))))]
    pt = a[0].sum() / a[1].sum() - a[2].sum() / a[3].sum()
    with np.errstate(invalid="ignore", divide="ignore"):
        r = (W @ a[0]) / (W @ a[1]) - (W @ a[2]) / (W @ a[3])
    r = r[np.isfinite(r)]
    lo, hi = np.percentile(r, [2.5, 97.5])
    p = max(1 / B, 2 * min((r <= 0).mean(), (r >= 0).mean()))
    return {"effect": round(float(pt), 4), "lo": round(float(lo), 4), "hi": round(float(hi), 4), "pct": round(100 * (np.exp(pt) - 1), 1),
            "pct_lo": round(100 * (np.exp(lo) - 1), 1), "pct_hi": round(100 * (np.exp(hi) - 1), 1), "n": int(f.sum()),
            "dates": int(len(set(di[f]))), "se": round(float(r.std()), 5), "mde_pct": round(100 * (np.exp(2.8 * r.std()) - 1), 1), "p": round(float(min(1, p)), 4)}


rp = D.ratio_prev.to_numpy()
big, quiet = rp >= 1.5, rp <= 0.6
R = {"primary": eff(big), "control_plain": eff(big, "yPc")}
h1 = (D.date < "2023-08-01").to_numpy()
R["half1"], R["half2"] = eff(big, sub=h1), eff(big, sub=~h1)
# placebo: the flags moved in time, the same move for every instrument
v = D.yc.to_numpy()
grp = [np.asarray(ix) for ix in D.groupby("inst").indices.values()]
pl = []
for _ in range(NPL):
    k = int(rng.integers(30, 501))
    f = np.zeros(len(D), bool)
    for ix in grp:
        f[ix] = np.roll(big[ix], k)
    pl.append(v[f].mean() - v[~f].mean())
R["placebo"] = {"mean": round(float(np.mean(pl)), 4), "p97_5": round(float(np.percentile(pl, 97.5)), 4), "share_below_real": round(float(np.mean(np.array(pl) < R["primary"]["effect"])), 4)}
wd = pd.to_datetime(D.date).dt.dayofweek.to_numpy()
S = {"at least 2.0 times": eff(rp >= 2.0, base=~big), "quiet mirror (0.6 or less)": eff(quiet), "big Friday to Monday": eff(big, sub=wd == 0),
     "big day inside the week": eff(big, sub=wd != 0)}
for c in sorted(D.klass.unique()):
    S["class " + c] = eff(big, sub=(D.klass == c).to_numpy())
if "event" in D:
    ev = D.event.astype(str).eq("high").to_numpy()
    R["post_hoc_next_day_no_event"] = eff(big, sub=(D.event.astype(str) == "none").to_numpy())
    S["next day tagged high"], S["next day tagged anything else"] = eff(big, sub=ev), eff(big, sub=~ev)
ps = sorted((s["p"], k) for k, s in S.items())
cut = max([i for i, (p, _) in enumerate(ps, 1) if p <= 0.10 * i / len(ps)], default=0)
keep = {k for _, k in ps[:cut]}
for k in S:
    S[k]["bh"] = k in keep
R["slices"] = S
o = D.over75.to_numpy()
R["over_3in4_line_next_day"] = {"after big": round(100 * o[big].mean(), 1), "other days": round(100 * o[~big].mean(), 1), "after quiet": round(100 * o[quiet].mean(), 1)}
raw = D.r_hl.to_numpy() / D.groupby("inst").r_hl.transform(lambda s: s.shift(1).rolling(60, min_periods=30).median()).to_numpy()
R["raw_range_vs_its_60_day_median"] = {"after big": round(float(np.nanmedian(raw[big])), 3), "other days": round(float(np.nanmedian(raw[~big])), 3)}
fr = D.ch_p50.to_numpy() / D.groupby("inst").ch_p50.transform(lambda s: s.shift(1).rolling(60, min_periods=30).median()).to_numpy()
R["forecast_vs_its_60_day_median"] = {"after big": round(float(np.nanmedian(fr[big])), 3), "other days": round(float(np.nanmedian(fr[~big])), 3)}
R["next_day_over_its_forecast_median"] = {"after big": round(100 * float((D.y.to_numpy()[big] > 0).mean()), 1), "other days": round(100 * float((D.y.to_numpy()[~big] > 0).mean()), 1)}
P = R["primary"]
gate = {"interval above zero": P["lo"] > 0, "at least 5%": P["pct"] >= 5, "both halves positive": R["half1"]["effect"] > 0 and R["half2"]["effect"] > 0,
        "above placebo 97.5th": P["effect"] > R["placebo"]["p97_5"], "positive control sees carry-over": R["control_plain"]["lo"] > 0}
R["gate"] = {k: bool(x) for k, x in gate.items()}
R["verdict"] = "VOID" if not gate["positive control sees carry-over"] else "VALIDATED" if all(gate.values()) else "CONTEXT" if P["lo"] > 0 else "NULL" if P["mde_pct"] <= 5 else "UNDERPOWERED"
R["meta"] = {"seed": SEED, "B": B, "block": BLOCK, "rows": len(D), "dates": nd, "from": dates[0], "to": dates[-1], "instruments": int(D.inst.nunique())}
(OUT / "results.json").write_text(json.dumps(R, indent=1, default=float))
print(json.dumps(R, indent=1, default=float))
