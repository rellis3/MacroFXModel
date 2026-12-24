"""Engine checks, synthetic and coin-toss data only: a hand case, agreement with a brute-force version, no lookahead."""
import sys, time; sys.path.insert(0, __file__.rsplit('\\', 1)[0].rsplit('/', 1)[0]); from lib import *
def bars(mid, w):  # candles around a path: open = previous close
    c = mid; o = np.r_[c[0], c[:-1]]; return o, np.maximum(o, c) + w, np.minimum(o, c) - w, c
# hand case: flat wicks (w=0), sigma so that threshold = 2 price units
p = np.array([100, 101, 102, 103, 104, 105, 104, 103.5, 103, 104, 105.5, 105, 102, 99., 98.]); o, h, l, c = bars(p, 0.0); s = np.full(len(p), 2/100.)
ev, fr, dc, nt, pi, pp, pk, over = episodes(o, h, l, c, s/ c*100*0+ 2/c[0], 1.0, LEVS, DEC, 0.0, 1000)
a = ev[ev[:, 0] == 5][0]; assert a[1] == 1 and abs(a[4] - 40) < 1e-9 and a[5] == 1 and a[6] == 10, a          # 100->105, back to 103 = 40%, new high
rng = np.random.default_rng(3); n = 40000; x = np.cumsum(rng.normal(size=n))*0.02 + 100; o, h, l, c = bars(x, np.abs(rng.normal(size=n))*0.01); sg = np.full(n, 0.004)
ev, fr, dc, nt, pi, pp, pk, over = episodes(o, h, l, c, sg, 1.0, LEVS, DEC, 0.0, 200000); chk = 0
for e, f, dcr in zip(ev, fr, dc):
    t, d, A, B, Lp = int(e[0]), e[1], e[7], e[8], e[9]; aidx = t - int(e[3])
    assert abs((B - A)*d - Lp) < 1e-9 and (B == (h[t] if d > 0 else l[t])) and (A == (l[aidx] if d > 0 else h[aidx]))
    seg_f = (h if d > 0 else l)[aidx:t+1]*d; seg_a = (l if d > 0 else h)[aidx:t+1]*d; assert seg_f.max() <= B*d + 1e-12 and seg_a.min() >= A*d - 1e-12   # A, B are the leg's extremes
    adv = (l if d > 0 else h)[t+1:]; fav = (h if d > 0 else l)[t+1:]; dep = (B - adv)*d/Lp*100; shl = (B - fav)*d/Lp*100
    u = np.flatnonzero(shl < 0); w = np.flatnonzero(dep > 100); u = u[0] if len(u) else 10**9; w = w[0] if len(w) else 10**9
    r = -1 if u == w == 10**9 else 2 if u == w else 1 if u < w else 0; assert r == e[5], (r, e[5])
    if r == 1: assert abs((dep[:u].max() if u else 0.0) - e[4]) < 1e-9
    k = 3*5 + 2; x_ = LEVS[k]; lim = min(u, w + 1) if r >= 0 else len(dep); tch = np.flatnonzero(dep[:lim] >= x_); tch = tch[tch != u] if len(tch) else tch
    if len(tch):
        j = tch[0]
        if dep[j] >= x_ + 10: exp = 0.0
        else:
            bk = np.flatnonzero(shl[j+1:] <= x_ - 10); dp = np.flatnonzero(dep[j+1:] >= x_ + 10); bk = bk[0] if len(bk) else 10**9; dp = dp[0] if len(dp) else 10**9
            exp = -1.0 if bk == dp == 10**9 else 0.5 if bk == dp else 1.0 if bk < dp else 0.0
        assert f[k] == exp, (f[k], exp)
    else: assert f[k] == -1
    chk += 1
x2 = x.copy(); x2[30000:] = np.cumsum(rng.normal(size=10000))*0.02 + x[29999]; o2, h2, l2, c2 = bars(x2, np.abs(np.r_[np.zeros(1), rng.normal(size=n-1)])*0.01); h2[:30000] = h[:30000]; l2[:30000] = l[:30000]; o2[:30000] = o[:30000]
e2 = episodes(o2, h2, l2, c2, sg, 1.0, LEVS, DEC, 0.0, 200000)[0]; f_ = lambda e: e[(e[:, 6] < 29990) & (e[:, 5] >= 0) & (e[:, 0] < 29990)][:, :7]
assert np.array_equal(f_(ev), f_(e2)); print('engine checks pass;', chk, 'episodes brute-forced; pivots', len(pi))
if len(sys.argv) > 1:
    a = load('EURUSD'); sig, vr, tr = daily_state(a); did = a['dayid']; k = 1500; i = np.flatnonzero(did == k)[0]
    last = np.r_[np.flatnonzero(np.diff(did)), len(did)-1]; n_ = np.bincount(did); ok = (n_ >= 60) & (a['daydow'][last] < 5); cl = np.log(a['c'][last])[ok & (np.arange(len(n_)) < k)]
    assert np.isclose(sig[i], np.diff(cl)[-20:].std(ddof=1)), (sig[i], np.diff(cl)[-20:].std(ddof=1)); print('sigma uses the 20 days before the bar: ok')
    b = flipped(a, 0); assert (b['h'] >= np.maximum(b['o'], b['c']) - 1e-12).all() and (b['l'] <= np.minimum(b['o'], b['c']) + 1e-12).all() and np.allclose(np.log(b['h']/b['l']), np.log(a['h']/a['l']))
    t0 = time.time(); E, fr, D = run('EURUSD', 0.5, draw=0); print('coin-toss EURUSD 0.5 sigma: episodes kept', len(E), 'of', E.attrs['ntot'], 'rows', len(D), round(time.time()-t0, 1), 's')
    ok = E.res.isin([0, 1]); O, X = turn_ratio(E.maxd[ok].to_numpy()); g, lv = bounce_gap(fr)
    print(' res counts', E.res.value_counts().to_dict(), 'turn ratio', (O.sum()/X.sum()).round(3), 'bounce lvl', lv.round(3), 'resume-(1-d)', (D.y - (1 - D.dep/100)).mean().round(4), 'half-credit share', float((fr == 0.5).mean()/(fr >= 0).mean()))
if len(sys.argv) > 2:        # planted state effect on coin-toss data, exact Q3 pipeline (8 markets is enough to read the size)
    Ds = {th: [] for th in (0.5, 2.0)}
    for s_ in ['EURUSD', 'GBPJPY', 'AUDNZD', 'USDCAD', 'GOLD', 'NQ', 'DE30', 'EURCHF']:
        a = flipped(load(s_), 0)
        for th in Ds: Ds[th].append(run(s_, th, a=a)[2])
    for th, v in Ds.items():
        D = finite(pd.concat(v, ignore_index=True)); q = np.clip(1 - D.dep/100, .005, .995); z = np.clip((D.mom - D.mom.mean())/D.mom.std(), -3, 3); r = np.random.default_rng(SEED)
        for k in (.1, .2, .4):
            pr = 1/(1 + np.exp(-(np.log(q/(1 - q)) - k*z))); T, _ = skill(D.assign(y=(r.random(len(D)) < pr).astype(float)))
            print(f'theta {th} planted {k} logit per sd (about {25*k:.1f} points at even odds): skill {1 - T.b2.mean()/T.b1.mean():+.4f}  rows scored {len(T)}')
