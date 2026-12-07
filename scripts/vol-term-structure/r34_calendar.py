"""§34: map the Nasdaq calendar continuation onto the A2 release classes and check it against calendar_events.csv.

    python scripts/vol-term-structure/r34_calendar.py check     # Jan-Jun 2026 overlap: minute coverage + class agreement
    python scripts/vol-term-structure/r34_calendar.py build     # write the research events file (old <= 2026-07-02, Nasdaq after)

Old file classes come from common.load_events (unchanged). The Nasdaq side uses the same class order with Nasdaq's names
(e.g. "Nonfarm Payrolls" for "Payroll Jobs Growth", "CPI" for "Inflation Rate") and Nasdaq's keyword impact tiers.
A release minute = a UTC minute holding at least one Major/Moderate USD/EUR/GBP release (clustered as in load_events).
Pass (brief §34): >= 95% of old release minutes found in the Nasdaq set, class agreement >= 90% on the found minutes.
Writes analysis/output/vol-term-structure-surface/feeds/{calendar_overlap_check.json, events_extended.parquet}.
Read-only on both calendars.
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import EVENT_TYPES, ROOT, load_events  # noqa: E402

FEEDS = ROOT / "analysis/output/vol-term-structure-surface/feeds"
CCYS = ("USD", "EUR", "GBP")
OLD_END = pd.Timestamp("2026-07-03", tz="UTC")


def classify_nasdaq(c: pd.DataFrame) -> pd.DataFrame:
    c = c[c["ccy"].isin(CCYS)].drop_duplicates(subset=["datetime_raw", "ccy", "event"])
    c = c.assign(t=pd.to_datetime(c["datetime_raw"], format="%Y-%m-%d %H:%M:%S", errors="coerce", utc=True)).dropna(subset=["t"])
    # Nasdaq's time field is fixed EST (UTC-5) all year; fetch_nasdaq_calendar.py converts it as New York local time, so
    # every stamp while US daylight time is in force is 1 h early (found in the §34 overlap check). Corrected here only.
    dst = c["t"].dt.tz_convert("America/New_York").map(lambda x: bool(x.dst()))
    c["t"] = c["t"] + pd.to_timedelta(dst.astype(int), unit="h")
    ev, us = c["event"], c["ccy"] == "USD"
    fomc = us & ev.str.contains(r"Fed Interest Rate Decision|FOMC Economic Projections|FOMC Press Conference|FOMC Statement",
                                case=False, regex=True)
    nfp = us & ev.str.contains(r"Nonfarm Payrolls|Non.?Farm", case=False, regex=True) & ~ev.str.contains("ADP", case=False)
    cpi = us & ev.str.contains(r"^(Core )?CPI\b", case=False, regex=True) & (c["impact"] == "Major")
    cb = ~us & ev.str.contains(r"Interest Rate Decision|Deposit Facility|ECB Press Conference|Monetary Policy|Rate Decision|"
                               r"Main Refinancing|BoE MPC Vote", case=False, regex=True)
    major, mod = c["impact"] == "Major", c["impact"] == "Moderate"
    typ = np.select([fomc, nfp, cpi, cb, us & major, ~us & major, us & mod, ~us & mod],
                    EVENT_TYPES[:8], default="")
    c = c.assign(cls=typ)
    c = c[c["cls"] != ""]
    c["rk"] = c["cls"].map({t: i for i, t in enumerate(EVENT_TYPES)})
    return c.sort_values("rk").groupby("t", as_index=False).first()[["t", "cls"]].sort_values("t").reset_index(drop=True)


def check():
    old = load_events(CCYS)
    old = old[(old.t >= pd.Timestamp("2026-01-01", tz="UTC")) & (old.t < OLD_END)]
    nq = classify_nasdaq(pd.read_csv(FEEDS / "nasdaq_overlap_2026H1.csv", dtype=str))
    nq = nq[(nq.t >= old.t.min().normalize()) & (nq.t < OLD_END)]
    m = old.merge(nq, on="t", how="left", suffixes=("_old", "_nq"))
    found = m["cls_nq"].notna()
    agree = (m.loc[found, "cls_old"] == m.loc[found, "cls_nq"])
    by = m.assign(found=found).groupby("cls_old").agg(n=("t", "size"), found=("found", "mean"))
    agree_by = m[found].assign(a=agree).groupby("cls_old")["a"].mean()
    conf = pd.crosstab(m.loc[found, "cls_old"], m.loc[found, "cls_nq"])
    extra = nq[~nq.t.isin(old.t)]
    rep = {"old_minutes": int(len(old)), "nasdaq_minutes": int(len(nq)), "found_share": round(float(found.mean()), 4),
           "class_agreement": round(float(agree.mean()), 4), "nasdaq_extra_minutes": int(len(extra)),
           "by_class": {k: {"n": int(r.n), "found": round(float(r.found), 3), "agree": round(float(agree_by.get(k, np.nan)), 3)}
                        for k, r in by.iterrows()},
           "pass": bool(found.mean() >= 0.95 and agree.mean() >= 0.90)}
    FEEDS.mkdir(parents=True, exist_ok=True)
    (FEEDS / "calendar_overlap_check.json").write_text(json.dumps(rep, indent=1))
    print(json.dumps(rep, indent=1))
    print(conf.to_string())
    miss = m[~found]
    print("missed sample:\n", miss.assign(h=miss.t.dt.strftime("%H:%M")).groupby(["cls_old", "h"]).size().sort_values(ascending=False).head(15))
    return rep


def build():
    old = load_events(CCYS)
    old = old[old.t < OLD_END]
    nq = classify_nasdaq(pd.read_csv(ROOT / "calendar_events_nasdaq.csv", dtype=str))
    nq = nq[nq.t >= OLD_END]
    out = pd.concat([old.assign(src="legacy"), nq.assign(src="nasdaq")]).sort_values("t").reset_index(drop=True)
    out.to_parquet(FEEDS / "events_extended.parquet", index=False)
    print(len(old), "legacy +", len(nq), "nasdaq minutes; ends", out.t.max())


if __name__ == "__main__":
    {"check": check, "build": build}[sys.argv[1] if len(sys.argv) > 1 else "check"]()
