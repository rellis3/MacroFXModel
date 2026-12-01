import json, csv
from pathlib import Path
T = Path(__file__).resolve().parents[2] / Path("analysis/output/vol-term-structure-surface/tables")
out = []
for n in ["EURUSD", "GBPUSD", "GOLD", "NQ"]:
    for r in json.loads((T / f"c3_sweep_{n}.json").read_text())["review"]:
        row = {"instrument": n, "sweep": r["sweep"], "set": r["set"], "outcome": r["outcome"], "window_min": r["window_min"],
               "span": r["span"], "lag": r["lags"]}
        p = r.get("pooled")
        if not p:
            row["note"] = r.get("skipped", "too few rows"); out.append(row); continue
        row.update(n_review=p["n"], shares=r.get("shares_review"), n_blocks=r["n_blocks"])
        layers = [k[5:] for k in p if k.startswith("lift_")]
        cog = [L for L in layers if L in ("dist", "speed", "accel")]
        top = cog[-1]
        row["cog_lift"], row["cog_lo"], row["cog_hi"] = p["lift_" + top]
        row["cog_blocks_pos"] = r["blocks_pos"][top]
        row["dist_lift"] = p["lift_dist"][0]
        for L in layers[1:]:
            row[f"adds_{L}"] = p["adds_" + L][0]
        row["ours_price_adds"], row["ours_lo"], row["ours_hi"] = p["adds_price"]
        row["total_lift"] = p["lift_price"][0]
        out.append(row)
json.dump(out, open(T / "c3_grid_review.json", "w"), indent=0)
print(len(out), "rows")
ok = [r for r in out if "cog_lift" in r]
for oc in ("vol_expansion", "which_way"):
    print("\n==", oc, "sweep A, top by COG-layer lift (lower bound > 0 count per instrument)")
    for n in ["EURUSD", "GBPUSD", "GOLD", "NQ"]:
        rr = [r for r in ok if r["instrument"] == n and r["outcome"] == oc and r["sweep"] == "A"]
        pos = sum(r["cog_lo"] > 0 for r in rr)
        best = sorted(rr, key=lambda r: -r["cog_lift"])[:3]
        print(f" {n}: {pos}/{len(rr)} with interval above 0; top:", "; ".join(f"{r['set']} {r['window_min']}m {r['cog_lift']:+.1f} [{r['cog_lo']:+.1f},{r['cog_hi']:+.1f}] {r['cog_blocks_pos']}/{r['n_blocks']}" for r in best))
print("\n== sweep B: accel adds by span x lag (mean over 4 cells), per instrument")
for n in ["EURUSD", "GBPUSD", "GOLD", "NQ"]:
    rr = [r for r in ok if r["instrument"] == n and r["sweep"] == "B"]
    g = {}
    for r in rr: g.setdefault((r["span"], r["lag"]), []).append((r["adds_speed"], r["adds_accel"]))
    print(" ", n, " ".join(f"s{s}/l{l}: spd{sum(a for a,_ in v)/len(v):+.2f} acc{sum(b for _,b in v)/len(v):+.2f}" for (s, l), v in sorted(g.items())))
