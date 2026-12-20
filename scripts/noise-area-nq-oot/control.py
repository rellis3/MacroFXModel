"""Bug-audit control (descriptive, not in the gate): the OOT day builder run on the banked window 2015-12 -> 2026-08-21
from the same OANDA file. If the builder is sound it should track the banked futures result (net Sharpe 1.15)."""
import sys, json
from pathlib import Path
import numpy as np, pandas as pd
sys.path.insert(0, str(Path(__file__).resolve().parent))
import run as R
import engine as E
R.BUILD_FROM, R.SCORE_FROM, R.SCORE_TO = '2015-11-01', '2015-12-28', '2026-08-21'
_b = R.build
def build():
    import pandas as pd
    src = pd.read_parquet
    return _b()
# widen the read window: build() filters time < 2015-12-26, so patch via a copy of its logic
import inspect
code = inspect.getsource(R.build).replace("(d.time < '2015-12-26')", "(d.time < '2026-08-23')")
ns = dict(R.__dict__); exec(code, ns); Z, c2 = ns['build']()
F = E.features(Z, 14, 1.0)
ok = np.isfinite(F['sdaily']) & np.isfinite(F['ub'][:, E.CHECKS[0]])
i0 = max(int(np.argmax(ok)), int(np.searchsorted(Z['days'], pd.Timestamp(R.SCORE_FROM).value // 86_400_000_000_000)))
out = {}
for k, cost, sized, v in (('V3_C1', R.C1, True, 'V3'), ('V3_gross', 0.0, True, 'V3'), ('V2_1x_C1', R.C1, False, 'V2')):
    x = E.run_variant(Z, F, v, cost, sized)['net'][i0:]
    out[k] = dict(n=len(x), sharpe=R.sharpe(x), mean_bp=float(x.mean() * 1e4))
# correlation with the banked futures V3 daily series
zb = np.load(R.ROOT / 'analysis/output/noise-area-momentum/_cache/NQ_days_v3.npz')
Fb = E.features({k: zb[k] for k in zb.files}, 14, 1.0)
rb = E.run_variant({k: zb[k] for k in zb.files}, Fb, 'V3', R.C1, True)['net']
sb = pd.Series(rb, index=zb['days']); so = pd.Series(E.run_variant(Z, F, 'V3', R.C1, True)['net'], index=Z['days'])
j = sb.index.intersection(so.index[i0:])
out['banked_futures_V3_sharpe_same_days'] = R.sharpe(sb[j].to_numpy())
out['corr_daily_with_banked'] = float(np.corrcoef(sb[j], so[j])[0, 1]); out['common_days'] = len(j)
print(json.dumps(out, indent=1))
json.dump(out, open(R.OUT / 'control_banked_window.json', 'w'), indent=1)
