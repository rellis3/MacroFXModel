"""day-bias-replay step 12: score the bias + lines system (system.parquet from build_system.py, scores.parquet from replay.py SCORES=).

python scripts/day-bias-replay/system_replay.py <dataDir>
EXPLORATORY, rules fixed before the first run. Side = sign of the midnight 1-day bias score (fitted 2016-2021). Scored 2022 to the last day.
Strength weak < 0.5 <= medium < 1 <= strong. Cost 0.03 sigma a round trip, charged in R as 0.03 sigma / planned risk (0.5 Rh for every variant).
Controls on the same fills: MIRROR (the opposite side), LONG (always long), RANDOM (a coin, seed fixed).
R per filled trade; also R per day offered (unfilled = 0), the fill rate, and a 10-day block bootstrap CI on the daily mean.
Writes analysis/output/day-bias-replay/system_results.json.
"""
import json, sys
import numpy as np, pandas as pd

DIR = sys.argv[1]; SEED, B, BLK, COST = 20261208, 2000, 10, 0.03
rng = np.random.default_rng(SEED)
x = pd.read_parquet(f'{DIR}/system.parquet'); x['date'] = x.date.astype('datetime64[ns]')
sc = pd.read_parquet(f'{DIR}/scores.parquet'); sc['date'] = sc.date.astype('datetime64[ns]')
dl = pd.read_parquet(f'{DIR}/daily.parquet').sort_values(['asset', 'date']); dl['date'] = dl.date.astype('datetime64[ns]')
dl['sig'] = dl.groupby('asset').o.transform(lambda o: np.log(o / o.shift(1)).rolling(20, min_periods=20).std())
x = x.merge(sc, on=['asset', 'date']).merge(dl[['asset', 'date', 'sig']], on=['asset', 'date']).dropna(subset=['s', 'sig'])
x['costR'] = COST * x.sig / (0.5 * x.Rh)
x['str'] = pd.cut(x.s.abs(), [-1, 0.5, 1.0, 99], labels=['weak', 'medium', 'strong'])
IDX = ('US500', 'NAS100', 'US30', 'US2000', 'DE40', 'UK100')
x['cls'] = np.where(x.asset.isin(IDX), 'IDX', np.where(x.asset == 'XAUUSD', 'GOLD', 'FX'))
VARS = ['PULL', 'PULL2', 'BRK', 'MKT', 'MKT2']
print('rows', len(x), x.date.min().date(), x.date.max().date())


def boot(v):
    v = v.values; n = len(v)
    if n < 2 * BLK: return [None, None]
    nb = int(np.ceil(n / BLK)); m = np.empty(B)
    for b in range(B):
        st = rng.integers(0, n, nb); m[b] = v[(st[:, None] + np.arange(BLK)).ravel()[:n] % n].mean()
    return [round(float(np.quantile(m, .025)), 4), round(float(np.quantile(m, .975)), 4)]


def pick(df, v, side):
    L = side > 0
    f = np.where(L, df[f'{v}_L_f'], df[f'{v}_S_f']); R = np.where(L, df[f'{v}_L_R'], df[f'{v}_S_R'])
    return pd.Series(f, index=df.index), pd.Series(np.where(f == 1, R - df.costR, 0.0), index=df.index)


def summ(df, v, side):
    if len(df) < 30: return None
    f, R = pick(df, v, side); F = f == 1
    if F.sum() < 30: return None
    return {'days': int(len(df)), 'fills': int(F.sum()), 'fillRate': round(float(F.mean()), 3), 'win': round(float((R[F] > 0).mean()), 4),
            'R': round(float(R[F].mean()), 4), 'R_CI': boot(R[F].groupby(df.date[F]).mean()), 'R_perDay': round(float(R.mean()), 4)}


oos = x[x.date >= '2022-01-01']; fit = x[x.date <= '2021-12-31']
side = np.sign(x.s)
res = {'rows': int(len(x)), 'variants': {}}
for v in VARS:
    so = side[oos.index]
    r = {'bias': summ(oos, v, so), 'mirror': summ(oos, v, -so), 'long': summ(oos, v, pd.Series(1.0, index=oos.index)),
         'random': summ(oos, v, pd.Series(rng.choice([-1.0, 1.0], len(oos)), index=oos.index)), 'fitBias': summ(fit, v, side[fit.index]),
         'byStrength': {k: summ(oos[oos.str == k], v, so[oos.str == k]) for k in ['weak', 'medium', 'strong']},
         'byClass': {c: summ(oos[oos.cls == c], v, so[oos.cls == c]) for c in ['FX', 'IDX', 'GOLD']},
         'byClassStrong': {c: summ(oos[(oos.cls == c) & (oos.str == 'strong')], v, so[(oos.cls == c) & (oos.str == 'strong')]) for c in ['FX', 'IDX', 'GOLD']},
         'byYear': {str(y): summ(oos[oos.date.dt.year == y], v, so[oos.date.dt.year == y]) for y in range(2022, 2027)}}
    res['variants'][v] = r
json.dump(res, open('analysis/output/day-bias-replay/system_results.json', 'w'), indent=1)
F = lambda d: d and f"fills {d['fills']:6d} ({d['fillRate']:.2f}) win {d['win']:.3f} R {d['R']:+.4f} {d['R_CI']}"
for v, r in res['variants'].items():
    print(f'\n== {v}')
    for k in ('bias', 'mirror', 'long', 'random', 'fitBias'): print(f'  {k:8s}', F(r[k]))
    for k, d in r['byStrength'].items(): print(f'  {k:8s}', F(d))
    for k, d in r['byClass'].items(): print(f'  {k:8s}', F(d))
    for k, d in r['byClassStrong'].items(): print(f'  {k}-str ', F(d))
    for k, d in r['byYear'].items(): print(f'  {k:8s}', F(d))
