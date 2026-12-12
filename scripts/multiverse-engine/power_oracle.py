"""The power check and leak detector (prereg Q2; plans/MULTIVERSE_ENGINE.md, use 1).

    python scripts/multiverse-engine/power_oracle.py --demo                      # Q2: clean + leaky demo harnesses
    python scripts/multiverse-engine/power_oracle.py --harness mymodule:MyHarness --claimed 0.08
    python scripts/multiverse-engine/power_oracle.py --demo --dev --universes 60 # cloud plumbing check, no verdict

For a harness (see harness_demo.py for the interface) it runs N zero-edge universes (false-positive rate at alpha)
and universes with delta = claimed/2 and claimed (power, and the mean estimate against the truth).
Reading: a false-positive rate above ~2 x alpha means the harness leaks or mis-aligns; power below 50% at the
claimed effect means the study cannot pass with this data, so park it before running it on the real history.
"""
from __future__ import annotations

import argparse
import importlib
import json
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
from multiverse import Panel, Universe  # noqa: E402
import harness_demo  # noqa: E402

ALPHA = 0.05


def evaluate(panel, harness, deltas, n_by_delta, rng, log=print) -> dict:
    out = {}
    for d in deltas:
        res = []
        t0 = time.time()
        for k in range(n_by_delta[d]):
            u = Universe.draw(panel, rng).inject(harness.signal, d)
            res.append(harness.run(u, rng))
        eff = np.array([x["effect"] for x in res]); p = np.array([x["p"] for x in res])
        rate = float((p < ALPHA).mean()); n = len(p)
        out[str(d)] = dict(delta=d, n=n, reject_rate=rate, reject_se=float(np.sqrt(rate * (1 - rate) / n)),
                           mean_effect=float(eff.mean()), sd_effect=float(eff.std(ddof=1)))
        log(f"  {harness.name:>6} delta={d:<5} n={n:<4} reject {rate:6.3f} (se {out[str(d)]['reject_se']:.3f})  "
            f"mean effect {eff.mean():+.4f}  [{time.time() - t0:.0f}s]")
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("insts", nargs="*")
    ap.add_argument("--demo", action="store_true")
    ap.add_argument("--harness", help="module:Class with signal(u, t) and run(u, rng)")
    ap.add_argument("--claimed", type=float, default=0.10)
    ap.add_argument("--universes", type=int, default=500, help="zero-edge universes (edge universes get 40%% of this)")
    ap.add_argument("--dev", action="store_true")
    a = ap.parse_args()
    rng = np.random.default_rng(C.SEED)
    panel = Panel.load([i.upper() for i in a.insts] or None, dev=a.dev)
    deltas = [0.0, a.claimed / 2, a.claimed]
    n_by = {0.0: a.universes, a.claimed / 2: max(20, int(a.universes * 0.4)), a.claimed: max(20, int(a.universes * 0.4))}
    if a.demo:
        harnesses = [harness_demo.clean, harness_demo.leaky]
    elif a.harness:
        mod, cls = a.harness.split(":")
        harnesses = [getattr(importlib.import_module(mod), cls)]
    else:
        ap.error("--demo or --harness")
    out = dict(dev=a.dev, seed=C.SEED, alpha=ALPHA, insts=panel.insts, sessions=len(panel.dates), results={})
    print(f"panel: {len(panel.insts)} instruments, {len(panel.dates)} dates{' (DEV DATA: no verdict)' if a.dev else ''}")
    for h in harnesses:
        ds = deltas if h.name != "leaky" else [0.0]
        out["results"][h.name] = evaluate(panel, h, ds, n_by, rng)
    if a.demo:
        cl = out["results"]["clean"]; lk = out["results"]["leaky"]
        fp = cl["0.0"]["reject_rate"]; fpl = lk["0.0"]["reject_rate"]; top = cl[str(a.claimed)]
        rec = abs(top["mean_effect"] - a.claimed) <= 0.25 * a.claimed
        out["gate"] = dict(clean_fp=fp, leaky_fp=fpl, recovered=rec, power_at_claimed=top["reject_rate"],
                           passed=bool(0.02 <= fp <= 0.09 and fpl > 0.5 and rec))
        print(f"GATE Q2: clean FP {fp:.3f} in [0.02, 0.09]? leaky FP {fpl:.3f} > 0.5? effect recovered within 25%? {rec} "
              f"-> {'PASS' if out['gate']['passed'] else 'FAIL'}; power at delta={a.claimed}: {top['reject_rate']:.2f}")
    name = "power_oracle_demo" if a.demo else f"power_oracle_{a.harness.replace(':', '_')}"
    (C.OUT / f"{name}{'_dev' if a.dev else ''}.json").write_text(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
