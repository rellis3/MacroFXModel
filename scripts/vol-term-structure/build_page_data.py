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
save_json(page, OUT / "page_data.json")
print("wrote", OUT / "page_data.json", round((OUT / "page_data.json").stat().st_size / 1024), "KB")
