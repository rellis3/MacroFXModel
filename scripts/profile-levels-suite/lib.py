"""profile-levels-suite: machinery. Prereg: forge/PROFILE_LEVELS_SUITE_PREREG.md.

Timeline: Globex sessions 18:00 -> 17:00 New York (1380 one-minute bars), joined end to end, on roll-adjusted (ratio) real-volume futures
bars. NT8 stamps bars at their end, so each stamp is moved back a minute. A missing minute carries the last close with zero volume: it cannot
make a new high or low. Levels used in session D come from sessions before D only. sigma = sd of the last 20 session returns before D.
"""
from __future__ import annotations
from pathlib import Path
import numpy as np, pandas as pd
from numba import njit

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "analysis/output/nt8/continuous"
OUT = ROOT / "analysis/output/profile-levels-suite"
SEED = 20261225
M = 1380
MAIN = ["NQ", "ES", "GC", "6E", "CL"]
HELD = ["SI", "HG", "6J", "6B", "6A", "ZN", "FDAX"]
START, LAST = "2015-01-01", "2026-12-23"
ROW = 0.025                       # price row of the profile, in sigma
DMIN, DMAX = 0.10, 2.0            # distance of a level from the session open, in sigma
MAXAGE = 60                       # sessions a naked POC is followed
B1, B2, B3 = 0.25, 0.10, 0.50     # race barriers, sigma (first is scored)
HZ = [15, 60, 240, 1380, 5 * 1380]
TYPES = ["dPOC", "dEdge", "nPOC", "wPOC", "wEdge"]


def load(sym, start=START, last=LAST):
    d = pd.read_parquet(DATA / f"{sym}_1m_ratio.parquet", columns=["timestamp", "open", "high", "low", "close", "volume"])
    t = (d.timestamp - pd.Timedelta(minutes=1)).dt.tz_convert("America/New_York").dt.tz_localize(None)
    day = (t + pd.Timedelta(hours=6)).dt.normalize()
    m = ((t - (day - pd.Timedelta(hours=6))).dt.total_seconds() // 60).astype(int)
    d = d.assign(day=day, m=m)
    d = d[(d.m < M) & (d.day >= start) & (d.day <= last) & (d.day.dt.dayofweek < 5)].drop_duplicates(["day", "m"], keep="last")
    days = pd.DatetimeIndex(np.sort(d.day.unique())); n = len(days); pos = days.get_indexer(d.day) * M + d.m.to_numpy()
    A = {}
    for c in ("open", "high", "low", "close", "volume"):
        a = np.full(n * M, np.nan); a[pos] = d[c].to_numpy(float); A[c] = a
    miss = np.isnan(A["close"]); C = pd.Series(A["close"]).ffill().bfill().to_numpy()
    s = dict(sym=sym, days=days, n=n, bars=(~miss).reshape(n, M).sum(1), C=C, O=np.where(miss, C, A["open"]), H=np.where(miss, C, A["high"]),
             L=np.where(miss, C, A["low"]), V=np.where(miss, 0., A["volume"]), miss=miss)
    return prepare(s)


def prepare(s):
    n = s["n"]; cl = s["C"].reshape(n, M)[:, -1]
    first = np.argmax(~s["miss"].reshape(n, M), axis=1); s["first"] = first
    s["open"] = s["O"][np.arange(n) * M + first]
    r = pd.Series(np.log(cl)).diff(); s["ret"] = r.to_numpy()
    s["sigp"] = r.rolling(20).std().shift(1).to_numpy(); s["sig"] = s["sigp"] * np.r_[np.nan, cl[:-1]]
    s["full"] = s["bars"] >= 600; s["cl"] = cl
    v5 = r.rolling(5).std().shift(1); v60 = r.rolling(60).std().shift(1); s["volr"] = (v5 / v60).to_numpy()
    s["trend"] = (r.rolling(20).sum().shift(1) / (s["sigp"] * np.sqrt(20))).to_numpy()
    s["P"] = np.full((n, 3), np.nan)
    for i in range(n):
        if s["full"][i] and np.isfinite(s["sig"][i]): s["P"][i] = prof(s, i * M, (i + 1) * M, ROW * s["sig"][i])
    wk = s["days"].to_period("W-FRI"); s["wk"] = wk; u = wk.unique(); s["W"] = np.full((n, 3), np.nan); s["wfirst"] = np.zeros(n, bool)
    for k in range(len(u)):
        i = np.flatnonzero(wk == u[k]); s["wfirst"][i[0]] = True
        if k + 1 < len(u) and u[k + 1] == u[k] + 1 and s["full"][i].sum() >= 3 and np.isfinite(s["sig"][i[-1]]):
            s["W"][wk == u[k + 1]] = prof(s, i[0] * M, (i[-1] + 1) * M, ROW * s["sig"][i[-1]])
    return s


def prof(s, a, b, row):
    k = s["V"][a:b] > 0
    return profile(s["H"][a:b][k], s["L"][a:b][k], s["V"][a:b][k], row)


@njit(cache=True)
def profile(h, l, w, row):
    """POC, VAH, VAL. A minute's volume is spread evenly over the rows between its low and high; 70% area grown a row at a time from the POC."""
    a = np.floor(l / row + 1e-9).astype(np.int64); b = np.floor(h / row + 1e-9).astype(np.int64); z = a.min(); n = b.max() - z + 1
    p = np.zeros(n)
    for i in range(len(h)):
        q = w[i] / (b[i] - a[i] + 1)
        for j in range(a[i] - z, b[i] - z + 1): p[j] += q
    c = (p * np.arange(n)).sum() / p.sum(); mx = p.max() * (1 - 1e-9); k = -1
    for j in range(n):
        if p[j] >= mx and (k < 0 or abs(j - c) < abs(k - c)): k = j
    lo = hi = k; got = p[k]; need = 0.7 * p.sum()
    while got < need - 1e-9:
        up = p[hi + 1] if hi + 1 < n else -1.; dn = p[lo - 1] if lo > 0 else -1.
        if up < 0 and dn < 0: break
        if up >= dn: hi += 1; got += up
        else: lo -= 1; got += dn
    return np.array([(k + z + .5) * row, (hi + z + 1) * row, (lo + z) * row])


def levels(s, rng=None):
    """Rows (type, birth session, first session, last session, price, edge) of every level. rng: shift each level by a random 0.25-0.75 sigma."""
    n = s["n"]; T = []
    def add(t, birth, a, b, px, edge, sg): T.append((t, birth, a, b, px, edge, sg))
    for i in range(n - 1):
        if np.isfinite(s["P"][i, 0]):
            g = s["sig"][i]
            add(0, i, i + 1, i + 1, s["P"][i, 0], 0, g); add(1, i, i + 1, i + 1, s["P"][i, 1], 1, g); add(1, i, i + 1, i + 1, s["P"][i, 2], -1, g)
            add(2, i, i + 2, min(i + MAXAGE, n - 1), s["P"][i, 0], 0, g)
    for i in np.flatnonzero(s["wfirst"]):
        if np.isfinite(s["W"][i, 0]) and np.isfinite(s["sig"][i]):
            j = i
            while j + 1 < n and s["wk"][j + 1] == s["wk"][i]: j += 1
            g = s["sig"][i]
            add(3, i - 1, i, j, s["W"][i, 0], 0, g); add(4, i - 1, i, j, s["W"][i, 1], 1, g); add(4, i - 1, i, j, s["W"][i, 2], -1, g)
    T = np.array(T, float)
    if rng is not None:
        # one shift per birth and type, so VAH and VAL of a session move together
        key = (T[:, 0] * 1e6 + T[:, 1]).astype(np.int64); u, inv = np.unique(key, return_inverse=True)
        k = rng.uniform(.25, .75, len(u)) * rng.choice([-1, 1], len(u)); T[:, 4] += k[inv] * T[:, 6]
    return T


@njit(cache=True)
def touches(T, H, L, opn, first, full, sig, n, rearm, maxno):
    """Every touch: level row, bar, side (+1 price came from below, so a bounce is down), touch number in the session, distance in sigma, session.
    A naked POC must be untraded since the end of its own session, and its first touch ends it. Weekly levels: touch number counts over the week."""
    out = []
    for r in range(len(T)):
        ty = int(T[r, 0]); a = int(T[r, 2]); b = int(T[r, 3]); px = T[r, 4]; no = 0; armed = True
        if ty == 2:                                             # traded in the session after its own = no longer naked
            q = int(T[r, 1]) + 1; dead = False
            hh = H[q * 1380:(q + 1) * 1380].max(); ll = L[q * 1380:(q + 1) * 1380].min()
            if ll <= px <= hh: dead = True
            if dead: continue
            prev = 1 if hh < px else -1
        for d in range(a, b + 1):
            i0 = d * 1380
            if ty == 2:
                hh = H[i0:i0 + 1380].max(); ll = L[i0:i0 + 1380].min(); o = opn[d]
                crossed = (o >= px) if prev == 1 else (o <= px)   # gapped through between sessions
                if crossed: break
                if not (ll <= px <= hh): continue
            if not full[d] or not np.isfinite(sig[d]):
                if ty == 2: break
                continue
            o = opn[d]; dist = (px - o) / sig[d]; side = 1 if dist > 0 else -1
            ok = 0.10 <= abs(dist) <= 2.0
            i = i0 + first[d]
            if ty < 3: armed = True                             # weekly levels keep their re-arm state between sessions
            while i < i0 + 1380:
                if armed:
                    if (H[i] >= px) if side == 1 else (L[i] <= px):
                        no += 1
                        if ok: out.append((r, i, side, no, abs(dist), d))
                        armed = False
                        if ty == 2 or no >= maxno: break
                else:
                    if L[i] <= px - rearm * sig[d]: armed = True; side = 1
                    elif H[i] >= px + rearm * sig[d]: armed = True; side = -1
                i += 1
            if ty == 2 or no >= maxno: break
    return out


@njit(cache=True)
def race(i, side, px, w, H, L, cap):
    """1 = w back before w through. In the touch minute only 'through' can count. Both in one minute = 0.5; neither in cap minutes = 0.5."""
    if (H[i] >= px + w) if side == 1 else (L[i] <= px - w): return 0.
    e = min(i + cap, len(H))
    for j in range(i + 1, e):
        th = H[j] >= px + w if side == 1 else L[j] <= px - w; bk = L[j] <= px - w if side == 1 else H[j] >= px + w
        if th and bk: return .5
        if th: return 0.
        if bk: return 1.
    return .5


@njit(cache=True)
def outcomes(idx, side, px, sg, H, L, C, hz):
    n = len(idx); X = np.full((n, 3 + 3 * len(hz)), np.nan)
    for k in range(n):
        i, sd, p, g = idx[k], side[k], px[k], sg[k]
        X[k, 0] = race(i, sd, p, .25 * g, H, L, 1380); X[k, 1] = race(i, sd, p, .10 * g, H, L, 1380); X[k, 2] = race(i, sd, p, .50 * g, H, L, 1380)
        hi = H[i] if sd == 1 else -1e18; lo = L[i] if sd == -1 else 1e18; j = i   # touch minute: only the side that went through is known
        for q in range(len(hz)):
            e = i + hz[q]
            if e >= len(C): break
            while j < e:
                j += 1
                if H[j] > hi: hi = H[j]
                if L[j] < lo: lo = L[j]
            X[k, 3 + 3 * q] = -sd * (C[e] - p) / g                       # signed: + = away from the level, the way price came from
            X[k, 4 + 3 * q] = max((p - lo if sd == 1 else hi - p) / g, 0)  # furthest back
            X[k, 5 + 3 * q] = max((hi - p if sd == 1 else p - lo) / g, 0)  # furthest through
    return X


COLS = ["r25", "r10", "r50"] + [f"{a}{h}" for h in ("15m", "1h", "4h", "1d", "5d") for a in ("ret", "back", "thru")]
HZM = np.array(HZ)


def events(s, rng=None, maxno=1, real=None, T=None):
    T = levels(s, rng) if T is None else T; ev = touches(T, s["H"], s["L"], s["open"], s["first"], s["full"], s["sig"], s["n"], .25, maxno)
    e = pd.DataFrame(ev, columns=["row", "i", "side", "no", "dist", "d"]); r = e.row.to_numpy(); d = e.d.to_numpy(); i = e.i.to_numpy()
    e["type"] = T[r, 0].astype(int); e["px"] = T[r, 4]; e["edge"] = T[r, 5].astype(int); e["age"] = d - T[r, 1].astype(int)
    if real is not None:                                       # a shifted line may not sit on a real level alive that session
        near = np.full(len(e), np.inf); x = e.px.to_numpy(); g = s["sig"][d]
        for c in range(real.shape[1]): near = np.fmin(near, np.abs(x - real[d, c]) / g)
        k = near >= .05; e, i, d = e[k].reset_index(drop=True), i[k], d[k]
    X = outcomes(i, e.side.to_numpy(), e.px.to_numpy(), s["sig"][d], s["H"], s["L"], s["C"], HZM); e[COLS] = X
    e["abs1h"] = e.ret1h.abs(); eod = (d + 1) * M - 1; e["eod"] = -e.side * (s["C"][eod] - e.px) / s["sig"][d]
    e["day"] = s["days"][d]; e["min"] = i - d * M; e["hour"] = e["min"] // 60
    p60 = np.maximum(i - 60, d * M); e["speed"] = e.side * (s["C"][np.maximum(i - 1, 0)] - s["O"][p60]) / s["sig"][d]
    e["trend"] = s["trend"][d] * e.side; e["volr"] = s["volr"][d]; pr = np.maximum(d - 1, 0)
    o = s["open"][d]; e["inside"] = (o <= s["P"][pr, 1]) & (o >= s["P"][pr, 2]); e["hasval"] = np.isfinite(s["P"][pr, 1]); e["mon"] = (e.day.dt.year * 12 + e.day.dt.month).to_numpy()
    e["sym"] = s["sym"]; return e


def live_levels(s):
    """Per session: the real daily and weekly levels in force (columns), for keeping shifted lines off them."""
    n = s["n"]; R = np.full((n, 6), np.nan); R[1:, :3] = s["P"][:-1]; R[:, 3:] = s["W"]; return R


def strata(e, cuts):
    """market x hour x distance third x (naked age group). cuts come from the real touches."""
    db = np.zeros(len(e), int); ty = e.type.to_numpy(); x = e.dist.to_numpy()
    for t in range(5): k = ty == t; db[k] = np.searchsorted(cuts[t], x[k])
    ag = np.where(ty == 2, np.digitize(e.age, [6, 21]), 0)
    return db * 1000 + e.hour.to_numpy() * 10 + ag


# ---- the 80% rule, US cash day 09:30-16:00 New York (minutes 930..1319), prior cash day's value area ----
def eighty(s, rng=None):
    """Open outside the prior cash value area, two half-hours in a row close back inside, then: is the far edge reached by 16:00?"""
    n = s["n"]; H, L, C, O = (s[k].reshape(n, M) for k in "HLCO"); V = s["V"].reshape(n, M); out = []
    if "cashP" not in s:
        s["cashP"] = np.full((n, 3), np.nan)
        for i in range(n):
            k = V[i, 930:1320] > 0
            if k.sum() >= 300 and np.isfinite(s["sig"][i]): s["cashP"][i] = profile(H[i, 930:1320][k], L[i, 930:1320][k], V[i, 930:1320][k], ROW * s["sig"][i])
    P = s["cashP"]
    for d in range(1, n):
        g = s["sig"][d]
        if not (np.isfinite(P[d - 1, 0]) and np.isfinite(P[d, 0]) and np.isfinite(g)): continue
        sh = 0 if rng is None else rng.uniform(.25, .75) * rng.choice([-1, 1]) * g
        hi, lo, o = P[d - 1, 1] + sh, P[d - 1, 2] + sh, O[d, 930]
        if lo <= o <= hi: continue
        c = C[d, 959:1320:30]; ins = (c >= lo) & (c <= hi); k = np.flatnonzero(ins[1:] & ins[:-1])
        if not len(k): continue
        b = 959 + 30 * (k[0] + 1); up = o < lo
        seen = H[d, 930:b + 1].max() >= hi if up else L[d, 930:b + 1].min() <= lo
        if b >= 1290 or seen: continue
        hit = H[d, b + 1:1320].max() >= hi if up else L[d, b + 1:1320].min() <= lo
        out.append((d, b, (hi - C[d, b] if up else C[d, b] - lo) / g, float(hit), (hi - lo) / g))
    e = pd.DataFrame(out, columns=["d", "b", "togo", "hit", "width"]); day = s["days"][e.d.to_numpy()]
    e["mon"] = day.year * 12 + day.month; e["day"] = day; e["sym"] = s["sym"]; return e
