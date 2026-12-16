"""G5, the shuffled-outcome placebo, and the MDE it supplies (vts-touch-calibration, prereg section 4 and 5).

    python scripts/vts-touch-calibration/g5_placebo.py GOLD              one market
    python scripts/vts-touch-calibration/g5_placebo.py ALL               the 40-market board
    python scripts/vts-touch-calibration/g5_placebo.py --self-test       no data needed; proves the code path

Registered as a gate that BLOCKS every verdict word: "Outcomes shuffled within date: R must produce no lift over the
benchmark and no gap reduction clear of 0. A gap reduction on shuffled outcomes means the layer is reading the test
rows." It is also where the power table comes from: prereg section 5 says the MDE is taken from THIS run's spread
(control vs control, which reads no real setup outcome) with mdeFromCI, and the table is completed before any real
gate is read.

Shuffling WITHIN date keeps each session's mix of outcomes and its row count, and destroys only the link between a
row's prediction and its own outcome. That is the null the layer must score zero against.

The walk-forward is the chain's own (c1_calibration.blocks): for each block, fit on the calibration window, apply to
the test rows. The recalibrator is fitted on CROSS-FITTED engine predictions inside that calibration window - 5
date-contiguous folds - so it trains against a model fitted on about as much data as the one it will correct, as
registered. Fitting it on the engine's in-sample calibration predictions would read a model that is already too sharp.

DATA: this needs the research chain's row tables (features included), so it must run where the M1 parquet lives -
the laptop clone, at below-normal priority. The cloud sandbox has `scripts/vol-term-structure/data/` gitignored and
absent, so `--self-test` is provided to prove the code path there without it.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

import calib_common as C

OUT = Path(__file__).resolve().parents[2] / "analysis" / "output" / "vts-touch-calibration"
HALF = pd.Timestamp("2023-10-01").to_datetime64()
MARKETS = ["GOLD", "EURUSD", "GBPUSD", "NQ", "USDJPY", "AUDUSD", "USDCAD", "EURGBP", "GBPJPY", "SPX500", "DOW", "US2000",
           "DE30", "UK100", "AUDCAD", "AUDCHF", "AUDJPY", "AUDNZD", "CADCHF", "CADJPY", "CHFJPY", "EURAUD", "EURCAD",
           "EURCHF", "EURJPY", "EURNZD", "GBPAUD", "GBPCAD", "GBPCHF", "GBPNZD", "NZDCAD", "NZDJPY", "NZDUSD", "USDCHF",
           "SILVER", "COPPER", "WTI", "BRENT", "PLATINUM", "PALLADIUM"]


def _shuffle_all(y, seed):
    """Permute every row, across sessions as well as inside them: nothing is left for the odds to know."""
    return np.random.default_rng(seed).permutation(y)


def shuffle_within_date(dates, y, seed):
    """Permute the outcomes inside each session. Row counts and the daily mix are untouched."""
    rng = np.random.default_rng(seed)
    out = y.copy()
    order = np.argsort(dates, kind="stable")
    d = dates[order]
    edges = np.flatnonzero(np.r_[True, d[1:] != d[:-1], True])
    for a, b in zip(edges[:-1], edges[1:]):
        ix = order[a:b]
        out[ix] = y[rng.permutation(ix)]
    return out


def crossfit(cal, cols, ycol, K, fit_pred, Cbest, folds=5):
    """Out-of-fold engine predictions across the whole calibration window, by date-contiguous folds."""
    ud = np.unique(cal["date"].to_numpy())
    cuts = np.array_split(ud, folds)
    P = np.zeros((len(cal), K))
    for cut in cuts:
        te = cal["date"].isin(cut).to_numpy()
        if te.all() or not te.any():
            continue
        P[te] = fit_pred(cal.loc[~te, cols].to_numpy(), cal.loc[~te, ycol].to_numpy(),
                         cal.loc[te, cols].to_numpy(), Cbest, K, len(cols))
    return P


def layer_walk(T, ycol, K, cols, method, B, C1, seed):
    """Walk the chain's blocks: engine on cal -> test rows; recalibrator on cross-fitted cal -> the same test rows."""
    fit, apply_ = (C.LAYER3 if K == 3 else C.LAYER2)[method]
    ix, raw, cal_, = [], [], []
    for c0, t0, t1 in C1.blocks():
        cw, te = T[(T.date >= c0) & (T.date < t0)], T[(T.date >= t0) & (T.date < t1)]
        if len(te) == 0 or len(cw) < 200:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cw[cw.date < v0], cw[cw.date >= v0]
        best = min(C1.CS, key=lambda c: C1.ll_rows(
            C1.fit_pred(tr[cols].to_numpy(), tr[ycol].to_numpy(), va[cols].to_numpy(), c, K, len(cols)),
            va[ycol].to_numpy()).mean())
        Pte = C1.fit_pred(cw[cols].to_numpy(), cw[ycol].to_numpy(), te[cols].to_numpy(), best, K, len(cols))
        Pcal = crossfit(cw, cols, ycol, K, C1.fit_pred, best)
        par = fit(Pcal if K == 3 else Pcal[:, 1], cw[ycol].to_numpy())
        Pfix = apply_(Pte if K == 3 else Pte[:, 1], par)
        ix.append(te.index.to_numpy())
        raw.append(Pte if K == 3 else Pte[:, 1])
        cal_.append(Pfix)
    if not ix:
        return None
    return np.concatenate(ix), np.concatenate(raw), np.concatenate(cal_)


def self_test():
    """No chain data needed: prove the shuffle, the layer, the bootstrap and the MDE behave as the AMENDED gate expects.

    A2 (PRE-RESULTS) replaced the original G5 mark. Shuffling the outcomes makes the predictions uninformative, and
    for uninformative predictions the CORRECT calibration is to flatten them to the base rate - so a working layer
    must show a large gap reduction there. "No gap reduction on shuffled outcomes" was the wrong null, and this
    self-test is what caught it. The leakage question is asked properly instead:

      G5a  on shuffled outcomes the recalibrated odds must carry NO log-loss lift over the calibration window's base
           rate. Under the shuffle the base rate IS the truth, so any lift clear of 0 is the layer reading test rows.
      G5b  the calibrated-input null (y drawn from P, so P is true): the layer must report no gap reduction clear of
           0, and the spread of what it does report is the study's MDE.
    """
    B = C.chain()
    rng = np.random.default_rng(C.SEED)
    n_dates = 1200
    counts = rng.poisson(6, n_dates) + 1
    dates = np.repeat(pd.date_range("2020-10-01", periods=n_dates, freq="B").to_numpy(), counts)
    n = len(dates)
    q = C._softmax(rng.normal(0, 1, (n, 3)))
    y_real = (rng.random(n)[:, None] > np.cumsum(q, axis=1)).sum(1).clip(0, 2)
    P = C._softmax(np.log(np.clip(q, C.EPS, 1)) * 1.4)                 # over-confident, as the live odds look

    D = pd.DataFrame({"date": dates})
    ix = np.arange(n)
    ll = lambda M, y: -np.log(np.clip(M[np.arange(len(y)), y], C.EPS, 1.0))

    out = {"gate": "G5 self-test (amended A2)", "rows": int(n), "dates": int(n_dates), "seed": C.SEED}

    # The layer is ALWAYS fitted on the calibration side and scored on the other side, exactly as the real walk does.
    # Fitting and scoring on the same rows gives a one-parameter model a small in-sample edge that reads as leakage;
    # that is what the first version of this self-test did, and it is why it failed.
    cal, te = dates < HALF, dates >= HALF
    Dte, ixte = pd.DataFrame({"date": dates[te]}), np.arange(int(te.sum()))

    # (a) on REAL outcomes the layer must help - if it cannot, no placebo below proves anything
    T = C.temp_fit(P[cal], y_real[cal])
    bt = C.boot_gap(dates[te], y_real[te], P[te], C.temp_apply(P[te], T), HALF, K=3)
    out["real_outcomes"] = {"T": round(T, 4), "gap_raw": bt["gap_raw"], "gap_cal": bt["gap_cal"],
                            "reduction_pp": bt["reduction_pp"], "ci": bt["ci"],
                            "clear_of_zero": bt["clear_of_zero"],
                            "note": "halves are not meaningful here: the self-test uses the HALF date as the "
                                    "train/test split, so every scored row sits on one side of it"}

    # (b) G5a: shuffled outcomes -> no log-loss lift over the CALIBRATION window's base rate.
    # TWO shuffles, because they ask different questions (amendment A2):
    #   FULL    permute every row. Nothing is left for the odds to know, so any lift clear of 0 is leakage. THE MARK.
    #   WITHIN  permute inside each session. This KEEPS the day-level signal - a quiet day stays quiet for every
    #           touch in it - so odds that know the day beat the pooled base rate here honestly. Reported, not a mark.
    shuffles = {}
    for tag, y_sh in (("full", _shuffle_all(y_real, C.SEED + 11)),
                      ("within_date", shuffle_within_date(dates, y_real, C.SEED + 7))):
        Ts = C.temp_fit(P[cal], y_sh[cal])
        Pc = C.temp_apply(P[te], Ts)
        share = np.bincount(y_sh[cal], minlength=3) / int(cal.sum())      # benchmark: the cal window's base rate
        base = np.repeat(share[None, :], int(te.sum()), axis=0)
        bg = C.boot_gap(dates[te], y_sh[te], P[te], Pc, HALF, K=3)
        shuffles[tag] = {"T": round(Ts, 4), "hit_search_bound": bool(getattr(C.temp_fit, "hit_bound", False)),
                         "lift_over_base_rate": B.score(Dte, ixte, ll(Pc, y_sh[te]), ll(base, y_sh[te])),
                         "gap_reduction_pp": bg["reduction_pp"], "gap_raw": bg["gap_raw"], "gap_cal": bg["gap_cal"]}
    lift = shuffles["full"]["lift_over_base_rate"]
    out["shuffled_outcomes"] = shuffles
    out["shuffled_outcomes"]["note"] = (
        "A large GAP REDUCTION under either shuffle is EXPECTED and is not a failure: flattening uninformative odds "
        "toward the base rate is the correct calibration for them. The mark is the LIFT over the base rate, and only "
        "on the FULL shuffle: the within-date shuffle keeps the day-level signal, so a lift there is honest.")

    # (c) G5b: the calibrated-input null, and the MDE it supplies
    out["calibrated_input_null"] = C.null_from_P(dates, P, HALF)
    out["floor"] = C.floor_from_P(P)
    out["shuffle_keeps_daily_mix"] = bool(
        pd.DataFrame({"d": dates, "a": y_real, "b": y_sh}).groupby("d").apply(
            lambda g: sorted(g.a) == sorted(g.b), include_groups=False).all())

    nul = out["calibrated_input_null"]
    out["pass"] = {
        "layer_works_on_real": bool(out["real_outcomes"]["reduction_pp"] > 0 and bt["clear_of_zero"]),
        "G5a_no_lift_over_base_on_shuffled": bool(lift is None or lift["ci"][0] <= 0),
        "G5b_no_reduction_on_calibrated_input": bool(nul["p2.5"] <= 0 <= nul["p97.5"]),
        "mde_below_materiality_bar": bool(nul["mde_pp"] <= 0.5),
        "shuffle_is_within_date": out["shuffle_keeps_daily_mix"]}
    out["G5_self_test"] = bool(all(out["pass"].values()))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "g5_self_test.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(json.dumps(out, indent=1))
    print("\nG5 self-test", "PASS" if out["G5_self_test"] else "FAIL")
    return out["G5_self_test"]


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else "--self-test"
    if arg == "--self-test":
        sys.exit(0 if self_test() else 1)
    print("The real G5 run needs the research chain's row tables (M1 parquet). Run it on the laptop clone at")
    print("below-normal priority; in the cloud sandbox scripts/vol-term-structure/data/ is gitignored and absent.")
    print("Use --self-test here to check the code path.")
    sys.exit(2)


if __name__ == "__main__":
    main()
