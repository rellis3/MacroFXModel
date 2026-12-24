"""vwap-return-clock: how long until price is back at the session VWAP? (forge/VWAP_RETURN_CLOCK_PREREG.md)

X = price - VWAP. VWAP absorbs each minute's trade: dVWAP = (v/V) X, so even when price is a pure random walk
    dX = sigma dW - (dV/V) X            (V = volume so far today)
and with a pull kappa on price itself, measured on the volatility clock tau (tau runs 0 -> 1 over a session),
    dX = sigma dW - (dV/V + kappa dtau) X.
With G = V exp(kappa tau), G X is a driftless walk run on the clock  int G^2 dsigma^2, so the reflection principle gives
    P(back at VWAP within T) = 2 Phi( -|X0| G0 / sqrt(sum_{next T} G^2 sigma^2) ).
  M0  G = 1                     random walk, VWAP frozen
  M1  G = V                     random walk, VWAP catching up. No reversion in price at all.
  M2  G = V exp(kappa tau)      the same plus a pull on price, kappa fitted on the training years
Volatility after a stretch is the usual variance for each minute of the day, scaled by today's level and by the last 30
minutes, the latter fading with a half-life (vol_fit, fitted on realised variance in the training years, never on returns
to VWAP). A first version held today's level constant and gave kappa about -1 on scrambled data, where it must be 0.
Each model gets its own fitted volatility scale s, so kappa cannot win by mending a volatility bias.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import minimize
from scipy.special import ndtr

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/vwap-return-clock"
SEED = 20261224
N = 1320                       # London minutes 00:00-22:00
HZ = (30, 60, 120, 240)
KS = (1.0, 2.0)                # stretch, in units of sigma_v
NHIST, WARM, LAST = 20, 60, 1200   # sessions of history; first / last decision minute
TRAIN_END, CUT = 2020, pd.Timestamp("2026-08-21")


def load(sym):
    """Session matrices (days x 1320): log o/h/l/c relative to the day's open, volume, and a traded flag."""
    m = pd.read_parquet(ROOT / f"analysis/output/nt8/continuous/{sym}_1m_unadj.parquet")
    m["t"] = pd.to_datetime(m["timestamp"], utc=True) - pd.Timedelta(minutes=1)          # NT8 stamps the close
    lt = m["t"].dt.tz_convert("Europe/London")
    mn = (lt.dt.hour * 60 + lt.dt.minute).to_numpy()
    day = lt.dt.tz_localize(None).dt.normalize()
    k = (mn < N) & (lt.dt.dayofweek < 5).to_numpy() & (day <= CUT).to_numpy()
    m, mn, day = m[k], mn[k], day[k]
    days, di = np.unique(day.to_numpy(), return_inverse=True)
    A = {}
    for c in ("open", "high", "low", "close", "volume"):
        a = np.full((len(days), N), np.nan); a[di, mn] = m[c].to_numpy(float); A[c] = a
    con = pd.Series(m["contract"].to_numpy()).groupby(di).nunique().to_numpy()
    n = np.isfinite(A["close"]).sum(1)
    ok = (n >= 1100) & (con == 1) & np.isfinite(A["close"][:, :5]).any(1)               # full days, no roll inside
    A = {c: a[ok] for c, a in A.items()}
    days = pd.DatetimeIndex(days[ok])
    tr = np.isfinite(A["close"])
    c = pd.DataFrame(A["close"]).ffill(axis=1).bfill(axis=1).to_numpy()
    for x in ("open", "high", "low"):
        A[x] = np.where(tr, A[x], c)
    o = A["open"][:, :1]
    return dict(sym=sym, days=days, o=np.log(A["open"] / o), h=np.log(A["high"] / o), l=np.log(A["low"] / o),
                c=np.log(c / o), v=np.nan_to_num(A["volume"]), dropped=int((~ok).sum()))


def flip(D, rng):
    """Random walk twin: each minute keeps its size, range, volume and time of day; only its direction is redrawn."""
    pc = np.c_[np.zeros(len(D["c"])), D["c"][:, :-1]]
    s = rng.integers(0, 2, D["c"].shape) * 2 - 1
    r, h, l, o = (D[k] - pc for k in "chlo")
    c = np.cumsum(s * r, 1)
    p = np.c_[np.zeros(len(c)), c[:, :-1]]
    return {**D, "c": c, "o": p + s * o, "h": p + np.where(s > 0, h, -l), "l": p + np.where(s > 0, l, -h)}


def prior_mean(a, n):
    """Mean of the previous n rows (not this one)."""
    cs = np.cumsum(np.r_[np.zeros((1,) + a.shape[1:]), a], 0)
    out = np.full(a.shape, np.nan)
    out[n:] = (cs[n:-1] - cs[:-n - 1]) / n
    return out


def states(D):
    """One row per fresh stretch: first bar close >= k sigma_v from VWAP since the last VWAP touch. All inputs use
    bars up to and including that close; outcomes use later bars against the VWAP of the bar before."""
    c, h, l, v = D["c"], D["h"], D["l"], D["v"]
    nd = len(c)
    px = (h + l + c) / 3
    V = np.cumsum(v, 1)
    vw = np.where(V > 0, np.cumsum(px * v, 1) / np.maximum(V, 1e-9), px)
    r2 = np.diff(np.c_[np.zeros(nd), c], axis=1) ** 2
    rms = np.sqrt(np.mean((px - vw) ** 2, 1))
    sv = pd.Series(rms).rolling(NHIST).median().shift(1).to_numpy()
    pv, pr = prior_mean(v, NHIST), prior_mean(r2, NHIST)                                # volume and variance by minute
    ker = np.ones(15) / 15
    sm = lambda a: np.apply_along_axis(lambda x: np.convolve(np.pad(x, 7, mode="edge"), ker, "valid"), 1, a)
    pv[NHIST:], pr[NHIST:] = sm(pv[NHIST:]), sm(pr[NHIST:])
    line = np.c_[vw[:, :1], vw[:, :-1]]                                                 # VWAP known before the bar
    touch = (h >= line) & (l <= line)
    side = np.sign(c - vw)
    crossed = touch | (side != np.c_[side[:, :1], side[:, :-1]])
    rows, VAR, VOL, RVF = [], [], [], []
    H = max(HZ)
    for i in range(NHIST, nd):
        if not (sv[i] > 0) or not np.isfinite(pv[i]).all():
            continue
        x = c[i] - vw[i]
        z = np.abs(x) / sv[i]
        ct = np.flatnonzero(crossed[i])
        ep = np.cumsum(crossed[i])
        cr, cv = np.cumsum(r2[i]), np.cumsum(pr[i])
        for k in KS:
            hit = np.flatnonzero((z >= k) & ~crossed[i])
            if not len(hit):
                continue
            _, first = np.unique(ep[hit], return_index=True)
            for j in hit[first]:
                if j < WARM or j > LAST or V[i, j] <= 0:
                    continue
                lvl = np.sqrt(cr[j] / max(cv[j], 1e-18)) ** 2                           # today's variance vs the usual so far
                loc = (cr[j] - cr[j - 30]) / max(cv[j] - cv[j - 30], 1e-18)             # the same, last 30 minutes
                nx = ct[np.searchsorted(ct, j, side="right"):]
                tt = int(nx[0] - j) if len(nx) else 9999
                fut = slice(j + 1, j + 1 + H)
                a = np.zeros(H); b = np.zeros(H)
                pa, pb = pr[i, fut], pv[i, fut] * V[i, j] / max(pv[i, :j + 1].sum(), 1e-9)
                a[:len(pa)], b[:len(pb)] = pa, pb
                mir = 2 * c[i, j] - vw[i, j]                                            # same distance, away from VWAP
                far = (h[i, j + 1:] >= mir) if x[j] > 0 else (l[i, j + 1:] <= mir)
                near = (l[i, j + 1:] <= vw[i, j]) if x[j] > 0 else (h[i, j + 1:] >= vw[i, j])
                t1 = lambda q: int(np.argmax(q)) + 1 if q.any() else 9999
                rows.append((i, j, k, abs(x[j]), V[i, j], pr[i].sum(), tt, t1(near), t1(far), z[j],
                             np.log(max(lvl, 1e-3)), np.log(max(loc, 1e-3))))
                VAR.append(a); VOL.append(b)
                RVF.append([cr[min(j + T, N - 1)] - cr[j] for T in HZ])
    S = pd.DataFrame(rows, columns=["day", "min", "k", "x", "V", "rv", "t_vwap", "t_frozen", "t_mirror", "z", "llvl", "lloc"])
    S["date"] = D["days"][S["day"]]
    return S, np.array(VAR, np.float64), np.array(VOL, np.float64), np.array(RVF)


def vol_path(S, PR, p):
    """Forecast variance for each later minute. p = (level weight, local weight, log half-life in minutes, constant)."""
    lv, lo = S["llvl"].to_numpy()[:, None], S["lloc"].to_numpy()[:, None]
    fade = 0.5 ** (np.arange(1, PR.shape[1] + 1)[None] / np.exp(p[2]))
    return PR * np.exp(p[3] + p[0] * lv + p[1] * (lo - lv) * fade)


def vol_fit(S, PR, RVF):
    ok = np.array([(S["min"] + T < N).to_numpy() for T in HZ]).T & (RVF > 0)

    def ql(p):
        f = np.maximum(np.cumsum(vol_path(S, PR, p), 1)[:, [T - 1 for T in HZ]], 1e-20)
        q = np.where(ok, RVF / f - np.log(np.where(ok, RVF / f, 1.0)) - 1, 0)
        return q.sum() / ok.sum()
    r = minimize(ql, [0.7, 0.5, np.log(60), 0.0], method="Nelder-Mead", options=dict(xatol=1e-3, fatol=1e-7, maxiter=600))
    return r.x


def outcomes(S, col="t_vwap"):
    """Hits at each horizon; NaN when the horizon runs past 22:00 London (known in advance, so no selection)."""
    y = np.array([(S[col] <= T).to_numpy(float) for T in HZ]).T
    y[np.array([(S["min"] + T >= N).to_numpy() for T in HZ]).T] = np.nan
    return y


def prob(S, VAR, VOL, model, s=1.0, kappa=0.0, hz=HZ):
    x, V0 = S["x"].to_numpy()[:, None], S["V"].to_numpy()[:, None]
    G2 = 1.0
    if model != "M0":
        G2 = ((V0 + np.cumsum(VOL, 1)) / V0) ** 2
    if model == "M2":
        tau = np.cumsum(VAR, 1) / S["rv"].to_numpy()[:, None]
        G2 = G2 * np.exp(np.clip(2 * kappa * tau, -50, 50))
    clock = np.cumsum(G2 * VAR, 1)[:, [T - 1 for T in hz]]
    return 2 * ndtr(-x / (s * np.sqrt(np.maximum(clock, 1e-20))))


def fit(S, VAR, VOL, y, model):
    ok = np.isfinite(y)

    def loss(p):
        q = np.clip(prob(S, VAR, VOL, model, np.exp(p[0]), p[1] if len(p) > 1 else 0.0), 1e-4, 1 - 1e-4)
        return -np.where(ok, np.nan_to_num(y) * np.log(q) + (1 - np.nan_to_num(y)) * np.log(1 - q), 0).sum() / ok.sum()
    r = minimize(loss, [0.0, 0.0] if model == "M2" else [0.0], method="Nelder-Mead", options=dict(xatol=1e-3, fatol=1e-7))
    return dict(s=float(np.exp(r.x[0])), kappa=float(r.x[1]) if model == "M2" else 0.0)


def evaluate(D, col="t_vwap"):
    """Fit on the training years, score on the test years. Returns fits, test states, and per-row squared errors."""
    S, PR, VOL, RVF = states(D)
    y = outcomes(S, col)
    tr = (S["date"].dt.year <= TRAIN_END).to_numpy()
    vp = vol_fit(S[tr], PR[tr], RVF[tr])
    VAR = vol_path(S, PR, vp)
    fits, P = {"vol": [float(x) for x in vp]}, {}
    for m in ("M0", "M1", "M2"):
        fits[m] = fit(S[tr], VAR[tr], VOL[tr], y[tr], m)
        P[m] = prob(S[~tr], VAR[~tr], VOL[~tr], m, **fits[m])
    k, base = S["k"].to_numpy(), np.zeros_like(P["M0"])
    for q in KS:
        base[k[~tr] == q] = np.nanmean(y[tr & (k == q)], 0)
    P["B"] = base
    return fits, S[~tr].reset_index(drop=True), y[~tr], P, dict(train=S[tr], ytr=y[tr])


def skill(y, P, a, b, w=None):
    """Brier skill of model a over b, all horizons pooled: 1 - BS(a) / BS(b)."""
    ea, eb = np.nansum((P[a] - y) ** 2, 1), np.nansum((P[b] - y) ** 2, 1)
    w = np.ones(len(ea)) if w is None else w
    return 1 - (w * ea).sum() / (w * eb).sum()
