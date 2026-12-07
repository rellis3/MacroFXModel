"""day-bias-replay step 3: the London trading day as Max trades it, from the research M1 cache.

python scripts/day-bias-replay/build_session.py <outDir>
Owner 2026-12-07: the 1-day bias is the 07:00 London call (Max posts his morning bias at 07:00; exits at 21:00, on "the
bias has changed", or at his stop), traded to the end of London (16:30) and to 21:00.
Per market and London date (weekdays), all times Europe/London, M1 mid:
  o00   first bar at/after 00:00         a_hi, a_lo   00:00-06:59 high / low (the Asia session, owner ruling 2026-12-04)
  p07   open of the first bar at/after 07:00 (the entry)
  p1630 close of the last bar before 16:30   p21  close of the last bar before 21:00
  hiL, loL  07:00-16:29 high / low          hiD, loD  07:00-20:59 high / low (the stop path, entry bar included)
  pL_prev / pD_prev are the previous day's p1630 / p21 (for yesterday's London and New York legs)
Writes <outDir>/session.parquet.
"""
import os, sys
import numpy as np, pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
OUT = sys.argv[1]
M1 = 'VolRangeForecaster/data/m1'
FILES = {a: a.lower() for a in ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURGBP', 'EURJPY', 'EURCHF', 'EURAUD', 'EURCAD',
                                'EURNZD', 'GBPJPY', 'GBPCHF', 'GBPAUD', 'GBPCAD', 'GBPNZD', 'AUDJPY', 'AUDNZD', 'AUDCAD', 'AUDCHF', 'NZDJPY', 'NZDCAD',
                                'CADJPY', 'CADCHF', 'CHFJPY']}
FILES.update({'US500': 'spx500', 'NAS100': 'nq', 'US30': 'us30', 'US2000': 'us2000', 'DE40': 'de30', 'UK100': 'uk100', 'XAUUSD': 'gold'})

rows = []
for a, f in FILES.items():
    src = next((f'{d}/{f}_m1.parquet' for d in (M1, 'portfolioBacktest/cache') if os.path.exists(f'{d}/{f}_m1.parquet')), None)
    if not src:
        print(a, 'no M1 file, skipped', flush=True); continue
    df = pd.read_parquet(src, columns=['open', 'high', 'low', 'close'])
    t = df.index.tz_convert('Europe/London') if df.index.tz is not None else df.index.tz_localize('UTC').tz_convert('Europe/London')
    mins = t.hour * 60 + t.minute
    df = df.assign(date=pd.to_datetime(t.date), m=mins).reset_index(drop=True)
    df = df[df.date.dt.dayofweek < 5]
    g = df.groupby('date')
    asia = df[df.m < 420].groupby('date')
    day = df[(df.m >= 420)]
    L, D = day[day.m < 990].groupby('date'), day[day.m < 1260].groupby('date')
    r = pd.DataFrame({'o00': g.open.first(), 'a_hi': asia.high.max(), 'a_lo': asia.low.min(),
                      'p07': day.groupby('date').open.first(), 'p1630': L.close.last(), 'p21': D.close.last(),
                      'hiL': L.high.max(), 'loL': L.low.min(), 'hiD': D.high.max(), 'loD': D.low.min(),
                      'nL': L.open.size(), 'first07': day.groupby('date').m.first()})
    r = r[(r.nL >= 300) & (r.first07 <= 425)].drop(columns=['nL', 'first07'])     # a real London day with a bar within 5 min of 07:00
    r.index.name = 'date'; r = r.reset_index(); r['asset'] = a
    rows.append(r)
    print(a, len(r), r.date.min().date(), r.date.max().date(), flush=True)
s = pd.concat(rows).sort_values(['asset', 'date']).reset_index(drop=True)
s['pL_prev'] = s.groupby('asset').p1630.shift(1)
s['pD_prev'] = s.groupby('asset').p21.shift(1)
s.to_parquet(f'{OUT}/session.parquet')
print('rows', len(s))
