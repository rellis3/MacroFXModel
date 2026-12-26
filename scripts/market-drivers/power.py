"""Fake drivers only: what the design can find. Never scores a real candidate."""
from mdlib import *
o = {}
for sym, (cand, swap, _) in CELLS.items():
    T = table(sym, cand); rng = np.random.default_rng([SEED, len(o)]); W = [score(fake(T, rng), swap) for _ in range(40)]; g = np.array([gain(w) for w in W]); se = float(np.median([boot(w, rng).std() for w in W[:10]]))
    s = max(se, g.std()); y = T.iloc[:, 0]; P = []                         # planted: the fake's own part really moves the market, worth 5 points of its variance
    for _ in range(20):
        F = fake(T, rng); A = np.c_[np.ones(len(F)), F.iloc[:, 1:-1]]; own = F.cand - A @ np.linalg.lstsq(A, F.cand, rcond=None)[0]; F[F.columns[0]] = y*np.sqrt(.95) + own/own.std()*y.std()*np.sqrt(.05); w = score(F, swap); P.append((gain(w), gain(w)/max(boot(w, rng).std(), g.std())))
    P = np.array(P); o[sym] = dict(cand=cand, swap=swap, first=str(T.index[0])[:10], last=str(T.index[-1])[:10], sessions=len(T), windows=len(W[0]), fake=g.mean(), fakeSd=g.std(), se=se, mde=3.53*s, plant=P[:, 0].mean(), found=float((P[:, 1] > 2.69).mean()), overlap=float(1 - np.var((T.cand - np.c_[np.ones(len(T)), T.iloc[:, 1:-1]] @ np.linalg.lstsq(np.c_[np.ones(len(T)), T.iloc[:, 1:-1]], T.cand, rcond=None)[0]))/T.cand.var()))
    print(sym, {k: round(v, 4) if isinstance(v, float) else v for k, v in o[sym].items()}, flush=True)
json.dump(o, open(OUT/'power.json', 'w'), indent=1, default=float)
