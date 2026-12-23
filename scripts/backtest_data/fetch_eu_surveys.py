"""EU business and consumer surveys (European Commission, DG ECFIN): the ifo stand-in for Germany, plus the other EU economies.

    python scripts/backtest_data/fetch_eu_surveys.py

Why not ifo: ifo.de answers scripted downloads with a bot-check page (probed 2026-12-23), so its time series cannot be
pulled. The Commission's survey covers the same ground for Germany (industry, services, retail, construction, consumer
confidence, the ESI composite and the employment expectations indicator), monthly from 1985, seasonally adjusted, free.

Output (gitignored), data/pit_macro/eu_surveys/:
  latest.csv        month, known_by, then <CC>.<SECTOR> columns (CC: DE EA EU FR IT ES NL ...; SECTOR: INDU SERV RETA BUIL
                    CONS ESI EEI), from the newest release. known_by = the 1st of the next month (the flash/full survey is
                    published near the end of the reference month, so this is a safe floor).
  first_print.csv   the value each month first printed, for the months covered by the stored vintages
  revisions.json    per series: how far the latest value sits from the first print (median / p90 absolute, in balance points)
Vintages: the Commission keeps each monthly release at .../nace2_ecfin_<YYMM>/main_indicators_sa_nace2.zip, but only from
about 2022 (older ones answer with an HTML page). Before that only the latest vintage exists: seasonal-adjustment updates
move old values a little, which revisions.json measures on the stored years.
"""
import datetime as dt
import io
import json
import sys
import time
import urllib.request
import zipfile
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data" / "pit_macro" / "eu_surveys"
RAW = OUT / "vintages"
URL = "https://ec.europa.eu/economy_finance/db_indicators/surveys/documents/series/nace2_ecfin_{}/main_indicators_sa_nace2.zip"


def get(url):
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "research-data-fetch/1.0"}), timeout=120) as r:
                return r.read()
        except Exception:
            if i == 2:
                raise
            time.sleep(5)


def vintage(code):
    """-> DataFrame (month index, series columns) or None when that release is not stored."""
    f = RAW / f"{code}.zip"
    if not f.exists():
        b = get(URL.format(code))
        if not b.startswith(b"PK"):
            return None
        RAW.mkdir(parents=True, exist_ok=True)
        f.write_bytes(b)
    with zipfile.ZipFile(f) as z:
        name = next(n for n in z.namelist() if n.endswith(".xlsx"))
        v = pd.read_excel(io.BytesIO(z.read(name)), sheet_name="MONTHLY")
    v = v.rename(columns={v.columns[0]: "month"}).drop(columns=[c for c in v.columns if str(c).startswith("Unnamed")], errors="ignore")
    v["month"] = pd.to_datetime(v["month"]).dt.to_period("M")
    return v.set_index("month").apply(pd.to_numeric, errors="coerce")


def main():
    today = dt.date.today()
    codes = []
    y, m = 2021, 1
    while (y, m) <= (today.year, today.month):
        codes.append(f"{y % 100:02d}{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    vint = {}
    for c in codes:
        v = vintage(c)
        if v is not None:
            vint[c] = v
    if not vint:
        sys.exit("no vintages found")
    print(f"vintages stored: {len(vint)} ({min(vint)} .. {max(vint)})")
    latest = vint[max(vint)]
    OUT.mkdir(parents=True, exist_ok=True)
    lt = latest.copy()
    lt.insert(0, "known_by", [(p + 1).start_time.date() for p in lt.index])
    lt.index = lt.index.astype(str)
    lt.to_csv(OUT / "latest.csv", index_label="month")
    print(f"latest: {lt.shape[0]} months {lt.index[0]} .. {lt.index[-1]}, {lt.shape[1] - 1} series")

    # first print: for each month, its value in the earliest vintage that holds it
    fp = {}
    for c in sorted(vint):
        v = vint[c]
        for p in v.index:
            if p not in fp and v.loc[p].notna().any():
                fp[p] = (c, v.loc[p])
    first_months = [p for p in sorted(fp) if fp[p][0] != min(vint)]      # months already in the first vintage are not first prints
    rows = []
    for p in first_months:
        c, s = fp[p]
        rows.append({"month": str(p), "vintage": c, **s.to_dict()})
    first = pd.DataFrame(rows).set_index("month")
    first.to_csv(OUT / "first_print.csv")
    rev = {}
    for col in [c for c in first.columns if c != "vintage"]:
        a = first[col]
        b = latest[col].reindex(pd.PeriodIndex(first.index, freq="M")).values
        d = (pd.Series(b, index=first.index) - a).abs().dropna()
        if len(d):
            rev[col] = {"n": int(len(d)), "median_abs": round(float(d.median()), 2), "p90_abs": round(float(d.quantile(0.9)), 2),
                        "max_abs": round(float(d.max()), 2), "sd_level": round(float(latest[col].std()), 2)}
    (OUT / "revisions.json").write_text(json.dumps({"months": f"{first.index[0]}..{first.index[-1]}", "series": rev}, indent=1))
    for k in ("DE.INDU", "DE.SERV", "DE.CONS", "DE.ESI", "DE.EEI", "EA.ESI"):
        if k in rev:
            print(k, rev[k])


if __name__ == "__main__":
    main()
