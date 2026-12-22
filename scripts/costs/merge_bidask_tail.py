"""Append a freshly fetched bid/ask tail to the 10-year bid/ask M1 history, in place.

    railway run python scripts/fetch_m1_oanda.py <keys> --price BAM --no-upload --years 0.2 --out data/m1_bidask_tail
    python scripts/costs/merge_bidask_tail.py            (then scripts/costs/check_bidask.py, then upload_bidask_r2.py)

For each data/m1_bidask_tail/<key>_m1.parquet with a matching data/m1_bidask/<key>_m1.parquet: concat, de-duplicate on
`time` (the tail wins a shared minute: it is the later read of the same bar), sort, and write through a temp file so a
crash never leaves a half-written history. Columns must match exactly, in order (bid/ask AFTER `time`, the loader reads
the timestamp from the last column) - a mismatch is reported and that key is skipped.
"""
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
HIST, TAIL = ROOT / "data" / "m1_bidask", ROOT / "data" / "m1_bidask_tail"

def main():
    for t in sorted(TAIL.glob("*_m1.parquet")):
        h = HIST / t.name
        if not h.exists():
            print(f"{t.name}: no history file, skipped"); continue
        a, b = pd.read_parquet(h), pd.read_parquet(t)
        if list(a.columns) != list(b.columns):
            print(f"{t.name}: columns differ, skipped ({list(a.columns)} vs {list(b.columns)})"); continue
        last = a["time"].max()
        m = pd.concat([a, b], ignore_index=True).drop_duplicates("time", keep="last").sort_values("time").reset_index(drop=True)
        tmp = h.with_suffix(".tmp.parquet")
        m.to_parquet(tmp, index=False)
        tmp.replace(h)
        print(f"{t.name}: {len(a)} + {len(b)} -> {len(m)} rows; was to {last}, now to {m['time'].max()}"
              + ("" if b["time"].min() <= last else f"  GAP: tail starts {b['time'].min()}"))

if __name__ == "__main__":
    main()
