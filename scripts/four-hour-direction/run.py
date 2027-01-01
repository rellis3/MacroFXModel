"""four-hour-direction: walk-forward models, scoring and controls. Prereg: forge/FOUR_HOUR_DIRECTION_PREREG.md. Seed 20270101.
Run from the folder that holds analysis/output/four-hour-direction/panel.parquet (build.py)."""
import json, warnings
import numpy as np, pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
warnings.filterwarnings('ignore', category=RuntimeWarning)
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception as e: print('priority not lowered:', e)
SEED, B, BLOCK, NPLAC, BAR, MID, OUT = 20270101, 4000, 20, 500, 0.04, pd.Timestamp('2022-11-01'), 'analysis/output/four-hour-direction'
P = pd.read_parquet(f'{OUT}/panel.parquet').sort_values(['day', 'T', 'mk']).reset_index(drop=True)
FAM = {'own price': ['own1', 'own4', 'own0', 'own1d', 'own5d', 'own20d'], 'range and volatility': ['rangeUsed', 'rangePos', 'volRatio'], 'currency strength': ['usd0', 'usd4', 'lag0', 'str5', 'str20'], 'rates': ['us2am', 'us2h4', 'us2_5', 'us2_20', 'gap5', 'gap20'], 'mood': ['vix', 'vix5', 'spx0'], 'commodities': ['oil0', 'cop0'], 'releases': ['surUS', 'surOwn', 'news7US', 'news7'], 'positioning': ['cot', 'retail', 'retail5'],
       'credit': ['baa', 'baa5', 'baa20', 'aaa20', 'cp3m'], 'plumbing': ['netliq20', 'rrp20', 'resv4w', 'sofrEffr', 'fima4w', 'cust4w', 'swap4w', 'xb', 'xb5'], 'economies': ['ec_cpi', 'ec_gdp', 'ec_sales', 'ec_jobless', 'news90', 'news90US'], 'links between markets': ['implied', 'linkR2', 'linkGap', 'gold0', 'dax0']}
ALL = [c for v in FAM.values() for c in v]; OPT = ['oCall', 'oPut', 'oPain', 'oGamma']; YEARS = range(2019, 2027)
P['noon'] = (P['T'] == 720) * 1.0
TEST = P.day >= '2019-01-01'


def ridge(X, y, Xt):
    """Standardised on the training rows, clipped at 4 sd, missing = training mean; penalty picked on the last fifth of the training rows (rows are in date order)."""
    keep = (np.isfinite(X).sum(0) > 100) & (np.isfinite(X[:int(len(y) * .8)]).sum(0) > 1); X, Xt = X[:, keep], Xt[:, keep]
    def fit(X, y, Xt, lam):
        m, s = np.nanmean(X, 0), np.nanstd(X, 0); s[s == 0] = 1; z = lambda a: np.nan_to_num(np.clip((a - m) / s, -4, 4)); Z = z(X); c = y.mean()
        b = np.linalg.solve(Z.T @ Z + lam * len(y) * np.eye(Z.shape[1]), Z.T @ (y - c)); return Z @ b + c, z(Xt) @ b + c
    k = int(len(y) * .8); err = {l: np.mean((y[k:] - fit(X[:k], y[:k], X[k:], l)[1]) ** 2) for l in (.01, .1, 1, 10)}
    return fit(X, y, Xt, min(err, key=err.get))


def trees(X, y, Xt):
    keep = np.array([len(np.unique(c[np.isfinite(c)])) > 1 for c in X.T]); X, Xt = X[:, keep], Xt[:, keep]      # a column with no history in the training years is left out
    m = HistGradientBoostingRegressor(max_depth=3, max_iter=200, learning_rate=.03, min_samples_leaf=500, l2_regularization=10, early_stopping=False, random_state=SEED).fit(X, y); return m.predict(X), m.predict(Xt)


def walk(model, cols, D=P, years=YEARS, classes=None):
    """-> prediction and 'confident' flag for every test row."""
    pr, big = np.full(len(D), np.nan), np.zeros(len(D), bool); yr = D.day.dt.year.values
    for c in classes or D.cls.unique():
        for y in years:
            tr = (D.cls == c).values & (D.day < pd.Timestamp(f'{y}-01-01') - pd.Timedelta(days=5)).values; te = (D.cls == c).values & (yr == y)
            if tr.sum() < 500 or not te.any(): continue
            a, b = model(D.loc[tr, cols + ['noon']].values.astype(float), D.y.values[tr], D.loc[te, cols + ['noon']].values.astype(float)); pr[te] = b; big[te] = np.abs(b) >= np.quantile(np.abs(a), .8)
    return pr, big


DI = pd.factorize(P.day[TEST], sort=True)[1]; rng = np.random.default_rng(SEED); n = len(DI); SL = P.day.astype(str) + P['T'].astype(str)
IX = ((rng.integers(0, n, (B, int(np.ceil(n / BLOCK))))[:, :, None] + np.arange(BLOCK)) % n).reshape(B, -1)[:, :n]
def value(side, kind): return np.where(side > 0, *{'mid': (P.y, -P.y), 'net': (P.up, P.dn), 'worst': (P.upW, P.dnW)}[kind])
def book(side, kind, sel=None):
    k = TEST.values & (side != 0) & np.isfinite(side) & (True if sel is None else sel); v = value(side, kind); k &= np.isfinite(v); return pd.DataFrame({'day': P.day[k], 'T': P['T'][k], 'v': v[k]})
def mean(b): return float(b.groupby(['day', 'T']).v.mean().mean()) if len(b) else float('nan')
def score(side, kind, sel=None, ci=True):
    b = book(side, kind, sel); s = b.groupby(['day', 'T']).v.mean(); o = {'calls': len(b), 'slots': len(s), 'est': float(s.mean()), 'hit': float((b.v > 0).mean())}
    if ci:
        g = s.groupby(level=0); S, N = g.sum().reindex(DI).fillna(0).values, g.size().reindex(DI).fillna(0).values; m = S[IX].sum(1) / np.maximum(N[IX].sum(1), 1)
        o.update(lo=float(np.quantile(m, .025)), hi=float(np.quantile(m, .975)), p=float((1 + (m <= 0).sum()) / (B + 1)), mde=float(2.8 * m.std()))
    return o


pred = {nm: walk(f, ALL) for nm, f in (('linear', ridge), ('trees', trees))}
fx = (P.cls == 'fx').values; lag = np.where(fx & (np.sign(P.usd0) != np.sign(P.own0)) & (P.lag0.abs() >= .25), np.sign(P.usd0), 0.0)
always, follow = np.ones(len(P)), np.sign(P.own0.fillna(0).values)
CELLS = {}
for nm, (p, big) in pred.items(): CELLS[f'{nm}-info'] = (np.sign(p), 'mid', None); CELLS[f'{nm}-net'] = (np.sign(p), 'net', big)
CELLS['lag-info'], CELLS['lag-net'] = (lag, 'mid', lag != 0), (lag, 'net', lag != 0)

# controls: a planted input must be found, inputs moved 250 days must not pass
C = P.copy(); sd = P.y.std(); C['plant'] = .1 * P.y / sd + np.random.default_rng(SEED + 1).normal(0, 1, len(P))
ctl = {nm: score(np.sign(walk(f, ALL + ['plant'], C)[0]), 'mid') for nm, f in (('linear', ridge), ('trees', trees))}
S_ = P.copy(); S_[ALL] = P.groupby(['mk', 'T'])[ALL].shift(250); shf = {nm: score(np.sign(walk(f, ALL, S_)[0]), 'mid') for nm, f in (('linear', ridge), ('trees', trees))}
gains = {nm: ctl[nm]['lo'] > 0 for nm in ctl}; clean = {nm: not (shf[nm]['lo'] > 0 and shf[nm]['p'] < .05 / 6) for nm in shf}

res = {'id': 'four-hour-direction', 'study': 'four-hour-direction', 'seed': SEED, 'B': B, 'prereg': 'forge/FOUR_HOUR_DIRECTION_PREREG.md', 'window': ['2019-01-01', str(P.day.max())[:10]], 'controls': {'planted': ctl, 'shifted': shf}, 'detail': {}}
R = {k: score(*v) for k, v in CELLS.items()}; order = sorted(R, key=lambda k: R[k]['p']); holm, ok = {}, True
for i, k in enumerate(order): ok = ok and R[k]['p'] <= .05 / (len(order) - i); holm[k] = ok
for k, (side, kind, sel) in CELLS.items():
    r = R[k]; base = np.ones(len(P), bool) if sel is None else sel; base = base & np.isfinite(side) & (side != 0)
    pl = [mean(book(rng.integers(0, 2, len(P)) * 2.0 - 1, kind, base)) for _ in range(NPLAC)]; h1, h2 = mean(book(side, kind, base & (P.day < MID).values)), mean(book(side, kind, base & (P.day >= MID).values))
    al, fo, m0 = score(always, kind, base), score(follow, kind, base), k.split('-')[0]
    g = {'holm and interval': bool(holm[k] and r['lo'] > 0), 'placebo': r['est'] > float(np.quantile(pl, .95)), 'halves': h1 > 0 and h2 > 0, 'beats always long': r['est'] > al['est'], 'beats own move': r['est'] > fo['est'], 'controls': (gains[m0] and clean[m0]) if m0 in gains else all(gains.values()) and all(clean.values())}
    v = 'FAULT' if not g['controls'] else 'VALIDATED' if all(g.values()) else 'NULL' if r['hi'] < BAR else 'UNDERPOWERED'
    res['detail'][k] = {'verdict': v, 'gates': g, **r, 'half1': h1, 'half2': h2, 'placebo95': float(np.quantile(pl, .95)), 'alwaysLong': al['est'], 'ownMove': fo['est'], 'mirror': mean(book(-side, kind, base)), 'mid': score(side, 'mid', sel, False), 'net': score(side, 'net', sel, False), 'worstFill': score(side, 'worst', sel, False),
        'byMarket': {m: score(side, kind, base & (P.mk == m).values, False) for m in P.mk.unique()}, 'byYear': {str(y): round(mean(book(side, kind, base & (P.day.dt.year == y).values)), 4) for y in YEARS}, 'bySlot': {str(t): round(mean(book(side, kind, base & (P['T'] == t).values)), 4) for t in (480, 720)}}
res['families'] = {f: score(np.sign(walk(ridge, c)[0]), 'mid') for f, c in FAM.items()}
res['interceptOnly'] = score(np.sign(walk(lambda X, y, Xt: (np.full(len(X), y.mean()), np.full(len(Xt), y.mean())), ALL)[0]), 'mid')
pp = pred['linear'][0]; t_ = TEST.values & np.isfinite(pp); res['rankIC'] = {nm: float(pd.Series(p[0][t_]).corr(pd.Series(P.y.values[t_]), method='spearman')) for nm, p in pred.items()}
# options: the euro and gold on their own history, with and without the option inputs; tested on the second half of that history
res['options'] = {}
for m in ('EURUSD', 'GOLD'):
    D = P[(P.mk == m) & P.oCall.notna() & P.oPut.notna()]; c = D.day.quantile(.5); tr, te = (D.day < c - pd.Timedelta(days=5)).values, (D.day >= c).values; o = {}
    for nm, cols in (('without', ALL), ('with', ALL + OPT), ('options only', OPT)):
        b = ridge(D.loc[tr, cols].values.astype(float), D.y.values[tr], D.loc[te, cols].values.astype(float))[1]; full = np.zeros(len(P)); full[D.index.values[te]] = np.sign(b); o[nm] = score(full, 'mid', full != 0)
    res['options'][m] = {'testFrom': str(c)[:10], **o}
res['cells'] = [{'name': k, 'n': d['slots'], 'est': d['est'], 'lo': d['lo'], 'hi': d['hi'], 'mde': d['mde'], 'p': d['p'], 'bar': BAR, 'verdict': d['verdict'].lower()} for k, d in res['detail'].items()]
vs = {c['verdict'] for c in res['cells']}; res['verdict'] = vs.pop() if len(vs) == 1 else 'mixed'; res['ranAt'] = pd.Timestamp.now('UTC').strftime('%Y-%m-%dT%H:%M:%SZ')
json.dump(res, open(f'{OUT}/results.json', 'w'), indent=1, default=float)
f3 = lambda d: f"{d['est']:+.4f} [{d.get('lo', np.nan):+.4f}, {d.get('hi', np.nan):+.4f}] hit {100 * d['hit']:.1f}% calls {d['calls']}"
print('CONTROLS planted', {k: f3(v) for k, v in ctl.items()}, '\n shifted', {k: f3(v) for k, v in shf.items()})
for k, d in res['detail'].items(): print(f"\n{k}: {d['verdict']}  {f3(d)} p {d['p']:.4f} mde {d['mde']:.3f}\n  gates {d['gates']}\n  halves {d['half1']:+.4f} {d['half2']:+.4f} placebo95 {d['placebo95']:+.4f} long {d['alwaysLong']:+.4f} own move {d['ownMove']:+.4f} mirror {d['mirror']:+.4f} | mid {d['mid']['est']:+.4f} net {d['net']['est']:+.4f} worst {d['worstFill']['est']:+.4f}\n  years {d['byYear']} slots {d['bySlot']}\n  markets", {m: round(x['est'], 3) for m, x in d['byMarket'].items()})
print('\nFAMILIES'); [print(' ', k, f3(v)) for k, v in res['families'].items()]; print('intercept', f3(res['interceptOnly']), 'IC', res['rankIC'])
for m, o in res['options'].items(): print('OPTIONS', m, o['testFrom'], {k: f3(v) for k, v in o.items() if k != 'testFrom'})
