"""day-bias-replay step 6: the London open as the signal (owner 2026-12-07: "I wanted my own system").

python scripts/day-bias-replay/build_open.py <outDir>
Per market and London weekday, M1 mid, Europe/London clock (same day filter as build_session.py):
  p08 p09 p1430   open of the first bar at/after 08:00, 09:00, 14:30
  for entry E in 08, 09, 1430: hi/lo from E (entry bar included) to 16:29 (L) and 20:59 (D)
  breakouts, armed 07:00 (Asia range 00:00-06:59 'A') or 08:00 (the 07:00-07:59 range 'O'), last entry 11:59:
    first bar whose high reaches the range high (long) or low reaches the range low (short); a bar that reaches both: ambiguous, no trade
    entry = the level, or the bar open if it gapped through (stop order, worst fill); path hi/lo from the entry bar (included, worst case)
Writes <outDir>/open.parquet.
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


def first_at(m, o, t):
    i = np.searchsorted(m, t); return (o[i], i) if i < len(m) and m[i] < t + 30 else (np.nan, None)


def path(h, l, i, m, end):
    j = np.searchsorted(m, end)
    return (h[i:j].max(), l[i:j].min()) if i is not None and j > i else (np.nan, np.nan)


def breakout(m, o, h, l, hi, lo, start):
    i0, i1 = np.searchsorted(m, start), np.searchsorted(m, 720)
    for i in range(i0, i1):
        up, dn = h[i] >= hi, l[i] <= lo
        if up and dn: return 0, np.nan, None, True
        if up: return 1, max(hi, o[i]), i, False
        if dn: return -1, min(lo, o[i]), i, False
    return 0, np.nan, None, False


rows = []
for a, f in FILES.items():
    src = next((f'{d}/{f}_m1.parquet' for d in (M1, 'portfolioBacktest/cache') if os.path.exists(f'{d}/{f}_m1.parquet')), None)
    if not src: continue
    df = pd.read_parquet(src, columns=['open', 'high', 'low', 'close'])
    t = df.index.tz_convert('Europe/London') if df.index.tz is not None else df.index.tz_localize('UTC').tz_convert('Europe/London')
    df = df.assign(date=pd.to_datetime(t.date), m=t.hour * 60 + t.minute).reset_index(drop=True)
    df = df[df.date.dt.dayofweek < 5]
    for d, g in df.groupby('date', sort=True):
        m, o, h, l = g.m.values, g.open.values, g.high.values, g.low.values
        if ((m >= 420) & (m < 990)).sum() < 300: continue
        i07 = np.searchsorted(m, 420)
        if i07 >= len(m) or m[i07] > 425: continue
        r = {'asset': a, 'date': d}
        asia = m < 420; orr = (m >= 420) & (m < 480)
        if asia.sum() < 60 or orr.sum() < 30: continue
        for nm, t0 in (('08', 480), ('09', 540), ('1430', 870)):
            px, i = first_at(m, o, t0); r[f'p{nm}'] = px
            for w, end in (('L', 990), ('D', 1260)):
                if nm == '1430' and w == 'L': continue
                r[f'hi{w}{nm}'], r[f'lo{w}{nm}'] = path(h, l, i, m, end)
        for k, hi, lo, st in (('A', h[asia].max(), l[asia].min(), 420), ('O', h[orr].max(), l[orr].min(), 480)):
            side, px, i, amb = breakout(m, o, h, l, hi, lo, st)
            r[f'{k}side'], r[f'{k}px'], r[f'{k}amb'], r[f'{k}min'] = side, px, amb, (m[i] if i is not None else np.nan)
            r[f'{k}rng'] = hi - lo
            for w, end in (('L', 990), ('D', 1260)):
                r[f'{k}hi{w}'], r[f'{k}lo{w}'] = path(h, l, i, m, end)
        rows.append(r)
    print(a, sum(1 for x in rows if x['asset'] == a), flush=True)
pd.DataFrame(rows).to_parquet(f'{OUT}/open.parquet')
print('rows', len(rows))
