"""gold-line-system-base A5 step 3: the UTC hours the 18-line base needs ticks for.

The sibling list (scripts/gold-line-tick-check/hours.py) is for the 8-LINE study's engine and trades. This writes the
equivalent list for this study's arms: every hour from 5 minutes before an arm to the exit, unioned over the base,
next and pess M1 arms (the tick arm's own fills sit inside that envelope), on the corrected widths.

    .venv/Scripts/python.exe scripts/gold-line-system-base/hours_a5.py <out.csv>
"""
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import tick_rerun_a4 as A  # noqa: E402


def main(out):
    W, DV, Dold, tick, nsess, costs, floor, stops, sstops, sess = A.setup()
    UM = A._TC.utc_minutes(A.B)
    hrs, per = set(), {}
    for mode in ("base", "next", "pess"):
        M = A.engine(mode)
        X, _ = M.run(sess, "S2", 1, 0, stops, sstops, costs, floor)
        n0 = len(hrs)
        for d, a, e in zip(X["date"], X["armbar"].astype(int), X["exitbar"].astype(int)):
            u = UM[pd.Timestamp(d)]
            assert e < len(u)
            for mn in range(u[max(a - 5, 0)] // 60 * 60, u[e] + 1, 60):
                hrs.add(mn // 60)
        per[mode] = dict(trades=int(len(X)), new_hours=len(hrs) - n0, hours_total=len(hrs))
        print(f"{mode}: {len(X)} trades; hours so far {len(hrs)}", flush=True)
    cached = sum(1 for h in sorted(hrs) if A.hour_ticks(int(h)) is not None)
    print(f"union {len(hrs)} distinct UTC hours; {cached} cached, {len(hrs) - cached} missing", flush=True)
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    pd.Series(sorted(hrs), name="utc_hour").to_csv(out, index=False)
    print(f"wrote {out}", flush=True)
    return per


if __name__ == "__main__":
    main(sys.argv[1])
