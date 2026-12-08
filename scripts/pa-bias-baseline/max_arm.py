"""Max Cole side arm for pa-bias-baseline (aggregates only: the signals are a paid group's content, never committed).

Unit: Max's FIRST signal per instrument per London day (crypto skipped: no M1 history). Scored on HIS clock: the path
starts at the post minute (p0 = close of the last M1 bar before the post) and runs to the next London midnight
(rest of day, in daily sigma, barrier +-1 daily sigma) and to the 5th London midnight after his day (5-day, horizon
sigma, as the panel). The benchmark sides are the ones the panel knew at that day's midnight (before his post), so
they are scored on exactly the same label: a like-for-like head to head on his instrument-days.

Input: KV signal_copier_signals saved as JSON (read-only GET /api/kv/get?key=signal_copier_signals).
Run: python scripts/pa-bias-baseline/max_arm.py <signals.json>   -> analysis/output/pa-bias-baseline/max_arm.json
"""
import json
import sys

import numpy as np
import pandas as pd

import pabias as pb

SYM = {"GOLD": "gold", "XAUUSD": "gold", "NAS100": "nq", "SP500": "spx500", "US30": "us30", "DJI30": "us30"}


def main(path):
    pb.below_normal()
    j = json.load(open(path, encoding="utf-8"))
    d = j.get("data", j)
    recs = d["records"] if isinstance(d, dict) else d
    rows = []
    for r in recs:
        if r.get("ignored"):
            continue
        key = SYM.get(r["symbol"], r["symbol"].lower())
        if key not in pb.INSTRUMENTS or not r.get("posted_ts"):
            continue
        ts = pd.Timestamp(r["posted_ts"], unit="s", tz="UTC")
        rows.append({"inst": key, "ts": ts, "side": 1 if r["side"].upper() == "BUY" else -1,
                     "date": ts.tz_convert("Europe/London").tz_localize(None).normalize(),
                     "R": (r.get("out") or {}).get("r")})
    S = pd.DataFrame(rows).sort_values("ts").groupby(["inst", "date"], as_index=False).first()
    panel = pd.read_parquet(pb.REPO / "analysis/output/pa-bias-baseline/panel.parquet")
    out = []
    for key, g in S.groupby("inst"):
        m1 = pb.load_m1(key)
        t, hi, lo, cl = m1.index.values, m1.high.values, m1.low.values, m1.close.values
        P = panel[panel.inst == key].set_index("date").sort_index()
        dates = P.index
        for _, s in g.iterrows():
            if s.date not in P.index:
                continue
            row = P.loc[s.date]
            k = dates.get_loc(s.date)
            a = np.searchsorted(t, s.ts.to_datetime64(), "left")
            if a == 0:
                continue
            p0 = cl[a - 1]
            rec = {"inst": key, "cls": pb.CLASS[key], "date": s.date, "max": s.side, "R": s.R}
            for arm in ["long", "tr20", "tr60", "rev1", "cloc", "drift5"]:
                rec[arm] = row[f"s_{arm}"]
            for lab, H, end_k in (("rod", 1, k + 1), ("h5", 5, k + 6)):
                if end_k >= len(dates):
                    continue
                t_end = pd.Timestamp(dates[end_k]).tz_localize("Europe/London").tz_convert("UTC").to_datetime64()
                b = np.searchsorted(t, t_end, "left")
                if b - a < 30 or t_end > t[-1]:
                    continue
                sH = row["sig"] * np.sqrt(H)
                rec[f"fz_{lab}"] = np.log(cl[b - 1] / p0) / sH
                up, dn = p0 * np.exp(sH), p0 * np.exp(-sH)
                iu, idn = pb._first_true(hi[a:b] >= up), pb._first_true(lo[a:b] <= dn)
                rec[f"tb_{lab}"] = 0 if iu < 0 and idn < 0 else 1 if (idn < 0 or (0 <= iu < idn)) else -1 if (iu < 0 or idn < iu) else 2
            out.append(rec)
    D = pd.DataFrame(out)
    res = {"n_signals_first_per_day": int(len(S)), "n_scored": int(D.fz_rod.notna().sum()),
           "span": [str(D.date.min().date()), str(D.date.max().date())],
           "by_class": D.groupby("cls").size().to_dict(),
           "max_realised_R_mean": float(pd.to_numeric(D.R, errors="coerce").mean()),
           "agreement_with_max": {arm: float((D[arm] == D["max"]).mean()) for arm in ["long", "tr20", "tr60", "rev1", "cloc", "drift5"]},
           "arms": {}}
    rng = np.random.default_rng(pb_seed())
    for lab in ("rod", "h5"):
        dd = D[D[f"fz_{lab}"].notna()]
        for arm in ["max", "long", "tr20", "tr60", "rev1", "cloc", "drift5"]:
            x = dd[dd[arm].notna()]
            sz = (x[arm] * x[f"fz_{lab}"])
            per_day = sz.groupby(x.date).mean()
            bs = [per_day.values[rng.integers(0, len(per_day), len(per_day))].mean() for _ in range(2000)]
            dec = x[x[f"tb_{lab}"] != 0]
            hit = ((dec[f"tb_{lab}"] == dec[arm]) & (dec[f"tb_{lab}"] != 2)).mean()
            res["arms"][f"{lab}:{arm}"] = {"n": int(len(x)), "days": int(len(per_day)), "mean_signed_z": float(sz.mean()),
                                           "ci95": [float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5))],
                                           "hit_honest": float(hit), "n_decisive": int(len(dec))}
    (pb.REPO / "analysis/output/pa-bias-baseline/max_arm.json").write_text(json.dumps(res, indent=1, default=str))
    print(json.dumps(res, indent=1, default=str))


def pb_seed():
    return 20261208


if __name__ == "__main__":
    main(sys.argv[1])
