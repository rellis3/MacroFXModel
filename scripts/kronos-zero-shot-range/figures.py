"""Pictures of what Kronos drew: for a few sessions, the 12 raw Kronos paths, the same paths sigma-scaled (route 1, KS-clock), the clock's
5-95% band of the close through the rest of the session (library days strictly before, equal weights) and what the day actually did.
Sigma units from the checkpoint. Output: analysis/output/kronos-zero-shot-range/figures/<INST>_<date>_k<k>.png"""
from __future__ import annotations

import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "multiverse-engine"))
import common as C  # noqa: E402

OUT = ROOT / "analysis" / "output" / "kronos-zero-shot-range"
FIG = OUT / "figures"; FIG.mkdir(exist_ok=True)
PICKS = [("NQ", "2026-01-12", 28), ("NQ", "2026-09-09", 28), ("EURUSD", "2026-06-10", 28), ("GOLD", "2026-03-06", 48), ("DE30", "2026-11-05", 28), ("US2000", "2025-10-09", 60)]


def draw(inst: str, date: str, k: int, tag: str = "minipaths") -> Path | None:
    z = np.load(OUT / "_paths" / f"{tag}_{inst}.npz", allow_pickle=False)
    hit = np.flatnonzero((z["date"].astype(str) == date) & (z["k"] == k))
    if not len(hit):
        return None
    lib = C.load_library(C.LIB_DIR / f"{inst}.npz"); libq = C.quantised(lib)
    j = int(np.flatnonzero(lib["dates"] == date)[0]); idx = np.arange(j); L = C.SLOTS - k
    P = z["paths"][hit[0], :, :L, :]
    base = libq["Cs"][j, k - 1]
    real = libq["Cs"][j, k:] - base; real_h = libq["Hs"][j, k:] - base; real_l = libq["Ls"][j, k:] - base
    fut = libq["Cs"][idx, k:] - libq["Cs"][idx, k - 1][:, None]
    fut = np.concatenate([fut, -fut])
    q05, q95 = np.quantile(fut, 0.05, axis=0), np.quantile(fut, 0.95, axis=0)
    q25, q75 = np.quantile(fut, 0.25, axis=0), np.quantile(fut, 0.75, axis=0)
    s_clock = fut[:, -1].std(); s_kr = P[:, -1, 0].std(); c = s_clock / max(s_kr, 1e-9)
    x = (np.arange(L) + k + 1) * C.SLOT_MIN / 60.0
    fig, axes = plt.subplots(1, 2, figsize=(13, 4.6), sharey=True)
    for ax, paths, title in ((axes[0], P, f"Kronos as shipped (12 paths)"), (axes[1], P * c, f"the same paths sigma-scaled x{c:.1f} (route 1)")):
        ax.fill_between(x, q05, q95, color="#9ecae1", alpha=0.45, label="clock 5-95% (past sessions)")
        ax.fill_between(x, q25, q75, color="#4292c6", alpha=0.35, label="clock 25-75%")
        for s in range(paths.shape[0]):
            ax.plot(x, paths[s, :, 0], color="#d94801", lw=0.8, alpha=0.8, label="Kronos path" if s == 0 else None)
        ax.plot(x, real, color="black", lw=1.8, label="what the day did (close)")
        ax.fill_between(x, real_l, real_h, color="black", alpha=0.12, label="its high-low")
        ax.axhline(0, color="grey", lw=0.6); ax.set_title(title, fontsize=10); ax.set_xlabel("London hour")
        ax.grid(alpha=0.25)
    axes[0].set_ylabel("sigma units from the checkpoint"); axes[0].legend(fontsize=8, loc="upper left")
    fig.suptitle(f"{inst} {date}, checkpoint {k * C.SLOT_MIN // 60:02d}:00 London: rest of the session", fontsize=11)
    fig.tight_layout()
    p = FIG / f"{inst}_{date}_k{k}.png"; fig.savefig(p, dpi=110); plt.close(fig)
    return p


if __name__ == "__main__":
    for inst, date, k in PICKS:
        p = draw(inst, date, k)
        print(p if p else f"{inst} {date} k{k}: not in the stored paths")
