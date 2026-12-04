"""Q2: are our QLIKE lines right? (owner, 2026-12-04: "worried the qlike calculations are not correct as these are meant
to be the best lines"). Tool check, then market finding.

1. Replay the LIVE QLIKE per-line CFD lines day by day: the site's own params (js/ladderV2QlikeCfdParams.json: arm per
   line, sigma spec, widths), sigma from scripts/ladder-qlike-per-line-cfd/build_params.spec_sigma (the function the
   site's parity test js/ladderV2Qlike.test.mjs checks against), inputs from our build folders (to 2026-12-02).
   Tool check: the replayed regression sigma on 2026-08-21 = the fixture's sigma (js/ladderV2QlikeCfd.fixture.json).
2. Compare the replayed live lines with our point-in-time QLIKE lines (qlike_lines/<I>.csv): ratio by year.
3. Hit rates (share of days beyond p50 / p75 / p90; target 50 / 25 / 10) and the R1 calm / normal / high check for
   live QLIKE, our point-in-time QLIKE and the Forecast lines, on 2020-01 -> 2026-08-20 (live params fitted on these
   days: in sample for them) and 2026-08-21 -> 2026-12-02 (unseen by every one of the three).

    python scripts/vol-term-structure/q2_live_check.py [INSTR ...]    (cwd = main repo for GOLD / NQ)
"""
import json
import sys

import numpy as np
import pandas as pd

import q1_qlike_lines as Q1
import r1_residuals as R1

sys.path.insert(0, str(Q1.MAIN / "scripts" / "ladder-qlike-per-line-cfd"))
import build_params as BP  # noqa: E402

LIVE = json.loads((Q1.MAIN / "js" / "ladderV2QlikeCfdParams.json").read_text())["instruments"]
FIX = json.loads((Q1.MAIN / "js" / "ladderV2QlikeCfd.fixture.json").read_text())["instruments"]
SPLIT = pd.Timestamp("2026-08-21")
LN = ("hl", "oh", "ol", "oc", "cup", "cdn")


def run(sym):
    bd = Q1.BUILD / sym.lower()
    BP.base = lambda s: bd                                   # same spec_sigma, our build folder (inputs to 2026-12-02)
    rows = pd.read_parquet(bd / "rows_C.parquet").set_index("date")
    P = LIVE[sym]
    sig = {}
    for q in LN:
        arm = P["lines"][q]["arm"]
        if arm not in sig:
            spec, s = BP.spec_sigma(sym, arm, rows)
            sig[arm] = s
    fx = FIX.get(sym, {})
    sess = pd.Timestamp(fx.get("session")) if fx else None
    chk = {a: {"fixture": round(v, 5), "replay": round(float(sig[a].get(sess, np.nan)), 5)} for a, v in fx.get("sigma", {}).items() if a in sig}
    tool_ok = all(abs(c["replay"] / c["fixture"] - 1) < 1e-3 for c in chk.values()) if chk else None
    live = pd.DataFrame(index=rows.index)
    for q in LN:
        s = sig[P["lines"][q]["arm"]]
        for t in (50, 75, 90):
            live[f"{q}_p{t}"] = P["widths"][q][str(t)] * s
    ours = pd.read_csv(Q1.LDIR / f"{sym}.csv", parse_dates=["date"]).set_index("date")
    ours = ours.rename(columns={f"q_hl_p{t}": f"Q_hl_p{t}" for t in (50, 75, 90)})
    OC = {f"{q}_p{t}": (f"Q_hl_p{t}" if q == "hl" else f"pit_{q}_p{t}") for q in LN for t in (50, 75, 90)}
    f = R1.frame(sym).set_index("date")
    idx = live.index.intersection(ours.index).intersection(f.index)
    idx = idx[idx >= "2020-01-01"]
    up = f.loc[idx, "r_ocs"] > 0
    real = {"hl": f.loc[idx, "r_hl"], "oh": f.loc[idx, "r_oh"], "ol": f.loc[idx, "r_ol"],
            "cup": f.loc[idx, "r_oc"].where(up), "cdn": f.loc[idx, "r_oc"].where(~up), "oc": f.loc[idx, "r_oc"]}
    reg = f.loc[idx, "regime"]
    res = {"instrument": sym, "tool_check_sigma_vs_site_fixture": chk, "tool_check_pass": tool_ok,
           "live_arms": {q: P["lines"][q]["arm"] for q in LN}, "ratio_ours_over_live_p50": {}, "hits": {}, "calm_check_hl": {}}
    yr = idx.year
    for q in LN:
        r = (ours.loc[idx, OC[f"{q}_p50"]] / live.loc[idx, f"{q}_p50"])
        res["ratio_ours_over_live_p50"][q] = {str(y): round(float(r[yr == y].median()), 3) for y in sorted(set(yr))}
    for per, m in (("2020_to_2026-08-20 (live params fitted here)", idx < SPLIT), ("2026-08-21_to_2026-12-02 (unseen by all)", idx >= SPLIT)):
        h = {}
        for q in ("hl", "oh", "ol", "cup", "cdn"):
            x = real[q][m]
            for t in (50, 75, 90):
                lv, ou = live.loc[idx[m], f"{q}_p{t}"], ours.loc[idx[m], OC[f"{q}_p{t}"]]
                fc = f.loc[idx[m], f"pit_{'oc' if q in ('cup', 'cdn') else q}_p{t}"]
                k = x.notna() & lv.notna() & ou.notna() & fc.notna()
                h[f"{q}_p{t}"] = {"n": int(k.sum()), "target": {50: 50, 75: 25, 90: 10}[t],
                                  "live_qlike": round(float((x[k] > lv[k]).mean() * 100), 1),
                                  "our_qlike": round(float((x[k] > ou[k]).mean() * 100), 1),
                                  "forecast": round(float((x[k] > fc[k]).mean() * 100), 1)}
        res["hits"][per] = h
        # mean absolute miss from target over all lines and quantiles
        res["hits"][per]["mean_abs_miss_pts"] = {k: round(float(np.mean([abs(v[k] - v["target"]) for v in h.values()])), 2)
                                                 for k in ("live_qlike", "our_qlike", "forecast")}
    for k in range(3):
        m = (reg == k).to_numpy()
        x = real["hl"][m]
        res["calm_check_hl"][R1.BANDS[k]] = {"n": int(m.sum()),
                                             "live_qlike": round(float((x > live.loc[idx[m], "hl_p50"]).mean() * 100), 1),
                                             "our_qlike": round(float((x > ours.loc[idx[m], "Q_hl_p50"]).mean() * 100), 1),
                                             "forecast": round(float((x > f.loc[idx[m], "pit_hl_p50"]).mean() * 100), 1)}
    (R1.TABLES / f"q2_live_check_{sym}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(f"{sym}: tool check {tool_ok} {chk}")
    print(f"   ours/live p50 by year: " + " | ".join(f"{q} " + ",".join(f"{v}" for v in d.values()) for q, d in res['ratio_ours_over_live_p50'].items()))
    for per, h in res["hits"].items():
        print(f"   {per}: mean miss from target (points) {h['mean_abs_miss_pts']} | HL p50 live {h['hl_p50']['live_qlike']} ours {h['hl_p50']['our_qlike']} fc {h['hl_p50']['forecast']} n {h['hl_p50']['n']}")
    print(f"   HL p50 beyond by regime: {res['calm_check_hl']}")
    return res


if __name__ == "__main__":
    for n in (sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]):
        run(n)
