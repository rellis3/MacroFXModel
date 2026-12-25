"""Scores the registered cells. python run.py"""
from core import *; import datetime; from scipy.stats import norm
sys.path.insert(0, str(ROOT/'scripts/snr-state')); import run as R0
idx, y, z, sd = arrays(); at = lambda d: int(np.searchsorted(idx, pd.Timestamp(d))); s0, mid = at('2012-01-01'), at('2019-01-01'); rng = np.random.default_rng(SEED); SH = np.load(OUT/'shifts.npz'); EP = np.load(OUT/'shifts_pooled.npy')
SHOW1 = {42: .09, 63: .11, 126: .15, 252: .23}; SHOW15 = {42: .21, 63: .24, 126: .30, 252: .39}
pos, mu, T = learn(y, z, idx); pool = lambda e, c: (e*c).sum(0)/c.sum(0)
def boot(p, cost=None, assets=None):           # pooled over drivers: treat every driver as one more asset
    yy = np.concatenate([y]*len(D)); q = np.concatenate([p[:, j:j+1] for j in range(len(D))]); m = np.concatenate([mu[:, j:j+1] for j in range(len(D))]); c = None if cost is None else [np.concatenate([x]*len(D)) for x in cost]; a = None if assets is None else np.concatenate([np.array(assets) + i*len(A) for i in range(len(D))])
    if a is not None: yy, q, m, c = yy[a], q[a], m[a], None if c is None else [x[a] for x in c]
    v = np.where(np.isfinite(yy[:, None]) & (q != 0), q*(np.nan_to_num(yy[:, None]) - m), 0.); g = np.isfinite(yy[:, None]) & (q != 0)
    if c is not None: v = v - np.where(g, np.where(q > 0, c[0][:, None], c[1][:, None]), 0.)
    a_, b_ = v.sum((0, 1))[:, s0:], g.sum((0, 1))[:, s0:]*1.; o = []
    for k, h in enumerate(H):
        L, n = max(126, 2*h), a_.shape[1]; i = rng.integers(0, n, (B, n//L + 1)); f = lambda x: (lambda w: w[i + L] - w[i])(np.r_[0, np.r_[x, x[:L]].cumsum()]).sum(1); r = f(a_[k])/np.maximum(f(b_[k]), 1); o.append((a_[k].sum()/b_[k].sum(), np.quantile(r, .025), np.quantile(r, .975), r.std(), b_[k].sum()/h))
    return np.array(o)
# costs in expected window moves; the 10-year has none on file and is left out of net results
fin = pd.read_parquet(ROOT/'data/costs/financing_daily.parquet'); fin['date'] = pd.to_datetime(fin.date); cl, cs = np.zeros(y.shape), np.zeros(y.shape); NET = list(range(len(A) - 1))
for i in NET:
    a = A[i]; x = fin[fin.instrument == R0.FI.get(a, a[:3] + '_' + a[3:])].set_index('date')[['long_pct', 'short_pct']].fillna(0).cumsum()/36500; w = x.reindex(idx.union(x.index)).ffill().reindex(idx); sp = R0.spread(a)
    for k, h in enumerate(H): f = (w.shift(-h) - w).to_numpy(); cl[i, k], cs[i, k] = (sp - np.nan_to_num(f[:, 0]))/sd[i, k], (sp - np.nan_to_num(f[:, 1]))/sd[i, k]
O, N = boot(pos), boot(pos, (cl, cs), NET); h1, h2 = pool(*score(y, pos, mu, lo=s0, hi=mid)), pool(*score(y, pos, mu, lo=mid)); loo = np.array([pool(*score(y, pos, mu, lo=s0, assets=[j for j in range(len(A)) if j != i])) for i in range(len(A))])
thr = np.repeat(np.nan_to_num(T[..., 1], nan=9e9)[..., None], 1, -1); below = np.zeros_like(pos)
for q, yr in enumerate(YEARS): s, e = at(f'{yr}-01-01'), at(f'{yr+1}-01-01'); below[..., s:e] = np.where(np.isfinite(z[..., s:e]) & (pos[..., s:e] == 0), np.sign(np.nan_to_num(z[..., s:e]))*T[..., q, 2:3], 0)
bl = pool(*score(y, below, mu, lo=s0)); C = []
for k, h in enumerate(H):
    e, lo, hi, se, w = O[k]; s = max(se, EP[:, k].std()); lo, hi = min(lo, e - 1.96*s), max(hi, e + 1.96*s); C.append(dict(name=f'all drivers|{h}', h=h, scored=h in SCORED, est=e, lo=lo, hi=hi, sd=s, windows=w, scrambled=EP[:, k].mean(), p=float(2*norm.sf(abs(e - EP[:, k].mean())/s)), beats=float((EP[:, k] < e).mean()), mde=3.34*s, bar=SHOW1.get(h), null_bar=SHOW15.get(h), h1=h1[k], h2=h2[k], loo_min=loo[:, k].min(), loo_max=loo[:, k].max(), net=N[k, 0], net_lo=min(N[k, 1], N[k, 0] - 1.96*s), net_hi=max(N[k, 2], N[k, 0] + 1.96*s), below=bl[k]))
def holm(p): p = np.array(p); o = np.argsort(p); q = np.empty(len(p)); q[o] = np.minimum(1, np.maximum.accumulate(p[o]*(len(p) - np.arange(len(p))))); return q
S4 = [c for c in C if c['scored']]
for c, q in zip(S4, holm([c['p'] for c in S4])):
    c['holm'] = float(q); c['gates'] = dict(holm=bool(q < .05 and c['est'] > 0), bar=bool(c['est'] >= c['bar']), scrambled=bool(c['beats'] >= .975), halves=bool(c['h1'] > 0 and c['h2'] > 0), leave_one_out=bool(c['loo_min'] > 0), net=bool(c['net'] > 0))
    c['verdict'] = 'validated' if all(c['gates'].values()) else 'null' if c['hi'] < c['null_bar'] and c['mde'] <= c['null_bar'] else 'underpowered'
for c in C: print({k: (round(float(v), 3) if isinstance(v, (float, np.floating)) else v) for k, v in c.items()}, '\n')
e, w, ci = score(y, pos, mu, rng, lo=s0); SEC = []
for j, d in enumerate(D):
    for k, h in enumerate(H): x = SH['E'][:, j, k]; s = max(ci[j, k, 2], x.std()); SEC.append(dict(driver=d, h=h, est=e[j, k], lo=min(ci[j, k, 0], e[j, k] - 1.96*s), hi=max(ci[j, k, 1], e[j, k] + 1.96*s), scrambled=x.mean(), p=2*norm.sf(abs(e[j, k] - x.mean())/s), beats=(x < e[j, k]).mean(), windows=w[j, k]/h))
SEC = pd.DataFrame(SEC); m = SEC.h.isin(SCORED); SEC.loc[m, 'holm12'] = holm(SEC[m].p); SEC.to_csv(OUT/'drivers.csv', index=False); print(SEC.round(3).to_string())
# the map: what the procedure says today for each asset, driver and horizon, how that did out of sample, and how many strong ones scrambled timing gives
M = []
for i, a in enumerate(A):
    for j, d in enumerate(D):
        for k, h in enumerate(H): g = (pos[i, j, k, s0:] != 0) & np.isfinite(y[i, k, s0:]); v = pos[i, j, k, s0:]*(y[i, k, s0:] - mu[i, j, k, s0:]); t = T[i, j, k]; M.append(dict(asset=a, driver=d, h=h, snr_t=t[-1, 0], threshold=t[-1, 1], sign=t[-1, 2], later_mean=v[g].mean() if g.any() else np.nan, later_windows=g.sum()/h, sign_flips=int((np.diff(t[:, 2]) != 0).sum()), threshold_changes=int((np.diff(np.nan_to_num(t[:, 1], nan=-1)) != 0).sum())))
M = pd.DataFrame(M); M.to_csv(OUT/'map.csv', index=False); X, FL = [], []
for k in SH['K'][:60]: t = learn(y, shift(z, k), idx)[2]; X.append([(np.abs(t[..., -1, 0]) > c).sum((0, 1)) for c in (2, 3)]); FL.append((np.diff(t[..., 2], axis=-1) != 0).mean())
X = np.array(X); print('t over 2 / 3 by horizon, real', [(M.snr_t.abs() > c).groupby(M.h).sum().tolist() for c in (2, 3)], 'scrambled mean', X.mean(0).round(1).tolist(), 'scrambled 95th', np.quantile(X, .95, 0).tolist(), 'totals real', [int((M.snr_t.abs() > c).sum()) for c in (2, 3)], 'scrambled', X.sum(2).mean(0).tolist(), np.quantile(X.sum(2), .95, 0).tolist()); print('direction flips a year: real', (np.diff(T[..., 2], axis=-1) != 0).mean().round(3), 'scrambled', np.mean(FL).round(3))
print(M[M.h.isin(SCORED) & (M.snr_t.abs() > 2)].sort_values('snr_t', key=abs, ascending=False).round(2).to_string())
json.dump(dict(id='driver-noise-threshold', ranAt=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), seed=SEED, B=B, prereg='forge/DRIVER_NOISE_THRESHOLD_PREREG.md', branch='main', cells=[c for c in C if c['scored']], reference=[c for c in C if not c['scored']]), open(OUT/'results.json', 'w'), indent=1, default=float)
