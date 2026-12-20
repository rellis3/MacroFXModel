"""validation-noise-area-nq: the 11-check validation checklist on noise-area momentum V3, NQ.

Prereg: forge/VALIDATION_NOISE_AREA_NQ_PREREG.md (pass marks fixed there). Seed 20261220.
Reuses the banked engine (scripts/noise-area-momentum/engine.py) unchanged, from its own cache (window ends 2026-08-21).
Writes analysis/output/validation-noise-area-nq/results.json and RESULTS.md.
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/noise-area-momentum"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import engine as E  # noqa: E402
import checks as C  # noqa: E402

SEED = 20261220
SYM = "NQ"
N_TRIALS, N_OWN = 91, 7
OUT = ROOT / "analysis/output/validation-noise-area-nq"
BANKED = ROOT / "analysis/output/noise-area-momentum"


def main():
    rng = np.random.default_rng(SEED)
    Z = E.build_days(SYM)
    cost = E.COST_RT_PTS[SYM]
    feats = {}

    def F(lb, vm):
        if (lb, vm) not in feats:
            feats[(lb, vm)] = E.features(Z, lb, vm)
        return feats[(lb, vm)]

    F0 = F(14, 1.0)
    ok = np.isfinite(F0["sdaily"]) & np.isfinite(F0["ub"][:, E.CHECKS[0]])
    banked = json.load(open(BANKED / "results.json"))["instruments"][SYM]
    # run.py: i0 = max(start_index, the study window's first day); the cache holds warm-up days from 2014
    i0 = max(int(np.argmax(ok)), int(np.searchsorted(Z["days"], pd.Timestamp(banked["start"]).value // 86_400_000_000_000)))
    days = Z["days"][i0:]
    dates = pd.to_datetime(days, unit="D")
    assert str(dates[0].date()) == banked["start"] and len(days) == banked["n_days"], "window differs from the banked study"

    def run(variant, lb=14, vm=1.0, cst=cost):
        return E.run_variant(Z, F(lb, vm), variant, cst, variant in ("V3", "V4", "V6", "V7"))

    R3 = run("V3")
    r = R3["net"][i0:]
    sh_center = C.sharpe_ann(r)
    mech = dict(sharpe_recomputed=sh_center, sharpe_banked=banked["variants"]["V3"]["sharpe"])
    # the cache was rebuilt 2026-11-23, after the banked run (2026-11-18): same 2,281 trades, mean 6.7031 vs 6.7026 bp
    mech["note"] = "cache NQ_days_v3.npz rebuilt 2026-11-23 after the banked results (2026-11-18); same trade count, mean within 0.001 bp"
    assert abs(sh_center - mech["sharpe_banked"]) < 5e-3, mech
    wk = C.week_ids(dates)

    res = dict(study="validation-noise-area-nq", seed=SEED, system="noise-area-momentum V3 NQ (band + VWAP, vol-targeted)",
               window=[str(dates[0].date()), str(dates[-1].date())], n_days=int(len(r)), mechanics=mech, checks={})
    ck = res["checks"]

    # 1 multiple testing
    d1 = C.deflated_sharpe(r, N_TRIALS)
    d1_own = C.deflated_sharpe(r, N_OWN)
    ck["1_multiple_testing"] = dict(primary=d1, own_variants_only=d1_own, **{"pass": d1["dsr"] >= 0.95})

    # 2 out of time
    ck["2_out_of_time"] = C.out_of_time(r, dates)

    # 3 regime and side
    sd = F0["sdaily"][i0:]
    q = np.nanpercentile(sd, [100 / 3, 200 / 3])
    terc = np.digitize(sd, q)
    by_t = [dict(tercile=int(t), n=int((terc == t).sum()), mean_bp=float(r[terc == t].mean() * 1e4),
                 sharpe=C.sharpe_ann(r[terc == t])) for t in range(3)]
    t = json.load(open(BANKED / f"trades_{SYM}.json"))
    T = pd.DataFrame(t["rows"], columns=t["cols"]).sort_values(["day", "entry_slot"], kind="stable")
    Rtr = (T.net_bp_1x.astype(float) * T.lev_v3.astype(float) / 1e4).to_numpy()
    side = T.side.to_numpy()
    long_m, short_m = float(Rtr[side > 0].mean() * 1e4), float(Rtr[side < 0].mean() * 1e4)
    ck["3_regime_side"] = dict(vol_terciles=by_t, long_mean_bp=long_m, short_mean_bp=short_m,
                               n_long=int((side > 0).sum()), n_short=int((side < 0).sum()),
                               **{"pass": all(b["mean_bp"] > 0 for b in by_t) and long_m > 0 and short_m > 0})

    # 4 costs x2
    r2 = run("V3", cst=2 * cost)["net"][i0:]
    ci2 = C.cluster_boot(r2, wk, rng)
    ck["4_costs"] = dict(cost_rt_pts=cost, mean_bp_1x=float(r.mean() * 1e4), mean_bp_2x=float(r2.mean() * 1e4),
                         mean_ci_bp_2x=[x * 1e4 for x in ci2], sharpe_2x=C.sharpe_ann(r2), **{"pass": ci2[0] > 0})

    # 5 sample size
    ci = C.cluster_boot(r, wk, rng)
    ck["5_sample"] = dict(n_days=int(len(r)), traded_days=int((R3["units"][i0:] > 0).sum()), n_trades=int(len(Rtr)),
                          mean_bp=float(r.mean() * 1e4), mean_ci_bp=[x * 1e4 for x in ci],
                          **{"pass": ci[0] > 0 and len(Rtr) >= 200})

    # 6 benchmark (carried)
    null_pct = json.load(open(BANKED / "results.json"))["instruments"][SYM]["null_pct"]["V3"]
    ck["6_benchmark"] = dict(permutation_null_pct=null_pct, source="noise-area-momentum results.json (banked)",
                             prop_twin="prop-all-systems: FTMO EV +11.1% vs twin +1.3%; Goat +1.9% vs twin -0.2% (register row, banked)",
                             **{"pass": null_pct >= 97.5})

    # 7 trade sequence
    ck["7_trade_sequence"] = C.trade_sequence(Rtr, r, rng)

    # 8 style + mirror
    rm = (-R3["gross"] - R3["cost"])[i0:]
    cim = C.cluster_boot(rm, wk, rng)
    ck["8_style_mirror"] = dict(family="breakout / momentum", mirror_mean_bp=float(rm.mean() * 1e4),
                                mirror_ci_bp=[x * 1e4 for x in cim], system_ci_bp=[x * 1e4 for x in ci],
                                **{"pass": ci[0] > cim[1]})

    # 9 exit families
    ex = {v: C.sharpe_ann(run(v)["net"][i0:]) for v in ("V1", "V3", "V4", "V5")}
    ck["9_exit_families"] = dict(net_sharpe=ex, labels=dict(V1="opposite band, 1x", V3="band + VWAP, vol-targeted",
                                                            V4="VWAP only, vol-targeted", V5="band only, 1x"),
                                 **{"pass": sum(s > 0 for s in ex.values()) >= 3})

    # 10 neighbourhood
    grid = {}
    for lb in (10, 14, 18):
        for vm in (0.75, 1.0, 1.25):
            grid[f"lb{lb}_vm{vm}"] = C.sharpe_ann(run("V3", lb, vm)["net"][i0:])
    nb = {k: v for k, v in grid.items() if k != "lb14_vm1.0"}
    med = float(np.median(list(nb.values())))
    ck["10_neighbourhood"] = dict(net_sharpe=grid, centre=sh_center, positive_neighbours=int(sum(v > 0 for v in nb.values())),
                                  median_neighbour=med, median_over_centre=med / sh_center,
                                  **{"pass": sum(v > 0 for v in nb.values()) >= 7 and med >= 0.5 * sh_center})

    # 11 trials counted
    ck["11_trials_counted"] = dict(n_trials=N_TRIALS, sources="noise-area 7 variants x 5 instruments (35) + prop screen 57, minus 1 overlap",
                                   **{"pass": True})

    gated = [k for k in ck if not k.startswith("7_")]
    res["overall_pass"] = all(ck[k]["pass"] for k in gated)
    res["failed"] = [k for k in gated if not ck[k]["pass"]]
    # the four-word verdict: this is an audit of a banked result, so CONTEXT whatever the checks say (prereg section 4)
    res.update(id="validation-noise-area-nq", verdict="context", B=2000, ranAt=pd.Timestamp.now("UTC").isoformat(),
               prereg="forge/VALIDATION_NOISE_AREA_NQ_PREREG.md", preregCommit="002c0a2c7", branch="main",
               cells=[dict(name=k, verdict="pass" if v["pass"] else ("descriptive" if v["pass"] is None else "fail"))
                      for k, v in ck.items()])
    OUT.mkdir(parents=True, exist_ok=True)
    json.dump(res, open(OUT / "results.json", "w"), indent=1, default=float)
    print(json.dumps({k: ck[k].get("pass") for k in ck}, indent=1))
    print("failed:", res["failed"])


if __name__ == "__main__":
    main()
