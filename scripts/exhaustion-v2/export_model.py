"""Export the exhaustion model that PASSED its walk-forward race (exhaustion-v2-<sym>) for the site, in place of the
in-sample bucket table the site shows today (owner, 2026-12-12).

    python scripts/exhaustion-v2/export_model.py            -> js/exhaustionModelParams.json (every instrument with touches)
    python scripts/exhaustion-v2/export_model.py --check    -> also proves the refit reproduces the banked 2026 walk-forward
                                                            predictions (pred_<track>_<target>.parquet) before writing

What the site shows now (scripts/ladder-v2/build_params_rollout.py odds_tables, export_exhaustion.py odds_tables): the share
of ALL first touches 2018 -> 2026-08 that reached the next line, by rung x London bucket, shrunk to a pool. That is an
in-sample bucket rate (close to candidate X0/X3, which lost the race: ~10pp calibration miss against ~3-4pp for the winner).

What passed: per instrument and track the candidate results.json names as `chosen` (X7, the logistic blend, on the pilots;
X4 / X2 / X6 / X5 / X1 on some rollout instruments). Each is a function of the touch, not a table:
  X2   P(max of a driftless walk over the vol-clock time left >= distance)   inputs: delta, sp, minute (vol clock)
  X1   the same over clock time left (tau minutes)                         inputs: delta, sp, tau
  X4   X2 with sigma scaled by rho**beta (rho = realised variance so far / its vol-clock expectation)
  X5   X2 with variance x k when a USD major release is still to come today
  X6   X2 with sigma scaled by u**beta (u = range so far / sp)
  X7   logistic on [logit(X2), log rho, event_to_come, log u, family x rung dummies]
The export refits the chosen candidate on every touch (the walk-forward procedure with the next year as the test year),
on the latest vol clock held (the column for 2026, built from M1 data before 2026-01-01), for both targets (next line, +0.25
sigma). Inputs: analysis/output/exhaustion-v2-<sym>/touches_<track>.parquet, clock_<track>.parquet, results.json.
The pilots' (NQ, GOLD, EURUSD) inputs are committed; the rollout instruments' touches and clocks are on the laptop only.

The site cannot use this file until a JS evaluator computes the inputs at each live touch (vol clock share left, realised
variance and range since 00:00 London, the event flag). Until then the site's odds are labelled "in-sample bucket rates,
not the tested model" (js/ladderV2Params.json odds_label).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import minimize

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).parent))
import score as S  # noqa: E402  (prep, base_probs, p_rw, logit, ll, FR, TARGETS: the race's own functions)

OUT = ROOT / "js/exhaustionModelParams.json"
CLOCK_YEAR = 2026
FRS = [f"{f}{r}" for f, r in S.FR][1:]
FEATS7 = ["logit_X2", "log_rho", "event_to_come", "log_u"] + [f"is_{k}" for k in FRS]


def fit_logistic_w(F, y, ridge=1.0):
    """score.fit_logistic, returning the weights (intercept first) instead of a closure. Same objective, same optimiser."""
    F1 = np.column_stack([np.ones(len(F)), F])

    def f(w):
        z = F1 @ w
        return (np.sum(np.logaddexp(0, z) - y * z) + 0.5 * ridge * np.sum(w[1:] ** 2),
                F1.T @ (1 / (1 + np.exp(-z)) - y) + ridge * np.r_[0, w[1:]])
    return minimize(f, np.zeros(F1.shape[1]), jac=True, method="L-BFGS-B").x


def feats7(d, b, rho, u):
    return np.column_stack([S.logit(b["X2"]), np.log(rho), d["event_to_come"].to_numpy(float), np.log(u)] +
                           [(d["fr"] == k).to_numpy(float) for k in FRS])


def fit(cand, tr, clock):
    """Fit candidate `cand` on rows tr with the vol clock `clock`; returns (params, predict(te) -> probs)."""
    b, rem, rho, u = S.base_probs(tr, clock)
    y, dl, sp = tr["y"].to_numpy(), tr["delta"].to_numpy(), tr["sp"].to_numpy()
    s0 = sp * np.sqrt(np.maximum(rem, 1e-6))

    def grid(fn, vals):
        return float(min(vals, key=lambda v: S.ll(y, S.p_rw(dl, fn(v))).mean()))

    def rw(te, scale):
        bt, rt, rhot, ut = S.base_probs(te, clock)
        st = te["sp"].to_numpy() * np.sqrt(np.maximum(rt, 1e-6))
        return S.p_rw(te["delta"].to_numpy(), scale(st, te, rhot, ut))
    if cand == "X1":
        return {}, lambda te: S.base_probs(te, clock)[0]["X1"]
    if cand == "X2":
        return {}, lambda te: rw(te, lambda st, te_, r, uu: st)
    if cand == "X4":
        beta = grid(lambda v: s0 * rho ** v, np.round(np.arange(0, 1.01, 0.1), 2))
        return {"beta": beta}, lambda te: rw(te, lambda st, te_, r, uu: st * r ** beta)
    if cand == "X5":
        ev = tr["event_to_come"].to_numpy()
        k = grid(lambda v: s0 * np.sqrt(np.where(ev, v, 1.0)), np.arange(1, 3.01, 0.25))
        return {"k": k}, lambda te: rw(te, lambda st, te_, r, uu: st * np.sqrt(np.where(te_["event_to_come"].to_numpy(), k, 1.0)))
    if cand == "X6":
        beta = grid(lambda v: s0 * u ** v, np.round(np.arange(-1, 1.01, 0.1), 2))
        return {"beta": beta}, lambda te: rw(te, lambda st, te_, r, uu: st * uu ** beta)
    if cand == "X7":
        w = fit_logistic_w(feats7(tr, b, rho, u), y)

        def pred(te):
            bt, _, rt, ut = S.base_probs(te, clock)
            F1 = np.column_stack([np.ones(len(te)), feats7(te, bt, rt, ut)])
            return S.clip(1 / (1 + np.exp(-(F1 @ w))))
        return {"w": [float(x) for x in w], "features": ["intercept"] + FEATS7}, pred
    raise SystemExit(f"candidate {cand} has no export (X3 is a table; X8 needs futures VWAP/volume)")


def instruments():
    for p in sorted((ROOT / "analysis/output").glob("exhaustion-v2-*/results.json")):
        sym = p.parent.name.removeprefix("exhaustion-v2-").upper()
        R = json.loads(p.read_text())
        for track in ("C", "F"):
            if track in R and (p.parent / f"touches_{track}.parquet").exists() and (p.parent / f"clock_{track}.parquet").exists():
                yield sym, track, R[track], p.parent


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="reproduce the banked 2026 walk-forward predictions first")
    ap.add_argument("--out", default=str(OUT), help="output path (default js/exhaustionModelParams.json)")
    a = ap.parse_args()
    dest = Path(a.out)
    out, skipped = {"version": "exhaustion-export-1", "note": "the chosen walk-forward candidate per instrument, refit on all touches",
                    "clock_year": CLOCK_YEAR, "buckets": "vol clock: 288 London 5-minute shares, 00:00-24:00", "instruments": {}}, []
    for sym, track, R, d in instruments():
        cand = R.get("chosen")
        if cand not in ("X1", "X2", "X4", "X5", "X6", "X7"):
            skipped.append(f"{sym} {track}: chosen {cand}")
            continue
        X = pd.read_parquet(d / f"touches_{track}.parquet")
        clk = pd.read_parquet(d / f"clock_{track}.parquet")
        col = lambda Y: clk[Y] if Y in clk.columns else clk[str(Y)]  # noqa: E731
        ent = {"chosen": cand, "primary_pp": R["cands"][cand]["primary"], "X0_pp": R["cands"]["X0"]["primary"],
               "clock": [float(v) for v in col(CLOCK_YEAR).to_numpy()], "targets": {}}
        for tg in S.TARGETS:
            D = S.prep(X, tg)
            if a.check:   # the race's 2026 fit (years < 2026, clock 2026) must give the banked predictions
                pr = pd.read_parquet(d / f"pred_{track}_{tg}.parquet")
                pr = pr[pr["year"] == CLOCK_YEAR]
                _, f26 = fit(cand, D[D["year"] < CLOCK_YEAR], col(CLOCK_YEAR))
                te = D[D["year"] == CLOCK_YEAR]
                gap = float(np.max(np.abs(f26(te) - pr[cand].to_numpy()))) if len(te) == len(pr) else float("nan")
                print(f"{sym} {track} {tg}: {cand} refit vs banked 2026 predictions, max |diff| {gap:.2e} ({len(te)} touches)")
                if not gap < 1e-4:
                    raise SystemExit(f"{sym} {track} {tg}: refit does not reproduce the banked walk-forward ({gap})")
            params, _ = fit(cand, D, col(CLOCK_YEAR))
            ent["targets"][tg] = {"n": int(len(D)), **params}
        out["instruments"].setdefault(sym, {})[track] = ent
        print(f"{sym} {track}: {cand} exported ({ent['primary_pp']:.2f}pp vs X0 {ent['X0_pp']:.2f}pp)")
    if skipped:
        out["skipped"] = skipped
    dest.write_text(json.dumps(out, indent=1))
    print(f"wrote {dest}: {len(out['instruments'])} instruments; skipped {len(skipped)}")


if __name__ == "__main__":
    main()
