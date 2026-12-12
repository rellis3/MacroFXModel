"""Generator v2 (forge/MULTIVERSE_GENERATOR_V2_PREREG.md): vol-matched block joins, judged on the Q1 realism gate.

    python scripts/multiverse-engine/generator_v2.py [--oracle-universes 500]

Arms: OLD (the banked generator, the control: must reproduce realism.json), V (primary: vol-matched joins, mean block 10),
B40 (uniform joins, mean block 40), V20 (vol-matched, mean block 20). G1 = realism.py's gate with the generator swapped;
G2 = the Q2 oracle on V; G3 = distinct source-date share vs OLD. Writes analysis/output/multiverse-engine/generator_v2.json.
"""
from __future__ import annotations

import argparse
import json

import numpy as np
import pandas as pd
import psutil
from scipy.stats import kurtosis
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import StratifiedKFold, cross_val_score

import common as C
import harness_demo
import power_oracle
import realism as R
from multiverse import Panel, Universe, draw_dates

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
K_NEAR = 50


def vol_state(panel: Panel, look: int = 10) -> np.ndarray:
    """Per date: cross-market mean of log(trailing `look`-session mean RV / that market's median RV so far). Trailing only (includes the
    date itself: the state at the end of a block that ends on it). NaN where no market has `look` sessions yet."""
    n_i, n_d = panel.has.shape
    out = np.full((n_i, n_d), np.nan)
    for a in range(n_i):
        h = panel.has[a]
        s = pd.Series(panel.rv[a][h])
        tr = s.rolling(look, min_periods=look).mean().values
        med = s.expanding(min_periods=look).median().values      # point-in-time scale (no full-history median)
        out[a, np.where(h)[0]] = np.log(tr / med)
        # carry the last value across dates the market has no session (state is "as of" that date)
        out[a] = pd.Series(out[a]).ffill().values
    return np.nanmean(np.where(np.isfinite(out), out, np.nan), axis=0)


def draw_matched(state: np.ndarray, length: int, rng, mean_block: float) -> np.ndarray:
    """Stationary bootstrap whose jumps go to one of the K_NEAR starts s with state[s-1] nearest state[last drawn date]."""
    n = len(state)
    lead = np.r_[np.nan, state[:-1]]                         # state leading into each candidate start
    ok = np.where(np.isfinite(lead))[0]
    p = 1.0 / mean_block
    out = np.empty(length, dtype=np.int64)
    out[0] = rng.choice(ok)
    jumps = rng.random(length) < p
    for t in range(1, length):
        prev = out[t - 1]
        if not jumps[t] and prev + 1 < n:
            out[t] = prev + 1; continue
        x = state[prev]
        if not np.isfinite(x):
            out[t] = rng.choice(ok); continue
        d = np.abs(lead[ok] - x)
        near = ok[np.argpartition(d, K_NEAR)[:K_NEAR]]
        out[t] = rng.choice(near)
    return out


def make_draw(arm: str, state: np.ndarray):
    def draw(cls, panel, rng, length=None, mean_block=10.0, flip=True):
        L = length or len(panel.dates)
        if arm == "OLD":
            idx = draw_dates(len(panel.dates), L, rng, 10.0)
        elif arm == "B40":
            idx = draw_dates(len(panel.dates), L, rng, 40.0)
        else:
            idx = draw_matched(state, L, rng, 10.0 if arm == "V" else 20.0)
        fl = rng.choice([-1.0, 1.0], size=L) if flip else np.ones(L)
        return cls(panel, idx, np.zeros((len(panel.insts), L)), fl)
    return classmethod(draw)


def realism_arm(panel: Panel, flip: bool = True) -> dict:
    """realism.main's loop, unchanged, on whatever Universe.draw is installed. Same seed path as realism.py."""
    rng = np.random.default_rng(C.SEED)
    univs = [Universe.draw(panel, rng, flip=flip) for _ in range(R.N_UNIV_ACF)]
    out = dict(insts={})
    for i, inst in enumerate(panel.insts):
        r, rv, sig, gs = R.series(panel, i, False)
        lo, hi = R.acf_band(r, rng)
        syn_acf = np.median([R.acf_abs(R.series(u, i, True)[0]) for u in univs], axis=0)
        inside = bool(np.all((syn_acf[:5] >= lo[:5]) & (syn_acf[:5] <= hi[:5])))
        fr = R.window_features(r, rv, sig, gs)
        rs, rvs, ss, gss = R.series(univs[0], i, True)
        fs = R.window_features(rs, rvs, ss, gss)
        X = np.vstack([fr, fs]); y = np.r_[np.ones(len(fr)), np.zeros(len(fs))]
        ok = np.all(np.isfinite(X), axis=1)
        cv = StratifiedKFold(5, shuffle=True, random_state=C.SEED)
        auc = float(cross_val_score(HistGradientBoostingClassifier(random_state=C.SEED), X[ok], y[ok], cv=cv,
                                    scoring="roc_auc").mean())
        out["insts"][inst] = dict(auc=round(auc, 4), acf_inside=inside,
                                  kurt_real=float(kurtosis(r / sig, nan_policy="omit")),
                                  kurt_syn=float(kurtosis(rs / ss, nan_policy="omit")))
    v = list(out["insts"].values())
    out["auc_share"] = float(np.mean([x["auc"] < 0.60 for x in v]))
    out["acf_share"] = float(np.mean([x["acf_inside"] for x in v]))
    out["pass"] = bool(out["auc_share"] >= 0.8 and out["acf_share"] >= 0.8)
    out["distinct_share"] = float(np.median([len(np.unique(u.idx)) / len(u.idx) for u in univs]))
    out["seam_vol_jump"] = float(np.median([np.nanmedian(np.abs(np.diff(STATE[u.idx]))[np.diff(u.idx) != 1]) for u in univs]))
    return out


def main() -> None:
    global STATE
    ap = argparse.ArgumentParser()
    ap.add_argument("--oracle-universes", type=int, default=500)
    a = ap.parse_args()
    panel = Panel.load(None)
    STATE = vol_state(panel)
    # trailing-only check: perturbing RV after date t must not change STATE up to t
    t = len(panel.dates) // 2
    rv0 = panel.rv.copy(); panel.rv[:, t + 1:] *= 3.0
    assert np.allclose(vol_state(panel)[:t + 1], STATE[:t + 1], equal_nan=True), "state uses the future"
    panel.rv = rv0
    banked = json.loads((C.OUT / "realism.json").read_text())
    res = dict(prereg="forge/MULTIVERSE_GENERATOR_V2_PREREG.md", seed=C.SEED, k_near=K_NEAR, arms={})
    for arm in ("OLD", "V", "B40", "V20"):
        Universe.draw = make_draw(arm, STATE)
        r = realism_arm(panel)
        res["arms"][arm] = r
        print(f"{arm}: AUC<0.60 share {r['auc_share']:.2f}  ACF inside {r['acf_share']:.2f}  pass={r['pass']}  "
              f"distinct {r['distinct_share']:.3f}  seam |dstate| {r['seam_vol_jump']:.3f}", flush=True)
        if arm == "OLD":
            diffs = [abs(r["insts"][k]["auc"] - banked["insts"][k]["auc"]) for k in r["insts"]]
            res["control_max_auc_diff_vs_banked"] = float(max(diffs))
            print(f"  control: max |AUC - banked| = {max(diffs):.4f}", flush=True)
    Universe.draw = make_draw("V", STATE)
    nf = realism_arm(panel, flip=False)
    res["V_unmirrored"] = dict(auc_share=nf["auc_share"], insts={k: v["auc"] for k, v in nf["insts"].items()})
    print(f"V unmirrored: AUC<0.60 share {nf['auc_share']:.2f}", flush=True)
    rng = np.random.default_rng(C.SEED)
    n = a.oracle_universes
    cl = power_oracle.evaluate(panel, harness_demo.clean, [0.0], {0.0: n}, rng)
    lk = power_oracle.evaluate(panel, harness_demo.leaky, [0.0], {0.0: max(40, n // 5)}, rng)
    fp, fl = cl["0.0"]["reject_rate"], lk["0.0"]["reject_rate"]
    V, O = res["arms"]["V"], res["arms"]["OLD"]
    res["G1"] = V["pass"]
    res["G2"] = dict(clean_fp=fp, leaky_flag=fl, passed=bool(fp <= 0.07 and fl >= 0.95))
    res["G3"] = dict(V=V["distinct_share"], OLD=O["distinct_share"], passed=bool(V["distinct_share"] >= 0.8 * O["distinct_share"]))
    if not res["G1"]:
        res["verdict"] = "NULL"
    elif res["G2"]["passed"] and res["G3"]["passed"]:
        res["verdict"] = "VALIDATED"
    else:
        res["verdict"] = "NULL (for use: G2 or G3 failed)"
    print(json.dumps({k: res[k] for k in ("G1", "G2", "G3", "verdict", "control_max_auc_diff_vs_banked")}, indent=1))
    (C.OUT / "generator_v2.json").write_text(json.dumps(res, indent=1))


if __name__ == "__main__":
    main()
