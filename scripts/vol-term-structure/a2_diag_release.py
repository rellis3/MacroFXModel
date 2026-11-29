"""A2 diagnostic: where does the residual bump in the worst 5-minute bucket come from? Exploratory.

Splits the worst bucket's per-session-normalised r~^2 by release type (or no listed release), and compares the
release factor used (trailing mean of earlier releases' ratios) with what the same releases then delivered.
Run: python scripts/vol-term-structure/a2_diag_release.py EURUSD
"""
import sys

import numpy as np
import pandas as pd

from a2_seasonal import CLASSES, event_layout
from common import DATA, INSTRUMENTS, TABLES, WINDOW_START, save_json

name = sys.argv[1] if len(sys.argv) > 1 else "EURUSD"
z = np.load(DATA / f"a2_rtilde_{name}.npz", allow_pickle=True)
g = np.load(DATA / f"a1_grid_{name}.npz", allow_pickle=True)
rt, r = z["rt"], g["r"]
dates = pd.DatetimeIndex(pd.to_datetime(z["dates"]))
bucket, cls, eid, rows, unknown = event_layout(dates, g["utc0"], INSTRUMENTS[name][1])
sel = np.asarray(dates >= WINDOW_START)
nrm = rt ** 2 / np.maximum((rt ** 2).mean(1, keepdims=True), 1e-30)
prof = nrm[sel].mean(0).reshape(-1, 5).mean(1)
worst = int(prof.argmax()) * 5
best = int(prof.argmin()) * 5
out = {"instrument": name, "worst_bucket_london_min": worst, "worst_value": float(prof.max()),
       "quietest_bucket_london_min": best, "quietest_value": float(prof.min()), "split": {}}
mins = slice(worst, worst + 5)
blk = nrm[:, mins].mean(1)
c0 = cls[:, worst:worst + 5].max(1)
for ci in [-1] + list(range(len(CLASSES))):
    m = sel & (c0 == ci)
    if m.sum() < 5:
        continue
    lab = "no listed release" if ci < 0 else CLASSES[ci]
    out["split"][lab] = {"sessions": int(m.sum()), "mean_norm_r2": float(blk[m].mean()),
                         "median": float(np.median(blk[m])),
                         "share_of_bucket_excess": float((blk[m] - 1).sum() / (blk[sel] - 1).sum())}
# without the top 1% sessions in that bucket
v = blk[sel]
cut = np.quantile(v, 0.99)
out["bucket_mean_without_top1pct_sessions"] = float(v[v <= cut].mean())
save_json(out, TABLES / f"a2_diag_release_{name}.json")
print(out)
