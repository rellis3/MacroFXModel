#!/usr/bin/env python3
"""near-atm-oi-range: is a day with an unusually large near-expiry, near-the-money book wider or narrower than usual?
Prereg: forge/NEAR_ATM_OI_RANGE_PREREG.md.   --power = the share of ANOTHER date (no real pairing is read);  no flag = the scored run.
Highs and lows: OANDA M1 mid bars as stored, no filled bars."""
import json, sys
from math import erf, sqrt
from pathlib import Path
import numpy as np
import pandas as pd
ROOT = Path(__file__).resolve().parents[2]
D = ROOT / "data/oi_papers"
SEED, B, NSH = 20261222, 2000, 400
LDN = "Europe/London"
M1 = {"EURUSD": "eurusd", "GBPUSD": "gbpusd", "USDJPY": "usdjpy", "AUDUSD": "audusd", "USDCAD": "usdcad", "USDCHF": "usdchf", "GOLD": "xauusd", "NQ": "nas100_usd", "SPX500": "spx500", "US30": "us30", "US2000": "us2000"}
IVF = {"EURUSD": "eur_usd", "GBPUSD": "gbp_usd", "USDJPY": "usd_jpy", "AUDUSD": "aud_usd", "USDCAD": "usd_cad", "USDCHF": "usd_chf", "NQ": "nas100_usd"}
WIN = {"full": (8, 22), "h1": (8, 9), "am": (8, 13)}


def days(fk):
    """log range per London day in each window, plus trailing vol, from the long M1 file topped up with the capture-period file."""
    c = ["high", "low", "close"]
    a = pd.read_parquet(ROOT / "VolRangeForecaster/data/m1" / f"{M1[fk]}_m1.parquet", columns=c)
    b = pd.read_parquet(ROOT / "data/oi_profile_lines/m1" / f"{fk}.parquet", columns=c)
    for z in (a, b):
        z.index = pd.to_datetime(z.index, utc=True)
    a = a[a.index >= "2020-06-01"]
    m = pd.concat([a[a.index < b.index[0]], b]).sort_index()
    lt = m.index.tz_convert(LDN)
    day, hr = lt.tz_localize(None).normalize(), lt.hour
    o = {}
    for k, (h0, h1) in WIN.items():
        s = (hr >= h0) & (hr < h1)
        g = m[s].groupby(day[s])
        n = g.size()
        r = np.log(g.high.max() / g.low.min())
        o[k] = r[(n >= .8 * 60 * (h1 - h0)) & (r > 0)]
    f = pd.DataFrame(o)
    f = f[f.index.dayofweek < 5]
    cl = m.close[hr < 22].groupby(day[hr < 22]).last()
    cl = cl[cl.index.dayofweek < 5]
    f["sd20"] = np.log(cl).diff().rolling(20).std().shift(1).reindex(f.index)
    out = pd.DataFrame(index=f.index)
    for k in WIN:
        L = np.log(f[k])
        out["y_" + k] = L - L.shift(1).rolling(20, min_periods=15).mean()          # against its own previous 20 days, same clock window
        out["y2_" + k] = L.shift(-1) - L.shift(1).rolling(20, min_periods=15).mean()
        out["r1_" + k] = L.shift(1) - L.shift(1).rolling(20, min_periods=15).mean()
        out["r5_" + k] = L.shift(1).rolling(5, min_periods=3).mean() - L.shift(1).rolling(20, min_periods=15).mean()
    out["sd20"] = f.sd20
    return out


def cboe(n, col):
    c = pd.read_csv(ROOT / "analysis/surfaces/cboe" / n); c["DATE"] = pd.to_datetime(c["DATE"], format="%m/%d/%Y")
    return c.set_index("DATE")[col].sort_index() / 100


def load(src):
    p = pd.read_parquet(D / f"{src}_pred.parquet"); p["date"] = pd.to_datetime(p.date)
    out = []
    for fk, g in p.groupby("fk"):
        g = g.sort_values("date").join(days(fk), on="date")
        if src == "hist":
            iv = cboe("VIX.csv", "CLOSE") if fk == "SPX500" else cboe("GVZ.csv", "GVZ") if fk == "GOLD" else (lambda z: z.assign(date=pd.to_datetime(z.date)).set_index("date").iv30.sort_index())(pd.read_parquet(ROOT / f"oi_research_book/data/iv_daily_{IVF[fk]}.parquet"))
            iv = iv.dropna(); i = iv.index.searchsorted(g.date, side="left") - 1      # strictly before the session
            g["iv"] = np.where(i >= 0, iv.to_numpy()[np.clip(i, 0, None)], np.nan)
            g = g[g.sh07 > 0].copy()                                                  # only days with an expiry inside a week
            for c in ("sh07", "sh845"):
                v = g[c].to_numpy(); g["x_" + c] = [np.nan if i < 30 else (v[max(0, i - 120):i] < v[i]).mean() - .5 for i in range(len(v))]
        else:
            for c in ("sh07", "sh845"):
                g["x_" + c] = g[c].rank(pct=True) - .5
        g["v"] = np.log(g.iv / (g.sd20 * np.sqrt(252)))
        out.append(g)
    return pd.concat(out).reset_index(drop=True)


def design(d, k, iv):
    fe = pd.get_dummies(d.fk).astype(float)
    wd = pd.get_dummies(d.date.dt.dayofweek, prefix="w", drop_first=True).astype(float)
    X = pd.concat([fe, wd], axis=1)
    if d.src.iloc[0] == "hist":
        X = pd.concat([X, pd.get_dummies(d.min_dte.clip(upper=7), prefix="t", drop_first=True).astype(float)], axis=1)
    X["r1"], X["r5"] = d["r1_" + k], d["r5_" + k]
    if iv:
        X["v"] = d.v
    return X.to_numpy(float)


def fit(X, x, y, dt, rng):
    """date-clustered moving blocks of 10 dates"""
    A = np.column_stack([X, x]); b = np.linalg.lstsq(A, y, rcond=None)[0][-1]
    u, inv = np.unique(dt, return_inverse=True)
    rows = [np.flatnonzero(inv == i) for i in range(len(u))]
    bs = []
    for _ in range(B):
        st = rng.integers(0, len(u), len(u) // 10 + 1)
        pick = ((st[:, None] + np.arange(10)) % len(u)).ravel()[:len(u)]
        ix = np.concatenate([rows[i] for i in pick])
        bs.append(np.linalg.lstsq(A[ix], y[ix], rcond=None)[0][-1])
    return float(b), float(np.std(bs))


def shifted(d, x, X, y, rng, n):
    """the share series of every market moved by the same number of its own rows"""
    out = []; groups = [np.flatnonzero(d.fk.to_numpy() == f) for f in d.fk.unique()]
    lo = min(len(g) for g in groups)
    for _ in range(n):
        k = int(rng.integers(8, max(9, lo - 8))); z = x.copy()
        for g in groups:
            z[g] = np.roll(x[g], k)
        out.append(np.linalg.lstsq(np.column_stack([X, z]), y, rcond=None)[0][-1])
    return np.array(out)


def main():
    P = "--power" in sys.argv; rng = np.random.default_rng(SEED)
    res = dict(id="near-atm-oi-range", seed=SEED, B=B, prereg="forge/NEAR_ATM_OI_RANGE_PREREG.md", ranAt=pd.Timestamp.now("UTC").isoformat(), cells=[], descriptive={})
    for src in ("own", "hist"):
        a = load(src); a["src"] = src
        need = ["y_full", "r1_full", "r5_full", "v", "x_sh07"]
        d = a[np.isfinite(a[need]).all(axis=1)].reset_index(drop=True)
        X, y, x, dt = design(d, "full", True), d.y_full.to_numpy(), d.x_sh07.to_numpy(), d.date.to_numpy()
        sh = shifted(d, x, X, y, rng, NSH)
        if P:
            print(src, "rows", len(d), "dates", d.date.nunique(), d.date.min().date(), d.date.max().date(), d.groupby("fk").size().to_dict(), "shift mean", round(sh.mean(), 4), "sd", round(sh.std(), 4), "MDE", round(2.8 * sh.std(), 3))
            continue
        b, se = fit(X, x, y, dt, rng); se = max(se, float(sh.std())); t = b / se
        u = np.unique(dt); mid = u[len(u) // 2]; hv = []
        for m in (dt < mid, dt >= mid):
            hv.append(float(np.linalg.lstsq(np.column_stack([X[m], x[m]]), y[m], rcond=None)[0][-1]))
        res["cells"].append(dict(name=f"{src} full session, IV in the benchmark", n=len(d), dates=int(d.date.nunique()), est=b, lo=b - 1.96 * se, hi=b + 1.96 * se, se=se, mde=2.8 * se,
                                 p=2 * (1 - .5 * (1 + erf(abs(t) / sqrt(2)))), halves=hv, placebo_mean=float(sh.mean()), placebo_sd=float(sh.std()), pctile=float((sh < b).mean())))
        ds = {}
        for k in WIN:
            for iv in (False, True):
                for yy in ("y_", "y2_"):
                    for col in ("x_sh07", "x_sh845"):
                        q = d[np.isfinite(d[[yy + k, "r1_" + k, "r5_" + k, col]]).all(axis=1)].reset_index(drop=True)
                        bb, s2 = fit(design(q, k, iv), q[col].to_numpy(), q[yy + k].to_numpy(), q.date.to_numpy(), rng)
                        ds[f"{k}|{'iv' if iv else 'noiv'}|{'next day' if yy == 'y2_' else 'same day'}|{col[2:]}"] = [round(bb, 4), round(s2, 4), len(q)]
        ds["by_group"] = {}
        for lab, fs in (("FX", ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF"]), ("GOLD", ["GOLD"]), ("IDX", ["NQ", "SPX500", "US30", "US2000"])):
            q = d[d.fk.isin(fs)].reset_index(drop=True); bb, s2 = fit(design(q, "full", True), q.x_sh07.to_numpy(), q.y_full.to_numpy(), q.date.to_numpy(), rng); ds["by_group"][lab] = [round(bb, 4), round(s2, 4), len(q)]
        T = pd.cut(d.x_sh07, [-1, -1 / 6, 1 / 6, 1], labels=["low", "mid", "high"]); ds["mean_y_by_third"] = d.y_full.groupby(T, observed=True).mean().round(4).to_dict()
        res["descriptive"][src] = ds
    if P: return
    p = [c["p"] for c in res["cells"]]; o = np.argsort(p); run = 0
    for r, i in enumerate(o):
        run = max(run, (2 - r) * p[i]); res["cells"][i]["p_holm"] = min(run, 1.)
    for c in res["cells"]:
        s = np.sign(c["est"]); c["gate"] = dict(size=abs(c["est"]) >= .05, holm=c["p_holm"] < .05, placebo=c["pctile"] >= .975 or c["pctile"] <= .025, halves=all(s * h > 0 for h in c["halves"]))
        c["verdict"] = "validated" if all(c["gate"].values()) else "null" if max(abs(c["lo"]), abs(c["hi"])) < .10 else "underpowered"
    f = ROOT / "analysis/output/near-atm-oi-range"; f.mkdir(parents=True, exist_ok=True)
    j = json.dumps(res, indent=1, default=lambda z: z.item() if hasattr(z, "item") else str(z)); (f / "results.json").write_text(j); print(j)


main()
