"""pa-bias-model long-history leg (prereg §3 'pa-bias-model-long'): families T and R only, scorecard A (no fitting), on the
7 FRED daily series (USD vs JPY, GBP, CAD, AUD, CHF, EUR from 1999; US 10y and 2y Treasury total-return proxies), 1973-2026.
Same feature definitions as features.py on daily closes (no highs/lows on FRED, so EMA, returns and slopes only), expanding
point-in-time z (>= 250 days), side = sign of the family mean, vol-scaled daily book, 1 bp per unit turnover.
Run: python scripts/pa-bias-model/long_leg.py -> analysis/output/pa-bias-model/long_leg.json"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

REPO = Path(__file__).resolve().parents[2]
D = REPO / "analysis/output/pa-bias-portfolio/fred"
OUT = REPO / "analysis/output/pa-bias-model"


def series():
    out = {}
    for s, inv in (("DEXJPUS", True), ("DEXUSUK", False), ("DEXCAUS", True), ("DEXUSAL", False), ("DEXSZUS", True), ("DEXUSEU", False)):
        x = pd.to_numeric(pd.read_csv(D / f"{s}.csv", index_col=0, parse_dates=True).iloc[:, 0], errors="coerce").dropna()
        out[s] = 1 / x if inv else x
    for s, dur in (("DGS10", 8.0), ("DGS2", 1.9)):
        y = pd.to_numeric(pd.read_csv(D / f"{s}.csv", index_col=0, parse_dates=True).iloc[:, 0], errors="coerce").dropna() / 100
        out[s] = np.exp((y.shift(1) / 252 - dur * y.diff()).fillna(0).cumsum())
    return out


def zexp(x):
    return ((x - x.expanding(250).mean()) / x.expanding(250).std()).clip(-3, 3)


def sides(c):
    lc = np.log(c); r = lc.diff(); s = r.rolling(60, min_periods=40).std()
    T = {}
    for L in (5, 20, 60, 120, 250):
        T[f"ret{L}"] = (lc - lc.shift(L)) / (s * np.sqrt(L))
    for n in (20, 50, 100):
        T[f"ema{n}"] = (lc - np.log(c.ewm(span=n, adjust=False).mean())) / s
    t = pd.Series(np.arange(len(lc), dtype=float), index=lc.index)
    for n in (20, 60):
        rr = lc.rolling(n).corr(t).clip(-0.999999, 0.999999); T[f"slope{n}"] = rr * np.sqrt((n - 2) / (1 - rr ** 2))
    R = {"rev1": -r / s, "rev3": -(lc - lc.shift(3)) / (s * np.sqrt(3))}
    fT = pd.DataFrame({k: zexp(v) for k, v in T.items()}).mean(axis=1)
    fR = pd.DataFrame({k: zexp(v) for k, v in R.items()}).mean(axis=1)
    return {"A": np.sign((fT + fR) / 2), "T": np.sign(fT), "R": np.sign(fR), "long": np.sign(c.notna().astype(float))}, r


def main():
    S = series()
    pnl = {k: {} for k in ("A", "T", "R", "long")}
    for name, c in S.items():
        sd, r = sides(c)
        r = r.where(r.abs() < 0.25)
        vol = r.ewm(com=60, min_periods=60).std()
        for k, side in sd.items():
            pos = (side * 0.10 / np.sqrt(252) / vol).shift(1)
            pnl[k][name] = pos * r - pos.diff().abs() * 1e-4
    res = {}
    for k, d in pnl.items():
        P = pd.DataFrame(d)
        book = (P.sum(axis=1, min_count=1) / np.sqrt(P.notna().sum(axis=1).replace(0, np.nan))).dropna()
        book = book[book.index >= "1973-01-01"]
        row = {}
        for lo, hi in ((1973, 1985), (1986, 1995), (1996, 2005), (2006, 2015), (2016, 2026), (1973, 2015), (1973, 2026)):
            b = book[(book.index.year >= lo) & (book.index.year <= hi)]
            sh = b.mean() / b.std() * np.sqrt(252)
            row[f"{lo}-{hi}"] = {"sharpe": round(float(sh), 2), "t": round(float(sh * np.sqrt(len(b) / 252)), 2)}
        res[k] = row
    (OUT / "long_leg.json").write_text(json.dumps(res, indent=1))
    print(pd.DataFrame({k: {p: f"{v['sharpe']:+.2f} (t {v['t']:+.1f})" for p, v in row.items()} for k, row in res.items()}).to_string())


if __name__ == "__main__":
    main()
