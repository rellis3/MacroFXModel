"""pa-bias-portfolio long history (EXPLORATORY): the same 12-month trend book on FRED daily data, 1972-2026.
Markets: USD vs JPY, GBP, CAD, AUD, CHF (spot, H.10 noon NY; carry not included), EUR from 1999, and US 10y / 2y
Treasuries as total-return proxies (r = y/252 - D * dy, D = 8 and 1.9). Same rules as tsmom.py: sign of the
12-month return, 10%/sqrt(252) / EWMA sigma, decided at t, earns t+1, 1 bp per unit turnover.
Answers: is 2016-2026 a normal decade for trend, or a weak one? Run: python scripts/pa-bias-portfolio/long_history.py"""
from pathlib import Path
import json
import numpy as np
import pandas as pd

D = Path(__file__).resolve().parents[2] / "analysis/output/pa-bias-portfolio/fred"


def load(s):
    x = pd.read_csv(D / f"{s}.csv", index_col=0, parse_dates=True).iloc[:, 0]
    return pd.to_numeric(x, errors="coerce").dropna()


r = {}
for s, inv in (("DEXJPUS", True), ("DEXUSUK", False), ("DEXCAUS", True), ("DEXUSAL", False), ("DEXSZUS", True), ("DEXUSEU", False)):
    p = load(s)
    p = 1 / p if inv else p                       # all as foreign currency in USD
    r[s] = np.log(p).diff()
for s, dur in (("DGS10", 8.0), ("DGS2", 1.9)):
    y = load(s) / 100
    r[s] = (y.shift(1) / 252 - dur * y.diff())
R = pd.DataFrame(r).sort_index()
R = R[R.index >= "1971-06-01"]
cum = R.fillna(0).cumsum().where(R.notna().cumsum() > 0)
sig = np.sign(cum - cum.shift(252))
vol = R.ewm(com=60, min_periods=60).std()
pos = (sig * (0.10 / np.sqrt(252)) / vol).shift(1)
pnl = pos * R - pos.diff().abs() * 1e-4
n = pnl.notna().sum(axis=1).replace(0, np.nan)
book = (pnl.sum(axis=1, min_count=1) / np.sqrt(n)).dropna()
book = book[book.index >= "1973-01-01"]
long_bonds = R[["DGS10", "DGS2"]]


def stats(x):
    a = x.mean() * 252; v = x.std() * np.sqrt(252)
    return round(a / v, 2), round(a * 100, 1)


rows = []
for lo, hi in ((1973, 1985), (1986, 1995), (1996, 2005), (2006, 2015), (2016, 2026), (1973, 2026)):
    b = book[(book.index.year >= lo) & (book.index.year <= hi)]
    fxb = (pnl[[c for c in pnl if c.startswith("DEX")]].loc[b.index].sum(axis=1) / np.sqrt(pnl[[c for c in pnl if c.startswith("DEX")]].loc[b.index].notna().sum(axis=1)))
    bdb = (pnl[["DGS10", "DGS2"]].loc[b.index].sum(axis=1, min_count=1) / np.sqrt(2)).dropna()
    yr = b.groupby(b.index.year).sum()
    rows.append({"period": f"{lo}-{hi}", "book_sharpe": stats(b)[0], "book_ann%": stats(b)[1], "fx_sharpe": stats(fxb)[0],
                 "bond_sharpe": stats(bdb)[0], "yrs+": f"{(yr > 0).sum()}/{len(yr)}", "t": round(stats(b)[0] * np.sqrt(len(b) / 252), 2)})
df = pd.DataFrame(rows)
print(df.to_string(index=False))
roll = book.rolling(252 * 10).apply(lambda x: x.mean() / x.std() * np.sqrt(252), raw=True)
print("\nrolling 10y Sharpe: min", round(roll.min(), 2), "max", round(roll.max(), 2), "share of 10y windows with Sharpe > 0:", round((roll.dropna() > 0).mean(), 2),
      "| share with t > 2:", round((roll.dropna() * np.sqrt(10) > 2).mean(), 2))
json.dump({"periods": rows, "rolling10y_min": float(roll.min()), "rolling10y_share_pos": float((roll.dropna() > 0).mean()),
           "rolling10y_share_t_gt_2": float((roll.dropna() * np.sqrt(10) > 2).mean())},
          open(D.parent / "long_history.json", "w"), indent=1)
