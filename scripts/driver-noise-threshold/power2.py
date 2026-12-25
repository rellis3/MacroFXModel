"""Scrambled timing only: power of the main test, all three drivers pooled at each horizon."""
from core import *
idx, y, z, sd = arrays(); s0 = int(np.searchsorted(idx, pd.Timestamp('2012-01-01'))); K = np.load(OUT/'shifts.npz')['K']; rng = np.random.default_rng(SEED + 1); bar = np.array([BAR[h] for h in H])
pool = lambda e, c: (e*c).sum(0)/c.sum(0)
E = []
for k in K: p, m, _ = learn(y, shift(z, k), idx); E.append(pool(*score(y, p, m, lo=s0)))
E = np.array(E); np.save(OUT/'shifts_pooled.npy', E); s = E.std(0)
for k, h in enumerate(H): print(h, 'mean', E[:, k].mean().round(3), 'sd', s[k].round(3), 'MDE (Holm 4)', (3.34*s[k]).round(3), 'bar', bar[k].round(3))
for mult in (.5, 1, 1.5):
    F, M = [], []
    for r in range(20):
        zz = shift(z, K[r]); yp = y.copy(); sg = rng.choice([-1, 1], (len(A), len(D)))
        for j in range(len(D)): q = np.nan_to_num(zz[:, j]); yp = yp + mult*bar[None, :, None]*sg[:, j, None, None]*np.sign(q)*(np.abs(q) >= 1)
        p, m, _ = learn(yp, zz, idx); e = pool(*score(yp, p, m, lo=s0)); F.append(e - E.mean(0) > 2.5*s); M.append(e)
    print('planted', mult, 'x bar in every driver: found', dict(zip(H, np.mean(F, 0).round(2).tolist())), 'shows', np.mean(M, 0).round(2).tolist(), flush=True)
