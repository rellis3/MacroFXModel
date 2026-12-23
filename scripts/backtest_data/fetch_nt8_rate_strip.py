"""US priced rate path history from NinjaTrader: Eurodollar (GE) quarterlies and Fed funds (ZQ) monthlies.

    python scripts/backtest_data/fetch_nt8_rate_strip.py            # needs NT8 open + the bridge AddOn (nt8_bridge/)
    python scripts/backtest_data/fetch_nt8_rate_strip.py --roots ZQ

What NT8 serves (probed 2026-12-23): each contract only for roughly its last 6-9 months, back to 2009; SOFR (SR3/SR1)
resolves but returns no bars at all. So this gives a ~6-month US path, not 12: GE to the Jun-2023 expiry, ZQ to now.
SR3 from 2024-04 is in the IBKR store (analysis/output/stir_1m_deep).

Output (gitignored): data/rates_strip/<ROOT>/<ROOT>_<MM-YY>_1m.parquet (timestamp UTC, open..volume), and
data/rates_strip/daily.parquet: one row per contract per UTC day, the last 1-minute close before 21:00 UTC and the day's
volume. Implied rate = 100 - price. Resumable: a contract with a file is skipped.
"""
import argparse
import datetime as dt
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "nt8_bridge"))
import nt8_backfill as B  # noqa: E402

OUT = ROOT / "data" / "rates_strip"
LEAD_DAYS = 330          # ask from ~11 months before expiry; NT8 returns nothing before it holds the contract
CHUNK = 7

CONTRACTS = {
    "GE": [(y, m) for y in range(2009, 2024) for m in (3, 6, 9, 12) if (y, m) <= (2023, 6)],
    "ZQ": [(y, m) for y in range(2009, 2028) for m in range(1, 13)],
}


def expiry_guess(y, m):
    # GE: 2 London days before the 3rd Wednesday; ZQ: last day of the month. Only used to bound the pull window.
    if m == 12:
        return dt.datetime(y + 1, 1, 1)
    return dt.datetime(y, m + 1, 1)


def pull_contract(root, y, m, today):
    name = f"{root} {m:02d}-{y % 100:02d}"
    path = OUT / root / f"{root}_{m:02d}-{y % 100:02d}_1m.parquet"
    if path.exists():
        return path, "skip"
    end = min(expiry_guess(y, m) + dt.timedelta(days=3), today)
    start = end - dt.timedelta(days=LEAD_DAYS)
    frames, s = [], start
    while s < end:
        e = min(s + dt.timedelta(days=CHUNK), end)
        try:
            df = B.pull(name, s, e)
        except RuntimeError as ex:
            if "unknown instrument" in str(ex):
                return path, "unknown"
            raise
        if len(df):
            frames.append(df)
        s = e
    if not frames:
        return path, "empty"
    df = pd.concat(frames).drop_duplicates("timestamp").sort_values("timestamp")
    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp.parquet")
    df.to_parquet(tmp, index=False)
    tmp.replace(path)
    return path, f"{len(df)} bars {df.timestamp.min().date()}..{df.timestamp.max().date()}"


def build_daily():
    rows = []
    for f in sorted(OUT.glob("*/*_1m.parquet")):
        root, mmyy = f.stem.replace("_1m", "").split("_")
        df = pd.read_parquet(f)
        df["day"] = df.timestamp.dt.tz_convert("UTC").dt.date
        vol = df.groupby("day").volume.sum()
        pre = df[df.timestamp.dt.hour < 21]
        last = pre.groupby("day").tail(1).set_index("day")
        for day, r in last.iterrows():
            rows.append({"root": root, "contract": mmyy, "date": pd.Timestamp(day), "close_bar": r.timestamp,
                         "close": r.close, "implied_rate": round(100 - r.close, 4), "day_volume": int(vol.get(day, 0))})
    d = pd.DataFrame(rows).sort_values(["root", "date", "contract"])
    d.to_parquet(OUT / "daily.parquet", index=False)
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--roots", nargs="+", default=list(CONTRACTS))
    a = ap.parse_args()
    B.keep_awake()
    print(B.call({"op": "ping"}, timeout_ms=10000), flush=True)
    today = dt.datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    for root in a.roots:
        for y, m in CONTRACTS[root]:
            if dt.datetime(y, m, 1) - dt.timedelta(days=LEAD_DAYS) > today:
                continue
            _, status = pull_contract(root, y, m, today)
            print(root, f"{m:02d}-{y % 100:02d}", status, flush=True)
    d = build_daily()
    for root, g in d.groupby("root"):
        print(root, "daily rows", len(g), g.date.min().date(), "..", g.date.max().date(), "contracts", g.contract.nunique())


if __name__ == "__main__":
    main()
