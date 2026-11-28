"""Close-confirm entry (exploratory, 2026-11-28, owner's idea). Same as the tested system except the fill: after the
poke arms the line, wait for a 1-minute candle (the arming minute included) to CLOSE back inside the line, then enter
at the NEXT minute's open. Stop = rolling-MAE stop from the actual entry; target VWAP +/- 0.5 sigma_v fixed at the
entry minute (VWAP of the bars before it); cancel at 1.2x stop beyond if no close back. No intrabar lookahead.
    python scripts/gold-line-system-jordan/close_confirm.py [n_fake]
"""
import sys, types, re, json
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parents[2]
src_p = ROOT / "scripts/gold-line-system-jordan/entry_rules.py"
s = src_p.read_text(encoding="utf-8")
rep = [("hit_f = (C[j] <= lv) if same else (Lo[j] <= lv)", "hit_f = (C[j] <= lv) and (j + 1 < n)"),
       ("hit_f = (C[j] >= lv) if same else (H[j] >= lv)", "hit_f = (C[j] >= lv) and (j + 1 < n)"),
       ("            e = lv\n            if not same:\n                if ss and O[j] < lv: e = O[j]\n                if (not ss) and O[j] > lv: e = O[j]\n",
        "            e = O[j + 1]\n"),
       ("((e - VB[j]) if ss else (VB[j] - e)) / sv", "((e - VB[j + 1]) if ss else (VB[j + 1] - e)) / sv"),
       ("entry = fe; sd = S_[fk]; fbar = j;", "entry = fe; sd = S_[fk]; fbar = j + 1;"),
       ("        TP = tp\n        ex, oc = manage(O, H, Lo, C, j, n,", "        TP = tp\n        ex, oc = manage(O, H, Lo, C, j + 1, n,")]
s = s.replace("\r\n", "\n")
for a, b in rep:
    assert s.count(a) == 1, a; s = s.replace(a, b)
s, k = re.subn(r"tp = VB\[j\]", "tp = VB[j + 1]", s); assert k == 3
m = types.ModuleType("er"); m.__file__ = str(src_p); exec(compile(s, str(src_p), "exec"), m.__dict__)
OUT = ROOT / "analysis/output/gold-line-system-jordan"
NF = int(sys.argv[1]) if len(sys.argv) > 1 else 30
W, DV, Dold, tick, nsess, costs, floor, stops, sess = m.setup()
rng = np.random.default_rng(m.SEED); ign, cs, _ = m.VARIANTS["fill_any"]
res, lines = {}, []
for nm, z in (("close_confirm", -1e9), ("close_confirm__vwap2", 2.0)):
    X, cnt = m.run_var(sess, stops, costs, floor, ign, cs, zmin=z)
    a = m.S.summarise(X, rng, nm); o = X[X["date"].dt.year > m.IS_END]
    a.update(OOS_tot_wo_top1=m.J.top_cut(o.R.to_numpy(), 0.01), counts=cnt,
             by_year=X.groupby(X["date"].dt.year).R.agg(["count", "mean"]).round(3).reset_index().values.tolist())
    res[nm] = a
prng = np.random.default_rng(m.SEED + 1); yrs = W["date"].dt.year.to_numpy(); pl = {k: [] for k in res}
for p in range(NF):
    perm = np.arange(nsess)
    for y in np.unique(yrs):
        mm = yrs == y; perm[mm] = prng.permutation(perm[mm])
    spp = m.S.R.rolling_stops(m.S.R.touches(Dold, W, perm), nsess, "usd", wins=["3m"]); sp_ = m.S.prep(DV, W, perm)
    for nm, z in (("close_confirm", -1e9), ("close_confirm__vwap2", 2.0)):
        Xp, _ = m.run_var(sp_, spp, costs, floor, ign, cs, zmin=z); pl[nm].append(float(Xp.R[Xp["date"].dt.year > m.IS_END].mean()))
    print(f"fake {p + 1}/{NF}", flush=True)
for nm, a in res.items():
    a.update(fake_mean=float(np.mean(pl[nm])), fake_p95=float(np.percentile(pl[nm], 95)), fake_rank=float((np.array(pl[nm]) < a["OOS_R"]).mean()))
    lines.append(f"{nm:22s} IS {a['IS_R']:+.3f} (n {a['IS_n']}) | OOS {a['OOS_R']:+.3f} [{a['OOS_lo']:+.3f},{a['OOS_hi']:+.3f}] n {a['OOS_n']} "
                 f"total {a['OOS_totR']:+.1f}R w/o top1% {a['OOS_tot_wo_top1']:+.1f}R gross {a['OOS_gross']:+.3f} PF {a['OOS_pf']:.2f} "
                 f"| fake {a['fake_mean']:+.3f} p95 {a['fake_p95']:+.3f} rank {100 * a['fake_rank']:.0f}% | {a['counts']}\n  by year {a['by_year']}")
print("\n".join(lines))
json.dump({"seed": m.SEED, "n_fake": NF, "variants": res, "fake": pl}, open(OUT / "close_confirm.json", "w"), indent=1, default=float)
(OUT / "close_confirm_log.txt").write_text("\n".join(lines), encoding="utf-8")
