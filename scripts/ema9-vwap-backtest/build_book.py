"""Build the trade book behind ema9-vwap-backtest.html.

ONE source of trades for the page, from the same rule code the banked studies ran
(scripts/ema9-vwap-cross-3m/{engine,core,study}.py), so a number on the page is a number
a study scored. Nothing here re-decides anything: it replays two arms over the stores and
writes every trade with its prices, times and costs.

  Arm "rule"  the clip's own rule: EMA9 x session-VWAP cross in, candle closes back
              through the EMA9 out, flat at the cash close.  Scored: ema9-vwap-cross-3m-oot
              (NULL, powered) on the four US indices to 2026-07-24.
  Arm "hold20" the same entries held exactly 20 bars (60 minutes) - the decomposition cell.
              Scored: ema9-vwap-20bar (Q1 UNDERPOWERED, Q2 powered NULL) on DE30 + UK100.

Both arms: 3-minute bars of each market's OWN cash session, real volume-weighted VWAP of
OHLC4, honest fills (entry and exit at the NEXT bar's open, never the signal bar's close),
per-instrument round-trip costs. Full available history, not clipped to a scored window -
the page marks which span each study actually scored.

    python scripts/ema9-vwap-backtest/build_book.py

Below-normal priority (root CLAUDE.md).
"""
from __future__ import annotations

import argparse, gzip, json, subprocess, sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(getattr(psutil, "BELOW_NORMAL_PRIORITY_CLASS", 10))
except Exception:
    pass

HERE = Path(__file__).resolve().parent
FAMILY = HERE.parent / "ema9-vwap-cross-3m"
sys.path.insert(0, str(FAMILY))
import engine as E          # noqa: E402
import core as K            # noqa: E402
import study as S           # noqa: E402

HOLD = 20
# round trip in bp per instrument, from scripts/market-stats/playbook.py COST_EST_PCT
COST = {"NQ": 0.68, "SPX500": 0.80, "DOW": 0.60, "RUT": 1.30, "DE30": 0.70, "UK100": 1.20}
MARKETS = {
    "NQ":     ("nq",      "US", "Nasdaq 100"),
    "SPX500": ("spx500",  "US", "S&P 500"),
    "DOW":    ("us30",    "US", "Dow 30"),
    "RUT":    ("us2000",  "US", "Russell 2000"),
    "DE30":   ("de30",    "DE", "DAX 40"),
    "UK100":  ("uk100",   "UK", "FTSE 100"),
}
# what each banked study actually scored, so the page can mark it rather than imply it
SCORED = {
    "rule":   {"study": "ema9-vwap-cross-3m-oot", "verdict": "NULL, powered",
               "markets": ["NQ", "SPX500", "DOW", "RUT"], "from": "2016-01-04", "to": "2026-07-24",
               "headline": "net -0.646 bp/trade [-1.023, -0.253], gross +0.034, n 25,732, gate 0/7"},
    "hold20": {"study": "ema9-vwap-20bar", "verdict": "Q1 UNDERPOWERED, Q2 NULL (powered)",
               "markets": ["DE30", "UK100"], "from": "2016-01-04", "to": "2026-12-11",
               "headline": "gross +0.075 bp [-0.242, +0.392], net -0.872 [-1.190, -0.556], n 18,401, Q1 gate 2/7"},
}


def parse():
    a = argparse.ArgumentParser()
    a.add_argument("--root", default="portfolioBacktest/cache")
    a.add_argument("--out", default="analysis/output/ema9-vwap-backtest")
    return a.parse_args()


def minute_of(session: str, slot: int) -> str:
    """Local clock time of a slot's OPEN, from the session table the bars were built on."""
    spec = E.SESSIONS[session]
    m = spec["start"] + slot * 3
    return f"{m // 60:02d}:{m % 60:02d}"


def vwap_and_ema(s):
    o, h, l, c, vol = s["o"], s["h"], s["l"], s["c"], s.get("v")
    if vol is None or not np.isfinite(vol).all():
        raise ValueError("the volume VWAP needs a complete volume column")
    pos = vol[vol > 0]
    w = np.where(vol > 0, vol, np.median(pos) if pos.size else 1.0)
    return K.ema9(c), K.vwap_ohlc4(o, h, l, c, w)


def arm_rule(name, sess, session):
    """The clip's rule, trade by trade, with prices and times."""
    rows = []
    for s in sess:
        o, h, l, c = s["o"], s["h"], s["l"], s["c"]
        e, v = vwap_and_ema(s)
        sides, px0, px1, i0, i1 = K.simulate(o, h, l, c, e, v, fill="honest", exit_rule="close", warmup=9)
        if len(sides) == 0:
            continue
        g = K.trade_bp(sides, px0, px1)
        for k in range(len(sides)):
            rows.append((name, str(s["date"].date()), int(i0[k]), int(i1[k]), float(sides[k]),
                         float(px0[k]), float(px1[k]), float(g[k])))
    return rows


def arm_hold20(name, sess, session):
    """The same entries, held exactly 20 bars. Mirrors scripts/ema9-vwap-20bar/run.py crosses()."""
    rows = []
    for s in sess:
        o, c = s["o"], s["c"]
        e, v = vwap_and_ema(s)
        diff = np.sign(e - v)
        diff[~np.isfinite(diff)] = 0.0
        n = len(c)
        for t in range(9, n - 1):
            if diff[t] == 0 or diff[t] == diff[t - 1]:
                continue
            side = float(diff[t])
            px0 = float(o[t + 1])                 # honest fill: the NEXT bar's open
            j = min(n - 1, t + HOLD)
            px1 = float(c[j])
            g = side * float(np.log(px1 / px0)) * 1e4
            rows.append((name, str(s["date"].date()), t, j, side, px0, px1, g))
    return rows


def main():
    A = parse()
    out = Path(A.out)
    out.mkdir(parents=True, exist_ok=True)
    try:
        sha = subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    except Exception:
        sha = ""

    book = {
        "built_at": pd.Timestamp.now("UTC").isoformat(),
        "built_by": "scripts/ema9-vwap-backtest/build_book.py",
        "commit": sha,
        "hold_bars": HOLD,
        "cost_bp": COST,
        "scored": SCORED,
        "markets": {},
        "arms": {},
    }

    data, sessions_used = {}, {}
    for name, (pair, session, label) in MARKETS.items():
        m1 = E.load_m1_root(pair, A.root)
        bars = E.rth_3m_bars(m1, session=session)
        spec = E.SESSIONS[session]
        vol_ok = "volume" in bars.columns and bool(np.isfinite(bars["volume"].to_numpy(float)).all())
        if not vol_ok:
            raise SystemExit(f"STOP: {name} has no complete volume column under {A.root}")
        book["markets"][name] = dict(
            label=label, pair=pair, session=session, tz=spec["tz"],
            hours=f"{spec['start'] // 60:02d}:{spec['start'] % 60:02d}-{spec['end'] // 60:02d}:{spec['end'] % 60:02d}",
            sessions=int(bars.session.nunique()), first=str(bars.session.min()), last=str(bars.session.max()),
            bars_per_session=int(bars.groupby("session").size().median()),
            cost_bp_round_trip=COST[name],
        )
        data[name] = S.sessions_from_bars(bars)
        sessions_used[name] = session
        print(f"{name:7s} {bars.session.nunique():5d} sessions  {bars.session.min()} -> {bars.session.max()}"
              f"  {int(bars.groupby('session').size().median())} bars/session", flush=True)

    for arm, fn in (("rule", arm_rule), ("hold20", arm_hold20)):
        rows = []
        for name in MARKETS:
            r = fn(name, data[name], sessions_used[name])
            rows += r
            print(f"  {arm:7s} {name:7s} {len(r):6d} trades", flush=True)
        tr = pd.DataFrame(rows, columns=["inst", "date", "i0", "i1", "side", "px0", "px1", "gross_bp"])
        tr["cost_bp"] = tr["inst"].map(COST).astype(float)
        tr["net_bp"] = tr["gross_bp"] - tr["cost_bp"]
        tr["bars"] = tr["i1"] - tr["i0"]
        tr["entry"] = [minute_of(sessions_used[i], k) for i, k in zip(tr["inst"], tr["i0"] + 1)]
        tr["exit"] = [minute_of(sessions_used[i], k) for i, k in zip(tr["inst"], tr["i1"])]
        tr = tr.sort_values(["date", "inst", "i0"], kind="stable").reset_index(drop=True)

        # the page payload: parallel arrays, dates as an index into one date table
        dates = sorted(tr["date"].unique())
        di = {d: k for k, d in enumerate(dates)}
        insts = list(MARKETS)
        ii = {m: k for k, m in enumerate(insts)}
        book["arms"][arm] = {
            "label": ("the clip's rule: cross in, close back through the EMA9 out"
                      if arm == "rule" else "the same entries, held exactly 20 bars (60 minutes)"),
            "n": int(len(tr)),
            "dates": dates,
            "insts": insts,
            "t": {
                "d": [int(di[d]) for d in tr["date"]],
                "i": [int(ii[m]) for m in tr["inst"]],
                "s": [int(x) for x in tr["side"]],
                "e": list(tr["entry"]),
                "x": list(tr["exit"]),
                "b": [int(x) for x in tr["bars"]],
                "p0": [round(float(x), 2) for x in tr["px0"]],
                "p1": [round(float(x), 2) for x in tr["px1"]],
                "g": [round(float(x), 3) for x in tr["gross_bp"]],
            },
        }
        # the full ledger on disk, for anyone who wants it outside the page
        csv = tr[["inst", "date", "entry", "exit", "side", "bars", "px0", "px1", "gross_bp", "cost_bp", "net_bp"]]
        with gzip.open(out / f"trades_{arm}.csv.gz", "wt", newline="") as fh:
            csv.to_csv(fh, index=False, float_format="%.4f")
        print(f"  {arm}: {len(tr)} trades, gross {tr.gross_bp.mean():+.3f} bp, net {tr.net_bp.mean():+.3f} bp", flush=True)

    p = out / "book.json"
    p.write_text(json.dumps(book, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {p} ({p.stat().st_size / 1e6:.2f} MB)")


if __name__ == "__main__":
    main()
