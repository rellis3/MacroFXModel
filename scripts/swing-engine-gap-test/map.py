"""swing-engine-gap-test (forge/SWING_ENGINE_GAP_TEST_PREREG.md). Seed 20261206.

python scripts/swing-engine-gap-test/map.py <panelDir> <driverDir>   (same inputs as scripts/daily-driver-horizon-map/map.py)
Reuses that script's panel, driver series, lags, exposures, cost, daily portfolio and bootstrap unchanged
(executed up to its scoring code); adds the 20-observation driver changes, VIX regime, momentum inputs and h = 40.
"""
import json, os, sys
import numpy as np, pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, '..', 'daily-driver-horizon-map', 'map.py')).read().split('\n\ndef win(')[0]
src = src.replace("os.path.dirname(os.path.abspath(__file__))", repr(os.path.join(HERE, '..', 'daily-driver-horizon-map')))
G = {'__name__': 'dd_prefix'}
exec(src, G)
d, daily, boot, rng, COST_RT, NPLAC, BAR, px = (G[k] for k in ['d', 'daily', 'boot', 'rng', 'COST_RT', 'NPLAC', 'BAR', 'px'])
DRV, RISK, Ds, base, quote = G['DRV'], G['RISK'], G['Ds'], G['base'], G['quote']
OUT = 'analysis/output/swing-engine-gap-test'
IS_FROM, IS_END, OOS_FROM, LOCK_END = '2020-01-01', '2022-12-31', '2023-01-01', '2026-08-22'
HS, QS, KS = [5, 10, 20, 40], [0.0, 1.0, 1.5], [1, -1]

# h = 40 outcome, same construction as map.py
r, e = [], []
for p_, i, sg in zip(d.p, d.i, d.sig):
    s = px[p_]
    if i + 40 < len(s): r.append(np.log(s[i + 40]['o'] / s[i]['o']) / (sg * np.sqrt(40))); e.append(s[i + 40]['d'])
    else: r.append(np.nan); e.append(None)
d['R40'], d['E40'] = r, e


def zcol(col):
    sd = d.groupby('p')[col].transform(lambda x: x.shift(1).rolling(250, min_periods=60).std())
    d[f'z_{col}'] = d[col] / sd


# Engine 2: momentum from the midnight snapshots (known at D)
def lr(p_, a, b):
    s = px[p_]
    return np.log(s[a]['o'] / s[b]['o']) if b >= 0 else np.nan
for n in [21, 63, 252]:
    d[f'MOM{n}'] = [lr(p_, i, i - n) for p_, i in zip(d.p, d.i)]
d['MOM12_1'] = [lr(p_, i - 21, i - 252) for p_, i in zip(d.p, d.i)]
INPUTS = ['MOM21', 'MOM63', 'MOM252', 'MOM12_1']
# Engines 5 and 6: same lag / exposure code as daily-driver-horizon-map
want = {'HY', 'SPX', 'OIL', 'DXY', 'REAL', 'NETLIQ', 'VIX'}
for name, s, lag, ex in DRV:
    if name not in want: continue
    s = s[np.isfinite(s.values)]
    idx = pd.to_datetime(s.index); vals = s.values
    j = np.searchsorted(idx.values, (Ds - pd.Timedelta(days=lag)).values, side='right') - 1
    ed = np.array([ex.get(b, 0) - ex.get(q, 0) for b, q in zip(base, quote)], dtype=float)
    def put(col, x):
        x = x * ed; x[ed == 0] = np.nan; d[col] = x; INPUTS.append(col)
    if name == 'VIX':
        mean250 = pd.Series(vals).shift(1).rolling(250, min_periods=250).mean().values
        put('VIXL', np.where(j >= 0, vals[np.clip(j, 0, None)] - mean250[np.clip(j, 0, None)], np.nan))
        put('VIX20', np.where(j - 20 >= 0, vals[np.clip(j, 0, None)] - vals[np.clip(j - 20, 0, None)], np.nan))
    else:
        put(f'{name}20', np.where(j - 20 >= 0, vals[np.clip(j, 0, None)] - vals[np.clip(j - 20, 0, None)], np.nan))
for c in INPUTS: zcol(c)
zcol_L = 'L'                                              # z_L already built by map.py's prefix (same rule)


def win(h, part):
    m = d[f'R{h}'].notna()
    return m & ((d.D >= IS_FROM) & (d[f'E{h}'] <= IS_END) if part == 'IS' else (d.D >= OOS_FROM) & (d[f'E{h}'] <= LOCK_END))


def stats(col, h, q, k, part, placebo=False):
    m = win(h, part) & d[f'z_{col}'].notna()
    z = d.loc[m, f'z_{col}'].values; R = d.loc[m, f'R{h}'].values; D = d.loc[m, 'D'].values
    pos = k * np.where(np.abs(z) >= q, np.sign(z), 0.0)
    if (pos != 0).sum() < 50: return None
    dates, g, n = daily(pos, R, D, h)
    out = {'days': int(len(dates)), 'calls': int((pos != 0).sum()), 'activeShare': round(float((pos != 0).mean()), 3),
           'pairs': int(d.loc[m, 'p'].nunique()), 'gross': float(g.mean()), 'net': float(n.mean()),
           'hit': float(((pos * R)[pos != 0] > 0).mean())}
    if placebo:
        ci, p = boot(n, h); out['netCI'], out['pOneSided'] = ci, p
        pl = np.array([daily(np.where(pos != 0, rng.choice([-1.0, 1.0], len(pos)), 0.0), R, D, h)[1].mean() for _ in range(NPLAC)])
        out['placeboMean'], out['placeboP95'] = float(pl.mean()), float(np.quantile(pl, .95))
        x = d.loc[m].assign(pr=pos * R - COST_RT / np.sqrt(h))[pos != 0]
        out['byYear'] = {y: round(v, 3) for y, v in x.groupby(x.D.str[:4]).pr.mean().items()}
        out['byPair'] = {p_: round(v, 3) for p_, v in x.groupby('p').pr.mean().sort_values().items()}
    return out


def mom(h, part):
    m = win(h, part) & d.MOM.notna()
    _, g, n = daily(d.loc[m, 'MOM'].values, d.loc[m, f'R{h}'].values, d.loc[m, 'D'].values, h)
    return float(n.mean())


momo = {h: {'IS': mom(h, 'IS'), 'OOS': mom(h, 'OOS')} for h in HS}
grid = [(c, h) for c in INPUTS for h in HS] + [('L', 40)]
cells = []
for col, h in grid:
    isg = {(q, k): stats(col, h, q, k, 'IS') for q in QS for k in KS}
    ok = {key: v for key, v in isg.items() if v and v['days'] >= 100}
    q, k = max(ok, key=lambda key: ok[key]['net'])
    o = stats(col, h, q, k, 'OOS', placebo=True); opp = stats(col, h, q, -k, 'OOS')
    c = {'id': f'swing-engine-gap-test-{col}-h{h}', 'input': col, 'h': h, 'q': q, 'k': k, 'IS': isg[(q, k)], 'OOS': o,
         'OOSoppositeK_net': opp['net'], 'momentumOOSnet': momo[h]['OOS']}
    g = [o['net'] >= BAR, o['netCI'][0] > 0, o['gross'] > o['placeboP95'], o['net'] > momo[h]['OOS'], isg[(q, k)]['net'] > 0]
    c['gates'] = dict(zip(['bar', 'ciLow', 'placebo', 'momentum', 'IS'], g))
    cells.append(c)
    print(f"{col:8s} h{h:<2d} q{q:.1f} k{k:+d} IS {isg[(q, k)]['net']:+.4f} | OOS {o['net']:+.4f} [{o['netCI'][0]:+.4f},{o['netCI'][1]:+.4f}] "
          f"p {o['pOneSided']:.3f} hit {o['hit']:.3f} act {o['activeShare']:.2f} pr {o['pairs']} plc {o['placeboMean']:+.4f}/{o['placeboP95']:+.4f} opp {opp['net']:+.4f} gates {sum(g)}/5", flush=True)

ps = sorted([(c['OOS']['pOneSided'], i) for i, c in enumerate(cells)]); stop = False
for rk, (p, i) in enumerate(ps):
    thr = 0.05 / (len(ps) - rk); ok = (not stop) and p <= thr
    if not ok: stop = True
    cells[i]['holm'] = {'p': p, 'threshold': thr, 'pass': ok}
for c in cells:
    lo, hi = c['OOS']['netCI']; c['mde'] = 2.8 * (hi - lo) / (2 * 1.96)
    allg = all(c['gates'].values()) and c['holm']['pass']
    c['verdict'] = 'VALIDATED' if allg else ('UNDERPOWERED' if c['mde'] > BAR else 'NULL')
    if not allg and c['IS']['net'] > 0 and c['OOS']['net'] > 0 and c['gates']['ciLow']:
        c['verdict'] = 'CONTEXT'
os.makedirs(OUT, exist_ok=True)
json.dump({'study': 'swing-engine-gap-test', 'seed': 20261206, 'prereg': 'forge/SWING_ENGINE_GAP_TEST_PREREG.md',
           'IS': [IS_FROM, IS_END], 'OOS': [OOS_FROM, LOCK_END], 'momentum': momo, 'cells': cells},
          open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=float)
print('momentum', momo)
print('verdicts', {v: sum(c['verdict'] == v for c in cells) for v in ['VALIDATED', 'CONTEXT', 'UNDERPOWERED', 'NULL']})
