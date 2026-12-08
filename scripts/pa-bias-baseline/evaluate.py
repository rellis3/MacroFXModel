"""Score the benchmark sides on the pa-bias-baseline panel -> RESULTS.md + results.json.

Per class (fx / metal / index / all) x horizon (1, 5, 20 London sessions) x arm:
  hit honest  share of decisive triple-barrier labels the side won; a same-minute double touch counts as a loss
  hit opt.    the same with a double touch counted as a win (the gap between them = intrabar ambiguity)
  z           mean of side x fz (forward return in horizon sigma)
  CI          date-clustered moving-block bootstrap (block 20 decision dates, 2,000 reps, seed 20261208):
              per-date mean over the class's instruments, then blocks of dates, so overlapping labels and
              cross-instrument correlation are both inside the interval
  vs long     paired (side - long) on the same rows; vs drift: (side - drift side), where drift is defined
  years +     calendar years with a positive mean (of 11)
Run: python scripts/pa-bias-baseline/evaluate.py
"""
import json

import numpy as np
import pandas as pd

import pabias as pb

SEED, BLOCK, REPS = 20261208, 20, 2000

FINDINGS = [
    "1. **The target is noisy and the barrier is wide enough to be unambiguous.** 22% of rows move less than 0.25 horizon sigma either way; "
    "the +-1 sigma barrier is touched on neither side by the end on 42-49% of rows. A same-minute double touch is ~0%, so honest and optimistic hits agree for these labels.",
    "2. **FX: nothing beats zero.** Every benchmark is within +-0.05 sigma. Single-pair trend loses (20d and 60d trend, 20-day horizon: -0.046 sigma, positive in 2 of 11 years); "
    "1-day reversal is the only side that leans positive (+0.016 at 20 days, 8/11 years, CI touching 0). A pair's own past price has not predicted its next 1-20 days since 2016.",
    "3. **Gold: always-long is the bar.** +0.114 sigma at 5 days, +0.235 at 20 days (barrier hit 55.5% / 60.5%). No timing side beats it; 60-day trend comes closest. Any gold short call has to pay for the drift it gives up.",
    "4. **Indices: the return label and the barrier label disagree.** Always-long earns +0.076 / +0.148 sigma at 5 / 20 days, yet loses the barrier race (48.4% at 5 days): "
    "rises are slow, falls are fast (negative skew). Every timing side is worse than always-long, significantly so at 20 days (20d trend -0.174, close location -0.158). Short index calls cost -0.07 to -0.24 sigma.",
    "5. **Design change from this:** the primary score is the forward return in horizon sigma, paired against the drift side on the same rows (it carries the index drift and the skew correctly). "
    "The barrier label stays as a second view and as the trade-shaped outcome; a symmetric barrier understates long index calls.",
    "6. **Max Cole (two months, one market phase, descriptive):** his side scored +0.18 sigma to the end of the day and +0.51 over 5 days, during a stretch when always-long lost (-0.55 over 5 days). "
    "His sides agree with yesterday's close location 81% of the time and with the 60-day trend 71%, and on his days those two sides scored about as well as he did (+0.47 and +0.36 over 5 days). "
    "Over the whole history those sides are near zero, so the long record says this was the market phase, not a direction edge. His realised result in the copier's own record (all 225 resolved signals: mean +0.53R, median +0.13R, carried by five 8-16R winners; +0.23R without them) "
    "looks like it comes from where he enters, stops and lets winners run, not from which way he calls.",
    "7. **The bar for the model (steps 3-4):** per class, beat the drift side on paired forward z with a date-block CI above 0, in both halves and in most years. "
    "For FX that means anything reliably above ~+0.02 sigma at 5 days; for gold and indices, anything that adds to always-long rather than replacing it.",
]
OUT = pb.REPO / "analysis" / "output" / "pa-bias-baseline"


def block_ci(per_date: pd.Series, rng) -> tuple:
    v = per_date.sort_index().values
    n = len(v)
    if n < 2 * BLOCK:
        return (np.nan, np.nan)
    nb = int(np.ceil(n / BLOCK))
    starts = rng.integers(0, n - BLOCK + 1, size=(REPS, nb))
    idx = (starts[:, :, None] + np.arange(BLOCK)[None, None, :]).reshape(REPS, -1)[:, :n]
    m = v[idx].mean(axis=1)
    return (float(np.percentile(m, 2.5)), float(np.percentile(m, 97.5)))


def score(df: pd.DataFrame, side_col: str, H: int, rng) -> dict:
    x = df[df[side_col].notna() & df[f"fz{H}"].notna()]
    s, fz, tb = x[side_col].values, x[f"fz{H}"].values, x[f"tb{H}"].values
    dec = tb != 0
    win_h = (tb == s) & (tb != 2)
    win_o = win_h | (tb == 2)
    sz = pd.Series(s * fz, index=x.index)
    per_date = sz.groupby(x.date).mean()
    long_z = pd.Series(fz, index=x.index)
    diff_long = (sz - long_z).groupby(x.date).mean()
    yr = per_date.groupby(per_date.index.year).mean()
    side_long = s > 0
    return {
        "n": int(len(x)), "dates": int(len(per_date)),
        "hit_honest": float(win_h[dec].mean()) if dec.any() else np.nan,
        "hit_opt": float(win_o[dec].mean()) if dec.any() else np.nan,
        "timeout": float((tb == 0).mean()), "double_touch": float((tb == 2).mean()),
        "z": float(sz.mean()), "z_ci": block_ci(per_date, rng),
        "z_vs_long": float((sz - long_z).mean()), "z_vs_long_ci": block_ci(diff_long, rng),
        "years_pos": int((yr > 0).sum()), "years": int(len(yr)),
        "worst_year": float(yr.min()), "best_year": float(yr.max()),
        "share_long_calls": float(side_long.mean()),
        "z_long_calls": float(sz[side_long].mean()) if side_long.any() else np.nan,
        "z_short_calls": float(sz[~side_long].mean()) if (~side_long).any() else np.nan,
    }


def main():
    rng = np.random.default_rng(SEED)
    P = pd.read_parquet(OUT / "panel.parquet")
    groups = {"fx": P[P.cls == "fx"], "metal": P[P.cls == "metal"], "index": P[P.cls == "index"], "all": P}
    res = {"seed": SEED, "block": BLOCK, "reps": REPS, "K_barrier_sigma": pb.K, "horizons": list(pb.HORIZONS),
           "span": [str(P.date.min().date()), str(P.date.max().date())], "instruments": pb.INSTRUMENTS,
           "rows": int(len(P)), "cells": {}, "noise": {}, "per_instrument_h5": {}}
    for g, df in groups.items():
        for H in pb.HORIZONS:
            res["noise"][f"{g}:{H}"] = {
                "abs_fz_lt_0.25": float((df[f"fz{H}"].abs() < 0.25).mean()),
                "base_up_share_fz": float((df[f"fz{H}"] > 0).mean()),
                "tb_up": float((df[f"tb{H}"] == 1).mean()), "tb_down": float((df[f"tb{H}"] == -1).mean()),
                "tb_timeout": float((df[f"tb{H}"] == 0).mean()), "tb_double": float((df[f"tb{H}"] == 2).mean())}
            for arm in pb.ARMS:
                col = f"s_drift{H}" if arm == "drift" else f"s_{arm}"
                res["cells"][f"{g}:{H}:{arm}"] = score(df, col, H, rng)
                # vs drift (paired, rows where drift exists)
                if arm != "drift":
                    y = df[df[col].notna() & df[f"s_drift{H}"].notna() & df[f"fz{H}"].notna()]
                    d = (y[col] - y[f"s_drift{H}"]) * y[f"fz{H}"]
                    pdm = d.groupby(y.date).mean()
                    res["cells"][f"{g}:{H}:{arm}"]["z_vs_drift"] = float(d.mean())
                    res["cells"][f"{g}:{H}:{arm}"]["z_vs_drift_ci"] = block_ci(pdm, rng)
    for k, df in P.groupby("inst"):
        res["per_instrument_h5"][k] = {a: float((df[f"s_drift5" if a == "drift" else f"s_{a}"] * df.fz5).mean()) for a in pb.ARMS}
        res["per_instrument_h5"][k]["up_share"] = float((df.fz5 > 0).mean())
    (OUT / "results.json").write_text(json.dumps(res, indent=1, default=float))
    write_md(res)


def f(x, p=3, sign=True):
    return "—" if x is None or (isinstance(x, float) and np.isnan(x)) else (f"{x:+.{p}f}" if sign else f"{x:.{p}f}")


def write_md(res):
    mx = json.loads((OUT / "max_arm.json").read_text()) if (OUT / "max_arm.json").exists() else None
    L = ["# pa-bias-baseline: the bars a price-action bias model has to beat",
         "", "*Exploratory, not pre-registered.* Steps 1-2 of the fresh bias system (owner 2026-12-08): labels and benchmarks, no model.",
         f"Panel: {res['rows']:,} instrument-days, {len(res['instruments'])} instruments (27 FX, gold, NQ, SPX500, US30, DE30, UK100, US2000), "
         f"London-midnight decisions {res['span'][0]} to {res['span'][1]}, OANDA mid M1. Seed {res['seed']}; date-block bootstrap, block {res['block']}, {res['reps']} reps.",
         "", "Scripts: `scripts/pa-bias-baseline/` (`pabias.py` library, `build.py`, `evaluate.py`, `max_arm.py`, `test_lookahead.py`).",
         "", "## Findings (written 2026-12-08 from the tables below)", "", *FINDINGS,
         "", "## Lookahead test", "",
         "`test_lookahead.py` rebuilt the whole panel 12 times (EURUSD, gold, NQ, 4 random dates each) with every M1 bar at or after the decision distorted: 120 decision-time feature checks, 0 differences; the 5-day label changed on 12 of 12 (positive control). Every benchmark side and the drift estimate are point-in-time.",
         "", "## How noisy the target is", "",
         "| class | H | \\|fz\\|<0.25 | fz > 0 | barrier up first | down first | neither | same-minute both |", "|---|---|---|---|---|---|---|---|"]
    for k, v in res["noise"].items():
        g, H = k.split(":")
        L.append(f"| {g} | {H} | {v['abs_fz_lt_0.25']:.1%} | {v['base_up_share_fz']:.1%} | {v['tb_up']:.1%} | {v['tb_down']:.1%} | {v['tb_timeout']:.1%} | {v['tb_double']:.2%} |")
    L += ["", "## Benchmark sides", "",
          "z = mean of side x forward return in horizon sigma. Hit = share of decisive barrier labels won (honest: a same-minute double touch is a loss). 'vs long' / 'vs drift' are paired on the same rows. CIs are date-block bootstrap 95%.", ""]
    for g in ("fx", "metal", "index", "all"):
        L += [f"### {g}", "", "| H | arm | n | hit honest | hit opt. | z | 95% CI | vs long | 95% CI | vs drift | 95% CI | years + | long calls | z long calls | z short calls |",
              "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
        for H in res["horizons"]:
            for arm in pb.ARMS:
                c = res["cells"][f"{g}:{H}:{arm}"]
                L.append(f"| {H} | {arm} | {c['n']:,} | {c['hit_honest']:.1%} | {c['hit_opt']:.1%} | {f(c['z'])} | [{f(c['z_ci'][0],2)}, {f(c['z_ci'][1],2)}] | "
                         f"{f(c['z_vs_long'])} | [{f(c['z_vs_long_ci'][0],2)}, {f(c['z_vs_long_ci'][1],2)}] | "
                         f"{f(c.get('z_vs_drift'))} | [{f((c.get('z_vs_drift_ci') or [np.nan])[0],2)}, {f((c.get('z_vs_drift_ci') or [np.nan,np.nan])[1],2)}] | "
                         f"{c['years_pos']}/{c['years']} | {c['share_long_calls']:.0%} | {f(c['z_long_calls'])} | {f(c['z_short_calls'])} |")
        L.append("")
    L += ["## Per instrument, 5-day z by arm", "", "| inst | up share | " + " | ".join(pb.ARMS) + " |", "|---|---|" + "---|" * len(pb.ARMS)]
    for k, v in res["per_instrument_h5"].items():
        L.append(f"| {k} | {v['up_share']:.1%} | " + " | ".join(f(v[a], 3) for a in pb.ARMS) + " |")
    if mx:
        L += ["", "## Side arm: Max Cole's posted sides (his clock)", "",
              f"First signal per instrument per London day, {mx['span'][0]} to {mx['span'][1]}: {mx['n_signals_first_per_day']} instrument-days, {mx['n_scored']} scored "
              f"(FX {mx['by_class'].get('fx',0)}, index {mx['by_class'].get('index',0)}, gold {mx['by_class'].get('metal',0)}; crypto skipped). Path from his post minute to the next London midnight (rest of day, daily sigma) and to the 5th midnight (horizon sigma). "
              "Benchmarks are the sides known at that day's midnight, before his post, scored on the same label. About two months and one market phase: descriptive only.", "",
              "| label | arm | n | days | z | 95% CI (day bootstrap) | hit honest |", "|---|---|---|---|---|---|---|"]
        for k, v in mx["arms"].items():
            lab, arm = k.split(":")
            L.append(f"| {'rest of day' if lab == 'rod' else '5 days'} | {arm} | {v['n']} | {v['days']} | {f(v['mean_signed_z'])} | [{f(v['ci95'][0],2)}, {f(v['ci95'][1],2)}] | {v['hit_honest']:.1%} |")
        L += ["", "How often each benchmark side agreed with Max's side: " + ", ".join(f"{a} {v:.0%}" for a, v in mx["agreement_with_max"].items()) + "."]
    L += ["", "## Jordan", "",
          "One Macro Bot list on record (30 Nov 2026) and his inputs are not shared (owner 2026-12-01), so there is no history to score. His clock (decided the evening before, entered at London midnight) is this panel's decision clock, so any list the owner logs can be scored on exactly these labels, forward."]
    (OUT / "RESULTS.md").write_text("\n".join(L) + "\n", encoding="utf-8")


if __name__ == "__main__":
    pb.below_normal()
    main()
