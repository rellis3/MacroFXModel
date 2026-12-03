"""A1 description: the shape of the vol distribution at each horizon. Exploratory, not pre-registered.

Owner question (2026-11-29): "how's the vol distribution over different time frames gone?" A1 built the numbers but
only used them for data checks. This script describes them; it scores no forward outcome and fits nothing.

Input : data/a1_grid_<INSTR>.npz (A1 output: raw 1-minute log returns on the 1320-minute London grid).
Output: tables/a1_distribution_<INSTR>.json

Per horizon, vol of each NON-overlapping window = sqrt(sum r^2) (raw, not deseasonalised, so intraday horizons still
carry the time-of-day pattern). Horizons: 5m, 30m, 2h inside a session; 1d = a session; 1w / 2w / 4w = 5 / 10 / 20
consecutive sessions. 2w is the 2026-11-29 coverage-review addition (book section 12, "1-4 weeks").
Reported: percentiles, p90/p10 (width), p99/median (tail), the median scaled to a per-day figure (x sqrt(1320/h)),
corr of log vol with the next window (clustering), and a histogram of vol / median on a log2 scale.

  python scripts/vol-term-structure/a1_distribution.py
"""
import numpy as np

from common import DATA_END, DATA, INSTRUMENTS, TABLES, save_json

HZ = [("5m", 5), ("30m", 30), ("2h", 120), ("1d", 1320), ("1w", 6600), ("2w", 13200), ("4w", 26400)]
BINS = np.linspace(-3, 3, 49)        # log2(vol / median), 1/8x .. 8x


def windows(r, h):
    if h <= 1320:
        return np.sqrt((r ** 2).reshape(r.shape[0], 1320 // h, h).sum(2)).ravel()
    k = h // 1320
    s = (r ** 2).sum(1)
    n = len(s) // k * k
    return np.sqrt(s[:n].reshape(-1, k).sum(1))


for name in INSTRUMENTS:
    g = np.load(DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    d = np.array([str(x) for x in g["dates"]])
    keep = (d >= "2016-10-03") & (d <= str(DATA_END.date())) & (g["present"].mean(1) >= 0.5)
    r = np.nan_to_num(g["r"][keep])
    out = {"instrument": name, "label": "exploratory, not pre-registered; raw (not deseasonalised) vol",
           "sessions": int(keep.sum()), "bins_log2": BINS.tolist(), "horizons": {}}
    for lab, h in HZ:
        v = windows(r, h)
        v = v[v > 0]
        q = dict(zip(["p1", "p5", "p10", "p25", "p50", "p75", "p90", "p95", "p99"],
                     (100 * np.percentile(v, [1, 5, 10, 25, 50, 75, 90, 95, 99])).tolist()))
        lv = np.log(v)
        hist, _ = np.histogram(np.log2(v / np.median(v)), bins=BINS)
        out["horizons"][lab] = {
            "minutes": h, "n_windows": int(len(v)), "pct": q,
            "p90_p10": q["p90"] / q["p10"], "p99_p50": q["p99"] / q["p50"],
            "median_per_day": q["p50"] * np.sqrt(1320 / h), "mean_per_day": 100 * np.sqrt((v ** 2).mean() * 1320 / h),
            "acf1_logvol": float(np.corrcoef(lv[:-1], lv[1:])[0, 1]),
            "hist_share": (hist / hist.sum()).round(5).tolist()}
    save_json(out, TABLES / f"a1_distribution_{name}.json")
    print(name, {k: round(v["p90_p10"], 2) for k, v in out["horizons"].items()})
