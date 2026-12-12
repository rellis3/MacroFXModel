"""Self-test of the Multiverse engine. Run: python scripts/multiverse-engine/test_multiverse.py
Writes js/core/multiverse.fixture.json (a synthetic library + the Python cloud's answers) for js/core/multiverse.test.mjs,
so the live JS cloud and this reference implementation are held to the same numbers.
"""
from __future__ import annotations

import sys
from pathlib import Path

import json
import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
from multiverse import Panel, Universe, draw_dates  # noqa: E402
import harness_demo  # noqa: E402


def synthetic_bars(n_days=80, seed=7, start="2026-03-02") -> pd.DataFrame:
    """15-minute random-walk bars on London sessions, with a vol regime, across the March BST change."""
    rng = np.random.default_rng(seed)
    days = pd.bdate_range(start, periods=n_days)
    rows = []; p = 1.10
    for i, d in enumerate(days):
        vol = 0.0006 * (1.6 if (i // 15) % 2 else 1.0)
        local = pd.date_range(d.tz_localize("Europe/London"), periods=C.SLOTS, freq="15min")
        for t in local:
            o = p; c = o * np.exp(rng.normal(0, vol)); h = max(o, c) * np.exp(abs(rng.normal(0, vol / 3)))
            lo = min(o, c) * np.exp(-abs(rng.normal(0, vol / 3)))
            rows.append((t.tz_convert("UTC").tz_localize(None), o, h, lo, c)); p = c
    return pd.DataFrame(rows, columns=["time", "open", "high", "low", "close"])


def main() -> None:
    df = synthetic_bars()
    sess = C.sessions_from_bars(df)
    assert len(sess["dates"]) == 80, len(sess["dates"])
    assert np.allclose(sess["C"][:, -1], np.log(df.groupby(pd.to_datetime(df.time).dt.tz_localize("UTC").dt.tz_convert(
        "Europe/London").dt.strftime("%Y-%m-%d"))["close"].last().values / sess["open"]))
    cal = pd.DataFrame(columns=["date", "ccy", "impact", "event"])
    lib = C.build_library("EURUSD", sess, cal, "synthetic", dev=True)
    assert len(lib["dates"]) == 70                                    # the first 10 sessions have no sigma_pt

    # sigma_pt has no lookahead: changing session i leaves sigma[i] alone and moves sigma[i+1]
    sess2 = {k: (v.copy() if isinstance(v, np.ndarray) else list(v)) for k, v in sess.items()}
    sess2["C"][40] *= 3; sess2["H"][40] *= 3; sess2["L"][40] *= 3
    s1, _ = C.sigma_and_volmom(C.session_rv(sess["C"])); s2, _ = C.sigma_and_volmom(C.session_rv(sess2["C"]))
    assert s1[40] == s2[40] and s1[41] != s2[41]

    # stationary bootstrap: indices in range, mean block close to 10
    rng = np.random.default_rng(C.SEED)
    ix = draw_dates(500, 20000, rng)
    assert ix.min() >= 0 and ix.max() < 500
    assert 8 < 1 / np.mean(np.diff(ix) != 1) < 12

    # weighted CRPS matches the brute-force double sum; quantile is the inverted CDF
    x = rng.normal(size=300); w = rng.random(300); y = 0.3
    wn = w / w.sum()
    brute = (wn * np.abs(x - y)).sum() - 0.5 * (wn[:, None] * wn[None, :] * np.abs(x[:, None] - x[None, :])).sum()
    assert abs(C.wcrps(x, w, y) - brute) < 1e-12
    assert C.wquantile(np.array([3.0, 1.0, 2.0]), np.array([1.0, 1.0, 1.0]), 0.5) == 2.0

    # the cloud is symmetric (mirror augmentation) and point in time
    libq = C.quantised(lib)
    today = dict(volmom=1.0, tag=0, wd=2, date=str(lib["dates"][-1]), range=0.4, rv=0.2)
    s = C.cloud_summary(libq, np.arange(60), today, 28)
    assert abs(s["close_q"][2]) < 1e-9 or abs(s["close_q"][1] + s["close_q"][3]) < 1e-9
    assert abs(s["close_q"][0] + s["close_q"][4]) < 1e-3

    # universes: flipped dates keep |r|, injection is recovered, the leaky harness is caught
    C.save_library(lib, Path("/tmp") / "_mv_test.npz")
    p = Panel.load(["_mv_test"], end=None, lib_dir=Path("/tmp"))
    u = Universe.draw(p, rng)
    assert np.allclose(np.abs(u.r[0][u.has[0]]), np.abs(p.r[0, u.idx][u.has[0]]))
    u.inject(harness_demo.clean.signal, 0.5)
    assert abs(harness_demo.clean.run(u, rng)["effect"] - 0.5) < 0.15
    assert harness_demo.leaky.run(Universe.draw(p, rng), rng)["effect"] > 0.3

    out = C.ROOT / "js" / "core" / "multiverse.fixture.json"
    C.make_fixture(lib, out, n=40)

    # the server builds libraries from OANDA 15-minute bars (js/core/multiverse.js libraryFromBars): same rules as here.
    # 40 weekdays of synthetic bars across the October clock change, with a holiday-thin day and a missing slot.
    times = pd.date_range("2026-09-21", "2026-11-07", freq="15min", tz="UTC")
    px = 1.10 * np.exp(np.cumsum(rng.normal(0, 4e-4, len(times))))
    bars = pd.DataFrame({"time": times, "open": np.r_[1.10, px[:-1]], "close": px})
    bars["high"] = np.maximum(bars["open"], bars["close"]) * (1 + np.abs(rng.normal(0, 1e-4, len(bars))))
    bars["low"] = np.minimum(bars["open"], bars["close"]) * (1 - np.abs(rng.normal(0, 1e-4, len(bars))))
    bars[["open", "high", "low", "close"]] = bars[["open", "high", "low", "close"]].round(5)
    lt = bars["time"].dt.tz_convert("Europe/London"); ld = lt.dt.strftime("%Y-%m-%d")
    drop = ((ld == "2026-10-07") & (lt.dt.hour >= 6)) | ((ld == "2026-10-08") & (lt.dt.hour == 9) & (lt.dt.minute == 15))
    bars = bars[~drop]                                                                              # a thin day (dropped) and a missing slot
    cal = pd.DataFrame({"date": ["2026-10-16"], "ccy": ["USD"], "event": ["Non Farm Payrolls"], "impact": ["High"]})
    blib = C.build_library("EURUSD", C.sessions_from_bars(bars), cal, "test")
    exp = C.live_export(blib)
    j = json.loads(out.read_text())
    j["build"] = dict(inst="EURUSD", before="2026-11-07", tagDates={"2026-10-16": 2},
                      bars=[[int(t.timestamp()), float(o), float(h), float(l), float(c)]
                            for t, o, h, l, c in zip(bars["time"], bars["open"], bars["high"], bars["low"], bars["close"])],
                      export=exp)
    out.write_text(json.dumps(j, separators=(",", ":")))
    print(f"multiverse self-test: ok; fixture {out.relative_to(C.ROOT)} ({out.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
