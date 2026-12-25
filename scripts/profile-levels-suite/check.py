"""Mechanics checks, no real-level outcome is summarised: slow twin of the touch/race code, changed-future test, profile twin."""
import numpy as np, lib as X
s = X.load("GC", last="2017-06-30"); T = X.levels(s, np.random.default_rng(1)); e = X.events(s, np.random.default_rng(1), maxno=3)
H, L, C = s["H"], s["L"], s["C"]; M = X.M; bad = 0; n = 0
# first touches, slow
fast = {(int(r), int(d)): int(i) for r, d, i, no in zip(e.row, e.d, e.i, e.no)  if T[int(r), 0] in (0, 1) and no == 1}; slow = {}
for r, t in enumerate(T):
    if t[0] not in (0, 1): continue
    d = int(t[2])
    if not s["full"][d] or not np.isfinite(s["sig"][d]): continue
    dist = (t[4] - s["open"][d]) / s["sig"][d]
    if not .1 <= abs(dist) <= 2: continue
    for i in range(d * M + s["first"][d], (d + 1) * M):
        if (dist > 0 and H[i] >= t[4]) or (dist < 0 and L[i] <= t[4]): slow[(r, d)] = i; break
print("daily first touches", len(slow), "differences", len(set(slow.items()) ^ set(fast.items())))
# naked, slow
nk = e[e.type == 2]; fast = {(int(r)): int(i) for r, i in zip(nk.row, nk.i)}; slow = {}
for r, t in enumerate(T):
    if t[0] != 2: continue
    b = int(t[1]); a0 = (b + 1) * M; px = t[4]; up = s["O"][a0 + s["first"][b + 1]] < px
    seg = slice(a0, (int(t[3]) + 1) * M); h = (H[seg] >= px) if s["C"][(b + 2) * M - 1] < px else (L[seg] <= px)
    if not h.any(): continue
    i = a0 + int(h.argmax()); d = i // M
    # any crossing in either direction
    if d < b + 2 or not s["full"][d] or not np.isfinite(s["sig"][d]): continue
    if (L[a0:(b + 2) * M].min() <= px <= H[a0:(b + 2) * M].max()): continue
    o = s["open"][d]; dist = (px - o) / s["sig"][d]
    if (s["C"][(b + 2) * M - 1] < px) != (o < px) or not .1 <= abs(dist) <= 2: continue
    slow[r] = i
print("naked touches", len(slow), "differences", len(set(slow.items()) ^ set(fast.items())))
# race, slow
df = 0
for i, sd, px, d, v in list(zip(e.i, e.side, e.px, e.d, e.r25))[::7]:
    w = .25 * s["sig"][d]; r = .5; h, l = H[i:i + 1380] - px, px - L[i:i + 1380]
    th, bk = (h, l) if sd == 1 else (l, h); th = np.flatnonzero(th >= w); bk = np.flatnonzero(bk[1:] >= w) + 1
    a = th[0] if len(th) else 9e9; b = bk[0] if len(bk) else 9e9; r = .5 if a == b else float(b < a); df += r != v
print("race differences", df)
# changed future: scramble everything after session 400, levels and touches up to it must not move
s2 = {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in s.items() if k not in ("P", "W")}; q = 400 * M
for k in "OHLC": s2[k][q:] = s[k][q:] * 1.07
s2 = X.prepare(s2); print("levels changed before the cut", int((~np.isclose(s2["P"][:400], s["P"][:400], equal_nan=True)).sum()), "sigma", int((~np.isclose(s2["sig"][:401], s["sig"][:401], equal_nan=True)).sum()))
print("weekly", int((~np.isclose(s2["W"][:400], s["W"][:400], equal_nan=True)).sum()))
# profile twin
import importlib.util; p = importlib.util.spec_from_file_location("vm", X.ROOT / "scripts/value-migration-daily-nq-es/lib.py"); V = importlib.util.module_from_spec(p); p.loader.exec_module(V)
z = 0
for i in range(30, 400, 9):
    if np.isfinite(s["P"][i, 0]):
        k = slice(i * M, (i + 1) * M); m = s["V"][k] > 0; z += not np.allclose(V.profile(H[k][m], L[k][m], s["V"][k][m], X.ROW * s["sig"][i]), s["P"][i])
print("profile differences from the earlier study's code", z)
print("shifted-line touches per type", e.groupby("type").size().to_dict(), "sessions", s["n"], "full", int(s["full"].sum()))
