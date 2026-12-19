"""kronos-zero-shot-range, route 1 (owner 2026-12-19: "try the sigma-scaled paths route"). Exploratory, not pre-registered.

Kronos's zero-shot paths were far too narrow (RESULTS.md). Here the model supplies SHAPE only: each sampled path (cumulative log
return from the checkpoint, sigma units, stored by screen.py --save-paths) is multiplied by one factor per row so the ensemble's spread
of the 22:00 close equals a benchmark's spread at that checkpoint, which uses only sessions strictly before the day. Then it is scored
exactly as before (CRPS on remaining range and close, coverage, PIT) against that benchmark.

Rules written before any scaled number was computed:
  PRIMARY   KS-clock : scale = clock close std / Kronos close std, scored against the clock, remaining-range CRPS skill.
  secondary KS-cloud : the same with the Multiverse cloud's spread, scored against the cloud.
  control   RW-clock : 12 Gaussian random-walk paths per row (15 one-minute steps a bar, so bars carry highs and lows), scaled by the
                       same rule. If KS-clock does not beat RW-clock, Kronos's shape adds nothing a random walk lacks.
  secondary KS-const : one constant per market fitted on the first half (median per-row scale), applied to the second half only.
  Reading: "Kronos shape helps" needs KS-clock > clock AND KS-clock > RW-clock with both intervals above zero. Anything else: no.

POST-HOC (results seen, 2026-12-19 21:40): multiplicative scaling also multiplies the ensemble's mean displacement (the model's drift) and
its range-to-close ratio, so two descriptive variants were added. They can only describe, never promote:
  KD-clock : scale the DEVIATIONS around the ensemble mean path, path' = mean + c (path - mean), c as KS-clock; the model's drift kept.
  KR-clock : scale so the ensemble's median RANGE equals the clock's median range (range-matched instead of close-matched).
  Diagnostics: per-row ensemble mean close (drift) in sigma, and median range / close std for Kronos, the clock and a random walk.

    .venvs/kronos/Scripts/python scripts/kronos-zero-shot-range/scaled.py --tag minipaths
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "multiverse-engine"))
import common as C  # noqa: E402
import walkforward as WF  # noqa: E402

OUT = ROOT / "analysis" / "output" / "kronos-zero-shot-range"
PATHS = OUT / "_paths"
SEED = 20261219
HALF = "2026-04-30"
SUB = 15                     # one-minute sub-steps per 15-minute bar for the random-walk control


def wstd(x, w):
    w = w / w.sum(); m = (w * x).sum()
    return float(np.sqrt((w * (x - m) ** 2).sum()))


def outcomes(paths: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """paths [S, L, 3] (c, h, l) sigma units from the checkpoint -> close, range per sample, clamps as common.futures."""
    close = paths[:, -1, 0]
    up = np.maximum(np.nanmax(paths[:, :, 1], axis=1), np.maximum(close, 0))
    dn = np.minimum(np.nanmin(paths[:, :, 2], axis=1), np.minimum(close, 0))
    return close, up - dn


def score(close, rng_, y_close, y_range) -> dict:
    w = np.ones(len(close))
    return dict(crps_close=C.wcrps(close, w, y_close), crps_range=C.wcrps(rng_, w, y_range),
                cover90=bool(C.wquantile(close, w, 0.05) <= y_close <= C.wquantile(close, w, 0.95)),
                pit=float((close <= y_close).mean()), ess=float(len(close)))


def rw_paths(S: int, L: int, rng: np.random.Generator) -> np.ndarray:
    """Gaussian random walk with unit close std over L bars, SUB steps a bar; returns [S, L, 3] c/h/l."""
    steps = rng.standard_normal((S, L * SUB)) / np.sqrt(L * SUB)
    cum = np.cumsum(steps, axis=1).reshape(S, L, SUB)
    return np.stack([cum[:, :, -1], cum.max(2), cum.min(2)], axis=2)


def run_inst(inst: str, tag: str, rows_all: dict) -> list[dict]:
    z = np.load(PATHS / f"{tag}_{inst}.npz", allow_pickle=False)
    dates, ks, P = z["date"].astype(str), z["k"].astype(int), z["paths"]
    lib = C.load_library(C.LIB_DIR / f"{inst}.npz"); libq = C.quantised(lib)
    pos = {d: j for j, d in enumerate(lib["dates"])}
    by_key = {(r["date"], r["k"]): r for r in rows_all[inst] if "kronos" in r}
    rng = np.random.default_rng(SEED + sum(map(ord, inst)))
    out = []
    for i in range(len(dates)):
        r0 = by_key.get((dates[i], int(ks[i])))
        if r0 is None:
            continue
        j = pos[dates[i]]; k = int(ks[i]); idx = np.arange(j); L = C.SLOTS - k
        paths = P[i, :, :L, :]
        if not np.isfinite(paths).all():
            continue
        f = C.futures(libq, idx, k)
        today = dict(volmom=float(lib["volmom"][j]), tag=int(lib["tag"][j]), wd=int(lib["wd"][j]), date=dates[i],
                     range=C.so_far(libq["Cs"][j], libq["Hs"][j], libq["Ls"][j], k)[0],
                     rv=C.so_far(libq["Cs"][j], libq["Hs"][j], libq["Ls"][j], k)[1])
        w_clock = np.concatenate([C.weights(libq, idx, today, k, clock=True)] * 2)
        w_cloud = np.concatenate([C.weights(libq, idx, today, k)] * 2)
        s_clock, s_cloud = wstd(f["close"], w_clock), wstd(f["close"], w_cloud)
        s_kr = float(paths[:, -1, 0].std())
        row = dict(date=dates[i], k=k, y_close=r0["y_close"], y_range=r0["y_range"], clock=r0["clock"], cloud=r0["cloud"],
                   kronos=r0["kronos"], s_clock=s_clock, s_cloud=s_cloud, s_kr=s_kr, scale_clock=s_clock / max(s_kr, 1e-9))
        for name, s in (("ks_clock", s_clock), ("ks_cloud", s_cloud)):
            c, g = outcomes(paths * (s / max(s_kr, 1e-9)))
            row[name] = score(c, g, r0["y_close"], r0["y_range"])
        mean_path = np.nanmean(paths, axis=0, keepdims=True)                     # POST-HOC variants
        c, g = outcomes(mean_path + (paths - mean_path) * (s_clock / max(s_kr, 1e-9)))
        row["kd_clock"] = score(c, g, r0["y_close"], r0["y_range"])
        c0, g0 = outcomes(paths); med_r_clock = C.wquantile(f["range"], w_clock, 0.5)
        c, g = outcomes(paths * (med_r_clock / max(float(np.median(g0)), 1e-9)))
        row["kr_clock"] = score(c, g, r0["y_close"], r0["y_range"])
        row["diag"] = dict(drift=float(c0.mean()), kr_range_over_std=float(np.median(g0) / max(s_kr, 1e-9)),
                           clock_range_over_std=float(med_r_clock / max(s_clock, 1e-9)))
        rw = rw_paths(paths.shape[0], L, rng)
        c, g = outcomes(rw * s_clock)
        row["rw_clock"] = score(c, g, r0["y_close"], r0["y_range"])
        row["diag"]["rw_range_over_std"] = float(np.median(g) / s_clock)
        row["_paths"] = paths                                   # for KS-const, dropped before saving
        out.append(row)
    # KS-const: one constant per market from the first half, applied to the second half
    h1 = [r["scale_clock"] for r in out if r["date"] <= HALF]
    const = float(np.median(h1)) if h1 else None
    for r in out:
        if const is not None and r["date"] > HALF:
            c, g = outcomes(r["_paths"] * const)
            r["ks_const"] = score(c, g, r["y_close"], r["y_range"])
        r.pop("_paths")
        r["ks_const_scale"] = const
    return out


def skill_table(all_rows: dict, rng, a: str, b: str, filt=lambda r: True) -> dict:
    rows = {i: [r for r in rs if a in r and b in r and filt(r)] for i, rs in all_rows.items()}
    rows = {i: v for i, v in rows.items() if v}
    if not rows:
        return {}
    s = WF.summarise(rows, rng, names=(a, b), halves=(HALF,))
    byk = {}
    for rs in rows.values():
        for r in rs:
            d = byk.setdefault(r["k"], [0.0, 0.0, 0]); d[0] += r[a]["crps_range"]; d[1] += r[b]["crps_range"]; d[2] += 1
    s["range_skill_by_k"] = {k: dict(n=v[2], skill=1 - v[0] / v[1]) for k, v in byk.items()}
    s["n"] = sum(len(v) for v in rows.values())
    return s


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--tag", default="minipaths")
    ap.add_argument("--insts", nargs="*", default=None)
    args = ap.parse_args()
    rows_all = json.loads((OUT / f"rows_{args.tag}.json").read_text())
    insts = args.insts or [p.stem[len(args.tag) + 1:] for p in sorted(PATHS.glob(f"{args.tag}_*.npz"))]
    scored = {i: run_inst(i, args.tag, rows_all) for i in insts}
    rng = np.random.default_rng(SEED)
    res = dict(config=dict(tag=args.tag, insts=insts, seed=SEED, half=HALF, sub_steps=SUB, note="exploratory, not pre-registered; rules in the docstring"),
               n_rows={i: len(v) for i, v in scored.items()},
               scale_clock_median={i: float(np.median([r["scale_clock"] for r in v])) for i, v in scored.items() if v},
               ks_const_scale={i: v[0]["ks_const_scale"] for i, v in scored.items() if v},
               primary_ks_clock_vs_clock=skill_table(scored, rng, "ks_clock", "clock"),
               ks_clock_vs_rw_clock=skill_table(scored, rng, "ks_clock", "rw_clock"),
               rw_clock_vs_clock=skill_table(scored, rng, "rw_clock", "clock"),
               ks_cloud_vs_cloud=skill_table(scored, rng, "ks_cloud", "cloud"),
               ks_const_vs_clock_half2=skill_table(scored, rng, "ks_const", "clock"),
               unscaled_kronos_vs_clock=skill_table(scored, rng, "kronos", "clock"),
               posthoc_kd_clock_vs_clock=skill_table(scored, rng, "kd_clock", "clock"),
               posthoc_kr_clock_vs_clock=skill_table(scored, rng, "kr_clock", "clock"),
               diagnostics={i: dict(drift_mean=float(np.mean([r["diag"]["drift"] for r in v])), drift_abs_median=float(np.median([abs(r["diag"]["drift"]) for r in v])),
                                    kr_range_over_std=float(np.median([r["diag"]["kr_range_over_std"] for r in v])),
                                    clock_range_over_std=float(np.median([r["diag"]["clock_range_over_std"] for r in v])),
                                    rw_range_over_std=float(np.median([r["diag"]["rw_range_over_std"] for r in v]))) for i, v in scored.items() if v})
    (OUT / f"scaled_{args.tag}.json").write_text(json.dumps(res, indent=1, default=float))
    print("diagnostics", json.dumps(res["diagnostics"], indent=0))
    for k in ("primary_ks_clock_vs_clock", "ks_clock_vs_rw_clock", "rw_clock_vs_clock", "ks_cloud_vs_cloud", "ks_const_vs_clock_half2", "unscaled_kronos_vs_clock",
              "posthoc_kd_clock_vs_clock", "posthoc_kr_clock_vs_clock"):
        s = res[k]
        if not s:
            print(k, "no rows"); continue
        p = s["pooled"]
        print(f"{k:28s} n={s['n']} range {p['crps_range']['skill']:+.4f} [{p['crps_range']['ci'][0]:+.4f}, {p['crps_range']['ci'][1]:+.4f}] "
              f"halves {p['crps_range']['half1']} / {p['crps_range']['half2']} inst+ {p['crps_range']['share_inst_positive']:.2f} | "
              f"close {p['crps_close']['skill']:+.4f} [{p['crps_close']['ci'][0]:+.4f}, {p['crps_close']['ci'][1]:+.4f}] | cover90 {s['coverage90_pooled']:.3f} | by k "
              + ", ".join(f"{kk}:{v['skill']:+.3f}" for kk, v in s["range_skill_by_k"].items()))
    print("scale (clock std / Kronos std) median per market:", res["scale_clock_median"])


if __name__ == "__main__":
    main()
