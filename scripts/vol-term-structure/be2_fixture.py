"""BE2 step 2: the Python reference for the live line engine (js/volLineEngine.js). Tool.

Writes, per market, from the research chain (be1 rows(), touch rows, lines = qlike or VTS_U1_LINES):
  js/volLineEngine.fixture.json   chosen sessions: the day's M1 grid (London minutes 0-1319, o/h/l/c), open, daily sigma,
                                  line widths, US-major release minutes, the clock profile row, and every touch row the
                                  research builds (key, family, quantile, side, minute, features, engine and old-control
                                  probability, big-move outcome). js/volLineEngine.test.mjs rebuilds all of it from the raw
                                  inputs and must match (probabilities to 1e-6).
  analysis/output/vol-term-structure-surface/engine/be2_seed_<I>.json
                                  the server's starting state: the time-of-day variance shares of the last 252 sessions
                                  (null = a session the profile skips), to roll the profile forward live.

    python scripts/vol-term-structure/be2_fixture.py            (cwd = main repo)
"""
import base64
import json
import os
import sys

os.environ.setdefault("VTS_U1_LINES", "qlike")
sys.argv = ["be1", "final", "touch", os.environ["VTS_U1_LINES"]]
import numpy as np
import pandas as pd

import be1_base_engine as BE
import strong_ctrl as SC
from common import NMIN, ROOT

BE.C1.LOG = open(os.devnull, "w")
BE.U1.C3B.LOG = BE.C1.LOG
ENG = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine"
FIX = ROOT / "js" / "volLineEngine.fixture.json"
NAMES = ["GOLD", "EURUSD", "NQ", "GBPUSD"]
r6 = lambda v: None if v is None or not np.isfinite(v) else round(float(v), 6)
full = lambda v: None if v is None or not np.isfinite(v) else float(v)      # inputs at full precision (returns ~1e-4)


def prob(e, D):
    x = (D[e["columns"]].to_numpy() - np.array(e["mean"])) / np.array(e["scale"]) * np.array(e["weight"])
    return 1 / (1 + np.exp(-(x @ np.array(e["coef"]) + e["intercept"])))


def prob3(w, D):
    x = (D[w["columns"]].to_numpy() - np.array(w["mean"])) / np.array(w["scale"]) * np.array(w["weight"])
    z = x @ np.array(w["coef"]).T + np.array(w["intercept"])
    z = np.exp(z - z.max(1, keepdims=True))
    return z / z.sum(1, keepdims=True)


def shares(X):
    r2 = np.nan_to_num(X["r"]) ** 2
    day = r2.sum(1)
    ok = X["valid"] & (X["present"].mean(1) >= 0.5)
    share = np.where(ok[:, None] & (day[:, None] > 0), r2 / np.where(day > 0, day, 1)[:, None], np.nan)
    prof = pd.DataFrame(share).shift(1).rolling(252, min_periods=120).mean().to_numpy()
    return share, prof


def b64(a):
    return base64.b64encode(np.asarray(a, "<f4").tobytes()).decode()


def run(name, fix):
    X = BE.C1.features(name)
    T, C = BE.rows(name)
    eng = json.loads((ENG / f"be1_touch_qlike_{name}.json").read_text())
    which = json.loads((ROOT / "js" / "volLineEngineParams.json").read_text())["instruments"][name].get("which")
    fc = BE.U1.lines(name, X["dates"])
    share, prof = shares(X)
    rel, _ = SC.major_releases(name, X["dates"])
    dates = X["dates"]
    # sessions: the last one, the last US-major release day, a 2025 day, a London-summer-time day
    s_last = len(dates) - 1
    rel_days = [s for s in range(len(dates)) if len(rel[s]) and s in set(T.s)]
    picks = sorted({s_last, rel_days[-1], int(np.searchsorted(dates, pd.Timestamp("2025-03-12"))),
                    int(np.searchsorted(dates, pd.Timestamp("2026-06-17")))})
    out = []
    for s in picks:
        d = T[T.s == s]
        pe, po = prob(eng, d), prob(eng["old_control"], d)
        pw = prob3(which, d) if which else np.full((len(d), 3), np.nan)
        o_ = float(fc["open"].iloc[s])
        rows = []
        for (_, r), a, b, w3 in zip(d.iterrows(), pe, po, pw):
            rows.append({"key": r.key, "fam": r.fam, "q": r.q, "side": int(r.side), "m": int(r.m), "y": int(r.y), "y240": int(r.y240),
                         "thr": o_ * (1 + r.thr_pct / 100), "rej": o_ * (1 + r.rej_pct / 100),
                         "f": {c: full(r[c]) for c in eng["columns"]}, "p": full(a), "p_old": full(b), "pw": [full(v) for v in w3]})
        g = {k: [full(v) for v in X[k][s]] for k in ("hi", "lo", "cl")}
        o = float(fc["open"].iloc[s])
        out.append({"date": str(dates[s].date()), "open": o, "sig": float(fc["pit_sig_daily"].iloc[s] / 100),
                    "widths": {f"{q}_{p}": float(fc[f"pit_{q}_{p}"].iloc[s] / 100) for q in ("hl", "cup", "cdn") for p in ("p50", "p75", "p90")},
                    "releases": [int(x) for x in rel[s]], "profile": [full(v) for v in prof[s]],
                    "r": [full(v) for v in np.nan_to_num(X["r"][s])], "present": [bool(v) for v in X["present"][s]],
                    "high": g["hi"], "low": g["lo"], "close": g["cl"], "rows": rows})
    fix[name] = out
    # server seed: the 252 sessions to the data end (their shares; null rows = skipped by the profile) + its check value
    last = share[-252:]
    seed = {"instrument": name, "through": str(dates[-1].date()), "dates": [str(x.date()) for x in dates[-252:]],
            "ok": [bool(np.isfinite(v).all()) for v in last], "shares_f32_b64": [b64(v) if np.isfinite(v).all() else None for v in last],
            "profile_next_check": [full(v) for v in np.nanmean(last, 0)], "nmin": NMIN, "built": str(pd.Timestamp.now().date())}
    (ENG / f"be2_seed_{name}.json").write_text(json.dumps(seed), encoding="utf-8")
    print(name, "sessions", [x["date"] for x in out], "rows", [len(x["rows"]) for x in out], flush=True)


if __name__ == "__main__":
    fix = {}
    for n in sys.argv[4:] or NAMES:
        run(n, fix)
    FIX.write_text(json.dumps({"built": str(pd.Timestamp.now().date()), "note": "be2_fixture.py: research reference for js/volLineEngine.js",
                               "instruments": fix}), encoding="utf-8")
