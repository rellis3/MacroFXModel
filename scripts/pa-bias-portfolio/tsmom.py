"""pa-bias-portfolio (EXPLORATORY, not pre-registered): positive control for the bias system.

Does the textbook institutional trend strategy make money on our data, scored the way institutions score it
(a diversified, vol-scaled book), and do the bias sides from pa-bias-baseline do better when scored that way too?
Literature parameters, nothing fitted (Moskowitz-Ooi-Pedersen 2012; Hurst-Ooi-Pedersen 2017 1/3/12m blend).

Prices: London-midnight p0 from the pa-bias-baseline panel (34 instruments, to 2026-12-03) plus the OANDA daily
CFDs in all_macro_d1 that the panel lacks (bonds, energy, metals, other indices, EM FX; to 2026-08-20).
Position at the close of day t uses data <= t and earns day t+1's return. Size = (10% / sqrt(252)) / sigma_t,
sigma_t = EWMA (60-day centre of mass, ex ante). Costs: turnover x 1 bp of notional per unit (a rough CFD spread),
reported gross and net. Book = equal risk across markets, scaled by sqrt(N) so the book targets ~10% vol.
Run: python scripts/pa-bias-portfolio/tsmom.py
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pa-bias-baseline"))
import pabias as pb  # noqa: E402

OUT = pb.REPO / "analysis" / "output" / "pa-bias-portfolio"
EXTRA_CLASS = {"BRENT": "energy", "WTI": "energy", "NATGAS": "energy", "COPPER": "metal", "SILVER": "metal",
               "PLAT": "metal", "BUND": "bond", "GILT": "bond", "US02Y": "bond", "US05Y": "bond", "US10Y": "bond",
               "US30Y": "bond", "AU200": "index", "CH20": "index", "CN50": "index", "EU50": "index", "FR40": "index",
               "HK33": "index", "JP225": "index", "USDCNH": "fx", "USDMXN": "fx", "USDSEK": "fx"}
COST_BP = 1.0


def prices():
    P = pb.REPO / "analysis/output/pa-bias-baseline/panel.parquet"
    p = pd.read_parquet(P, columns=["inst", "date", "p0", "cls"])
    wide = p.pivot(index="date", columns="inst", values="p0")
    cls = p.drop_duplicates("inst").set_index("inst").cls.to_dict()
    m = pd.read_parquet(pb.M1_DIR / "all_macro_d1.parquet")
    for name, c in EXTRA_CLASS.items():
        s = m.loc[name].close
        s.index = s.index.tz_convert("UTC").tz_localize(None).normalize() + pd.Timedelta(days=1)  # known by next London midnight
        wide[name] = s.reindex(wide.index)
        cls[name] = c
    return wide.sort_index(), cls


def book(sig, r, vol, cls, label):
    pos = (sig * (0.10 / np.sqrt(252)) / vol).shift(1)            # decided at t, earns t+1
    pnl = (pos * r)
    turn = pos.diff().abs()
    net = pnl - turn * COST_BP / 1e4
    out = {}
    for g in ["all"] + sorted(set(cls.values())):
        cols = [c for c in pnl.columns if g == "all" or cls[c] == g]
        n = pnl[cols].notna().sum(axis=1).replace(0, np.nan)
        for kind, x in (("gross", pnl), ("net", net)):
            port = x[cols].sum(axis=1, min_count=1) / np.sqrt(n)
            port = port.dropna()
            port = port[port.index >= "2017-03-01"]                   # 12m lookback + vol warm-up
            ann = port.mean() * 252; vol_a = port.std() * np.sqrt(252)
            yr = port.groupby(port.index.year).sum()
            out[f"{g}:{kind}"] = {"sharpe": float(ann / vol_a) if vol_a else np.nan, "ann_ret": float(ann), "ann_vol": float(vol_a),
                                  "years_pos": int((yr > 0).sum()), "years": int(len(yr)), "by_year": {int(k): round(float(v), 4) for k, v in yr.items()},
                                  "markets": len(cols), "t_stat": float(ann / vol_a * np.sqrt(len(port) / 252)) if vol_a else np.nan}
    return out


def main():
    pb.below_normal()
    px, cls = prices()
    r = np.log(px).diff()
    r = r.where(r.abs() < 0.25)                                       # drop bad prints / roll jumps
    vol = r.ewm(com=60, min_periods=60).std()
    lp = np.log(px).ffill()
    S = {}
    S["tsmom_12m"] = np.sign(lp - lp.shift(252))
    S["tsmom_blend_1_3_12m"] = (np.sign(lp - lp.shift(21)) + np.sign(lp - lp.shift(63)) + np.sign(lp - lp.shift(252))) / 3
    S["trend_20d"] = np.sign(lp - lp.shift(20))
    S["trend_60d"] = np.sign(lp - lp.shift(60))
    S["reversal_1d"] = -np.sign(r)
    S["always_long"] = np.sign(lp.notna().astype(float))
    res = {"span": [str(px.index.min().date()), str(px.index.max().date())], "markets": len(px.columns), "cost_bp": COST_BP, "strategies": {}}
    for k, s in S.items():
        res["strategies"][k] = book(s, r, vol, cls, k)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(res, indent=1))
    rows = []
    for k, v in res["strategies"].items():
        for g, c in v.items():
            rows.append({"strategy": k, "book": g, "markets": c["markets"], "sharpe": round(c["sharpe"], 2), "t": round(c["t_stat"], 2),
                         "ann%": round(c["ann_ret"] * 100, 1), "yrs+": f"{c['years_pos']}/{c['years']}",
                         "2022": round(c["by_year"].get(2022, np.nan) * 100, 1)})
    df = pd.DataFrame(rows)
    pd.set_option("display.width", 200); pd.set_option("display.max_rows", 500)
    print(df.to_string(index=False))


if __name__ == "__main__":
    main()
