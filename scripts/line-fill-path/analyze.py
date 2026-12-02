"""line-fill-path analysis: the path after each fill, real lines vs the 20 fake-line runs.

    python scripts/line-fill-path/analyze.py SYM      -> analysis/output/line-fill-path/summary_<SYM>.json, report_<SYM>.txt

Per trade (futures minute bars from the minute AFTER the fill, so nothing inside the fill minute is assumed):
  progress  = furthest move toward the VWAP target before the exit / distance from entry to target (1 = reached)
  reach_X   = progress >= X before the exit (X = 25 / 50 / 75 / 100%); a target exit counts as 100%
  day_reach = VWAP target touched at any time before 22:00 London, ignoring the stop
  mfe_R / mae_R = best / worst move in R (stop distance) before the exit
"""
import sys, json
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT)); sys.path.insert(0, str(ROOT / "scripts/ladder-v2"))
import ladder as L  # noqa: E402

OUT = ROOT / "analysis/output/line-fill-path"
SEED, B, BLOCK, IS_END = 20261201, 2000, 63, 2022
SHORT_FAM = ("hlH", "cup")                     # lines faded short: HL projection up, Close+
LEVELS = [f"{f}{t}" for f in ("oh", "ol", "cup", "cdn", "hlH", "hlL") for t in ("50", "75", "90")]


def short_of(k):
    return LEVELS[int(k)][:-2] in ("oh",) + SHORT_FAM


def paths(sym, X):
    m = L.load_m1(sym, "F", "unadj")
    u = (m.index.as_unit("s").asi8 // 60)
    H, Lo = m["high"].to_numpy(float), m["low"].to_numpy(float)
    lt = m.index.tz_convert("Europe/London")
    pos = pd.Series(np.arange(len(u)), index=u)
    end_u = {}
    for d in pd.to_datetime(X["date"]).dt.normalize().unique():
        e = pd.Timestamp(d).tz_localize("Europe/London") + pd.Timedelta(hours=22)
        end_u[d] = int(e.tz_convert("UTC").timestamp() // 60)
    rows = []
    for r in X.itertuples(index=False):
        sh = short_of(r.k); dist = abs(r.tp - r.entry); S = r.S
        i0 = pos.get(int(r.fill_u) + 1); i1 = pos.get(int(r.exit_u))
        ie = np.searchsorted(u, end_u[pd.Timestamp(r.date).normalize()])
        fav = adv = 0.0; dayhit = False
        if i0 is not None and i1 is not None and i1 >= i0:
            hh, ll = H[i0:i1 + 1].max(), Lo[i0:i1 + 1].min()
            fav = (r.entry - ll) if sh else (hh - r.entry)
            adv = (hh - r.entry) if sh else (r.entry - ll)
        if i0 is not None and ie > i0:
            dayhit = bool((Lo[i0:ie].min() <= r.tp) if sh else (H[i0:ie].max() >= r.tp))
        prog = 1.0 if r.oc == 0 else (min(max(fav, 0) / dist, 1.0) if dist > 0 else np.nan)
        rows.append((prog, max(fav, 0) / S, max(adv, 0) / S, dayhit or r.oc == 0))
    P = pd.DataFrame(rows, columns=["progress", "mfe_R", "mae_R", "day_reach"], index=X.index)
    return pd.concat([X.reset_index(drop=True), P.reset_index(drop=True)], axis=1)


def stats(X):
    if not len(X):
        return {}
    o = {f"reach_{int(x * 100)}": float((X.progress >= x).mean() * 100) for x in (0.25, 0.5, 0.75, 1.0)}
    o.update(target=float((X.oc == 0).mean() * 100), stop=float((X.oc == 1).mean() * 100),
             time=float((X.oc == 3).mean() * 100), day_reach=float(X.day_reach.mean() * 100),
             mfe_R=float(X.mfe_R.median()), mae_R=float(X.mae_R.median()), R=float(X.R.mean()), n=int(len(X)),
             stopped_progress_median=float(X.progress[X.oc == 1].median()) if (X.oc == 1).any() else np.nan)
    return o


def boot_ci(X, key, rng):
    days = sorted(X.date.unique()); n = len(days)
    if n < 2 * BLOCK:
        return [np.nan, np.nan]
    g = {d: X[X.date == d] for d in days}
    nb = int(np.ceil(n / BLOCK)); out = np.empty(B)
    for b in range(B):
        ii = (rng.integers(0, n - BLOCK + 1, nb)[:, None] + np.arange(BLOCK)).ravel()[:n]
        Z = pd.concat([g[days[i]] for i in ii])
        out[b] = stats(Z)[key]
    return np.percentile(out, [5, 95]).tolist()


def main(sym):
    rng = np.random.default_rng(SEED)
    R = pd.read_parquet(OUT / f"trades_{sym}_base.parquet")
    F = pd.read_parquet(OUT / f"fakes_{sym}.parquet")
    R["date"] = pd.to_datetime(R["date"]); F["date"] = pd.to_datetime(F["date"])
    R = paths(sym, R); F = paths(sym, F)
    R.to_parquet(OUT / f"paths_{sym}_real.parquet"); F.to_parquet(OUT / f"paths_{sym}_fake.parquet")
    res = {"sym": sym, "seed": SEED}
    keys = ["reach_25", "reach_50", "reach_75", "reach_100", "target", "stop", "day_reach", "mfe_R", "mae_R", "R"]
    for samp, sel in (("OOS", lambda X: X[X.date.dt.year > IS_END]), ("IS", lambda X: X[X.date.dt.year <= IS_END])):
        r = stats(sel(R)); fr = [stats(sel(F[F.perm == p])) for p in sorted(F.perm.unique())]
        fake = {k: dict(mean=float(np.mean([f[k] for f in fr if f])), p95=float(np.percentile([f[k] for f in fr if f], 95)),
                        p5=float(np.percentile([f[k] for f in fr if f], 5))) for k in keys}
        res[samp] = dict(real=r, fake=fake)
        if samp == "OOS":
            res[samp]["ci"] = {k: boot_ci(sel(R), k, rng) for k in ("reach_50", "reach_100", "mfe_R", "day_reach")}
    # gates (prereg): OOS real above the fake p95 on reach_50 and target; real mfe_R above the fake p95; and IS same direction
    o, i = res["OOS"], res["IS"]
    g = dict(G1=o["real"]["reach_50"] > o["fake"]["reach_50"]["p95"], G2=o["real"]["target"] > o["fake"]["target"]["p95"],
             G3=o["real"]["mfe_R"] > o["fake"]["mfe_R"]["p95"],
             G4=(i["real"]["reach_50"] > i["fake"]["reach_50"]["mean"]) and (i["real"]["target"] > i["fake"]["target"]["mean"]))
    res["gates"] = {k: bool(v) for k, v in g.items()}
    json.dump(res, open(OUT / f"summary_{sym}.json", "w"), indent=1, default=float)
    lines = [f"{sym}: real vs 20 fake-line runs (fake mean / p95), Jordan's VWAP target frozen at the fill"]
    for samp in ("IS", "OOS"):
        r, f = res[samp]["real"], res[samp]["fake"]
        lines.append(f" {samp} n {r['n']}: " + " | ".join(f"{k} {r[k]:.2f} ({f[k]['mean']:.2f}/{f[k]['p95']:.2f})" for k in keys))
    lines.append(f" OOS CI {res['OOS']['ci']}  gates {res['gates']}  stopped trades' median progress {res['OOS']['real']['stopped_progress_median']:.2f}")
    (OUT / f"report_{sym}.txt").write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines), flush=True)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
