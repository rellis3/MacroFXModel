"""es-option-size-vs-site. Rules: forge/ES_OPTION_SIZE_VS_SITE_PREREG.md
    python score.py --count    how noisy the comparison is, from the site's own forecasts against each other; no option data scored
    python score.py            the registered run"""
import json, sys
from datetime import datetime, timezone
from pathlib import Path
import numpy as np, pandas as pd
COUNT = '--count' in sys.argv
ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / 'analysis/output/es-option-size-vs-site'; SEED, B, START, BAR = 20261230, 5000, 30, 0.10
R = pd.read_csv(ROOT / 'analysis/output/es-option-move-size/rows.csv').merge(pd.read_csv(OUT / 'forecasts.csv'), on=['day', 'slot'], validate='1:1').sort_values(['day', 'slot'])
for c in ('cloud_ny', 'cloud', 'chosen', 'export', 'clock_ny'): R[c] = np.log(R[c])
days = sorted(R.day.unique()); n = len(days); assert len(R) == 5 * n; y = R.y.values.reshape(n, 5); X = lambda c: R[c].values.reshape(n, 5)
def errors(cols):                       # absolute log error, each day forecast from a fit on earlier days only: one level per checkpoint plus one slope per input
    S = np.tile(np.eye(5), (n, 1)); A = np.c_[S, *[X(c).ravel() for c in cols]]; Y = y.ravel(); out = np.full((n, 5), np.nan)
    for d in range(START, n): out[d] = np.abs(Y[5 * d:5 * d + 5] - A[5 * d:5 * d + 5] @ np.linalg.lstsq(A[:5 * d], Y[:5 * d], rcond=None)[0])
    return out[START:]
M = {'cloud': ['cloud_ny'], 'chosen': ['chosen', 'range_so_far'], 'export': ['export', 'range_so_far'], 'cloud as served': ['cloud'], 'plain clock': ['clock_ny']}
if not COUNT: M.update({'option': ['implied'], 'cloud + option': ['cloud_ny', 'implied'], 'chosen + option': ['chosen', 'range_so_far', 'implied'], 'cloud + chosen': ['cloud_ny', 'chosen', 'range_so_far'], 'cloud + chosen + option': ['cloud_ny', 'chosen', 'range_so_far', 'implied']})
E = {k: errors(v) for k, v in M.items()}; T = n - START; J = np.random.default_rng(SEED).integers(0, T, (B, T))
def cut(new, old, level=.05):
    a, b = E[new].mean(1), E[old].mean(1); bt = 1 - a[J].mean(1) / b[J].mean(1); d = b - a; h = np.arange(T) < T / 2; est = float(1 - a.mean() / b.mean()); sg = 1 if est >= 0 else -1; keep = np.ones(T, bool); keep[np.argsort(-sg * d)[:3]] = False
    g = lambda k: float(1 - a[k].mean() / b[k].mean())
    return dict(days=T, est=est, ci=[float(v) for v in np.quantile(bt, [level / 2, 1 - level / 2])], ci95=[float(v) for v in np.quantile(bt, [.025, .975])], half1=g(h), half2=g(~h), without_best3=g(keep), days_better_pct=float((d > 0).mean() * 100), se=float(bt.std()), mde=float((2.394 + .842) * bt.std()), by_slot={int(s): round(float(1 - E[new][:, i].mean() / E[old][:, i].mean()), 3) for i, s in enumerate((630, 690, 750, 810, 870))})
if COUNT:
    for a, b in (('cloud', 'chosen'), ('cloud', 'export'), ('cloud', 'plain clock'), ('chosen', 'export'), ('cloud as served', 'cloud')): c = cut(a, b); print(a, 'against', b, 'test days', T, 'se', round(c['se'], 3), 'MDE', round(c['mde'], 3))
    sys.exit()
CELLS = {'V1 option against cloud': ('option', 'cloud'), 'V2 option against chosen line': ('option', 'chosen'), 'V3 cloud + option against cloud': ('cloud + option', 'cloud')}; res = {}
for k, (a, b) in CELLS.items():
    o = cut(a, b, .05 / 3); o['gates'] = dict(interval=o['ci'][0] > 0, halves=o['half1'] > 0 and o['half2'] > 0, not_three_days=o['without_best3'] > 0)
    o['verdict'] = 'VALIDATED' if all(o['gates'].values()) else 'NULL' if o['mde'] <= BAR and o['ci95'][1] < BAR else 'UNDERPOWERED'; res[k] = o
desc = {f'{a} against {b}': cut(a, b) for a, b in (('option', 'export'), ('option', 'cloud as served'), ('option', 'plain clock'), ('cloud', 'plain clock'), ('cloud', 'chosen'), ('chosen + option', 'chosen'), ('cloud + chosen + option', 'cloud + chosen'))}
out = dict(id='es-option-size-vs-site', ranAt=datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), seed=SEED, B=B, prereg='forge/ES_OPTION_SIZE_VS_SITE_PREREG.md', days=n, test_days=T, verdicts={k: v['verdict'].lower() for k, v in res.items()},
    cells=[dict(name=k, n=T, est=v['est'], lo=v['ci'][0], hi=v['ci'][1], mde=v['mde'], bar=BAR, verdict=v['verdict'].lower()) for k, v in res.items()], main=res, described=desc, mean_error={k: float(v.mean()) for k, v in E.items()}, typical_miss_pct={k: float((np.exp(np.median(v)) - 1) * 100) for k, v in E.items()})
(OUT / 'results.json').write_text(json.dumps(out, indent=1)); print(json.dumps(out, indent=1))
