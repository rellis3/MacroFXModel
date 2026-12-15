#!/usr/bin/env python3
"""POST-HOC: is the bigger move after touching a dominant strike about the strike, or the kind of session? Same flags on other-day price paths,
and on the real paths with the flag given to a random other strike of the same session.  python giants_placebo.py <dataRoot> <outDir>"""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
ROOT, OUTD = Path(sys.argv[1]), Path(sys.argv[2])
sys.argv = ["score.py", str(ROOT), "hist"]
exec((Path(__file__).parent / "score.py").read_text(encoding="utf8").rsplit('\npower() if', 1)[0])
rng = np.random.default_rng(SEED)
def eff(d, flag):
    q = d.touched & d.move.notna(); x = d[q]
    return float(np.linalg.lstsq(np.column_stack([flag[q].astype(float)] + base(x, False)), x.move.to_numpy(float), rcond=None)[0][0])
def flags(d):
    sh = d["size"] / d.groupby(["fk", "date"])["size"].transform("sum")
    return {"share 30%+": (sh >= .3).to_numpy(), "largest strike": (d.r_size == 1).to_numpy()}
real = prep(pd.read_parquet(D / "hist_outcomes.parquet")).sort_values(["fk", "date"]).reset_index(drop=True)
gid = real.groupby(["fk", "date"]).ngroup().to_numpy()
res = {}
F = flags(real)
sh = {k: [] for k in F}; pm = {k: [] for k in F}
for f in sorted(D.glob("hist_shift*.parquet")):
    d = prep(pd.read_parquet(f))
    for k, v in flags(d).items(): sh[k].append(eff(d, v))
for _ in range(200):
    o = np.lexsort((rng.random(len(real)), gid))
    for k, v in F.items(): pm[k].append(eff(real, v[o]))
for k, v in F.items():
    e = eff(real, v); P = np.array(pm[k])
    halves = [eff(real[m], v[m]) for m in ((real.date < "2023-09-01").to_numpy(), (real.date >= "2023-09-01").to_numpy())]
    res[k] = dict(real=round(e, 4), other_day_mean=round(float(np.mean(sh[k])), 4), other_day_range=[round(min(sh[k]), 4), round(max(sh[k]), 4)],
                  random_strike_mean=round(float(P.mean()), 4), random_strike_95=[round(float(z), 4) for z in np.percentile(P, [2.5, 97.5])], pctile=float(100 * (P < e).mean()), halves=[round(h, 4) for h in halves])
(OUTD / "giants_placebo.json").write_text(json.dumps(res, indent=1)); print(json.dumps(res, indent=1))
