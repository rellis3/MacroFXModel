"""Tests for ladder.py's LOCK default and regime groupings (forge/LADDER_V2_FAIR_RERUN_PREREG.md).

    python scripts/ladder-v2/test_regime_grouping.py

Synthetic only, no market data. The pure-noise world: every arm is the true sigma times its own independent,
persistent estimation error of the same size, so no arm is better than another. Grouping days on the live arm's own
ratio (the banked 'live' mode) must score the live arm worse than the others; the neutral grouping must not.
"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
os.environ.pop("LADDER_LOCK", None)
os.environ.pop("LADDER_REGIME", None)
import ladder as L  # noqa: E402

FAILS = []


def check(name, ok, detail=""):
    print(f"{'ok  ' if ok else 'FAIL'} {name} {detail}")
    if not ok:
        FAILS.append(name)


def noise_world(seed, n=2600, arms=("A0", "E_a", "E_b", "E_c", "E_d"), err=0.25, phi=0.95, steps=200):
    rng = np.random.default_rng(seed)
    om, al, be = 0.02, 0.08, 0.90
    var = np.empty(n); r = np.empty(n); var[0] = om / (1 - al - be)
    for i in range(n):
        if i:
            var[i] = om + al * r[i - 1] ** 2 + be * var[i - 1]
        r[i] = np.sqrt(var[i]) * rng.standard_normal()
    sig = np.sqrt(var)
    p = np.concatenate([np.zeros((n, 1)), np.cumsum(rng.standard_normal((n, steps)), 1) * (sig / np.sqrt(steps))[:, None]], 1)
    S = pd.DataFrame({"date": pd.bdate_range("2016-01-04", periods=n), "hl": p.max(1) - p.min(1), "oc": np.abs(p[:, -1]),
                      "oh": p.max(1), "ol": -p.min(1)})
    for a in arms:                                   # AR(1) log error, unit variance, independent per arm
        e = np.empty(n); e[0] = rng.standard_normal()
        for i in range(1, n):
            e[i] = phi * e[i - 1] + np.sqrt(1 - phi ** 2) * rng.standard_normal()
        S[a] = sig * np.exp(err * e)
    S["rel"] = S["A0"] / S["A0"].rolling(250, min_periods=60).median().shift(1)
    return S, list(arms)


def scores(S, arms):
    T = L.walk_forward(S, "PCN", "PCN", arms, years=range(2018, 2026), quiet=True, need=L.regime_need(arms, "neutral"))
    R, _ = L.exceed(T, arms)
    out = {g: L.primary(R, np.eye(5)[L.regime_labels(T, arms, g)], np.arange(len(T))) for g in L.REGIMES}
    return T, out


def main():
    # 1. LOCK default is the lockbox; explicit overrides work; past the lockbox warns.
    check("LOCK default = lockbox 2026-08-21", L.LOCK == pd.Timestamp("2026-08-21") == L.LOCKBOX, str(L.LOCK.date()))
    check("LADDER_LOCK earlier date honoured", L.lock_from_env("2025-12-31") == pd.Timestamp("2025-12-31"))
    check("LADDER_LOCK=today is explicit", L.lock_from_env("today") >= L.LOCKBOX)
    env = {k: v for k, v in os.environ.items() if k not in ("LADDER_LOCK", "LADDER_REGIME")}
    cmd = [sys.executable, "-c", f"import sys; sys.path.insert(0, {str(HERE)!r}); import ladder as L; print(L.LOCK.date())"]
    a = subprocess.run(cmd, capture_output=True, text=True, env=env)
    check("fresh import without LADDER_LOCK -> 2026-08-21, no warning", a.stdout.strip() == "2026-08-21" and "WARNING" not in a.stderr,
          a.stdout.strip())
    b = subprocess.run(cmd, capture_output=True, text=True, env={**env, "LADDER_LOCK": "2026-11-30"})
    check("LADDER_LOCK past the lockbox warns on stderr", b.stdout.strip() == "2026-11-30" and "past the lockbox" in b.stderr)
    c = subprocess.run(cmd, capture_output=True, text=True, env={**env, "LADDER_REGIME": "bogus"})
    check("unknown LADDER_REGIME refused", c.returncode != 0)

    # 2. primary(): per-arm labels that are all the same give the shared-label answer.
    rng = np.random.default_rng(1)
    R = (rng.random((500, 3, 6)) < 0.2).astype(float); q = rng.integers(0, 5, 500)
    p2 = L.primary(R, np.eye(5)[q], np.arange(500)); p3 = L.primary(R, np.eye(5)[np.column_stack([q] * 3)], np.arange(500))
    check("own primary with identical labels == shared primary", np.allclose(p2, p3))

    # 3. Pure-noise world: live grouping penalises the live arm, neutral and own do not.
    gaps = {g: [] for g in L.REGIMES}
    worst = {g: 0 for g in L.REGIMES}
    worlds = range(11, 23)
    for seed in worlds:
        S, arms = noise_world(seed)
        T, sc = scores(S, arms)
        if seed == 11:
            check("rel_A0 is the live rel", np.allclose(T["rel_A0"], T["rel"]))
        for g, p in sc.items():
            gaps[g].append(float(p[0] - np.mean(p[1:])))
            worst[g] += int(np.argmax(p) == 0)
    m = {g: float(np.mean(v)) for g, v in gaps.items()}
    print(f"  A0 minus mean of the other arms (pp), {len(worlds)} noise worlds:",
          {g: [round(x, 2) for x in v] for g, v in gaps.items()})
    print("  worlds where A0 is the worst arm:", worst)
    n = len(worlds)
    check("live grouping penalises the live arm on pure noise (mean gap >= 2pp, A0 worst in >= 80% of worlds)",
          m["live"] >= 2.0 and worst["live"] >= 0.8 * n, f"{m['live']:+.2f}, worst {worst['live']}/{n}")
    for g in ("neutral", "own"):
        check(f"{g} grouping does not (|mean gap| < 0.25 x live gap, A0 worst in <= 50% of worlds; 20% expected)",
              abs(m[g]) < 0.25 * m["live"] and worst[g] <= 0.5 * n, f"{m[g]:+.2f}, worst {worst[g]}/{n}")

    # 4. Lookahead: changing the future does not change past regime ratios.
    S, arms = noise_world(21, n=1500)
    W = S.copy(); L.add_regime_cols(W, arms)
    S2 = S.copy(); S2.loc[1000:, arms] *= 3.0
    W2 = S2.copy(); L.add_regime_cols(W2, arms)
    cols = ["rel_neutral"] + [f"rel_{a}" for a in arms]
    check("regime ratios before a change ignore it",
          np.allclose(W.loc[:999, cols].to_numpy(), W2.loc[:999, cols].to_numpy(), equal_nan=True))
    check("...and the change does move them after", not np.allclose(W.loc[1001:, "rel_neutral"], W2.loc[1001:, "rel_neutral"]))
    print("FAILED: " + ", ".join(FAILS) if FAILS else "all passed")
    sys.exit(1 if FAILS else 0)


if __name__ == "__main__":
    main()
