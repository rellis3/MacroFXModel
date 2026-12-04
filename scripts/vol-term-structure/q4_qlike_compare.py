"""Q4: the daily-rebuilt QLIKE lines (Q3) against the live-param QLIKE lines (CFD track, site params replayed as Q2) and the
Forecast lines, by C.OG regime (calm / normal / high = ATR(14) percentile vs prior 252 sessions, 25 / 75), on
2020-01 -> 2026-08-20 and on 2026-08-21 -> 2026-12-02 (unseen by the live params). Market finding: share of days the
realised range went beyond each line (target p50 50, p75 25, p90 10).

    python scripts/vol-term-structure/q4_qlike_compare.py      (cwd = main repo)
"""
import json

import numpy as np
import pandas as pd

import q1_qlike_lines as Q1
import q2_live_check as Q2
import q3_qlike_daily as Q3
import r1_residuals as R1

SPLIT, T0 = pd.Timestamp("2026-08-21"), pd.Timestamp("2020-01-01")
ALIAS = {"DOW": "US30"}                     # forecast_history name -> ladder name
JOBS = [(t, p.stem) for t, d in (("C", "cfd"), ("F", "fut")) for p in sorted((Q3.OUT / d).glob("*.csv")) if p.stem != "US30"]
TGT = {50: 50, 75: 25, 90: 10}
LN = ("hl", "oh", "ol", "cup", "cdn")


def live_cfd(sym, idx):
    sym = ALIAS.get(sym, sym)
    if sym not in Q2.LIVE:
        return None
    bd = Q1.BUILD / sym.lower()
    Q2.BP.base = lambda s: bd
    rows = pd.read_parquet(bd / "rows_C.parquet").set_index("date")
    P, sig, out = Q2.LIVE[sym], {}, pd.DataFrame(index=idx)
    for q in Q2.LN:
        a = P["lines"][q]["arm"]
        if a not in sig:
            sig[a] = Q2.BP.spec_sigma(sym, a, rows)[1]
        for t in (50, 75, 90):
            out[f"{q}_p{t}"] = (P["widths"][q][str(t)] * sig[a]).reindex(idx)
    return out


def run(track, sym):
    d = pd.read_csv(Q3.OUT / ("cfd" if track == "C" else "fut") / f"{sym}.csv", parse_dates=["date"]).set_index("date")
    X = Q3.sessions(ALIAS.get(sym, sym), track)
    f = R1.frame(sym).set_index("date")
    idx = d.index.intersection(X.index).intersection(f.index)
    idx = idx[idx >= T0]
    lv = live_cfd(sym, idx) if track == "C" else None
    reg = f.loc[idx, "regime"]
    sets = {"daily_qlike": lambda q, t: d.loc[idx, f"pit_{q}_p{t}"],
            "forecast": lambda q, t: f.loc[idx, f"pit_{'oc' if q in ('cup', 'cdn') else q}_p{t}"]}
    if lv is not None:
        sets["live_qlike"] = lambda q, t: lv[f"{q}_p{t}"]
    res = {"track": track, "instrument": sym, "n": len(idx), "periods": {}}
    for per, pm in (("2020_to_2026-08-20", idx < SPLIT), ("2026-08-21_to_2026-12-02_unseen", idx >= SPLIT)):
        P = {}
        for band in ("all", 0, 1, 2):
            m = pm & ((reg == band).to_numpy() if band != "all" else True)
            row = {"n": int(m.sum())}
            for k, fn in sets.items():
                h, miss = {}, []
                for q in LN:
                    x = X.loc[idx[m], q]
                    for t in (50, 75, 90):
                        y = fn(q, t)[m]
                        ok = x.notna() & y.notna()
                        if ok.sum() < 5:
                            continue
                        b = float((x[ok] > y[ok]).mean() * 100)
                        h[f"{q}_p{t}"] = round(b, 1)
                        miss.append(abs(b - TGT[t]))
                row[k] = {"hl_p50": h.get("hl_p50"), "hl_p75": h.get("hl_p75"), "hl_p90": h.get("hl_p90"),
                          "mean_abs_miss_pts": round(float(np.mean(miss)), 2) if miss else None, "all": h}
            P["all" if band == "all" else R1.BANDS[band]] = row
        res["periods"][per] = P
    (R1.TABLES / f"q4_qlike_compare_{track}_{sym}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    for per, P in res["periods"].items():
        print(f"{track} {sym} {per}: " + " | ".join(
            f"{b} n{r['n']} " + " ".join(f"{k[:5]} {r[k]['hl_p50']}/{r[k]['mean_abs_miss_pts']}" for k in sets) for b, r in P.items()))
    return res


if __name__ == "__main__":
    out = [run(t, s) for t, s in JOBS]
    (R1.TABLES / "q4_qlike_compare_summary.json").write_text(json.dumps(
        {f"{r['track']}_{r['instrument']}": {per: {b: {k: v for k, v in row.items() if k != "n" and isinstance(v, dict) for _ in [0]} | {"n": row["n"]}
                                              for b, row in P.items()} for per, P in r["periods"].items()} for r in out}, indent=1), encoding="utf-8")
