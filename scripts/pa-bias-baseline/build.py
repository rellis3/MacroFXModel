"""Build the pa-bias-baseline decision panel for every instrument -> analysis/output/pa-bias-baseline/panel.parquet
(gitignored; rebuild in ~4 minutes). Run: python scripts/pa-bias-baseline/build.py"""
import pandas as pd
import pabias as pb

OUT = pb.REPO / "analysis" / "output" / "pa-bias-baseline"

if __name__ == "__main__":
    pb.below_normal()
    OUT.mkdir(parents=True, exist_ok=True)
    parts = []
    for k in pb.INSTRUMENTS:
        P = pb.build_panel(k)
        print(f"{k:8s} {len(P):5d} rows {P.date.min().date()} -> {P.date.max().date()} labelled5={P.fz5.notna().sum()}", flush=True)
        parts.append(P)
    pd.concat(parts, ignore_index=True).to_parquet(OUT / "panel.parquet")
