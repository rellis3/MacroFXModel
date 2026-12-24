"""Is the edge test centred on zero when nothing is planted? python scripts/value-migration-daily-nq-es/control_edge.py"""
import sys, io, contextlib
from pathlib import Path
import numpy as np, pandas as pd
sys.path.insert(0, str(Path(__file__).parent))
import lib as L, score as S
src = (Path(__file__).parent / "control.py").read_text(encoding="utf-8"); exec(src[src.index("def make"):src.index("# 2 no lookahead")])
D = []
for seed in range(100, 116):
    s = make(2750, seed); q = L.signals(s)["poc"]; D.append([np.nanmean(L.race(s, q, L.edge_touch(s, q, z))) for z in (0.0, *L.SHIFTS)])
D = np.array(D); d = D[:, 0] - D[:, 1:].mean(1); print("mean rate at edge, then shifted", D.mean(0).round(4), "| edge minus shifted", d.mean().round(4), "+/-", (d.std(ddof=1) / 4).round(4))
