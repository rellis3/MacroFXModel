#!/usr/bin/env python3
"""oi-strength-sweep, POST-HOC checks on the move cells that survived (results seen; describes only): round-number control, one market left out at a time,
without the three best dates, and the hour of the touch.  python checks.py <dataRoot> <outDir>"""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
sys.argv = [sys.argv[0], sys.argv[1], sys.argv[2]]
src = (Path(__file__).parent / "sweep.py").read_text(encoding="utf8").split("\nrng = np.random")[0]
exec(src)
d = prep(D / "own_outcomes.parquet"); F = flags(d)
res = {}
for scope, name in (("all", "gamma share 20%+"), ("all", "gamma share 40%+"), ("all", "OI share 20%+"), ("all", "OI share 30%+"), ("ind", "gamma share 20%+"), ("ind", "OI share 20%+")):
    q = (d.touched & d.move.notna() & (d.fk.isin(IDX) if scope == "ind" else True)).to_numpy()
    t, f = d[q], F[name][q]; v = t.move.to_numpy(float); M = X(t)
    r = dict(n=int(f.sum()), base=round(eff(v, M, f), 3))
    r["round_controlled"] = round(eff(v, np.column_stack([M, t["round"].to_numpy(float)]), f), 3)
    hr = (t.mn // 60).to_numpy(); r["hour_controlled"] = round(eff(v, np.column_stack([M] + [(hr == h).astype(float) for h in np.unique(hr)[1:]]), f), 3)
    r["by_market_flagged"] = t[f].groupby("fk").size().to_dict()
    r["leave_one_market"] = {k: round(eff(v[m], X(t[m]), f[m]), 3) for k in sorted(t.fk.unique()) for m in [(t.fk != k).to_numpy()]}
    # contribution of each date to the flagged-minus-rest gap; drop the three largest
    g = t.assign(f=f, c=(v - v[~f].mean()) * f).groupby("date").c.sum().sort_values(ascending=False)
    m = ~t.date.isin(g.index[:3]).to_numpy(); r["without_best_3_dates"] = round(eff(v[m], X(t[m]), f[m]), 3); r["best_dates"] = list(g.index[:3])
    r["flagged_dates"] = int(t[f].date.nunique())
    r["median_range_ratio"] = [round(float(np.exp(np.median(v[f]))), 3), round(float(np.exp(np.median(v[~f]))), 3)]
    res[f"{scope} / {name}"] = r
(OUTD / "checks.json").write_text(json.dumps(res, indent=1)); print(json.dumps(res, indent=1))
