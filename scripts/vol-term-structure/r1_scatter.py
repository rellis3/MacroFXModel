"""R1 scatter data for the page (C.OG 2026-12-03: "compare forecasts vs actual ... if all of the residuals on a scatter
plot are around 0, very good sign"). Per session from 2018: forecast HL p50 (Forecast and QLIKE lines), actual HL,
C.OG regime at yesterday's close. Writes tables/r1_scatter_<I>.json (compact arrays).

    python scripts/vol-term-structure/r1_scatter.py
"""
import json

import numpy as np
import pandas as pd

import r1_residuals as R1

for n in R1.FOUR:
    f = R1.frame(n)
    f = f[(f.date >= R1.START) & np.isfinite(f.pit_hl_p50) & np.isfinite(f.r_hl) & (f.r_hl > 0)].copy()
    q = pd.read_csv(R1.OUT / "qlike_lines" / f"{n}.csv", parse_dates=["date"]).set_index("date")["q_hl_p50"]
    f["q"] = q.reindex(f.date).to_numpy()
    out = {"instrument": n, "note": "HL in % of the London-midnight open; regime 0 calm / 1 normal / 2 high / -1 none",
           "d": f.date.dt.strftime("%Y-%m-%d").tolist(), "f": f.pit_hl_p50.round(4).tolist(),
           "q": [None if not np.isfinite(x) else round(float(x), 4) for x in f.q], "a": f.r_hl.round(4).tolist(),
           "r": f.regime.astype(int).tolist()}
    (R1.TABLES / f"r1_scatter_{n}.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    print(n, len(out["d"]), out["d"][0], out["d"][-1])
