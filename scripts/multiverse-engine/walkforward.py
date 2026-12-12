"""Q3 (calibration) and Q4 (skill vs the clock) of forge/MULTIVERSE_ENGINE_PREREG.md, walk-forward and point in time.

    python scripts/multiverse-engine/walkforward.py --all                 # laptop: score 2023-01-02 -> 2026-08-21
    python scripts/multiverse-engine/walkforward.py --mde --all           # the clock-vs-clock control (amendment A2 power)
    python scripts/multiverse-engine/walkforward.py --dev EURUSD --start 2025-06-01   # plumbing check, no verdict

For every scored session and checkpoint (07:00, 12:00, 15:00 London = 28, 48, 60 completed slots) the cloud is built
from library days strictly BEFORE that session, using only what was known at the checkpoint (common.weights), and
scored on the 22:00 close and the remaining range (CRPS), with the clock (equal weights) scored the same way.
Uses the Int16-quantised library, i.e. the numbers the live server sees.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

CHECKPOINTS = (28, 48, 60)
START = "2023-01-02"
BLOCK = 20
B = 2000


def score_inst(lib: dict, start: str, end: str, clocks=("cloud", "clock")) -> list[dict]:
    libq = C.quantised(lib)
    rows = []
    for j in np.flatnonzero((lib["dates"] >= start) & (lib["dates"] <= end)):
        idx = np.arange(j)                      # strictly earlier sessions
        if len(idx) < 60:
            continue
        for k in CHECKPOINTS:
            rng_, rv_ = C.so_far(libq["Cs"][j], libq["Hs"][j], libq["Ls"][j], k)
            today = dict(volmom=float(lib["volmom"][j]), tag=int(lib["tag"][j]), wd=int(lib["wd"][j]),
                         date=str(lib["dates"][j]), range=rng_, rv=rv_)
            base = libq["Cs"][j, k - 1]
            y_close = float(libq["Cs"][j, -1] - base)
            y_range = float(libq["Hs"][j, k:].max() - libq["Ls"][j, k:].min())
            y_range = max(y_range, abs(y_close))
            f = C.futures(libq, idx, k)
            row = dict(date=str(lib["dates"][j]), k=k, y_close=y_close, y_range=y_range)
            for name in clocks:
                if name == "clock":
                    w1 = C.weights(libq, idx, today, k, clock=True)
                elif name == "clock8":      # the control clock: recency half-life 8 years instead of 4
                    w1 = 0.5 ** (C.age_years(libq, idx, today["date"]) / 8.0)
                elif name == "clock4":
                    w1 = 0.5 ** (C.age_years(libq, idx, today["date"]) / 4.0)
                else:
                    w1 = C.weights(libq, idx, today, k)
                w = np.concatenate([w1, w1])
                q05, q95 = C.wquantile(f["close"], w, 0.05), C.wquantile(f["close"], w, 0.95)
                pit = float(w[f["close"] <= y_close].sum() / w.sum())
                row[name] = dict(crps_close=C.wcrps(f["close"], w, y_close), crps_range=C.wcrps(f["range"], w, y_range),
                                 cover90=bool(q05 <= y_close <= q95), pit=pit, ess=float(w.sum() ** 2 / (w ** 2).sum()))
            rows.append(row)
    return rows


def block_ci(by_date: dict, rng) -> tuple[float, float, float]:
    """Skill = 1 - sum(cloud)/sum(clock) pooled; 95% CI from a date-block bootstrap over sorted dates."""
    dates = sorted(by_date)
    a = np.array([by_date[d][0] for d in dates]); b = np.array([by_date[d][1] for d in dates])
    est = 1 - a.sum() / b.sum()
    n = len(dates); nb = int(np.ceil(n / BLOCK)); boots = []
    for _ in range(B):
        s = rng.integers(0, max(n - BLOCK + 1, 1), nb)
        ii = np.concatenate([np.arange(x, min(x + BLOCK, n)) for x in s])[:n]
        boots.append(1 - a[ii].sum() / b[ii].sum())
    return float(est), float(np.quantile(boots, 0.025)), float(np.quantile(boots, 0.975))


def summarise(all_rows: dict, rng, names=("cloud", "clock"), halves=("2024-10-31",)) -> dict:
    A, Bn = names
    out = dict(per_inst={}, pooled={})
    for target in ("crps_range", "crps_close"):
        pooled = {}
        for inst, rows in all_rows.items():
            per = {}
            for r in rows:
                p = per.setdefault(r["date"], [0.0, 0.0]); p[0] += r[A][target]; p[1] += r[Bn][target]
                q = pooled.setdefault(r["date"], [0.0, 0.0]); q[0] += r[A][target]; q[1] += r[Bn][target]
            if per:
                s = 1 - sum(v[0] for v in per.values()) / sum(v[1] for v in per.values())
                out["per_inst"].setdefault(inst, {})[target] = round(float(s), 5)
        est, lo, hi = block_ci(pooled, rng)
        h1 = {d: v for d, v in pooled.items() if d <= halves[0]}; h2 = {d: v for d, v in pooled.items() if d > halves[0]}
        out["pooled"][target] = dict(skill=est, ci=[lo, hi],
                                     half1=(1 - sum(v[0] for v in h1.values()) / sum(v[1] for v in h1.values())) if h1 else None,
                                     half2=(1 - sum(v[0] for v in h2.values()) / sum(v[1] for v in h2.values())) if h2 else None,
                                     share_inst_positive=float(np.mean([v.get(target, 0) > 0 for v in out["per_inst"].values()])))
    cov = {}
    for inst, rows in all_rows.items():
        cov[inst] = float(np.mean([r[A]["cover90"] for r in rows])) if rows else None
    out["coverage90"] = cov
    out["coverage90_pooled"] = float(np.mean([r[A]["cover90"] for rows in all_rows.values() for r in rows]))
    out["pit_hist"] = np.histogram([r[A]["pit"] for rows in all_rows.values() for r in rows], bins=10, range=(0, 1))[0].tolist()
    out["ess_median"] = float(np.median([r[A]["ess"] for rows in all_rows.values() for r in rows]))
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("insts", nargs="*")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--dev", action="store_true")
    ap.add_argument("--mde", action="store_true", help="clock4 vs clock8 control only (amendment A2)")
    ap.add_argument("--start", default=START)
    ap.add_argument("--end", default=C.LOCKBOX_END)
    a = ap.parse_args()
    rng = np.random.default_rng(C.SEED)
    sfx = "_dev" if a.dev else ""
    insts = [i.upper() for i in a.insts] or sorted(p.stem.replace("_dev", "") for p in C.LIB_DIR.glob(f"*{sfx}.npz")
                                                   if a.dev == p.stem.endswith("_dev"))
    names = ("clock4", "clock8") if a.mde else ("cloud", "clock")
    all_rows = {}
    for inst in insts:
        lib = C.load_library(C.LIB_DIR / f"{inst}{sfx}.npz")
        all_rows[inst] = score_inst(lib, a.start, a.end, names)
        print(f"{inst}: {len(all_rows[inst])} scored checkpoints")
    s = summarise(all_rows, rng, names)
    s.update(dev=a.dev, seed=C.SEED, start=a.start, end=a.end, names=names)
    for t, v in s["pooled"].items():
        print(f"{t}: skill {names[0]} vs {names[1]} {v['skill']:+.4f} [{v['ci'][0]:+.4f}, {v['ci'][1]:+.4f}]  "
              f"halves {v['half1']}, {v['half2']}  inst+ {v['share_inst_positive']:.2f}")
    print(f"90% coverage pooled {s['coverage90_pooled']:.3f}; PIT deciles {s['pit_hist']}; median ESS {s['ess_median']:.0f}"
          f"{'  (DEV DATA: no verdict)' if a.dev else ''}")
    name = "walkforward_mde" if a.mde else "walkforward"
    (C.OUT / f"{name}{sfx}.json").write_text(json.dumps(s, indent=1))


if __name__ == "__main__":
    main()
