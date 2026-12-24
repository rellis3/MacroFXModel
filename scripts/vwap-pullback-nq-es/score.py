"""Scores vwap-pullback-nq-es as registered. Prereg: forge/VWAP_PULLBACK_NQ_ES_PREREG.md. Writes results.json and trades_<SYM>.csv."""
import json, subprocess, sys, datetime as dt
from pathlib import Path
import numpy as np, pandas as pd
from scipy.stats import norm
sys.path.insert(0, str(Path(__file__).parent))
import lib as L

B, BLOCK, SHIFTS = 2000, 20, (-0.5, -0.25, 0.25, 0.5)
BAR = {"60": 0.08, "close": 0.15}
SPLIT = pd.Timestamp("2020-12-31")
NCTL = 20
rng = np.random.default_rng(L.SEED)


def blocks(n):
    k = int(np.ceil(n / BLOCK)); st = rng.integers(0, n, (B, k))
    return ((st[:, :, None] + np.arange(BLOCK)) % n).reshape(B, -1)[:, :n]


def ci(fn, IDX):
    b = np.array([fn(ix) for ix in IDX]); b = b[np.isfinite(b)]
    return float(np.percentile(b, 2.5)), float(np.percentile(b, 97.5)), float(b.std())


def cell(x, IDX, bar=None):
    """Mean of x (NaN = no trade that session) with a session-block interval."""
    est = float(np.nanmean(x)); lo, hi, se = ci(lambda ix: np.nanmean(x[ix]), IDX)
    return dict(n=int(np.isfinite(x).sum()), est=est, lo=lo, hi=hi, se=se, p=float(2 * norm.sf(abs(est / se))))


def diff(x, y, IDX):
    f = lambda ix: np.nanmean(x[ix]) - np.nanmean(y[ix])
    est = float(np.nanmean(x) - np.nanmean(y)); lo, hi, se = ci(f, IDX)
    return dict(est=est, lo=lo, hi=hi, se=se, p=float(2 * norm.sf(abs(est / se))))


def col(s, mask, m, h, side=None, gross=False):
    side = s["side"] if side is None else side
    x = np.full(len(s["days"]), np.nan); i = np.flatnonzero(mask)
    x[i] = (L.outcome(s, i, m[i], side[i], h) - (0 if gross else L.COST[s["sym"]])) / s["sig"][i]
    return x


def shifted(s, base, h, gross=False):
    out = []
    for k in SHIFTS:
        j = L.first_touch(s, k); out.append(col(s, base & (j > 0), j + 1, h, gross=gross))
    return out


def sdiff(x, ys, IDX):
    f = lambda ix: np.nanmean(x[ix]) - np.mean([np.nanmean(y[ix]) for y in ys])
    est = float(f(slice(None))); lo, hi, se = ci(f, IDX)
    return dict(est=est, lo=lo, hi=hi, se=se, p=float(2 * norm.sf(abs(est / se))), lines={str(k): round(float(np.nanmean(y)), 4) for k, y in zip(SHIFTS, ys)},
                n_lines={str(k): int(np.isfinite(y).sum()) for k, y in zip(SHIFTS, ys)})


def clock(s, setup, j, h):
    """Same minute, same side, on 20 random other scoreable sessions within 125 sessions that are not setups: mean per setup."""
    pool = np.flatnonzero(s["ok"] & ~setup); x = np.full(len(setup), np.nan)
    for i in np.flatnonzero(setup):
        c = rng.choice(pool[np.abs(pool - i) <= 125], NCTL)
        x[i] = np.mean((L.outcome(s, c, np.full(NCTL, j[i] + 1), np.full(NCTL, s["side"][i]), h) - L.COST[s["sym"]]) / s["sig"][c])
    return x


def stop_trade(s, setup, j):
    """Stop one band beyond VWAP as they stood when the touch bar opened; else the 15:59 close. Net R. Entry bar's own low counts."""
    x = np.full(len(setup), np.nan); st = 0
    for i in np.flatnonzero(setup):
        e = j[i] + 1; sd = s["side"][i]; px = s["O"][i, e]; stop = s["vwap"][i, j[i] - 1] - sd * s["band"][i, j[i] - 1]
        d = sd * (px - stop)
        if d < 4 * 0.25: continue
        adv = s["L"][i, e:] if sd > 0 else s["H"][i, e:]
        hit = np.flatnonzero(sd * (adv - stop) <= 0)
        out = sd * (min(s["O"][i, e + hit[0]] * sd, stop * sd) * sd) if len(hit) else sd * s["C"][i, -1]   # a gap through fills at the open
        st += bool(len(hit)); x[i] = (out - sd * px - L.COST[s["sym"]]) / d
    return x, st


def race(s, mask, j, q=0.25):
    """1 if price goes q day-moves with the trade before q against it (ties and neither: 0.5)."""
    x = np.full(len(mask), np.nan)
    for i in np.flatnonzero(mask):
        e = j[i] + 1; sd = s["side"][i]; px = s["O"][i, e]; w = q * s["sig"][i]
        fav = (s["H"][i, e:] - px) if sd > 0 else (px - s["L"][i, e:]); adv = (px - s["L"][i, e:]) if sd > 0 else (s["H"][i, e:] - px)
        a = np.flatnonzero(fav >= w); b = np.flatnonzero(adv >= w); a = a[0] if len(a) else 9999; b = b[0] if len(b) else 9999
        x[i] = 0.5 if a == b else float(a < b)
    return x


def confirm(s, setup, j):
    """Entry minute after the first close back on the trend side by a quarter band, within 30 minutes of the touch."""
    m = np.full(len(setup), -1)
    for i in np.flatnonzero(setup):
        k = np.arange(j[i], min(j[i] + 30, L.END - 61)); ok = s["side"][i] * (s["C"][i, k] - s["vwap"][i, k]) >= 0.25 * s["band"][i, k]
        if ok.any(): m[i] = k[ok.argmax()] + 1
    return m


def study(sym):
    s = L.load(sym); n = len(s["days"]); IDX = blocks(n); j = L.first_touch(s); ok, tr = s["ok"], s["ok"] & s["trend"]
    setup = tr & (j > 0); late = (s["days"] > SPLIT).to_numpy() if hasattr(s["days"] > SPLIT, "to_numpy") else np.asarray(s["days"] > SPLIT)
    scored, sec, desc = {}, {}, {}
    hold_m = np.full(n, L.OPEN)
    for h in ("60", "close"):
        H = L.HORIZONS[h]; x = col(s, setup, j + 1, H); g = col(s, setup, j + 1, H, gross=True)
        c = cell(x, IDX); c["gross"] = float(np.nanmean(g)); c["points"] = float(np.nanmean(x * s["sig"]))
        c["vs_shifted"] = sdiff(x, shifted(s, tr, H), IDX); ck = clock(s, setup, j, H)
        c["vs_clock"] = dict(diff(x, ck, IDX), control=float(np.nanmean(ck)))
        hd = col(s, tr, hold_m, H); c["vs_hold"] = dict(diff(x, hd, IDX), hold=float(np.nanmean(hd)))
        c["halves"] = [float(np.nanmean(x[~late])), float(np.nanmean(x[late]))]; c["double_cost"] = float(np.nanmean(x - L.COST[sym] / s["sig"]))
        c["years"] = {int(y): [int(np.isfinite(x[s["days"].year == y]).sum()), round(float(np.nanmean(x[s["days"].year == y])), 3)] for y in sorted(set(s["days"].year))}
        v = np.sort(x[np.isfinite(x)]); c["without_top1pct"] = float(v[:-max(1, len(v) // 100)].mean()); c["win"] = float((v > 0).mean()); c["bar"] = BAR[h]
        scored[f"{sym}-{h}"] = c
        # secondary, one BH family
        lg, sh = setup & (s["side"] > 0), setup & (s["side"] < 0)
        sec[f"{sym}-long-{h}"] = diff(col(s, lg, j + 1, H), np.where(lg, ck, np.nan), IDX) | dict(net=float(np.nanmean(x[lg])), n=int(lg.sum()))
        sec[f"{sym}-short-{h}"] = diff(col(s, sh, j + 1, H), np.where(sh, ck, np.nan), IDX) | dict(net=float(np.nanmean(x[sh])), n=int(sh.sum()))
        od = ok & ~s["trend"] & (j > 0); y = col(s, od, j + 1, H)
        sec[f"{sym}-trend-minus-ordinary-{h}"] = diff(x, y, IDX) | dict(ordinary=float(np.nanmean(y)), n=int(od.sum()))
        fb = tr & (s["side"] * (s["C"][:, L.OPEN - 1] - s["vwap"][:, L.OPEN - 1]) > s["band"][:, L.OPEN - 1]); sec[f"{sym}-band-follow-{h}"] = cell(col(s, fb, hold_m, H), IDX)
        sec[f"{sym}-hold-overnight-{h}"] = cell(hd, IDX)
        cm = confirm(s, setup, j); sec[f"{sym}-confirmed-{h}"] = cell(col(s, setup & (cm > 0), cm, H), IDX)
        lim = np.full(n, np.nan); i = np.flatnonzero(setup); ln = s["vwap"][i, j[i] - 1]; sd = s["side"][i]
        fill = np.where(sd * (s["O"][i, j[i]] - ln) < 0, s["O"][i, j[i]], ln); e = L.END - 1 if H is None else np.minimum(j[i] + H, L.END - 1)
        lim[i] = (sd * (s["C"][i, e] - fill) - L.COST[sym]) / s["sig"][i]; sec[f"{sym}-limit-fill-{h}"] = cell(lim, IDX)
        desc[f"{sym}-mirror-{h}"] = float(np.nanmean(col(s, setup, j + 1, H, side=-s["side"])))
    for h in ("15", "30"): sec[f"{sym}-h{h}"] = cell(col(s, setup, j + 1, L.HORIZONS[h]), IDX)
    R, st = stop_trade(s, setup, j); sec[f"{sym}-stop-trade-R"] = cell(R, IDX) | dict(stopped=st)
    rc = race(s, setup, j); ys = []
    for k in SHIFTS:
        jj = L.first_touch(s, k); ys.append(race(s, tr & (jj > 0), jj))
    sec[f"{sym}-race-vs-shifted"] = sdiff(rc, ys, IDX) | dict(rate=float(np.nanmean(rc)), n=int(setup.sum()))
    i = np.flatnonzero(setup); fav, adv = [], []
    for q in i:
        e = j[q] + 1; sd = s["side"][q]; px = s["O"][q, e]; hi, lo = s["H"][q, e:].max() - px, px - s["L"][q, e:].min()
        fav.append((hi if sd > 0 else lo) / s["sig"][q]); adv.append((lo if sd > 0 else hi) / s["sig"][q])
    desc[f"{sym}-mfe-mae-median"] = [float(np.median(fav)), float(np.median(adv))]
    desc[f"{sym}-touch-minute-quartiles"] = [float(v) for v in np.percentile(j[i] - L.OPEN, [25, 50, 75])]
    pd.DataFrame(dict(day=s["days"][i].strftime("%Y-%m-%d"), side=s["side"][i], T=s["T"][i], touch_min=j[i] - L.OPEN, entry=s["O"][i, j[i] + 1], sig=s["sig"][i],
                      net60=col(s, setup, j + 1, 60)[i], netclose=col(s, setup, j + 1, None)[i])).round(5).to_csv(L.OUT / f"trades_{sym}.csv", index=False)
    return scored, sec, desc, s["info"]


def main():
    S, X, D, info = {}, {}, {}, {}
    for sym in ("NQ", "ES"):
        a, b, c, info[sym] = study(sym); S |= a; X |= b; D |= c
    order = sorted(S, key=lambda k: S[k]["p"]); run = 0
    for r, k in enumerate(order): run = max(run, min(1, S[k]["p"] * (len(S) - r))); S[k]["holm"] = run
    mde = json.loads((L.OUT / "count.json").read_text())
    for k, c in S.items():
        sym, h = k.split("-"); c["mde"] = mde[sym]["mde_" + h]
        c["gates"] = {"G1 net above zero (Holm)": c["est"] > 0 and c["holm"] < .05, "G2 beats shifted lines": c["vs_shifted"]["lo"] > 0, "G3 beats same-minute control": c["vs_clock"]["lo"] > 0,
                      "G4 beats holding overnight direction": c["vs_hold"]["est"] > 0, "G5 both halves positive": min(c["halves"]) > 0, "G6 positive at double cost": c["double_cost"] > 0}
        c["verdict"] = "validated" if all(c["gates"].values()) else "null" if c["hi"] < c["bar"] else "underpowered"
    ks = sorted(X, key=lambda k: X[k]["p"]); m = 0
    for r, k in enumerate(ks, 1):
        if X[k]["p"] <= .10 * r / len(ks): m = r
    for r, k in enumerate(ks, 1): X[k]["bh"] = r <= m
    vs = [c["verdict"] for c in S.values()]; V = "validated" if "validated" in vs else "null" if all(v == "null" for v in vs) else "underpowered"
    sha = subprocess.run(["git", "log", "-1", "--format=%h", "--", "forge/VWAP_PULLBACK_NQ_ES_PREREG.md"], cwd=L.ROOT, capture_output=True, text=True).stdout.strip()
    assert sha, "the prereg is not committed: refusing to score"
    res = dict(id="vwap-pullback-nq-es", verdict=V, ranAt=dt.datetime.now(dt.timezone.utc).isoformat(), seed=L.SEED, B=B, block=BLOCK, prereg="forge/VWAP_PULLBACK_NQ_ES_PREREG.md",
               preregCommit=sha, branch="main", window=[L.START, L.LAST_DAY], data=info, cells=[dict(name=k, **c) for k, c in S.items()], secondary=X, descriptive=D)
    (L.OUT / "results.json").write_text(json.dumps(res, indent=1, default=lambda o: o.item()))
    print("VERDICT", V)
    for k, c in S.items(): print(k, json.dumps({a: b for a, b in c.items() if a != "years"}, default=lambda o: o.item(), indent=0).replace("\n", " ")); print("  years", c["years"])
    for k in ks: print(k, {a: (round(b, 4) if isinstance(b, float) else b) for a, b in X[k].items()})
    print(json.dumps(D))


if __name__ == "__main__":
    main()
