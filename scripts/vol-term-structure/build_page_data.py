"""Collect the Phase 1 outputs into one small JSON for vol-term-structure.html. Exploratory, not pre-registered.
Run after a1_surface.py, a2_seasonal.py and a2_diag_release.py:
  python scripts/vol-term-structure/build_page_data.py
"""
import json

import numpy as np
import pandas as pd

from common import DATA, INSTRUMENTS, OUT, TABLES, save_json

EXAMPLES = [("EURUSD", "2025-06-06", "US payrolls day (13:30 London)"),
            ("EURUSD", "2025-06-04", "an ordinary Wednesday")]

page = {"generated": pd.Timestamp.now().strftime("%Y-%m-%d"), "label": "exploratory, not pre-registered",
        "instruments": {}, "examples": []}
for name in INSTRUMENTS:
    g0 = json.loads((TABLES / f"a1_gate0_{name}.json").read_text())
    a2 = json.loads((TABLES / f"a2_validation_{name}.json").read_text())
    diag_p = TABLES / f"a2_diag_release_{name}.json"
    diag = json.loads(diag_p.read_text()) if diag_p.exists() else None
    prof = pd.read_csv(TABLES / f"a2_profile_5m_{name}.csv")
    daily = pd.read_csv(TABLES / f"a1_surface_daily_{name}.csv")
    wk = daily.iloc[::5]
    page["instruments"][name] = {
        "gate0": {k: g0[k] for k in ("first_session", "last_session", "sessions_in_window", "n_dropped_low_coverage",
                                     "dropped_low_coverage", "duplicates", "spike_reverse_candidates",
                                     "median_ratio_rv_park", "median_jump_share", "long_gap_share", "long_gap_sessions",
                                     "clock_check", "top_abs_moves")},
        "gate0_rules": g0["gate0"],
        "by_year": g0["by_year"],
        "dst_fail": [(s["session"], round(s["vs_median"], 3), s["clock"]) for s in g0["gate0"]["G0c_dst_fail"]],
        "daily": {"date": wk["date"].tolist(), "vol_1d": wk["vol_1d_pct"].round(4).tolist(),
                  "vol_4w_per_day": (100 * np.sqrt(wk["rv_4w"] / 20)).round(4).tolist(),
                  "park_1d": wk["park_vol_pct"].round(4).tolist()},
        "a2": {"before": a2["before"], "variants": {N: {k: v[k] for k in v if k not in ("release_factors_last",)}
                                                    for N, v in a2["variants"].items()},
               "release_factors_last": a2["variants"]["60"].get("release_factors_last"),
               "flat_main": a2["flat_main"]},
        "profile": {"london_min": prof["london_min"].tolist(), "before": prof["before"].round(4).tolist(),
                    "after": prof["after"].round(4).tolist()},
        "diag": diag,
    }
    dp = TABLES / f"a1_distribution_{name}.json"
    if dp.exists():
        dd = json.loads(dp.read_text())
        page["instruments"][name]["dist"] = {
            "bins_log2": dd["bins_log2"],
            "horizons": {h: {k: v[k] for k in ("pct", "p90_p10", "p99_p50", "median_per_day", "mean_per_day",
                                                "acf1_logvol", "hist_share", "n_windows")}
                         for h, v in dd["horizons"].items()}}
    bp = TABLES / f"a1b_cross_horizon_{name}.json"
    if bp.exists():
        b = json.loads(bp.read_text())
        page["instruments"][name]["a1b"] = {k: b[k] for k in ("step5_slot_relative_5m", "overlap_check", "disagreement")}
        page["instruments"][name]["a1b"]["corr"] = b["correlation"]["intraday_adjusted"]
        page["instruments"][name]["a1b"]["corr_raw"] = b["correlation"]["intraday_raw"]
        page["instruments"][name]["a1b"]["sgl"] = {q: v for q, v in b["short_given_long"].items()}
    ap = TABLES / f"a3_state_{name}.json"
    if ap.exists():
        a3 = json.loads(ap.read_text())
        page["instruments"][name]["a3"] = {k: a3[k] for k in ("live", "live_pass", "clock_check_30m_1d", "clock_check_other_pairs",
                                                               "separate", "build_up", "forecast_baseline", "corr_within_horizon")}
        page["instruments"][name]["a3"]["stability"] = {k: {"min_pearson": v["min_pearson"], "stable": v["stable"],
                                                             "min_smooth": min(q["pearson"] for q in v["pairs"][:2])}
                                                         for k, v in a3["stability"].items()}
    r3p = TABLES / f"a2_validation_{name}_run3.json"
    if r3p.exists():
        r3 = json.loads(r3p.read_text())
        pr3 = pd.read_csv(TABLES / f"a2_profile_5m_{name}_run3.csv")
        v = r3["variants"]["60"]
        page["instruments"][name]["a2_run3"] = {
            "after": v["after"], "acf_after": v["acf_after"]["bump_1session"], "pass": r3["pass_run3_rule"],
            "trimmed_N20_N120": [r3["variants"]["20"]["after"]["trimmed_max_min_5m"], r3["variants"]["120"]["after"]["trimmed_max_min_5m"]],
            "mismatch_p95_p5": v["mismatch_weeks"]["after_hybrid_clock"]["p95_p5_5m"],
            "release_minute_after": v["release_minute_mean_norm_r2"]["after"], "clusters": v["n_release_clusters"],
            "dropped_closure_days": r3["dropped_closure_days"], "profile_after": pr3["after"].round(4).tolist()}

for name, day, lab in EXAMPLES:
    g = np.load(DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    z = np.load(DATA / f"a2_rtilde_{name}.npz", allow_pickle=True)
    dates = list(g["dates"])
    if day not in dates:
        continue
    i = dates.index(day)
    r = np.concatenate([g["r"][i - 1], g["r"][i]])
    rt = np.concatenate([z["rt"][i - 1], z["rt"][i]])
    k = 30
    v_raw = np.sqrt(pd.Series(r ** 2).rolling(k).sum().to_numpy() / k)[1320:]
    v_ds = np.sqrt(pd.Series(rt ** 2).rolling(k).sum().to_numpy() / k)[1320:]
    # typical level: the trailing 20 sessions' mean per-minute vol, same units
    base = np.sqrt((z["rt"][i - 20:i] ** 2).mean())
    close = pd.Series(g["close"][i]).ffill().to_numpy()
    page["examples"].append({"instrument": name, "date": day, "label": lab, "minute": list(range(0, 1320, 5)),
                             "close": [None if not np.isfinite(x) else round(float(x), 5) for x in close[::5]],
                             "vol30_raw_bp": (1e4 * v_raw[::5]).round(3).tolist(),
                             "vol30_ds_bp": (1e4 * v_ds[::5]).round(3).tolist(),
                             "baseline_bp": round(float(1e4 * base), 3)})
dc = TABLES / "a0_data_checks_all.json"
if dc.exists():
    D = json.loads(dc.read_text())
    page["data_checks"] = {n: {"D1_both": min(x["D1"]["share_of_research_in_second"], x["D1"]["share_of_second_in_research"]),
                               "D1_match": x["D1"]["close_match_share"], "D1_pass": x["D1"]["pass"],
                               "D2_bars": x["D2"]["bars"], "D2_pass": x["D2"]["pass"],
                               "D3_days": x["D3"]["non_holiday"], "D3_pass": x["D3"]["pass"], "D3_list": x["D3"]["list"],
                               "D4_crossed": x["D4"]["crossed_close"] + x["D4"]["crossed_open"], "D4_pass": x["D4"]["pass"],
                               "D4_spread_bp": x["D4"]["median_spread_bp"],
                               "D5_cells": x["D5"]["n_cells"], "D5_ok": x["D5"]["n_ok"],
                               "D5_clear": x["D5"]["clear_reaction_cells"], "D5_clear_ok": x["D5"]["clear_reaction_ok"],
                               "D5_pass": x["D5"]["pass"]}
                           for n, x in D["instruments"].items()}
    page["data_checks_D6"] = D["D6"]["fails"]
save_json(page, OUT / "page_data.json")
print("wrote", OUT / "page_data.json", round((OUT / "page_data.json").stat().st_size / 1024), "KB")
