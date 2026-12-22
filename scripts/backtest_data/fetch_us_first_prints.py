"""US macro first prints from ALFRED: each month's (or quarter's) value as it was FIRST published, with its release date.

Why: the macro pillars (growth, inflation, labour, demand) in /api/core/fundamental-core are built on today's revised
numbers, so they cannot be backtested honestly. A backtest may only use a value on days after its first release, and
only the value that was released then. This file is that history for the US (the other G10 come from the OECD,
scripts/backtest_data/fetch_oecd_first_prints.py).

Run:  railway run python scripts/backtest_data/fetch_us_first_prints.py [SERIES ...]
      (FRED_KEY stays in Railway's store; it is never printed)
Out:  data/pit_macro/us/<ID>.csv   date, value, released, prev_same_release
        value = first print; released = its ALFRED realtime_start (the release day; usable from the NEXT session if the
        release came after the session open); prev_same_release = the previous period as revised in that same release,
        so value - prev_same_release is the change the market saw that day, immune to rebasing
      data/pit_macro/us/manifest.json
Reads every vintage row (output_type=1) in 5-year real-time windows, paged.
"""
import csv, json, os, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "data" / "pit_macro" / "us"
OUT.mkdir(parents=True, exist_ok=True)

# id: (pillar, label). Pillars as in js/macroScorecardEngine.js; external = the trade balance.
SERIES = {
    "GDPC1":          ("growth",    "Real GDP (quarterly, chained $)"),
    "INDPRO":         ("growth",    "Industrial production index"),
    "PAYEMS":         ("labour",    "Nonfarm payrolls (thousands)"),
    "UNRATE":         ("labour",    "Unemployment rate"),
    "CES0500000003":  ("labour",    "Average hourly earnings, private"),
    "ICSA":           ("labour",    "Initial jobless claims (weekly)"),
    "CPIAUCSL":       ("inflation", "CPI, all items (SA index)"),
    "CPILFESL":       ("inflation", "Core CPI (SA index)"),
    "PCEPILFE":       ("inflation", "Core PCE price index"),
    "RSAFS":          ("demand",    "Retail and food services sales"),
    "UMCSENT":        ("demand",    "Michigan consumer sentiment"),
    "BOPGSTB":        ("external",  "Trade balance, goods and services"),
}

KEY = os.environ.get("FRED_KEY")
if not KEY:
    sys.exit("FRED_KEY not set: run through `railway run`")

def call(params):
    q = urllib.parse.urlencode({**params, "api_key": KEY, "file_type": "json"})
    url = f"https://api.stlouisfed.org/fred/series/observations?{q}"
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                return json.load(r)["observations"]
        except urllib.error.HTTPError as e:
            body = e.read().decode(errors="replace")[:300].replace(KEY, "<key>")
            if e.code == 429 or e.code >= 500:
                time.sleep(5 * (attempt + 1)); continue
            raise RuntimeError(f"HTTP {e.code}: {body}")
        except urllib.error.URLError as e:
            time.sleep(5 * (attempt + 1)); last = e
    raise RuntimeError("FRED unreachable after 4 tries")

def all_vintages(sid):
    """Every (date, value, realtime_start, realtime_end) row ALFRED holds, in 5-year real-time windows (its 2,000-vintage
    cap per call), paged. A row valid before a window starts comes back clipped to the window start; taking the minimum
    realtime_start per date undoes that."""
    today = datetime.now(timezone.utc).date().isoformat()
    rows, this_year = [], datetime.now(timezone.utc).year
    for y in range(1925, this_year + 1, 5):
        offset = 0
        end = min(f"{y + 4}-12-31", today)
        while True:
            try:
                obs = call({"series_id": sid, "output_type": 1, "limit": 100000, "offset": offset,
                            "realtime_start": f"{y}-01-01", "realtime_end": end})
            except RuntimeError as e:
                if "does not exist in ALFRED" in str(e):   # no vintages in this window (before the series' record starts)
                    break
                raise
            for o in obs:
                if o.get("value") not in (None, ".", ""):
                    rows.append((o["date"], float(o["value"]), o["realtime_start"], o["realtime_end"]))
            time.sleep(0.6)
            if len(obs) < 100000:
                break
            offset += 100000
    return rows

def first_prints(sid):
    """Per period: its first print, the date of that release, and the PREVIOUS period's value as published in that same
    release. Index series are rebased now and then (INDPRO 1985: 165 -> 125), so a change must be taken inside one
    release, never between two first prints."""
    rows = all_vintages(sid)
    first, by_date = {}, {}
    for d, v, rs, re in rows:
        by_date.setdefault(d, []).append((rs, re, v))
        if d not in first or rs < first[d][1]:
            first[d] = (v, rs)
    dates = sorted(first)
    out = []
    for i, d in enumerate(dates):
        v, rs = first[d]
        prev = None
        if i:
            for prs, pre, pv in by_date[dates[i - 1]]:
                if prs <= rs <= pre:
                    prev = pv; break
        out.append((d, v, rs, prev))
    return out

def main():
    ids = sys.argv[1:] or list(SERIES)
    man = {"built": datetime.now(timezone.utc).isoformat(timespec="seconds"), "source": "ALFRED output_type=4", "series": {}}
    mp = OUT / "manifest.json"
    if mp.exists():
        man["series"] = json.loads(mp.read_text()).get("series", {})
    for sid in ids:
        try:
            rows = first_prints(sid)
        except Exception as e:
            print(f"{sid}: FAILED {e}"); continue
        with open(OUT / f"{sid}.csv", "w", newline="") as f:
            w = csv.writer(f); w.writerow(["date", "value", "released", "prev_same_release"]); w.writerows(rows)
        # ALFRED's vintage record starts in the 1990s for most series; earlier dates carry a realtime_start long after the
        # period (the date ALFRED began). Count the rows whose release lag looks real (< 120 days) so the usable start is plain.
        real = [r for r in rows if (datetime.fromisoformat(r[2]) - datetime.fromisoformat(r[0])).days < 120]
        pillar, label = SERIES.get(sid, ("?", sid))
        man["series"][sid] = {"pillar": pillar, "label": label, "rows": len(rows), "first": rows[0][0] if rows else None,
                              "last": rows[-1][0] if rows else None, "pitFrom": real[0][0] if real else None, "pitRows": len(real)}
        print(f"{sid}: {len(rows)} rows {man['series'][sid]['first']}..{man['series'][sid]['last']}, point-in-time from {man['series'][sid]['pitFrom']}")
        time.sleep(0.6)
    mp.write_text(json.dumps(man, indent=1))

if __name__ == "__main__":
    main()
