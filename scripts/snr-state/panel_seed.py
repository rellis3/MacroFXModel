"""Freezes what the state-horizon engine needs from the study: each market's own thirds of the 63-session driver share, month-end history, and one worked window per
market type for the JS parity test. python scripts/snr-state/panel_seed.py -> js/core/stateHorizonSeed.json, js/core/stateHorizon.fixture.json"""
from lib import *; import lib
lib.LIVE = True; seed = {}; fix = {}
for s in MAIN:
    f = drv_rows(s, 'month'); x = f.iloc[-1]; m = f.u[f.index >= '2016-01-01'].resample('ME').last().dropna()
    seed[s] = dict(lo=round(float(x.clo), 4), hi=round(float(x.chi), 4), asOf=str(f.index[-1].date()), n=len(f), from_=str(f.index[0].date()), months=[[d.strftime('%Y-%m'), round(float(v), 3)] for d, v in m.items()]); seed[s]['from'] = seed[s].pop('from_')
    D = drivers(s).tail(63)
    if s in ('EURUSD', 'USDJPY', 'NQ', 'GOLD', 'US10Y'): fix[s] = dict(cols=list(D.columns), rows=[[float(f'{v:.9g}') for v in r] for r in D.to_numpy()], r2=float(x.u), date=str(D.index[-1].date()))
json.dump(dict(study='snr-state', frozen='2026-12-26', window=63, markets=seed), open(ROOT/'js/core/stateHorizonSeed.json', 'w'), separators=(',', ':'))
json.dump(fix, open(ROOT/'js/core/stateHorizon.fixture.json', 'w'), separators=(',', ':'))
for s, v in seed.items(): print(s, v['lo'], v['hi'], v['asOf'], v['n'], v['months'][-1], len(v['months']))
