"""swing-retrace-timeframes engine. Fibs drawn from CANDLE swings, walk forward, then followed on 1-minute highs and lows.

A swing high (low) on a timeframe is a candle whose high is above (low below) the 3 candles before AND the 3 after it: the production pivot
rule (js/levelSources.js swingFibLevels, strength 3). It is KNOWN only when the third candle after it has closed. Known swings are strung into
an alternating high/low sequence as they arrive (a same-side swing that is more extreme replaces the last one, a less extreme one is ignored).
Each new leg A->B opens one episode at the first minute AFTER the confirming candle has closed.
Everything price did between B and that moment is 'already gone' (dep0): a level already passed by then is not scored.
Inside-a-minute rules are those of scripts/swing-retrace-m1/lib.py (audited 2026-12-24), restated in follow()."""
import sys, numpy as np, pandas as pd, psutil
from numba import njit
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
import importlib.util
_s = importlib.util.spec_from_file_location('srm1', ROOT/'scripts/swing-retrace-m1/lib.py'); m1 = importlib.util.module_from_spec(_s); sys.modules['srm1'] = m1; _s.loader.exec_module(m1)
load, flipped, daily_state, episodes = m1.load, m1.flipped, m1.daily_state, m1.episodes
INST, CLS, FIBS, OFF, LEVS, DEC = m1.INST, m1.CLS, m1.FIBS, m1.OFF, m1.LEVS, m1.DEC
OUT = ROOT/'analysis/output/swing-retrace-timeframes'; CACHE = Path.home()/'research_cache/swing_retrace_timeframes'
SEED = 20261226; STRENGTH = 3; TFS = (5, 15, 30, 60, 240); SRC = [f'{t}m' if t < 60 else f'{t//60}h' for t in TFS] + ['size0.3']; THETA = 0.3
MINPTS = 100      # a leg must span at least 100 price ticks, so one point of depth is at least one tick
Y0 = 2016*12      # month index origin
NM = 12*12; SPLIT_M = 2021*12 + 11 - Y0      # first month of the late half: December 2021
NG = 4            # groups: session (London+NY 07-21 London / rest) x 20-day trend (with the leg / against)

def tick(a):
    """The market's price step in the store (mid prices, so half a quote step can appear)."""
    c = a['c'][::97]
    for g in (1., .5, .25, .1, .05, .01, .005, .001, .0005, .0001, .00005, .00001, .000005):
        x = c/g
        if (abs(x - np.round(x)) < 1e-4).mean() > .9: return g
    raise ValueError('no tick')

def snap(a, g):
    b = dict(a)
    for k in 'ohlc': b[k] = np.round(a[k]/g)*g
    return b

def buckets(t):
    """Candle number of every minute, per timeframe. 5m to 1h on the clock; 4h from 17:00 New York (the OANDA / TradingView FX chart)."""
    ny = pd.to_datetime(t, unit='s', utc=True).tz_convert('America/New_York').tz_localize(None).as_unit('s').asi8 + 7*3600
    return {tf: (ny if tf == 240 else t)//(tf*60) for tf in TFS}

@njit(cache=True)
def candles(h, l, bk):
    n = len(h); st = np.empty(n, np.int64); H = np.empty(n); L = np.empty(n); iH = np.empty(n, np.int64); iL = np.empty(n, np.int64); m = -1
    for i in range(n):
        if i == 0 or bk[i] != bk[i-1]: m += 1; st[m] = i; H[m] = h[i]; L[m] = l[i]; iH[m] = i; iL[m] = i
        else:
            if h[i] > H[m]: H[m] = h[i]; iH[m] = i
            if l[i] < L[m]: L[m] = l[i]; iL[m] = i
    m += 1
    return st[:m].copy(), H[:m].copy(), L[:m].copy(), iH[:m].copy(), iL[:m].copy()

@njit(cache=True)
def legs(st, H, L, iH, iL, N):
    """Rows: start minute (first minute after confirmation), minute of A, minute of B, A, B, direction. The last candle of the data never closes a swing."""
    m = len(st); out = np.empty((m*2, 6)); k = 0; lt = 0; lp = 0.0; li = 0; pt = 0; pp = 0.0; pi = 0
    for i in range(N, m - N - 1):
        up = True; dn = True
        for j in range(1, N + 1):
            if H[i-j] >= H[i] or H[i+j] >= H[i]: up = False
            if L[i-j] <= L[i] or L[i+j] <= L[i]: dn = False
        if up and dn:      # one candle is both: order inside it by the minute it was made
            order = (1, -1) if iH[i] < iL[i] else (-1, 1)
        else: order = (1, 0) if up else (-1, 0) if dn else (0, 0)
        for s in order:
            if s == 0: continue
            p = H[i] if s == 1 else L[i]; ix = iH[i] if s == 1 else iL[i]
            if s == lt:
                if (p - lp)*s <= 0: continue
                lp = p; li = ix
            else: pt = lt; pp = lp; pi = li; lt = s; lp = p; li = ix
            if pt != 0 and (lp - pp)*lt > 0:
                out[k, 0] = st[i+N+1]; out[k, 1] = pi; out[k, 2] = li; out[k, 3] = pp; out[k, 4] = lp; out[k, 5] = lt; k += 1
    return out[:k].copy()

@njit(cache=True)
def follow(h, l, G, levs):
    """Per leg: dep0 (deepest point given back from B's own minute to the confirmation), maxd (deepest wick by the end), res 1 new extreme /
    0 full retrace / 2 both in one minute / -1 still open / -2 over before it was known, end minute; fr = 10 points back before 10 deeper after the
    first wick touch (-1 not touched after confirmation or unresolved)."""
    n = len(h); nl = len(levs); m = len(G); ev = np.empty((m, 4)); fr = np.full((m, nl), -1.0, np.float32); st = np.zeros(nl, np.int8)
    for q in range(m):
        s = int(G[q, 0]); b = int(G[q, 2]); A = G[q, 3]; B = G[q, 4]; d = G[q, 5]; Lp = (B - A)*d; dep0 = 0.0; dead = False
        for j in range(b, s):
            adv = l[j] if d > 0 else h[j]; fav = h[j] if d > 0 else l[j]; x = (B - adv)*d/Lp*100.0
            if x > dep0: dep0 = x
            if (fav - B)*d > 0: dead = True
        ev[q, 0] = dep0; ev[q, 3] = s
        if dead or dep0 > 100.0: ev[q, 1] = dep0; ev[q, 2] = -2; continue
        nact = 0; mx = dep0; res = -1; k = n - 1
        for z in range(nl): st[z] = 2 if levs[z] <= dep0 else 0
        for j in range(s, n):
            adv = l[j] if d > 0 else h[j]; fav = h[j] if d > 0 else l[j]
            dep = (B - adv)*d/Lp*100.0; shl = (B - fav)*d/Lp*100.0
            if nact > 0:
                for z in range(nl):
                    if st[z] == 1:
                        back = shl <= levs[z] - 10.0; deep = dep >= levs[z] + 10.0
                        if back or deep: fr[q, z] = 0.5 if back and deep else 1.0 if back else 0.0; st[z] = 2; nact -= 1
            if res < 0:
                if shl < 0.0: res = 2 if dep > 100.0 else 1; k = j
                else:
                    if dep > 100.0: res = 0; k = j; mx = 100.0
                    elif dep > mx: mx = dep
                    for z in range(nl):
                        if st[z] == 0 and dep >= levs[z]:
                            if dep >= levs[z] + 10.0: fr[q, z] = 0.0; st[z] = 2
                            else: st[z] = 1; nact += 1
            if res >= 0 and nact == 0: break
        ev[q, 1] = mx; ev[q, 2] = res; ev[q, 3] = k
    return ev, fr

def table(a, src, bk, state, g):
    """One row per leg/pullback: start minute, direction, leg size (day moves, ticks), dep0, maxd, res, and the bounce results."""
    sig, _, tr = state; c = a['c']
    if src == 'size0.3':
        cap = 400000
        while True:
            ev, fr, _, _, _, _, _, over = episodes(a['o'], a['h'], a['l'], c, sig, THETA, LEVS, DEC, 10.0, cap, True)
            if not over: break
            cap *= 3
        s = ev[:, 0].astype(np.int64); R = pd.DataFrame({'s': s, 'd': ev[:, 1], 'leg': ev[:, 9], 'dep0': 0.0, 'maxd': ev[:, 4], 'res': ev[:, 5], 'wait': 0.0, 'end': ev[:, 6]})
    else:
        G = legs(*candles(a['h'], a['l'], bk[TFS[SRC.index(src)]]), STRENGTH); ev, fr = follow(a['h'], a['l'], G, LEVS); s = G[:, 0].astype(np.int64)
        R = pd.DataFrame({'s': s, 'd': G[:, 5], 'leg': (G[:, 4] - G[:, 3])*G[:, 5], 'dep0': ev[:, 0], 'maxd': ev[:, 1], 'res': ev[:, 2], 'wait': G[:, 0] - G[:, 2], 'end': ev[:, 3]})
    p = np.maximum(s - 1, 0); R['size'] = R.leg/(sig[p]*c[p]); R['ticks'] = R.leg/g; R['trend'] = tr[p]*R.d
    k = (R.ticks >= MINPTS - 1e-6).to_numpy() & (sig[p] > 0); drop = {'legs': len(R), 'short': int((~k).sum()), 'over_before_known': int((k & (R.res == -2)).sum()), 'both_ends': int((k & (R.res == 2)).sum()), 'open': int((k & (R.res == -1)).sum())}
    k &= (R.res != -2).to_numpy(); return R[k].reset_index(drop=True), fr[k], drop

W, G0, G1 = 1.5, 2.0, 5.0
def turn_cols(m, d0):
    """Six counts per fib. Only pullbacks for which the whole neighbourhood of the fib was still ahead when the leg was known."""
    o = []
    for f in FIBS:
        v = d0 < f - G1; g = lambda x: ((m >= x) & v).astype(float)
        o += [g(f-W), g(f-W) - g(f+W), g(f-G1), g(f-G1) - g(f-G0), g(f+G0), g(f+G0) - g(f+G1)]
    return np.column_stack(o)

def cols(R, fr, plant=None):
    ok = R.res.isin([0, 1]).to_numpy(); m = np.where(ok, R.maxd, -1.0); d0 = np.where(ok, R.dep0, 1e9); T = turn_cols(m, d0)
    if plant is not None:
        P = []
        for hx in (.01, .02):
            mm = m.copy()
            for f in FIBS: w = (mm >= f) & (d0 < f) & (plant.random(len(mm)) < hx); mm[w] = f + np.abs(plant.normal(size=int(w.sum())))*.5
            P.append(turn_cols(mm, d0))
        return np.hstack(P)
    v = fr.reshape(len(fr), 6, 5); live = (R.dep0.to_numpy()[:, None] < FIBS[None] + OFF[0])[:, :, None]; hit = (v >= 0) & live
    B = np.concatenate([np.where(hit, v, 0), hit], 2).reshape(len(fr), 60)                       # sums (5), counts (5) per fib
    a = (d0[:, None] < FIBS[None]); X = np.stack([a, a & (m[:, None] >= FIBS[None])], 2).reshape(len(fr), 12)      # reach: ahead when known, reached
    past = ok[:, None] & (R.dep0.to_numpy()[:, None] >= FIBS[None])                                # already gone
    return np.hstack([T, B, X, past, ok[:, None], (R.res == 1).to_numpy()[:, None]]).astype(float)
NC = 36 + 60 + 12 + 6 + 2

def agg(R, X, month, lh):
    s = R.s.to_numpy(); hr = lh[s]; g = month[s]*NG + 2*((hr >= 7) & (hr < 21)) + (R.trend > 0).to_numpy()
    return np.stack([np.bincount(g, X[:, k], NM*NG) for k in range(X.shape[1])], 1).reshape(NM, NG, -1).astype(np.float32)

def turn(S):
    S = S[..., :36].reshape(*S.shape[:-1], 6, 6) if S.shape[-1] != 36 else S.reshape(*S.shape[:-1], 6, 6)
    with np.errstate(all='ignore'): O = S[..., 1]; X = S[..., 0]*(S[..., 3]/S[..., 2] + S[..., 5]/S[..., 4])/2*(2*W/(G1 - G0)); return O.sum(-1)/X.sum(-1), O/X
def bounce(S):
    B = S[..., 36:96].reshape(*S.shape[:-1], 6, 10)
    with np.errstate(all='ignore'): r = B[..., :5]/B[..., 5:]; g = r[..., 2] - r[..., [0, 1, 3, 4]].mean(-1); return g.mean(-1), g, r[..., 2]
def reach(S):
    X = S[..., 96:108].reshape(*S.shape[:-1], 6, 2)
    with np.errstate(all='ignore'): return X[..., 1]/X[..., 0]
