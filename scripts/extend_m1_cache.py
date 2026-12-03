#!/usr/bin/env python3
"""extend_m1_cache.py: append the forward M1 download (data/m1_forward) to the laptop's research M1 caches.

Owner, 2026-12-03: research must run to today, not stop at 2026-08-20 ("I hate the fact all analysis ends in August").
The two laptop caches (VolRangeForecaster/data/m1, portfolioBacktest/cache) were last filled on 2026-08-21. This
appends every bar after each file's last bar from data/m1_forward/<sym>_m1.parquet (OANDA mid, same schema), after a
seam check on the overlap day.

Safe by construction:
  - laptop files only: no R2, no Railway (AnalogML/refresh_m1.py, which mirrors to R2, is not used);
  - the original file is copied once to BACKUP (outside OneDrive) before its first extension, never overwritten after;
  - each file is written to a temp file and swapped in, so a reader never sees a half-written cache;
  - a file is skipped if the seam check fails (overlap bars differ by more than 1e-6 relative).

    railway run python scripts/fetch_m1_forward.py --refetch     # 1. download to now (key stays in Railway)
    python scripts/extend_m1_cache.py                             # 2. append to both caches
Writes <cache>/_extended.json (what was appended, when, from which download).
"""
from __future__ import annotations

import json
import os
import shutil
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

REPO = Path(__file__).resolve().parents[1]
FWD = REPO / "data" / "m1_forward"
CACHES = [REPO / "VolRangeForecaster" / "data" / "m1", REPO / "portfolioBacktest" / "cache"]
BACKUP = Path(os.environ.get("M1_BACKUP", Path.home() / "m1_cache_backup_2026-08-20"))
STEM = {"nq": "nq"}  # forward file stem -> cache stem (same today)
COLS = ["open", "high", "low", "close", "volume"]


def utc_index(df: pd.DataFrame) -> pd.DataFrame:
    idx = df.index if isinstance(df.index, pd.DatetimeIndex) else pd.DatetimeIndex(pd.to_datetime(df.pop("datetime")))
    df.index = (idx.tz_localize("UTC") if idx.tz is None else idx.tz_convert("UTC")).rename("datetime")
    return df


def extend(cache: Path, fwd_file: Path) -> dict:
    stem = STEM.get(fwd_file.stem.replace("_m1", ""), fwd_file.stem.replace("_m1", ""))
    target = cache / f"{stem}_m1.parquet"
    if not target.exists():
        return {"status": "no cache file"}
    old = utc_index(pd.read_parquet(target))
    new = utc_index(pd.read_parquet(fwd_file))[COLS].astype(old[COLS].dtypes.to_dict())
    last = old.index.max()
    ov = old[COLS[:4]].join(new[COLS[:4]], rsuffix="_n", how="inner")
    if len(ov):
        rel = max(float(((ov[c] - ov[c + "_n"]).abs() / ov[c].abs()).max()) for c in COLS[:4])
        if rel > 1e-6:
            return {"status": "SEAM FAILED", "overlap": int(len(ov)), "max_rel_diff": rel}
    else:
        rel = None
    add = new[new.index > last]
    if add.empty:
        return {"status": "up to date", "last": str(last)}
    bdir = BACKUP / cache.relative_to(REPO)
    bdir.mkdir(parents=True, exist_ok=True)
    if not (bdir / target.name).exists():
        shutil.copy2(target, bdir / target.name)
    out = pd.concat([old[COLS], add[COLS]])
    out = out[~out.index.duplicated(keep="first")].sort_index()
    tmp = target.with_suffix(".parquet.tmp")
    out.to_parquet(tmp)
    os.replace(tmp, target)
    return {"status": "extended", "from": str(last), "to": str(out.index.max()), "bars_added": int(len(add)),
            "seam_overlap": int(len(ov)), "seam_max_rel_diff": rel}


def main():
    files = sorted(FWD.glob("*_m1.parquet"))
    fetched = json.loads((FWD / "manifest.json").read_text()).get("fetched_utc") if (FWD / "manifest.json").exists() else None
    for cache in CACHES:
        log = {"run_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"), "forward_fetched_utc": fetched,
               "backup": str(BACKUP / cache.relative_to(REPO)), "files": {}}
        for f in files:
            r = extend(cache, f)
            log["files"][f.stem] = r
            print(f"{cache.relative_to(REPO)}  {f.stem:14s} {r}")
        p = cache / "_extended.json"
        hist = json.loads(p.read_text()) if p.exists() else []
        hist.append(log)
        p.write_text(json.dumps(hist, indent=1))


if __name__ == "__main__":
    main()
