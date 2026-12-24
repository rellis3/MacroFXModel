"""swing-retrace-m1: the study's own swings and fib pulls, exported for swing-pulls.html so they can be checked by eye.
1) check_all(): written apart from lib.episodes, goes back to the 1-minute bars and re-checks EVERY pull and swing point in the study.
2) export(): two stretches per market and swing size (the newest, and one drawn at random by seed), with every pull inside them, good or bad.
Read only on the study: no statistic is recomputed and no verdict depends on this file.   python pulls.py [SYM ...]"""
import sys, json; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0]); from lib import *
import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
DST = OUT/'pulls'
NEST = {0.5: (.25, .35, .5, 1, 2, 4), 1.0: (.35, .5, 1, 2, 4), 2.0: (.5, 1, 2, 4), 4.0: (1, 2, 4)}      # the swing sizes marked together on each chart (corrected function)
VIEW = {0.5: (1, 1), 1.0: (5, 5), 2.0: (15, 16), 4.0: (60, 75)}      # swing size -> (minutes per candle drawn, trading days in a stretch)

@njit(cache=True)
def check_pulls(h, l, a, b, e, d, A, B, mx, res):
    """fails[0] start is not the leg's extreme, [1] end is not the leg's extreme, [2] price passed an end before the pull closed,
    [3] the closing minute does not pass the end it is credited with, [4] deepest point differs."""
    f = np.zeros(5, np.int64); amb = 0; miss = 0; deep = np.zeros(len(a), np.int64); n = len(h)
    for k in range(len(a)):
        up = d[k] > 0; lo = 1e18; hi = -1e18
        for j in range(a[k], b[k] + 1): lo = min(lo, l[j]); hi = max(hi, h[j])
        if (lo if up else hi) != A[k]: f[0] += 1
        if (hi if up else lo) != B[k]: f[1] += 1
        if lo != (A[k] if up else B[k]) or hi != (B[k] if up else A[k]):      # is the missed point inside the start or end minute itself?
            s0, s1 = a[k], b[k]; okl = lo == min(A[k], B[k]) or l[s0] == lo or l[s1] == lo; okh = hi == max(A[k], B[k]) or h[s0] == hi or h[s1] == hi
            if okl and okh: amb += 1
            else: miss += 1
        L = abs(B[k] - A[k]); w = 0.0; deep[k] = b[k]; stop = e[k] if res[k] >= 0 else n
        for j in range(b[k] + 1, stop):
            if h[j] > max(A[k], B[k]) or l[j] < min(A[k], B[k]): f[2] += 1; break
            x = (B[k] - l[j] if up else h[j] - B[k])/L*100
            if x > w: w = x; deep[k] = j
        if res[k] >= 0:
            j = e[k]; pb = h[j] > B[k] if up else l[j] < B[k]; pa = l[j] < A[k] if up else h[j] > A[k]
            if (res[k] == 1 and (not pb or pa)) or (res[k] == 0 and (not pa or pb)) or (res[k] == 2 and not (pa and pb)): f[3] += 1
            if res[k] == 0: w = 100.0; deep[k] = j
        if abs(w - mx[k]) > 1e-6: f[4] += 1
    return f, deep, amb, miss

@njit(cache=True)
def check_swings(h, l, pi, pp, pk):
    """A swing high must be the highest high between the swing lows either side of it (and the mirror)."""
    bad = 0
    for q in range(1, len(pi) - 1):
        if pk[q] == pk[q-1]: bad += 1; continue
        x = -1e18 if pk[q] > 0 else 1e18
        for j in range(pi[q-1] + 1, pi[q+1]): x = max(x, h[j]) if pk[q] > 0 else min(x, l[j])
        if x != pp[q]: bad += 1
    return bad

def fault(h, l, wall, s, b, d, A, B, dec):
    """[0] sound; [1, when, price, 'start'|'end'] the true extreme was missed (threshold moved overnight); [2, ...] it is inside the start or end minute itself,
    where the order of the high and the low cannot be known."""
    H, L = h[s:b+1], l[s:b+1]; hi, lo = int(np.argmax(H)), int(np.argmin(L)); e, st = ((hi, H[hi]), (lo, L[lo])) if d > 0 else ((lo, L[lo]), (hi, H[hi]))
    for (j, x), ref, w in ((e, B, 'end'), (st, A, 'start')):
        if x != ref: return [2 if j in (0, b - s) else 1, int(wall[s + j]), round(float(x), dec + 1), w]
    return [0, 0, 0, '']

def one(sym):
    a = load(sym); state = daily_state(a); sig = state[0]; n = len(a['t']); out = []
    o, h, l, c = a['o'], a['h'], a['l'], a['c']
    wall = pd.to_datetime(a['t'], unit='s', utc=True).tz_convert('Europe/London').tz_localize(None).to_numpy().astype('datetime64[s]').astype(np.int64)   # London clock
    dec = 3 if 'JPY' in sym else 5 if sym in FX else 2 if sym == 'GOLD' else 1; k10 = 10**dec
    piv = {}
    for z in (.25, .35, .5, 1, 2, 4):
        q = episodes(o, h, l, c, sig, float(z), LEVS, DEC, 101.0, 200000, True); assert not q[7]; piv[z] = {(int(i), int(k)): float(x) for i, x, k in zip(q[4], q[5], q[6])}; del q
    for ti, th in enumerate(THETAS):
        cap = 400000
        while True:
            ev, fr, dc, ntot, pi, pp, pk, over = episodes(o, h, l, c, sig, th, LEVS, DEC, MIND, cap)
            if not over: break
            cap *= 3
        del fr, dc
        b = ev[:, 0].astype(np.int64); st = b - ev[:, 3].astype(np.int64); en = ev[:, 6].astype(np.int64); res = ev[:, 5].astype(np.int64); d = ev[:, 1]; A = ev[:, 7]; B = ev[:, 8]; mx = ev[:, 4]
        f, deep, amb, miss = check_pulls(h, l, st, b, en, d, A, B, mx, res)
        thr = th*sig[b]*c[b-1]; small = int((np.abs(B - A) < thr*0.999 - 1e-12).sum()); badsw = int(check_swings(h, l, pi, pp, pk))
        out.append([sym, th, len(b), ntot, *map(int, f), small, len(pi), badsw, amb, miss])
        mins, days = VIEW[th]; W = days*1440; rng = np.random.default_rng([SEED, ti, INST.index(sym), 11])
        first = np.flatnonzero(sig > 0)[0] + W; starts = [('newest', n - int(W*1.35)), ('random', int(rng.integers(first, n - 3*W)))]; S = []
        for name, w0 in starts:
            k = np.flatnonzero((b >= w0) & (b < w0 + W))
            lo = max(int(min(st[k].min(), w0)), w0 - W); k = k[st[k] >= lo]; lo = max(lo - 40*mins, 0)      # whole leg must be on the chart
            hi = min(n, w0 + W + W//2)
            bk = wall[lo:hi] - wall[lo:hi] % (mins*60); ix = np.r_[0, np.flatnonzero(np.diff(bk)) + 1]
            O = np.rint(o[lo:hi][ix]*k10).astype(int); H = np.rint(np.maximum.reduceat(h[lo:hi], ix)*k10).astype(int); Lw = np.rint(np.minimum.reduceat(l[lo:hi], ix)*k10).astype(int); C = np.rint(c[lo:hi][np.r_[ix[1:], hi - lo] - 1]*k10).astype(int)
            T = bk[ix]//60//mins
            bars = [np.diff(T, prepend=T[0]).tolist(), np.diff(O, prepend=0).tolist(), (H - O).tolist(), (O - Lw).tolist(), (C - O).tolist()]
            P = []
            for q in k:
                s = int(st[q]); D = d[q]; j = s + 1                                                    # the minute the leg became big enough to count
                while abs(((h[j] if D > 0 else l[j]) - A[q])) < th*sig[j]*c[j-1] or not (sig[j] > 0): j += 1
                conf = min(j, int(b[q])); e = int(en[q]) if res[q] >= 0 else n - 1; closed = res[q] >= 0 and e < hi
                x = ((B[q] - l[b[q]+1:e]) if D > 0 else (h[b[q]+1:e] - B[q]))/abs(B[q] - A[q])*100; m = np.maximum.accumulate(x) if len(x) else x
                tch = []
                for fb in FIBS:
                    w = int(np.searchsorted(m, fb)); g = b[q] + 1 + w
                    if w >= len(m): g = e if res[q] == 0 else -1
                    tch.append(int(wall[g]) if 0 <= g < hi else 0)
                P.append([int(D), int(wall[s]), round(float(A[q]), dec + 1), int(wall[b[q]]), round(float(B[q]), dec + 1), int(wall[conf]), int(wall[e]) if closed else 0, int(res[q]) if closed else -1,
                          round(float(mx[q]), 1), int(wall[deep[q]]) if deep[q] < hi else 0, round(float(thr[q]), dec + 1), tch, *fault(h, l, wall, s, int(b[q]), D, A[q], B[q], dec)])
            z = np.flatnonzero((pi >= lo) & (pi < hi))
            nest = {}
            for zz in NEST[th]:
                for (i, k_), x in piv[zz].items():
                    if lo <= i < hi: nest[(i, k_)] = (x, zz)            # a point keeps the largest size it counts at
            nest = [[int(wall[i]), round(x, dec + 1), k_, zz] for (i, k_), (x, zz) in sorted(nest.items())]
            S.append({'name': name, 'nest': nest, 'bars': bars, 't0': int(T[0]), 'pulls': P, 'swings': [[int(wall[pi[q]]), round(float(pp[q]), dec + 1), int(pk[q])] for q in z]})
        DST.mkdir(parents=True, exist_ok=True)
        json.dump({'sym': sym, 'size': th, 'mins': mins, 'dec': dec, 'sets': S}, open(DST/f'{sym}_{th:g}.json', 'w'), separators=(',', ':'))
    return out

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    syms = sys.argv[1:] or INST; one_ = one
    if len(syms) == 1: R = [one(syms[0])]
    else:
        with ProcessPoolExecutor(3) as ex: R = list(ex.map(one, syms))
    F = pd.DataFrame([r for x in R for r in x], columns='sym size pulls opened start_bad end_bad passed_early close_bad deepest_bad too_small swings swing_bad same_minute missed'.split())
    print(F.to_string() if len(syms) == 1 else F.groupby('size').sum(numeric_only=True).to_string())
    if not sys.argv[1:]:
        miss = []
        for s in INST:
            for t in THETAS:
                for i, S in enumerate(json.load(open(DST/f'{s}_{t:g}.json'))['sets']): miss += [[s, f'{t:g}', i, k] for k, p in enumerate(S['pulls']) if p[12] == 1]
        g = F.groupby('size').sum(numeric_only=True).astype(int)
        json.dump({'markets': INST, 'sizes': list(THETAS), 'known_faults': miss, 'view': {f'{k:g}': v for k, v in VIEW.items()}, 'check': {f'{k:g}': {c: int(v) for c, v in r.items()} for k, r in g.iterrows()}}, open(DST/'index.json', 'w'), indent=0)
