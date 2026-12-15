"""BE10 part 3 (book section 54): does price REACT at the lines, and more at C.OG's lines than at ours?

Fair measure, the same for both line sets: from the minute after a touch, which comes first, price D x the day's sigma back the way it came
(bounce) or D beyond the line (carries on)? Equal distances, so a line that does nothing gives about half, however wide its set is.
(Same bar = not counted; undecided by the session end = not counted.) Compared with FAKE lines: the same day's whole set scaled by one
random factor, 0.75-0.93 or 1.07-1.33, REPS times. Excess = bounce share at the real lines minus at the fake ones. Close and Proj
lines only (the open is the same line in both sets). Sigma is our stored daily forecast for both sets, so D is the same distance.

    python scripts/vol-term-structure/be10_reaction.py GOLD qlike|cog        writes data/be10/react_<set>_<I>.npz
    python scripts/vol-term-structure/be10_reaction.py SUMMARY               tables/be10_reaction.json
"""
import json
import os
import sys

NAME, LS = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "qlike")
os.environ["VTS_U1_LINES"], os.environ["VTS_U1_EOFF"] = LS, "1"
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import c1_calibration as C1  # noqa: E402
import u1_levels as U1  # noqa: E402

DS, REPS, TRIO = (0.1, 0.2, 0.3), 20, ("GOLD", "EURUSD", "NQ")
OUT, TAB = U1.SURF / "data" / "be10", U1.TABLES / "be10_reaction.json"


def counts(X, fc, ret):
    """per session: [bounces, decided] for each D."""
    T = U1.build(X, fc, ret=ret)
    T = T[T.fam != "open"]
    op, sig = fc["open"].to_numpy(), fc["pit_sig_daily"].to_numpy() / 100
    out = np.zeros((len(op), len(DS), 2))
    for s, g in T.groupby("s"):
        hi, lo = np.where(np.isfinite(X["hi"][s]), X["hi"][s], -np.inf), np.where(np.isfinite(X["lo"][s]), X["lo"][s], np.inf)
        for m, side, lv in zip(g.m.to_numpy(), g.side.to_numpy(), g.lv_pct.to_numpy()):
            L, ts, h, l = op[s] * (1 + lv / 100), (-side if ret else side), hi[m + 1:], lo[m + 1:]
            for i, d in enumerate(DS):
                w = d * sig[s] * op[s]
                up, dn = h >= L + w, l <= L - w
                a, b = (up.argmax() if up.any() else 10**6), (dn.argmax() if dn.any() else 10**6)
                if a == b:
                    continue
                out[s, i, 1] += 1
                out[s, i, 0] += (b < a) if ts > 0 else (a < b)
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    C1.LOG = U1.C3B.LOG = open(os.devnull, "w")
    X = C1.features(NAME)
    fc = U1.lines(NAME, X["dates"])
    fc[np.asarray(X["dates"] < np.datetime64("2018-01-01"))] = np.nan         # his replica starts 2018: same days for both sets
    W = [c for c in fc.columns if c not in ("open", "pit_sig_daily")]
    rng = np.random.default_rng(20261215)             # same factors for both line sets
    res = {}
    for tag, ret in (("inside", False), ("return", True)):
        res[f"{tag}_real"] = counts(X, fc, ret)
        fake = np.zeros_like(res[f"{tag}_real"])
        for _ in range(REPS):
            u = rng.random(len(fc))
            k = np.where(u < 0.5, 0.75 + 0.36 * u, 1.07 + 0.52 * (u - 0.5))
            f = fc.copy()
            f[W] = f[W].mul(k, axis=0)
            fake += counts(X, f, ret)
        res[f"{tag}_fake"] = fake
    np.savez_compressed(OUT / f"react_{LS}_{NAME}.npz", dates=np.asarray(X["dates"], "datetime64[D]"), **res)
    print(NAME, LS, "reaction done", flush=True)


def summary():
    out = {}
    for n in TRIO:
        Z = {l: np.load(OUT / f"react_{l}_{n}.npz") for l in ("cog", "qlike")}
        assert (Z["cog"]["dates"] == Z["qlike"]["dates"]).all()
        S = len(Z["cog"]["dates"])
        K = np.random.default_rng(20261215).integers(0, S, (2000, S))
        for t in ("inside", "return"):
            for i, d in enumerate(DS):
                o, bs = {}, {}
                for l, nm in (("cog", "his"), ("qlike", "ours")):
                    r, f = Z[l][f"{t}_real"][:, i], Z[l][f"{t}_fake"][:, i]
                    sh = lambda a: 100 * a[..., 0] / a[..., 1]
                    bs[nm] = sh(np.stack([r[:, j][K].sum(1) for j in (0, 1)], -1)) - sh(np.stack([f[:, j][K].sum(1) for j in (0, 1)], -1))
                    o[nm] = {"n": int(r[:, 1].sum()), "bounce_pct": round(float(sh(r.sum(0))), 2), "fake_pct": round(float(sh(f.sum(0))), 2),
                             "excess_pp": round(float(sh(r.sum(0)) - sh(f.sum(0))), 2), "ci": [round(float(x), 2) for x in np.percentile(bs[nm], [2.5, 97.5])]}
                o["his_minus_ours_pp"] = round(o["his"]["excess_pp"] - o["ours"]["excess_pp"], 2)
                o["ci"] = [round(float(x), 2) for x in np.percentile(bs["his"] - bs["ours"], [2.5, 97.5])]
                out[f"{n} {t} D{d}"] = o
                print(n, t, d, json.dumps(o))
    TAB.write_text(json.dumps(out, indent=1), encoding="utf-8")


if __name__ == "__main__":
    summary() if NAME == "SUMMARY" else main()
