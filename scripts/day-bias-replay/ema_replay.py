"""day-bias-replay step 10: EMA trend and crosses as the 1-day bias (owner 2026-12-08: "what about EMA indicators and the crosses").

python scripts/day-bias-replay/ema_replay.py <dataDir>      (daily.parquet, session.parquet)
EXPLORATORY, rules fixed before the first run. EMAs on London-day closes up to and including D-1 (known at 00:00 D, so at 07:00 D).
For pairs (fast, slow) in 8/21, 9/21, 12/26, 20/50, 50/100, 50/200, plus price vs EMA 20, 50, 200:
  STATE  side = sign(fast - slow)  (or sign(close - EMA)), every day
  CROSS  side = the direction of a cross on D-1's close, that day only (fresh cross)
  CROSS5 the cross's direction for the 5 days after it
Outcomes: 00:00 -> 00:00 (daily close), 07:00 -> 16:30 and 07:00 -> 21:00 (session.parquet), sigma units, hit rate and gross move;
for 07:00 entries also R at a 1-sigma worst-case stop with 0.03 sigma cost. Follow and fade both shown (no fitting). Periods 2016-21 and 2022-26.
Writes analysis/output/day-bias-replay/ema_results.json.
"""
import json, sys
import numpy as np, pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
DIR = sys.argv[1]; COST = 0.03
dl = pd.read_parquet(f'{DIR}/daily.parquet').sort_values(['asset', 'date']); dl['date'] = dl.date.astype('datetime64[ns]')
s = pd.read_parquet(f'{DIR}/session.parquet'); s['date'] = s.date.astype('datetime64[ns]')
PAIRS = [(8, 21), (9, 21), (12, 26), (20, 50), (50, 100), (50, 200)]; SINGLE = [20, 50, 200]
fr = []
for a, g in dl.groupby('asset'):
    g = g.copy(); c = g.c
    g['sig'] = np.log(g.o / g.o.shift(1)).rolling(20, min_periods=20).std()
    g['y24'] = np.log(g.c / g.o)          # the London day D itself (00:00 -> close)
    E = {n: c.ewm(span=n, adjust=False).mean() for n in {x for p in PAIRS for x in p} | set(SINGLE)}
    for f, sl in PAIRS:
        st = np.sign(E[f] - E[sl]); x = st.diff().fillna(0) / 2          # +1 golden cross on this close
        g[f'STATE_{f}_{sl}'] = st.shift(1); g[f'CROSS_{f}_{sl}'] = x.shift(1)
        g[f'CROSS5_{f}_{sl}'] = x.replace(0, np.nan).ffill(limit=4).shift(1).fillna(0)
    for n in SINGLE: g[f'PX_{n}'] = np.sign(c - E[n]).shift(1)
    fr.append(g.iloc[200:])               # EMAs warmed up
d = pd.concat(fr)
d = d.merge(s[['asset', 'date', 'p07', 'p1630', 'p21', 'hiL', 'loL', 'hiD', 'loD']], on=['asset', 'date'], how='left')
d['yDay'] = d.y24 / d.sig
d['yL'] = np.log(d.p1630 / d.p07) / d.sig; d['yD'] = np.log(d.p21 / d.p07) / d.sig
for w in ('L', 'D'): d[f'up{w}'] = np.log(d[f'hi{w}'] / d.p07) / d.sig; d[f'dn{w}'] = np.log(d[f'lo{w}'] / d.p07) / d.sig
SIGS = [c for c in d.columns if c.split('_')[0] in ('STATE', 'CROSS', 'CROSS5', 'PX')]


def one(g, col, y):
    side = g[col]; m = side.notna() & (side != 0) & g[y].notna(); side, g = side[m], g[m]
    if len(g) < 30: return None
    r = {'calls': int(len(g)), 'hit': round(float((side * g[y] > 0).mean()), 4), 'move': round(float((side * g[y]).mean()), 4)}
    if y in ('yL', 'yD'):
        w = y[1]; adverse = np.where(side > 0, -g[f'dn{w}'], g[f'up{w}'])
        r['R1'] = round(float(np.where(adverse >= 1, -1.0, side * g[y]).mean() - COST), 4)
    return r


res = {}
for col in SIGS:
    res[col] = {}
    for per, m in (('2016-21', d.date <= '2021-12-31'), ('2022-26', d.date >= '2022-01-01')):
        for y in ('yDay', 'yL', 'yD'): res[col][f'{per}/{y}'] = one(d[m], col, y)
    res[col]['byClass2022'] = {c: one(d[(d.date >= '2022-01-01') & sel], col, 'yD') for c, sel in
                               (('FX', d.asset.str.len() == 6), ('IDX', d.asset.isin(['US500', 'NAS100', 'US30', 'US2000', 'DE40', 'UK100'])), ('GOLD', d.asset == 'XAUUSD'))}
json.dump(res, open('analysis/output/day-bias-replay/ema_results.json', 'w'), indent=1)
F = lambda v: v and f"{v['calls']:6d} {v['hit']:.3f} {v['move']:+.3f}" + (f" R{v['R1']:+.3f}" if 'R1' in v else '')
print(f"{'signal':16s} | {'2016-21 day':22s} | {'2022-26 day':22s} | {'2022-26 07->16:30':30s} | {'2022-26 07->21:00':30s}")
for col, r in res.items():
    print(f"{col:16s} | {F(r['2016-21/yDay'])} | {F(r['2022-26/yDay'])} | {F(r['2022-26/yL'])} | {F(r['2022-26/yD'])}")
print('\nby class 2022-26, 07->21:00')
for col, r in res.items(): print(f"{col:16s}", {c: v and (v['calls'], v['hit'], v['move']) for c, v in r['byClass2022'].items()})
