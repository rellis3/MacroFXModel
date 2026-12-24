"""Scores value-migration-daily-nq-es as registered. Prereg: forge/VALUE_MIGRATION_DAILY_NQ_ES_PREREG.md. Writes results.json and days_<SYM>.csv."""
import json, subprocess, sys, datetime as dt
from pathlib import Path
import numpy as np, pandas as pd
from scipy.stats import norm
sys.path.insert(0, str(Path(__file__).parent))
import lib as L
B, BLOCK, SPLIT = 2000, 20, pd.Timestamp("2020-12-31")
BAR = {"poc": .08, "value": .09, "edge": .07}
rng = np.random.default_rng(L.SEED)


def blocks(n):
    k = int(np.ceil(n / BLOCK)); st = rng.integers(0, n, (B, k)); return ((st[:, :, None] + np.arange(BLOCK)) % n).reshape(B, -1)[:, :n]


def boot(fn, IDX):
    est = float(fn(slice(None))); b = np.array([fn(ix) for ix in IDX]); b = b[np.isfinite(b)]; se = float(b.std())
    return dict(est=est, lo=float(np.percentile(b, 2.5)), hi=float(np.percentile(b, 97.5)), se=se, p=float(2 * norm.sf(abs(est / se))))


def mean(x, IDX): return boot(lambda ix: np.nanmean(x[ix]), IDX) | dict(n=int(np.isfinite(x).sum()))


def excess(side, r, okr, IDX):
    """Signed mean minus what the same mix of longs and shorts earns from drift: mean(side*r) - mean(side)*mean(r over all scoreable days)."""
    on = np.where((side != 0) & np.isfinite(r), 1.0, np.nan); sr, sd, a = side * r * on, side * on, np.where(okr, r, np.nan)
    return boot(lambda ix: np.nanmean(sr[ix]) - np.nanmean(sd[ix]) * np.nanmean(a[ix]), IDX) | dict(n=int(np.nansum(on)))


def ols(y, X, IDX, k):
    def f(ix):
        a, b = X[ix], y[ix]; m = np.isfinite(a).all(1) & np.isfinite(b); return np.linalg.lstsq(np.c_[np.ones(m.sum()), a[m]], b[m], rcond=None)[0][k + 1]
    return boot(f, IDX)


def study(sym):
    s = L.load(sym); q = L.signals(s); r = L.returns(s); ok = s["ok"]; n = len(ok); IDX = blocks(n); late = np.asarray(s["days"] > SPLIT)
    cost = L.COST[sym] / s["sig"]; R = r["close"]; S, X, D = {}, {}, {}
    trade = lambda sd, h="close", mult=1: np.where(sd != 0, sd * r[h] - mult * cost, np.nan)
    for k in ("poc", "value"):
        sd = q[k]; x = trade(sd); c = mean(x, IDX) | dict(gross=float(np.nanmean(trade(sd, mult=0))), points=float(np.nanmean(x * s["sig"])), win=float((x[np.isfinite(x)] > 0).mean()), bar=BAR[k])
        c["vs_drift"] = excess(sd, R, ok, IDX)
        tw = np.where(sd != 0, q["twin"] * R - cost * (q["twin"] != 0), np.nan); c["vs_twin"] = boot(lambda ix: np.nanmean(x[ix]) - np.nanmean(tw[ix]), IDX) | dict(twin=float(np.nanmean(tw)), disagree=int(((sd != 0) & (sd != q["twin"])).sum()))
        c["always_long_same_days"] = float(np.nanmean(np.where(sd != 0, R - cost, np.nan)))
        c["halves"] = [float(np.nanmean(x[~late])), float(np.nanmean(x[late]))]; c["double_cost"] = float(np.nanmean(trade(sd, mult=2)))
        c["years"] = {int(y): [int(np.isfinite(x[s["days"].year == y]).sum()), round(float(np.nanmean(x[s["days"].year == y])), 3)] for y in sorted(set(s["days"][ok].year))}
        i = np.flatnonzero(ok); sh = [np.nanmean(np.where(np.roll(sd[i], z) != 0, np.roll(sd[i], z) * R[i] - cost[i], np.nan)) for z in range(20, len(i) - 20)]
        c["shift_placebo"] = dict(mean=float(np.mean(sh)), p95=float(np.percentile(sh, 95)), rank=float((np.array(sh) < c["est"]).mean()))
        S[f"{sym}-{k}"] = c; D[f"{sym}-mirror-{k}"] = float(np.nanmean(trade(-sd)))
        for h in ("1030", "1200", "globex", "2day"): X[f"{sym}-{k}-{h}"] = excess(sd, r[h], ok, IDX)
        for nm, m in (("long", sd > 0), ("short", sd < 0)): X[f"{sym}-{k}-{nm}"] = excess(np.where(m, sd, 0), R, ok, IDX)
    for k in ("twin", "separate", "large", "run2", "tickpoc", "timepoc"): X[f"{sym}-{k}-close"] = excess(q[k], R, ok, IDX)
    X[f"{sym}-slope-poc-given-price"] = ols(R, np.c_[s["x_poc"], s["x_px"]], IDX, 0)
    dis = np.where(q["poc"] != q["twin"], q["poc"], 0); X[f"{sym}-poc-against-price"] = excess(dis, R, ok, IDX)
    # the prior value edge, first touch, in the direction of the bias
    sd = q["poc"]; j = L.edge_touch(s, sd); a = L.race(s, sd, j); ys = [L.race(s, sd, L.edge_touch(s, sd, z)) for z in L.SHIFTS]
    f = lambda ix: np.nanmean(a[ix]) - np.mean([np.nanmean(y[ix]) for y in ys]); c = boot(f, IDX) | dict(n=int((j > 0).sum()), rate=float(np.nanmean(a)), lines={str(z): round(float(np.nanmean(y)), 4) for z, y in zip(L.SHIFTS, ys)}, bar=BAR["edge"])
    c["net60"] = mean(L.edge_net(s, sd, j, 60), IDX); c["halves"] = [float(f(~late)), float(f(late))]; S[f"{sym}-edge"] = c
    X[f"{sym}-edge-net-close"] = mean(L.edge_net(s, sd, j, None), IDX)
    pd.DataFrame(dict(day=s["days"].strftime("%Y-%m-%d"), poc=q["poc"], value=q["value"], twin=q["twin"], sig=s["sig"], open=s["O"][:, L.OPEN], close=s["cl"], ret=R, touch_min=np.where(j > 0, j - L.OPEN, -1), race=a))[ok].round(5).to_csv(L.OUT / f"days_{sym}.csv", index=False)
    return S, X, D, s["info"] | dict(scoreable=int(ok.sum()))


def judge(S):
    o = sorted(S, key=lambda k: S[k]["p"]); run = 0
    for z, k in enumerate(o): run = max(run, min(1, S[k]["p"] * (len(S) - z))); S[k]["holm"] = run
    for k, c in S.items():
        if k.endswith("edge"): c["gates"] = {"E1 holds more often than shifted lines (Holm)": c["est"] > 0 and c["holm"] < .05, "E2 both halves": min(c["halves"]) > 0, "E3 net 60 minutes above zero": c["net60"]["lo"] > 0}
        else: c["gates"] = {"G1 net above zero (Holm)": c["est"] > 0 and c["holm"] < .05, "G2 beats its own drift": c["vs_drift"]["lo"] > 0, "G3 beats the price twin": c["vs_twin"]["lo"] > 0,
                            "G4 both halves": min(c["halves"]) > 0, "G5 positive at double cost": c["double_cost"] > 0}
        c["verdict"] = "validated" if all(c["gates"].values()) else "null" if c["hi"] < c["bar"] else "underpowered"


def word(v): return "validated" if "validated" in v else "null" if all(x == "null" for x in v) else "underpowered"


def main():
    S, X, D, info = {}, {}, {}, {}
    sha = subprocess.run(["git", "log", "-1", "--format=%h", "--", "forge/VALUE_MIGRATION_DAILY_NQ_ES_PREREG.md"], cwd=L.ROOT, capture_output=True, text=True).stdout.strip(); assert sha, "the prereg is not committed: refusing to score"
    for sym in ("NQ", "ES"):
        a, b, c, info[sym] = study(sym); S |= a; X |= b; D |= c
    judge(S); ks = sorted(X, key=lambda k: X[k]["p"]); m = max([z for z, k in enumerate(ks, 1) if X[k]["p"] <= .10 * z / len(ks)], default=0)
    for z, k in enumerate(ks, 1): X[k]["bh"] = z <= m
    cnt = json.loads((L.OUT / "count.json").read_text())
    for k, c in S.items(): y, h = k.split("-"); c["mde"] = cnt[y]["edge_mde_pp"] / 100 if h == "edge" else cnt[y][h]["mde"]
    ve = {"bias": word([c["verdict"] for k, c in S.items() if not k.endswith("edge")]), "edge": word([c["verdict"] for k, c in S.items() if k.endswith("edge")])}
    res = dict(id="value-migration-daily-nq-es", verdict=ve["bias"], verdicts=ve, ranAt=dt.datetime.now(dt.timezone.utc).isoformat(), seed=L.SEED, B=B, block=BLOCK, prereg="forge/VALUE_MIGRATION_DAILY_NQ_ES_PREREG.md", preregCommit=sha, branch="main",
               window=[L.V.START, L.V.LAST_DAY], data=info, cells=[dict(name=k, **c) for k, c in S.items()], secondary=X, descriptive=D)
    (L.OUT / "results.json").write_text(json.dumps(res, indent=1, default=lambda o: o.item())); print("VERDICTS", ve, info)
    for k, c in S.items(): print(k, json.dumps(c, default=lambda o: round(o.item(), 4)))
    for k in ks: print(k, {a: (round(b, 4) if isinstance(b, float) else b) for a, b in X[k].items()})
    print(D)


if __name__ == "__main__": main()
