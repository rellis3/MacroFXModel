"""POST-HOC (results seen): are the small dPOC/dEdge differences matching artefacts? Finer matching: market x half-hour x distance tenth x side, then with yesterday's direction."""
import json, numpy as np, pandas as pd, lib as X, score
from run import prep, pv
out = []
for lab, syms in (("main", X.MAIN), ("held", X.HELD)):
    R, S, G, _ = prep(syms); rng = np.random.default_rng(X.SEED); R, S = R[R.no == 1], S[S.no == 1]
    for t in range(5):
        r, s = R[R.type == t].copy(), S[S.type == t].copy(); q = np.quantile(r.dist, np.arange(.1, 1, .1))
        print(lab, X.TYPES[t], "mean dist real/made-up", round(r.dist.mean(), 3), round(s.dist.mean(), 3), "vol ratio", round(r.volr.mean(), 3), round(s.volr.mean(), 3), "below share", round((r.side == 1).mean(), 3), round((s.side == 1).mean(), 3))
        for name in ("registered", "fine"):
            if name == "fine":
                for e in (r, s): e["st"] = pd.Categorical(e.sym, X.MAIN + X.HELD).codes.astype(np.int64) * 10**7 + np.searchsorted(q, e.dist) * 10**5 + np.minimum(e["min"] // 15 if t < 2 else e.hour, 99) * 1000 + (e.side.to_numpy() == 1) * 10 + (np.digitize(e.age, [6, 21]) if t == 2 else 0)
            for c in ("r25", "r10", "abs1h", "thru15m", "ret1d"):
                o = score.cell(r, s, c, rng, c == "abs1h"); out.append(dict(set=lab, type=X.TYPES[t], match=name, col=c, **o)); print(f"  {name:10s} {c:8s} {o['est']:+.4f} [{o['lo']:+.4f},{o['hi']:+.4f}] n {o['n']} drop {o['dropped']}")
pd.DataFrame(out).to_csv(X.OUT / "posthoc_match.csv", index=False)
