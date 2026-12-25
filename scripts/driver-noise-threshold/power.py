"""Scrambled timing only: power table, planted effects, slow twin, lookahead check. No real driver-to-next-move number is read or printed."""
from core import *
idx, y, z, sd = arrays(); n = len(idx); s0 = int(np.searchsorted(idx, pd.Timestamp('2012-01-01'))); rng = np.random.default_rng(SEED)
print('sessions', n, idx[0].date(), idx[-1].date()); print('first usable z', {a: str(idx[np.isfinite(z[i, 0, 2])][0].date()) for i, a in enumerate(A)}, 'last', {a: str(idx[np.isfinite(z[i, 0, 2])][-1].date()) for i, a in enumerate(A)})
K = rng.integers(504, n - 504, 200); E = []; act = []
for k in K: p, m, _ = learn(y, shift(z, k), idx); e, c = score(y, p, m, lo=s0); E.append(e); act.append(c)
E = np.array(E); np.savez(OUT/'shifts.npz', K=K, E=E); act = np.mean(act, 0)
p, m, _ = learn(y, shift(z, K[0]), idx); ci = score(y, p, m, np.random.default_rng(1), lo=s0)[2]
for j, d in enumerate(D):
    for k, h in enumerate(H): x = max(E[:, j, k].std(), 0); print(d, h, 'mean', round(E[:, j, k].mean(), 3), 'sd', round(x, 3), 'boot se', round(ci[j, k, 2], 3), 'MDE', round(3.7*x, 3), 'bar', round(BAR[h], 3), 'open asset-windows', int(act[j, k]/h))
for mult in (1, 2):
    F = np.zeros((len(D), len(H)))
    for r in range(20):
        zz = shift(z, K[r]); sg = rng.choice([-1, 1], (len(A), len(D))); hit = np.zeros((len(D), len(H))); 
        for j in range(len(D)):
            yp = y + mult*np.array([BAR[h] for h in H])[None, :, None]*sg[:, j, None, None]*np.sign(np.nan_to_num(zz[:, j]))*(np.abs(np.nan_to_num(zz[:, j])) >= 1); p, m, _ = learn(yp, zz, idx); hit[j] = score(yp, p, m, lo=s0)[0][j]
        F += hit > 2.86*E.std(0)
    print('planted', mult, 'x bar: share found', dict(zip(H, (F/20).mean(0).round(2))))
# slow twin of one learned year, on shifted data; and a changed future must not move an earlier position
zz = shift(z, K[0]); p, m, T = learn(y, zz, idx); bad = 0
for i, j, k, q in [(0, 0, 2, 3), (7, 1, 3, 8), (9, 2, 4, 12), (10, 1, 5, 14), (5, 0, 1, 6)]:
    h = H[k]; s = int(np.searchsorted(idx, pd.Timestamp(YEARS[q], 1, 1))); t = np.arange(s - h); t = t[np.isfinite(y[i, k, t]) & np.isfinite(zz[i, j, k, t])]; Y, Z_ = y[i, k, t], zz[i, j, k, t]; mu = Y.mean(); b = (0, None)
    for c in TH:
        g = np.abs(Z_) >= c
        if g.sum()/h < MINW: continue
        e = (np.sign(Z_[g])*(Y[g] - mu)).mean(); v = np.sqrt(max(((Y[g] - mu)**2).mean() - e*e, 1e-9)); tt = e/v*np.sqrt(g.sum()/h); b = (tt, c) if abs(tt) > abs(b[0]) else b
    bad += abs(b[0] - T[i, j, k, q, 0]) > 1e-9
cut = 4000; y2, z2 = y.copy(), zz.copy(); 
for k, h in enumerate(H): y2[:, k, cut - h:] = 9
z2[..., cut:] = 9; p2, _, _ = learn(y2, z2, idx); print('slow twin wrong', bad, 'positions changed before the altered future', int((p2[..., :cut] != p[..., :cut]).sum()))
