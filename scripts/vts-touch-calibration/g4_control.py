"""G4, the positive control (vts-touch-calibration, prereg section 4).

    python scripts/vts-touch-calibration/g4_control.py

Registered as a gate that BLOCKS every verdict word: "Synthetic probabilities drawn with a KNOWN temperature
T0 in {1.3, 1.6} must be recovered within the bootstrap range; and on already-calibrated synthetic probabilities the
layer must return T ~ 1 (range covering 1) and NO gap reduction. Failing either voids the study."

Known answer from outside the pipeline. Plant P[k] proportional to q[k]**T0 on true probabilities q, so that
temperature scaling at T = T0 returns exactly q:  softmax(log(P)/T) ∝ q**(T0/T). Nothing in the fitting code is used
to construct the answer, which is what makes it a control rather than a circular check (method lesson 1).

Binary mirror: plant logit(p) = a0 * logit(q); Platt recovers q when its fitted a satisfies a*a0 = 1, so the product
is the quantity to read, and b should sit at 0.

The synthetic data carries the real shape of the problem on purpose: rows clustered in sessions, a session-level
random effect, and the same row counts as a return-touch market (about 8,500 rows over about 1,500 sessions), so the
date-block bootstrap is exercised rather than bypassed.

WHAT G4 DOES NOT PROVE: the engine cross-fit inside the calibration window. The predictions here are planted, so
there is no engine to refit. G5 and the real run exercise that part.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd

import calib_common as C

OUT = Path(__file__).resolve().parents[2] / "analysis" / "output" / "vts-touch-calibration"
HALF = pd.Timestamp("2023-10-01").to_datetime64()


def synth(rng, n_dates=1500, per_date=5.7):
    """True 3-class probabilities with a session random effect, and the outcomes drawn from them."""
    counts = rng.poisson(per_date, n_dates) + 1
    dates = np.repeat(pd.date_range("2020-10-01", periods=n_dates, freq="B").to_numpy(), counts)
    n = len(dates)
    sess = np.repeat(rng.normal(0, 0.6, n_dates), counts)          # the day is quiet or busy for every touch in it
    x = rng.normal(0, 1, (n, 3))
    z = x * np.array([0.9, 0.7, 0.5]) + sess[:, None] * np.array([0.8, -0.3, -0.5]) + np.array([-0.2, -0.1, 0.5])
    q = C._softmax(z)
    y = np.array([rng.choice(3, p=row) for row in q])
    return dates, q, y


def plant3(q, T0):
    """Over-confident by a known temperature: P ∝ q**T0 (T0 > 1 is sharper than truth)."""
    return C._softmax(np.log(np.clip(q, C.EPS, 1.0)) * T0)


def plant2(qb, a0):
    z = C._logit(qb) * a0
    return 1 / (1 + np.exp(-z))


def main():
    B = C.chain()
    OUT.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(C.SEED)
    dates, q, y = synth(rng)
    res = {"gate": "G4", "study": "vts-touch-calibration", "seed": C.SEED, "boot": C.BOOT,
           "rows": int(len(y)), "dates": int(len(np.unique(dates))),
           "note": "known-answer control; predictions are planted, so the engine cross-fit is not exercised here (G5 does that)",
           "three_class": {}, "binary": {}}

    # ---- 3-class: recover a planted temperature, and return T ~ 1 when there is nothing to fix
    for T0 in (1.3, 1.6, 1.0):
        P = plant3(q, T0)
        That = C.temp_fit(P, y)
        Pc = C.temp_apply(P, That)
        bt = C.boot_gap(dates, y, P, Pc, HALF, K=3)
        # a bootstrap range for T itself, so "recovered within the bootstrap range" is a number and not a feeling
        ud, inv = np.unique(dates, return_inverse=True)
        by = [np.where(inv == i)[0] for i in range(len(ud))]
        r2 = np.random.default_rng(C.SEED + 1)
        draws = np.empty(200)
        for i in range(200):
            ix = np.concatenate([by[j] for j in r2.integers(0, len(ud), len(ud))])
            draws[i] = C.temp_fit(P[ix], y[ix])
        key = "calibrated_T0_1.0" if T0 == 1.0 else f"planted_T0_{T0}"
        res["three_class"][key] = {
            "T0": T0, "T_hat": round(That, 4),
            "T_ci": [round(float(np.percentile(draws, 2.5)), 4), round(float(np.percentile(draws, 97.5)), 4)],
            "recovered": bool(np.percentile(draws, 2.5) <= T0 <= np.percentile(draws, 97.5)),
            "gap_raw": bt["gap_raw"], "gap_cal": bt["gap_cal"], "reduction_pp": bt["reduction_pp"],
            "reduction_ci": bt["ci"], "nll_raw": round(float(C._nll3(P, y)), 5), "nll_cal": round(float(C._nll3(Pc, y)), 5)}
        # vector scaling reported beside it (alternate; never rescues a fail)
        vp = C.vec_fit(P, y)
        res["three_class"][key]["vector_nll"] = round(float(C._nll3(C.vec_apply(P, vp), y)), 5)

    # ---- binary: recover a planted slope, and leave a calibrated one alone
    qb = q[:, 0]
    yb = (y == 0).astype(int)
    for a0 in (1.4, 1.0):
        p = plant2(qb, a0)
        a, b = C.platt_fit(p, yb)
        pc = C.platt_apply(p, (a, b))
        bt = C.boot_gap(dates, yb.astype(float), p[:, None], pc[:, None], HALF, K=1)
        # isotonic has about n degrees of freedom, so fitted and scored on the same rows it reports ~0 and means
        # nothing. Scored out of sample on a date split, which is how the real run would use it.
        cut = dates < HALF
        iso = C.iso_apply(p[~cut], C.iso_fit(p[cut], yb[cut]))
        key = "calibrated_a0_1.0" if a0 == 1.0 else f"planted_a0_{a0}"
        res["binary"][key] = {"a0": a0, "a_hat": round(a, 4), "b_hat": round(b, 4),
                              "a_times_a0": round(a * a0, 4), "recovered": bool(abs(a * a0 - 1) < 0.15 and abs(b) < 0.15),
                              "gap_raw": bt["gap_raw"], "gap_cal": bt["gap_cal"], "reduction_pp": bt["reduction_pp"],
                              "reduction_ci": bt["ci"], "isotonic_gap_oos": round(float(C._worst2(yb[~cut].astype(float), iso)), 3)}

    # ---- the noise floor of the gap statistic (amendment A1, PRE-RESULTS): a decile gap on PERFECTLY calibrated
    # probabilities is not 0, because each decile's happened-share is a finite sample. The real markets must be read
    # against this floor, or a "3 pp gap" at 8,500 rows could be mostly arithmetic. Same generator, P = q exactly.
    floors = {}
    for n_rows, label in ((8500, "return_touch_market"), (20000, "inside_touch_market"), (970, "live_forward_pooled")):
        vals = []
        for rep in range(20):
            r3 = np.random.default_rng(C.SEED + 100 + rep)
            d2, q2, y2 = synth(r3, n_dates=max(60, int(n_rows / 5.7)))
            k = min(n_rows, len(y2))
            vals.append(C._worst3(y2[:k], q2[:k]))
        floors[label] = {"rows": n_rows, "median_worst_gap_pp": round(float(np.median(vals)), 3),
                         "p90_worst_gap_pp": round(float(np.percentile(vals, 90)), 3)}
    res["noise_floor_perfectly_calibrated"] = floors

    # ---- the registered pass marks
    rec3 = all(res["three_class"][f"planted_T0_{t}"]["recovered"] for t in (1.3, 1.6))
    z3 = res["three_class"]["calibrated_T0_1.0"]
    zero_ok = bool(z3["T_ci"][0] <= 1.0 <= z3["T_ci"][1] and z3["reduction_ci"][0] <= 0 <= z3["reduction_ci"][1])
    rec2 = res["binary"]["planted_a0_1.4"]["recovered"]
    z2 = res["binary"]["calibrated_a0_1.0"]
    zero2_ok = bool(abs(z2["a_times_a0"] - 1) < 0.15 and z2["reduction_ci"][0] <= 0 <= z2["reduction_ci"][1])
    res["pass"] = {"recovers_planted_temperature": rec3, "returns_one_when_calibrated": zero_ok,
                   "recovers_planted_slope": rec2, "leaves_calibrated_binary_alone": zero2_ok}
    res["G4"] = bool(rec3 and zero_ok and rec2 and zero2_ok)
    (OUT / "g4_control.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(json.dumps(res, indent=1))
    print("\nG4", "PASS" if res["G4"] else "FAIL")


if __name__ == "__main__":
    main()
