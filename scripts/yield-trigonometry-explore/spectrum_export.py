"""Export the Q2 spectrum curves (observed / mean AR(1) surrogate, and the surrogate 95th percentile per bin) for the
paper page. Same method and seed as explore.py, full window only. argv: fred_dir out_json"""
import sys, json, numpy as np, pandas as pd
from scipy import signal
rng = np.random.default_rng(20261207)
D, OUT = sys.argv[1], sys.argv[2]
def fred(s): return pd.to_numeric(pd.read_csv(f'{D}/{s}.csv', index_col=0, parse_dates=True).iloc[:, 0], errors='coerce')
y = pd.concat({'y2': fred('DGS2'), 'y10': fred('DGS10')}, axis=1).loc['1990-01-02':'2026-08-21'].dropna()
res = {}
for name, ser in {'d2y': y.y2.diff(), 'd10y': y.y10.diff(), 'dslope': (y.y10 - y.y2).diff()}.items():
    x = ser.dropna().values; x = x - x.mean()
    a = np.corrcoef(x[:-1], x[1:])[0, 1]; e = x[1:] - a * x[:-1]
    f, P = signal.welch(x, nperseg=512)
    Ps = []
    for _ in range(300):
        ee = rng.choice(e, len(x)); s = np.empty(len(x)); s[0] = x[0]
        for t in range(1, len(x)): s[t] = a * s[t - 1] + ee[t]
        Ps.append(signal.welch(s, nperseg=512)[1])
    Ps = np.array(Ps); mu = Ps.mean(0)
    keep = (f > 1 / 260) & (f < 1 / 2.5)
    res[name] = {'period': [round(1 / v, 2) for v in f[keep]], 'ratio': [round(v, 3) for v in (P / mu)[keep]],
                 'p95': [round(v, 3) for v in np.percentile(Ps / mu, 95, axis=0)[keep]]}
json.dump(res, open(OUT, 'w'))
