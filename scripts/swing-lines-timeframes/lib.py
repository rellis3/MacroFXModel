"""swing-lines-timeframes engine: horizontal support/resistance and trend lines from candle swings, walk forward, followed on 1-minute highs and lows.

Swing = the production pivot (3 candles either side), KNOWN when the third candle after it has closed.
  sr    : a horizontal line at every swing high (resistance) and swing low (support).
  trend : a sloped line through two swing lows (rising support) or two swing highs (falling resistance): the new swing and one of the 10 before it on the
          same side, sloping the right way, with no candle between the first anchor and the moment it is known crossing the line. Several fit: the one
          with most swings on it (within TOL), then the longer one. Drawn against candle number, as a chart does; its value is constant within a candle.
Everything is measured in x = distance past the line in day moves (sigma, fixed when the line is known), positive = through it.
Made-up lines: the same line moved by OFF[1:] day moves. A line is scored only if price is at least NEAR on the near side when the swing is known.
Inside a minute the order of high and low is unknown: the touch minute can score 'through' but never 'back'; both in one minute = 0.5."""
import sys, numpy as np, pandas as pd, psutil
from numba import njit
from pathlib import Path
import importlib.util
ROOT = Path(__file__).resolve().parents[2]
_s = importlib.util.spec_from_file_location('srt', ROOT/'scripts/swing-retrace-timeframes/lib.py'); T = importlib.util.module_from_spec(_s); sys.modules['srt'] = T; _s.loader.exec_module(T)
load, flipped, daily_state, tick, snap, buckets, candles, INST, CLS = T.load, T.flipped, T.daily_state, T.tick, T.snap, T.buckets, T.candles, T.INST, T.CLS
OUT = ROOT/'analysis/output/swing-lines-timeframes'; CACHE = Path.home()/'research_cache/swing_lines_timeframes'
SEED = 20261227; N = 3; TFS = T.TFS; TFN = ['5m', '15m', '30m', '1h', '4h']; KINDS = ('sr', 'trend')
LIFE = {5: 7, 15: 7, 30: 7, 60: 28, 240: 28}      # days a line is watched
OFF = np.array([0., -.30, -.15, .15, .30]); NEAR = .10; B = .10; BRK = .25; REV = .30; TOL = .03
W, G0, G1 = .03, .05, .15                            # turn: at the line, and the two strips either side
Y0, NM, SPLIT_M = T.Y0, T.NM, T.SPLIT_M
GRP = ['1 swing on it', '2', '3 or more']; NG = 6    # swings already on the line (sr: 1, 2, 3+; trend: 2, 3, 4+) x London+NY or not
AGE = 1440                                            # minutes of trading: touched within a day / later

@njit(cache=True)
def pivots(st, H, L, n):
    m = len(H); ix = np.empty(2*m, np.int64); sd = np.empty(2*m, np.int8); k = 0
    for i in range(n, m - n - 1):
        up = True; dn = True
        for j in range(1, n + 1):
            if H[i-j] >= H[i] or H[i+j] >= H[i]: up = False
            if L[i-j] <= L[i] or L[i+j] <= L[i]: dn = False
        if up: ix[k] = i; sd[k] = 1; k += 1
        if dn: ix[k] = i; sd[k] = -1; k += 1
    return ix[:k].copy(), sd[:k].copy()

@njit(cache=True)
def lines(st, H, L, ix, sd, sig_c, trend, n, tol):
    """Rows: start minute, side (1 = line above, resistance; -1 = below), price at candle c0, c0, slope per candle, swings on the line, first anchor candle.
    sig_c = one day move in price at each candle's first minute (known then). For sr the count looks back over the last 60 same-side swings."""
    out = np.empty((len(ix), 7)); k = 0; last = np.empty((2, 100000), np.int64); cnt = np.zeros(2, np.int64)
    for q in range(len(ix)):
        i = ix[q]; s = sd[q]; w = 0 if s == 1 else 1; P = H[i] if s == 1 else L[i]; kc = i + n + 1; S = sig_c[kc]; E = H if s == 1 else L
        if S > 0:
            if not trend:
                c = 1
                for z in range(cnt[w] - 1, max(-1, cnt[w] - 61), -1):
                    if abs(E[last[w, z]] - P) <= tol*S: c += 1
                out[k, 0] = st[kc]; out[k, 1] = s; out[k, 2] = P; out[k, 3] = i; out[k, 4] = 0.0; out[k, 5] = c; out[k, 6] = i; k += 1
            else:
                bc = 0; ba = -1; bs = 0.0
                for z in range(cnt[w] - 1, max(-1, cnt[w] - 11), -1):
                    a = last[w, z]; sl = (P - E[a])/(i - a)
                    if sl*s >= 0: continue                      # falling highs, rising lows only
                    good = True
                    for j in range(a + 1, kc):
                        if j != i and (E[j] - (E[a] + sl*(j - a)))*s > 0: good = False; break
                    if not good: continue
                    c = 2
                    for y in range(z + 1, cnt[w]):
                        if abs(E[last[w, y]] - (E[a] + sl*(last[w, y] - a))) <= tol*S: c += 1
                    if c >= bc: bc = c; ba = a; bs = sl         # scanned newest to oldest: a tie goes to the older anchor
                if ba >= 0: out[k, 0] = st[kc]; out[k, 1] = s; out[k, 2] = P; out[k, 3] = i; out[k, 4] = bs; out[k, 5] = bc; out[k, 6] = ba; k += 1
        last[w, cnt[w]] = i; cnt[w] += 1
    return out[:k].copy()

BL = 64
@njit(cache=True)
def blocks(h, l):
    m = (len(h) + BL - 1)//BL; H = np.full(m, -1e300); L = np.full(m, 1e300)
    for i in range(len(h)):
        if h[i] > H[i//BL]: H[i//BL] = h[i]
        if l[i] < L[i//BL]: L[i//BL] = l[i]
    return H, L

@njit(cache=True)
def nxt(E, BE, cn, P, sl, c0, add, d, sg, thr, j, e):
    """First minute from j (before e) at which (E - line)*d reaches thr day moves; e if none. Whole blocks that cannot reach it are skipped."""
    while j < e:
        if j % BL == 0 and j + BL <= e:
            V0 = P + sl*(cn[j] - c0) + add; V1 = P + sl*(cn[j+BL-1] - c0) + add
            if (BE[j//BL]*d - min(V0*d, V1*d))/sg < thr - 1e-6: j += BL; continue
        if (E[j] - (P + sl*(cn[j] - c0) + add))*d/sg >= thr: return j
        j += 1
    return e

@njit(cache=True)
def follow(o, h, l, t, cn, R, S, off, life, b, brk, rev, near, g1):
    """touch[q, z]: -1 not eligible, 0 not touched, 1 touched; bn = back b before through b; fl = after going brk through, on the first return to the line from the far
    side, b on in the new direction before b back through; age = minutes to the touch; m = how far past the line (x) the first run at it got before turning rev away
    (nan if price never came within g1, was already within g1 when the line was known, or had not turned by the end of the line's life)."""
    n = len(h); m_ = len(R); K = len(off); tc = np.full((m_, K), -1, np.int8); bn = np.full((m_, K), -1.0, np.float32); fl = np.full((m_, K), -1.0, np.float32); ag = np.zeros((m_, K), np.int32); mx = np.full(m_, np.nan); BH, BLO = blocks(h, l)
    for q in range(m_):
        s0 = int(R[q, 0]); s = R[q, 1]; P = R[q, 2]; c0 = R[q, 3]; sl = R[q, 4]; sg = S[q]; end = t[s0] + life; e = np.searchsorted(t, end); F_ = h if s > 0 else l; BF = BH if s > 0 else BLO; G_ = l if s > 0 else h; BG = BLO if s > 0 else BH
        for z in range(K):
            if (o[s0] - (P + sl*(cn[s0] - c0)))*s/sg - off[z] > -near: continue
            tc[q, z] = 0; j = nxt(F_, BF, cn, P, sl, c0, s*off[z]*sg, s, sg, 0.0, s0, e)
            if j >= e: continue
            V = P + sl*(cn[j] - c0) + s*off[z]*sg; x = (F_[j] - V)*s/sg
            tc[q, z] = 1; ag[q, z] = j - s0; r = -1.0        # the race is run from the line's price at the touch
            if x >= b: r = 0.0; k = j
            else:
                k = j + 1
                while k < n:
                    hi = ((h[k] if s > 0 else l[k]) - V)*s/sg; lo = ((l[k] if s > 0 else h[k]) - V)*s/sg
                    if hi >= b and lo <= -b: r = 0.5; break
                    if hi >= b: r = 0.0; break
                    if lo <= -b: r = 1.0; break
                    k += 1
            bn[q, z] = r
            if r != 0.0: continue                             # flip: only lines that broke
            k = nxt(F_, BF, cn, P, sl, c0, s*off[z]*sg, s, sg, brk, k, e)          # broken: brk through; that minute cannot also be the return
            if k >= e: continue
            k = nxt(G_, BG, cn, P, sl, c0, s*off[z]*sg, -s, sg, 0.0, k + 1, e)
            if k >= e: continue
            V = P + sl*(cn[k] - c0) + s*off[z]*sg
            if (G_[k] - V)*s/sg <= -b: fl[q, z] = 0.0; continue
            k += 1
            while k < n:
                hi = (F_[k] - V)*s/sg; lo = (G_[k] - V)*s/sg
                if hi >= b and lo <= -b: fl[q, z] = 0.5; break
                if hi >= b: fl[q, z] = 1.0; break
                if lo <= -b: fl[q, z] = 0.0; break
                k += 1
        if (o[s0] - (P + sl*(cn[s0] - c0)))*s/sg > -g1: continue
        top = -1e9; j = nxt(F_, BF, cn, P, sl, c0, 0.0, s, sg, -g1, s0, e)
        while j < n and t[j] < end:
            V = P + sl*(cn[j] - c0); hi = ((h[j] if s > 0 else l[j]) - V)*s/sg; lo = ((l[j] if s > 0 else h[j]) - V)*s/sg
            if top >= -g1 and lo <= top - rev: mx[q] = top; break      # the minute that turns cannot also extend the run
            if hi > top: top = hi
            j += 1
    return tc, bn, fl, ag, mx

def turn_cols(m):
    g = lambda x: (m >= x).astype(float); return np.column_stack([g(-W), g(-W) - g(W), g(-G1), g(-G1) - g(-G0), g(G0), g(G0) - g(G1)])      # nan >= x is False
# columns: 0-5 turn; 6-15 bounce sum/n per line, touched within a day; 16-25 the same, later; 26-35 flip sum/n; 36-45 eligible/touched per line; 46 lines
NC = 47
def cols(tc, bn, fl, ag, mx):
    o = [turn_cols(mx)]
    for a in (ag < AGE, ag >= AGE):
        v = (bn >= 0) & a; o += [np.where(v, bn, 0), v.astype(float)]
    v = fl >= 0; o += [np.where(v, fl, 0), v.astype(float), (tc >= 0).astype(float), (tc == 1).astype(float), np.ones((len(tc), 1))]; return np.hstack(o)

def build(a, tf, kind, bk, sig):
    st, H, L, iH, iL = candles(a['h'], a['l'], bk[tf]); p = np.maximum(st - 1, 0); sc = np.where(sig[st] > 0, sig[st]*a['c'][p], 0.0)      # sigma of the day the candle starts in: earlier days only
    ix, sd = pivots(st, H, L, N); R = lines(st, H, L, ix, sd, sc, kind == 'trend', N, TOL); S = sc[(R[:, 3] + N + 1).astype(np.int64)]
    cn = np.zeros(len(a['h']), np.int64); cn[st[1:]] = 1; return R, S, np.cumsum(cn), (st, H, L)

def table(a, tf, kind, bk, sig):
    R, S, cn, _ = build(a, tf, kind, bk, sig); return R, S, follow(a['o'], a['h'], a['l'], a['t'], cn, R, S, OFF, LIFE[tf]*86400, B, BRK, REV, NEAR, G1)

def agg(R, X, month, lh, kind):
    s = R[:, 0].astype(np.int64); hr = lh[s]; c = np.clip(R[:, 5] - (2 if kind == 'trend' else 1), 0, 2).astype(int); g = month[s]*NG + 2*c + ((hr >= 7) & (hr < 21))
    return np.stack([np.bincount(g, X[:, k], NM*NG) for k in range(NC)], 1).reshape(NM, NG, NC)

np.seterr(all='ignore')
def turn(S): return S[..., 1]/(S[..., 0]*(S[..., 3]/S[..., 2] + S[..., 5]/S[..., 4])/2*(2*W/(G1 - G0)))
def rates(S, k): return S[..., k:k+5]/S[..., k+5:k+10]
def gap(r): return r[..., 0] - r[..., 1:].mean(-1)
def pool(S): return (S[..., 6:11] + S[..., 16:21])/(S[..., 11:16] + S[..., 21:26])
def bounce(S): return gap(pool(S))
def flip(S): return gap(rates(S, 26))
TESTS = {'turn': turn, 'bounce': bounce, 'flip': flip}
