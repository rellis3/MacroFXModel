"""R1 scatter data for the page (C.OG 2026-12-03: "compare forecasts vs actual ... if all of the residuals on a scatter
plot are around 0, very good sign"). Per session from 2018: forecast HL p50 (Forecast, yearly QLIKE copy q, daily-rebuilt QLIKE CFD qc / futures qf), actual HL,
C.OG regime at yesterday's close. Writes tables/r1_scatter_<I>.json (compact arrays).

    python scripts/vol-term-structure/r1_scatter.py
"""
import json

import numpy as np
import pandas as pd

import r1_residuals as R1

NAMES = sorted(p.stem for p in R1.FH.glob("*.csv"))         # all 34 forecast_history instruments
for n in NAMES:
    f = R1.frame(n)
    f = f[(f.date >= R1.START) & np.isfinite(f.pit_hl_p50) & np.isfinite(f.r_hl) & (f.r_hl > 0)].copy()
    ql = R1.OUT / "qlike_lines" / f"{n}.csv"
    f["q"] = (pd.read_csv(ql, parse_dates=["date"]).set_index("date")["q_hl_p50"].reindex(f.date).to_numpy() if ql.exists() else np.nan)
    for k, tr in (("qc", "cfd"), ("qf", "fut")):                 # Q3 daily-rebuilt QLIKE lines (CFD / futures track)
        p = R1.OUT / "qlike_daily" / tr / f"{n}.csv"
        f[k] = pd.read_csv(p, parse_dates=["date"]).set_index("date")["pit_hl_p50"].reindex(f.date).to_numpy() if p.exists() else np.nan
    f["af"] = np.nan                                              # futures' own London-session HL (for the qf line)
    if (R1.OUT / "qlike_daily" / "fut" / f"{n}.csv").exists():
        import q3_qlike_daily as Q3
        f["af"] = Q3.sessions({"DOW": "US30"}.get(n, n), "F")["hl"].reindex(f.date).to_numpy()
    out = {"instrument": n, "note": "HL in % of the London-midnight open; regime 0 calm / 1 normal / 2 high / -1 none",
           "d": f.date.dt.strftime("%Y-%m-%d").tolist(), "f": f.pit_hl_p50.round(4).tolist(),
           "q": [None if not np.isfinite(x) else round(float(x), 4) for x in f.q],
           "qc": [None if not np.isfinite(x) else round(float(x), 4) for x in f.qc],
           "qf": [None if not np.isfinite(x) else round(float(x), 4) for x in f.qf],
           "af": [None if not np.isfinite(x) else round(float(x), 4) for x in f.af], "a": f.r_hl.round(4).tolist(),
           "r": f.regime.astype(int).tolist()}
    (R1.TABLES / f"r1_scatter_{n}.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    print(n, len(out["d"]), out["d"][0], out["d"][-1])
