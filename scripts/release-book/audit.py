"""release-book audit (descriptive, after the run): clock check by year and time source, dependence among stated cells,
how stated directions look at +4h / 21:00, concentration. Writes analysis/output/release-book/audit.json."""
import json
from pathlib import Path
import numpy as np
import pandas as pd

OUT = Path(__file__).resolve().parents[2] / "analysis" / "output" / "release-book"
rows = pd.read_parquet(OUT / "rows.parquet")
rows["t0"] = pd.to_datetime(rows["t0"], utc=True)
b = json.load(open(OUT / "release_book.json"))
c = pd.json_normalize(b["cells"])
a = {}
# 1. clock check: ratio |m30| / base30 per row, median, for high-impact rows, by year and by time source
hi = rows[(rows["impact"] == "high") & np.isfinite(rows["m30"]) & np.isfinite(rows["base30"]) & (rows["base30"] > 0)].copy()
hi["ratio"] = hi["m30"].abs() / hi["base30"]
a["clock_high_by_year"] = hi.groupby(hi["t0"].dt.year)["ratio"].median().round(2).to_dict()
a["clock_high_by_time_src"] = hi.groupby("time_src")["ratio"].median().round(2).to_dict()
a["clock_high_by_country"] = hi.groupby("country")["ratio"].median().round(2).to_dict()
allr = rows[np.isfinite(rows["m30"]) & np.isfinite(rows["base30"]) & (rows["base30"] > 0)].copy()
allr["ratio"] = allr["m30"].abs() / allr["base30"]
a["clock_all_by_impact"] = allr.groupby("impact")["ratio"].median().round(2).to_dict()
a["clock_all_by_time_src"] = allr.groupby("time_src")["ratio"].median().round(2).to_dict()
# 2. dependence among stated cells
st = c[c["direction"] == "stated"].copy()
a["stated_cells"] = int(len(st))
a["stated_series"] = int(st[["country", "event"]].drop_duplicates().shape[0])
a["stated_markets"] = int(st["instrument"].nunique())
# release clocks behind stated series: group series by their modal release minute-of-week per country
r = rows.drop_duplicates(["country", "event", "t0"])
ser = r.groupby(["country", "event"])["t0"].apply(lambda s: set(s.dt.floor("min")))
stk = st[["country", "event"]].drop_duplicates().itertuples(index=False)
groups = []
for k in stk:
    s = ser[(k.country, k.event)]
    hit = None
    for g in groups:
        if g["country"] == k.country and len(s & g["t"]) >= 0.5 * min(len(s), len(g["t"])):
            hit = g
            break
    if hit is None:
        groups.append({"country": k.country, "t": set(s), "series": [k.event]})
    else:
        hit["series"].append(k.event)
        hit["t"] |= s
a["stated_release_groups"] = int(len(groups))
a["stated_release_groups_list"] = [{"country": g["country"], "series": g["series"]} for g in groups]
# 3. sign of the stated direction at +4h and 21:00 (descriptive; these include the first 30 minutes)
def keep(col_b, col_m):
    d = st["beat.m30"] - st["miss.m30"]
    e = st[col_b] - st[col_m]
    ok = np.isfinite(d) & np.isfinite(e)
    return {"cells": int(ok.sum()), "sameSign": int((np.sign(d[ok]) == np.sign(e[ok])).sum()),
            "medianRatio": round(float(np.median((e[ok] / d[ok]))), 2) if ok.any() else None}
a["stated_h4"] = keep("close.beat4h", "close.miss4h")
a["stated_close21"] = keep("close.beatMed", "close.missMed")
# 4. size summary
sz = c[np.isfinite(c["size.x30"])]
a["size_x30_median_by_impact"] = sz.groupby("impact")["size.x30"].median().round(2).to_dict()
a["size_cells_x30_ge2_by_impact"] = sz[sz["size.x30"] >= 2].groupby("impact").size().to_dict()
a["size_cells_by_impact"] = sz.groupby("impact").size().to_dict()
a["series_by_impact"] = pd.DataFrame(b["series"]).groupby("impact").size().to_dict()
(OUT / "audit.json").write_text(json.dumps(a, indent=1, default=str))
print(json.dumps({k: v for k, v in a.items() if k != "stated_release_groups_list"}, indent=1, default=str))
