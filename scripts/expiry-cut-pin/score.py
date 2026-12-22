#!/usr/bin/env python3
"""expiry-cut-pin: in the last two hours before an option expiry, does price move toward the biggest expiring strike?
Prereg: forge/EXPIRY_CUT_PIN_PREREG.md.   --power = the price path of ANOTHER day (no real pairing is read);  no flag = the scored run.
Prices: OANDA M1 mid closes as stored (no high or low is read). Tables from scripts/near-atm-oi-range/build.py."""
import json, sys
from math import erf, sqrt
from pathlib import Path
import numpy as np
import pandas as pd
ROOT = Path(__file__).resolve().parents[2]
D = ROOT / "data/oi_papers"
SEED, B = 20261223, 4000
NY = "America/New_York"
M1 = {"EURUSD": "eurusd", "GBPUSD": "gbpusd", "USDJPY": "usdjpy", "AUDUSD": "audusd", "USDCAD": "usdcad", "USDCHF": "usdchf", "GOLD": "xauusd", "NQ": "nas100_usd", "SPX500": "spx500", "US30": "us30", "US2000": "us2000"}
IDX = {"NQ", "SPX500", "US30", "US2000"}
LO, HI, HIT, LEAD = .10, 1.0, .10, 120


def cut(fk, src):
    return "10:00" if fk in M1 and fk not in IDX and fk != "GOLD" else "13:30" if fk == "GOLD" else "09:30" if src == "hist" else "16:00"


def closes(fk):
    a = pd.read_parquet(ROOT / "VolRangeForecaster/data/m1" / f"{M1[fk]}_m1.parquet", columns=["close"]).close
    b = pd.read_parquet(ROOT / "data/oi_profile_lines/m1" / f"{fk}.parquet", columns=["close"]).close
    a.index, b.index = pd.to_datetime(a.index, utc=True), pd.to_datetime(b.index, utc=True)
    return pd.concat([a[a.index < b.index[0]], b]).sort_index()


def at(c, t):
    """last close strictly before t, no older than 10 minutes"""
    i = c.index.searchsorted(t) - 1
    return float(c.iloc[i]) if i >= 0 and t - c.index[i] <= pd.Timedelta("10min") else np.nan


def rows(src, power=False):
    E = pd.read_parquet(D / f"{src}_exp.parquet"); out = []
    for fk, g in E.groupby("fk"):
        c = closes(fk); hh = cut(fk, src)
        alld = sorted(g.date.unique())
        for (d, q), e in g.groupby(["date", "dte"]):
            T = pd.Timestamp(f"{d} {hh}", tz=NY).tz_convert("UTC")
            t0 = T - pd.Timedelta(minutes=LEAD)
            p0 = at(c, t0)
            if not np.isfinite(p0): continue
            U = float(e.U.iloc[0]); x = (e.K.to_numpy() - p0) / U; oi = e.oi.to_numpy(float)
            m = (np.abs(x) >= LO) & (np.abs(x) <= HI) & (oi > 0)
            if not m.any(): continue
            j = np.flatnonzero(m)[np.argmax(oi[m])]
            if power:                                                   # the move of a day 5 to 15 weekdays away, same clock, own U
                T2 = T + pd.offsets.BDay(int(np.random.default_rng([SEED, pd.Timestamp(d).toordinal()]).integers(5, 16)))
                T2 = pd.Timestamp(f"{T2.date()} {hh}", tz=NY).tz_convert("UTC"); a0 = at(c, T2 - pd.Timedelta(minutes=LEAD)); mv = {0: (at(c, T2) - a0) / U}
            else:
                mv = {z: (at(c, T - pd.Timedelta(minutes=z)) - p0) / U for z in (0, 30, 60, 90)}; mv["after"] = (at(c, T + pd.Timedelta(minutes=60)) - at(c, T)) / U
            if not np.isfinite(mv[0]): continue
            s = np.sign(x[j]); w = np.abs(x) <= HI
            r = dict(fk=fk, date=d, dte=q, x=abs(x[j]), oi=oi[j], share=oi[j] / oi[w].sum(), toward=s * mv[0], near=float(abs(mv[0] - x[j]) <= HIT) - float(abs(mv[0] + x[j]) <= HIT), absmove=abs(mv[0]))
            r.update({f"t{k}": s * v for k, v in mv.items()}); out.append(r)
    r = pd.DataFrame(out); r["src"] = src
    return r


def cb(d, col, rng, wt=None):
    """mean over market-expiries, dates resampled whole"""
    g = d.groupby("date")[col].agg(["sum", "size"]).to_numpy(float)
    ix = rng.integers(0, len(g), (B, len(g))); s = g[ix]
    bs = s[:, :, 0].sum(1) / s[:, :, 1].sum(1)
    return float(d[col].mean()), float(bs.std())


def main():
    P = "--power" in sys.argv; rng = np.random.default_rng(SEED)
    R = pd.concat([rows("hist", P), rows("own", P)], ignore_index=True)
    a = R[R.dte == 0]
    if P:
        for lab, d in (("pooled", a), ("hist", a[a.src == "hist"]), ("own", a[a.src == "own"])):
            for col in ("toward", "near"):
                m, s = cb(d, col, rng); print(lab, col, "n", len(d), "dates", d.date.nunique(), "other-day mean", round(m, 4), "se", round(s, 4), "MDE", round(3.1 * s, 4))
        print(a.groupby(["src", "fk"]).size().to_dict()); print("distance median", round(a.x.median(), 2), "share median", round(a.share.median(), 2)); return
    res = dict(id="expiry-cut-pin", seed=SEED, B=B, prereg="forge/EXPIRY_CUT_PIN_PREREG.md", ranAt=pd.Timestamp.now("UTC").isoformat(), cells=[], descriptive={})
    pl = R[R.dte == 1]; dates = np.sort(a.date.unique()); mid = dates[len(dates) // 2]
    for col, lab, bar in (("toward", "C1 move toward the strike (day-moves)", .05), ("near", "C2 ends within 0.1 day-move, strike minus mirror", .05)):
        m, s = cb(a, col, rng); t = m / s; pm, ps = cb(pl, col, rng)
        hv = [cb(a[a.src == z], col, rng) for z in ("hist", "own")]
        # the day-before placebo is a gate: expiry day must beat it, not just zero
        dif, ds = m - pm, float(np.hypot(s, ps))
        res["cells"].append(dict(name=lab, n=len(a), dates=int(a.date.nunique()), est=m, lo=m - 1.96 * s, hi=m + 1.96 * s, se=s, mde=3.1 * s, bar=bar, p=2 * (1 - .5 * (1 + erf(abs(t) / sqrt(2)))),
                                 placebo_day_before=[pm, ps, len(pl)], minus_placebo=[dif, dif - 1.96 * ds, dif + 1.96 * ds], hist=[*hv[0], int((a.src == "hist").sum())], own=[*hv[1], int((a.src == "own").sum())]))
    p = [c["p"] for c in res["cells"]]; o = np.argsort(p); run = 0
    for r, i in enumerate(o):
        run = max(run, (2 - r) * p[i]); res["cells"][i]["p_holm"] = min(run, 1.)
    for c in res["cells"]:
        c["gate"] = dict(size=c["est"] >= c["bar"], holm=c["p_holm"] < .05 and c["est"] > 0, beats_day_before=c["minus_placebo"][1] > 0, both_samples=c["hist"][0] > 0 and c["own"][0] > 0)
        c["verdict"] = "validated" if all(c["gate"].values()) else "null" if c["hi"] < c["bar"] else "underpowered"
    ds = res["descriptive"]
    A = a.assign(big=a.share > a.groupby(["src", "fk"]).share.transform("median"), grp=np.where(a.fk.isin(IDX), "IDX", np.where(a.fk == "GOLD", "GOLD", "FX")), dist=pd.cut(a.x, [0, .25, .5, 1], labels=["0.1-0.25", "0.25-0.5", "0.5-1"]))
    for by in (["big"], ["src", "grp"], ["dist"], ["fk"]):
        ds["by_" + "_".join(by)] = {str(k): [round(z, 4) for z in (*cb(q, "toward", rng), *cb(q, "near", rng))] + [len(q)] for k, q in A.groupby(by, observed=True)}
    ds["path"] = {k: [round(z, 4) for z in cb(a[a[k].notna()], k, rng)] for k in ("t90", "t60", "t30", "t0", "tafter")}
    ds["absmove_expiry_vs_day_before"] = [round(float(a.absmove.mean()), 4), round(float(pl.absmove.mean()), 4)]
    f = ROOT / "analysis/output/expiry-cut-pin"; f.mkdir(parents=True, exist_ok=True)
    j = json.dumps(res, indent=1, default=lambda z: z.item() if hasattr(z, "item") else str(z)); (f / "results.json").write_text(j); print(j)


main()
