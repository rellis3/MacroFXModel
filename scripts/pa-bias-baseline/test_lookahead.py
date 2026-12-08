"""Future-scramble lookahead test for pa-bias-baseline.

For random decision times t: keep every M1 bar before t, replace every bar at or after t with a distorted copy
(prices scaled by a random factor per bar, highs/lows swapped around), rebuild the whole panel, and check that every
decision-time feature at t is identical. Any feature that reads a bar at or after its decision fails.
Labels are allowed to change (they are the future by design); this checks they DO change, as a positive control.

Run: python scripts/pa-bias-baseline/test_lookahead.py [inst ...]
"""
import sys

import numpy as np
import pandas as pd

import pabias as pb

SEED = 20261208


def scramble_after(m1: pd.DataFrame, t, rng) -> pd.DataFrame:
    m = m1.copy()
    fut = m.index >= t
    f = np.exp(rng.normal(0, 0.02, fut.sum()))
    for c in ("open", "high", "low", "close"):
        m.loc[fut, c] = m.loc[fut, c].values * f
    m.loc[fut, "high"] = m.loc[fut, ["open", "high", "low", "close"]].max(axis=1) * 1.003
    m.loc[fut, "low"] = m.loc[fut, ["open", "high", "low", "close"]].min(axis=1) * 0.997
    return m


def main(keys):
    pb.below_normal()
    rng = np.random.default_rng(SEED)
    fails, checked, label_changed = 0, 0, 0
    for key in keys:
        m1 = pb.load_m1(key)
        base = pb.build_panel(key, m1).set_index("t_dec")
        picks = rng.choice(base.index[200:-30], size=4, replace=False)
        for t in picks:
            alt = pb.build_panel(key, scramble_after(m1, t, rng)).set_index("t_dec")
            a, b = base.loc[t, pb.FEATURE_COLS], alt.loc[t, pb.FEATURE_COLS]
            for c in pb.FEATURE_COLS:
                x, y = a[c], b[c]
                same = (pd.isna(x) and pd.isna(y)) or x == y or (
                    isinstance(x, float) and np.isclose(x, y, rtol=0, atol=0))
                checked += 1
                if not same:
                    fails += 1
                    print(f"FAIL {key} {t} {c}: {x} vs {y}")
            if base.loc[t, "fz5"] != alt.loc[t, "fz5"]:
                label_changed += 1
            print(f"{key} {t}: features identical={all(base.loc[t, c] == alt.loc[t, c] or (pd.isna(base.loc[t, c]) and pd.isna(alt.loc[t, c])) for c in pb.FEATURE_COLS)}"
                  f"  fz5 {base.loc[t, 'fz5']:+.3f} -> {alt.loc[t, 'fz5']:+.3f}")
    print(f"\n{checked} feature checks, {fails} failures; labels changed on {label_changed} of {4 * len(keys)} dates (positive control)")
    sys.exit(1 if fails or label_changed == 0 else 0)


if __name__ == "__main__":
    main(sys.argv[1:] or ["eurusd", "gold", "nq"])
