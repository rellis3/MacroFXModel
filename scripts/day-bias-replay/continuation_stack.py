# Max-style continuation stack at 07:00: call only when yesterday's London leg, the overnight leg and the 5-day trend agree. Fixed before running.
import json, sys, numpy as np, pandas as pd
src = open('scripts/day-bias-replay/session_replay.py').read()
exec(src.split("corr = lambda g, y")[0].replace("DIR = sys.argv[1]; MAXF = sys.argv[2] if len(sys.argv) > 2 else None", "DIR = sys.argv[1]; MAXF = None"))
st = np.sign(s.YLON) + np.sign(s.ON) + np.sign(s.MOM5)
for name, side in [('stack3 (all three agree)', np.where(st.abs() == 3, np.sign(st), 0)),
                   ('stack3 + 20d agrees', np.where((st.abs() == 3) & (np.sign(s.MOM20) == np.sign(st)), np.sign(st), 0)),
                   ('stack3 strong (|YLON|>0.5)', np.where((st.abs() == 3) & (s.YLON.abs() > 0.5), np.sign(st), 0))]:
    side = pd.Series(side, index=s.index).astype(float)
    for per, m in [('2016-21', s.date <= FIT_END), ('2022-26', s.date >= OOS_FROM), ('Max window Oct-Dec 26', s.date >= '2026-10-09')]:
        mm = m & (side != 0); share = mm.sum() / m.sum()
        print(f'{name:28s} {per:22s}', 'share of days %.0f%%' % (100 * share), {w: summ(s[mm], w, side[mm]) and {k: v for k, v in summ(s[mm], w, side[mm]).items() if k in ('calls', 'hit', 'R_stop0.5', 'R_stop1.0', 'R_stop1.0_CI')} for w in ('L', 'D')})
