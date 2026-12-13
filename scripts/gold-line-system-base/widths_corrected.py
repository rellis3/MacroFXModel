"""gold-line-system-base A5 (forge/GOLD_LINE_SYSTEM_BASE_PREREG.md, amendment A5 2026-12-13, owner decision 1):
rebuild the GOLD futures walk-forward line widths on the CORRECTED NT8 minutes.

The banked widths (analysis/output/gold-rolling-mae-window/widths/F_GOLD.parquet, 2026-11-27) were built from the
pre-fix continuous GC file; analysis/output/nt8/continuous/GC_1m_unadj.parquet was rebuilt 2026-12-07 by the NT8
back-adjusted-merge fix. The ladder rows the stock builder reads
(analysis/output/ladder-per-line/build/gold/rows_F.parquet, 2026-11-20) are pre-fix too, so the rows are rebuilt here
as well - exactly the chain scripts/line-system-tick-3mkt/extend_widths.py runs, minus its date extension, so the
research cut stays the stock lockbox 2026-08-21 as the banked build had it.

Writes to a NEW path and touches nothing else:
    analysis/output/gold-line-system-base/widths_corrected/F_GOLD.parquet          (the rebuilt widths)
    analysis/output/gold-line-system-base/widths_corrected/build_gold/             (the rebuilt ladder rows)
    analysis/output/gold-line-system-base/widths_corrected/diff.json               (pre-fix vs rebuilt summary)

    .venv/Scripts/python.exe scripts/gold-line-system-base/widths_corrected.py
"""
import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)   # noqa: E702  (laptop records broadcasts)

import importlib.util
import json
import os
import sys
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

warnings.filterwarnings("ignore")
ROOT = Path(__file__).resolve().parents[2]
NEW = ROOT / "analysis/output/gold-line-system-base/widths_corrected"
BUILD = "analysis/output/gold-line-system-base/widths_corrected/build_gold"
OLD = ROOT / "analysis/output/gold-rolling-mae-window/widths/F_GOLD.parquet"
# the nt8fix re-run's own corrected gold widths (extended to 2026-12-02): read-only cross-check
EXT = ROOT / "analysis/output/line-system-tick-3mkt/ext_build_2026-12-02/widths/F_GOLD.parquet"
EXT_PRE = ROOT / "analysis/output/line-system-tick-3mkt/ext_build_2026-12-02_pre_nt8fix/widths/F_GOLD.parquet"
SYM = "GOLD"


def say(s=""):
    print(s, flush=True)


def compare(a, b, label):
    """Relative move of every width column on the dates both builds share."""
    a = a.copy(); b = b.copy()
    a["date"] = pd.to_datetime(a["date"]); b["date"] = pd.to_datetime(b["date"])
    j = a.merge(b, on="date", suffixes=("_a", "_b"))
    cols = [c for c in a.columns if c not in ("date", "year")]
    per = {}
    allrel = []
    for c in cols:
        x, y = j[f"{c}_a"].to_numpy(float), j[f"{c}_b"].to_numpy(float)
        rel = np.abs(y - x) / np.abs(x)
        per[c] = dict(median_rel_pct=float(np.nanmedian(rel) * 100), p90_rel_pct=float(np.nanpercentile(rel, 90) * 100),
                      max_rel_pct=float(np.nanmax(rel) * 100), mean_signed_pct=float(np.nanmean((y - x) / x) * 100))
        allrel.append(rel)
    M = np.nanmax(np.vstack(allrel), axis=0)                 # worst column per session
    out = dict(label=label, rows_a=int(len(a)), rows_b=int(len(b)), shared=int(len(j)),
               only_a=int(len(set(a.date) - set(b.date))), only_b=int(len(set(b.date) - set(a.date))),
               sessions_over_0p5pct=int((M > 0.005).sum()), sessions_over_2pct=int((M > 0.02).sum()),
               median_worst_col_pct=float(np.nanmedian(M) * 100), max_rel_pct=float(np.nanmax(M) * 100), per_col=per)
    say(f"\n{label}: {out['shared']} shared sessions (a {len(a)}, b {len(b)}; only_a {out['only_a']}, "
        f"only_b {out['only_b']})")
    say(f"  worst-column relative move per session: median {out['median_worst_col_pct']:.3f}%, "
        f"{out['sessions_over_0p5pct']} sessions > 0.5%, {out['sessions_over_2pct']} > 2%, max "
        f"{out['max_rel_pct']:.2f}%")
    for c in cols:
        p = per[c]
        say(f"  {c:6s} median {p['median_rel_pct']:6.3f}%  p90 {p['p90_rel_pct']:6.3f}%  max {p['max_rel_pct']:7.2f}%"
            f"  mean signed {p['mean_signed_pct']:+7.3f}%")
    return out


def main():
    NEW.mkdir(parents=True, exist_ok=True)
    (ROOT / BUILD).mkdir(parents=True, exist_ok=True)
    os.environ["LADDER_OUT"] = BUILD                      # ladder.out_dir -> the new build dir (stock LOCK)
    sys.path.insert(0, str(ROOT)); sys.path.insert(0, str(ROOT / "scripts/ladder-v2"))
    import ladder as L                                     # noqa: E402
    assert str(L.LOCK.date()) == "2026-08-21", f"LOCK moved: {L.LOCK} (expected the stock lockbox 2026-08-21)"
    m1 = L.m1_paths(SYM, "F", "unadj")
    say(f"bars {m1}  mtime {pd.Timestamp(Path(m1).stat().st_mtime, unit='s')}")
    say(f"LOCK {L.LOCK.date()} (stock lockbox), LADDER_OUT {BUILD}")

    rows = ROOT / BUILD / "rows_F.parquet"
    if not rows.exists():
        S, _ = L.build(SYM, "F")
        S.to_parquet(rows)
    S = pd.read_parquet(rows)
    say(f"ladder rows: {len(S)} sessions {pd.to_datetime(S['date']).min().date()} -> "
        f"{pd.to_datetime(S['date']).max().date()}")

    sp = importlib.util.spec_from_file_location("wid", ROOT / "scripts/gold-rolling-mae-window/widths.py")
    W = importlib.util.module_from_spec(sp); sp.loader.exec_module(W)
    W.OUT = NEW
    real = W.load_gold

    def load_gold():                                       # same patch extend_widths.py uses, new build dir
        G = real()
        assert G.L is L, "score.py did not pick up this process's ladder module"
        G.RF.BUILD_DIR[SYM] = BUILD
        G.BUILD = BUILD
        return G

    W.load_gold = load_gold
    sym, ok, msg = W.build(SYM)
    say(f"{sym}: {'OK' if ok else 'FAILED'} {msg}")
    if not ok:
        return 1

    new = pd.read_parquet(NEW / f"F_{SYM}.parquet")
    old = pd.read_parquet(OLD)
    rep = {"bars_mtime": str(pd.Timestamp(Path(m1).stat().st_mtime, unit="s")), "lock": str(L.LOCK.date()),
           "new_rows": int(len(new)), "old_rows": int(len(old)),
           "prefix_vs_rebuilt": compare(old, new, "PRE-FIX 2026-11-27 (a) vs REBUILT on corrected bars (b)")}
    if EXT.exists():
        rep["nt8fix_build_vs_rebuilt"] = compare(pd.read_parquet(EXT), new,
                                                 "nt8fix re-run's corrected widths (a) vs REBUILT here (b)")
    if EXT_PRE.exists():
        rep["prefix_vs_prefix_extended"] = compare(old, pd.read_parquet(EXT_PRE),
                                                   "PRE-FIX 2026-11-27 (a) vs PRE-FIX extended build (b) "
                                                   "[control: date extension alone moves old rows by ~0]")
    json.dump(rep, open(NEW / "diff.json", "w"), indent=1, default=float)
    say(f"\nwrote {NEW / f'F_{SYM}.parquet'} and {NEW / 'diff.json'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
