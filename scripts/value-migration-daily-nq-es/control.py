"""Checks with known answers, no market data: python scripts/value-migration-daily-nq-es/control.py"""
import sys, tempfile
from pathlib import Path
import numpy as np, pandas as pd
sys.path.insert(0, str(Path(__file__).parent))
import lib as L, score as S
L.OUT = Path(tempfile.mkdtemp())
# 1 profile by hand: a slow loop over rows
r = np.random.default_rng(3)
for _ in range(50):
    c = 100 + np.cumsum(r.normal(0, .5, 390)); h = np.round((c + r.random(390)) * 4) / 4; l = np.round((c - r.random(390)) * 4) / 4; w = r.integers(1, 500, 390).astype(float); d = {}
    for a, b, v in zip(l, h, w):
        t = np.arange(int(np.floor(a / .5)), int(np.floor(b / .5)) + 1)
        for z in t: d[z] = d.get(z, 0) + v / len(t)
    k = max(d, key=d.get); poc, vah, val = L.profile(h, l, w, .5); assert abs(poc - (k + .5) * .5) < 1e-9
    lo = hi = k
    while sum(d.get(z, 0) for z in range(lo, hi + 1)) < .7 * w.sum() - 1e-9:
        if d.get(hi + 1, -1) >= d.get(lo - 1, -1): hi += 1
        else: lo -= 1
    assert abs(vah - (hi + 1) * .5) < 1e-9 and abs(val - lo * .5) < 1e-9


def make(n, seed, plant=0.0, twin=False):
    """Random walk. plant: drift in day-moves added to each cash session in the direction of the last POC change (twin: of the last close change)."""
    r = np.random.default_rng(seed); C = np.zeros((n, L.END)); px = 20000.; p = []
    for i in range(n):
        e = r.normal(0, 1, L.END); V = r.integers(1, 100, L.END)
        if i > 1: e[L.OPEN:] += plant * np.sqrt(390) / 390 * np.sign(p[-1] - p[-2])
        C[i] = px + np.cumsum(e); px = C[i, -1]; c = C[i, L.OPEN:]; p.append(c[-1] if twin else L.profile(c + .5, c - .5, np.full(390, 10.), .5)[0])
    d = dict(sym="NQ", days=pd.bdate_range("2016-01-04", periods=n), C=C, O=np.c_[np.r_[20000., C[:-1, -1]], C[:, :-1]], V=np.full(C.shape, 10.0), info={}, contract=np.array(["X"] * n))
    d["H"] = np.maximum(d["O"], C) + .25; d["L"] = np.minimum(d["O"], C) - .25; return L.prepare(L.V.prepare(d))


# 2 no lookahead: scrambling day D changes nothing used on day D
s = make(300, 1); q = L.signals(s); i = 200; z = {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in s.items()}
for k in "OHLC": z[k][i] = 30000.
z = L.prepare(L.V.prepare(z)); q2 = L.signals(z)
assert all(q[k][i] == q2[k][i] for k in q) and s["sig"][i] == z["sig"][i]
# 3 signal by hand
assert q["poc"][i] == np.sign(s["P"]["vol"][i - 1, 0] - s["P"]["vol"][i - 2, 0])
print("unit checks ok")
for nm, pl, tw in (("nothing", 0, False), ("0.15 on POC", .15, False), ("0.15 on closes", .15, True)):
    for seed in (11, 12, 13):
        L.load = lambda sym, a=(2750, seed, pl, tw): make(*a)
        c, x, *_ = S.study("NQ"); f = lambda d: f"{d['est']:+.3f} [{d['lo']:+.3f},{d['hi']:+.3f}]"
        print(f"{nm:15s} {seed} poc {f(c['NQ-poc'])} drift {f(c['NQ-poc']['vs_drift'])} twin {f(c['NQ-poc']['vs_twin'])} | value {f(c['NQ-value'])} | edge {f(c['NQ-edge'])} rate {c['NQ-edge']['rate']:.3f}")
