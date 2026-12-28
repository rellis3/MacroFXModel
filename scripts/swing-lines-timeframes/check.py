"""Engine against a slow, separately written version, on coin-toss data only; plus a changed-future test."""
import sys; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0]); from lib import *
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
first = lambda v: int(np.argmax(v)) if v.any() else 10**9
def race(hi, lo):      # hi, lo in day moves past the line, from the minute after the touch; 1 = back first
    u, w = first(hi >= B), first(lo <= -B); return -1. if u == w == 10**9 else .5 if u == w else 0. if u < w else 1.
for sym in ('EURUSD', 'GOLD', 'NQ'):
    a0 = load(sym); a = snap(flipped(a0, 5), tick(a0)); sig = daily_state(a)[0]; bk = buckets(a['t']); h, l, o, t = a['h'], a['l'], a['o'], a['t']; rng = np.random.default_rng(1)
    for tf in TFS:
        cd = pd.DataFrame({'k': bk[tf], 'h': h, 'l': l, 'i': np.arange(len(h))}).groupby('k', sort=False).agg(h=('h', 'max'), l=('l', 'min'), i=('i', 'min')).reset_index(drop=True); CH, CL, CI = cd.h.to_numpy(), cd.l.to_numpy(), cd.i.to_numpy()
        cn = np.repeat(np.arange(len(cd)), np.diff(np.r_[CI, len(h)]))
        for kind in KINDS:
            R, S, (tc, bn, fl, ag, mx) = table(a, tf, kind, bk, sig); assert (R[:, 0] == CI[(R[:, 3] + 4).astype(int)]).all()
            # swings and lines, slowly, on the first 3000 candles that have a sigma
            z0 = int(R[0, 3]) - 1; hi, lo = CH[:z0 + 3000], CL[:z0 + 3000]; ps = {1: [], -1: []}; mine = []
            for i in range(3, len(hi) - 4):
                for s, E in ((1, hi), (-1, -lo)):
                    if E[i] > max(E[i-3:i].max(), E[i+1:i+4].max()):
                        sg = sig[CI[i+4]]*a['c'][CI[i+4]-1]
                        if sg > 0 and kind == 'sr': mine.append((CI[i+4], s, abs(E[i]), i, 0, 1 + sum(abs(E[p] - E[i]) <= TOL*sg for p in ps[s][-60:])))
                        if sg > 0 and kind == 'trend':
                            best = None
                            for p in ps[s][-10:]:
                                if E[i] >= E[p]: continue
                                m = (E[i] - E[p])/(i - p); j = np.arange(p + 1, i + 4); j = j[j != i]
                                if (E[j] > E[p] + m*(j - p)).any(): continue
                                c = 2 + sum(abs(E[y] - (E[p] + m*(y - p))) <= TOL*sg for y in ps[s] if y > p)
                                if best is None or c > best[0]: best = (c, p, m)      # oldest first: a tie keeps the older
                            if best: mine.append((CI[i+4], s, abs(E[i]), i, best[2]*s, best[0]))
                        ps[s].append(i)
            mine = np.array(mine, float); k = len(mine); assert k > 100 and np.allclose(mine, R[:k, :6], atol=1e-9), (sym, tf, kind, k)
            n = 0
            for q in rng.choice(len(R) - 1, 150, replace=False):
                s0 = int(R[q, 0]); s = R[q, 1]; e = min(int(np.searchsorted(t, t[s0] + LIFE[tf]*86400)), len(h)); e2 = min(e + 40000, len(h)); sl = slice(s0, e2); ln = R[q, 2] + R[q, 4]*(cn[sl] - R[q, 3])
                far, nr, op = (h[sl], l[sl], o[s0]) if s > 0 else (l[sl], h[sl], o[s0]); L_ = e - s0
                for z in range(5):
                    V = ln + s*OFF[z]*S[q]; up = (far - V)*s/S[q]; dn = (nr - V)*s/S[q]
                    if (op - V[0])*s/S[q] > -NEAR + 1e-12: assert tc[q, z] == -1; continue
                    j = first(up[:L_] >= 0)
                    if j == 10**9: assert tc[q, z] == 0; continue
                    assert tc[q, z] == 1 and ag[q, z] == j; fu = (far - V[j])*s/S[q]; fd = (nr - V[j])*s/S[q]
                    r = 0. if fu[j] >= B else race(fu[j+1:], fd[j+1:]); assert bn[q, z] == r, (sym, tf, kind, q, z, bn[q, z], r); f = -1.
                    if r == 0:
                        k0 = j if fu[j] >= B else j + 1 + first(fu[j+1:] >= B); g = first(up[k0:L_] >= BRK)
                        if g < 10**9:
                            g += k0; y = first(dn[g+1:L_] <= 0)
                            if y < 10**9:
                                y += g + 1; fu = (far - V[y])*s/S[q]; fd = (nr - V[y])*s/S[q]
                                f = 0. if fd[y] <= -B else {-1.: -1., .5: .5, 0.: 1., 1.: 0.}[race(fu[y+1:], fd[y+1:])]
                    assert fl[q, z] == f, (sym, tf, kind, q, z, fl[q, z], f); n += 1
                up = (far - ln)*s/S[q]; dn = (nr - ln)*s/S[q]
                if (op - ln[0])*s/S[q] > -G1: assert np.isnan(mx[q]); continue
                run = np.r_[-1e9, np.maximum.accumulate(up[:L_])[:-1]]; y = first((run >= -G1) & (dn[:L_] <= run - REV)); assert np.isnan(mx[q]) if y == 10**9 else mx[q] == run[y]
            cut = int(CI[len(CI)//2]); b = {k: v.copy() for k, v in a.items()}; f_ = 1 + .01*np.sin(np.arange(len(h) - cut)/50.)
            for k_ in 'ohlc': b[k_][cut:] *= f_
            R2 = build(b, tf, kind, bk, daily_state(b)[0])[0]; g = lambda x: x[x[:, 0] <= cut]; assert np.array_equal(g(R), g(R2)) and len(R) != len(R2)
            print(sym, tf, kind, 'lines', len(R), 'drawn by hand', k, 'followed', n, 'turns', int(np.isfinite(mx).sum()), flush=True)
print('all checks pass')
