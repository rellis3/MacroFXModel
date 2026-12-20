"""Bug audit + null decomposition for ema-9-20-cross-3m (MD files/CLAUDE.md,
"Before calling a null"; owner's "a null gets decomposed" rule).
Run: python3 -I scripts/ema-9-20-cross-3m/audit.py
"""
import gzip, json, sys
from pathlib import Path

import numpy as np, pandas as pd
from zoneinfo import ZoneInfo

FAMILY = Path(__file__).resolve().parents[1] / "ema9-vwap-cross-3m"
sys.path.insert(0, str(FAMILY))
import engine as E, core as K, study as S            # noqa: E402

NY = ZoneInfo("America/New_York")
OUT = Path("analysis/output/ema-9-20-cross-3m")
SEED, COST, HOR = 20261219, 0.68, [5, 10, 20, 40]
A, D = {}, {}

# The first session WARMS the EMA recursion and is not scored, matching run.py's
# warm_sessions=1. Slicing it off before the recursion (what both this file and run.py did
# until the 2026-12-19 audit) leaves the first scored session cold instead.
DATA = {n: S.sessions_from_bars(E.rth_3m_bars(E.load_m1(k))) for n, k in E.INSTRUMENTS.items()}
DATES = sorted({s["date"] for v in DATA.values() for s in v[1:]})


def boot(vals, dates, b=2000, seed=SEED):
    uniq, inv = np.unique(dates, return_inverse=True)
    by = [np.where(inv == i)[0] for i in range(len(uniq))]
    r = np.random.default_rng(seed); o = np.empty(b)
    for i in range(b):
        o[i] = vals[np.concatenate([by[j] for j in r.integers(0, len(by), len(by))])].mean()
    return float(vals.mean()), float(np.percentile(o, 2.5)), float(np.percentile(o, 97.5))


# ---- 1. clock + bars (same store as the banked study; re-checked, not assumed) ----
m1 = E.load_m1(E.INSTRUMENTS["NQ"])
ny = m1.index.tz_convert(NY); mins = ny.hour * 60 + ny.minute
sel = (mins >= 570) & (mins < 960) & (ny.dayofweek < 5)
bars = E.rth_3m_bars(m1)
per = bars.groupby("session").size()
A["1_clock_and_bars"] = dict(
    utc_hour_of_0930_open=sorted({t.hour for t in m1.index[sel][mins[sel] == 570]}),
    sessions=int(len(per)), all_130=bool((per == 130).all()),
    high_ge_low=bool((bars.high >= bars.low).all()),
    high_ge_body=bool((bars.high >= bars[["open", "close"]].max(axis=1) - 1e-9).all()),
    scored_sessions=len(DATES),
    first_session_is_warmup_only_not_dropped=True,
    note="both UTC hours must appear (13 EDT / 14 EST); only the wick-exit variant reads a high or low")

# ---- 2. both EMAs against pandas, and the cross set against an independent computation ----
d = bars[bars.session == sorted(bars.session.unique())[10]].sort_values("slot")
c = d["close"].to_numpy(float)
A["2_indicators"] = dict(
    ema9_matches_pandas=bool(np.allclose(K.ema9(c, alpha=2 / 10), pd.Series(c).ewm(alpha=0.2, adjust=False).mean(), atol=1e-9)),
    ema20_matches_pandas=bool(np.allclose(K.ema9(c, alpha=2 / 21), pd.Series(c).ewm(alpha=2 / 21, adjust=False).mean(), atol=1e-9)))

# independent cross count on the continuous RTH series, per instrument
tr_all = pd.read_csv(gzip.open(OUT / "trades.csv.gz", "rt"))
indep = {}
for name in DATA:
    closes, marks = [], []
    for s in DATA[name]:
        closes.append(s["c"]); marks.append(np.full(len(s["c"]), len(closes) - 1))
    warm_len = len(DATA[name][0]["c"])            # session 0 is warm-up only, never scored
    cc = np.concatenate(closes)
    e9 = pd.Series(cc).ewm(alpha=2 / 10, adjust=False).mean().to_numpy()
    e20 = pd.Series(cc).ewm(alpha=2 / 21, adjust=False).mean().to_numpy()
    sg = np.sign(e9 - e20)
    sess_id = np.concatenate(marks)
    within = (sg[1:] != sg[:-1]) & (sg[1:] != 0) & (sess_id[1:] == sess_id[:-1])
    within &= np.arange(1, len(sg)) >= warm_len   # drop the warm-up session's own crosses
    # a cross printed by the session's FINAL bar cannot be entered (the fill would be the
    # 16:00 close you are flattening at), so the engine skips it: count those separately
    # rather than calling the difference a defect.
    is_last = np.zeros(len(sg), bool)
    is_last[np.flatnonzero(np.diff(sess_id, append=sess_id[-1] + 1) != 0)] = True
    flips_all = int(within.sum())
    flips_tradeable = int((within & ~is_last[1:]).sum())
    got = int((tr_all[(tr_all.cell == "E1") & (tr_all.inst == name)]).shape[0])
    indep[name] = dict(independent_within_session_flips=flips_all,
                       crosses_on_the_final_bar_not_tradeable=flips_all - flips_tradeable,
                       tradeable_flips=flips_tradeable, engine_E1_trades=got,
                       diff=flips_tradeable - got)
A["2_cross_count_vs_independent"] = indep

# ---- 3. lookahead ----
r = json.load(open(OUT / "results.json"))
A["3_lookahead"] = dict(
    honest_minus_optimistic_E1=round(r["by_cell"]["E1"]["base"]["net_bp"]
                                     - r["by_cell"]["E1"]["variants"]["V1_optimistic_fill"]["net_bp"], 4),
    honest_minus_optimistic_E2=round(r["by_cell"]["E2"]["base"]["net_bp"]
                                     - r["by_cell"]["E2"]["variants"]["V1_optimistic_fill"]["net_bp"], 4),
    note="entries and exits fill at the open of the bar AFTER the signal bar; a rule living on "
         "intrabar information would move a lot between the two fills")

# ---- 4. dtypes / NaN / bookkeeping ----
A["4_dtypes_nan"] = dict(nan=int(tr_all.gross_bp.isna().sum()), inf=int(np.isinf(tr_all.gross_bp).sum()),
                         sides=sorted(tr_all.side.unique().tolist()),
                         exit_after_entry=bool((tr_all.i1 > tr_all.i0).all()),
                         cells=sorted(tr_all.cell.unique().tolist()),
                         same_entry_bars_both_cells=bool(
                             (tr_all[tr_all.cell == "E1"].i0.to_numpy() == tr_all[tr_all.cell == "E2"].i0.to_numpy()).all()))

# ---- 5. costs, 6. controls ----
A["5_costs"] = {c_: round(r["by_cell"][c_]["base"]["gross_bp"] - r["by_cell"][c_]["base"]["net_bp"], 4)
                for c_ in ("E1", "E2")} | {"expected": COST}
# C1 is a genuine re-run with the signal reversed, so "mirror == -gross" is a real test only
# where the exit is side-independent (E1). E2 exits on a close through the EMA9 AGAINST the
# position, so its mirror is a different object and must NOT be asserted equal: the figures are
# reported instead. Asserting it for both is what made this check vacuous before 2026-12-19.
A["6_controls"] = dict(
    mirror_matches_negation_E1=bool(abs(r["controls"]["C1_mirror_E1"]["gross_bp"]
                                        + r["by_cell"]["E1"]["base"]["gross_bp"]) < 1e-9),
    E2_mirror_gross=r["controls"]["C1_mirror_E2"]["gross_bp"],
    E2_negated_column_gross=r["controls"]["C1_mirror_E2"]["negated_column_gross_bp"],
    E2_mirror_is_not_the_negation="expected: E2's exit is side-dependent",
    random_side_is_minus_cost=all(abs(r["controls"][f"C2_random_side_{c_}"]["mean"] + COST) < 0.1
                                  for c_ in ("E1", "E2")),
    perfect_foresight_positive=bool(r["controls"]["C6_perfect_foresight_E1"]["net_bp"] > 5))
A["clean"] = bool(A["1_clock_and_bars"]["all_130"] and A["2_indicators"]["ema9_matches_pandas"]
                  and A["2_indicators"]["ema20_matches_pandas"]
                  and all(v["diff"] == 0 for v in indep.values())
                  and A["4_dtypes_nan"]["nan"] == 0 and A["4_dtypes_nan"]["same_entry_bars_both_cells"]
                  and all(abs(A["5_costs"][c_] - COST) < 1e-6 for c_ in ("E1", "E2"))
                  and A["6_controls"]["mirror_matches_negation_E1"]
                  and A["6_controls"]["random_side_is_minus_cost"]
                  and A["6_controls"]["perfect_foresight_positive"])
(OUT / "AUDIT.json").write_text(json.dumps(A, indent=1, default=str))
print(json.dumps(A, indent=1, default=str))

# ---------------------------------------------------------------- decomposition
rows = []
for name, sess in DATA.items():
    carry9 = carry20 = None
    for si, s in enumerate(sess):
        o, h, l, c = s["o"], s["h"], s["l"], s["c"]
        e9 = K.ema9(c, 2 / 10) if carry9 is None else K.ema9(np.concatenate(([carry9], c)), 2 / 10)[1:]
        e20 = K.ema9(c, 2 / 21) if carry20 is None else K.ema9(np.concatenate(([carry20], c)), 2 / 21)[1:]
        carry9, carry20 = e9[-1], e20[-1]
        diff = np.sign(e9 - e20); n = len(c)
        if si == 0:
            continue                               # warm-up session: carries updated, nothing booked
        for t in range(1, n - 1):
            if diff[t] == 0 or diff[t] == diff[t - 1]:
                continue
            side, px0 = diff[t], o[t + 1]
            row = dict(inst=name, date=s["date"], slot=t, side=side)
            for H in HOR:
                row[f"h{H}"] = float(side * np.log(c[min(n - 1, t + H)] / px0) * 1e4)
            row["to_close"] = float(side * np.log(c[n - 1] / px0) * 1e4)
            rows.append(row)
real = pd.DataFrame(rows)

rng = np.random.default_rng(SEED + 11)
shuf = []
for _ in range(20):
    acc = {f"h{H}": [] for H in HOR} | {"to_close": []}
    for name, sess in DATA.items():
        for s in sess[1:]:
            p = rng.permutation(len(s["c"]))
            o, h, l, c = s["o"][p], s["h"][p], s["l"][p], s["c"][p]
            e9, e20 = K.ema9(c, 2 / 10), K.ema9(c, 2 / 21)
            diff = np.sign(e9 - e20); n = len(c)
            for t in range(1, n - 1):
                if diff[t] == 0 or diff[t] == diff[t - 1]:
                    continue
                side, px0 = diff[t], o[t + 1]
                for H in HOR:
                    acc[f"h{H}"].append(side * np.log(c[min(n - 1, t + H)] / px0) * 1e4)
                acc["to_close"].append(side * np.log(c[n - 1] / px0) * 1e4)
    shuf.append({k: float(np.mean(v)) for k, v in acc.items()})

D["P1_direction_at_fixed_horizons"] = {}
for col in [f"h{H}" for H in HOR] + ["to_close"]:
    m, lo, hi = boot(real[col].to_numpy(), real["date"].to_numpy())
    sm = np.array([d_[col] for d_ in shuf])
    D["P1_direction_at_fixed_horizons"][col] = dict(
        gross_bp=round(m, 3), ci95=[round(lo, 3), round(hi, 3)],
        hit_rate=round(float((real[col] > 0).mean()), 4), shuffled_mean=round(float(sm.mean()), 3),
        shuffled_sd=round(float(sm.std()), 3), real_pctile_vs_shuffled=round(float((sm < m).mean() * 100), 1))

D["P2_exit_vs_time_exits"] = {}
for cell in ("E1", "E2"):
    b = r["by_cell"][cell]["base"]
    D["P2_exit_vs_time_exits"][f"{cell} (the rule)"] = dict(net_bp=b["net_bp"], ci95=b["ci95"],
                                                            bars_held=b["bars_held"], win_rate=b["win_rate"])
for H in HOR + ["to_close"]:
    col = f"h{H}" if H != "to_close" else "to_close"
    m, lo, hi = boot(real[col].to_numpy() - COST, real["date"].to_numpy())
    D["P2_exit_vs_time_exits"][f"fixed {H} bars" if H != "to_close" else "hold to 16:00"] = dict(
        net_bp=round(m, 3), ci95=[round(lo, 3), round(hi, 3)],
        win_rate=round(float((real[col] - COST > 0).mean()), 4))

D["P3_cost_and_concentration"] = {}
for cell in ("E1", "E2"):
    g = tr_all[tr_all.cell == cell].gross_bp.to_numpy()
    dt = tr_all[tr_all.cell == cell].date.to_numpy()
    k = max(1, int(round(0.01 * len(g))))
    top = np.argsort(g)[-k:]
    mask = np.ones(len(g), bool); mask[top] = False
    m_ex, lo_ex, hi_ex = boot((g - COST)[mask], dt[mask])
    D["P3_cost_and_concentration"][cell] = dict(
        gross_bp=round(float(g.mean()), 3), cost_bp=COST, net_bp=round(float(g.mean() - COST), 3),
        net_without_top1pct=round(m_ex, 3), ci95_without_top1pct=[round(lo_ex, 3), round(hi_ex, 3)],
        top1pct_trades=int(k), win_rate=round(float((g - COST > 0).mean()), 4),
        median_net_bp=round(float(np.median(g - COST)), 3), mean_abs_bp=round(float(np.abs(g).mean()), 2))

(OUT / "decomposition.json").write_text(json.dumps(D, indent=1, default=str))
print(json.dumps(D, indent=1, default=str))
