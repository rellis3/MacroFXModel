"""Decomposition of the OOT null (post-hoc, descriptive): gross vs cost, years, sides, the null's centre."""
import sys, json
from pathlib import Path
import numpy as np, pandas as pd
sys.path.insert(0, str(Path(__file__).resolve().parent))
import run as R
import engine as E
res = json.load(open(R.OUT / 'results.json'))
Z, c2 = R.build()
F = E.features(Z, 14, 1.0)
ok = np.isfinite(F['sdaily']) & np.isfinite(F['ub'][:, E.CHECKS[0]])
i0 = max(int(np.argmax(ok)), int(np.searchsorted(Z['days'], pd.Timestamp(R.SCORE_FROM).value // 86_400_000_000_000)))
g = E.run_variant(Z, F, 'V3', 0.0, True)
n = E.run_variant(Z, F, 'V3', R.C1, True)
days = Z['days'][i0:]; yrs = pd.to_datetime(days, unit='D').year
gr, nt, cost = g['net'][i0:], n['net'][i0:], n['cost'][i0:]
out = dict(gross_sharpe=R.sharpe(gr), gross_mean_bp=float(gr.mean() * 1e4), cost_mean_bp=float(cost.mean() * 1e4),
           ci_gross_mean_bp=[x * 1e4 for x in R.boot(gr, R.week_ids(days), np.random.default_rng([R.SEED, 99]))[0]],
           units_per_day=float(n['units'][i0:].mean()), lev_median=float(np.nanmedian(n['lev'][i0:])),
           null_C1_median=float(np.median(res['null']['C1'])), null_C1_p975=res['null_pct']['C1_p975'], null_pct_C1=res['null_pct']['C1'],
           by_year={int(y): dict(gross_bp=round(float(gr[yrs == y].mean() * 1e4), 2), net_bp=round(float(nt[yrs == y].mean() * 1e4), 2),
                                 cost_bp=round(float(cost[yrs == y].mean() * 1e4), 2), net_sharpe=round(R.sharpe(nt[yrs == y]), 2)) for y in sorted(set(yrs))},
           long_gross_pct=float(g['glong'][i0:].sum() * 100), short_gross_pct=float(g['gshort'][i0:].sum() * 100))
# banked window gross/cost, same engine, for comparison
zb = np.load(R.ROOT / 'analysis/output/noise-area-momentum/_cache/NQ_days_v3.npz'); Zb = {k: zb[k] for k in zb.files}
Fb = E.features(Zb, 14, 1.0); okb = np.isfinite(Fb['sdaily']) & np.isfinite(Fb['ub'][:, E.CHECKS[0]]); j0 = int(np.argmax(okb))
gb, nb = E.run_variant(Zb, Fb, 'V3', 0.0, True), E.run_variant(Zb, Fb, 'V3', R.C1, True)
out['banked'] = dict(gross_sharpe=R.sharpe(gb['net'][j0:]), gross_mean_bp=float(gb['net'][j0:].mean() * 1e4), cost_mean_bp=float(nb['cost'][j0:].mean() * 1e4),
                     units_per_day=float(nb['units'][j0:].mean()))
print(json.dumps(out, indent=1))
json.dump(out, open(R.OUT / 'decomposition.json', 'w'), indent=1)
