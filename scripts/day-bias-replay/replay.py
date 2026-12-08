"""day-bias-replay step 2: the 1-day bias at every London midnight, fitted on 2016-2021, scored on 2022 to today.

python scripts/day-bias-replay/replay.py <dataDir>
dataDir: daily.parquet (build_daily.py) and the FRED csvs DGS2, VIXCLS, T10YIE, DFII10 (fredgraph, keyless).
EXPLORATORY (owner 2026-12-07: "1-day bias engine"). Every rule below was fixed before the first run.

At London midnight D, using only what is known then:
  price   REV1  the day that just ended (o[D]/o[D-1]) in sigma          MOM5 / MOM20  5- and 20-day move in sigma*sqrt(n)
          CLOC  where yesterday closed in its range (-1 low .. +1 high)
  dollar  USDX1 / USDX5  USD basket (EUR, GBP, AUD, NZD, JPY, CAD, CHF legs vs USD) 1- and 5-day move, from the same bars
  rates   US2Y1 / US2Y5, VIX1 / VIX5, BEI1 / BEI5, TIPS1 / TIPS5: FRED change to the last obs dated before D, z by its trailing 250-obs sd
Every input is clipped to +-3. Outcome: log(o[D+1]/o[D]) / sigma (sigma = sd of the last 20 daily moves that ended by D).
Weights: each input's correlation with the outcome over the fit window, half the asset's own and half its class pool.
WITH THE TREND, run with TREND=1 (owner 2026-12-08: "I want to go with the trend"; day-bias-2): the fit set the price and dollar weights negative in FX, so the
engine faded the move without anyone asking for it. The sizes stay as fitted; the signs are fixed:
  price  REV1 MOM5 MOM20 CLOC  always +|w|: the market's own move up -> lean long
  dollar USDX1 USDX5  +|w| x the market's dollar side (USDJPY +1, EURUSD -1, gold -1; crosses and indices 0): the dollar's move continues
  rates & risk stay as fitted (they are drivers, not the market's own move).
Score s = sum(w * z), scaled by its fit-window sd. Call = sign(s); strength |s|: weak < 0.5 <= medium < 1 <= strong.
Scored 2022-01-03 onward: hit rate, mean signed move in sigma, net of 0.03 sigma a round trip, by strength, class and year;
day-block bootstrap (10-day blocks, B 2000, seed 20261207) on the daily portfolio; a random-sign placebo.
Writes analysis/output/day-bias-replay/results.json and js/core/dayBiasWeights.json (the live engine's weights and hit rates).
"""
import json, os, sys
import numpy as np, pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
DIR, OUT = sys.argv[1], 'analysis/output/day-bias-replay'
os.makedirs(OUT, exist_ok=True)
FIT_END, OOS_FROM, SEED, B, BLK, COST = '2021-12-31', '2022-01-03', 20261207, 2000, 10, 0.03
rng = np.random.default_rng(SEED)
PRICE, DOLLAR = ['REV1', 'MOM5', 'MOM20', 'CLOC'], ['USDX1', 'USDX5']
FRED = {'US2Y': 'DGS2', 'VIX': 'VIXCLS', 'BEI': 'T10YIE', 'TIPS': 'DFII10'}
INPUTS = PRICE + DOLLAR + [f'{k}{n}' for k in FRED for n in (1, 5)]
USD_LEGS = {'EURUSD': -1, 'GBPUSD': -1, 'AUDUSD': -1, 'NZDUSD': -1, 'USDJPY': 1, 'USDCAD': 1, 'USDCHF': 1}
cls = lambda a: 'IDX' if a in ('US500', 'NAS100', 'US30', 'US2000', 'DE40', 'UK100', 'JP225') else 'METAL' if a.startswith('XA') or a == 'XPTUSD' else 'FX'

dl = pd.read_parquet(f'{DIR}/daily.parquet').sort_values(['asset', 'date'])
frames = []
for a, g in dl.groupby('asset'):
    g = g.set_index('date')
    p1 = np.log(g.o / g.o.shift(1))
    sig = p1.rolling(20, min_periods=20).std()
    f = pd.DataFrame(index=g.index)
    f['asset'], f['p1'], f['sig'] = a, p1, sig
    f['REV1'] = p1 / sig
    f['MOM5'] = np.log(g.o / g.o.shift(5)) / (sig * np.sqrt(5))
    f['MOM20'] = np.log(g.o / g.o.shift(20)) / (sig * np.sqrt(20))
    rng_ = (g.h - g.l).shift(1)
    f['CLOC'] = (2 * (g.c.shift(1) - g.l.shift(1)) / rng_ - 1).where(rng_ > 0)
    f['y'] = np.log(g.o.shift(-1) / g.o) / sig
    frames.append(f)
d = pd.concat(frames).reset_index().rename(columns={'index': 'date'}); d['date'] = d.date.astype('datetime64[ns]')

# USD basket from the same bars
leg = d[d.asset.isin(USD_LEGS)].copy(); leg['u'] = leg.p1 * leg.asset.map(USD_LEGS)
usd = leg.groupby('date').u.mean().sort_index()
usd_sd = usd.shift(0).rolling(250, min_periods=60).std()
ux = pd.DataFrame({'USDX1': usd / usd_sd, 'USDX5': usd.rolling(5).sum() / (usd_sd * np.sqrt(5))})
d = d.merge(ux, left_on='date', right_index=True, how='left')

# FRED: last obs dated before D
for k, s in FRED.items():
    x = pd.read_csv(f'{DIR}/{s}.csv'); x.columns = ['date', 'v']; x['v'] = pd.to_numeric(x.v, errors='coerce'); x = x.dropna()
    x['date'] = pd.to_datetime(x.date); x = x.sort_values('date').reset_index(drop=True)
    c1, c5 = x.v.diff(), x.v.diff(5)
    x[f'{k}1'] = c1 / c1.rolling(250, min_periods=60).std()
    x[f'{k}5'] = c5 / c5.rolling(250, min_periods=60).std()
    x['key'] = (x.date + pd.Timedelta(days=1)).astype('datetime64[ns]')        # an obs dated t is known at the midnight that starts t+1
    d = d.sort_values('date')
    d = pd.merge_asof(d, x[['key', f'{k}1', f'{k}5']].sort_values('key'), left_on='date', right_on='key', direction='backward').drop(columns='key')
d[INPUTS] = d[INPUTS].clip(-3, 3)
d['cls'] = d.asset.map(cls)
d = d.dropna(subset=['y'] + INPUTS).sort_values(['asset', 'date']).reset_index(drop=True)
fit, oos = d[d.date <= FIT_END], d[d.date >= OOS_FROM]
print('rows', len(d), 'fit', len(fit), 'oos', len(oos), 'assets', d.asset.nunique(), 'oos to', d.date.max().date())

# weights: half the asset's own correlation, half its class pool
corr = lambda g: pd.Series({k: np.corrcoef(g[k], g.y)[0, 1] for k in INPUTS})
cpool = {c: corr(g) for c, g in fit.groupby('cls')}
allpool = corr(fit)
DSIDE = {**USD_LEGS, 'XAUUSD': -1}


def trend(w, a=None, c=None):
    """with the trend: price weights +|w|; dollar weights +|w| x the market's dollar side (0 for crosses, indices, mixed pools)."""
    if not os.environ.get('TREND'): return w          # TREND=1 runs the with-the-trend version (day-bias-2); the live file stays day-bias-1 until the owner switches
    w = w.copy()
    for k in PRICE: w[k] = abs(w[k])
    ds = DSIDE.get(a, -1 if c == 'METAL' else 0)
    for k in DOLLAR: w[k] = abs(w[k]) * ds
    return w


W, SD = {}, {}
for a, g in fit.groupby('asset'):
    W[a] = trend(0.5 * corr(g) + 0.5 * cpool[cls(a)], a=a)
    SD[a] = float((g[INPUTS] @ W[a]).std())
d['s'] = [np.nan] * len(d)
for a in W:
    m = d.asset == a
    d.loc[m, 's'] = (d.loc[m, INPUTS] @ W[a]) / SD[a]
d['call'] = np.sign(d.s); d['ret'] = d.call * d.y; d['net'] = d.ret - COST; d['hit'] = (d.ret > 0).astype(float)
d['str'] = pd.cut(d.s.abs(), [-1, 0.5, 1.0, 99], labels=['weak', 'medium', 'strong'])
oos = d[d.date >= OOS_FROM]
if os.environ.get('SCORES'):  # every row's score, for the system replay (system_replay.py)
    d[['asset', 'date', 's']].to_parquet(os.environ['SCORES'])
if os.environ.get('DUMP'):   # parity check rows for the live engine (js/core/dayBias.js)
    d[d.date >= '2026-11-20'][['asset', 'date', 's'] + INPUTS].assign(date=lambda x: x.date.dt.strftime('%Y-%m-%d')).to_json(os.environ['DUMP'], orient='records')


def boot(df):
    x = df.groupby('date').net.mean().values
    n = len(x); nb = int(np.ceil(n / BLK)); m = np.empty(B)
    for b in range(B):
        st = rng.integers(0, n, nb); m[b] = x[(st[:, None] + np.arange(BLK)).ravel()[:n] % n].mean()
    return [round(float(np.quantile(m, .025)), 4), round(float(np.quantile(m, .975)), 4)], round(float((m <= 0).mean()), 4)


def summ(df):
    if not len(df):
        return None
    ci, p = boot(df)
    return {'calls': int(len(df)), 'hit': round(float(df.hit.mean()), 4), 'meanSigma': round(float(df.ret.mean()), 4), 'netSigma': round(float(df.net.mean()), 4), 'netCI': ci, 'p': p}


res = {'rows': int(len(d)), 'fit': [str(fit.date.min().date()), FIT_END], 'oos': [OOS_FROM, str(d.date.max().date())], 'inputs': INPUTS,
       'all': summ(oos), 'byStrength': {k: summ(g) for k, g in oos.groupby('str', observed=True)},
       'byClass': {k: summ(g) for k, g in oos.groupby('cls')}, 'byClassStrength': {f'{c}/{k}': summ(g) for (c, k), g in oos.groupby(['cls', 'str'], observed=True)},
       'byYear': {str(k): summ(g) for k, g in oos.groupby(oos.date.dt.year)},
       'byAsset': {k: {'calls': int(len(g)), 'hit': round(float(g.hit.mean()), 4), 'netSigma': round(float(g.net.mean()), 4)} for k, g in oos.groupby('asset')},
       'fitInSample': {'hit': round(float(d[d.date <= FIT_END].hit.mean()), 4), 'meanSigma': round(float(d[d.date <= FIT_END].ret.mean()), 4)}}
pl = oos.assign(call=rng.choice([-1, 1], len(oos))); pl = pl.assign(ret=pl.call * pl.y); pl = pl.assign(net=pl.ret - COST, hit=(pl.ret > 0).astype(float))
res['placebo'] = summ(pl)
# single-input benchmarks on the same OOS rows: the class-pool sign of each input alone
res['singleInputs'] = {}
for k in INPUTS:
    sgn = np.sign(oos[k] * oos.cls.map({c: np.sign(cpool[c][k]) for c in cpool}))
    r = sgn * oos.y
    res['singleInputs'][k] = {'hit': round(float((r > 0).mean()), 4), 'meanSigma': round(float(r.mean()), 4)}
res['classPool'] = {c: {k: round(float(v), 4) for k, v in cpool[c].items()} for c in cpool}
json.dump(res, open(f'{OUT}/results.json', 'w'), indent=1)

# live weights: per asset; assets without history use their class pool (energy and JP225 use the all-asset pool)
cpoolT = {c: trend(v, c=c) for c, v in cpool.items()}; allpoolT = trend(allpool)
live = {'version': 'day-bias-2' if os.environ.get('TREND') else 'day-bias-1', 'built': str(pd.Timestamp.now().date()), 'fit': res['fit'], 'oos': res['oos'], 'inputs': INPUTS, 'buckets': [0.5, 1.0],
        'assets': {a: {'w': {k: round(float(v), 5) for k, v in W[a].items()}, 'sd': round(SD[a], 5), 'source': 'own'} for a in W},
        'pools': {**{c: {'w': {k: round(float(v), 5) for k, v in cpoolT[c].items()}} for c in cpool}, 'ALL': {'w': {k: round(float(v), 5) for k, v in allpoolT.items()}}},
        'hitRates': {k: v and {'hit': v['hit'], 'calls': v['calls'], 'netSigma': v['netSigma'], 'netCI': v['netCI']} for k, v in res['byClassStrength'].items()},
        'hitAll': {k: v and {'hit': v['hit'], 'calls': v['calls'], 'netSigma': v['netSigma'], 'netCI': v['netCI']} for k, v in res['byStrength'].items()}}
for c in cpool:   # pool sd for assets that borrow the pool
    g = fit[fit.cls == c]; live['pools'][c]['sd'] = round(float((g[INPUTS] @ cpoolT[c]).std()), 5)
live['pools']['ALL']['sd'] = round(float((fit[INPUTS] @ allpoolT).std()), 5)
json.dump(live, open('js/core/dayBiasWeights.json', 'w'), indent=1)
print(json.dumps({k: res[k] for k in ['all', 'byStrength', 'byClass', 'byYear', 'placebo', 'fitInSample']}, indent=1))
print(json.dumps(res['byClassStrength'], indent=0))
print(json.dumps(res['singleInputs']))
