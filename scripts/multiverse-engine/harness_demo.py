"""Demo harnesses for the power oracle (prereg Q2). A harness plug-in exposes:

    signal(u, t) -> array [n_inst] in {-1, 0, +1}, from sessions BEFORE t only (used for edge injection)
    run(u, rng) -> dict(effect=float, p=float)    the study's own statistic and p-value on universe u

`clean`: signal = sign of the previous session's return; statistic = mean over dates of the cross-instrument mean
of signal x r / sigma_pt; p from a date-block bootstrap (blocks of 20, B = 400), two-sided.
`leaky`: the same, except the signal is the sign of the SAME session's return (it reads its own close). It must be
caught: on zero-edge universes it 'finds' an edge every time.
"""
from __future__ import annotations

import numpy as np

B = 400
BLOCK = 20


def _lag_sign(u, t):
    if t == 0:
        return np.zeros(len(u.panel.insts))
    prev = np.where(u.panel.has[:, u.idx[t - 1]], u.r_at(t - 1), 0.0)
    return np.sign(np.nan_to_num(prev))


def _stat(u, rng, sides):
    r = u.r; sig = u.sigma_pt(); has = u.has
    z = np.where(has & np.isfinite(sig) & (sig > 0), sides * np.nan_to_num(r) / np.where(sig > 0, sig, 1), np.nan)
    with np.errstate(all="ignore"):
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", RuntimeWarning)
            x = np.nanmean(z, axis=0)
    x = x[np.isfinite(x)]
    n = len(x); est = float(x.mean())
    nb = int(np.ceil(n / BLOCK))
    boots = np.array([np.concatenate([x[s:s + BLOCK] for s in rng.integers(0, n - BLOCK + 1, nb)])[:n].mean()
                      for _ in range(B)])
    se = boots.std(ddof=1)
    from scipy.stats import norm
    p = float(2 * norm.sf(abs(est) / se)) if se > 0 else 1.0
    return dict(effect=est, p=p, se=float(se))


class clean:
    name = "clean"
    signal = staticmethod(_lag_sign)

    @staticmethod
    def run(u, rng):
        r = np.where(u.has, np.nan_to_num(u.r), 0.0)
        sides = np.sign(np.concatenate([np.zeros((r.shape[0], 1)), r[:, :-1]], axis=1))
        return _stat(u, rng, sides)


class leaky:
    name = "leaky"
    signal = staticmethod(_lag_sign)

    @staticmethod
    def run(u, rng):
        sides = np.sign(np.nan_to_num(u.r))      # the session's own close: lookahead
        return _stat(u, rng, sides)


HARNESSES = {"clean": clean, "leaky": leaky}
