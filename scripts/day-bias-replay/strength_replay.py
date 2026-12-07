"""day-bias-replay step 8: the audit of the 50% and currency strength (owner 2026-12-07: "how can bullish to bearish be a 50.1% thing ...
there's no strength of currency"). EXPLORATORY, rules fixed before the first run.

python scripts/day-bias-replay/strength_replay.py <dataDir>
AUDIT (would expose a broken pipeline):
  A1 size control: does yesterday's absolute London move predict today's absolute move? (vol clusters; a mis-aligned join kills it)
  A2 signal control: an input built as today's move + noise at a known signal-to-noise must score its theoretical hit rate.
CURRENCY STRENGTH at 07:00: for the 8 currencies, strength = average sigma-move of the currency across its 6-7 pairs over a window:
  ASIA (00:00-07:00), Y (yesterday 07:00-21:00), D5 (5 days to 07:00), D20 (20 days to 07:00).
  Every pair's score = strength(base) - strength(quote). Trade every pair by the score's sign (follow), and the extremes only
  (strongest vs weakest currency, 1 pair a day; top 3 pairs by |score|). The follow/fade side is chosen on 2016-2021, scored 2022 on.
Trade rule as before: 07:00 entry, stop 0.5 / 1 sigma worst case, exit 16:30 (L) / 21:00 (D), cost 0.03 sigma.
Writes analysis/output/day-bias-replay/strength_results.json.
"""
import json, sys
import numpy as np, pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
DIR = sys.argv[1]; OUT = 'analysis/output/day-bias-replay'
SEED, B, BLK, COST = 20261207, 2000, 10, 0.03
rng = np.random.default_rng(SEED)
CCY = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF']
s = pd.read_parquet(f'{DIR}/session.parquet'); s['date'] = s.date.astype('datetime64[ns]')
dl = pd.read_parquet(f'{DIR}/daily.parquet').sort_values(['asset', 'date']); dl['date'] = dl.date.astype('datetime64[ns]')
sig = pd.concat([pd.DataFrame({'asset': a, 'date': g.date, 'sig': np.log(g.o / g.o.shift(1)).rolling(20, min_periods=20).std()}) for a, g in dl.groupby('asset')])
s = s[s.asset.str.len() == 6].merge(sig, on=['asset', 'date']).sort_values(['asset', 'date']).reset_index(drop=True)
L = np.log
s['p07p'] = s.groupby('asset').p07.shift(1)
s['ASIA'] = L(s.p07 / s.o00) / s.sig
s['Y'] = L(s.pD_prev / s.p07p) / s.sig
s['D5'] = L(s.p07 / s.groupby('asset').p07.shift(5)) / (s.sig * np.sqrt(5))
s['D20'] = L(s.p07 / s.groupby('asset').p07.shift(20)) / (s.sig * np.sqrt(20))
s['yL'] = L(s.p1630 / s.p07) / s.sig; s['yD'] = L(s.p21 / s.p07) / s.sig
for w in ('L', 'D'):
    s[f'up{w}'] = L(s[f'hi{w}'] / s.p07) / s.sig; s[f'dn{w}'] = L(s[f'lo{w}'] / s.p07) / s.sig
s['yLp'] = s.groupby('asset').yL.shift(1)
s = s.dropna(subset=['ASIA', 'Y', 'D5', 'D20', 'yL', 'yD', 'sig']).reset_index(drop=True)
s['base'], s['quote'] = s.asset.str[:3], s.asset.str[3:]
WIN = ['ASIA', 'Y', 'D5', 'D20']


def boot(x):
    x = x.values; n = len(x)
    if n < 2 * BLK: return [None, None]
    nb = int(np.ceil(n / BLK)); m = np.empty(B)
    for b in range(B):
        st = rng.integers(0, n, nb); m[b] = x[(st[:, None] + np.arange(BLK)).ravel()[:n] % n].mean()
    return [round(float(np.quantile(m, .025)), 4), round(float(np.quantile(m, .975)), 4)]


def summ(df, side, w):
    m = side.notna() & (side != 0); df, side = df[m], side[m]
    if len(df) < 20: return None
    out = {'calls': int(len(df)), 'hit': round(float((side * df[f'y{w}'] > 0).mean()), 4), 'moveSigma': round(float((side * df[f'y{w}']).mean()), 4)}
    for k in (0.5, 1.0):
        adverse = np.where(side > 0, -df[f'dn{w}'], df[f'up{w}'])
        r = pd.Series(np.where(adverse >= k, -1.0, side * df[f'y{w}'] / k) - COST / k, index=df.index)
        out[f'R{k}'] = round(float(r.mean()), 4); out[f'R{k}_CI'] = boot(r.groupby(df.date).mean())
    return out


res = {'audit': {}, 'strength': {}}
# A1: size clusters
a1 = s.dropna(subset=['yLp'])
res['audit']['A1_absMove_corr_yesterday_today'] = round(float(np.corrcoef(a1.yLp.abs(), a1.yL.abs())[0, 1]), 4)
res['audit']['A1_absMove_corr_shuffled'] = round(float(np.corrcoef(a1.yLp.abs().sample(frac=1, random_state=1).values, a1.yL.abs())[0, 1]), 4)
# A2: known-signal control: x = yL + noise with sd chosen so corr(x, yL) = rho; theory hit = 0.5 + asin(rho)/pi
for rho in (0.05, 0.1, 0.3):
    z = (s.yL - s.yL.mean()) / s.yL.std(); x = rho * z + np.sqrt(1 - rho ** 2) * rng.standard_normal(len(s))
    res['audit'][f'A2_rho{rho}'] = {'theory': round(0.5 + np.arcsin(rho) / np.pi, 4), 'got': round(float((np.sign(x) * s.yL > 0).mean()), 4)}

# strength per currency per date and window
long = []
for c in CCY:
    b = s[s.base == c][['date'] + WIN]; q = s[s.quote == c][['date'] + WIN]; q[WIN] = -q[WIN]
    g = pd.concat([b, q]).groupby('date')[WIN].mean(); g['ccy'] = c; long.append(g.reset_index())
st = pd.concat(long)
for W_ in WIN:
    piv = st.pivot(index='date', columns='ccy', values=W_)
    s[f'S_{W_}'] = piv.reindex(s.date).lookup(s.date, s.base) - piv.reindex(s.date).lookup(s.date, s.quote) if hasattr(pd.DataFrame, 'lookup') else \
        piv.stack().reindex(list(zip(s.date, s.base))).values - piv.stack().reindex(list(zip(s.date, s.quote))).values
s['S_ALL'] = s[[f'S_{w}' for w in WIN]].mean(axis=1)
fit, oos = s.date <= '2021-12-31', s.date >= '2022-01-01'
for W_ in WIN + ['ALL']:
    col = f'S_{W_}'
    for w in ('L', 'D'):
        f = summ(s[fit], np.sign(s.loc[fit, col]), w); follow = 1 if f['moveSigma'] > 0 else -1
        side = follow * np.sign(s[col])
        rk = s.groupby('date')[col].transform(lambda v: v.abs().rank(ascending=False, method='first'))
        r = {'follow': follow, 'fitAll': summ(s[fit], side[fit], w), 'oosAll': summ(s[oos], side[oos], w),
             'oosTop1': summ(s[oos & (rk == 1)], side[oos & (rk == 1)], w), 'oosTop3': summ(s[oos & (rk <= 3)], side[oos & (rk <= 3)], w),
             'fitTop1': summ(s[fit & (rk == 1)], side[fit & (rk == 1)], w)}
        res['strength'][f'{W_}/{w}'] = r
json.dump(res, open(f'{OUT}/strength_results.json', 'w'), indent=1, default=str)
print(json.dumps(res['audit'], indent=1))
F = lambda v: v and (v['calls'], v['hit'], v['moveSigma'], v['R1.0'], v['R1.0_CI'])
for k, r in res['strength'].items():
    print(f'\n== {k} follow={r["follow"]}'); [print('  ', n, F(r[n])) for n in ('fitAll', 'oosAll', 'fitTop1', 'oosTop1', 'oosTop3')]
