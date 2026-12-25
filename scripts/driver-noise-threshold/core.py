"""driver-noise-threshold: C.OG's procedure. For each asset, driver and horizon, find on past data the smallest driver move that says anything about the NEXT move
(the noise threshold) and its direction, then judge it on later years. Prereg: forge/DRIVER_NOISE_THRESHOLD_PREREG.md. Prices, drivers and costs come from scripts/snr-state."""
import sys, json; from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(ROOT/'scripts/snr-state'))
import numpy as np, pandas as pd, lib as S
OUT = ROOT/'analysis/output/driver-noise-threshold'; SEED, B = 20261226, 2000
A = S.USD + ['GOLD', 'NQ', 'SPX500', 'US10Y']; D = ['yield', 'dollar', 'risk']; H = [10, 21, 42, 63, 126, 252]; SCORED = [42, 63, 126, 252]
TH = [0., .5, 1., 1.5, 2.]; YEARS = range(2012, 2027); MINW = 3; BAR = {h: .5*np.sqrt(h/252) for h in H}     # what C.OG's own example (8% a year, 16% volatility) earns per window

def grids():
    idx = S.dl('SPX500').index.union(S.dl('EURUSD').index); idx = idx[(idx >= '2002-06-01') & (idx.dayofweek < 5)]; Y = S.yields(); lev = lambda s: s.cumsum()
    on = lambda s: s.reindex(idx.union(s.index)).ffill(limit=7).reindex(idx); P, Z = {}, {}
    y2 = {c: Y[c].dropna() for c in ('USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD')}; y2['NZD'] = y2['AUD']; g = {c: on(v) for c, v in y2.items()}
    c = pd.read_parquet(ROOT/'features/credit_baa10y.parquet'); baa = on(pd.Series(c.value.to_numpy(), pd.to_datetime(c.date))); spx = on(lev(S.dl('SPX500')))
    for a in A:
        P[a] = on(lev(S.dl(a))); fx = a in S.USD
        Z[a, 'yield'] = g[a[:3]] - g[a[3:]] if fx else g['USD']; Z[a, 'dollar'] = on(lev(S.dollar([a] if fx else ()).dropna())); Z[a, 'risk'] = baa if a in ('NQ', 'SPX500') else spx
    return idx, P, Z

def arrays():
    """y[a,h]: next h sessions' move from the close of t, in expected window moves. z[a,d,h]: the driver's change over h sessions ending at t-1, in its own expected size."""
    idx, P, Z = grids(); n = len(idx); y = np.full((len(A), len(H), n), np.nan); sd = y.copy(); z = np.full((len(A), len(D), len(H), n), np.nan)
    for i, a in enumerate(A):
        p = P[a]; v = p.diff().rolling(63).std()
        for k, h in enumerate(H):
            s = v*np.sqrt(h); y[i, k] = ((p.shift(-h) - p)/s).to_numpy(); sd[i, k] = s.to_numpy()
            for j, d in enumerate(D): q = Z[a, d]; z[i, j, k] = ((q - q.shift(h))/(q.diff().rolling(252, min_periods=126).std()*np.sqrt(h))).shift(1).to_numpy()
    return idx, y, z, sd

def shift(z, k): return np.roll(z, k, axis=-1)          # the driver's history slid in time, the same slide for every asset and driver

def learn(y, z, idx):
    """Walk forward: each January, sign and threshold per asset x driver x horizon from windows already finished. Returns positions (-1, 0, +1) and the training drift."""
    n = len(idx); pos = np.zeros(z.shape); mu = np.zeros(z.shape); TT = np.full(z.shape[:3] + (len(YEARS), 3), np.nan); ok = np.isfinite(z) & np.isfinite(y)[:, None]; Y0 = np.where(ok, y[:, None], 0.); sg = np.sign(np.where(ok, z, 0.)); az = np.abs(np.where(ok, z, 0.)); live = np.isfinite(z)
    cs = lambda x: np.concatenate([np.zeros(x.shape[:-1] + (1,)), x.cumsum(-1)], -1); cN, cY = cs(ok*1.), cs(Y0); C = []
    for c in TH: m = ok & (az >= c); C.append((cs(m*1.), cs(sg*m*Y0), cs(sg*m), cs(m*Y0**2), cs(m*Y0)))
    for q, yr in enumerate(YEARS):
        s = int(np.searchsorted(idx, pd.Timestamp(yr, 1, 1))); e = int(np.searchsorted(idx, pd.Timestamp(yr + 1, 1, 1)))
        for k, h in enumerate(H):
            t = max(0, s - h); N = cN[:, :, k, t]; m = np.where(N > 0, cY[:, :, k, t]/np.maximum(N, 1), 0.); best = np.zeros(N.shape); th = np.full(N.shape, np.nan); si = np.zeros(N.shape)
            for c, (a0, a1, a2, a3, a4) in zip(TH, C):
                nc, sm = a0[:, :, k, t], a1[:, :, k, t] - m*a2[:, :, k, t]; e1 = sm/np.maximum(nc, 1); sdv = np.sqrt(np.maximum((a3[:, :, k, t] - 2*m*a4[:, :, k, t])/np.maximum(nc, 1) + m**2 - e1**2, 1e-9)); T = np.where(nc/h >= MINW, e1/sdv*np.sqrt(nc/h), 0.); b = np.abs(T) > np.abs(best); best = np.where(b, T, best); th = np.where(b, c, th); si = np.where(b, np.sign(T), si)
            zz = z[:, :, k, s:e]; pos[:, :, k, s:e] = np.where(live[:, :, k, s:e] & (np.abs(zz) >= np.nan_to_num(th, nan=9e9)[..., None]), np.sign(np.nan_to_num(zz))*si[..., None], 0.); mu[:, :, k, s:e] = m[..., None]; TT[:, :, k, q] = np.stack([best, th, si], -1)
    return pos, mu, TT

def score(y, pos, mu, rng=None, cost=None, lo=0, hi=None, assets=None):
    """Mean move the learned way per open window, own past drift removed; one number per driver x horizon."""
    yy = y[:, None]; g = np.isfinite(yy) & (pos != 0); v = np.where(g, pos*(np.nan_to_num(yy) - mu), 0.)
    if cost is not None: v = v - np.where(g, np.where(pos > 0, cost[0][:, None], cost[1][:, None]), 0.)
    if assets is not None: g, v = g[assets], v[assets]
    a, b = v.sum(0)[..., lo:hi], g.sum(0)[..., lo:hi]*1.; est = a.sum(-1)/np.maximum(b.sum(-1), 1)
    if rng is None: return est, b.sum(-1)
    n = a.shape[-1]; ci = np.zeros(est.shape + (3,))
    for k, h in enumerate(H):
        L = max(126, 2*h); ii = rng.integers(0, n, (B, n//L + 1)); f = lambda x: (lambda c: (c[:, ii + L] - c[:, ii]).sum(-1))(np.concatenate([np.zeros((len(D), 1)), np.concatenate([x[:, k], x[:, k, :L]], -1).cumsum(-1)], -1))
        r = f(a)/np.maximum(f(b), 1); ci[:, k] = np.stack([np.quantile(r, .025, 1), np.quantile(r, .975, 1), r.std(1)], -1)
    return est, b.sum(-1), ci
