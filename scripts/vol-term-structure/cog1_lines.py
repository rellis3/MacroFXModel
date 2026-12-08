"""COG1: C.OG's own forecast lines as a line set, rebuilt back to 2017 (owner 2026-12-08: "COG's lines are a lot wider than
ours ... run the research book against these new lines and include them in vol-line-odds as a new config").

His real lines are stored in KV (pasted daily on Vol Forecast v3, `vol_reference_<date>`, /api/vol-forecast/reference-dump);
88 days 2026-06-11 -> 2026-11-30 for GOLD, EURUSD, NQ. What they showed (2026-12-08, book section 36):
  * each line = his vol / sqrt(252) x a fixed multiplier (about 1.56 HL50, 1.93 HL75, 0.74 OC50, 1.24 OC75: his published
    constants), so the width gap to our QLIKE lines is his vol and his multipliers, not his day definition;
  * his vol is best copied, one estimator x one scale, scored on the half of the days not used to fit the scale, by
      GOLD    GVZ (Cboe gold implied vol, prior close)   x k   (median error 5.9%)
      EURUSD  10-day Parkinson vol (GMT days, to the prior day) x k   (8.8%, corr 0.84)
      NQ      VXN (Cboe Nasdaq implied vol, prior close)  x k   (13.1%, corr 0.84)
    Blends fit the 88 days a little better but squash vol toward a constant, which would be wrong back in 2017-19.

This script writes the replica: line = k x estimator / sqrt(252) x his multiplier (both from all 88 days), every day from
2017, in the qlike_daily file shape (qlike_daily/cog/<I>.csv), so U1 and the replay can read it with VTS_U1_LINES=cog.
He publishes no p90: ours, from theory, HL p90 = HL p75 x 1.208 (Brownian range p90/p75) and OC p90 = OC p75 x 1.430
(half-normal). Close+ and Close- both use his OC line (his OC is |close - open|). The replica is used for every day,
the 88 real days included, so the history is one recipe; the fit to his real lines is in tables/cog1_lines.json.
His raw numbers stay in data/ (gitignored: the repo is public and they are his paid material).

    python scripts/vol-term-structure/cog1_lines.py          (main repo cwd; needs data/cog_reference_dump.json)
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C

ROOT = Path(__file__).resolve().parents[2]
SURF = ROOT / "analysis" / "output" / "vol-term-structure-surface"
DUMP = SURF / "data" / "cog_reference_dump.json"
OUTD = SURF / "qlike_daily" / "cog"
TAB = SURF / "tables" / "cog1_lines.json"
EST = {"GOLD": "iv", "EURUSD": "pk10", "NQ": "iv"}
P90 = {"hl": 1.208, "oc": 1.430}
LINES = {"hl_p50": "hl_med", "hl_p75": "hl_75", "oc_p50": "oc_med", "oc_p75": "oc_75"}


def implied(name):
    if name == "NQ":
        x = pd.read_csv(ROOT / "analysis/surfaces/cboe/VXN.csv")
        return pd.Series(x.CLOSE.to_numpy(float), pd.to_datetime(x.DATE)).sort_index()
    x = pd.read_csv(ROOT / "analysis/surfaces/cboe/GVZ.csv")
    return pd.Series(x.GVZ.to_numpy(float), pd.to_datetime(x.DATE)).sort_index()


def estimator(name):
    """his-vol estimator for each London session date, known before the session (prior close / prior GMT days)."""
    df = C.load_m1(name)
    t = df.index.tz_convert("UTC")
    g = df.groupby(pd.Index(pd.to_datetime(t.date)))
    D = pd.DataFrame({"h": g["high"].max(), "l": g["low"].min(), "n": g.size()})
    D = D[(D.n > 600) & (D.index.weekday < 5)]
    if EST[name] == "pk10":
        pk = np.log(D.h / D.l) ** 2 / (4 * np.log(2))
        s = np.sqrt(pk.rolling(10).mean() * 252) * 100
    else:
        s = implied(name)
    # value for date d = the latest reading strictly before d
    return lambda dates: pd.Series(s.to_numpy(), s.index).reindex(s.index.union(dates)).ffill().shift(1).reindex(dates)


def main():
    ref = json.loads(DUMP.read_text())["ref"]
    OUTD.mkdir(parents=True, exist_ok=True)
    report = {"estimator": EST, "p90_ratio_ours": P90, "instruments": {}}
    for name in EST:
        q = pd.read_csv(SURF / "qlike_daily" / "cfd" / f"{name}.csv", usecols=["date", "open"], parse_dates=["date"])
        dates = pd.DatetimeIndex(q.date)
        est = estimator(name)(dates)
        his = pd.DataFrame({pd.Timestamp(d): v[name] for d, v in ref.items() if name in v and "vol" in v[name]}).T.sort_index()
        e_his = est.reindex(his.index)
        ok = e_his.notna()
        k = float(np.exp(np.mean(np.log(his.vol[ok] / e_his[ok]))))
        sd = his.vol / np.sqrt(252)
        mult = {ln: float(np.median(his[col] / sd)) for ln, col in LINES.items()}
        vol = k * est
        sdr = vol / np.sqrt(252)
        out = pd.DataFrame({"date": dates.strftime("%Y-%m-%d"), "open": q.open.to_numpy(), "cog_vol": vol.round(3).to_numpy()})
        for fam in ("hl", "oc"):
            p50, p75 = mult[f"{fam}_p50"] * sdr, mult[f"{fam}_p75"] * sdr
            vals = {"p50": p50, "p75": p75, "p90": p75 * P90[fam]}
            for qn, v in vals.items():
                cols = [f"pit_{fam}_{qn}"] if fam == "hl" else [f"pit_oc_{qn}", f"pit_cup_{qn}", f"pit_cdn_{qn}"]
                for c in cols:
                    out[c] = v.round(5).to_numpy()
        out.to_csv(OUTD / f"{name}.csv", index=False)
        # fidelity on his real days: replica line vs his line
        rep = out.set_index(pd.to_datetime(out.date)).reindex(his.index)
        fid = {}
        for ln, col in LINES.items():
            r = (rep[f"pit_{ln}"] / his[col]).dropna()
            fid[ln] = {"median_ratio": round(float(r.median()), 3), "median_abs_err_pct": round(float(100 * (r - 1).abs().median()), 1),
                       "p90_abs_err_pct": round(float(100 * (r - 1).abs().quantile(0.9)), 1)}
        report["instruments"][name] = {"k": round(k, 4), "multipliers": {a: round(b, 3) for a, b in mult.items()}, "days_fit": int(ok.sum()),
                                       "first_line": str(out.dropna(subset=["pit_hl_p50"]).date.iloc[0]), "fidelity_vs_his_lines": fid}
        print(name, json.dumps(report["instruments"][name]))
    TAB.write_text(json.dumps(report, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
