"""Positive and negative control on synthetic sessions (no market data): python scripts/vwap-pullback-nq-es/control.py"""
import sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
import lib as L, score as S, test_lib as T
import tempfile
L.OUT = Path(tempfile.mkdtemp())
for name, b in (("nothing planted", 0.0), ("bounce of 0.15 day-moves planted", 0.15 * np.sqrt(390))):
    for seed in (11, 12, 13):
        L.load = lambda sym, b=b, seed=seed: T.make(2730, seed, b)
        c, x, d, _ = S.study("NQ")
        for k, v in c.items():
            print(f"{name:34s} seed {seed} {k:9s} n {v['n']} gross {v['gross']:+.3f} net {v['est']:+.3f} [{v['lo']:+.3f},{v['hi']:+.3f}] vs shifted {v['vs_shifted']['est']:+.3f} [{v['vs_shifted']['lo']:+.3f},{v['vs_shifted']['hi']:+.3f}] vs clock {v['vs_clock']['est']:+.3f} [{v['vs_clock']['lo']:+.3f},{v['vs_clock']['hi']:+.3f}] vs hold {v['vs_hold']['est']:+.3f}")
        print("   race", round(x["NQ-race-vs-shifted"]["rate"], 3), "stop R", round(x["NQ-stop-trade-R"]["est"], 3))
