"""Engine checks on coin-toss data only: swings and episodes against a slow, separately written version; a changed future changes nothing known earlier."""
import sys, time; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0]); from lib import *
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
for sym in ('EURUSD', 'GOLD', 'NQ'):
    a0 = load(sym); g = tick(a0); a = snap(flipped(a0, 3), g); t = a['t']; h, l = a['h'], a['l']; bk = buckets(t); assert (h >= l).all()
    for tf in TFS:
        t0 = time.time(); C = candles(h, l, bk[tf]); L = legs(*C, STRENGTH); ev, fr = follow(h, l, L, LEVS); dt = time.time() - t0
        N = 60000 if tf < 60 else 400000; ix = pd.to_datetime(t[:N], unit='s', utc=True).tz_convert('America/New_York')
        key = (ix.tz_localize(None) + pd.Timedelta(hours=7)).floor('4h') if tf == 240 else ix.tz_convert('UTC').floor(f'{tf}min')
        q = pd.DataFrame({'k': key, 'h': h[:N], 'l': l[:N], 'i': np.arange(N)}).groupby('k', sort=False); B = pd.DataFrame({'h': q.h.max(), 'l': q.l.min(), 'i0': q.i.min(), 'ih': q.h.idxmax(), 'il': q.l.idxmin()}).reset_index(drop=True)
        ph = [k for k in range(3, len(B)-5) if B.h[k] > max(B.h[k-3:k].max(), B.h[k+1:k+4].max())]; pl = [k for k in range(3, len(B)-5) if B.l[k] < min(B.l[k-3:k].min(), B.l[k+1:k+4].min())]
        ps = sorted([(k, B.ih[k], 1, B.h[k]) for k in ph] + [(k, B.il[k], -1, B.l[k]) for k in pl]); seq = []; mine = []
        for k, i, s, p in ps:
            if seq and seq[-1][1] == s:
                if (p - seq[-1][2])*s <= 0: continue
                seq[-1] = (i, s, p)
            else: seq.append((i, s, p))
            if len(seq) > 1 and (seq[-1][2] - seq[-2][2])*s > 0: mine.append((B.i0[k+4], seq[-2][0], i, seq[-2][2], p, s))
        mine = np.array(mine, float); assert len(mine) > 50 and np.allclose(mine, L[:len(mine)]), (sym, tf); n = 0
        assert (L[:, 0] > L[:, 2]).all()
        for j in np.linspace(0, len(mine)-1, min(len(mine), 400)).astype(int):
            s, ia, ib, A, Bp, d = mine[j]; s, ib = int(s), int(ib); Lp = (Bp-A)*d; z0 = ib; adv = (l if d > 0 else h)[z0:s+300000]; fav = (h if d > 0 else l)[z0:s+300000]; dd = (Bp-adv)*d/Lp*100; ss = (Bp-fav)*d/Lp*100; s -= z0; ib = 0
            d0 = max(dd[ib:s].max(), 0); assert abs(d0 - ev[j, 0]) < 1e-9
            if d0 > 100 or ss[ib:s].min() < 0: assert ev[j, 2] == -2; continue
            u = np.flatnonzero(ss[s:s+300000] < 0); w = np.flatnonzero(dd[s:s+300000] > 100); u = u[0] if len(u) else 10**9; w = w[0] if len(w) else 10**9
            if u == w == 10**9: continue
            r = 2 if u == w else 1 if u < w else 0; assert ev[j, 2] == r
            if r == 1: assert abs(max(d0, dd[s:s+u].max() if u else 0) - ev[j, 1]) < 1e-9
            for z in range(30):
                x = LEVS[z]; e = -1.0
                if x > d0:
                    tc = np.flatnonzero(dd[s:s+min(u, w+1)] >= x)
                    if len(tc):
                        c = tc[0]+s
                        if dd[c] >= x+10: e = 0.0
                        else:
                            b1 = np.flatnonzero(ss[c+1:c+300000] <= x-10); b2 = np.flatnonzero(dd[c+1:c+300000] >= x+10); b1 = b1[0] if len(b1) else 10**9; b2 = b2[0] if len(b2) else 10**9
                            e = -1.0 if b1 == b2 == 10**9 else .5 if b1 == b2 else 1.0 if b1 < b2 else 0.0
                assert fr[j, z] == e, (sym, tf, j, z, fr[j, z], e)
            n += 1
        cut = int(C[0][len(C[0])//2]); h2, l2 = h.copy(), l.copy(); sh = 1 + .01*np.sin(np.arange(len(h)-cut)/50.); h2[cut:] *= sh; l2[cut:] *= sh
        L2 = legs(*candles(h2, l2, bk[tf]), STRENGTH); f = lambda x: x[x[:, 0] <= cut]; assert np.array_equal(f(L), f(L2)) and not np.array_equal(L, L2)
        print(sym, tf, 'legs', len(L), 'checked', len(mine), 'episodes', n, f'{dt:.1f}s', flush=True)
print('all checks pass')
