"""Q1 part 3: the touch odds on the Forecast lines vs the QLIKE per-line lines, side by side (book section 26).
Reads the replay files (replay/ and replay_qlike/: out-of-sample odds, 13 blocks) and scores them the same way:
per line set and touch line, how many touches, outcome shares, log-loss of the vol-layer odds and of the normal
(forecast + time) odds, the lift, and the session-bootstrap 95% range. Writes tables/q1_compare_<I>.json.

    python scripts/vol-term-structure/q1_compare.py [INSTR ...]
"""
import json
import sys
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parents[2] / "analysis" / "output" / "vol-term-structure-surface"
RNG = np.random.default_rng(20261203)
NAMES = ["breakout", "reversion", "neither"]


def load(d, name):
    ev = []
    for f in sorted((OUT / d).glob(f"{name}_*.json")):
        for day, v in json.loads(f.read_text())["days"].items():
            for e in v["ev"]:
                if e["kind"] == "touch":
                    ev.append((day, e))
    return ev


def score(ev, line):
    rows = [(d, e) for d, e in ev if e["line"] == line]
    if not rows:
        return None
    y = np.array([NAMES.index(e["out"]) for _, e in rows])
    p = np.clip(np.array([e["p"] for _, e in rows]) / 1000, 1e-4, 1)
    p0 = np.clip(np.array([e["p0"] for _, e in rows]) / 1000, 1e-4, 1)
    ll, ll0 = -np.log(p[np.arange(len(y)), y]), -np.log(p0[np.arange(len(y)), y])
    big = [(e["big"], e["big0"], e["bigout"]) for _, e in rows if e["big"] is not None and e["bigout"] is not None]
    b, b0, bo = (np.array(x, float) for x in zip(*big))
    b, b0 = np.clip(b / 1000, 1e-4, 1 - 1e-4), np.clip(b0 / 1000, 1e-4, 1 - 1e-4)
    bl = -(bo * np.log(b) + (1 - bo) * np.log(1 - b))
    bl0 = -(bo * np.log(b0) + (1 - bo) * np.log(1 - b0))
    days = np.array([d for d, _ in rows])
    u, inv = np.unique(days, return_inverse=True)
    B = RNG.integers(0, len(u), (500, len(u)))

    def lift(a, a0, inv_, n):
        s, s0 = np.bincount(inv_, a, n), np.bincount(inv_, a0, n)
        pt = 100 * (1 - s.sum() / s0.sum())
        bs = 100 * (1 - s[B].sum(1) / s0[B].sum(1))
        return [round(pt, 2), round(float(np.percentile(bs, 2.5)), 2), round(float(np.percentile(bs, 97.5)), 2)]

    bdays = np.array([d for d, e in rows if e["big"] is not None and e["bigout"] is not None])
    binv = np.searchsorted(u, bdays)
    return {"touches": len(rows), "sessions": len(u), "breakout": round(float((y == 0).mean()), 3),
            "reversion": round(float((y == 1).mean()), 3), "neither": round(float((y == 2).mean()), 3),
            "logloss_way_vol": round(float(ll.mean()), 4), "logloss_way_normal": round(float(ll0.mean()), 4),
            "lift_way_pct": lift(ll, ll0, inv, len(u)), "big_move_rate": round(float(bo.mean()), 3),
            "lift_big_pct": lift(bl, bl0, binv, len(u))}


def run(name):
    res = {"instrument": name, "note": "out-of-sample replay odds; lift = % lower log-loss of the vol-layer odds vs normal (forecast + time) on the same touches",
           "forecast": {}, "qlike": {}}
    for tag, d in (("forecast", "replay"), ("qlike", "replay_qlike")):
        ev = load(d, name)
        for line in ("hl50", "hl75", "oc50", "oc75"):
            res[tag][line] = score(ev, line)
    (OUT / "tables" / f"q1_compare_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    for line in ("hl50", "hl75", "oc50", "oc75"):
        f, q = res["forecast"][line], res["qlike"][line]
        print(f"{name} {line}: forecast n {f['touches']} B/R/N {f['breakout']}/{f['reversion']}/{f['neither']} way {f['lift_way_pct']} big {f['lift_big_pct']}"
              f" | qlike n {q['touches']} B/R/N {q['breakout']}/{q['reversion']}/{q['neither']} way {q['lift_way_pct']} big {q['lift_big_pct']}")


if __name__ == "__main__":
    for n in (sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]):
        run(n)
