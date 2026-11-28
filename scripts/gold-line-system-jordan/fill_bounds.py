"""Same-minute fill bounds (post-hoc, descriptive; 2026-11-28). Usage: python fill_bounds.py <repo root> base|pess|next.
base = the tested rule (arming-minute fill only if the minute CLOSES back through: uses the close, unknowable at the fill);
pess = every arming minute counts as filled at the line (stop still checked in that minute); next = never fill in the
arming minute. Live truth lies between pess and base; tick data decides."""
import sys, types, numpy as np
from pathlib import Path
src_p = Path(sys.argv[1]) / "scripts/gold-line-system-jordan/entry_rules.py"
src = src_p.read_text(encoding="utf-8")
a = "hit_f = (C[j] <= lv) if same else (Lo[j] <= lv)"
b = "hit_f = (C[j] >= lv) if same else (H[j] >= lv)"
assert a in src and b in src
mode = sys.argv[2]
if mode == "pess":   # every arming bar counts as filled at the line (stop still checked on that bar)
    src = src.replace(a, "hit_f = True if same else (Lo[j] <= lv)").replace(b, "hit_f = True if same else (H[j] >= lv)")
elif mode == "next":  # never fill on the arming bar; only from the next minute on
    src = src.replace(a, "hit_f = False if same else (Lo[j] <= lv)").replace(b, "hit_f = False if same else (H[j] >= lv)")
m = types.ModuleType("er"); m.__file__ = str(src_p); exec(compile(src, str(src_p), "exec"), m.__dict__)
W, DV, Dold, tick, nsess, costs, floor, stops, sess = m.setup()
for z in (-1e9, 2.0):
    ign, cs, lab = m.VARIANTS["fill_any"]
    X, c = m.run_var(sess, stops, costs, floor, ign, cs, zmin=z)
    for nm, msk in (("IS", X.date.dt.year <= 2022), ("OOS", X.date.dt.year > 2022)):
        x = X[msk]; r = np.sort(x.R.to_numpy())[::-1]; k = int(np.ceil(.01 * len(r)))
        print(f"{mode:5s} vwap{'2' if z > 0 else '-'} {nm:3s} n {len(x):4d} R/trade {x.R.mean():+.3f} total {x.R.sum():+6.0f} w/o top1% {r[k:].sum():+6.0f}", flush=True)
