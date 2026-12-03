"""G1: dealer gamma as a calm-regime range layer for NQ (book section 27; library: "Dealer Gamma Exposure and Overnight
Gap Risk": gamma adds range information only in calm regimes).

Data check first (written to layers/gex/data_check.json):
  source   oi_research_book/data/gex_range_es/nyc/daily_master_near_nas100_usd.parquet, net_gex_sum (near-dated CME
           NQ options open interest, the G2 study's input), CME trade date D
  timing   OI(D) is published about 15-16 UTC on D+1, so it is first usable for the London session two business days
           later (D+2, 00:00 London). Each London date takes the latest D with D + 2 business days <= date, at most
           5 business days old; otherwise no label (multiplier 1).
  coverage 2020-09-04 to 2026-08-20, about 130 dates a year (not every session); extending it needs a paid pull.
Layer `gex`: labels calm & short gamma / calm & long gamma (calm = C.OG regime low, as `calm`); every other day = 1.
Reference variant `gexall`: short / long gamma on every regime (the G2 setting), same fit.
Fit, placebo and scoring as the cut layers (layers.py). With/without vs `calm`: layers.py NQ calm,gex.

    python scripts/vol-term-structure/layer_gex.py
"""
import json

import numpy as np
import pandas as pd
from pandas.tseries.offsets import BDay

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import layers as LY
import r1_residuals as R1
from layer_cuts import verdict

SRC = LY.MAIN / "oi_research_book" / "data" / "gex_range_es" / "nyc" / "daily_master_near_nas100_usd.parquet"


def gex_asof(dates):
    g = pd.read_parquet(SRC)[["date", "net_gex_sum"]]
    g["date"] = pd.to_datetime(g["date"])
    g = g.dropna().sort_values("date")
    g["usable"] = g["date"] + 2 * BDay()
    u = g["usable"].to_numpy()
    idx = np.searchsorted(u, np.asarray(dates, dtype="datetime64[ns]"), side="right") - 1
    val = np.where(idx >= 0, g["net_gex_sum"].to_numpy()[np.clip(idx, 0, None)], np.nan)
    src = np.where(idx >= 0, g["date"].to_numpy()[np.clip(idx, 0, None)], np.datetime64("NaT"))
    age = np.array([len(pd.bdate_range(s, d)) - 1 if not pd.isna(s) else 99 for s, d in zip(src, dates)])
    val = np.where(age <= 5, val, np.nan)
    return val, src, age, g


def run():
    f = R1.frame("NQ").copy()
    val, src, age, g = gex_asof(f["date"].to_numpy())
    have = np.isfinite(val)
    calm = f["regime"].to_numpy() == 0
    chk = {"source": str(SRC.relative_to(LY.MAIN)), "rows": int(len(g)), "first": str(g["date"].min().date()), "last": str(g["date"].max().date()),
           "per_year": {int(k): int(v) for k, v in g.groupby(g["date"].dt.year).size().items()},
           "short_gamma_share_per_year": {int(k): round(float(v), 2) for k, v in (g["net_gex_sum"] < 0).groupby(g["date"].dt.year).mean().items()},
           "timing": "OI(D) usable from London session D + 2 business days (published ~15-16 UTC on D+1); max age 5 business days",
           "point_in_time": True,
           "london_sessions_with_gex": int(have.sum()), "of_which_calm": int((have & calm).sum()),
           "calm_short": int((have & calm & (val < 0)).sum()), "calm_long": int((have & calm & (val >= 0)).sum()),
           "check_no_future": bool(np.all(pd.to_datetime(src[have]) + 2 * BDay() <= f["date"][have].to_numpy())),
           "coverage_gap": "no GEX after 2026-08-20 and before 2020-09-04; those days get multiplier 1 (layer silent)"}
    (LY.LDIR / "gex").mkdir(parents=True, exist_ok=True)
    (LY.LDIR / "gex" / "data_check.json").write_text(json.dumps(chk, indent=1), encoding="utf-8")
    print("data check:", {k: chk[k] for k in ("first", "last", "london_sessions_with_gex", "of_which_calm", "calm_short", "calm_long", "check_no_future")}, flush=True)
    out = {}
    for name, lab in (("gex", np.where(have & calm, np.where(val < 0, "calm_short", "calm_long"), None)),
                      ("gexall", np.where(have, np.where(val < 0, "short", "long"), None))):
        lab = np.asarray(lab, dtype=object)
        M, fits = LY.fit_cut(f, lab, min_n=30)
        P, _ = LY.fit_cut(f, lab, min_n=30, shuffle=True, seed=7)
        r = LY.write_layer(name, "NQ", f, M, fits, {"layer": name, "data_check": chk}, P)
        on = (M.to_numpy() != 1).any(1) & (f["date"] >= LY.FIRST_TEST).to_numpy()
        r["days_layer_active_in_test"] = int(on.sum())
        r["on_active_days_only"] = LY.compare(f, M, None, sel=on)
        r["placebo_on_active_days"] = LY.compare(f, P, None, sel=(P.to_numpy() != 1).any(1))
        r["verdict"] = verdict(r)
        (LY.LDIR / name / "score_NQ.json").write_text(json.dumps(r, indent=1), encoding="utf-8")
        LY.write_meta(name, {"layer": name, "instrument": "NQ",
                             "what": ("dealer gamma sign in the calm regime only" if name == "gex" else "dealer gamma sign, every regime (G2 reference)"),
                             "changes": "m_<line>_p<q> multipliers", "fit": "walk-forward as layers.fit_cut, min 30 days per label",
                             "placebo": "labels shuffled across days", "default": "off", "verdict": r["verdict"],
                             "data_check": "layers/gex/data_check.json", "forward_holdout_from": "2026-12-04 (no GEX after 2026-08-20 yet: silent)"})
        a = r["on_active_days_only"]
        print(f"{name}: all test days {r['vs_base']['pinball_change_pct']} | active days {r['days_layer_active_in_test']}: "
              f"{a and a['pinball_change_pct']} HL {a and [a['per_line_pct'][f'hl_p{t}'] for t in (50, 75, 90)]} | placebo active "
              f"{r['placebo_on_active_days'] and r['placebo_on_active_days']['pinball_change_pct']} -> {r['verdict']} | last fit {fits[list(fits)[-2]]}", flush=True)
        out[name] = r
    return out


if __name__ == "__main__":
    run()
