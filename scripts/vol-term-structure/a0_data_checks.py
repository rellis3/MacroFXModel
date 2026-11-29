"""Run 3 data checks D1-D6 (brief: book section 11, written before running). Exploratory, not pre-registered.

D1 second source   research M1 mid close vs data/m1_bidask (independent download), read ONLY up to 2026-08-20 23:59 UTC
D2 bar sanity      prices > 0, high >= max(open, close), low <= min(open, close)
D3 frozen feed     runs of >= 30 unchanged-price minutes inside 07:00-17:00 London (holidays excepted)
D4 bid/ask         ask >= bid on every minute (open and close)
D5 calendar clock  per release type x year (>= 5 releases): busiest minute within +-90 of the listed time is offset 0/+1
D6 calendar rows   releases per year per currency x impact vs that series' median (2026 pro rata to 2026-07-02)
Run: python scripts/vol-term-structure/a0_data_checks.py [INSTR ...]
"""
from __future__ import annotations

import sys

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

from common import DATA, INSTRUMENTS, NMIN, ROOT, TABLES, WINDOW_START, load_m1, save_json

BIDASK = ROOT / "data" / "m1_bidask"
CUT_UTC = pd.Timestamp("2026-08-20 23:59:59")
START_UTC = pd.Timestamp("2016-10-02 22:00:00")
HOL = {"12-24", "12-25", "12-26", "12-31", "01-01"}


def d1_d4(name):
    key = INSTRUMENTS[name][0]
    loc = load_m1(name)
    loc = loc[(loc.index >= START_UTC.tz_localize("UTC")) & (loc.index <= CUT_UTC.tz_localize("UTC"))]
    # D2 on the research file
    o, h, l, c = (loc[k].to_numpy() for k in ("open", "high", "low", "close"))
    d2 = {"nonpositive": int(((o <= 0) | (h <= 0) | (l <= 0) | (c <= 0)).sum()),
          "high_below_open_or_close": int((h < np.maximum(o, c) - 1e-12).sum()),
          "low_above_open_or_close": int((l > np.minimum(o, c) + 1e-12).sum()),
          "high_below_low": int((h < l).sum()), "bars": int(len(loc))}
    d2["pass"] = d2["nonpositive"] + d2["high_below_open_or_close"] + d2["low_above_open_or_close"] + d2["high_below_low"] == 0
    # second source, lockbox-safe read
    tb = pq.read_table(BIDASK / f"{key}_m1.parquet",
                       columns=["time", "open", "high", "low", "close", "bid_o", "bid_c", "ask_o", "ask_c"],
                       filters=[("time", "<=", CUT_UTC), ("time", ">=", START_UTC)]).to_pandas()
    assert tb["time"].max() <= CUT_UTC, "lockbox guard"
    tb.index = pd.DatetimeIndex(tb.pop("time")).tz_localize("UTC")
    tb = tb[~tb.index.duplicated()]
    both = loc.index.intersection(tb.index)
    a, b = loc.loc[both, "close"].to_numpy(), tb.loc[both, "close"].to_numpy()
    rel = np.abs(a / b - 1)
    mid2 = (tb.loc[both, "bid_c"].to_numpy() + tb.loc[both, "ask_c"].to_numpy()) / 2
    mis = np.where(rel > 1e-6)[0]
    by_year = pd.Series(rel > 1e-6, index=both).groupby(both.year).mean().round(6).to_dict()
    d1 = {"research_minutes": int(len(loc)), "second_minutes": int(len(tb)), "in_both": int(len(both)),
          "share_of_research_in_second": len(both) / len(loc), "share_of_second_in_research": len(both) / len(tb),
          "close_match_share": float(1 - len(mis) / len(both)), "mismatch_share_by_year": by_year,
          "max_rel_diff": float(rel.max()), "median_rel_mid_vs_bidask_mid": float(np.median(np.abs(a / mid2 - 1))),
          "examples": [{"utc": str(both[i]), "research": float(a[i]), "second": float(b[i])} for i in mis[:8]]}
    d1["pass"] = min(d1["share_of_research_in_second"], d1["share_of_second_in_research"]) >= 0.99 and \
        d1["close_match_share"] >= 0.999
    # D4 crossed quotes
    cr_c = tb["ask_c"].to_numpy() < tb["bid_c"].to_numpy()
    cr_o = tb["ask_o"].to_numpy() < tb["bid_o"].to_numpy()
    spread = (tb["ask_c"] - tb["bid_c"]) / ((tb["ask_c"] + tb["bid_c"]) / 2)
    d4 = {"crossed_close": int(cr_c.sum()), "crossed_open": int(cr_o.sum()),
          "zero_spread_close": int((tb["ask_c"] == tb["bid_c"]).sum()),
          "median_spread_bp": float(1e4 * spread.median()), "p99_9_spread_bp": float(1e4 * spread.quantile(0.999)),
          "pass": int(cr_c.sum() + cr_o.sum()) == 0}
    return d1, d2, d4


def d3(name):
    z = np.load(DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    r, dates = z["r"], pd.to_datetime(z["dates"])
    sel = np.asarray(dates >= WINDOW_START)
    flagged = []
    for i in np.where(sel)[0]:
        x = (r[i, 420:1020] == 0).astype(int)
        dx = np.diff(np.concatenate([[0], x, [0]]))
        st, en = np.where(dx == 1)[0], np.where(dx == -1)[0]
        if len(st) and (en - st).max() >= 30:
            d = dates[i].strftime("%Y-%m-%d")
            j = int(np.argmax(en - st))
            flagged.append({"date": d, "longest_min": int((en - st)[j]), "from_london": f"{(420 + st[j]) // 60:02d}:{(420 + st[j]) % 60:02d}"})
    non_hol = [f for f in flagged if f["date"][5:] not in HOL]
    share = len(non_hol) / int(sel.sum())
    return {"sessions_flagged": len(flagged), "non_holiday": len(non_hol), "share": share, "pass": share <= 0.002,
            "list": non_hol[:40]}


def load_cal_all(currencies):
    c = pd.read_csv(ROOT / "calendar_events.csv", encoding="latin-1", low_memory=False)
    c = c[c["ccy"].isin(currencies)].drop_duplicates()
    c["t"] = pd.to_datetime(c["datetime_raw"], format="%Y-%m-%d %H:%M:%S", errors="coerce", utc=True)
    return c


def d5(name):
    from common import load_events
    z = np.load(DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    r, utc0 = np.abs(z["r"]), z["utc0"]
    flat = r.ravel()
    ev = load_events(INSTRUMENTS[name][1], include_standard=True)
    ts = ((ev["t"] - pd.Timestamp("1970-01-01", tz="UTC")) // pd.Timedelta(seconds=1)).to_numpy()
    pos = np.searchsorted(utc0, ts, side="right") - 1
    out = []
    for (typ, yr), g in ev.assign(pos=pos, ts=ts, yr=ev["t"].dt.year).groupby(["cls", "yr"]):
        idx = []
        for p, t in zip(g["pos"], g["ts"]):
            if p < 0:
                continue
            m0 = int((t - utc0[p]) // 60)
            if 90 <= m0 < NMIN - 90:
                idx.append(p * NMIN + m0)
        if len(idx) < 5:
            continue
        idx = np.array(idx)
        prof = np.array([flat[idx + k].mean() for k in range(-90, 91)])
        peak = int(np.argmax(prof)) - 90
        strength = float(prof.max() / np.median(prof))
        out.append({"type": typ, "year": int(yr), "n": int(len(idx)), "peak_offset": peak,
                    "peak_vs_median": round(strength, 2), "ok": peak in (0, 1)})
    df = pd.DataFrame(out)
    clear = df[df["peak_vs_median"] >= 3]
    return {"cells": out, "n_cells": len(df), "n_ok": int(df["ok"].sum()),
            "fails": df[~df["ok"]].to_dict("records"),
            "clear_reaction_cells": int(len(clear)), "clear_reaction_ok": int(clear["ok"].sum()),
            "pass": bool(df["ok"].all())}


def d6():
    c = load_cal_all(["USD", "EUR", "GBP"])
    c = c.dropna(subset=["t"])
    c["yr"] = c["t"].dt.year
    tab = c.groupby(["ccy", "impact", "yr"]).size().unstack("yr").fillna(0).astype(int)
    if 2026 in tab.columns:
        tab[2026] = (tab[2026] * 365 / 183).round().astype(int)       # Jan 1 - Jul 2 pro rata
    fails = []
    for (ccy, imp), row in tab.iterrows():
        med = row[[y for y in row.index if 2016 <= y <= 2026]].median()
        for y in row.index:
            if 2016 <= y <= 2026 and row[y] < 0.5 * med:
                fails.append({"ccy": ccy, "impact": imp, "year": int(y), "count": int(row[y]), "median": float(med)})
    return {"table": {f"{a}|{b}": {int(k): int(v) for k, v in row.items()} for (a, b), row in tab.iterrows()},
            "fails": fails, "pass": not fails}


if __name__ == "__main__":
    names = sys.argv[1:] or list(INSTRUMENTS)
    res = {"brief": "book section 11, run 3 data checks", "instruments": {}}
    for n in names:
        print(f"[D] {n}", flush=True)
        d1r, d2r, d4r = d1_d4(n)
        res["instruments"][n] = {"D1": d1r, "D2": d2r, "D3": d3(n), "D4": d4r, "D5": d5(n)}
        x = res["instruments"][n]
        print(n, {k: x[k]["pass"] for k in x}, flush=True)
    res["D6"] = d6()
    print("D6", res["D6"]["pass"], len(res["D6"]["fails"]))
    tag = "_".join(names) if sys.argv[1:] else "all"
    save_json(res, TABLES / f"a0_data_checks_{tag}.json")
