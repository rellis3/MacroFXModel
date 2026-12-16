"""Bug audit for ema9-vwap-cross-3m, run before the verdict (MD files/CLAUDE.md,
"Before calling a null"): alignment / time zones, lookahead, indexing, dtypes, NaN,
costs, and the controls' expected behaviour.
Run: python3 -I scripts/ema9-vwap-cross-3m/audit.py
"""
import json, os, sys
import numpy as np, pandas as pd
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import engine as E, core as K                                      # noqa: E402

NY = ZoneInfo("America/New_York")
OUT = "analysis/output/ema9-vwap-cross-3m"
A = {}

# 1. alignment / time zone -----------------------------------------------------
m1 = E.load_m1(E.INSTRUMENTS["NQ"])
ny = m1.index.tz_convert(NY)
mins = ny.hour * 60 + ny.minute
sel = (mins >= 570) & (mins < 960) & (ny.dayofweek < 5)
sub = ny[sel]
days = pd.Series(sub.date)
first = pd.Series([t.strftime("%H:%M") for t in sub]).groupby(days.to_numpy()).min()
last = pd.Series([t.strftime("%H:%M") for t in sub]).groupby(days.to_numpy()).max()
A["1_alignment"] = dict(
    first_rth_minute=sorted(first.unique().tolist()), last_rth_minute=sorted(last.unique().tolist()),
    dst_sessions_before_nov1=int((pd.Index(sorted(set(sub.date))) < pd.Timestamp("2026-11-01").date()).sum()),
    dst_sessions_after=int((pd.Index(sorted(set(sub.date))) >= pd.Timestamp("2026-11-01").date()).sum()),
    utc_hour_of_0930_open=sorted({t.hour for t in m1.index[sel][mins[sel] == 570]}),
    note="both UTC hours must appear (13 in EDT, 14 in EST) or the clock is wrong")
bars = E.rth_3m_bars(m1)
per = bars.groupby("session").size()
A["1_bars"] = dict(sessions=int(len(per)), all_130=bool((per == 130).all()),
                   m1_per_bar=bars.n_m1.value_counts().to_dict(),
                   high_ge_low=bool((bars.high >= bars.low).all()),
                   high_ge_close=bool((bars.high >= bars[["open", "close"]].max(axis=1) - 1e-9).all()),
                   note="3-minute high/low are the max/min of the three M1 highs/lows")

# 2. indicators against an independent implementation --------------------------
d = bars[bars.session == sorted(bars.session.unique())[10]].sort_values("slot")
c = d["close"].to_numpy(float)
ema_ref = pd.Series(c).ewm(alpha=0.2, adjust=False).mean().to_numpy()
p4 = ((d.open + d.high + d.low + d.close) / 4).to_numpy(float)
vwap_ref = np.cumsum(p4) / np.arange(1, len(p4) + 1)
A["2_indicators"] = dict(ema_matches_pandas_ewm=bool(np.allclose(K.ema9(c), ema_ref, atol=1e-9)),
                         vwap_matches_cummean=bool(np.allclose(
                             K.vwap_ohlc4(d.open.to_numpy(float), d.high.to_numpy(float),
                                          d.low.to_numpy(float), c), vwap_ref, atol=1e-9)))

# 3. lookahead: every honest fill is a price from a bar AFTER the decision bar ---
ind = E.add_indicators(bars)
tr = E.run(ind, fill="honest")
bad = 0
for _, t in tr.iterrows():
    s = ind[(ind.session == t.session)].sort_values("slot")
    want = float(s.loc[s.slot == t.entry_slot + 1, "open"].iloc[0])
    if abs(want - t.entry_px) > 1e-9:
        bad += 1
A["3_lookahead"] = dict(entries_not_at_next_bar_open=int(bad), trades=int(len(tr)),
                        honest_minus_optimistic_bp=round(float(
                            E.run(ind, fill="honest").gross_bp.mean() - E.run(ind, fill="optimistic").gross_bp.mean()), 4),
                        note="a rule that lived on intrabar information would change a lot between the two fills")

# 4. dtypes / NaN ---------------------------------------------------------------
j = json.load(open(f"{OUT}/results.json"))
tb = pd.read_csv(f"{OUT}/trades_base.csv")
A["4_dtypes_nan"] = dict(nan_in_gross=int(tb.gross_bp.isna().sum()), inf=int(np.isinf(tb.gross_bp).sum()),
                         sides=sorted(tb.side.unique().tolist()),
                         exit_after_entry=bool((tb.i1 > tb.i0).all()),
                         entry_before_warmup=int((tb.i0 < 9).sum()),
                         m1_dtype=str(m1.close.dtype))

# 5. costs ----------------------------------------------------------------------
A["5_costs"] = dict(gross_minus_net=round(j["base"]["gross_bp"] - j["base"]["net_bp"], 4),
                    expected=j["meta"]["cost_bp_round_trip"],
                    applied_once_per_round_trip=bool(abs((j["base"]["gross_bp"] - j["base"]["net_bp"]) - 0.68) < 1e-6))

# 6. controls behave as they should ---------------------------------------------
c1, c2, c6 = j["controls"]["C1_mirror"], j["controls"]["C2_random_side"], j["controls"]["C6_perfect_foresight"]
A["6_controls"] = dict(
    mirror_gross_is_negated=bool(abs(c1["gross_bp"] + j["base"]["gross_bp"]) < 1e-9),
    random_side_mean_is_minus_cost=bool(abs(c2["mean"] + 0.68) < 0.1),
    perfect_foresight_strongly_positive=bool(c6["net_bp"] > 5),
    note="random side must pay exactly the spread; perfect foresight must print, or the PnL plumbing is broken")

ok = all([A["1_bars"]["all_130"], A["1_bars"]["high_ge_low"], A["2_indicators"]["ema_matches_pandas_ewm"],
          A["2_indicators"]["vwap_matches_cummean"], A["3_lookahead"]["entries_not_at_next_bar_open"] == 0,
          A["4_dtypes_nan"]["nan_in_gross"] == 0, A["4_dtypes_nan"]["entry_before_warmup"] == 0,
          A["5_costs"]["applied_once_per_round_trip"], A["6_controls"]["mirror_gross_is_negated"],
          A["6_controls"]["random_side_mean_is_minus_cost"], A["6_controls"]["perfect_foresight_strongly_positive"]])
A["clean"] = bool(ok)
with open(f"{OUT}/AUDIT.json", "w") as f:
    json.dump(A, f, indent=1, default=str)
print(json.dumps(A, indent=1, default=str))
