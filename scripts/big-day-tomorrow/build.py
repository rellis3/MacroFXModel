"""Walk-forward chosen forecast, one row per instrument and session (forge/BIG_DAY_TOMORROW_PREREG.md, REACH_CHOSEN_SIGMA_PREREG.md).

The loop is forecast_pick.main()'s own, arms P, S, SI. Writes analysis/output/big-day-tomorrow/chosen.parquet.
    PYTHONPATH=. python scripts/big-day-tomorrow/build.py
"""
import sys
from pathlib import Path
import psutil
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
sys.argv.append("--livetype")
sys.path.insert(0, str(Path("scripts/forecast_history")))
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import forecast_pick as FP  # noqa: E402
F = FP.F


class _Only34:
    """The study's 34 instruments: later commodity files in the folder have no New York-close bars and no fitted form."""
    def __init__(self, d): self.d = d
    def glob(self, pat): return [f for f in self.d.glob(pat) if (F.NYD / f"{f.stem}.json").exists()]


F.H = _Only34(F.H)

# A1: every session uses the settings (estimator, event multiplier) that had been fitted by then, not today's
_rc = pd.read_csv


def _pit(f, *a, **k):
    d = _rc(f, *a, **k)
    if "forecast_history" in str(f):
        d["live_sig_daily"], d["live_sig_used"] = d.pit_sig_daily, d.pit_sig_used
    return d


pd.read_csv = _pit
X = FP.load()
rows = []
for f in sorted(X[X.oos == 1].fold.unique()):
    te = X[(X.oos == 1) & (X.fold == f)].copy()
    prior = np.sort(X.loc[X.date < te.date.min(), "date"].unique())
    tr = X[X.date < prior[-F.EMBARGO]].copy()
    tr["sig_P"], te["sig_P"] = tr[F.BASE], te[F.BASE]
    for arm in ("S", "SI"):
        feats = FP.FEATS[arm]
        tr[f"sig_{arm}"] = te[f"sig_{arm}"] = np.nan
        for cls in sorted(X.klass.unique()):
            trc = tr[(tr.klass == cls) & tr[feats].notna().all(axis=1)]
            mk = (te.klass == cls) & te[feats].notna().all(axis=1)
            if len(trc) < 500 or not mk.any():
                continue
            b, mu = F.fit_beta(trc, feats)
            tr.loc[trc.index, f"sig_{arm}"] = F.apply_beta(trc, feats, b, mu)
            te.loc[mk, f"sig_{arm}"] = F.apply_beta(te[mk], feats, b, mu)
    for arm in ("P", "S", "SI"):
        col = f"sig_{arm}"
        ok = tr[col].notna() & (tr[col] > 0)
        w = F.widths(tr.loc[ok, col].to_numpy(), tr[ok])
        for r in ("p50", "p75"):
            te[f"{arm}_{r}"] = te[col] * w[("hl", r)].reindex(te.inst).to_numpy()
    rows.append(te)
    print("fold", f, len(te), flush=True)
T = pd.concat(rows, ignore_index=True)
si = T.sig_SI.notna() & T.SI_p50.notna()
for r in ("p50", "p75"):
    T[f"ch_{r}"] = np.where(si, T[f"SI_{r}"], T[f"S_{r}"])
T["sig_ch"] = np.where(si, T.sig_SI, T.sig_S)
T["form"] = np.where(si, "SI", "S")
tag = [c for c in T.columns if "event" in c or "tag" in c]
print("event columns:", tag)
T[["inst", "date", "fold", "klass", "r_hl", "r_oh", "r_ol", "sig_P", "sig_ch", "form", "P_p50", "P_p75", "ch_p50", "ch_p75", "pit_sig_daily", *tag]].to_parquet("analysis/output/big-day-tomorrow/chosen.parquet")
print(T.shape, T.date.min(), T.date.max(), T.groupby("form").size().to_dict())
