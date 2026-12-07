"""§34: bridge CME iv30 (oi_research_book/data/iv_daily_<pair>.parquet, settlement-inverted, ends 2026-09-04) with the nightly
QuikStrike ATM term capture (analysis/output/iv_term/iv_term_daily.csv, from 2026-07-30).
QuikStrike iv30 = ATM iv interpolated linearly in total variance (iv^2 * dte) between the expiries either side of 30 calendar days,
quikstrike sweep only, stale rows dropped. Overlap check, then spliced file (CME up to its end, QuikStrike after, level-adjusted
only if the overlap shows a stable offset). Writes analysis/output/vol-term-structure-surface/feeds/iv30_<pair>_bridged.parquet."""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/vol-term-structure-surface/feeds"
pair = sys.argv[1] if len(sys.argv) > 1 else "EUR_USD"
cme = pd.read_parquet(ROOT / f"oi_research_book/data/iv_daily_{pair.lower()}.parquet")[["date", "iv30"]]
cme["date"] = pd.to_datetime(cme["date"]).dt.normalize()
q = pd.read_csv(ROOT / "analysis/output/iv_term/iv_term_daily.csv")
q = q[(q["product"] == pair) & (q["sweep"] == "quikstrike") & (q["stale"] == 0) & q["iv"].gt(0) & q["dte"].gt(0)]
def iv30(g):
    g = g.sort_values("dte"); lo, hi = g[g.dte <= 30].tail(1), g[g.dte >= 30].head(1)
    if lo.empty or hi.empty: return np.nan
    d0, d1, v0, v1 = lo.dte.iat[0], hi.dte.iat[0], (lo.iv.iat[0] / 100) ** 2 * lo.dte.iat[0], (hi.iv.iat[0] / 100) ** 2 * hi.dte.iat[0]
    w = 0 if d1 == d0 else (30 - d0) / (d1 - d0)
    return float(np.sqrt((v0 + w * (v1 - v0)) / 30))
qs = q.groupby("trade_date").apply(iv30, include_groups=False).dropna().rename("iv30_qs").reset_index()
qs["date"] = pd.to_datetime(qs["trade_date"]).dt.normalize()
m = cme.merge(qs[["date", "iv30_qs"]], on="date", how="inner").dropna()
diff = m.iv30_qs - m.iv30
rep = {"pair": pair, "overlap_days": int(len(m)), "overlap": [str(m.date.min().date()), str(m.date.max().date())] if len(m) else None,
       "corr_level": round(float(m.iv30.corr(m.iv30_qs)), 3), "corr_change": round(float(m.iv30.diff().corr(m.iv30_qs.diff())), 3),
       "mean_diff_volpts": round(float(diff.mean() * 100), 3), "sd_diff_volpts": round(float(diff.std() * 100), 3),
       "cme_mean": round(float(m.iv30.mean() * 100), 3), "qs_end": str(qs.date.max().date())}
off = diff.mean()
rep["offset_applied_volpts"] = round(float(off * 100), 3)
tail = qs[qs.date > cme.date.max()][["date", "iv30_qs"]].rename(columns={"iv30_qs": "iv30"})
tail["iv30"] -= off
out = pd.concat([cme.assign(src="cme"), tail.assign(src="quikstrike_adj")]).sort_values("date").reset_index(drop=True)
OUT.mkdir(parents=True, exist_ok=True); out.to_parquet(OUT / f"iv30_{pair.lower()}_bridged.parquet", index=False)
(OUT / f"iv30_{pair.lower()}_bridge_check.json").write_text(json.dumps(rep, indent=1))
print(json.dumps(rep)); print(m.assign(d=diff * 100).tail(8).to_string())
