"""Amendment A1 (post-hoc, can only demote): are the shifted copies a neutral control?  Real levels and real history to 00:00 London,
then every minute of the session gets a coin-toss direction, so no level can matter. Draw 0 = the real session, same local zigzag."""
import sys; sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent)); from clusters import *
import pickle, warnings; warnings.filterwarnings('ignore')
N = 8
@njit(cache=True)
def zz(h, l, start, thr):
    """zigzag on one window; pivots at index >= start"""
    out = np.empty(400); m = 0; d = 0; hi = 0; lo = 0; e = 0; B = 0.0
    for t in range(1, len(h)):
        if d == 0:
            if h[t] > h[hi]: hi = t
            if l[t] < l[lo]: lo = t
            if lo < t and h[t] - l[lo] >= thr: d = 1; B = h[t]; e = t
            elif hi < t and h[hi] - l[t] >= thr: d = -1; B = l[t]; e = t
        elif d == 1:
            if h[t] > B: B = h[t]; e = t
            elif B - l[t] >= thr:
                if e >= start and m < 400: out[m] = B; m += 1
                d = -1; B = l[t]; e = t
        else:
            if l[t] < B: B = l[t]; e = t
            elif h[t] - B >= thr:
                if e >= start and m < 400: out[m] = B; m += 1
                d = 1; B = h[t]; e = t
    return out[:m].copy()
def job(sym):
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); a = load(sym); sig, _, _ = daily_state(a); h, l, o, c = (a[k] for k in 'hloc')
    idx = np.flatnonzero(a['lh'] < 22); dates, st, cnt = np.unique(a['ldate'][idx], return_index=True, return_counts=True)
    L = pd.read_csv(DATA/'levels'/f'{sym}.csv'); L = {k: g for k, g in L.groupby(['date', 'source'])}; rng = np.random.default_rng([SEED, INST.index(sym), 31])
    A = np.zeros((N + 1, 2, len(GROUPS), K + 1, 9)); P = np.zeros((N + 1, 2, len(GROUPS)))
    for D, s0, n in zip(dates, st, cnt):
        if pd.Timestamp(str(D)).dayofweek >= 5 or n < 600: continue
        i0 = idx[s0]; i1 = idx[s0 + n - 1] + 1; p0 = o[i0]; su = sig[i0]*p0; w0 = max(0, i0 - 1440)
        if not (su > 0) or i0 < 1: continue
        sh = rng.uniform(.15, .5, K)*rng.choice([-1., 1.], K)*su; pc = c[i0-1:i1-1]; r = np.log(c[i0:i1]/pc); lh_, ll_ = np.log(h[i0:i1]/pc), np.log(l[i0:i1]/pc); base = np.log(c[i0-1])
        for dr in range(N + 1):
            if dr == 0: H, W = h[w0:i1], l[w0:i1]
            else:
                s = rng.choice([-1., 1.], len(r)); x = np.cumsum(s*r); xp = np.r_[0., x[:-1]]
                H = np.r_[h[w0:i0], np.exp(base + xp + np.where(s > 0, lh_, -ll_))]; W = np.r_[l[w0:i0], np.exp(base + xp + np.where(s > 0, ll_, -lh_))]
            pv = zz(H, W, i0 - w0, 0.5*su)
            for si, src in enumerate(SRC):
                g = L.get((D, src))
                if g is None: continue
                pr, cf = g.price.to_numpy(), g.conf.to_numpy()
                for gi, (lo_, hi_) in enumerate(GROUPS.values()):
                    lev = np.ascontiguousarray(pr[(cf >= lo_) & (cf <= hi_)])
                    if len(lev): session_stats(H, W, i0 - w0, i1 - w0, p0, su, lev, sh, pv, True, A[dr, si, gi]); P[dr, si, gi] += len(pv)
    return A, P
if __name__ == '__main__':
    with ProcessPoolExecutor(5) as ex: R = list(ex.map(job, INST))
    A = sum(r[0] for r in R); res = {}
    for si, src in enumerate(SRC):
        for gi, g in enumerate(GROUPS):
            x = A[:, si, gi]; tr = x[:, 0, 0]/x[:, 1:, 0].mean(1); b = x[:, :, 4]/x[:, :, 3]; bg = b[:, 0] - b[:, 1:].mean(1)
            res[f'{src}|{g}'] = {'turn_real_local': tr[0], 'turn_null': tr[1:].mean(), 'turn_null_sd': tr[1:].std(ddof=1), 'bounce_real_local': bg[0], 'bounce_null': bg[1:].mean(), 'bounce_null_sd': bg[1:].std(ddof=1), 'draws': N}
            print(f'{src}|{g}', {k: round(float(v), 4) for k, v in res[f'{src}|{g}'].items()})
    json.dump(res, open(OUT/'cluster_null.json', 'w'), indent=1, default=float)
