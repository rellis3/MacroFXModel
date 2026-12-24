"""OANDA CFD 1-minute cache -> 5-minute bars for live_check.mjs (UTC, to 2026-08-21), as flat float64 rows t,o,h,l,c,v."""
import pandas as pd
for k, f in (("GOLD", "gold"), ("NQ", "nq"), ("EURUSD", "eurusd")):
    d = pd.read_parquet(f"portfolioBacktest/cache/{f}_m1.parquet")
    d = d[d.index < "2026-08-22"]
    b = d.resample("5min").agg({"open": "first", "high": "max", "low": "min", "close": "last", "volume": "sum"}).dropna()
    b.insert(0, "t", b.index.as_unit("s").asi8)
    b.to_numpy("float64").tofile(f"analysis/output/vwap-return-clock/live_{k}.bin")
    print(k, len(b), b.index[0], b.index[-1])
