"""Control: replace every real day by one vol-clock shuffle of itself, run the same pipeline. Expect ~0 INFORMATIVE."""
import sys, json, numpy as np
import run as M
out = {}
for inst in sys.argv[1:]:
    path, fh, cls = M.INSTR[inst]
    df = M.load_m1(path)
    rng = np.random.default_rng([M.SEED, 99])
    days = M.build_days(df, "L")
    prof = M.slot_profile(days)
    fake = [M.shuffle(d, prof, rng) for d in days]
    res = M.run_frame(fake, "L", cls, M.load_lines(fh), rng, print)
    rows = M.aggregate(res, rng)
    lab = {}
    for r in rows: lab[r["label"]] = lab.get(r["label"], 0) + 1
    gaps = [abs(r["gap"]) for r in rows if r["n"] >= 100 and r["gap"] == r["gap"]]
    out[inst] = dict(labels=lab, median_abs_gap=float(np.median(gaps)), p95_abs_gap=float(np.quantile(gaps, .95)),
                     informative=[(r["key"], round(r["gap"], 3)) for r in rows if r["label"] == "INFORMATIVE"])
    print(inst, out[inst]["labels"], round(out[inst]["median_abs_gap"], 4), round(out[inst]["p95_abs_gap"], 4), out[inst]["informative"][:6])
json.dump(out, open(M.OUT + "/control_null.json", "w"), indent=1)
