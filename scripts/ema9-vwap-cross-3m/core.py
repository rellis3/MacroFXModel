"""Fast numpy core for the ema9-vwap-cross-3m controls (same rule as engine.py).

engine.py is the readable reference implementation; this module is the same rule
on plain numpy arrays so the 500-draw placebos finish in minutes. core_matches()
in score.py asserts the two agree trade-for-trade on the real data.
"""
import numpy as np

ALPHA = 2.0 / 10.0  # EMA9


def ema9(c: np.ndarray, alpha: float = ALPHA) -> np.ndarray:
    e = np.empty_like(c)
    e[0] = c[0]
    for i in range(1, len(c)):
        e[i] = e[i - 1] + alpha * (c[i] - e[i - 1])
    return e


def vwap_ohlc4(o, h, l, c, w=None) -> np.ndarray:
    p = (o + h + l + c) / 4.0
    if w is None:
        return np.cumsum(p) / np.arange(1, len(p) + 1)
    return np.cumsum(p * w) / np.cumsum(w)


def simulate(o, h, l, c, e, v, fill="honest", exit_rule="close", warmup=9, reverse=False):
    """Returns (sides, entry_px, exit_px, entry_i, exit_i) as lists for one session."""
    n = len(c)
    diff = np.sign(e - v)
    diff[~np.isfinite(diff)] = 0.0   # a shifted anchor has no VWAP before its anchor bar
    if reverse:
        diff = -diff                 # the genuine mirror: re-run the rule on the opposite side,
                                     # so a side-dependent exit follows the flipped side too
    pos, epx, ei = 0, 0.0, -1
    sides, px0, px1, i0, i1 = [], [], [], [], []

    def shut(i, px):
        nonlocal pos, epx, ei
        sides.append(pos); px0.append(epx); px1.append(px); i0.append(ei); i1.append(i)
        pos, epx, ei = 0, 0.0, -1

    for t in range(1, n):
        last = t == n - 1
        if pos != 0 and not last:
            if exit_rule == "cross":
                hit, px = False, c[t]      # always-in: only the opposite cross or the close flattens
            elif exit_rule == "close":
                hit = (pos == 1 and c[t] < e[t]) or (pos == -1 and c[t] > e[t])
                px = c[t] if fill == "optimistic" else o[t + 1]
            elif exit_rule == "wick_honest":
                # same trigger as "wick", but the fill is the NEXT bar's open, so nothing is
                # priced off a level that was only knowable at this bar's close
                hit = (pos == 1 and l[t] <= e[t]) or (pos == -1 and h[t] >= e[t])
                px = o[t + 1]
            else:
                # "wick": OPTIMISTIC BY CONSTRUCTION -- it fills at e[t], an EMA value knowable
                # only at the close of bar t, and assumes the touch came before that close
                # (in-bar lookahead, data-rules item 4). Descriptive upper bound only.
                hit = (pos == 1 and l[t] <= e[t]) or (pos == -1 and h[t] >= e[t])
                px = e[t]
            if hit:
                shut(t, px)
        if (not last) and t >= warmup and diff[t] != 0 and diff[t] != diff[t - 1]:
            side = int(diff[t])
            if pos != side:
                px = c[t] if fill == "optimistic" else o[t + 1]
                if pos != 0:
                    shut(t, px)
                pos, epx, ei = side, px, t
        if last and pos != 0:
            shut(t, c[t])
    return (np.array(sides, dtype=float), np.array(px0), np.array(px1),
            np.array(i0, dtype=int), np.array(i1, dtype=int))


def trade_bp(sides, px0, px1):
    if len(sides) == 0:
        return np.array([])
    return sides * np.log(px1 / px0) * 1e4
