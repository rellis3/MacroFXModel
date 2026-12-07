# Regime switch for the 07:00 continuation stack (rule fixed before running):
#   each day, the stack's average signed 07:00->21:00 move across all markets over the previous N sessions (finished by 21:00 yesterday).
#   ON when that trailing average > 0 (continuation has been paying), else stand aside. Also a per-class version. N = 10 and 20.
import json, sys, numpy as np, pandas as pd
src = open('scripts/day-bias-replay/session_replay.py').read()
exec(src.split("corr = lambda g, y")[0].replace("DIR = sys.argv[1]; MAXF = sys.argv[2] if len(sys.argv) > 2 else None", "DIR = sys.argv[1]; MAXF = None"))
st = np.sign(s.YLON) + np.sign(s.ON) + np.sign(s.MOM5)
s['side'] = np.where(st.abs() == 3, np.sign(st), 0.0)
s['g'] = s.side * s.yD
act = s[s.side != 0]
for scope in ('all', 'class'):
    keys = ['date'] if scope == 'all' else ['cls', 'date']
    daily = act.groupby(keys).g.mean().reset_index().sort_values(keys)
    for N in (10, 20):
        if scope == 'all':
            daily[f't{N}'] = daily.g.shift(1).rolling(N, min_periods=N).mean()
        else:
            daily[f't{N}'] = daily.groupby('cls').g.transform(lambda x: x.shift(1).rolling(N, min_periods=N).mean())
    m = s.merge(daily.drop(columns='g'), on=keys, how='left')
    for N in (10, 20):
        for state, cond in (('ON (continuation paying)', m[f't{N}'] > 0), ('OFF', m[f't{N}'] <= 0)):
            for per, pm in (('2016-21', m.date <= FIT_END), ('2022-26', m.date >= OOS_FROM), ('Oct-Dec 26', m.date >= '2026-10-09')):
                mm = (m.side != 0) & cond & pm
                side = m.side[mm]
                s_bak = s; s = m   # summ/trade read the global s
                r = {w: {k: v for k, v in summ(m[mm], w, side).items() if k in ('calls', 'hit', 'R_stop1.0', 'R_stop1.0_CI')} for w in ('L', 'D')} if mm.sum() > 30 else None
                s = s_bak
                print(f'{scope:5s} N{N:<2d} {state:26s} {per:11s} days-share {mm.sum() / max(1, ((m.side != 0) & pm).sum()):.0%}', r)
