"""Data checks and the power table. Reads scrambled series only, never a real state-to-next-window outcome."""
from lib import *
import json, sys
if sys.argv[1:] == ['cuts']:
    c = {h: np.quantile(np.concatenate([path_rows(s, h, 500 + k).ubar.to_numpy() for k in range(10) for s in MAIN]), [1/3, 2/3]).tolist() for h in H}; json.dump(c, open(OUT/'cuts.json', 'w')); print(c); sys.exit()
for s in MAIN + HELD:
    r = dl(s); print(s, len(r), r.index[0].date(), r.index[-1].date(), 'sd%', round(r.std()*100, 3), 'max', round(r.abs().max()/r.std(), 1), end=' | ')
print()
for s in FEAT:   # do the two daily stores agree on date and size?
    x = pd.read_parquet(ROOT/f'features/{FEAT[s]}.parquet'); x = pd.Series(np.log(x.value.to_numpy()), pd.to_datetime(x.date)); x = x[x.index.dayofweek < 5].diff(); b = bars(s); e = np.r_[np.flatnonzero(np.diff(b['d60'])), len(b['d60'])-1]; y = pd.Series(np.log(b['c60'][e]), pd.to_datetime(b['d60'][e], unit='D')).diff()
    print(s, 'corr at day shift -1/0/+1:', [round(x.corr(y.shift(k)), 3) for k in (-1, 0, 1)])
for s in ('EURUSD', 'USDJPY', 'GOLD', 'DE30', 'SPX500', 'US10Y'):
    D = drivers(s); print(s, 'drivers', len(D), D.index[0].date(), D.index[-1].date(), 'median R2 63d', round(np.nanmedian(r2(D.to_numpy()/D.std().to_numpy(), 63)), 3), {c: [round(D.y.corr(D[c].shift(k)), 2) for k in (-1, 0, 1)] for c in D.columns[1:]})
P = []
for part, hor in CELLS:
    for col in ('hit', 'trend'):
        P.append(dict(part=part, hor=hor, col=col))
res = {(p['part'], p['hor'], p['col']): [] for p in P}; se = {}
for part, hor in CELLS:
    for k in range(DRAWS):
        f = rows(part, hor, MAIN, k)
        for col in ('hit', 'trend'):
            o = gap(f, col, np.random.default_rng([SEED, k]) if k < 4 else None, 126 if hor == 'quarter' else 63); res[part, hor, col].append(o['est'])
            if k < 4: se.setdefault((part, hor, col), []).append(o['se'])
    for col in ('hit', 'trend'):
        z = np.array(res[part, hor, col]); sd = max(z.std(), np.mean(se[part, hor, col])); print(part, hor, col, 'n', o['n'], 'mean', round(z.mean(), 4), 'sd', round(z.std(), 4), 'boot se', round(np.mean(se[part, hor, col]), 4), 'MDE', round(3.7*sd, 4), flush=True)
json.dump({'|'.join(k): v for k, v in res.items()}, open(OUT/'scrambled.json', 'w'))
