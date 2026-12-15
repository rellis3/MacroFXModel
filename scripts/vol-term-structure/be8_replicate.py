"""BE8 (book section 46, owner go 2026-12-11): the frozen base engine (section 39) on 10 markets never used in any choice.

Spec frozen from section 39, coefficients refitted walk-forward per market (be1_base_engine.oos, the same blocks, C search
and day bootstrap):
  touch  slim = core + rv30 + rvday + US major releases + hour; no gap (section 39 cross-market rule: out)
  cp     slim = core + rv30 + rvday + US major releases + 15-min clock; C.OG's gap forced in (section 39: in), not
         re-decided per market
Releases: US majors for every market (fomc, nfp, us_cpi, us_major), the engine's definition. strong_ctrl.major_releases
reads the market's own currencies from the old calendar, which would give DE30 / UK100 / EURGBP / GBPJPY no US releases
before the July join, so it is called with USD here. Benchmark: the old control (core + hour).
Pass per row set: 95% range clear of 0 and both halves > 0. Market pass: touch and cp both pass. Confirmed >= 7 of 10.
Writes tables/be8_<touch|cp>_<I>.json only (no engine file, nothing live).

Control: GOLD must reproduce be1_final_<set>_GOLD.json (touch +23.58, cp +13.95).

    python scripts/vol-term-structure/be8_replicate.py touch USDJPY
    python scripts/vol-term-structure/be8_replicate.py cp USDJPY
    python scripts/vol-term-structure/be8_replicate.py SUMMARY
"""
import json
import sys

if sys.argv[1] == "SUMMARY":
    from common import TABLES
    MK = ["USDJPY", "AUDUSD", "USDCAD", "EURGBP", "GBPJPY", "SPX500", "DE30", "UK100", "DOW", "US2000"]
    out, n_pass = {}, 0
    for n in MK:
        r = {}
        for s in ("touch", "cp"):
            f = TABLES / f"be8_{s}_{n}.json"
            r[s] = json.loads(f.read_text(encoding="utf-8")) if f.exists() else None
        ok = all(r[s] and r[s]["final_over_old_control"] and r[s]["final_over_old_control"]["pass"] for s in ("touch", "cp"))
        n_pass += ok
        out[n] = {"pass": ok, **{s: {k: r[s][k] for k in ("rows", "share_yes", "final_over_old_control", "final_over_old_after_join")}
                                 | {"calib_gap_pp": r[s]["calibration_oos"]["mean_abs_gap_pp"],
                                    "calib_gap_after_join_pp": (r[s]["calibration_oos_after_join"] or {}).get("mean_abs_gap_pp")}
                                 if r[s] else None for s in ("touch", "cp")}}
    verdict = "confirmed" if n_pass >= 7 else ("partial" if n_pass >= 5 else "does not generalise")
    res = {"markets_pass": n_pass, "of": len(MK), "verdict": verdict, "markets": out}
    (TABLES / "be8_summary.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    for n, v in out.items():
        t, c = v["touch"], v["cp"]
        f = lambda x: f"{x['final_over_old_control']['lift_pct']:+.1f} {x['final_over_old_control']['ci']} {x['final_over_old_control']['halves']} cal {x['calib_gap_pp']}" if x else "missing"
        print(f"{n:7s} {'PASS' if v['pass'] else 'fail'}  touch {f(t)}  |  cp {f(c)}")
    print(f"{n_pass} of {len(MK)}: {verdict}")
    sys.exit(0)

MODE, NAME = sys.argv[1], sys.argv[2]
sys.argv = ["be1", "final", MODE, "qlike"]
import os

os.environ["BE1_GAP"] = "off" if MODE == "touch" else "on"
import be1_base_engine as B  # noqa: E402  (sets below-normal priority, U1 line set, intrabar offset)
import strong_ctrl as SC  # noqa: E402
import c1_calibration as C1  # noqa: E402
import pandas as pd  # noqa: E402

_orig = SC.INSTRUMENTS


class _USD(dict):
    def __getitem__(self, k):
        return (_orig[k][0], ("USD",))


SC.INSTRUMENTS = _USD()          # major_releases reads INSTRUMENTS[name][1]: US majors for every market (engine definition)

KEEP = ["rv30", "rvday", "rel"] + (["clock"] if MODE == "cp" else [])


def main():
    C1.LOG = open(C1.DATA / f"be8_{MODE}_{NAME}.log", "a", encoding="utf-8")
    B.U1.C3B.LOG = C1.LOG
    T, C = B.rows(NAME)
    slim = B.strong_cols(C, KEEP)
    D = T.dropna(subset=sorted(set(slim + C["gaps"] + C["hours"])))
    fin = slim + (C["gaps"] if MODE == "cp" else [])
    old = C["core"] + C["hours"]
    res = {"instrument": NAME, "mode": MODE, "lines": "qlike", "keep": KEEP, "gap_in": MODE == "cp", "columns": fin,
           "rows": int(len(D)), "from": str(D.date.min().date()), "to": str(D.date.max().date()),
           "share_yes": round(float(D.y.mean() * 100), 1),
           "releases_per_month": None}
    try:
        days = pd.DatetimeIndex(sorted(D.date.unique()))
        res["releases_per_month"] = round(sum(len(x) for x in SC.major_releases(NAME, days)[0]) / max(1, days.to_period("M").nunique()), 1)
    except Exception as e:
        res["releases_per_month"] = f"n/a: {e}"
    ix, lf, lb, pf = B.oos(D, old, fin)
    res["final_over_old_control"] = B.score(D, ix, lf, lb)
    res["final_over_old_after_join"] = B.score(D, ix, lf, lb, lambda d: d >= B.JOIN)
    y, dd = D.loc[ix, "y"].to_numpy(), D.loc[ix, "date"].to_numpy()
    res["calibration_oos"] = B.calib(y, pf)
    aj = dd >= B.JOIN
    res["calibration_oos_after_join"] = B.calib(y[aj], pf[aj]) if aj.sum() > 200 else None
    (B.TABLES / f"be8_{MODE}_{NAME}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    C1.log(f"  be8 {MODE} {NAME}: {res['final_over_old_control']} calib {res['calibration_oos']['mean_abs_gap_pp']}")
    print(MODE, NAME, res["rows"], res["releases_per_month"], res["final_over_old_control"], res["calibration_oos"]["mean_abs_gap_pp"])


main()
