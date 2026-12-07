"""§34: fetch Nasdaq's economic calendar for the overlap window (default 2026-01-01..2026-07-02) into the surface folder,
so it can be compared minute-by-minute with calendar_events.csv. Read-only on the repo calendars; free, keyless API."""
import csv, datetime as dt, sys, time
from pathlib import Path
import requests
REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "scripts" / "calendar"))
import fetch_nasdaq_calendar as fn  # noqa: E402
OUT = REPO / "analysis/output/vol-term-structure-surface/feeds/nasdaq_overlap_2026H1.csv"
a = dt.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else dt.date(2026, 1, 1)
b = dt.date.fromisoformat(sys.argv[2]) if len(sys.argv) > 2 else dt.date(2026, 7, 2)
s = requests.Session(); s.headers.update({"User-Agent": "Mozilla/5.0", "Accept": "application/json"})
rows, d, today = [], a, dt.date.today()
while d <= b:
    rows += fn.rows_for(d, fn.fetch_day(d, s), today); d += dt.timedelta(days=1); time.sleep(0.4)
with OUT.open("w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
print(len(rows), "rows ->", OUT)
