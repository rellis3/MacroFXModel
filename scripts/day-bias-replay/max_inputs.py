# which 07:00 inputs line up with Max's side? (descriptive, 2 months)
import json, sys, numpy as np, pandas as pd
exec(open('scripts/day-bias-replay/session_replay.py').read().split("def trade(")[0].replace("DIR = sys.argv[1]; MAXF = sys.argv[2] if len(sys.argv) > 2 else None", "DIR = sys.argv[1]; MAXF = sys.argv[2]"))
rec = json.load(open(MAXF))['data']['records']
SYM = {'GOLD': 'XAUUSD', 'XAUUSD': 'XAUUSD', 'NAS100': 'NAS100', 'SP500': 'US500', 'US30': 'US30', 'DJI30': 'US30'}
mx = []
for x in rec:
    t = pd.Timestamp(x['posted_ts'], unit='s', tz='UTC').tz_convert('Europe/London'); a = SYM.get(x['symbol'], x['symbol'])
    if t.hour == 7 and a in set(s.asset): mx.append({'asset': a, 'date': pd.Timestamp(t.date()), 'side': 1 if x['side'] == 'BUY' else -1})
mx = pd.DataFrame(mx).drop_duplicates(['asset', 'date']).merge(s, on=['asset', 'date'])
print('calls', len(mx), 'long share', round((mx.side > 0).mean(), 2), 'by asset', mx.groupby('asset').side.agg(['count', 'mean']).to_dict('index'))
for k in INPUTS + ['yL']:
    v = np.sign(mx[k]); print(f'{k:6s} same sign as Max {((v == mx.side)[v != 0]).mean():.2f}   mean(input x side) {(mx[k] * mx.side).mean():+.2f}')
# USD-side view: is Max short USD-legged pairs (dollar call)?
fx = mx[mx.asset.str.len() == 6]; fx = fx[fx.asset.str.contains('USD')]
fx = fx.assign(usd=np.where(fx.asset.str.startswith('USD'), fx.side, -fx.side))
print('FX USD-pair calls', len(fx), 'USD long share', round((fx.usd > 0).mean(), 2))
