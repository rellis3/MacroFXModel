"""release-home-moves, addition of 2026-12-30: the Fed minutes, which carry no figure and so were never in the release book.

    python scripts/release-book/home_moves_minutes.py

Same units and the same fields as home_moves.json (EXPLORATORY, descriptive: nothing tested). EUR/USD, from the last mid close before 14:00 New York to 30 minutes later and to
21:00 London, on every FOMC Meeting Minutes in the ForexFactory archive that the bid/ask minute cache covers (from 2016-10), to the release book's own end (2025-04-07).
Ordinary days: the same New York clock time on the 20 calendar days before each release, weekdays, no Fed minutes or Fed decision that day.
Run it after home_moves.py: it adds or replaces its one series and leaves the others as they are.
"""
from __future__ import annotations

import csv
import json
from pathlib import Path

import numpy as np
import pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/release-book/home_moves.json"
NY, LON, END = "America/New_York", "Europe/London", "2025-04-07"


def wilson(k: int, n: int) -> list[float]:
    z, p = 1.959964, k / n
    d = 1 + z * z / n
    c, h = (p + z * z / (2 * n)) / d, z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(float(c - h), 2), round(float(c + h), 2)]


def main() -> None:
    raw = (ROOT / "data/m1_bidask_bin/eurusd.bin").read_bytes()
    n = int(np.frombuffer(raw, np.int32, 1)[0])
    t = np.frombuffer(raw, np.int32, n, 4).astype(np.int64)
    c = np.frombuffer(raw, np.float64, 12 * n, 4 + 4 * n).reshape(12, n)[3]

    def px(ts: int) -> float:
        i = int(np.searchsorted(t, ts, "left")) - 1
        return float(c[i]) if i >= 0 and ts - t[i] <= 300 else np.nan

    def moves(x: pd.Timestamp) -> tuple[float, float]:
        a, end = int(x.timestamp()), int((x.tz_convert(LON).normalize() + pd.Timedelta(hours=21)).timestamp())
        p = px(a)
        return np.log(px(a + 1800) / p) * 1e4, (np.log(px(end) / p) * 1e4 if end > a + 1800 else np.nan)

    ev: dict = {"FOMC Meeting Minutes": set(), "Federal Funds Rate": set()}
    with open(ROOT / "data/calendar/ff_calendar_2007_2025.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["Currency"] == "USD" and r["Event"] in ev and "2016" <= r["DateTime"][:10] <= END:
                ev[r["Event"]].add(pd.Timestamp(r["DateTime"]).tz_convert(NY))
    fed = {x.date() for v in ev.values() for x in v}
    keep, m, o = [], [], []
    for x in sorted(ev["FOMC Meeting Minutes"]):
        v = moves(x)
        if not np.isfinite(v[0]):
            continue
        keep.append(x)
        m.append(v)
        for k in range(1, 21):
            d = (x.tz_localize(None) - pd.Timedelta(days=k)).tz_localize(NY)
            if d.dayofweek < 5 and d.date() not in fed:
                o.append(moves(d))
    m, o = np.array(m), np.abs(np.array(o))

    def side(v: np.ndarray) -> dict:
        v = v[np.isfinite(v)]
        q, up, moved = np.percentile(np.abs(v), [25, 50, 75]), int((v < 0).sum()), int((v != 0).sum())
        return {"n": len(v), "med": round(float(q[1]), 1), "lo": round(float(q[0]), 1), "hi": round(float(q[2]), 1), "rose": up, "of": moved, "ci": wilson(up, moved)}

    none = {"n": 0, "m30": None, "close": None}
    row = {"country": "US", "event": "FOMC Meeting Minutes", "pair": "EURUSD", "ccy": "USD", "n": len(keep), "first": str(keep[0].date()), "last": str(keep[-1].date()),
           "ord30": round(float(np.nanmedian(o[:, 0])), 1), "ordClose": round(float(np.nanmedian(o[:, 1])), 1),
           "all": {"n": len(keep), "m30": side(m[:, 0]), "close": side(m[:, 1])}, "above": none, "inline": none, "below": none, "noForecast": len(keep), "with": []}
    doc = json.loads(OUT.read_text(encoding="utf-8"))
    s = [x for x in doc["series"] if (x["country"], x["event"]) != ("US", row["event"])] + [row]
    doc["series"] = sorted(s, key=lambda x: (x["country"], x["event"]))
    OUT.write_text("{" + ",\n".join(f'"{k}": ' + (json.dumps(v) if k != "series" else "[\n" + ",\n".join(json.dumps(q, separators=(",", ":")) for q in v) + "\n]") for k, v in doc.items()) + "}\n", encoding="utf-8", newline="\n")
    print(json.dumps(row))


if __name__ == "__main__":
    main()
