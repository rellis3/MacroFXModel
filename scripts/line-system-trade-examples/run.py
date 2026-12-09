"""line-system-trade-examples (Jordan, 2026-11-27: "every result needs to be visualized ... trade examples in each year on
the chart"). Not a test: a mechanics check. For the gold system on our lines (line-edge-gold-vs-eur Q trades, the
line-system-tick-3mkt engine, tick fills), draw one target, one stop and one time exit per year 2021-2026 on GC 1-minute
bars with the session VWAP, the fill, the stop and the target.

    set LS_EXT_TO=2026-12-02
    python scripts/line-system-trade-examples/run.py [GOLD]
"""
import os, sys
from pathlib import Path
import numpy as np, pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

os.environ.setdefault("LS_EXT_TO", "2026-12-02")
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/line-system-tick-3mkt"))
import extend  # noqa: E402
L = extend.apply()

OUT = ROOT / "analysis/output/line-system-trade-examples"
SEED = 20261209
FAMS = ("oh", "ol", "cup", "cdn", "hlH", "hlL"); TIERS = (50, 75, 90)
LEVELS = [f"{f}{t}" for f in FAMS for t in TIERS]
NAME = {"cup": "Close+", "cdn": "Close-", "hlH": "HL proj. high", "hlL": "HL proj. low", "oh": "OH", "ol": "OL"}
OC = {0: "target", 1: "stop", 3: "time exit (22:00)"}


def main(sym="GOLD"):
    OUT.mkdir(parents=True, exist_ok=True)
    X = pd.read_parquet(ROOT / f"analysis/output/line-edge-gold-vs-eur/Q/trades_{sym}_base.parquet")
    X["date"] = pd.to_datetime(X.date)
    m = L.load_m1(sym, "F", "unadj")
    raw = pd.read_parquet(L.m1_paths(sym, "F", "unadj"), columns=["timestamp", "volume"])
    raw.index = pd.to_datetime(raw.pop("timestamp"), utc=True) - pd.Timedelta(minutes=1)
    raw = raw[~raw.index.duplicated()]
    m["volume"] = raw["volume"].reindex(m.index).fillna(0).astype(float)
    lt = m.index.tz_convert("Europe/London")
    rng = np.random.default_rng(SEED)
    lines = ["# Gold line system: trade examples per year", "",
             "Not a test. One target, one stop and one time exit per year, picked at random (seed 20261209) from the",
             "`line-edge-gold-vs-eur` Q trades (our lines, tick fills, costs on). Times are London. Grey: 1-minute GC bars.",
             "Blue: session VWAP (00:00 London reset). Dotted orange: the poke arm minute. Green: target. Red: stop.", ""]
    for y in range(2021, 2027):
        fig, axes = plt.subplots(1, 3, figsize=(18, 5.2))
        for ax, oc in zip(axes, (0, 1, 3)):
            c = X[(X.date.dt.year == y) & (X.oc == oc)]
            if not len(c):
                ax.set_axis_off(); ax.set_title(f"{y}: no {OC[oc]}"); continue
            r = c.iloc[int(rng.integers(len(c)))]
            d = r.date; day = m[(lt.tz_localize(None).normalize() == d) & (lt.hour < 22)]
            if not len(day):
                ax.set_axis_off(); continue
            u = day.index.as_unit("s").asi8 // 60
            hl3 = (day.high + day.low + day.close) / 3
            vw = (hl3 * day.volume).cumsum() / day.volume.cumsum().replace(0, np.nan)
            i0 = max(0, int(np.searchsorted(u, r.arm_u)) - 90); i1 = min(len(day), int(np.searchsorted(u, r.exit_u)) + 30)
            w = day.iloc[i0:i1]; t = w.index.tz_convert("Europe/London").tz_localize(None)
            ax.vlines(t, w.low, w.high, color="0.6", lw=0.8)
            ax.plot(t, vw.iloc[i0:i1], color="tab:blue", lw=1.2, label="VWAP")
            lvl = LEVELS[int(r.k)]; short = lvl.startswith(("oh", "cup", "hlH"))
            stop = r.entry + (r.S if short else -r.S)
            ft = pd.Timestamp(int(r.fill_u) * 60, unit="s", tz="UTC").tz_convert("Europe/London").tz_localize(None)
            et = pd.Timestamp(int(r.exit_u) * 60, unit="s", tz="UTC").tz_convert("Europe/London").tz_localize(None)
            at = pd.Timestamp(int(r.arm_u) * 60, unit="s", tz="UTC").tz_convert("Europe/London").tz_localize(None)
            ax.hlines(r.entry, t[0], t[-1], color="k", lw=1, ls="--", label=f"line = entry {r.entry:.2f}")
            ax.hlines(stop, ft, et, color="tab:red", lw=1.4, label=f"stop {stop:.2f}")
            ax.hlines(r.tp, ft, et, color="tab:green", lw=1.4, label=f"target {r.tp:.2f}")
            ax.axvline(at, color="tab:orange", ls=":", lw=1)
            ax.plot([ft], [r.entry], marker="v" if short else "^", color="k", ms=9)
            ax.plot([et], [r.exit], marker="x", color="tab:purple", ms=9)
            ax.set_title(f"{d.date()}  {'SHORT' if short else 'LONG'} {NAME[lvl[:-2]]} P{lvl[-2:]}\n"
                         f"{OC[oc]}: {r.R:+.2f}R net ({r.gR:+.2f} gross), stop {r.S:.2f}", fontsize=10)
            ax.legend(fontsize=7, loc="best"); ax.tick_params(labelsize=7)
            lines.append(f"- {y} {OC[oc]}: {d.date()} {'short' if short else 'long'} {NAME[lvl[:-2]]} P{lvl[-2:]}, "
                         f"fill {ft:%H:%M}, exit {et:%H:%M}, {r.R:+.2f}R net")
        fig.suptitle(f"{sym} line system, {y}: one target, one stop, one time exit", fontsize=12)
        fig.tight_layout(); fig.savefig(OUT / f"{sym}_{y}.png", dpi=110); plt.close(fig)
        lines.append(f"\n![{y}]({sym}_{y}.png)\n")
    yr = X.groupby(X.date.dt.year).agg(n=("R", "size"), net=("R", "mean"),
                                        target=("oc", lambda s: (s == 0).mean() * 100),
                                        stop=("oc", lambda s: (s == 1).mean() * 100),
                                        time=("oc", lambda s: (s == 3).mean() * 100)).round(3)
    lines += ["## Outcome mix by year (all trades)", "", yr.to_markdown(), ""]
    (OUT / "README.md").write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
