"""day-bias-replay step 11: our own day system = the 1-day bias for the side + range lines for entry, stop and target (owner 2026-12-08: "let's try it").

python scripts/day-bias-replay/build_system.py <dataDir>      (daily.parquet; writes <dataDir>/system.parquet)
EXPLORATORY, rules fixed before the first run. Per market and London day D, M1 mid, Europe/London:
  O    the 00:00 open;  Rh  the range forecast = mean (high-low)/open of the 20 London days before D (known at 00:00)
  lines O +- 0.25 Rh, O +- 0.5 Rh, O +- 0.75 Rh
Each variant is simulated for BOTH sides (the side is chosen afterwards by the bias, so placebo and mirror use the same fills):
  PULL   limit at the near line against the side (long: O - 0.25Rh), stop the far line (O - 0.75Rh), target the opposite near line (O + 0.25Rh)
  PULL2  as PULL, target O + 0.5Rh (2:1 reward / risk 0.5Rh)
  BRK    stop-entry at O + 0.25Rh (long), stop O - 0.25Rh, target O + 0.75Rh
  MKT    market at 07:00, stop 0.5Rh away, target 0.5Rh away
  MKT2   market at 07:00, stop 0.5Rh, target 1.0Rh
Entries only 07:00-16:29; exit at 21:00 if neither level is hit. Fills: limit at the level; stop-entry at the level or worse on a gap;
stop at the level or worse on a gap. Worst case: the stop is checked from the entry bar itself, the target only from the next bar.
R = pnl / planned risk; the cost is charged later in system_replay.py.
"""
import os, sys
import numpy as np, pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
DIR = sys.argv[1]
M1 = 'VolRangeForecaster/data/m1'
FILES = {a: a.lower() for a in ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURGBP', 'EURJPY', 'EURCHF', 'EURAUD', 'EURCAD',
                                'EURNZD', 'GBPJPY', 'GBPCHF', 'GBPAUD', 'GBPCAD', 'GBPNZD', 'AUDJPY', 'AUDNZD', 'AUDCAD', 'AUDCHF', 'NZDJPY', 'NZDCAD',
                                'CADJPY', 'CADCHF', 'CHFJPY']}
FILES.update({'US500': 'spx500', 'NAS100': 'nq', 'US30': 'us30', 'US2000': 'us2000', 'DE40': 'de30', 'UK100': 'uk100', 'XAUUSD': 'gold'})
dl = pd.read_parquet(f'{DIR}/daily.parquet').sort_values(['asset', 'date']); dl['date'] = dl.date.astype('datetime64[ns]')
dl['rng'] = (dl.h - dl.l) / dl.o
dl['Rh'] = dl.groupby('asset').rng.transform(lambda x: x.rolling(20, min_periods=20).mean().shift(1))
RH = {(a, d): r for a, d, r in zip(dl.asset, dl.date, dl.Rh) if r == r}
# variant: (entry kind, entry k, stop k, target k) in Rh units from O for a LONG (a short mirrors); 'mkt' entries measure from the fill
VARS = {'PULL': ('lim', -0.25, -0.75, 0.25), 'PULL2': ('lim', -0.25, -0.75, 0.5), 'BRK': ('stp', 0.25, -0.25, 0.75),
        'MKT': ('mkt', 0, -0.5, 0.5), 'MKT2': ('mkt', 0, -0.5, 1.0)}


def sim(o, h, l, c, m, side, kind, E, S, T):
    """o h l c already mirrored for a short (prices negated), so every trade is a long. Returns (filled, R, entry minute)."""
    end = np.searchsorted(m, 990)
    if kind == 'mkt': i, px = 0, o[0]
    else:
        hit = (l[:end] <= E) if kind == 'lim' else (h[:end] >= E)
        if not hit.any(): return 0, 0.0, -1
        i = int(hit.argmax()); px = E if kind == 'lim' else max(E, o[i])
    if kind == 'mkt': S, T = px + S, px + T      # S, T given as offsets for market entries
    risk = px - S
    if risk <= 0: return 0, 0.0, -1
    st = l[i:] <= S; js = int(st.argmax()) if st.any() else 10 ** 9
    tg = h[i + 1:] >= T; jt = int(tg.argmax()) + 1 if tg.any() else 10 ** 9
    if js == 10 ** 9 and jt == 10 ** 9: pnl = c[-1] - px
    elif js <= jt: pnl = (min(S, o[i + js]) if js > 0 else S) - px
    else: pnl = T - px
    return 1, pnl / risk, int(m[i])


rows = []
for a, f in FILES.items():
    src = next((f'{d}/{f}_m1.parquet' for d in (M1, 'portfolioBacktest/cache') if os.path.exists(f'{d}/{f}_m1.parquet')), None)
    if not src: continue
    df = pd.read_parquet(src, columns=['open', 'high', 'low', 'close'])
    t = df.index.tz_convert('Europe/London') if df.index.tz is not None else df.index.tz_localize('UTC').tz_convert('Europe/London')
    df = df.assign(date=pd.to_datetime(t.date), m=t.hour * 60 + t.minute).reset_index(drop=True)
    df = df[df.date.dt.dayofweek < 5]
    for d, g in df.groupby('date', sort=True):
        Rh = RH.get((a, d))
        if Rh is None: continue
        mm = g.m.values; w = (mm >= 420) & (mm < 1260)
        if ((mm >= 420) & (mm < 990)).sum() < 300 or mm[w][0] > 425: continue
        O = g.open.values[0]; R = Rh * O
        o, h, l, c, m = g.open.values[w], g.high.values[w], g.low.values[w], g.close.values[w], mm[w]
        r = {'asset': a, 'date': d, 'O': O, 'Rh': Rh}
        for side in (1, -1):
            oo, hh, ll, cc = (o, h, l, c) if side > 0 else (-o, -l, -h, -c)
            base = side * O
            for v, (kind, ke, ks, kt) in VARS.items():
                if kind == 'mkt': E, S, T = None, ks * R, kt * R
                else: E, S, T = base + ke * R, base + ks * R, base + kt * R
                fl, rr, em = sim(oo, hh, ll, cc, m, side, kind, E, S, T)
                k = f'{v}_{"L" if side > 0 else "S"}'
                r[f'{k}_f'], r[f'{k}_R'], r[f'{k}_m'] = fl, rr, em
        rows.append(r)
    print(a, sum(1 for x in rows if x['asset'] == a), flush=True)
pd.DataFrame(rows).to_parquet(f'{DIR}/system.parquet')
print('rows', len(rows))
