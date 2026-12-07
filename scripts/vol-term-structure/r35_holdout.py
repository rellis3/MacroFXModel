"""Section 35: P2b time holdout on Jul-Dec 2026 (spec frozen in the book before any holdout number; owner go 2026-12-07).

One fit per market on the 3 years to 2026-07-02 (C on its last 6 months, refit on all 3 years), coefficients frozen, scored
once on 2026-07-03 -> DATA_END. Headline: release input dropped from base and layer alike (base = lsig + hour; layer = base +
slim). Side arm: release input back in, from the section 34 Nasdaq-mapped calendar after 2026-07-02.
Pass per market: lift > 0 with the day-bootstrap 95% interval clear of 0 and > 0 in both halves (Jul-Sep, Oct-Nov).
Verdict: >= 9 of 12 confirmed, 7-8 partial, <= 6 not confirmed.

    VTS_LINES=qlike python scripts/vol-term-structure/r35_holdout.py RUN EURUSD GBPUSD ...
    python scripts/vol-term-structure/r35_holdout.py SUMMARY
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

import b1_resolution as B1
import c1_calibration as C1
import p2_hazard as P2
import r33_replicate as R33
import r34_calendar as R34
from common import DATA_END, TABLES, load_events

FIT_END = pd.Timestamp("2026-07-03")                      # first holdout day
FIT_START = FIT_END - pd.DateOffset(years=3)
VA_START = FIT_END - pd.DateOffset(months=6)
R33.HALF = pd.Timestamp("2026-10-01")                     # halves inside the holdout: Jul-Sep vs Oct-Nov
HRS = R33.HRS
SLIM = R33.SLIM
MARKETS = ["EURUSD", "GBPUSD", "GOLD", "NQ", "USDJPY", "AUDUSD", "USDCAD", "EURGBP", "GBPJPY", "SPX500", "DE30", "UK100"]
_NQ = pd.read_csv(R34.ROOT / "calendar_events_nasdaq.csv", dtype=str)


def events_extended(currencies, include_standard=False):
    """legacy classes to 2026-07-02, then the section 34 Nasdaq mapping (DST-corrected) for these currencies."""
    old = load_events(currencies, include_standard)
    old = old[old.t < R34.OLD_END]
    nq = R34.classify_nasdaq(_NQ[_NQ["ccy"].isin(currencies)])
    nq = nq[nq.t >= R34.OLD_END]
    return pd.concat([old, nq]).sort_values("t").reset_index(drop=True)


def fit_score(D, base, layer):
    cols_all = sorted(set(base + layer)) + ["y60"]
    D = D.dropna(subset=cols_all).copy()
    D["y60"] = D["y60"].astype(int)
    cal = D[(D.date >= FIT_START) & (D.date < FIT_END)]
    te = D[(D.date >= FIT_END) & (D.date <= DATA_END)]
    tr, va = cal[cal.date < VA_START], cal[cal.date >= VA_START]
    P, T, C = {}, {}, {}
    for tag, cols in (("base", base), ("layer", base + layer)):
        best = min(C1.CS, key=lambda c: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr.y60.to_numpy(), va[cols].to_numpy(), c, 2, len(base)),
                                                   va.y60.to_numpy()).mean())
        pr = C1.fit_pred(cal[cols].to_numpy(), cal.y60.to_numpy(), np.vstack([te[cols].to_numpy(), cal[cols].to_numpy()]), best, 2, len(base))[:, 1]
        P[tag], T[tag], C[tag] = pr[:len(te)], np.quantile(pr[len(te):], 0.9), best
    y, d = te.y60.to_numpy(), te.date.to_numpy()
    o = R33.stats(y, P["layer"], P["base"], d)
    o["fit_rows"], o["C"] = int(len(cal)), C
    o["deciles"] = {t: R33.deciles(y, P[t], P[t] >= T[t]) for t in ("base", "layer")}
    top = o["deciles"]["layer"]["honest_top_tenth"]["rate_pct"]
    o["top_tenth_ratio"] = round(top / o["base_rate_pct"], 2) if o["base_rate_pct"] else None
    o["bottom_tenth_pct"] = {t: o["deciles"][t]["rate_pct"][0] for t in ("base", "layer")}
    return o


def run(name):
    t0 = time.time()
    P2.CAL_END = pd.Timestamp("2100-01-01")               # keep rows after the old calendar end
    B1.load_events = events_extended                       # rel60 after July from the mapped calendar (side arm only)
    D = R33.AB.frame(name)
    res = {"instrument": name, "holdout": [str(FIT_END.date()), str(DATA_END.date())],
           "headline_no_release": fit_score(D, ["lsig"] + HRS, SLIM),
           "side_arm_with_release": fit_score(D, ["lsig", "rel60"] + HRS, SLIM)}
    R33_A = TABLES / f"r33_partA_{name}.json"
    R33_B = TABLES / f"r33_partB_{name}.json"
    src = R33_A if R33_A.exists() else R33_B
    if src.exists():
        j = json.loads(src.read_text())
        s = j.get("p2b", {}).get("slim", {})
        res["s33_in_sample_lift_pct"] = s.get("lift_pct")
    (TABLES / f"r35_holdout_{name}.json").write_text(json.dumps(res, indent=1, default=float))
    h = res["headline_no_release"]
    C1.log(f"  {name} holdout lift {h['lift_pct']} ci {h['ci']} halves {h['halves']} pass {h['pass']} "
           f"top {h['deciles']['layer']['honest_top_tenth']['rate_pct']}% vs base {h['base_rate_pct']}%  {time.time() - t0:.0f}s")


def summary():
    rows = []
    for m in MARKETS:
        f = TABLES / f"r35_holdout_{m}.json"
        if not f.exists():
            rows.append({"market": m, "missing": True}); continue
        j = json.loads(f.read_text()); h, s = j["headline_no_release"], j["side_arm_with_release"]
        rows.append({"market": m, "days": h["days"], "base%": h["base_rate_pct"], "lift%": h["lift_pct"], "ci": h["ci"], "halves": h["halves"],
                     "pass": h["pass"], "top10%": h["deciles"]["layer"]["honest_top_tenth"]["rate_pct"],
                     "base_top10%": h["deciles"]["base"]["honest_top_tenth"]["rate_pct"], "ratio": h["top_tenth_ratio"],
                     "bot10% base/layer": [h["bottom_tenth_pct"]["base"], h["bottom_tenth_pct"]["layer"]],
                     "side_lift%": s["lift_pct"], "side_pass": s["pass"], "s33_lift%": j.get("s33_in_sample_lift_pct")})
    n = sum(1 for r in rows if r.get("pass"))
    verdict = "confirmed" if n >= 9 else "partial" if n >= 7 else "not confirmed"
    out = {"passes": n, "of": len(MARKETS), "verdict": verdict, "rows": rows}
    (TABLES / "r35_summary.json").write_text(json.dumps(out, indent=1, default=float))
    print(pd.DataFrame(rows).to_string(index=False)); print(f"\n{n}/{len(MARKETS)} pass -> {verdict}")


if __name__ == "__main__":
    if sys.argv[1] == "RUN":
        C1.LOG = open(C1.DATA / f"r35_{'_'.join(sys.argv[2:])}.log", "a", encoding="utf-8")
        for m in sys.argv[2:]:
            run(m)
    else:
        summary()
