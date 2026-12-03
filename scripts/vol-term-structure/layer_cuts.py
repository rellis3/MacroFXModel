"""R2 layers from the cuts R1 flagged (book section 27). One layer per cut, each its own folder and switch:

  calm     C.OG regime (ATR(14) percentile vs 252 sessions, yesterday's close; low / normal / high)
  weekday  day of the week
  event    calendar tag (NFP / CPI / high / none); 'unknown' (no calendar, after 2026-07-02) stays at 1

Each: a multiplier per line (HL, O-H, O-L, |O-C|), quantile (p50/p75/p90) and label, fitted walk-forward (3 years before
each 6-month block, from 2020-10-01), plus a placebo (labels shuffled across days). Reads the base and its own
labels only. Writes layers/<name>/<I>.csv, score_<I>.json, meta.json. Verdict: "helps" only if the pinball range is
below 0, more than half the blocks are better, and the placebo's range covers 0 or is worse.

    python scripts/vol-term-structure/layer_cuts.py calm [INSTR ...]
"""
import sys

import numpy as np

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import layers as LY
import r1_residuals as R1

DESC = {"calm": "C.OG regime multiplier (low / normal / high, ATR(14) percentile vs 252 sessions at yesterday's close)",
        "weekday": "day-of-week multiplier", "event": "calendar multiplier (NFP / CPI / high / none; unknown = 1)"}


def labels(name, f):
    if name == "calm":
        return np.where(f["regime"].to_numpy() >= 0, np.array(R1.BANDS + [None], dtype=object)[f["regime"].to_numpy()], None)
    if name == "weekday":
        return f["date"].dt.dayofweek.to_numpy()
    if name == "event":
        return f["event"].to_numpy(dtype=object)
    raise ValueError(name)


def verdict(r):
    v, p = r["vs_base"], r["placebo_vs_base"]
    if v is None:
        return "no data"
    nb, tot = (int(x) for x in v["blocks_better"].split("/"))
    helps = v["pinball_change_pct"][2] < 0 and nb > tot / 2 and (p is None or p["pinball_change_pct"][1] > -abs(v["pinball_change_pct"][0]) / 2)
    return "helps" if helps else ("hurts" if v["pinball_change_pct"][1] > 0 else "no clear change")


def run(name, inst):
    f = R1.frame(inst)
    f = f.copy()
    lab = labels(name, f)
    neutral = ("unknown",) if name == "event" else ()
    M, fits = LY.fit_cut(f, lab, neutral=neutral)
    P, _ = LY.fit_cut(f, lab, neutral=neutral, shuffle=True, seed=7)
    r = LY.write_layer(name, inst, f, M, fits, {"layer": name}, P)
    r["verdict"] = verdict(r)
    (LY.LDIR / name / f"score_{inst}.json").write_text(__import__("json").dumps(r, indent=1), encoding="utf-8")
    last = list(fits)[-1]
    print(f"{name} {inst}: {r['vs_base']['pinball_change_pct']} blocks {r['vs_base']['blocks_better']} | placebo "
          f"{r['placebo_vs_base']['pinball_change_pct']} -> {r['verdict']} | HL lines {[r['vs_base']['per_line_pct'][f'hl_p{t}'] for t in (50, 75, 90)]}", flush=True)
    return r


if __name__ == "__main__":
    name = sys.argv[1]
    insts = sys.argv[2:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    res = {i: run(name, i) for i in insts}
    LY.write_meta(name, {"layer": name, "what": DESC[name], "changes": "m_<line>_p<q> multipliers, one per line (HL, O-H, O-L, |O-C|) and quantile (p50, p75, p90)",
                         "fit": "walk-forward, 3 years before each 6-month block from 2020-10-01; forward rows (from 2026-12-04) use the 3 years to 2026-12-03",
                         "placebo": "labels shuffled across days", "default": "off",
                         "verdict": {i: r["verdict"] for i, r in res.items()}, "forward_holdout_from": "2026-12-04"})
