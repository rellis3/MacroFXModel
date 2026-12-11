"""BE7: the Python reference for the live 2-hour checkpoint engine (js/volLineEngine.js cpRows). Tool; book section 45.

The frozen BE1 checkpoint engine (engine/be1_cp_<I>.json: every 30 min 07:00-20:00 London, chance the next 2 h carry
>= 1.5 x the clock-implied variance; slim control + C.OG's gaps) goes live unchanged. This script writes:
  js/volLineEngine.cpFixture.json   chosen sessions: the M1 grid, open, daily sigma, the Vol Forecast widths the research
                                    used (oh/ol/hl p50, % of the open / 100), US-major release minutes, the clock profile,
                                    the vol-distribution gap percentiles per 5-minute mark (G|pair, research chain), and
                                    every checkpoint row the research builds (features, engine and old-control odds, outcome).
                                    js/volLineEngine.test.mjs rebuilds every row from the raw inputs (odds to 1e-6).
  js/volLineEngineParams.json       instruments[I].cp = the frozen engine + its old control (nothing else touched).

    python scripts/vol-term-structure/be7_cp_fixture.py            (cwd = main repo)
"""
import json
import os
import sys

sys.argv = ["be1", "final", "cp", "qlike"]
import numpy as np
import pandas as pd

import be1_base_engine as BE
import strong_ctrl as SC
from common import NMIN, ROOT

BE.C1.LOG = open(os.devnull, "w")
BE.U1.C3B.LOG = BE.C1.LOG
ENG = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine"
FIX = ROOT / "js" / "volLineEngine.cpFixture.json"
PAR = ROOT / "js" / "volLineEngineParams.json"
NAMES = ["GOLD", "EURUSD", "NQ", "GBPUSD"]
GAPS = ["5m-2h", "30m-1d", "2h-1w", "1d-4w"]
full = lambda v: None if v is None or not np.isfinite(v) else float(v)


def prob(e, D):
    x = (D[e["columns"]].to_numpy() - np.array(e["mean"])) / np.array(e["scale"]) * np.array(e["weight"])
    return 1 / (1 + np.exp(-(x @ np.array(e["coef"]) + e["intercept"])))


def shares(X):
    r2 = np.nan_to_num(X["r"]) ** 2
    day = r2.sum(1)
    ok = X["valid"] & (X["present"].mean(1) >= 0.5)
    share = np.where(ok[:, None] & (day[:, None] > 0), r2 / np.where(day > 0, day, 1)[:, None], np.nan)
    return pd.DataFrame(share).shift(1).rolling(252, min_periods=120).mean().to_numpy()


def run(name, fix):
    X = BE.C1.features(name)
    T, C = BE.rows(name)
    eng = json.loads((ENG / f"be1_cp_{name}.json").read_text())
    fc = BE.C1.forecast(name, X["dates"])
    prof = shares(X)
    rel, _ = SC.major_releases(name, X["dates"])
    dates, PER = X["dates"], BE.C1.PER
    D = T.dropna(subset=eng["columns"] + eng["old_control"]["columns"])
    s_last = int(D.s.max())
    rel_days = [s for s in sorted(set(D.s)) if len(rel[s])]
    picks = sorted({s_last, rel_days[-1], int(np.searchsorted(dates, pd.Timestamp("2025-03-12"))),
                    int(np.searchsorted(dates, pd.Timestamp("2026-06-17")))})
    out = []
    for s in picks:
        d = D[D.s == s]
        pe, po = prob(eng, d), prob(eng["old_control"], d)
        rows = [{"m": int(r.m), "side": int(r.side), "y": int(r.y), "f": {c: full(r[c]) for c in eng["columns"] + ["hr_" + str(h) for h in range(8, 20)]},
                 "p": full(a), "p_old": full(b)} for (_, r), a, b in zip(d.iterrows(), pe, po)]
        G = [{p: full(X["F"][f"G|{p}"][s * PER + b]) for p in GAPS} for b in range(PER)]
        f = fc.iloc[s]
        out.append({"date": str(dates[s].date()), "open": float(f["open"]), "sig": float(f["pit_sig_daily"] / 100),
                    "cw": {"oh_p50": float(f["pit_oh_p50"] / 100), "ol_p50": float(f["pit_ol_p50"] / 100), "hl_p50": float(f["pit_hl_p50"] / 100)},
                    "releases": [int(x) for x in rel[s]], "profile": [full(v) for v in prof[s]],
                    "r": [full(v) for v in np.nan_to_num(X["r"][s])],
                    "high": [full(v) for v in X["hi"][s]], "low": [full(v) for v in X["lo"][s]], "close": [full(v) for v in X["cl"][s]],
                    "G": G, "rows": rows})
    fix[name] = out
    print(name, "sessions", [x["date"] for x in out], "rows", [len(x["rows"]) for x in out], flush=True)
    keep = ("columns", "mean", "scale", "weight", "coef", "intercept", "C")
    return {**{k: eng[k] for k in keep}, "old_control": {k: eng["old_control"][k] for k in keep},
            "frozen_through": eng["frozen_through"], "target": eng["target"], "gap_in": eng["gap_in"]}


if __name__ == "__main__":
    fix, cps = {}, {}
    for n in sys.argv[4:] if len(sys.argv) > 4 else NAMES:
        cps[n] = run(n, fix)
    FIX.write_text(json.dumps({"built": str(pd.Timestamp.now().date()), "note": "be7_cp_fixture.py: research reference for cpRows",
                               "instruments": fix}), encoding="utf-8")
    P = json.loads(PAR.read_text())
    for n, c in cps.items():
        P["instruments"][n]["cp"] = c
    PAR.write_text(json.dumps(P, indent=0))
