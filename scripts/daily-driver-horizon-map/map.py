"""daily-driver-horizon-map (forge/DAILY_DRIVER_HORIZON_MAP_PREREG.md). Seed 20261206.

python scripts/daily-driver-horizon-map/map.py <panelDir> <driverDir>
panelDir: prices.json + rows.json, as for scripts/macro-input-horizon-map/map.py (2016+ panel).
driverDir: Yahoo chart JSONs y_HYG.json y_LQD.json y_VIX.json y_GSPC.json y_CLF.json y_DXYNYB.json
           (query1.finance.yahoo.com/v8/finance/chart/<sym>?period1=1514764800&interval=1d) and FRED fredgraph CSVs
           DFII10 T10YIE WALCL WTREGEN RRPONTSYD SOFR DTB3 (cosd=2018-01-01).
Reuses map.py's panel, outcome, cost, daily-portfolio and bootstrap code unchanged (executed up to its scoring loop).
"""
import json, os, sys
import numpy as np, pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, '..', 'macro-input-horizon-map', 'map.py')).read().split('cells, mom =')[0]
G = {'__name__': 'map_prefix'}
sys.argv = [sys.argv[0], sys.argv[1]] + sys.argv[2:]
DDIR = sys.argv[2]
exec(src, G)
d, daily, boot, rng, COST_RT, NPLAC, BAR = G['d'], G['daily'], G['boot'], G['rng'], G['COST_RT'], G['NPLAC'], G['BAR']
px = G['px']
OUT = 'analysis/output/daily-driver-horizon-map'
IS_FROM, IS_END, OOS_FROM, LOCK_END = '2020-01-01', '2022-12-31', '2023-01-01', '2026-08-22'
HS, WS, QS, KS = [1, 3, 5], [1, 5], [0.0, 1.0, 1.5], [1, -1]
CCY = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD']
RISK = {'JPY': 1, 'USD': .5, 'EUR': 0, 'GBP': -.5, 'CAD': -.5, 'AUD': -1}
OILX = {'CAD': 1, 'JPY': -.5}
USDP = {'USD': 1}; USDN = {'USD': -1}


def yahoo(name, neg_log=False, log=False):
    j = json.load(open(os.path.join(DDIR, f'y_{name}.json')))['chart']['result'][0]
    tz = j['meta']['exchangeTimezoneName']
    v = (j['indicators'].get('adjclose') or [{}])[0].get('adjclose') or j['indicators']['quote'][0]['close']
    dt = pd.to_datetime(j['timestamp'], unit='s', utc=True).tz_convert(tz).strftime('%Y-%m-%d')
    s = pd.Series(v, index=dt, dtype=float).dropna()
    s = s[~s.index.duplicated(keep='last')].sort_index()
    if log: s = np.log(s)
    if neg_log: s = -np.log(s)
    return s


def fred(sid):
    f = pd.read_csv(os.path.join(DDIR, f'{sid}.csv'))
    f.columns = ['d', 'v']; f['v'] = pd.to_numeric(f.v, errors='coerce')
    return f.dropna().set_index('d').v.sort_index()


wal, tga, rrp = fred('WALCL'), fred('WTREGEN'), fred('RRPONTSYD')
wk = (wal - tga).dropna()                                     # H.4.1 as of Wednesday (USD mn)
netliq = pd.Series([wk[wk.index <= t].iloc[-1] - 1000 * v if (wk.index <= t).any() else np.nan for t, v in rrp.items()],
                   index=rrp.index).dropna()                  # weekly value as of a Wednesday <= t; used with the D-2 lag
sofr, tb = fred('SOFR'), fred('DTB3')
fund = (sofr - tb).dropna()
# (name, series, lag days, exposure)
DRV = [('HY', yahoo('HYG', neg_log=True), 1, RISK), ('IG', yahoo('LQD', neg_log=True), 1, RISK),
       ('VIX', yahoo('VIX'), 1, RISK), ('SPX', yahoo('GSPC', neg_log=True), 1, RISK),
       ('OIL', yahoo('CLF', log=True), 1, OILX), ('DXY', yahoo('DXYNYB', log=True), 1, USDP),
       ('REAL', fred('DFII10'), 2, USDP), ('BE', fred('T10YIE'), 2, USDP),
       ('NETLIQ', netliq, 2, USDN), ('FUND', fund, 2, USDP)]
# CL=F printed -37.6 on 2020-04-20: ln undefined -> that day is NaN and drops out (stated in RESULTS)

Ds = pd.to_datetime(d.D)
base = d.p.str[:3].values; quote = d.p.str[3:].values
for name, s, lag, ex in DRV:
    s = s[np.isfinite(s.values)]
    idx = pd.to_datetime(s.index)
    cut = (Ds - pd.Timedelta(days=lag)).values
    j = np.searchsorted(idx.values, cut, side='right') - 1        # last observation dated <= D - lag
    vals = s.values
    ed = np.array([ex.get(b, 0) - ex.get(q, 0) for b, q in zip(base, quote)], dtype=float)
    for w in WS:
        ok = j - w >= 0
        dx = np.where(ok, vals[np.clip(j, 0, None)] - vals[np.clip(j - w, 0, None)], np.nan)
        sig = dx * ed
        sig[ed == 0] = np.nan
        col = f'{name}_d{w}'
        d[col] = sig
        sd = d.groupby('p')[col].transform(lambda x: x.shift(1).rolling(250, min_periods=60).std())
        d[f'z_{col}'] = d[col] / sd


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
cells = []
for name, *_ in DRV:
    for w in WS:
        col = f'{name}_d{w}'
        for h in HS:
            isg = {(q, k): stats(col, h, q, k, 'IS') for q in QS for k in KS}
            ok = {key: v for key, v in isg.items() if v and v['days'] >= 100}
            q, k = max(ok, key=lambda key: ok[key]['net'])
            o = stats(col, h, q, k, 'OOS', placebo=True)
            opp = stats(col, h, q, -k, 'OOS')
            c = {'id': f'daily-driver-horizon-map-{name}-d{w}-h{h}', 'driver': name, 'w': w, 'h': h, 'q': q, 'k': k,
                 'IS': isg[(q, k)], 'OOS': o, 'OOSoppositeK_net': opp['net'], 'momentumOOSnet': momo[h]['OOS']}
            g = [o['net'] >= BAR, o['netCI'][0] > 0, o['gross'] > o['placeboP95'], o['net'] > momo[h]['OOS'], isg[(q, k)]['net'] > 0]
            c['gates'] = dict(zip(['bar', 'ciLow', 'placebo', 'momentum', 'IS'], g))
            cells.append(c)
            print(f"{name:6s} d{w} h{h} q{q:.1f} k{k:+d} IS {isg[(q, k)]['net']:+.4f} | OOS {o['net']:+.4f} [{o['netCI'][0]:+.4f},{o['netCI'][1]:+.4f}] "
                  f"p {o['pOneSided']:.3f} hit {o['hit']:.3f} act {o['activeShare']:.2f} pr {o['pairs']} plc {o['placeboMean']:+.4f}/{o['placeboP95']:+.4f} gates {sum(g)}/5", flush=True)

ps = sorted([(c['OOS']['pOneSided'], i) for i, c in enumerate(cells)]); stop = False
for r, (p, i) in enumerate(ps):
    thr = 0.05 / (len(ps) - r); ok = (not stop) and p <= thr
    if not ok: stop = True
    cells[i]['holm'] = {'p': p, 'threshold': thr, 'pass': ok}
for c in cells:
    lo, hi = c['OOS']['netCI']; c['mde'] = 2.8 * (hi - lo) / (2 * 1.96)
    allg = all(c['gates'].values()) and c['holm']['pass']
    c['verdict'] = 'VALIDATED' if allg else ('UNDERPOWERED' if c['mde'] > BAR else 'NULL')
    if not allg and c['IS']['net'] > 0 and c['OOS']['net'] > 0 and c['gates']['ciLow']:
        c['verdict'] = 'CONTEXT'
os.makedirs(OUT, exist_ok=True)
json.dump({'study': 'daily-driver-horizon-map', 'seed': G['SEED'], 'prereg': 'forge/DAILY_DRIVER_HORIZON_MAP_PREREG.md',
           'IS': [IS_FROM, IS_END], 'OOS': [OOS_FROM, LOCK_END], 'momentum': momo, 'cells': cells},
          open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=float)
print('verdicts', {v: sum(c['verdict'] == v for c in cells) for v in ['VALIDATED', 'CONTEXT', 'UNDERPOWERED', 'NULL']})
