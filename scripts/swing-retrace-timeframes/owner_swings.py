"""Illustration only (prereg section 3): the owner's own 109 hand-drawn turning points. Drawn with hindsight on 8 days, so no pass mark.
For each run A, B, C of neighbouring points on one market (high/low/high or low/high/low): how much of A-B had been given back at C?"""
import sys; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0]); from lib import *; import json
M = {}
for b in json.load(open(ROOT/'analysis/output/swing-retrace-m1/owner_marks.json')):
    for k, v in b['marks'].items():
        a = k.split()
        if v == 'own': M.setdefault(a[1], []).append((int(a[4]), a[5], float(a[6])))
D = []; n = 0
for s, q in M.items():
    if len(q) <= 5: continue
    q = sorted(q); n += len(q)
    for (t0, k0, A), (t1, k1, B), (t2, k2, C) in zip(q, q[1:], q[2:]):
        if k0 == k2 != k1 and t2 - t0 < 3*86400: D.append((s, 100*abs(C - B)/abs(B - A)))
x = np.array([d for _, d in D]); inn = x[x < 100]; rng = np.random.default_rng(SEED)
near = lambda v, c, w: (np.abs(v[:, None] - c[None]).min(1) <= w).mean()
out = {'points': n, 'pullbacks': len(x), 'under_100': len(inn), 'depth_quartiles': np.quantile(inn, [.25, .5, .75]).round(1).tolist()}
for w in (1.5, 3.0):
    c = np.array([near(inn, FIBS + sh, w) for sh in rng.uniform(-6, 6, 4000)]); out[f'within_{w:g}'] = {'at_fibs': float(near(inn, FIBS, w)), 'same_fibs_shifted_mean': float(c.mean()), 'shifted_95pct': np.quantile(c, [.025, .975]).round(3).tolist()}
out['by_market'] = {s: len([1 for m, _ in D if m == s]) for s in M}; json.dump(out, open(OUT/'owner_swings.json', 'w'), indent=1); print(json.dumps(out, indent=1))
