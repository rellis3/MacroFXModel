"""Checks on made-up sessions with known answers. python scripts/vwap-pullback-nq-es/test_lib.py"""
import sys
from pathlib import Path
import numpy as np, pandas as pd
sys.path.insert(0, str(Path(__file__).parent))
import lib as L

def make(n=400, seed=1, bounce=0.0):
    r = np.random.default_rng(seed); C = 5000 + np.cumsum(r.normal(0, 1, (n, L.END)), 1)
    s = lambda C: dict(sym="NQ", days=pd.bdate_range("2016-01-04", periods=n), C=C, O=np.c_[C[:, :1], C[:, :-1]], V=np.full(C.shape, 10.0), info={})
    d = s(C); d["H"] = np.maximum(d["O"], C) + .2; d["L"] = np.minimum(d["O"], C) - .2; L.prepare(d)
    if bounce:                                        # plant a drift in the trend direction in the hour after the touch
        j = L.first_touch(d)
        for i in np.flatnonzero(d["ok"] & d["trend"] & (j > 0)):
            C[i, j[i] + 1:] += d["side"][i] * bounce * np.minimum(np.arange(1, L.END - j[i]), 60) / 60
        d = s(C); d["H"] = np.maximum(d["O"], C) + .2; d["L"] = np.minimum(d["O"], C) - .2; L.prepare(d)
    return d

s = make(); j = L.first_touch(s)
# 1 VWAP by hand
i, m = 200, 700; P = (s["H"][i] + s["L"][i] + s["C"][i]) / 3
assert abs(s["vwap"][i, m] - P[:m + 1].mean()) < 1e-6 and abs(s["band"][i, m] - P[:m + 1].std()) < 1e-6
# 2 the touch by hand, slow loop
for i in range(130, 400):
    if j[i] == -2 or not s["ok"][i]: continue
    k = next((q for q in range(L.OPEN, L.LAST_TOUCH) if (s["L"][i, q] <= s["vwap"][i, q - 1] if s["side"][i] > 0 else s["H"][i, q] >= s["vwap"][i, q - 1])), -1)
    assert k == j[i], (i, k, j[i])
# 3 no lookahead: scrambling everything after the touch minute changes neither the state nor the touch
q = {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in s.items()}; r = np.random.default_rng(9); i = int(np.flatnonzero(s["ok"] & s["trend"] & (j > 0))[5])
for k in "OHLC": q[k][i, j[i] + 1:] = r.normal(9000, 50, L.END - j[i] - 1)
L.prepare(q); assert L.first_touch(q)[i] == j[i] and q["trend"][i] == s["trend"][i] and q["sig"][i] == s["sig"][i]
# 4 random walk pays about nothing; a planted 6-point bounce comes back
f = lambda s: (lambda j, k: np.mean([L.outcome(s, i, j[i] + 1, s["side"][i], 60) for i in np.flatnonzero(k)]))(L.first_touch(s), s["ok"] & s["trend"] & (L.first_touch(s) > 0))
a = np.array([f(make(1500, x)) for x in range(4)]); b = np.array([f(make(1500, x, 6.0)) for x in range(4)])
print("random walk", a.round(2), "planted 6", b.round(2)); assert abs(a.mean()) < 0.6 and abs(b.mean() - a.mean() - 6) < 0.8
print("ok")
