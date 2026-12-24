"""Find short days in the continuous 1-minute futures files and refill them from NinjaTrader.

    python nt8_bridge/nt8_holefill.py --since 2025-12-01            # every root
    python nt8_bridge/nt8_holefill.py --since 2026-12-01 --roots NQ GC 6E
    python nt8_bridge/nt8_holefill.py --since 2026-12-01 --dry-run  # list the short days, pull nothing

Two faults, both found 2026-12-24 (DATA_SPEC #32):
  A. NT8's stored MINUTE file for a day is a stub (NQ/GC/6E 18 Dec 2026: 3 bars; index futures 21-23 Jan 2026: none).
     Asking for the minutes again returns the same stub, but the TICK history has the day. Bars built from those ticks
     equal NT8's own minute bars on every OHLCV value (3 Dec 2026, NQ/GC/6E, ~1,149 minutes each).
  B. A contract's file has no rows for the week or two before a roll, so the stitch is left on the expiring contract
     (metals, bonds, grains). A fresh minute request with merging off returns those days complete.

A day is "short" when the continuous file holds far fewer bars than the median of the 41 days around it. For each one, the
nearest contracts are asked for minutes (B); if the day is still short after a re-stitch, for ticks (A). A contract's
day is replaced only by a pull with at least as many bars. Days that stay short (holidays, thin markets) are remembered
in holefill_checked.json and not asked for again. Read-only on NT8; needs NT8 open and connected, except with --files.
"""
import argparse
import datetime as dt
import json
import sys
import time
from pathlib import Path

import pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)   # CLAUDE.md: the recorder comes first
except Exception:
    pass

sys.path.insert(0, str(Path(__file__).resolve().parent))
import nt8_backfill as nb  # noqa: E402
import nt8_stitch as st  # noqa: E402

CHECKED = st.BASE / "holefill_checked.json"
LOG = st.BASE / "holefill_log.jsonl"
USE_FILES = False      # --files: read NT8's stored files instead of asking the running NT8
COLS = ["timestamp", "open", "high", "low", "close", "volume"]


def bars_from_ticks(t):
    """1-minute bars stamped at the bar CLOSE, as NT8 does: a trade at exactly hh:mm:00.000 opens the next bar."""
    if t.empty:
        return pd.DataFrame(columns=COLS)
    ts = pd.to_datetime(t["timestamp"], utc=True)
    g = t.groupby((ts.dt.floor("min") + pd.Timedelta(minutes=1)).values)
    b = g["price"].agg(open="first", high="max", low="min", close="last")
    b["volume"] = g["volume"].sum()
    b.index = pd.to_datetime(b.index, utc=True)
    return b.rename_axis("timestamp").reset_index()[COLS]


def pull_day(name, d, kind):
    """The contract's bars for CME trade date d (18:00 New York the evening before)."""
    if USE_FILES:
        import nt8_files
        b = nt8_files.pull(name, d - dt.timedelta(days=1), d + dt.timedelta(days=1), tick=kind == "tick")
        return b[st.trade_date(b["timestamp"]).dt.date == d] if len(b) else b
    rep = nb.call({"op": "bars", "instrument": name, "bar_type": kind,
                   "start": f"{d - dt.timedelta(days=1)}T00:00:00Z", "end": f"{d + dt.timedelta(days=1)}T00:00:00Z"})
    if "error" in rep:
        raise RuntimeError(rep["error"])
    cols, rows, pid = rep["columns"], rep["rows"], rep["pull_id"]
    while rep.get("next_cursor") is not None:
        rep = nb.call({"op": "chunk", "pull_id": pid, "cursor": rep["next_cursor"]})
        if "error" in rep:
            raise RuntimeError(rep["error"])
        rows += rep["rows"]
    df = pd.DataFrame(rows, columns=cols)
    if df.empty:
        return pd.DataFrame(columns=COLS)
    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)
    b = bars_from_ticks(df) if kind == "tick" else df[COLS]
    return b[st.trade_date(b["timestamp"]).dt.date == d]


def short_days(root, since, today):
    """{trade date: bars held} for the short weekdays from `since` to yesterday."""
    c = pd.read_parquet(st.OUT / f"{root}_1m_unadj.parquet", columns=["timestamp"])
    c = c[c["timestamp"] >= pd.Timestamp(since - dt.timedelta(days=45), tz="UTC")]
    n = st.trade_date(c["timestamp"]).dt.date.value_counts()
    days = [x.date() for x in pd.bdate_range(since - dt.timedelta(days=40), today - dt.timedelta(days=1))]
    n = n.reindex(days, fill_value=0)
    med = n[n > 0].reindex(days).rolling(41, center=True, min_periods=8).median().ffill().bfill()
    bar = med.map(lambda m: 0.92 if m >= 1300 else 0.7)       # a near-24h market barely varies; thin ones do
    return {d: int(n[d]) for d in days if d >= since and n[d] < bar[d] * med[d]}


def candidates(root, d):
    """The three nearest contracts (by delivery month) that could have been the front on day d."""
    out = []
    for f in sorted((st.CONTRACTS / root).glob(f"{root}_*.parquet"), key=lambda p: st.expiry_key(p.name)):
        y, m = st.expiry_key(f.name)
        first = dt.date(y, m, 1)
        if d - dt.timedelta(days=nb.POST_DAYS) <= first <= d + dt.timedelta(days=150):
            out.append(f)
    return out[:3]


def fill(root, days, kind):
    """Ask each candidate contract for each day; returns the number of bars added."""
    real = dict(st.load(root))                                 # merged copies already dropped: they don't count as "have"
    new = {}
    for d in days:
        nb.keep_awake()
        for f in candidates(root, d):
            name = f.stem.replace("_", " ")
            try:
                b = pull_day(name, d, kind)
            except Exception as ex:                            # noqa: BLE001
                nb.log(f"  {name} {d} {kind}: {str(ex)[:90]}")
                continue
            cur = real.get(f.stem)
            have = int((cur["tdate"].dt.date == d).sum()) if cur is not None else 0
            if len(b) > have:
                new.setdefault(f, {})[d] = b
                with LOG.open("a") as g:
                    g.write(json.dumps({"at": dt.datetime.now().isoformat(timespec="seconds"), "c": name, "day": str(d),
                                        "from": kind, "had": have, "now": len(b)}) + "\n")
    added = 0
    for f, by_day in new.items():
        df = pd.read_parquet(f)
        df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)
        before = len(df)
        if before:
            df = df[~st.trade_date(df["timestamp"]).dt.date.isin(by_day)]
        df = pd.concat([x for x in [df, *by_day.values()] if len(x)])
        df = df.drop_duplicates("timestamp").sort_values("timestamp").reset_index(drop=True)
        tmp = f.with_suffix(".tmp")
        df.to_parquet(tmp, index=False)
        tmp.replace(f)
        added += len(df) - before
    return added


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--roots", nargs="+")
    ap.add_argument("--since", required=True)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--recheck", action="store_true", help="ask again for days already found to have no more data")
    ap.add_argument("--files", action="store_true", help="read NT8's stored files; NT8 can be closed")
    a = ap.parse_args()
    global USE_FILES
    USE_FILES = a.files
    since, today = dt.date.fromisoformat(a.since), dt.date.today()
    roots = a.roots or sorted(p.name.split("_1m_unadj")[0] for p in st.OUT.glob("*_1m_unadj.parquet"))
    checked = json.loads(CHECKED.read_text()) if CHECKED.exists() else {}
    left_all = {}
    for root in roots:
        t0 = time.time()
        known = set() if a.recheck else set(checked.get(root, []))
        todo = {d: n for d, n in short_days(root, since, today).items() if str(d) not in known}
        if not todo:
            continue
        if a.dry_run:
            print(f"{root}: {len(todo)} short: " + ", ".join(f"{d} ({n})" for d, n in todo.items()))
            continue
        for kind in ("1m", "tick"):
            left = [d for d in short_days(root, since, today) if d in todo]
            if left and fill(root, left, kind):
                st.stitch(root)
        left = {d: n for d, n in short_days(root, since, today).items() if d in todo}
        # Only settle a day once it is a few days old: NT8 may still be downloading a recent one.
        checked[root] = sorted(known | {str(d) for d in left if (today - d).days >= 4})
        CHECKED.write_text(json.dumps(checked, indent=1))
        left_all[root] = left
        nb.log(f"{root}: {len(todo)} short days, {len(todo) - len(left)} refilled, {len(left)} still short "
               f"({time.time() - t0:.0f}s) " + ", ".join(f"{d} ({n})" for d, n in list(left.items())[:12]))
    print("VERDICT OK holefill done" if not a.dry_run else "DRY RUN")


if __name__ == "__main__":
    main()
