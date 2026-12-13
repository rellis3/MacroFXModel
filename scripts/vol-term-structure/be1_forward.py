"""BE1 forward: score the frozen base engines (engine/be1_<mode>_<lines>_<I>.json, be1_base_engine.py final) on sessions after
their freeze date. Nothing is refitted: the frozen engine and the frozen old control both predict each new row; the tally
keeps log-loss (engine vs old control), calibration by fifth and the hit counts. Section 39 of the book.

Bring the data forward first (f1_forward.py header: fetch_m1_forward + extend_m1_cache, forecast_history build, q3 lines,
the a1/a2/a3 chain), with VTS_END set to the last complete session, then:

    VTS_END=2026-12-31 python scripts/vol-term-structure/be1_forward.py touch qlike GOLD EURUSD NQ GBPUSD
    VTS_END=2026-12-31 python scripts/vol-term-structure/be1_forward.py cp qlike GOLD EURUSD NQ GBPUSD

Live (2026-12-10, no chain): python scripts/vol-term-structure/be1_forward.py live   (the server's logged touches; touch engine)

Writes forward/be1_tally_<mode>_<lines>.json (read: engine beats the old control on the forward rows, and its fifths sit
within 5 pp of what happened, once >= 500 forward rows per market).
"""
import json
import sys
import urllib.request
from datetime import date, timedelta
from pathlib import Path

import numpy as np

SITE = "https://macrofxmodel-production.up.railway.app"
LIVE_FROM = date(2026, 12, 10)


def live(names):
    """`be1_forward.py live`: the server's own logs (js/volLineEngineRoutes.js, GET /api/vol-line-engine?date=D), every touch
    with the odds the live engine gave when the touch bar closed and the outcome an hour later. No data chain needed. Lines:
    the live QLIKE CFD board (be2_live_lines.py checked them against the research lines). Writes forward/be1_tally_live.json."""
    rows, d = [], LIVE_FROM
    while d < date.today():
        if d.weekday() < 5:
            try:
                with urllib.request.urlopen(f"{SITE}/api/vol-line-engine?date={d}", timeout=30) as r:
                    rows += [dict(x, session=str(d)) for x in json.load(r).get("rows", [])]
            except Exception as e:
                print(d, "no log:", e)
        d += timedelta(days=1)
    out = {"mode": "live", "source": f"{SITE}/api/vol-line-engine", "markets": {}}
    for name in names:
        R = [x for x in rows if x["market"] == name and x.get("y", -1) >= 0 and x.get("p") is not None and x.get("p_old") is not None]
        if not R:
            out["markets"][name] = {"rows": 0}
            continue
        y, pe, po = (np.array([x[k] for x in R], float) for k in ("y", "p", "p_old"))
        ll = lambda p: float(-np.mean(y * np.log(np.clip(p, 1e-6, 1)) + (1 - y) * np.log(np.clip(1 - p, 1e-6, 1))))
        q = np.quantile(pe, np.linspace(0, 1, 6))
        b = np.clip(np.searchsorted(q[1:-1], pe, side="right"), 0, 4)
        out["markets"][name] = {"rows": len(R), "days": len({x["session"] for x in R}), "share_yes": round(float(y.mean() * 100), 1),
                                "logloss_engine": round(ll(pe), 4), "logloss_old": round(ll(po), 4), "lift_pct": round((1 - ll(pe) / ll(po)) * 100, 2),
                                "fifths_forecast_happened_n": [[round(float(pe[b == k].mean() * 100), 1), round(float(y[b == k].mean() * 100), 1), int((b == k).sum())] for k in range(5)],
                                "ready": bool(len(R) >= 500)}
        print(name, json.dumps(out["markets"][name]))
    fwd = Path(__file__).resolve().parents[2] / "analysis" / "output" / "vol-term-structure-surface" / "forward"
    fwd.mkdir(parents=True, exist_ok=True)
    (fwd / "be1_tally_live.json").write_text(json.dumps(out, indent=1), encoding="utf-8")


if len(sys.argv) > 1 and sys.argv[1] == "live":
    live(sys.argv[2:] or ["GOLD", "EURUSD", "NQ", "GBPUSD"])
    sys.exit(0)

sys.argv = [sys.argv[0], "final"] + sys.argv[1:]      # be1_base_engine reads STAGE, MODE, LSET from argv at import
import be1_base_engine as BE                          # noqa: E402
import c1_calibration as C1                           # noqa: E402

FWD = BE.ENGINE.parent / "forward"
if C1.LOG is None:                                    # 2026-12-13: first run with the chain; C1.log needs an open file
    C1.LOG = open(C1.DATA / f"be1_forward_{BE.MODE}_{BE.LSET}.log", "a", encoding="utf-8")


def predict(eng, D):
    X = (D[eng["columns"]].to_numpy() - np.array(eng["mean"])) / np.array(eng["scale"]) * np.array(eng["weight"])
    z = X @ np.array(eng["coef"]) + eng["intercept"]
    return 1 / (1 + np.exp(-z))


def main(names):
    out = {"mode": BE.MODE, "lines": BE.LSET, "markets": {}}
    for name in names:
        eng = json.loads((BE.ENGINE / f"be1_{BE.tag(name)}.json").read_text())
        T, _ = BE.rows(name)
        D = T[T.date > np.datetime64(eng["frozen_through"])].dropna(subset=sorted(set(eng["columns"] + eng["old_control"]["columns"])))
        if not len(D):
            out["markets"][name] = {"rows": 0, "frozen_through": eng["frozen_through"]}
            continue
        y = D.y.to_numpy()
        pe, po = predict(eng, D), predict(eng["old_control"], D)
        ll = lambda p: float(-np.mean(y * np.log(np.clip(p, 1e-6, 1)) + (1 - y) * np.log(np.clip(1 - p, 1e-6, 1))))
        q = np.quantile(pe, np.linspace(0, 1, 6))
        b = np.clip(np.searchsorted(q[1:-1], pe, side="right"), 0, 4)
        out["markets"][name] = {"rows": int(len(D)), "days": int(D.date.nunique()), "from": str(D.date.min().date()), "to": str(D.date.max().date()),
                                "share_yes": round(float(y.mean() * 100), 1), "logloss_engine": round(ll(pe), 4), "logloss_old": round(ll(po), 4),
                                "lift_pct": round((1 - ll(pe) / ll(po)) * 100, 2),
                                "fifths_forecast_happened_n": [[round(float(pe[b == k].mean() * 100), 1), round(float(y[b == k].mean() * 100), 1), int((b == k).sum())] for k in range(5)],
                                "ready": bool(len(D) >= 500)}
        print(name, json.dumps(out["markets"][name]))
    FWD.mkdir(parents=True, exist_ok=True)
    (FWD / f"be1_tally_{BE.MODE}_{BE.LSET}.json").write_text(json.dumps(out, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[4:] or ["GOLD", "EURUSD", "NQ", "GBPUSD"])
