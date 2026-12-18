"""vts-touch-calibration: the recalibration layer, the gap statistic and the date-block bootstrap.

Pre-registration: forge/VTS_TOUCH_CALIBRATION_PREREG.md (2026-12-16, seed 20261216).

The study asks whether the vol-line touch odds can be made honest in the large without losing their ranking. This
module holds the parts every gate shares; the gates themselves are g4_control.py (positive control), g5_placebo.py
(shuffled placebo and the MDE) and, after them, the real run.

NOT A SECOND COPY OF THE CORE: the calibration gap and the lift bootstrap are imported from the research chain
(`be1_base_engine.calib` / `.score`), so this study is scored by the same statistic that flagged the markets in book
sections 52-54. Only the recalibration layer itself is new, because nothing in the repo fits one.

The layer, all fitted by minimising negative log-likelihood on the calibration window only:
  temperature  3-class, 1 parameter   P' ∝ P**(1/T)                     PRIMARY for which-way (minimal DOF first)
  vector       3-class, 6 parameters  P' = softmax(w*log(P) + b)        alternate, reported, never rescues a fail
  platt        binary, 2 parameters   p' = sigmoid(a*logit(p) + b)      PRIMARY for the big-move odds
  isotonic     binary, non-parametric                                   alternate, reported

A monotone rescale leaves the ranking alone, so refinement is unchanged and only the calibration term of the log
score can move. That is the point: G3 checks the lift did not fall, and the mirror is that a layer must not buy a
smaller gap by flattening toward the base rate.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
CHAIN = ROOT / "scripts" / "vol-term-structure"

SEED = 20261216          # the prereg's seed, one for every script in this study
BOOT = 2000              # the prereg's resample count (the chain's own score() uses 1000)
EPS = 1e-12


def chain():
    """be1_base_engine, imported the way be10_which_return.py does it (argv and BE1_GAP set before the import)."""
    import os
    if str(CHAIN) not in sys.path:
        sys.path.insert(0, str(CHAIN))
    keep = sys.argv[:]
    sys.argv = ["be1", "final", "touch", "qlike"]
    os.environ.setdefault("BE1_GAP", "off")
    try:
        import be1_base_engine as B
        return B
    finally:
        sys.argv = keep


# ---------------------------------------------------------------- the layer

def _softmax(z):
    z = z - z.max(axis=1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(axis=1, keepdims=True)


def _nll3(P, y):
    return -np.log(np.clip(P[np.arange(len(y)), y], EPS, 1.0)).mean()


def temp_fit(P, y, lo=0.2, hi=12.0):
    """One temperature on the log-probabilities. Golden-section on a convex-in-practice 1-D NLL; no scipy needed."""
    L = np.log(np.clip(P, EPS, 1.0))
    f = lambda T: _nll3(_softmax(L / T), y)
    g = (np.sqrt(5) - 1) / 2
    a, b = lo, hi
    c, d = b - g * (b - a), a + g * (b - a)
    fc, fd = f(c), f(d)
    for _ in range(80):
        if fc < fd:
            b, d, fd = d, c, fc
            c = b - g * (b - a); fc = f(c)
        else:
            a, c, fc = c, d, fd
            d = a + g * (b - a); fd = f(d)
        if b - a < 1e-6:
            break
    T = float((a + b) / 2)
    temp_fit.hit_bound = bool(T < lo + 1e-3 or T > hi - 1e-3)
    return T


def temp_apply(P, T):
    return _softmax(np.log(np.clip(P, EPS, 1.0)) / T)


def vec_fit(P, y, iters=400, lr=0.5):
    """Diagonal vector scaling: 3 scales + 3 biases, plain gradient descent on the NLL (convex in w, b)."""
    L = np.log(np.clip(P, EPS, 1.0))
    w, b = np.ones(3), np.zeros(3)
    Y = np.zeros_like(L); Y[np.arange(len(y)), y] = 1.0
    for _ in range(iters):
        Q = _softmax(L * w + b)
        G = (Q - Y) / len(y)
        w -= lr * (G * L).sum(0)
        b -= lr * G.sum(0)
    return float(w[0]), float(w[1]), float(w[2]), float(b[0]), float(b[1]), float(b[2])


def vec_apply(P, p):
    w, b = np.array(p[:3]), np.array(p[3:])
    return _softmax(np.log(np.clip(P, EPS, 1.0)) * w + b)


def _logit(p):
    p = np.clip(p, 1e-6, 1 - 1e-6)
    return np.log(p / (1 - p))


def platt_fit(p, y, iters=800, lr=0.5):
    z = _logit(p)
    a, b = 1.0, 0.0
    for _ in range(iters):
        q = 1 / (1 + np.exp(-(a * z + b)))
        g = (q - y) / len(y)
        a -= lr * (g * z).sum()
        b -= lr * g.sum()
    return float(a), float(b)


def platt_apply(p, ab):
    return 1 / (1 + np.exp(-(ab[0] * _logit(p) + ab[1])))


def iso_fit(p, y):
    from sklearn.isotonic import IsotonicRegression
    return IsotonicRegression(out_of_bounds="clip", y_min=0.0, y_max=1.0).fit(p, y)


def iso_apply(p, m):
    return np.clip(m.predict(p), 1e-6, 1 - 1e-6)


LAYER3 = {"temperature": (temp_fit, temp_apply), "vector": (vec_fit, vec_apply)}
LAYER2 = {"platt": (platt_fit, platt_apply), "isotonic": (iso_fit, iso_apply)}


# ------------------------------------------------------- gap and bootstrap

def gap3(B, y, P):
    """be10_which_return.gaps(): the chain's decile gap on each outcome one-vs-rest, and the worst of the three."""
    g = [B.calib((y == k).astype(int), P[:, k])["mean_abs_gap_pp"] for k in range(P.shape[1])]
    return {"through": g[0], "rejected": g[1], "neither": g[2], "worst": max(g)}


def gap2(B, y, p):
    return B.calib(y.astype(int), p)["mean_abs_gap_pp"]


def _worst3(y, P):
    """The same statistic as gap3 but without the chain (used inside the bootstrap, where speed matters)."""
    out = 0.0
    for k in range(P.shape[1]):
        p, yy = P[:, k], (y == k).astype(float)
        q = np.quantile(p, np.linspace(0, 1, 11))
        b = np.clip(np.searchsorted(q[1:-1], p, side="right"), 0, 9)
        tot = 0.0
        for j in range(10):
            m = b == j
            n = int(m.sum())
            if n:
                tot += abs(p[m].mean() * 100 - yy[m].mean() * 100) * n
        out = max(out, tot / len(y))
    return out


def _worst2(y, p):
    q = np.quantile(p, np.linspace(0, 1, 11))
    b = np.clip(np.searchsorted(q[1:-1], p, side="right"), 0, 9)
    tot = 0.0
    for j in range(10):
        m = b == j
        n = int(m.sum())
        if n:
            tot += abs(p[m].mean() * 100 - y[m].mean() * 100) * n
    return tot / len(y)


def _poscol(P):
    """The positive-class probability, whether it arrives as (n,2) engine odds, an (n,1) column, or a flat vector."""
    P = np.asarray(P, float)
    return P[:, 1] if (P.ndim == 2 and P.shape[1] == 2) else P.reshape(-1)


def boot_gap(dates, y, P_raw, P_cal, half, K=3, B_=BOOT, seed=SEED):
    """Date-block bootstrap of the gap REDUCTION (raw - recalibrated), in pp. Positive = the layer helped.

    Dates are the block, as everywhere in this family: touches inside a session are correlated. The deciles are
    recomputed inside every replicate, because the bins are data-dependent and fixing them would understate the spread.
    """
    f = _worst3 if K == 3 else _worst2
    if K != 3:                      # binary: accept (n,2) odds, a column vector, or a flat one
        P_raw, P_cal, y = _poscol(P_raw), _poscol(P_cal), np.asarray(y).reshape(-1)
    ud, inv = np.unique(dates, return_inverse=True)
    by = [np.where(inv == i)[0] for i in range(len(ud))]
    raw, cal = f(y, P_raw), f(y, P_cal)
    rng = np.random.default_rng(seed)
    draws = np.empty(B_)
    for i in range(B_):
        pick = rng.integers(0, len(ud), len(ud))
        ix = np.concatenate([by[j] for j in pick])
        draws[i] = f(y[ix], P_raw[ix]) - f(y[ix], P_cal[ix])
    h = dates < half
    halves = []
    for m in (h, ~h):
        halves.append(round(float(f(y[m], P_raw[m]) - f(y[m], P_cal[m])), 3) if m.sum() > 50 else None)
    o = {"n": int(len(y)), "gap_raw": round(float(raw), 3), "gap_cal": round(float(cal), 3),
         "reduction_pp": round(float(raw - cal), 3),
         "ci": [round(float(np.percentile(draws, 2.5)), 3), round(float(np.percentile(draws, 97.5)), 3)],
         "halves": halves, "se": round(float(draws.std(ddof=1)), 4)}
    # G1 as registered: reduction >= 0.5 pp, 95% range clear of 0, both halves the same sign
    o["clear_of_zero"] = bool(o["ci"][0] > 0)
    o["both_halves"] = bool(all(x is not None and x > 0 for x in halves))
    o["material"] = bool(o["reduction_pp"] >= 0.5)
    o["G1"] = bool(o["clear_of_zero"] and o["both_halves"] and o["material"])
    return o


def mde_from_se(se, alpha=0.05, power=0.80):
    """MDE for a two-sided test at this alpha and power, from a bootstrap SE (the template's mdeFromCI)."""
    from math import sqrt
    # z(1-alpha/2) = 1.959964, z(power) = 0.841621 -> 2.801585 for 80% power at 5%
    z = {(0.05, 0.80): 2.801585, (0.05, 0.90): 3.241516}.get((alpha, power))
    if z is None:
        raise ValueError("register the alpha/power pair before using it")
    return round(float(z * se), 4)


def floor_from_P(y_dummy_shape_P, reps=40, seed=SEED, K=3):
    """The gap statistic's own NOISE FLOOR for this market, by parametric bootstrap (amendment A1, PRE-RESULTS).

    A decile gap on PERFECTLY calibrated probabilities is not 0: each decile's happened-share is a finite sample, so
    the statistic reads some gap even when the model is exactly right. The floor depends on n, on the base rates and
    on how spread out the probabilities are, so it is computed from THIS market's own fitted P: draw y ~ P (which
    makes P true by construction) and recompute the worst gap.

    A market's measured gap is only evidence of miscalibration above this floor, and G2's 3.0 pp bar must be read
    against it: on 8,500 rows the floor is already over 1 pp.
    """
    P = np.asarray(y_dummy_shape_P)
    rng = np.random.default_rng(seed)
    vals = []
    for _ in range(reps):
        u = rng.random(len(P))
        if K == 3:
            y = (u[:, None] > np.cumsum(P, axis=1)).sum(axis=1).clip(0, P.shape[1] - 1)
            vals.append(_worst3(y, P))
        else:
            p = _poscol(P)
            vals.append(_worst2((u < p).astype(float), p))
    return {"reps": reps, "median_pp": round(float(np.median(vals)), 3), "p90_pp": round(float(np.percentile(vals, 90)), 3)}


def null_from_P(dates, P, half, method="temperature", reps=25, seed=SEED, K=3):
    """The CALIBRATED-INPUT NULL (amendment A2): draw y ~ P, so P is true by construction and the honest gap
    reduction is 0, then fit and apply the layer exactly as the real run does and measure what it reports anyway.

    This is where the study's MDE comes from. It reads no real setup outcome, and unlike the shuffled placebo it
    holds the probabilities at their real spread and the sample at its real size, so the spread it measures is the
    spread the real statistic has when there is nothing to find.
    """
    fit, apply_ = (LAYER3 if K == 3 else LAYER2)[method]
    P = np.asarray(P)
    cal = np.asarray(dates) < half            # fit on the calibration side, measure on the other, as the real run does
    te = ~cal
    rng = np.random.default_rng(seed)
    red = []
    for _ in range(reps):
        u = rng.random(len(P))
        if K == 3:
            y = (u[:, None] > np.cumsum(P, axis=1)).sum(axis=1).clip(0, P.shape[1] - 1)
            par = fit(P[cal], y[cal])
            red.append(_worst3(y[te], P[te]) - _worst3(y[te], apply_(P[te], par)))
        else:
            p = _poscol(P)
            y = (u < p).astype(float)
            par = fit(p[cal], y[cal])
            red.append(_worst2(y[te], p[te]) - _worst2(y[te], apply_(p[te], par)))
    red = np.asarray(red)
    se = float(red.std(ddof=1))
    return {"reps": reps, "mean_reduction_pp": round(float(red.mean()), 4),
            "p2.5": round(float(np.percentile(red, 2.5)), 4), "p97.5": round(float(np.percentile(red, 97.5)), 4),
            "se": round(se, 4), "mde_pp": mde_from_se(se)}


def temp_rv_fit(P, y, rv, lo=0.2, hi=12.0):
    """H2, the regime-aware layer: one temperature that moves with rvday, T(x) = exp(a + b*x).

    The engine already has rvday as an INPUT. This asks the different question of whether its MISCALIBRATION depends
    on it - whether the odds are too sure of themselves when the day has been busy, or when it has been quiet.
    """
    L = np.log(np.clip(P, EPS, 1.0))
    x = np.asarray(rv, float)
    x = np.clip((x - np.nanmedian(x)) / (np.nanstd(x) + 1e-9), -4, 4)
    x = np.nan_to_num(x)

    def nll(a, b):
        T = np.clip(np.exp(a + b * x), lo, hi)[:, None]
        return _nll3(_softmax(L / T), y)

    a, b, step = 0.0, 0.0, 0.25           # coordinate descent; the surface is smooth and 2-D
    for _ in range(60):
        for _ in range(12):
            if nll(a + step, b) < nll(a, b): a += step
            elif nll(a - step, b) < nll(a, b): a -= step
            else: break
        for _ in range(12):
            if nll(a, b + step) < nll(a, b): b += step
            elif nll(a, b - step) < nll(a, b): b -= step
            else: break
        step *= 0.7
    return (float(a), float(b), float(np.nanmedian(np.asarray(rv, float))), float(np.nanstd(np.asarray(rv, float)) + 1e-9))


def temp_rv_apply(P, par, rv):
    a, b, med, sd = par
    x = np.nan_to_num(np.clip((np.asarray(rv, float) - med) / sd, -4, 4))
    T = np.clip(np.exp(a + b * x), 0.2, 12.0)[:, None]
    return _softmax(np.log(np.clip(P, EPS, 1.0)) / T)
