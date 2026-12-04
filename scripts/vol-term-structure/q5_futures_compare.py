"""Q5: futures QLIKE lines, four ways, scored on the futures' own London-session ranges (owner 2026-12-04: "futures track
against the futures qlike calc which we have on the export of the vol forecast v3 page").

  live_export   the v3 page's 'QLIKE per-line . Futures' export replayed from its own params (js/ladderV2QlikeParams.json):
                width (fitted on 2020 -> 2026-08 futures ranges) x sigma from the CFD twin's bars (spec_sigma, as the site).
                Fitted on the days it is scored on before 2026-08-21: in sample there.
  daily_cfd     Q3 track F: rebuilt every day from earlier days, CFD-bar sigma (same inputs as the export).
  daily_own     Q3 track FO: rebuilt every day from earlier days, sigma from the futures' OWN bars.
  forecast      the Forecast lines (CFD, % of the open).

Scores (2020 -> 2026-08-20; 2026-08-21 -> end = unseen by the export): share of days beyond p50 / p75 / p90 for HL, O-H, O-L,
Close+, Close- (target 50 / 25 / 10), mean miss in points, the same on calm / normal / high days, and pinball loss over
all those lines (the proper score for a quantile line; % vs the live export, lower = better) with a session bootstrap.
Tool check: replayed export sigma on 2026-08-20 = js/ladderV2Qlike.fixture.json (NQ, GOLD, EURUSD).

    python scripts/vol-term-structure/q5_futures_compare.py      (cwd = main repo)
"""
import json

import numpy as np
import pandas as pd

import q2_live_check as Q2
import q3_qlike_daily as Q3
import r1_residuals as R1

LIVEF = json.loads((Q2.Q1.MAIN / "js" / "ladderV2QlikeParams.json").read_text())["instruments"]
FIXF = json.loads((Q2.Q1.MAIN / "js" / "ladderV2Qlike.fixture.json").read_text())["instruments"]
SPLIT, T0 = pd.Timestamp("2026-08-21"), pd.Timestamp("2020-01-01")
LN, TAU = ("hl", "oh", "ol", "cup", "cdn"), {50: 0.5, 75: 0.75, 90: 0.9}
ALIAS = {"DOW": "US30"}
RNG = np.random.default_rng(20261204)


def pinball(x, q, tau):
    d = x - q
    return np.where(d >= 0, tau * d, (tau - 1) * d)


def run(name):
    lad = ALIAS.get(name, name)
    bd = Q2.Q1.BUILD / lad.lower()
    Q2.BP.base = lambda s: bd
    rows = pd.read_parquet(bd / "rows_C.parquet").set_index("date")
    P = LIVEF[lad]
    sig = {}
    for q in LN:
        a = P["lines"][q]["arm"]
        if a not in sig:
            sig[a] = Q2.BP.spec_sigma(lad, a, rows)[1]
    fx = FIXF.get(lad)
    chk = None
    if fx:
        s0 = pd.Timestamp(fx["session"])
        chk = {a: {"fixture": round(v, 5), "replay": round(float(sig[a].get(s0, np.nan)), 5)} for a, v in fx["sigma"].items() if a in sig}
    X = Q3.sessions(lad, "F")
    dc = pd.read_csv(Q3.OUT / "fut" / f"{name}.csv", parse_dates=["date"]).set_index("date")
    do = pd.read_csv(Q3.OUT / "fut_own" / f"{lad}.csv", parse_dates=["date"]).set_index("date")
    f = R1.frame(name).set_index("date")
    idx = X.index.intersection(dc.index).intersection(do.index).intersection(f.index)
    idx = idx[idx >= T0]
    S = {"live_export": {f"{q}_p{t}": (P["widths"][q][str(t)] * sig[P["lines"][q]["arm"]]).reindex(idx) for q in LN for t in TAU},
         "daily_cfd": {f"{q}_p{t}": dc.loc[idx, f"pit_{q}_p{t}"] for q in LN for t in TAU},
         "daily_own": {f"{q}_p{t}": do.loc[idx, f"pit_{q}_p{t}"] for q in LN for t in TAU},
         "forecast": {f"{q}_p{t}": f.loc[idx, f"pit_{'oc' if q in ('cup', 'cdn') else q}_p{t}"] for q in LN for t in TAU}}
    reg = f.loc[idx, "regime"].to_numpy()
    res = {"instrument": name, "future_of": lad, "tool_check_sigma_vs_fixture": chk,
           "live_arms": {q: P["lines"][q]["arm"] for q in LN}, "data_end": str(idx.max().date()), "periods": {}}
    for per, pm in (("2020_to_2026-08-20", idx < SPLIT), ("2026-08-21_on_unseen", idx >= SPLIT)):
        out = {}
        # common days: every set has every line where the realised value exists
        ok = {k: np.ones(len(idx), bool) for k in [f"{q}_p{t}" for q in LN for t in TAU]}
        for k in ok:
            for s in S.values():
                ok[k] &= np.isfinite(s[k].to_numpy(float))
        for band in ("all", 0, 1, 2):
            m = pm & (reg == band if band != "all" else True)
            row = {"n": int(m.sum())}
            for nm, s in S.items():
                h, miss = {}, []
                for q in LN:
                    x = X.loc[idx, q].to_numpy(float)
                    for t in TAU:
                        k = f"{q}_p{t}"
                        mm = m & ok[k] & np.isfinite(x)
                        if mm.sum() < 5:
                            continue
                        b = float((x[mm] > s[k].to_numpy(float)[mm]).mean() * 100)
                        h[k] = round(b, 1)
                        miss.append(abs(b - {50: 50, 75: 25, 90: 10}[t]))
                row[nm] = {"hl_p50": h.get("hl_p50"), "mean_abs_miss_pts": round(float(np.mean(miss)), 2) if miss else None, "all": h}
            out["all" if band == "all" else R1.BANDS[band]] = row
        # pinball over all lines and quantiles, per session (scale-free: / the day's open-based HL p50 of the export)
        m = pm
        if m.sum() >= 20:
            L = {}
            for nm, s in S.items():
                tot = np.zeros(len(idx))
                for q in LN:
                    x = X.loc[idx, q].to_numpy(float)
                    for t, tau in TAU.items():
                        k = f"{q}_p{t}"
                        v = np.where(ok[k] & np.isfinite(x), pinball(x, s[k].to_numpy(float), tau), 0.0)
                        tot += v
                L[nm] = tot[m]
            base = L["live_export"]
            pb = {}
            for nm, v in L.items():
                bs = RNG.integers(0, len(v), (1000, len(v)))
                r = (v[bs].sum(1) / base[bs].sum(1) - 1) * 100
                pb[nm] = [round(float((v.sum() / base.sum() - 1) * 100), 2), round(float(np.percentile(r, 2.5)), 2), round(float(np.percentile(r, 97.5)), 2), int(len(v))]
            out["pinball_vs_live_export_pct"] = pb
        res["periods"][per] = out
    (R1.TABLES / f"q5_futures_compare_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    a = res["periods"]["2020_to_2026-08-20"]
    u = res["periods"]["2026-08-21_on_unseen"]
    print(f"{name} ({lad}) tool {chk} | 2020-Aug pinball {a.get('pinball_vs_live_export_pct')} | calm HL p50 " +
          " ".join(f"{k} {a['low'][k]['hl_p50']}" for k in S) + f" | unseen pinball {u.get('pinball_vs_live_export_pct')} to {res['data_end']}", flush=True)
    return res


if __name__ == "__main__":
    import sys
    names = sys.argv[1:] or sorted({ {"US30": "DOW"}.get(p.stem, p.stem) for p in (Q3.OUT / "fut_own").glob("*.csv")})
    for n in names:
        run(n)
