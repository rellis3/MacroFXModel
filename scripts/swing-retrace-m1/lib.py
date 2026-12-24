"""swing-retrace-m1 engine. Swings and pullbacks from 1-minute HIGHS AND LOWS (OANDA mid candles), so a wick counts.

A leg A->B: zigzag on highs/lows, reversal theta x sigma_d x price. An episode opens at every new extreme B of a confirmed leg and
ends when a high/low passes B (resumed) or passes A (full retrace). Depth = share of |B-A| given back, in LINEAR price, measured at
the deepest wick. Rules that keep it honest inside a bar (the order of a minute's high and low is unknown):
  - the minute that makes B: its own pullback is not seen; the scan starts at the next minute;
  - the minute that passes B: its own adverse wick is not credited to the pullback;
  - a level is 'touched' in the first minute whose wick reaches it; a bounce is only credited from the NEXT minute on, while going
    10 points deeper inside the touch minute counts as through;
  - one minute passing both barriers = 0.5.
Everything used at a bar is known by that bar. sigma_d = sd of the last 20 completed 17:00-New-York day returns before the bar's day."""
import numpy as np, pandas as pd
from numba import njit
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
DATA = Path.home()/'research_cache/swing_retrace_m1';      # outside OneDrive: 6 GB of cache should not sync
OUT = ROOT/'analysis/output/swing-retrace-m1'
FX = 'AUDCAD AUDCHF AUDJPY AUDNZD AUDUSD CADCHF CADJPY CHFJPY EURAUD EURCAD EURCHF EURGBP EURJPY EURNZD EURUSD GBPAUD GBPCAD GBPCHF GBPJPY GBPNZD GBPUSD NZDCAD NZDJPY NZDUSD USDCAD USDCHF USDJPY'.split()
IDX = ['NQ', 'SPX500', 'US30', 'DE30', 'UK100', 'US2000']
INST = FX + ['GOLD'] + IDX
CLS = {**{k: 0 for k in FX}, 'GOLD': 1, **{k: 2 for k in IDX}}
SEED = 20261223
SPLIT_H = pd.Timestamp('2021-12-01')      # halves for Q1/Q2 and the level tests
SPLIT = pd.Timestamp('2023-01-01')        # Q3: fitted before, scored after
SPLIT_T = pd.Timestamp('2025-01-01')      # halves of the Q3 scored window
THETAS = (0.5, 1.0, 2.0, 4.0)
FIBS = np.array([23.6, 38.2, 50., 61.8, 78.6, 88.6]); OFF = np.array([-4., -3., 0., 3., 4.])
LEVS = (FIBS[:, None] + OFF[None, :]).ravel()
DEC = np.array([20., 30., 40., 50., 60., 70., 80., 90.])
MIND = 10.0
STRICT = False      # False = the engine as registered and banked. True = corrected 2026-12-24 (strict.py): the reversal distance moves with sigma each day, so a
                    # leg confirmed late could end on the confirming minute and not on the true extreme before it (0.5% of pulls). Use True for new work.

def load(sym):
    z = np.load(DATA/f'{sym}.npz'); return {k: z[k] for k in z.files}

def flip_signs(t, draw):
    """+-1 per minute, the same for every market at a timestamp (splitmix64 of the minute and the draw)."""
    x = (t // 60).astype(np.uint64) + np.uint64(0x9E3779B97F4A7C15) * np.uint64(draw + 1) + np.uint64(SEED)
    x ^= x >> np.uint64(30); x *= np.uint64(0xBF58476D1CE4E5B9); x ^= x >> np.uint64(27); x *= np.uint64(0x94D049BB133111EB); x ^= x >> np.uint64(31)
    return np.where((x & np.uint64(1)) == 1, 1.0, -1.0)

def flipped(a, draw):
    """Chance benchmark: every minute keeps its size and shape but its direction is a coin toss (a down flip mirrors the candle).
    Keeps volatility, its clustering and the session clock; removes direction."""
    o, h, l, c = a['o'], a['h'], a['l'], a['c']; s = flip_signs(a['t'], draw)
    pc = np.r_[c[0], c[:-1]]; r = np.log(c/pc); x = np.cumsum(s*r); xp = np.r_[0.0, x[:-1]]
    lo, hi, op = np.log(l/pc), np.log(h/pc), np.log(o/pc); up = s > 0
    b = dict(a); k = np.log(c[0])
    b['c'] = np.exp(k + x); b['o'] = np.exp(k + xp + s*op)
    b['h'] = np.exp(k + xp + np.where(up, hi, -lo)); b['l'] = np.exp(k + xp + np.where(up, lo, -hi))
    return b

def daily_state(a):
    """sigma_d, 5d/60d vol ratio, 20-day trend: each from New-York days strictly before the bar's day (weekend stubs and days
    with fewer than 60 minutes are not days)."""
    did = a['dayid']; n = np.bincount(did); last = np.r_[np.flatnonzero(np.diff(did)), len(did) - 1]
    ok = (n >= 60) & (a['daydow'][last] < 5)
    s = pd.Series(np.log(a['c'][last]))[ok]; r = s.diff()
    f = pd.DataFrame({'sig': r.rolling(20).std(), 'vr': r.rolling(5).std()/r.rolling(60).std(), 'tr': (s - s.shift(20))/(r.rolling(20).std()*np.sqrt(20))}).shift(1)
    f = f.reindex(range(len(n))).ffill()          # a non-day inherits the last day's values; row k holds data from days < k
    return f.sig.to_numpy()[did], f.vr.to_numpy()[did], f.tr.to_numpy()[did]

@njit(cache=True)
def episodes(o, h, l, c, sig, th, levs, dec, mind, cap, strict=False):
    n = len(h); nl = len(levs); nd = len(dec)
    ev = np.empty((cap, 10)); fr = np.full((cap, nl), -1.0, np.float32); dc = np.full((cap, nd, 2), -1.0)
    pcap = max(1000, n//10); pi = np.empty(pcap, np.int64); pp = np.empty(pcap); pk = np.empty(pcap, np.int8); npv = 0
    st = np.zeros(nl, np.int8); levmin = levs.min()
    m = 0; ntot = 0; over = False
    i = 0
    while i < n and not (sig[i] > 0): i += 1
    d = 0; hi = i; lo = i; a = i; e = i; A = 0.0; B = 0.0
    for t in range(i + 1, n):
        s = sig[t]
        if not (s > 0): continue
        thr = th*s*c[t-1]; new = False
        if d == 0:
            if h[t] > h[hi]: hi = t
            if l[t] < l[lo]: lo = t
            if lo < t and h[t] - l[lo] >= thr: d = 1; a = lo; A = l[lo]; e = t; B = h[t]; new = True
            elif hi < t and h[hi] - l[t] >= thr: d = -1; a = hi; A = h[hi]; e = t; B = l[t]; new = True
        elif d == 1:
            if h[t] > B: B = h[t]; e = t; new = True
            elif B - l[t] >= thr or (strict and l[t] < A):
                if npv < pcap: pi[npv] = e; pp[npv] = B; pk[npv] = 1; npv += 1
                A = B; a = e; d = -1; B = l[t]; e = t; new = True
                if strict:
                    for j in range(a + 1, t):
                        if l[j] < B: B = l[j]; e = j; new = False
        else:
            if l[t] < B: B = l[t]; e = t; new = True
            elif h[t] - B >= thr or (strict and h[t] > A):
                if npv < pcap: pi[npv] = e; pp[npv] = B; pk[npv] = -1; npv += 1
                A = B; a = e; d = 1; B = h[t]; e = t; new = True
                if strict:
                    for j in range(a + 1, t):
                        if h[j] > B: B = h[j]; e = j; new = False
        if not new or t + 1 >= n: continue
        Lp = (B - A)*d
        if Lp < thr*0.999: continue
        ntot += 1
        mx = 0.0; res = -1; k = t; nact = 0
        for q in range(nl): st[q] = 0; fr[m, q] = -1.0
        for q in range(nd): dc[m, q, 0] = -1.0; dc[m, q, 1] = -1.0
        j = t + 1
        while j < n:
            if d == 1: adv = l[j]; fav = h[j]
            else: adv = h[j]; fav = l[j]
            dep = (B - adv)*d/Lp*100.0          # deepest point of this minute
            shl = (B - fav)*d/Lp*100.0          # shallowest point (below 0 = passed B)
            if nact > 0:                        # races touched in an earlier minute
                for q in range(nl):
                    if st[q] == 1:
                        back = shl <= levs[q] - 10.0; deep = dep >= levs[q] + 10.0
                        if back and deep: fr[m, q] = 0.5; st[q] = 2; nact -= 1
                        elif back: fr[m, q] = 1.0; st[q] = 2; nact -= 1
                        elif deep: fr[m, q] = 0.0; st[q] = 2; nact -= 1
            if res < 0:
                if shl < 0.0:
                    res = 2 if dep > 100.0 else 1; k = j
                else:
                    if dep > 100.0: res = 0; k = j; mx = 100.0
                    elif dep > mx: mx = dep
                    if dep >= dec[0]:
                        dop = (B - o[j])*d/Lp*100.0
                        for q in range(nd):
                            if dc[m, q, 0] < 0 and dep >= dec[q]: dc[m, q, 0] = j; dc[m, q, 1] = min(max(dec[q], dop), 99.5)
                    if dep >= levmin:
                        for q in range(nl):
                            if st[q] == 0 and dep >= levs[q]:
                                if dep >= levs[q] + 10.0: fr[m, q] = 0.0; st[q] = 2
                                else: st[q] = 1; nact += 1
            if res >= 0 and nact == 0: break
            j += 1
        if mx >= mind or res == 0 or res == 2:
            ev[m, 0] = t; ev[m, 1] = d; ev[m, 2] = Lp/(s*c[t-1]); ev[m, 3] = t - a; ev[m, 4] = mx; ev[m, 5] = res; ev[m, 6] = k
            ev[m, 7] = A; ev[m, 8] = B; ev[m, 9] = Lp; m += 1
            if m >= cap: over = True; break
    return ev[:m].copy(), fr[:m].copy(), dc[:m].copy(), ntot, pi[:npv], pp[:npv], pk[:npv], over

def run(sym, th, draw=None, a=None, want_piv=False, state=None):
    a = load(sym) if a is None else a
    if draw is not None: a = flipped(a, draw)
    sig, vr, tr = daily_state(a) if state is None else state; c = a['c']; cap = 400000
    while True:
        ev, fr, dc, ntot, pi, pp, pk, over = episodes(a['o'], a['h'], a['l'], c, sig, th, LEVS, DEC, MIND, cap, STRICT)
        if not over: break
        cap *= 3
    b = ev[:, 0].astype(np.int64); ts = a['t'].astype('datetime64[s]')
    E = pd.DataFrame({'inst': sym, 't': ts[b], 'b': b, 'up': ev[:, 1], 'size': ev[:, 2], 'legbars': ev[:, 3], 'maxd': ev[:, 4], 'res': ev[:, 5].astype(np.int8), 'end': ev[:, 6]})
    E.attrs['ntot'] = ntot
    rows = []
    for q, x in enumerate(DEC):
        w = np.flatnonzero((dc[:, q, 0] >= 0) & (ev[:, 5] <= 1) & (ev[:, 5] >= 0)); j = dc[w, q, 0].astype(np.int64)
        d = ev[w, 1]; sg = sig[j]*c[j-1]; B = ev[w, 8]; Lp = ev[w, 9]; dep = dc[w, q, 1]; lvl = B - d*Lp*dep/100.0; pb = (j - b[w]).astype(float)
        k0 = np.maximum(j - 61, 0)
        rows.append(pd.DataFrame({'inst': sym, 'cls': CLS[sym], 't': ts[j], 'x': x, 'dep': dep, 'y': (ev[w, 5] == 1).astype(float), 'up': d,
            'size': ev[w, 2], 'speed': ev[w, 2]/np.sqrt(ev[w, 3]/1440.0), 'tratio': np.log(pb/ev[w, 3]),
            'mom': (c[k0] - c[j-1])*d/sg/np.sqrt(60/1440.0), 'pbspeed': (B - lvl)*d/sg/np.sqrt(pb/1440.0),
            'trend': np.clip(tr[j]*d, -4, 4), 'vr': np.log(vr[j]), 'hour': a['lh'][j], 'wait': ev[w, 6] - j, 'maxd': ev[w, 4], 'eid': w}))
    D = pd.concat(rows, ignore_index=True)
    if want_piv: return E, fr, D, (pi, pp, pk, sig)
    return E, fr, D

# ---------- statistics ----------
def turn_ratio(maxd, fibs=FIBS, w=1.5, g0=2.0, g1=5.0):
    """Q1: pullbacks whose deepest wick is within w points of a fib / the number expected from the turning rate in the two
    flanking windows (g0..g1 points either side). Returns (observed, expected) per fib."""
    s = np.sort(maxd); at = lambda x: len(s) - np.searchsorted(s, x, 'left')
    hz = lambda lo_, hi_: (at(lo_) - at(hi_))/max(at(lo_), 1)
    O = np.array([at(f - w) - at(f + w) for f in fibs], float)
    X = np.array([at(f - w)*(hz(f - g1, f - g0) + hz(f + g0, f + g1))/2*(2*w/(g1 - g0)) for f in fibs], float)
    return O, X

def bounce_gap(fr):
    """Q2: P(10 points back before 10 deeper | wick touch) at the fib minus the mean at -4,-3,+3,+4 points; per fib."""
    v = np.where(fr < 0, np.nan, fr).reshape(len(fr), len(FIBS), len(OFF)); m = np.nanmean(v, 0)
    return m[:, 2] - m[:, [0, 1, 3, 4]].mean(1), m[:, 2]

STATE = {'leg size (sigma)': 'size', 'leg speed': 'speed', 'pullback time / leg time': 'tratio', 'momentum into level (1h)': 'mom', 'pullback speed': 'pbspeed',
         '20-day trend with the leg': 'trend', 'short vol / long vol': 'vr'}

def finite(D): return D[np.isfinite(D[['trend', 'vr', 'mom', 'speed', 'pbspeed', 'tratio']]).all(axis=1)]

def design(D):
    q = np.clip(1 - D.dep/100, .005, .995); off = np.log(q/(1 - q)).to_numpy()
    b = np.column_stack([((D.cls == c) & (D.up == u)).astype(float) for c in (0, 1, 2) for u in (1, -1)])
    F = np.column_stack([np.log(D['size']), np.log(D.speed), D.tratio, np.clip(D.mom, -8, 8), np.log(D.pbspeed.clip(.05)), D.trend, D.vr.clip(-2, 2),
                         (D.hour < 7).astype(float), ((D.hour >= 13) & (D.hour < 21)).astype(float), (D.hour >= 21).astype(float)])
    z = (D.x.to_numpy() - 50)/25
    return off, b, np.column_stack([F, F*z[:, None], z, z*z])

CH = 250000
def design32(D):
    """design() in chunks, stored as float32 (a model on 4 million rows has to fit in memory)."""
    P = [design(D.iloc[i:i + CH]) for i in range(0, len(D), CH)]
    return np.concatenate([p[0] for p in P]), np.concatenate([p[1].astype(np.float32) for p in P]), np.concatenate([p[2].astype(np.float32) for p in P])

def fit(off, X, y, l2=1.0):
    B = np.zeros(X.shape[1])
    for _ in range(30):
        g = l2*B; H = l2*np.eye(len(B))
        for i in range(0, len(y), CH):
            x = X[i:i + CH].astype(float); p = 1/(1 + np.exp(-(off[i:i + CH] + x@B))); g = g + x.T@(p - y[i:i + CH]); H += (x*(p*(1 - p))[:, None]).T@x
        s = np.linalg.solve(H, g); B -= s
        if abs(s).max() < 1e-7: break
    return B

def skill(D):
    """Q3: fitted on pullbacks that start AND finish before the split, scored after it. b0 = depth alone (1 - depth), b1 = depth
    plus a drift term per asset class and leg direction, b2 = b1 plus the state of the move."""
    D = finite(D); done = D.t + pd.to_timedelta(D.wait*1.0, unit='min')*4      # generous: minutes of bars to clock time incl. weekends
    tr = ((D.t < SPLIT) & (done < SPLIT)).to_numpy(); te = (D.t >= SPLIT).to_numpy()
    off, b, X = design32(D); y = D.y.to_numpy(float)
    mu, sd = X[tr].mean(0, dtype=float), X[tr].std(0, dtype=float); sd[sd == 0] = 1; X -= mu.astype(np.float32); X /= sd.astype(np.float32)
    B1 = fit(off[tr], b[tr], y[tr]); B2 = fit(off[tr], np.hstack([b[tr], X[tr]]), y[tr], l2=20)
    pr = lambda e: 1/(1 + np.exp(-e)); p0, p1 = pr(off[te]), pr(off[te] + b[te]@B1); p2 = pr(off[te] + b[te]@B2[:b.shape[1]] + X[te]@B2[b.shape[1]:]); yy = y[te]
    return D[te].assign(p0=p0, p1=p1, p2=p2, b0=(p0 - yy)**2, b1=(p1 - yy)**2, b2=(p2 - yy)**2), B2

def state_gaps(D):
    """Top third minus bottom third (cuts from before 2023) of resumed minus (1 - depth); plus session and direction."""
    D = finite(D); ex = (D.y - (1 - D.dep/100)).to_numpy(); ea = (D.t < SPLIT).to_numpy(); M = []
    for c in STATE.values():
        lo_, hi_ = D[c][ea].quantile([1/3, 2/3]); M.append(((D[c] >= hi_).to_numpy(), (D[c] <= lo_).to_numpy()))
    h = D.hour.to_numpy(); s = (h >= 7) & (h < 21); u = (D.up == 1).to_numpy(); M += [(s, ~s), (u, ~u)]
    return D, ex, M
STATE_NAMES = list(STATE) + ['London+NY vs Asia+late', 'up legs vs down legs']
REACH = (50., 61.8, 78.6, 100.)

def depth_map(D):
    o = []
    for x in DEC:
        k = D[D.x == x]
        o.append([k.y.mean(), *[(k.maxd >= r).mean() for r in REACH], (k.maxd - k.dep).clip(lower=0).median(), k.wait.median()/60, len(k), (1 - k.dep/100).mean()])
    return np.array(o)

def summary(th, draw=None, syms=INST, plant=True):
    """Every registered statistic for one swing size on one path (real or one coin-toss draw)."""
    Es, Fs, Ds, nt = [], [], [], 0
    for s in syms:
        E, f, D = run(s, th, draw); Es.append(E); Fs.append(f); Ds.append(D); nt += E.attrs['ntot']
    return summarise(th, Es, Fs, Ds, nt, draw, plant)

def summarise(th, Es, Fs, Ds, nt, draw=None, plant=True, keep=False):
    E = pd.concat(Es, ignore_index=True); fr = np.vstack(Fs); D = pd.concat(Ds, ignore_index=True); ok = E.res.isin([0, 1]).to_numpy()
    m = E.maxd[ok].to_numpy(); O, X = turn_ratio(m); g, lv = bounce_gap(fr); T, _ = skill(D)
    out = {'n': ok.sum(), 'ntot': nt, 'turn': O.sum()/X.sum(), 'turn_f': O/X, 'gap': g.mean(), 'gap_f': g, 'lvl_f': lv,
           'skill0': 1 - T.b2.mean()/T.b0.mean(), 'skill': 1 - T.b2.mean()/T.b1.mean(), 'excess': (D.y - (1 - D.dep/100)).mean()}
    Dd, ex, M = state_gaps(D); out['state'] = np.array([ex[a].mean() - ex[b].mean() for a, b in M]); out['map'] = depth_map(D)
    if plant:      # a known extra chance of turning at each fib, at wick precision (half a point)
        rng = np.random.default_rng([SEED, 0 if draw is None else draw + 1, 7]); pl = []
        for hx in (.01, .02):
            mm = m.copy()
            for f in FIBS:
                w = (mm >= f) & (rng.random(len(mm)) < hx); mm[w] = f + np.abs(rng.normal(size=w.sum()))*0.5
            o, x = turn_ratio(mm); pl.append(o.sum()/x.sum())
        out['plant'] = np.array(pl)
    return (out, (E, fr, D)) if keep else out
