"""Q1 part 1: the QLIKE per-line lines, day by day, point in time. Brief: book section 26 (owner go 2026-12-03:
"Qlike push through to today and calculate until now").

Jordan's method as on the site's "QLIKE per-line" view: each line (OH, OL, Close+, Close-, OC, HL) uses its own sigma
model, the site-computable one with the best QLIKE for that line. Here every choice is made on the years BEFORE the day:
  - sigma per model: the ladder-v2 build (CFD track), regressions refitted each year on data before it;
  - the pick per line: lowest QLIKE over the years before (race.py wf_pick, site models only);
  - widths p50/p75/p90: OH/OL/OC/HL fitted on all sessions before the year (ladder walk_forward, the live method);
    Close+/Close- (not in walk_forward) fitted on the out-of-sample rows of the years before.
Tool check: on sessions <= 2026-08-21 the full-period pick per line must equal js/ladderV2QlikeCfdParams.json.

Reads the main repo's laptop caches (extended to today by scripts/extend_m1_cache.py). Writes
analysis/output/vol-term-structure-surface/qlike_lines/<I>.csv (pit_* in % of the London-midnight open, the same
units as forecast_history) and tables/q1_qlike_lines_<I>.json (picks, tool check, hit rates vs the Forecast lines).
The Forecast lines and forecast_history are not touched.

    python scripts/vol-term-structure/q1_qlike_lines.py [INSTR ...]
"""
import json
import os
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

HERE = Path(__file__).resolve().parents[2]
MAIN = Path(os.environ.get("MFX_MAIN", r"c:/Users/relli/OneDrive/Documents/Programming/Trading/v2 trading model/MacroFXModel"))
sys.path[:0] = [str(MAIN), str(MAIN / "scripts/ladder-v2"), str(MAIN / "scripts/ladder-qlike-per-line-cfd")]
import ladder as L  # noqa: E402
import race as RC  # noqa: E402
from forge import vol as V  # noqa: E402

OUT = HERE / "analysis" / "output" / "vol-term-structure-surface"
LDIR, TABLES = OUT / "qlike_lines", OUT / "tables"
BUILD = OUT / "data" / "qlike_build"
LINES, TAUS = ("hl", "oh", "ol", "oc", "cup", "cdn"), (50, 75, 90)
PARAMS = json.loads((MAIN / "js" / "ladderV2QlikeCfdParams.json").read_text())["instruments"]
CHECK_END = pd.Timestamp("2026-08-21")


def run(sym):
    t0 = time.time()
    bd = BUILD / sym.lower()
    bd.mkdir(parents=True, exist_ok=True)
    os.environ["LADDER_OUT"] = str(bd)
    L.TAUS = TAUS
    S, pc1 = L.build(sym, "C")
    S.to_parquet(bd / "rows_C.parquet")
    S["rel"] = S["A0"] / S["A0"].rolling(250, min_periods=60).median().shift(1)
    arms = [a for a in L.arms_for(sym) if a not in RC.NO_SITE]
    T = L.walk_forward(S, sym, "C", arms, quiet=True).sort_values("date").reset_index(drop=True)
    # realised lines (race.realised caps at L.LOCK, which is now the last complete session)
    m = L.load_m1(sym, "C")
    lt = m.index.tz_convert("Europe/London")
    x = m[(lt.hour < 22) & (lt.dayofweek < 5)].copy()
    x["date"] = x.index.tz_convert("Europe/London").tz_localize(None).normalize()
    g = x.groupby("date")
    ss = pd.DataFrame({"o": g["open"].first(), "c": g["close"].last(), "n": g.size()})
    ss = ss[(ss["n"] >= 600) & (ss.index <= L.LOCK)]
    so = ((ss["c"] - ss["o"]) / ss["o"] * 100).reindex(pd.to_datetime(T["date"])).to_numpy()
    T["open_px"] = ss["o"].reindex(pd.to_datetime(T["date"])).to_numpy()
    T["cup"] = np.where(so > 0, so, np.nan)
    T["cdn"] = np.where(so < 0, -so, np.nan)
    yrs = T["year"].to_numpy()
    ok = np.ones(len(T), bool)
    for q in ("hl", "oh", "ol"):
        ok &= T[q].to_numpy() > 0
    masks = {"hl": ok, "oh": ok, "ol": ok, "oc": ok & (T["oc"].to_numpy() > 0), "cup": ok & (so > 0), "cdn": ok & (so < 0)}
    Q = {}
    for a in arms:
        s = T[a].to_numpy(float)
        for q in LINES:
            Q[(a, q)] = RC.qlike(T, RC.h_series(T, s, q, masks[q]), q, masks[q])
    # tool check: full-period pick on sessions <= 2026-08-21 vs the live params
    chk, P = {}, PARAMS.get(sym, {}).get("lines", {})
    win = (yrs >= 2020) & (pd.to_datetime(T["date"]).to_numpy() <= CHECK_END)
    for q in LINES:
        test = masks[q] & win
        sc = {a: float(np.nanmean(Q[(a, q)][test])) for a in arms if np.isnan(Q[(a, q)][test]).mean() < 0.02}
        best = min(sc, key=sc.get)
        chk[q] = {"ours": best, "live": P.get(q, {}).get("arm"), "match": best == P.get(q, {}).get("arm"),
                  "ours_qlike": round(sc[best], 4), "live_qlike_board": P.get(q, {}).get("qlike")}
    # walk-forward picks per year and the point-in-time lines
    picks, lines = {}, pd.DataFrame({"date": pd.to_datetime(T["date"]), "year": yrs})
    for q in LINES:
        sel, chosen = RC.wf_pick(T, Q, arms, masks[q], q)
        picks[q] = {str(k): v for k, v in chosen.items()}
        # 2018-19 (calibration only, never scored): the 2020 pick, so the first test block has its 3 years of touches
        for Y in (2018, 2019):
            chosen[Y] = chosen[2020]
            sel[yrs == Y] = chosen[2020]
        for t in TAUS:
            v = np.full(len(T), np.nan)
            for Y, a in chosen.items():
                if a is None:
                    continue
                te = yrs == Y
                if q in ("cup", "cdn"):
                    tr = (yrs < Y) & masks[q] & np.isfinite(T[a].to_numpy(float))
                    if tr.sum() < 100:          # 2018 only: no earlier rows, fit on its own year (calibration only)
                        tr = te & masks[q] & np.isfinite(T[a].to_numpy(float))
                    w = V.fit_width_multiplier(T.loc[tr, a].to_numpy(float), T.loc[tr, q].to_numpy(float), t / 100)
                    v[te] = w * T.loc[te, a].to_numpy(float)
                else:
                    v[te] = T.loc[te, f"{a}_{q}_{t}"].to_numpy(float)
            lines[f"pit_{q}_p{t}"] = v
        lines[f"arm_{q}"] = sel
    lines = lines[lines["year"] >= 2018].reset_index(drop=True)
    # merge with the Forecast history: same open, sigma and HL p50 (features), only the lines differ
    fh = pd.read_csv(HERE / "analysis" / "output" / "forecast_history" / f"{sym}.csv",
                     usecols=["date", "open", "pit_sig_daily", "pit_hl_p50"] + [f"pit_{s}_{p}" for s in ("oh", "ol", "oc") for p in ("p50", "p75", "p90")])
    fh["date"] = pd.to_datetime(fh["date"])
    fh = fh.set_index("date")
    out = lines.set_index("date")
    opx = T.set_index(pd.to_datetime(T["date"]))["open_px"]
    out.insert(0, "open_cache", opx.reindex(out.index).to_numpy())
    out.insert(0, "open", fh["open"].reindex(out.index).to_numpy())
    out.insert(1, "pit_sig_daily", fh["pit_sig_daily"].reindex(out.index).to_numpy())
    out = out.rename(columns={"pit_hl_p50": "q_hl_p50", "pit_hl_p75": "q_hl_p75", "pit_hl_p90": "q_hl_p90"})
    out.insert(2, "pit_hl_p50", fh["pit_hl_p50"].reindex(out.index).to_numpy())
    # sessions after the Forecast history ends: use the cache open (sigma/HL p50 features stay empty)
    out["open"] = out["open"].fillna(out["open_cache"])
    both = np.isfinite(out["open"]) & np.isfinite(out["open_cache"]) & out.index.isin(fh.index)
    open_diff = float((np.abs(out.loc[both, "open"] / out.loc[both, "open_cache"] - 1)).max()) if both.any() else None
    LDIR.mkdir(parents=True, exist_ok=True)
    out.reset_index().assign(date=lambda d: d["date"].dt.strftime("%Y-%m-%d")).round(5).to_csv(LDIR / f"{sym}.csv", index=False)
    # hit rates, QLIKE vs Forecast, on the same sessions
    real = {"oh": T.set_index(pd.to_datetime(T["date"]))["oh"], "ol": T.set_index(pd.to_datetime(T["date"]))["ol"],
            "cup": pd.Series(T["cup"].to_numpy(), index=pd.to_datetime(T["date"])),
            "cdn": pd.Series(T["cdn"].to_numpy(), index=pd.to_datetime(T["date"]))}
    hits, gaps = {}, {}
    common = out.index[out.index.isin(fh.index) & (out.index >= "2020-01-01")]
    for q, fq in (("oh", "oh"), ("ol", "ol"), ("cup", "oc"), ("cdn", "oc")):
        xr = real[q].reindex(common)
        for t in TAUS:
            a, b = out.loc[common, f"pit_{q}_p{t}"], fh.loc[common, f"pit_{fq}_p{t}"]
            k = np.isfinite(xr) & np.isfinite(a) & np.isfinite(b)
            hits[f"{q}_p{t}"] = {"n": int(k.sum()), "qlike": round(float((xr[k] > a[k]).mean() * 100), 1),
                                  "forecast": round(float((xr[k] > b[k]).mean() * 100), 1), "target": {50: 50, 75: 25, 90: 10}[t]}
            gaps[f"{q}_p{t}"] = {"median_qlike_over_forecast": round(float(np.median(a[k] / b[k])), 3),
                                  "p10": round(float(np.quantile(a[k] / b[k], 0.1)), 3), "p90": round(float(np.quantile(a[k] / b[k], 0.9)), 3)}
    res = {"instrument": sym, "sessions": [str(out.index.min().date()), str(out.index.max().date())], "n": int(len(out)),
           "lock": str(L.LOCK.date()), "positive_control_1": pc1, "tool_check_picks": chk,
           "tool_check_pass": all(v["match"] for v in chk.values()), "open_max_rel_diff_vs_forecast_history": open_diff,
           "walk_forward_picks": picks, "hit_rates_pct": hits, "qlike_vs_forecast_line_ratio": gaps,
           "note": "hit = share of sessions where the realised move went beyond the line; Close+ on up-close days, Close- on down-close days; Forecast Close+/- = its OC line"}
    TABLES.mkdir(parents=True, exist_ok=True)
    (TABLES / f"q1_qlike_lines_{sym}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(f"{sym}: {len(out)} sessions {res['sessions']} tool check {'PASS' if res['tool_check_pass'] else 'FAIL'} "
          f"{ {q: (v['ours'], v['live']) for q, v in chk.items()} } open diff {open_diff} {time.time() - t0:.0f}s", flush=True)
    return res


if __name__ == "__main__":
    for n in (sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]):
        run(n)
