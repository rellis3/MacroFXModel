"""swing-retrace-m1 part B: do the engine's CLUSTERED fib levels (js/levelSources.js swingFibLevels, daily = swing_fib, 15-minute =
fib15; production keeps clusters of 2+ swing pairs) mark turning points, or get a bounce on first touch, more than the same levels
shifted by a random 0.15-0.5 sigma?  Levels are fixed at 00:00 London from earlier data; the session is 00:00-22:00 London.

B1 turn:   share of swing highs/lows (zigzag pivots from 1-minute highs/lows) that sit within T sigma of a level, real / shifted.
B2 bounce: first touch of a level (wick), then b sigma back before b sigma through; real minus shifted. The touch minute cannot
           credit a bounce (order inside the minute unknown) but can score a through; both barriers in one minute = 0.5.
`--control` computes the shifted levels only (for the power table); it never looks at a real level's outcome."""
import sys, json, numpy as np, pandas as pd
from numba import njit
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent)); from lib import *
import psutil
K = 40; TOL = (0.03, 0.06); BAR = (0.10, 0.25); NEAR, FAR = 0.10, 1.5; PIV_TH = (0.5, 1.0)
GROUPS = {'prod': (2, 10**6), 'c1': (1, 1), 'c2': (2, 2), 'c3to5': (3, 5), 'c6plus': (6, 10**6)}
SRC = ('swing_fib', 'fib15')

@njit(cache=True)
def race(h, l, i0, i1, lv, p0, b):
    """-1 not touched, 2 touched but unresolved by 22:00, else bounce credit 0 / 0.5 / 1."""
    up = lv > p0
    for j in range(i0, i1):
        if (up and h[j] >= lv) or ((not up) and l[j] <= lv):
            if (h[j] - lv if up else lv - l[j]) >= b: return 0.0
            for k in range(j + 1, i1):
                if up: th = h[k] >= lv + b; bn = l[k] <= lv - b
                else: th = l[k] <= lv - b; bn = h[k] >= lv + b
                if th and bn: return 0.5
                if th: return 0.0
                if bn: return 1.0
            return 2.0
    return -1.0

@njit(cache=True)
def session_stats(h, l, i0, i1, p0, su, lev, shifts, pv, real, out):
    """out[k, :]: k = 0 real, 1..K shifted. cols: 0-1 pivot hits at TOL, 2 touched b0, 3 resolved b0, 4 credit b0, 5-7 same for b1, 8 levels eligible."""
    tol0, tol1, b0, b1, near, far = 0.03*su, 0.06*su, 0.10*su, 0.25*su, 0.10*su, 1.5*su
    for k in range(0 if real else 1, len(shifts) + 1):
        sh = 0.0 if k == 0 else shifts[k - 1]
        for p in pv:
            dm = 1e300
            for x in lev:
                d = abs(p - x - sh)
                if d < dm: dm = d
            if dm <= tol0: out[k, 0] += 1
            if dm <= tol1: out[k, 1] += 1
        for x in lev:
            lv = x + sh; d = abs(lv - p0)
            if d < near or d > far: continue
            out[k, 8] += 1
            for q in range(2):
                r = race(h, l, i0, i1, lv, p0, b0 if q == 0 else b1)
                if r >= 0: out[k, 2 + 3*q] += 1
                if r >= 0 and r <= 1: out[k, 3 + 3*q] += 1; out[k, 4 + 3*q] += r

def one(arg):
    sym, real = arg; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    a = load(sym); sig, _, _ = daily_state(a); h, l, o, c = a['h'], a['l'], a['o'], a['c']
    idx = np.flatnonzero(a['lh'] < 22); dates, st, cnt = np.unique(a['ldate'][idx], return_index=True, return_counts=True)
    L = pd.read_csv(DATA/'levels'/f'{sym}.csv'); L = {k: g for k, g in L.groupby(['date', 'source'])}
    piv = {}
    for th in PIV_TH:
        pi, pp, pk, _ = run(sym, th, a=a, want_piv=True)[3]; ok = a['lh'][pi] < 22; piv[th] = (a['ldate'][pi[ok]], pp[ok])
    rows = []; rng = np.random.default_rng([SEED, INST.index(sym), 11])
    for D, s0, n in zip(dates, st, cnt):
        dt = pd.Timestamp(str(D))
        u = rng.uniform(0.15, 0.5, K)*rng.choice([-1.0, 1.0], K)          # drawn for every date so the stream never depends on the data
        if dt.dayofweek >= 5 or n < 600: continue
        i0 = idx[s0]; i1 = idx[s0 + n - 1] + 1; p0 = o[i0]; su = sig[i0]*p0
        if not (su > 0): continue
        shifts = u*su; mon = dt.year*12 + dt.month
        pvs = [np.ascontiguousarray(pp[pd_ == D]) for pd_, pp in (piv[th] for th in PIV_TH)]
        for src in SRC:
            g = L.get((D, src))
            if g is None: continue
            pr = g.price.to_numpy(); cf = g.conf.to_numpy()
            for gi, (gn, (lo_, hi_)) in enumerate(GROUPS.items()):
                lev = np.ascontiguousarray(pr[(cf >= lo_) & (cf <= hi_)])
                if not len(lev): continue
                kk = K
                for ti in range(len(PIV_TH)):
                    out = np.zeros((kk + 1, 9)); session_stats(h, l, i0, i1, p0, su, lev, shifts[:kk], pvs[ti], real, out)
                    rows.append((SRC.index(src), gi, ti, mon, len(pvs[ti]), len(lev), out))
    # aggregate to (src, group, th, month)
    agg = {}
    for s_, g_, t_, mon, npv, nlev, out in rows:
        key = (s_, g_, t_, mon); v = agg.get(key)
        if v is None: agg[key] = [npv, nlev, 1, out.copy()]
        else: v[0] += npv; v[1] += nlev; v[2] += 1; v[3] += out
    return sym, agg

def collect(real, syms=INST, workers=7):
    with ProcessPoolExecutor(workers) as ex: R = list(ex.map(one, [(s, real) for s in syms]))
    return R

def stats(R, src, grp, ti, rng=None, B=2000, syms=None):
    """Pooled over markets, clustered by calendar month. Returns the registered statistics and their uncertainty."""
    gi = list(GROUPS).index(grp); si = SRC.index(src); M = {}
    for sym, agg in R:
        if syms is not None and sym not in syms: continue
        for (s_, g_, t_, mon), (npv, nlev, nsess, out) in agg.items():
            if (s_, g_, t_) != (si, gi, ti): continue
            v = M.get(mon)
            if v is None: M[mon] = [npv, nlev, nsess, out.copy()]
            else: v[0] += npv; v[1] += nlev; v[2] += nsess; v[3] += out
    mons = np.array(sorted(M)); npv = np.array([M[m][0] for m in mons], float); X = np.stack([M[m][3] for m in mons])     # month x (1+k) x 9
    def calc(W):       # W: (b, months) weights -> statistics per row
        S = np.einsum('bm,mkc->bkc', W, X); n = W@npv
        hit = S[:, :, :2]/n[:, None, None]; bnc = np.stack([S[:, :, 4]/S[:, :, 3], S[:, :, 7]/S[:, :, 6]], 2); tch = S[:, :, 2]/S[:, :, 8]
        return hit, bnc, tch, S
    hit, bnc, tch, S = calc(np.ones((1, len(mons))))
    o = {'months': len(mons), 'pivots': int(npv.sum()), 'sessions': int(sum(M[m][2] for m in mons)), 'levels_per_session': float(sum(M[m][1] for m in mons)/sum(M[m][2] for m in mons)),
         'placebo_hit': hit[0, 1:, :].mean(0).tolist(), 'placebo_bounce': bnc[0, 1:, :].mean(0).tolist(), 'placebo_touch_rate': float(tch[0, 1:].mean()),
         'placebo_touches': float(S[0, 1:, 3].mean()),
         'sd_turn_ratio_k': (hit[0, 1:, :]/hit[0, 1:, :].mean(0)).std(0, ddof=1).tolist(), 'sd_bounce_k': bnc[0, 1:, :].std(0, ddof=1).tolist()}
    if X[:, 0, :].sum() > 0:      # real levels present
        o.update({'hit': hit[0, 0].tolist(), 'bounce': bnc[0, 0].tolist(), 'touch_rate': float(tch[0, 0]), 'touches': float(S[0, 0, 3]), 'levels_eligible': float(S[0, 0, 8]),
                  'turn_ratio': (hit[0, 0]/hit[0, 1:].mean(0)).tolist(), 'bounce_gap': (bnc[0, 0] - bnc[0, 1:].mean(0)).tolist(),
                  'turn_pct_of_shifts': (100*(hit[0, 1:] < hit[0, 0]).mean(0)).tolist(), 'bounce_pct_of_shifts': (100*(bnc[0, 1:] < bnc[0, 0]).mean(0)).tolist()})
        if rng is not None:
            W = rng.multinomial(len(mons), np.ones(len(mons))/len(mons), B).astype(float); hb, bb, _, _ = calc(W)
            o['boot_sd_turn_ratio'] = (hb[:, 0]/hb[:, 1:].mean(1)).std(0).tolist(); o['boot_sd_bounce_gap'] = (bb[:, 0] - bb[:, 1:].mean(1)).std(0).tolist()
            half = mons < (SPLIT_H.year*12 + SPLIT_H.month); hh = []
            for msk in (half, ~half):
                a_, b_, _, _ = calc(msk[None].astype(float)); hh.append([(a_[0, 0]/a_[0, 1:].mean(0)).tolist(), (b_[0, 0] - b_[0, 1:].mean(0)).tolist()])
            o['halves_turn_ratio'] = [hh[0][0], hh[1][0]]; o['halves_bounce_gap'] = [hh[0][1], hh[1][1]]
    return o

if __name__ == '__main__':
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    control = '--control' in sys.argv; R = collect(real=not control)
    import pickle; pickle.dump(R, open(DATA/('clusters_control.pkl' if control else 'clusters_real.pkl'), 'wb'))
    rng = np.random.default_rng([SEED, 21]); res = {}
    for src in SRC:
        for grp in GROUPS:
            for ti, th in enumerate(PIV_TH):
                try: res[f'{src}|{grp}|{th}'] = stats(R, src, grp, ti, rng)
                except Exception as e: res[f'{src}|{grp}|{th}'] = {'error': str(e)}
    json.dump(res, open(OUT/('clusters_control.json' if control else 'clusters.json'), 'w'), indent=1)
    for k, v in res.items():
        if 'error' in v: print(k, v['error']); continue
        print(k, 'sessions', v['sessions'], 'lev/sess %.1f' % v['levels_per_session'], 'pivots', v['pivots'], 'placebo hit', np.round(v['placebo_hit'], 4), 'sd ratio', np.round(v['sd_turn_ratio_k'], 4),
              '| placebo bounce', np.round(v['placebo_bounce'], 4), 'sd', np.round(v['sd_bounce_k'], 4), 'touches %.0f' % v['placebo_touches'],
              *(('| REAL ratio', np.round(v['turn_ratio'], 3), 'gap', np.round(v['bounce_gap'], 4)) if 'turn_ratio' in v else ()))
