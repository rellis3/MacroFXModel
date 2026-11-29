"""List the UTC hours that need ticks: every hour from 5 min before an arm to the exit, in the base, pess and next M1
variants (fill_any). Writes analysis/output/gold-line-tick-check/hours.csv."""
import numpy as np, pandas as pd
from common import engine, utc_minutes, OUT
OUT.mkdir(parents=True, exist_ok=True)
hrs = set()
for mode in ("base", "pess", "next"):
    m = engine(mode)
    W, DV, Dold, tick, nsess, costs, floor, stops, sess = m.setup()
    if mode == "base": UM = utc_minutes(m.S)
    ign, cs, _ = m.VARIANTS["fill_any"]
    X, _ = m.run_var(sess, stops, costs, floor, ign, cs)
    for d, a, e in zip(X["date"], X["armbar"].astype(int), X["exitbar"].astype(int)):
        u = UM[pd.Timestamp(d)]; assert e < len(u)
        for mn in range(u[max(a - 5, 0)] // 60 * 60, u[e] + 1, 60):
            hrs.add(mn // 60)
    print(mode, len(X), "trades; hours so far", len(hrs), flush=True)
pd.Series(sorted(hrs), name="utc_hour").to_csv(OUT / "hours.csv", index=False)
