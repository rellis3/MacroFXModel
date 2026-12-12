import json, sys
import pandas as pd, numpy as np
S = sys.argv[1]
W = {'2010_2019': ('2010-01-01', '2019-12-31'), '2023_2026': ('2023-01-02', '2026-08-21')}
COST_SIG = 0.03
summ = {}; combo = {'gross': [], 'net': []}
for k, (a, b) in W.items():
    t = pd.DataFrame(json.load(open(f'{S}/out/trades_{k}.json')))
    print(k, 'closed', len(t), 'watch', int(t.watch.sum()))
    # check vs RESULTS.md: n and mean sigma by class x confidence
    print(t.assign(key=t.cls + ' ' + t.confidence + np.where(t.watch, ' (watch)', '')).groupby('key').pnlSigma.agg(['count', 'mean']).round(3).to_string())
    b2 = t[~t.watch].copy()
    b2['gross'] = b2.riskPct * b2.pnlPct / b2.stopPct
    b2['cost'] = b2.riskPct * COST_SIG * b2.sigmaPct / b2.stopPct
    b2['net'] = b2.gross - b2.cost
    days = pd.bdate_range(a, b).strftime('%Y-%m-%d')
    out_of = set(b2.exitDate) - set(days)
    if out_of: print('exit dates outside weekday calendar:', sorted(out_of)[:5])
    for col in ('gross', 'net'):
        s = b2.groupby('exitDate')[col].sum().reindex(days, fill_value=0.0)
        df = pd.DataFrame({'date': days, 'pnl': s.values.round(6)})
        df.to_csv(f'{S}/out/pnl_{k}_{col}.csv', index=False); combo[col].append(df)
        eq = df.pnl.cumsum(); dd = (eq - np.maximum.accumulate(np.r_[0, eq.values])[1:]).min()
        summ[f'{k}_{col}'] = dict(trades=len(b2), total=round(eq.iloc[-1], 2), per_year=round(eq.iloc[-1] / (len(days) / 252), 2), max_dd=round(dd, 2),
                                  mean_cost_pct_per_trade=round(b2.cost.mean(), 4))
for col in ('gross', 'net'):
    pd.concat(combo[col]).to_csv(f'{S}/out/pnl_combined_{col}.csv', index=False)
print(json.dumps(summ, indent=1))
json.dump(summ, open(f'{S}/out/pnl_summary.json', 'w'), indent=1)
