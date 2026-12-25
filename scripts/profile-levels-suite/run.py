"""The registered run. Gate, grid, magnet, follow-on tables, held-out markets."""
import json, datetime, subprocess, numpy as np, pandas as pd, psutil, lib as X
from math import erf, sqrt
from score import read, cuts_of, tag, cell, cell80, Y, B, K, CUTMON
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
rng = np.random.default_rng(X.SEED); PW = json.load(open(X.OUT / "power.json"))
BARS = {"reject": [.03, .03, .03, .05, .04], "size": [.06, .06, .06, .105, .07], "drift": [.06, .06, .06, .09, .06]}
pv = lambda z: 1 - erf(abs(z) / sqrt(2))


def prep(syms, cuts=None):
    R, S, G = read("real", syms), read("shift", syms), read("trans", syms); c = cuts or cuts_of(R[R.no == 1])
    return tag(R, c), tag(S, c), tag(G[G.no == 1].copy(), c), c


def holm(p):
    o = np.argsort(p); a = np.zeros(len(p)); m = 0
    for r, i in enumerate(o): m = max(m, p[i] * (len(p) - r)); a[i] = min(m, 1)
    return a


def bh(p, q=.10):
    p = np.asarray(p); o = np.argsort(p); k = np.flatnonzero(p[o] <= q * np.arange(1, len(p) + 1) / len(p)); s = np.zeros(len(p), bool)
    if len(k): s[o[:k[-1] + 1]] = True
    return s


def slices(e, sp):
    """name -> mask. Every split uses only what is known at the touch."""
    h = e.hour.to_numpy(); o = {f"market {x}": (e.sym == x).to_numpy() for x in X.MAIN}
    for a, b, n in ((0, 1, "NY 18-19"), (1, 7, "NY 19-01"), (7, 14, "NY 01-08"), (14, 18, "NY 08-12"), (18, 23, "NY 12-17")): o["time " + n] = (h >= a) & (h < b)
    for i, n in enumerate(("Mon", "Tue", "Wed", "Thu", "Fri")): o["day " + n] = (e.day.dt.dayofweek == i).to_numpy()
    v = e.volr.to_numpy(); o.update({"vol low": v < .8, "vol normal": (v >= .8) & (v <= 1.2), "vol high": v > 1.2})
    t = e.trend.to_numpy(); o.update({"approach against trend": t < -.5, "approach no trend": abs(t) <= .5, "approach with trend": t > .5})
    q = e.speed.to_numpy(); o.update({"speed slow": q < sp[0], "speed middle": (q >= sp[0]) & (q <= sp[1]), "speed fast": q > sp[1]})
    i = e.inside.to_numpy(bool); o.update({"open inside value": i, "open outside value": ~i & e.hasval.to_numpy(bool), "hit from below": e.side.to_numpy() == 1, "hit from above": e.side.to_numpy() == -1})
    a, ty = e.age.to_numpy(), e.type.to_numpy(); o.update({"age 2-5": (ty == 2) & (a <= 5), "age 6-20": (ty == 2) & (a > 5) & (a <= 20), "age 21-60": (ty == 2) & (a > 20)})
    g, s = e.edge.to_numpy(), e.side.to_numpy(); o.update({"VAH from inside": (g == 1) & (s == 1), "VAH from outside": (g == 1) & (s == -1), "VAL from inside": (g == -1) & (s == -1), "VAL from outside": (g == -1) & (s == 1)})
    return o


def grid(R, S, sp, names=None):
    rows = []; f = R.no.to_numpy() == 1; fs = S.no.to_numpy() == 1; a, b = slices(R, sp), slices(S, sp)
    a = {k: v & f for k, v in a.items()}; b = {k: v & fs for k, v in b.items()}
    for n, lo, hi in (("touch 1", 1, 1), ("touch 2", 2, 2), ("touch 3+", 3, 9)): a[n] = ((R.no >= lo) & (R.no <= hi)).to_numpy(); b[n] = ((S.no >= lo) & (S.no <= hi)).to_numpy()
    tr, ts = R.type.to_numpy(), S.type.to_numpy()
    for t, ty in enumerate(X.TYPES):
        for n in a:
            if names is not None and (ty, n) not in names: continue
            r, p = R[a[n] & (tr == t)], S[b[n] & (ts == t)]
            if len(r) < 100: continue
            for h, c in Y.items():
                o = cell(r, p, c, rng, h == "size")
                if not o: continue
                z = [cell(r[k(r.mon)], p[k(p.mon)], c, None, h == "size") for k in (lambda m: m < CUTMON, lambda m: m >= CUTMON)]
                z = [x["est"] if x else np.nan for x in z]; rows.append(dict(type=ty, slice=n, outcome=h, **o, p=pv(o["est"] / o["se"]), h1=z[0], h2=z[1]))
    g = pd.DataFrame(rows); g["bh"] = bh(g.p) & (np.sign(g.h1) == np.sign(g.h2)); return g


if __name__ == "__main__":
    R, S, G, cuts = prep(X.MAIN); hR, hS, _, _ = prep(X.HELD, cuts); one = lambda e: e[e.no == 1]
    r1, s1, hr, hs = one(R), one(S), one(hR), one(hS); C = []
    for t, ty in enumerate(X.TYPES):
        for h, c in Y.items():
            ra = h == "size"; r, s, g = r1[r1.type == t], s1[s1.type == t], G[G.type == t]; o = cell(r, s, c, rng, ra)
            dr = np.array([cell(s[s.draw == k], s[s.draw != k], c, None, ra)["est"] for k in range(K)]); sd = max(o["se"], dr.std())
            o.update(name=f"{ty}|{h}", bar=BARS[h][t], sd=sd, mde=3.8 * sd, p=pv(o["est"] / sd), beats=float((abs(o["est"]) > abs(dr)).mean()))
            o["h1"], o["h2"] = (cell(r[f(r.mon)], s[f(s.mon)], c, None, ra)["est"] for f in (lambda m: m < CUTMON, lambda m: m >= CUTMON))
            o["second"] = cell(r, g, c, None, ra)["est"] if ty != "nPOC" else None
            x = cell(hr[hr.type == t], hs[hs.type == t], c, rng, ra); o["held"], o["held_lo"], o["held_hi"], o["held_n"] = x["est"], x["lo"], x["hi"], x["n"]
            o["by_market"] = {m: cell(q, s[s.sym == m], c, rng, ra) for m, q in r.groupby("sym")}; C.append(o)
    Q, QS = read("80_real", X.MAIN), read("80_shift", X.MAIN); o = cell80(Q, QS, rng); dr = np.array([cell80(QS[QS.draw == k], QS[QS.draw != k])["est"] for k in range(K)]); sd = max(o["se"], dr.std())
    o.update(name="eighty", bar=.05, sd=sd, mde=3.8 * sd, p=pv(o["est"] / sd), beats=float((abs(o["est"]) > abs(dr)).mean()), second=None)
    o["h1"], o["h2"] = (cell80(Q[f(Q.mon)], QS[f(QS.mon)])["est"] for f in (lambda m: m < CUTMON, lambda m: m >= CUTMON))
    x = cell80(read("80_real", X.HELD), read("80_shift", X.HELD), rng); o["held"], o["held_lo"], o["held_hi"], o["held_n"] = x["est"], x["lo"], x["hi"], x["n"]
    o["by_market"] = {m: cell80(q, QS[QS.sym == m], rng) for m, q in Q.groupby("sym")}; C.append(o)
    hp = holm(np.array([c["p"] for c in C]))
    for c, h in zip(C, hp):
        s = np.sign(c["est"]); c["holm"] = float(h)
        c["gates"] = dict(holm=bool(h < .05), bar=bool(abs(c["est"]) >= c["bar"]), draws=c["beats"] >= .95, halves=bool(np.sign(c["h1"]) == s == np.sign(c["h2"])), second=c["second"] is None or bool(np.sign(c["second"]) == s), held=bool(np.sign(c["held"]) == s))
        inside = abs(c["lo"]) < c["bar"] and abs(c["hi"]) < c["bar"]
        c["verdict"] = "validated" if all(c["gates"].values()) else "null" if inside and c["mde"] <= c["bar"] else "underpowered"
        print(f"{c['name']:14s} n {c['n']:6d} real {c['real']:+.4f} made-up {c['placebo']:+.4f} diff {c['est']:+.4f} [{c['lo']:+.4f},{c['hi']:+.4f}] MDE {c['mde']:.4f} bar {c['bar']} holm {h:.3f} beats {c['beats']:.2f} halves {c['h1']:+.3f}/{c['h2']:+.3f} second {c['second'] if c['second'] is None else round(c['second'],4)} held {c['held']:+.4f} [{c['held_lo']:+.3f},{c['held_hi']:+.3f}] -> {c['verdict']}", flush=True)
    # planted signal
    hit = []
    for k in range(20):
        e = s1[(s1.draw == k) & (s1.type == 0)].copy(); l = np.flatnonzero(e.r25 == 0); v = e.r25.to_numpy().copy(); v[rng.choice(l, int(.06 * len(l)), replace=False)] = 1; e["r25"] = v
        o = cell(e, s1[(s1.draw != k) & (s1.type == 0)], "r25", rng); hit.append((o["est"], pv(o["est"] / o["se"])))
    plant = dict(mean=float(np.mean([x[0] for x in hit])), found=float(np.mean([x[1] < .05 for x in hit]))); print("planted", plant)
    # follow-on table
    F = []
    for t, ty in enumerate(X.TYPES):
        r, s = r1[r1.type == t], s1[s1.type == t]
        for c in X.COLS + ["eod"]: F.append(dict(type=ty, col=c, **cell(r, s, c, rng)))
        for h in range(23):
            o = cell(r[r.hour == h], s[s.hour == h], "r25", rng); F.append(dict(type=ty, col=f"r25_hour{h}", **o)) if o else None
        for y in range(2015, 2027):
            o = cell(r[r.day.dt.year == y], s[s.day.dt.year == y], "r25", rng); F.append(dict(type=ty, col=f"r25_{y}", **o)) if o else None
    F = pd.DataFrame(F); F.to_csv(X.OUT / "follow_on.csv", index=False)
    # grid
    sp = np.quantile(r1.speed, [1 / 3, 2 / 3]); g = grid(R, S, sp); g.to_csv(X.OUT / "grid.csv", index=False)
    null = []
    for k in range(20): x = grid(S[S.draw == k], S[S.draw != k], sp); null.append((int(x.bh.sum()), int((x.p < .05).sum()))); print("draw", k, null[-1], flush=True)
    L = g[g.bh]; lead = []
    if len(L):
        hg = grid(hR, hS, sp, set(zip(L.type, L.slice)))
        for q in L.itertuples():
            m = hg[(hg.type == q.type) & (hg.slice == q.slice) & (hg.outcome == q.outcome)]
            lead.append(dict(type=q.type, slice=q.slice, outcome=q.outcome, n=q.n, est=q.est, lo=q.lo, hi=q.hi, p=q.p, held=None if m.empty else float(m.est.iloc[0]), held_lo=None if m.empty else float(m.lo.iloc[0]), held_hi=None if m.empty else float(m.hi.iloc[0])))
    for l in lead: print(l)
    print("grid cells", len(g), "BH", int(g.bh.sum()), "p<.05", int((g.p < .05).sum()), "made-up BH / p<.05 mean", np.mean(null, 0), "max", np.max(null, 0))
    json.dump(dict(id="profile-levels-suite", ranAt=datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), seed=X.SEED, B=B, prereg="forge/PROFILE_LEVELS_SUITE_PREREG.md", preregCommit="bd1d92e67", branch="main",
                   cells=C, planted=plant, grid=dict(cells=len(g), bh=int(g.bh.sum()), p05=int((g.p < .05).sum()), madeup=null), leads=lead), open(X.OUT / "results.json", "w"), indent=1, default=float)
