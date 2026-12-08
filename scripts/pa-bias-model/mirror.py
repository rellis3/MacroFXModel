"""pa-bias-model mirror (prereg H1 THE MIRROR, A1 item 5): permute fz5 in 20-date blocks within each instrument, refit B
walk-forward, score the paired statistic against the (real) drift side. 100 permutations per class.
Run: python scripts/pa-bias-model/mirror.py [classes...]  -> analysis/output/pa-bias-model/mirror_<cls>.json"""
import json
import sys

import numpy as np
import pandas as pd

import model as M

N = 100


def permute(P, rng):
    P = P.sort_values(["inst", "date"]).copy()
    out = []
    for _, g in P.groupby("inst", sort=False):
        v = g.fz5.values
        blocks = [v[i:i + M.BLOCK] for i in range(0, len(v), M.BLOCK)]
        order = rng.permutation(len(blocks))
        out.append(np.concatenate([blocks[i] for i in order]))
    P["fz5"] = np.concatenate(out)
    return P


def main(classes):
    M.pb.below_normal()
    F = pd.read_parquet(M.OUT / "features.parquet")
    F["date"] = F.date.astype("datetime64[ns]")
    for cls in classes:
        rng = np.random.default_rng(M.SEED + {"fx": 1, "metal": 2, "index": 3}[cls])
        P0 = M.family_means(F[F.cls == cls].copy().reset_index(drop=True), cls)
        vals = []
        for i in range(N):
            P = permute(P0, rng).reset_index(drop=True)
            P["s_B"] = np.sign(M.fit_predict(P, cls) - 0.5).replace(0, np.nan)
            T = P[P.date.dt.year.isin(M.TEST_YEARS) & P.s_B.notna() & P.s_drift5.notna() & P.fz5.notna()]
            vals.append(float(((T.s_B - T.s_drift5) * T.fz5).mean()))
            if i % 10 == 9:
                print(cls, i + 1, flush=True)
        real = json.loads((M.OUT / "results.json").read_text())["cells"][f"B:{cls}"]["paired"]
        res = {"cls": cls, "n_perm": N, "real": real, "perm_mean": float(np.mean(vals)), "perm_p2.5": float(np.percentile(vals, 2.5)),
               "perm_p97.5": float(np.percentile(vals, 97.5)), "real_pctile": float((np.array(vals) < real).mean()), "perm": vals}
        (M.OUT / f"mirror_{cls}.json").write_text(json.dumps(res, indent=1))
        print({k: v for k, v in res.items() if k != "perm"}, flush=True)


if __name__ == "__main__":
    main(sys.argv[1:] or ["index", "metal", "fx"])
