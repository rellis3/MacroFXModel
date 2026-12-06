"""swing-blend-test2 (forge/SWING_BLEND_TEST2_PREREG.md). Seed 20261206.

python scripts/swing-blend-test2/blend.py <panelDir> <driverDir> <cotDir>
panelDir: prices.json from 2004 + rows.json to 2026-08-21 (LOCK=2026-08-21 DUMP_ROWS=... run.mjs); driverDir: the
daily-driver files from 2003; cotDir: EUR/GBP/JPY/AUD/CAD/USD.json from publicreporting.cftc.gov gpe5-46if
(report_date_as_yyyy_mm_dd, lev_money_positions_long/short, open_interest_all), contract codes in the prereg.
Executes scripts/swing-engine-gap-test/map.py up to its scoring code for every input, lag, exposure and outcome.
"""
import json, os, sys
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression

HERE = os.path.dirname(os.path.abspath(__file__))
COTDIR = sys.argv[3]; sys.argv = sys.argv[:3]
SW = os.path.join(HERE, '..', 'swing-engine-gap-test', 'map.py')
G = {'__name__': 'sw_prefix', '__file__': SW}
exec(open(SW).read().split('\n\ndef win(')[0], G)
d, daily, boot, rng, COST_RT, NPLAC = (G[k] for k in ['d', 'daily', 'boot', 'rng', 'COST_RT', 'NPLAC'])
Ds, base, quote = G['Ds'], G['base'], G['quote']
OUT = 'analysis/output/swing-blend-test2'
HS, FROM, LOCK_END, C = [5, 10, 20, 40], '2010-01-01', '2026-08-22', 0.05

# E3: COT leveraged-fund net share of open interest per currency, usable from report date + 4 days
cot = {}
for c in ['EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'USD']:
    j = json.load(open(os.path.join(COTDIR, f'{c}.json')))
    s = pd.Series({x['report_date_as_yyyy_mm_dd'][:10]: (float(x['lev_money_positions_long']) - float(x['lev_money_positions_short'])) / float(x['open_interest_all'])
                   for x in j if float(x.get('open_interest_all') or 0) > 0}).sort_index()
    cot[c] = s
def cotval(ccy, chg):
    s = cot[ccy]; idx = pd.to_datetime(s.index) + pd.Timedelta(days=4); v = s.values
    k = np.searchsorted(idx.values, Ds.values, side='right') - 1
    if chg: return np.where(k - 4 >= 0, v[np.clip(k, 0, None)] - v[np.clip(k - 4, 0, None)], np.nan)
    return np.where(k >= 0, v[np.clip(k, 0, None)], np.nan)
for nm, chg in [('COT', False), ('COT4', True)]:
    vals = {c: cotval(c, chg) for c in cot}
    d[nm] = np.array([vals[b][i] - vals[q][i] for i, (b, q) in enumerate(zip(base, quote))])
mu = d.groupby('p')['COT'].transform(lambda x: x.shift(1).rolling(250, min_periods=60).mean())
d['COTdm'] = d['COT'] - mu
for col in ['COTdm', 'COT4']:
    sd = d.groupby('p')[col].transform(lambda x: x.shift(1).rolling(250, min_periods=60).std())
    d[f'z_{col}'] = d[col] / sd

FAM = {'E1': ['F1', 'F5', 'S63', 'REAL_d5', 'REAL20', 'BE_d5'],
       'E2': ['L', 'MOM21', 'MOM63', 'MOM252', 'MOM12_1'],
       'E3': ['COTdm', 'COT4'],
       'E56': ['VIXL', 'VIX_d5', 'VIX20', 'SPX_d5', 'SPX20', 'HY_d5', 'HY20', 'OIL_d5', 'OIL20', 'DXY_d5', 'DXY20', 'NETLIQ20']}
ALL = sum(FAM.values(), [])
X = np.column_stack([np.clip(d[f'z_{f}'].values.astype(float), -3, 3) for f in ALL])
X = np.nan_to_num(X, nan=0.0)
fi = {f: i for i, f in enumerate(ALL)}
SETS = {'ENS': ALL, 'MACRO': FAM['E1'] + ['L'], 'MOM': ['MOM21', 'MOM63', 'MOM252', 'MOM12_1'],
        'E1': FAM['E1'], 'E2': FAM['E2'], 'E3': FAM['E3'], 'E56': FAM['E56']}
Dv = d.D.values; years = list(range(2010, 2027))


def walk(h):
    R = d[f'R{h}'].values; E = d[f'E{h}'].values; y = (R > 0).astype(float)
    ok = ~np.isnan(R)
    P = {k: np.full(len(d), np.nan) for k in list(SETS) + ['EQ']}
    coefs = {}
    for Y in years:
        lo, hi = f'{Y - 5}-01-01', f'{Y}-01-01'
        tr = ok & (Dv >= lo) & (Dv < hi) & np.array([e is not None and e < hi for e in E])
        te = ok & (Dv >= hi) & (Dv < f'{Y + 1}-01-01') & np.array([e is not None and e <= LOCK_END for e in E])
        if te.sum() == 0: continue
        for k, feats in SETS.items():
            cols = [fi[f] for f in feats]
            m = LogisticRegression(C=C, fit_intercept=False, max_iter=2000).fit(X[tr][:, cols], y[tr])
            P[k][te] = m.predict_proba(X[te][:, cols])[:, 1]
            if k == 'ENS': coefs[Y] = dict(zip(feats, np.round(m.coef_[0], 4)))
        sg = np.sign([np.corrcoef(X[tr][:, j], R[tr])[0, 1] if X[tr][:, j].std() > 0 else 0 for j in range(len(ALL))])
        sc_tr = (X[tr] * sg).mean(1); sc_te = (X[te] * sg).mean(1)
        m = LogisticRegression(C=1e6, fit_intercept=False, max_iter=2000).fit(sc_tr[:, None], y[tr])
        P['EQ'][te] = m.predict_proba(sc_te[:, None])[:, 1]
    return R, y, P, coefs


def perday(v, mask):
    f = pd.DataFrame({'D': Dv[mask], 'v': v[mask]}).groupby('D').v.mean()
    return f.values


def trade(Pk, R, mask, h, placebo):
    pos = np.where(np.abs(Pk - 0.5) >= 0.05, np.sign(Pk - 0.5), 0.0)
    pos = np.where(mask, pos, 0.0)
    if (pos != 0).sum() < 50: return None
    dates, g, n = daily(pos[mask], R[mask], Dv[mask], h)
    out = {'days': int(len(dates)), 'calls': int((pos != 0).sum()), 'net': float(n.mean()), 'gross': float(g.mean()),
           'hit': float(((pos * np.nan_to_num(R)) > 0)[pos != 0].mean())}
    if placebo:
        ci, p = boot(n, h); out['netCI'], out['p'] = ci, p
        pm = pos[mask]
        pl = np.array([daily(np.where(pm != 0, rng.choice([-1.0, 1.0], len(pm)), 0.0), R[mask], Dv[mask], h)[1].mean() for _ in range(NPLAC)])
        out['placeboP95'], out['placeboMean'] = float(np.quantile(pl, .95)), float(pl.mean())
    return out


res = {}
for h in HS:
    R, y, P, coefs = walk(h)
    mask = ~np.isnan(P['ENS'])
    r = {'h': h, 'rows': int(mask.sum()), 'coefsByYear': coefs, 'models': {}}
    br = {k: (P[k] - y) ** 2 for k in P}
    for k in P:
        gain = perday(0.25 - br[k], mask)
        ci, p = boot(gain, h)
        r['models'][k] = {'BSS': float(gain.mean() / 0.25), 'BSS_CI': [ci[0] / 0.25, ci[1] / 0.25], 'p': p,
                          'trade': trade(P[k], R, mask, h, placebo=(k == 'ENS'))}
    for b in ['EQ', 'MACRO', 'MOM']:
        diff = perday(br[b] - br['ENS'], mask); ci, p = boot(diff, h)
        r[f'vs_{b}'] = {'diffBSS': float(diff.mean() / 0.25), 'CI': [ci[0] / 0.25, ci[1] / 0.25], 'p': p}
    for nm, a, b_ in [('half1', '2010-01-01', '2017-12-31'), ('half2', '2018-01-01', '2026-12-31'), ('y2023_26', '2023-01-01', '2026-12-31')]:
        mm = mask & (Dv >= a) & (Dv <= b_)
        r[nm] = {'BSS': float(perday(0.25 - br['ENS'], mm).mean() / 0.25), 'trade': trade(P['ENS'], R, mm, h, False)}
    bins = np.array([0, .4, .45, .5, .55, .6, 1]); pe = P['ENS'][mask]; ye = y[mask]
    r['reliability'] = [{'bin': f'{bins[i]:.2f}-{bins[i + 1]:.2f}', 'n': int(((pe >= bins[i]) & (pe < bins[i + 1])).sum()),
                         'meanP': float(pe[(pe >= bins[i]) & (pe < bins[i + 1])].mean()) if ((pe >= bins[i]) & (pe < bins[i + 1])).any() else None,
                         'upRate': float(ye[(pe >= bins[i]) & (pe < bins[i + 1])].mean()) if ((pe >= bins[i]) & (pe < bins[i + 1])).any() else None} for i in range(6)]
    res[h] = r
    e = r['models']['ENS']; t = e['trade']
    print(f"h{h}: ENS BSS {e['BSS']*100:+.3f}% [{e['BSS_CI'][0]*100:+.3f},{e['BSS_CI'][1]*100:+.3f}] p {e['p']:.3f} | trade net {t['net']:+.4f} [{t['netCI'][0]:+.4f},{t['netCI'][1]:+.4f}] hit {t['hit']:.3f} calls {t['calls']} plc95 {t['placeboP95']:+.4f} plcM {t['placeboMean']:+.4f}", flush=True)
    print('   models BSS%', {k: round(v['BSS'] * 100, 3) for k, v in r['models'].items()})
    print('   models net', {k: (round(v['trade']['net'], 4) if v['trade'] else None) for k, v in r['models'].items()})
    print('   vs', {b: (round(r[f'vs_{b}']['diffBSS'] * 100, 3), [round(x * 100, 3) for x in r[f'vs_{b}']['CI']]) for b in ['EQ', 'MACRO', 'MOM']})
    print('   halves/2023-26 net', [(nm, round(r[nm]['BSS'] * 100, 3), round(r[nm]['trade']['net'], 4) if r[nm]['trade'] else None) for nm in ['half1', 'half2', 'y2023_26']])
    print('   reliability', [(x['bin'], x['n'], None if x['upRate'] is None else round(x['upRate'], 3)) for x in r['reliability']])

# Holm over 4 horizons on the ENS Brier p; verdicts
ps = sorted([(res[h]['models']['ENS']['p'], h) for h in HS]); stop = False
for rk, (p, h) in enumerate(ps):
    thr = 0.05 / (len(HS) - rk); ok = (not stop) and p <= thr
    if not ok: stop = True
    res[h]['holm'] = {'p': p, 'threshold': thr, 'pass': ok}
for h in HS:
    r = res[h]; e = r['models']['ENS']; t = e['trade']
    g = {'brier': e['BSS_CI'][0] > 0 and r['holm']['pass'], 'trade': t['net'] >= 0.05 and t['netCI'][0] > 0 and t['gross'] > t['placeboP95'],
         'halves': bool(r['half1']['trade'] and r['half2']['trade'] and r['half1']['trade']['net'] > 0 and r['half2']['trade']['net'] > 0),
         'recent': bool(r['y2023_26']['trade'] and r['y2023_26']['trade']['net'] > 0)}
    r['gates'] = g
    mdeB = 2.8 * (e['BSS_CI'][1] - e['BSS_CI'][0]) / (2 * 1.96); mdeT = 2.8 * (t['netCI'][1] - t['netCI'][0]) / (2 * 1.96)
    r['mde'] = {'BSS': mdeB, 'net': mdeT}
    r['verdict'] = 'VALIDATED' if all(g.values()) else ('UNDERPOWERED' if (mdeT > 0.05 or mdeB > 0.004) and (t['netCI'][1] >= 0.05 or e['BSS_CI'][1] >= 0.004) else 'NULL')
    r['improves'] = {b: r[f'vs_{b}']['CI'][0] > 0 for b in ['EQ', 'MACRO', 'MOM']}
    print(f"h{h}: gates {g} mde BSS {mdeB*100:.3f}% net {mdeT:.3f} -> {r['verdict']} | improves {r['improves']}")
os.makedirs(OUT, exist_ok=True)
json.dump({'study': 'swing-blend-test2', 'seed': 20261206, 'prereg': 'forge/SWING_BLEND_TEST2_PREREG.md', 'features': FAM, 'C': C,
           'window': [FROM, LOCK_END], 'horizons': {str(h): res[h] for h in HS}},
          open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=lambda o: float(o) if isinstance(o, (np.floating, np.integer)) else str(o))
