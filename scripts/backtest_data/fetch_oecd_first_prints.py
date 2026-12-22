"""G10 macro first prints from the OECD revisions database (OECD.SDD.STES, DSD_STES_REVISIONS@DF_STES_REVISIONS).

Why: the macro pillars in /api/core/fundamental-core are built on today's revised numbers, so they cannot be backtested
honestly. The OECD keeps every monthly edition of its Main Economic Indicators since February 1999; the first edition a
period appears in is its first print as the OECD carried it. The US comes from ALFRED (fetch_us_first_prints.py), which
has true release dates; USA is pulled here too, as a cross-check of the edition lag.

Run:  python scripts/backtest_data/fetch_oecd_first_prints.py [AREA ...]      (no key; public SDMX API)
      python scripts/backtest_data/fetch_oecd_first_prints.py --stitch   (rebuild EA.csv only)
Out:  data/pit_macro/oecd/<AREA>.csv   (EA.csv = the euro area stitched from EA11/EA18/EA19/EA20, true first prints only)
        area, freq, measure, unit, activity, period, value, edition, known_by, prev_same_edition
        edition  = first MEI edition (YYYYMM) carrying the period
        known_by = the first day of the month AFTER that edition. Conservative on purpose: the national release came
                   before the edition, but the edition gives no day, so a backtest may use the value from known_by on.
                   Where our own calendar holds the release day, that is the sharper date; this is the safe floor.
        prev_same_edition = the previous period's value in that same edition, so a change is taken inside one
                   edition and is immune to rebasing and later revisions
        real_first = 1 when the edition came within 6 months of the period's end. Periods older than the first
                   edition (Feb 1999) all appear in it already revised: real_first = 0, not usable as first prints
      data/pit_macro/oecd/manifest.json
Measures: CP consumer prices, UNEMP unemployment rate, EMP employment, H_EARN hourly earnings, PRVM production volume
(BTE industry, C manufacturing), TOVM retail volume, B1GQ_Q real GDP, CA current account. Not every area carries every
measure in every edition (e.g. CHE CPI): the manifest lists what came back.
"""
import csv, io, json, sys, time, urllib.error, urllib.request
from datetime import datetime, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "data" / "pit_macro" / "oecd"
OUT.mkdir(parents=True, exist_ok=True)
BASE = "https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_STES_REVISIONS@DF_STES_REVISIONS,"
MEASURES = "CP+UNEMP+EMP+H_EARN+PRVM+TOVM+B1GQ_Q+CA"
# Germany on its own (the Asset Bias board's DE40 home); the euro area under each code it has carried
AREAS = ["DEU", "EA11", "EA18", "EA19", "EA20", "GBR", "JPN", "CAN", "CHE", "AUS", "NZL", "USA"]
EA_CODES = ["EA11", "EA18", "EA19", "EA20"]     # the aggregate's code as members joined (EA12-EA17, EA, EMU: not in this dataset)
START = "1998-01"

def fetch(area):
    url = f"{BASE}/{area}.M+Q.{MEASURES}...?startPeriod={START}&dimensionAtObservation=AllDimensions"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "application/vnd.sdmx.data+csv;version=2.0.0"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                return r.read().decode("utf-8-sig")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return ""                        # area not in this dataset
            if e.code in (429, 500, 502, 503, 504):
                time.sleep(30 * (attempt + 1)); continue
            raise RuntimeError(f"HTTP {e.code}")
        except urllib.error.URLError:
            time.sleep(30 * (attempt + 1))
    raise RuntimeError("OECD unreachable after 5 tries")

def next_month_first(ed):
    y, m = int(ed[:4]), int(ed[4:6])
    y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return f"{y:04d}-{m:02d}-01"

def lag_months(period, ed):
    """Months from the end of the period to its first edition. Periods older than the first edition (199902) all appear
    there first, already revised: a long lag marks those, and they are not first prints."""
    y = int(period[:4])
    m = (int(period[6]) * 3) if "-Q" in period else (int(period[5:7]) if len(period) >= 7 else 12)
    return (int(ed[:4]) - y) * 12 + int(ed[4:6]) - m

def reduce_first(text):
    """{series key: {period: {edition: value}}} -> first-print rows."""
    by = {}
    for r in csv.DictReader(io.StringIO(text)):
        v = r.get("OBS_VALUE")
        if v in (None, ""):
            continue
        k = (r["REF_AREA"], r["FREQ"], r["MEASURE"], r["UNIT_MEASURE"], r["ACTIVITY"])
        by.setdefault(k, {}).setdefault(r["TIME_PERIOD"], {})[r["EDITION"]] = float(v)
    rows = []
    for k, periods in by.items():
        ps = sorted(periods)
        for i, p in enumerate(ps):
            ed = min(periods[p])
            prev = periods[ps[i - 1]].get(ed) if i else None
            rows.append((*k, p, periods[p][ed], ed, next_month_first(ed), prev, int(lag_months(p, ed) <= 6)))
    rows.sort()
    return rows

def stitch_ea():
    """One euro-area file: per period, the true first print (real_first = 1) from whichever aggregate carried it first."""
    best = {}
    for code in EA_CODES:
        f = OUT / f"{code}.csv"
        if not f.exists():
            continue
        for r in csv.DictReader(open(f, newline="")):
            if r["real_first"] != "1":
                continue
            k = (r["freq"], r["measure"], r["unit"], r["activity"], r["period"])
            if k not in best or r["edition"] < best[k]["edition"]:
                best[k] = {**r, "area": "EA", "source_area": code}
    rows = [best[k] for k in sorted(best)]
    if rows:
        with open(OUT / "EA.csv", "w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    print(f"EA stitched: {len(rows)} first prints from {', '.join(EA_CODES)}")

def main():
    if sys.argv[1:] == ["--stitch"]:
        stitch_ea(); return
    areas = sys.argv[1:] or AREAS
    mp = OUT / "manifest.json"
    man = json.loads(mp.read_text()) if mp.exists() else {"series": {}}
    man.update({"built": datetime.now(timezone.utc).isoformat(timespec="seconds"), "source": "OECD DSD_STES_REVISIONS", "startPeriod": START,
                "known_by": "first day of the month after the first edition carrying the period (conservative floor)"})
    for a in areas:
        try:
            text = fetch(a)
        except Exception as e:
            print(f"{a}: FAILED {e}"); continue
        rows = reduce_first(text) if text else []
        if not rows:
            print(f"{a}: nothing"); continue
        with open(OUT / f"{a}.csv", "w", newline="") as f:
            w = csv.writer(f)
            w.writerow(["area", "freq", "measure", "unit", "activity", "period", "value", "edition", "known_by", "prev_same_edition", "real_first"])
            w.writerows(rows)
        summary = {}
        for r in rows:
            key = f"{r[1]}.{r[2]}.{r[3]}.{r[4]}"
            s = summary.setdefault(key, {"rows": 0, "realFirst": 0, "realFrom": None, "lastPeriod": r[5]})
            s["rows"] += 1; s["lastPeriod"] = max(s["lastPeriod"], r[5])
            if r[10]:
                s["realFirst"] += 1; s["realFrom"] = min(s["realFrom"] or r[5], r[5])
        man["series"][a] = summary
        print(f"{a}: {len(rows)} first prints; " + ", ".join(f"{k} {v['realFirst']} real from {v['realFrom']}" for k, v in sorted(summary.items())))
        time.sleep(6)
    mp.write_text(json.dumps(man, indent=1))
    stitch_ea()

if __name__ == "__main__":
    main()
