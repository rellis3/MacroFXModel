#!/usr/bin/env python3
"""oi-strike-cross-section: strike cells, sizes and first touches (prereg forge/OI_STRIKE_CROSS_SECTION_PREREG.md is the authority).

  python build.py own  <dataRoot>              cells + first touch only (count phase, no outcome)
  python build.py hist <dataRoot>              same, Databento 2020-09..2026-08-21
  ... --shifts N                                N draws with the price path of ANOTHER session of the same market (null / power)
Sessions are cached in <src>_sessions.pkl; delete it after changing the cell or size code.
  ... --outcomes                                real outcomes. Only after the prereg is committed.

Highs and lows: OANDA M1 mid bars exactly as stored (high/low columns), no filled bars; a missing minute is simply absent.
"""
import json
import pickle
import sys
import importlib.util
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

SRC, ROOT = sys.argv[1], Path(sys.argv[2])
OUTCOMES = "--outcomes" in sys.argv
NSHIFT = int(sys.argv[sys.argv.index("--shifts") + 1]) if "--shifts" in sys.argv else 0
OUT = ROOT / "data" / "oi_strike_xs"
SEED = 20261215
LDN = "Europe/London"
CELL, WIN, MIN_DIST, RACE, H = 0.25, 2.0, 0.25, 0.25, 60
MIN_CELLS = 4
FK2 = {"EUR_USD": "EURUSD", "GBP_USD": "GBPUSD", "AUD_USD": "AUDUSD", "USD_CAD": "USDCAD", "USD_CHF": "USDCHF", "USD_JPY": "USDJPY",
       "XAU_USD": "GOLD", "NAS100_USD": "NQ", "SPX500_USD": "SPX500"}
ROUND = {"EURUSD": .01, "GBPUSD": .01, "AUDUSD": .01, "USDCAD": .01, "USDCHF": .01, "USDJPY": 1e-4, "GOLD": 50, "NQ": 500, "US30": 500,
         "SPX500": 50, "US2000": 50}


def cells_for(fk, K, knat, oi, dte, iv, isC, doi, start, U):
    """One row per 0.25-sigma cell: representative strike = the largest in the cell; sizes are the whole cell's."""
    T = np.maximum(dte, .25) / 365
    w = oi / (iv * np.sqrt(T))                       # gamma the strike will have WHEN PRICE IS AT IT (1/(K sigma sqrt T), K constant in a session)
    x = (K - start) / U
    m = (np.abs(x) <= WIN) & (w > 0)
    if not m.any():
        return []
    df = pd.DataFrame(dict(K=K[m], k=knat[m], w=w[m], oi=oi[m], near=np.where(dte[m] <= 7, w[m], 0.), far=np.where(dte[m] > 7, w[m], 0.),
                           call=np.where(isC[m], w[m], 0.), doi=doi[m], cell=np.floor(x[m] / CELL).astype(int)))
    df["Kw"] = df.K * df.w
    by_k = df.groupby(["cell", "k"], as_index=False)[["w", "Kw"]].sum()
    by_k["Kw"] /= by_k.w
    rep = by_k.sort_values("w").groupby("cell").tail(1).set_index("cell")
    g = df.groupby("cell")[["w", "oi", "near", "far", "call", "doi"]].sum()
    rows = []
    for c, r in g.iterrows():
        q = rep.loc[c, "k"] / ROUND[fk]
        rows.append(dict(cell=int(c), price=float(rep.loc[c, "Kw"]), k=float(rep.loc[c, "k"]), size=r.w, oi=r.oi, near=r.near, far=r.far,
                         call_share=r.call / r.w, doi=r.doi / r.oi if r.oi else 0., round=bool(abs(q - round(q)) < 1e-6)))
    return rows


def own():
    prev = {}
    for line in open(OUT / "strikes.jsonl"):
        r = json.loads(line)
        if not r.get("U") or not r.get("savedAtMs"):
            continue
        t0 = pd.Timestamp(r["savedAtMs"], unit="ms", tz="UTC")
        dl = t0.tz_convert(LDN)
        d = pd.Timestamp(r["date"])
        book, parts = {}, []
        for l in r["legs"]:
            exp = (d + pd.Timedelta(days=l["dte"])).date()
            for k, c, p in zip(l["k"], l["c"], l["p"]):
                Ks = (1 / k if r["inv"] else k) - l["off"]
                for cp, q in ((not r["inv"], c), (r["inv"], p)):   # spot-terms call flag (inverted pairs swap)
                    if q > 0:
                        book[(l["code"], k, cp)] = q
                        parts.append((Ks, k, q, l["dte"], l["iv"], cp, l["code"]))
        pv = prev.get(r["fk"])
        stale_or_late = dl.strftime("%Y-%m-%d") != r["date"] or dl.weekday() >= 5 or dl.hour >= 12
        same = pv is not None and pv[1] == book          # the file repeats the last one (holiday / failed run)
        if not same:
            prev[r["fk"]] = (d, book)
        if stale_or_late or not parts:
            continue
        a = pd.DataFrame(parts, columns=["K", "k", "oi", "dte", "iv", "isC", "code"])
        ob = pv[1] if pv is not None and (d - pv[0]).days <= 4 else {}
        a["doi"] = [q - ob.get((c, k, cp), 0) if ob else 0 for c, k, cp, q in zip(a.code, a.k, a.isC, a.oi)]
        yield dict(fk=r["fk"], date=r["date"], U=r["U"], regime=r["regime"], t0=t0.ceil("min"), book=a)


def hist():
    spec = importlib.util.spec_from_file_location("wds", ROOT / "oi_research_book" / "scripts" / "30_wall_dte_style.py")
    W = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(W)
    for inst, c in W.INST.items():
        fk = FK2[inst]
        print("hist", fk, pd.Timestamp.now().time(), flush=True)
        m1 = W.load_m1(inst)
        sig = W.ny_sigma(m1).dropna()
        ch = W.load_chain(inst)
        # parity forward for EVERY expiry (the older study used the front month's basis for all)
        raw = ch[ch.settlement.notna() & (ch.settlement > 0)]
        raw = raw.assign(dte=(raw.exp - raw.date).dt.days)
        raw = raw[raw.dte.between(1, 120)]
        p = raw.pivot_table(index=["date", "exp", "dte", "strike"], columns="right", values="settlement", aggfunc="first").dropna().reset_index()
        p["F"], p["atm"] = p.strike + p.C - p.P, (p.C - p.P).abs()
        p = p.sort_values(["date", "exp", "atm"]).groupby(["date", "exp"]).head(4)
        fe = p.groupby(["date", "exp"]).agg(F=("F", "median")).reset_index()
        ct = m1.index.tz_convert("America/Chicago")
        hh, mm = c["settle"]
        sel = (ct.hour == hh) & (ct.minute == mm)
        Sx = pd.Series(m1["close"].values[sel], index=pd.DatetimeIndex(ct[sel].tz_localize(None)).normalize())
        fe["b"] = (1 / fe.F if c["inv"] else fe.F) - fe.date.map(Sx[~Sx.index.duplicated()])
        bas = fe.dropna().set_index(["date", "exp"])["b"].sort_index()
        bk = ch[ch.oi > 0][["date", "exp", "strike", "right", "oi"]]
        groups = {d: g for d, g in bk.groupby("date")}
        cme = np.array(sorted(groups))
        lt = m1.index.tz_convert(LDN)
        days = [d for d in sorted(set(lt.tz_localize(None).normalize())) if d.dayofweek < 5 and d <= W.LOCK_END and d >= pd.Timestamp("2020-09-07")]
        for d in days:
            k = np.searchsorted(cme, np.datetime64(d), side="left")
            if k < 2:
                continue
            D, D1 = pd.Timestamp(cme[k - 2]), pd.Timestamp(cme[k - 3]) if k >= 3 else None     # book D is public on the next CME date, before d
            s = sig[sig.index < d]
            if (d - D).days > 7 or not len(s) or (d - s.index[-1]).days > 5 or D not in bas.index.get_level_values(0):
                continue
            g = groups[D]
            g = g[(g.exp >= d) & (g.exp <= d + pd.Timedelta(days=120))]
            b = g.exp.map(bas.loc[D])
            g, b = g[b.notna()], b[b.notna()]
            if not len(g):
                continue
            kn = g.strike.to_numpy(float)
            isC = (g.right == "C").to_numpy()
            s_ret = float(s.iloc[-1])
            if D1 is not None:
                o = groups[D1].set_index(["exp", "strike", "right"])["oi"]
                o = o[~o.index.duplicated()]
                doi = g.oi.to_numpy() - o.reindex(pd.MultiIndex.from_frame(g[["exp", "strike", "right"]])).fillna(0).to_numpy()
            else:
                doi = np.zeros(len(g))
            a = pd.DataFrame(dict(K=(1 / kn if c["inv"] else kn) - b.to_numpy(), k=kn, oi=g.oi.to_numpy(float), dte=(g.exp - d).dt.days.to_numpy(),
                                  iv=s_ret * np.sqrt(252), isC=~isC if c["inv"] else isC, doi=doi))
            yield dict(fk=fk, date=str(d.date()), U=None, s_ret=s_ret, regime=None, t0=d.tz_localize(LDN).tz_convert("UTC"), book=a, m1=m1)


def bs_net(a, spot):
    T = np.maximum(a.dte, .25) / 365
    sd = a.iv * np.sqrt(T)
    d1 = (np.log(spot / a.K) + sd ** 2 / 2) / sd
    g = np.exp(-d1 ** 2 / 2) / (spot * sd)
    return float((np.where(a.isC, 1, -1) * a.oi * g).sum())


def load_sessions():
    f = OUT / f"{SRC}_sessions.pkl"
    if f.exists():
        return pickle.loads(f.read_bytes())
    m1c = {}
    S = []
    drop = dict(short=0, few_cells=0)
    for s in (own() if SRC == "own" else hist()):
        m1 = s.pop("m1", None)
        if m1 is None:
            if s["fk"] not in m1c:
                m1c[s["fk"]] = pd.read_parquet(ROOT / "data" / "oi_profile_lines" / "m1" / f"{s['fk']}.parquet", columns=["open", "high", "low", "close"])
            m1 = m1c[s["fk"]]
        end = pd.Timestamp(s["date"] + " 22:00", tz=LDN).tz_convert("UTC")
        i0, i1 = m1.index.searchsorted(s["t0"]), m1.index.searchsorted(end)
        if SRC == "own" and end > m1.index[-1]:
            continue                                    # today's session is not finished
        if i1 - i0 < 120:
            drop["short"] += 1
            continue
        b = m1.iloc[i0:i1]
        start = float(b.open.iloc[0])
        U = s["U"] or s["s_ret"] * start
        a = s["book"]
        if s["regime"] is None:
            s["regime"] = "PIN" if bs_net(a, start) >= 0 else "BREAKOUT"
        cs = cells_for(s["fk"], a.K.to_numpy(), a.k.to_numpy(), a.oi.to_numpy(float), a.dte.to_numpy(float), a.iv.to_numpy(), a.isC.to_numpy(bool),
                       a.doi.to_numpy(float), start, U)
        if len(cs) < MIN_CELLS:
            drop["few_cells"] += 1
            continue
        lt = b.index.tz_convert(LDN)
        S.append(dict(fk=s["fk"], date=s["date"], U=U, start=start, regime=s["regime"], cells=cs, hi=b.high.to_numpy(), lo=b.low.to_numpy(), cl=b.close.to_numpy(),
                      mn=(lt.hour * 60 + lt.minute).to_numpy()))
    print("drop", drop)
    f.write_bytes(pickle.dumps(S))
    return S


def main():
    S = load_sessions()
    # clock normaliser: mean 60-minute range in U by market and London hour, over every session minute-of-hour 0 and 30 (no strike is read)
    ck = {}
    for s in S:
        n = len(s["hi"])
        for i in range(0, n - H, 30):
            ck.setdefault((s["fk"], int(s["mn"][i]) // 60), []).append((s["hi"][i:i + H].max() - s["lo"][i:i + H].min()) / s["U"])
    ck = {k: float(np.mean(v)) for k, v in ck.items()}
    for sh in (range(1, NSHIFT + 1) if NSHIFT else [None]):
        touches(S, ck, sh)


def touches(S, ck, SHIFT):
    rows, byfk = [], {}
    for j, s in enumerate(S):
        byfk.setdefault(s["fk"], []).append(j)
    pos = {j: i for L in byfk.values() for i, j in enumerate(L)}
    for j, s in enumerate(S):
        p = s
        if SHIFT is not None:
            # one shift per DATE so every market borrows the same other day (keeps cross-market correlation)
            L = byfk[s["fk"]]
            off = int(np.random.default_rng([SEED, SHIFT]).integers(15, len(L) - 15))
            p = S[L[(pos[j] + off) % len(L)]]
        hi, lo, cl = [(p[z] - p["start"]) / p["U"] for z in ("hi", "lo", "cl")]
        n = len(hi)
        runhi, runlo = np.maximum.accumulate(hi), np.minimum.accumulate(lo)
        if "_r" not in s:
            ranks = pd.DataFrame(s["cells"])
            for z in ("size", "near", "far"):
                ranks["r_" + z] = (ranks[z].rank(method="average") - 1) / (len(ranks) - 1)
            s["_r"] = (ranks.to_dict("records"), len(ranks), bool((ranks.near > 0).sum() >= MIN_CELLS), bool((ranks.far > 0).sum() >= MIN_CELLS))
        recs, n_cells, has_near, has_far = s["_r"]
        for c in recs:
            x = (c["price"] - s["start"]) / s["U"]
            if abs(x) < MIN_DIST:
                continue
            side = 1 if x > 0 else -1
            i = int(np.searchsorted(runhi, x - 1e-9)) if side == 1 else int(np.searchsorted(-runlo, -x - 1e-9))   # an exact tie is a touch
            row = dict(fk=s["fk"], date=s["date"], regime=s["regime"], side=side, x=x, n_cells=n_cells, has_near=has_near, has_far=has_far, touched=i < n,
                       **{k: v for k, v in c.items()})
            if i < n:
                row["mn"] = int(p["mn"][i])
            if i < n and (OUTCOMES or SHIFT is not None):
                thru = hi >= x + RACE if side == 1 else lo <= x - RACE
                back = lo <= x - RACE if side == 1 else hi >= x + RACE
                ft = i + int(np.argmax(thru[i:])) if thru[i:].any() else n + 1
                fb = i + 1 + int(np.argmax(back[i + 1:])) if back[i + 1:].any() else n + 1
                row["res"] = "none" if ft == fb == n + 1 else "through" if ft < fb else "back" if fb < ft else "both"
                if i + H < n:
                    w = slice(i + 1, i + 1 + H)
                    bk = (x - lo[w].min()) if side == 1 else (hi[w].max() - x)
                    th = (hi[w].max() - x) if side == 1 else (x - lo[w].min())
                    row.update(back60=max(bk, 0.), thru60=max(th, 0.), net60=float((x - cl[i + H]) * side), exp60=ck.get((p["fk"], row["mn"] // 60), np.nan))
            rows.append(row)
    df = pd.DataFrame(rows)
    tag = f"_shift{SHIFT}" if SHIFT is not None else "_outcomes" if OUTCOMES else "_touches"
    df.to_parquet(OUT / f"{SRC}{tag}.parquet", index=False)
    t = df[df.touched]
    print(SRC, tag, "sessions", len(S), "dates", df.date.nunique(), df.date.min(), df.date.max(), "cells", len(df), "touches", len(t))
    if SHIFT is None and not OUTCOMES:
        print(t.groupby("fk").size().to_dict(), t.groupby("regime").size().to_dict(), "near-usable", int(t[t.has_near & t.has_far].shape[0]))
        print("corr size rank with |x|", round(float(df.r_size.corr(df.x.abs())), 3), "with round", round(float(df.r_size.corr(df["round"].astype(float))), 3),
              "near-far rank corr", round(float(t[t.has_near & t.has_far][["r_near", "r_far"]].corr().iloc[0, 1]), 3))


if __name__ == "__main__":
    main()
