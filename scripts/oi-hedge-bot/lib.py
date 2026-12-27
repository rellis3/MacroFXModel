"""oi-hedge-bot: shared code. Prereg forge/OI_HEDGE_BOT_PREREG.md.

build_sessions()  one row per market-day: the option levels the bot would have had that morning (no price after the start is read)
day_bars()        that day's minute bars inside the trading window
run_day()         the bot on one day for one set of levels -> list of trades
"""
import json, re
from math import sqrt, pi
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "oi-hedge-bot"
M1 = ROOT / "data" / "oi_profile_lines" / "m1"
OUT = ROOT / "analysis" / "output" / "oi-hedge-bot"
SEED = 20261227
LDN, NY = "Europe/London", "America/New_York"
IDX = {"NQ", "SPX500", "US30", "US2000"}
FX = {"EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF"}
PROD = {"EURUSD": "EUR_USD", "GBPUSD": "GBP_USD", "USDJPY": "USD_JPY", "AUDUSD": "AUD_USD", "USDCAD": "USD_CAD", "USDCHF": "USD_CHF",
        "GOLD": "XAU_USD", "NQ": "NAS100_USD", "SPX500": "SPX500_USD", "US30": "US30_USD", "US2000": "US2000_USD"}
MON = {c: i + 1 for i, c in enumerate("FGHJKMNQUVXZ")}
QTR = re.compile(r"(NQ|ES|YM|RTO)[FGHJKMNQUVXZ]\d")      # quarterly index options only (A1: YM1-YM4 are Dow weeklies and stay)
FEED = pd.Timestamp("2026-12-06 22:00", tz="UTC")               # A1: bars appended from here carry a tighter quote feed for currencies and gold
# rule constants (prereg section 3)
STOP, MINT, PIN_IN, PIN_OUT, WALL_MIN, BOX, MAXDTE, MAXLOSS = 0.25, 0.25, 0.15, 0.30, 0.10, 1.0, 7, 2
SHIFTS = (-1.0, -0.75, -0.5, -0.25, 0.25, 0.5, 0.75, 1.0)


def roll_fault(fk, d):
    """DATA_SPEC #31: the stored futures offset belongs to another futures month on these days. Left out, not corrected."""
    if fk in FX:
        return "2026-09-07" <= d <= "2026-09-11" or "2026-12-07" <= d <= "2026-12-11"
    if fk in IDX:
        return "2026-09-15" <= d <= "2026-09-18" or "2026-12-14" <= d <= "2026-12-18"
    return False


_exp = None


def fix_dte(fk, d, a):
    """A1: the expiry date of each code from the settlement term table of the same capture; the rule below only where the table has no row."""
    global _exp
    if _exp is None:
        t = pd.read_csv(ROOT / "analysis/output/iv_term/iv_term_daily.csv", usecols=["capture_day", "product", "code", "expiry"])
        _exp = {(p_, c_, k_): e_ for p_, c_, k_, e_ in zip(t["product"], t.capture_day, t.code, t.expiry)}
    old = fix_dte_rule(fk, d, a)
    new = [(pd.Timestamp(_exp[(PROD[fk], d, c)]) - pd.Timestamp(d)).days if (PROD[fk], d, c) in _exp else None for c in a.code]
    return pd.Series([o if n is None else n for o, n in zip(old, new)], index=a.index).astype(int)


def fix_dte_rule(fk, d, a):
    """DATA_SPEC #30 (same rule as scripts/near-atm-oi-range/build.py): index 'DTE' reads one too high; gold weeklies from their code."""
    if fk in IDX:
        return np.maximum(a.dte - 1, 0)
    if fk != "GOLD":
        return a.dte
    D = pd.Timestamp(d); out = {}
    for c in a.code.unique():
        m = re.fullmatch(r"(?:OG(\d)|G(\d)([MTWR]))([FGHJKMNQUVXZ])(\d)", c)
        if not m:
            out[c] = None; continue
        n, wd = int(m[1] or m[2]), 4 if m[1] else "MTWR".index(m[3])
        first = pd.Timestamp(2020 + int(m[5]), MON[m[4]], 1)
        out[c] = (first + pd.Timedelta(days=(wd - first.dayofweek) % 7 + 7 * (n - 1)) - D).days
    e = a.code.map(out)
    bad = (e - a.dte).abs() > 1
    return e.where(e.notna() & ~bad, np.maximum(a.dte, 2)).astype(int)


def window(fk, d):
    """(start, cut) in UTC: indices 09:45-16:00 New York; currencies 07:00 London to the 10:00 New York cut; gold 07:00 London to 13:30 New York."""
    if fk in IDX:
        return pd.Timestamp(f"{d} 09:45", tz=NY).tz_convert("UTC"), pd.Timestamp(f"{d} 16:00", tz=NY).tz_convert("UTC")
    return pd.Timestamp(f"{d} 07:00", tz=LDN).tz_convert("UTC"), pd.Timestamp(f"{d} {'13:30' if fk == 'GOLD' else '10:00'}", tz=NY).tz_convert("UTC")


_m1 = {}


def m1(fk):
    if fk not in _m1:
        b = pd.read_parquet(M1 / f"{fk}.parquet")
        sp = (b.ask_c - b.bid_c); med = float(sp[sp > 0].median())
        if fk not in IDX: med = float(sp[(sp > 0) & (b.index < FEED)].median())
        bad = ~((b.ask_o > b.bid_o) & (b.ask_c > b.bid_c) & (b.ask_h >= b.bid_h) & (b.ask_l >= b.bid_l))     # bars stored with no spread: the median one is put on
        if fk not in IDX: bad |= (b.index >= FEED) & (sp < med)                                              # A1: never cheaper than the earlier feed's median
        for s, k in (("bid", -1), ("ask", 1)):
            for c in "ohlc":
                col = f"{s}_{c}"; b[col] = np.where(bad, b[{"o": "open", "h": "high", "l": "low", "c": "close"}[c]] + k * med / 2, b[col])
        _m1[fk] = b
    return _m1[fk]


def books():
    """every usable morning capture: strikes in spot terms by expiry (parser of scripts/oi-strike-cross-section/build.py own())"""
    prev = {}
    for line in open(DATA / "strikes.jsonl"):
        r = json.loads(line)
        if not r.get("U") or not r.get("savedAtMs"):
            continue
        t0 = pd.Timestamp(r["savedAtMs"], unit="ms", tz="UTC"); dl = t0.tz_convert(LDN); book, parts = {}, []
        for l in r["legs"]:
            for k, c, p in zip(l["k"], l["c"], l["p"]):
                Ks = (1 / k if r["inv"] else k) - l["off"]
                for cp, q in ((not r["inv"], c), (r["inv"], p)):
                    if q > 0:
                        book[(l["code"], k, cp)] = q; parts.append((Ks, k, q, l["dte"], l["iv"], cp, l["code"]))
        pv = prev.get(r["fk"]); same = pv is not None and pv == book
        if not same:
            prev[r["fk"]] = book
        if dl.strftime("%Y-%m-%d") != r["date"] or dl.weekday() >= 5 or dl.hour >= 12 or same or not parts:
            continue
        yield dict(fk=r["fk"], date=r["date"], U=r["U"], t0=t0.ceil("min"), book=pd.DataFrame(parts, columns=["K", "k", "oi", "dte", "iv", "isC", "code"]))


def gamma(S, K, sig, Ty):
    v = sig * np.sqrt(Ty); d1 = np.log(S / K) / v + v / 2
    return np.exp(-d1 * d1 / 2) / (sqrt(2 * pi) * S * v)


def build_sessions():
    iv = pd.read_csv(ROOT / "analysis/output/iv_term/iv_term_daily.csv"); iv = iv[iv.stale == 0]
    fc = {}
    rows, drop = [], {"roll_fault": 0, "no_price": 0, "no_near_book": 0, "late_capture": 0, "late_forecast": 0}
    for s in books():
        fk, d = s["fk"], s["date"]
        if roll_fault(fk, d):
            drop["roll_fault"] += 1; continue
        st, cut = window(fk, d)
        if s["t0"] + pd.Timedelta(minutes=1) > st:
            if s["t0"] > cut - pd.Timedelta(hours=3):
                drop["late_capture"] += 1; continue
            st = s["t0"] + pd.Timedelta(minutes=1)
        b = m1(fk); i = b.index.searchsorted(st) - 1
        if i < 0 or st - b.index[i] > pd.Timedelta("30min") or b.index[min(i + 1, len(b) - 1)] > cut:
            drop["no_price"] += 1; continue
        p = float(b.close.iloc[i]); a = s["book"].copy(); a["dte"] = fix_dte(fk, d, a); a = a[(a.dte >= 0) & (a.dte <= MAXDTE)]
        if fk in IDX:
            a = a[~((a.dte == 0) & a.code.str.fullmatch(QTR))]            # quarterly index options settle at the open: gone before the window
        if not len(a):
            drop["no_near_book"] += 1; continue
        hh = cut.tz_convert(NY).strftime("%H:%M")
        Td = np.array([max((pd.Timestamp(f"{(pd.Timestamp(d) + pd.Timedelta(days=int(q))).date()} {hh}", tz=NY).tz_convert("UTC") - st) / pd.Timedelta(days=1), 0.1) for q in a.dte])
        a["Td"] = Td
        # expected move: the straddle of the option that expires today, as a share of its future; else 0.8 x the forecast day move
        t = iv[(iv["product"] == PROD[fk]) & (iv.capture_day == d)]; z = t[t.expiry == d].sort_values("straddle")
        em, src = (float(z.straddle.iloc[-1] / z.future.iloc[-1]) * p, "straddle") if len(z) and z.straddle.iloc[-1] > 0 else (0.8 * s["U"], "forecast")
        c = t.assign(cd=(pd.to_datetime(t.expiry) - pd.Timestamp(d)).dt.days); c = c[(c.cd >= 20) & (c.cd <= 45) & (c.iv > 0) & (c.iv_prior > 0)]
        vol = 0
        if len(c):
            q = c.iloc[(c.cd - 30).abs().argmin()]; vol = int(np.sign(q.iv - q.iv_prior))
        # net gamma by price (dealers long calls, short puts), today's flip
        grid = p + np.linspace(-3, 3, 241) * em
        sg = np.where(a.isC, 1.0, -1.0) * a.oi.to_numpy()
        net = np.array([(sg * gamma(S, a.K.to_numpy(), a.iv.to_numpy(), Td / 365)).sum() for S in grid])
        cr = [grid[j] - net[j] * (grid[j + 1] - grid[j]) / (net[j + 1] - net[j]) for j in range(len(grid) - 1) if net[j] < 0 <= net[j + 1]]   # negative below, positive above
        flip = min(cr, key=lambda x: abs(x - p)) if cr else np.nan
        net0 = float(np.interp(p, grid, net))
        w = a.oi / (a.iv * np.sqrt(a.Td))
        cw = w[a.isC].groupby(a.K[a.isC].round(8)).sum(); pw = w[~a.isC].groupby(a.K[~a.isC].round(8)).sum()
        cw = cw[(cw.index >= p + WALL_MIN * em) & (cw.index <= p + BOX * em)]; pw = pw[(pw.index <= p - WALL_MIN * em) & (pw.index >= p - BOX * em)]
        a0 = a[a.dte == 0]; e0 = a0.groupby(a0.K.round(8)).oi.sum(); e0 = e0[np.abs(e0.index.to_numpy() - p) <= BOX * em]
        if d not in fc:
            f = ROOT / "data/oi_raw_cache" / f"vol_forecast_{d}.json"; j = json.loads(f.read_text(encoding="utf8")) if f.exists() else {}
            fc[d] = (j.get("meta", {}).get("news_flag"), pd.Timestamp(j["computed_at"]) if j.get("computed_at") else None)
        if src == "forecast" and fc[d][1] is not None and fc[d][1] > st:      # A1: an expected move taken from a forecast stamped after the start
            drop["late_forecast"] += 1; continue
        rows.append(dict(fk=fk, date=d, start=st, cut=cut, p=p, em=em, em_src=src, U=s["U"], vol=vol, net0=np.sign(net0), flip=flip,
                         cw=float(cw.idxmax()) if len(cw) else np.nan, pw=float(pw.idxmax()) if len(pw) else np.nan,
                         pin=float(e0.idxmax()) if len(e0) else np.nan, fomc=fc[d][0] == "FOMC Rate", n_legs=int(a.code.nunique())))
    S = pd.DataFrame(rows)
    return S, drop


def day_bars(fk, st, cut):
    b = m1(fk); b = b[(b.index >= st) & (b.index < cut)]
    return b


def levels(r, shift=0.0, src=None):
    """the level set for one day; shift moves every level by that many expected moves; src borrows another day's offsets"""
    q = src if src is not None else r
    f = lambda x: r.p + (x - q.p) / q.em * r.em + shift * r.em if np.isfinite(x) else np.nan
    return dict(flip=f(q.flip), cw=f(q.cw), pw=f(q.pw), pin=f(q.pin), net0=q.net0)


def run_day(r, b, L, vol_filter=True, extra_spread=0.0):
    """One market-day. Signals on 5-minute closes, entry at the next minute's open on the bid or ask, never in the signal bar.
    A bar that reaches both stop and target counts as the stop. Returns trades as dicts."""
    if len(b) < 30:
        return []
    em, cut = r.em, r.cut
    t = b.index; ny = t.tz_convert(NY); hm = ny.hour * 60 + ny.minute
    black = ((hm >= 500) & (hm < 520)) | ((hm >= 590) & (hm < 610)) | (r.fomc & (hm >= 830) & (hm < 880))
    mins = ((cut - t) / pd.Timedelta(minutes=1)).to_numpy()
    o, h, l, c = (b[k].to_numpy() for k in ("open", "high", "low", "close"))
    bo, bh, bl, bc, ao, ah, al, ac = (b[k].to_numpy() for k in ("bid_o", "bid_h", "bid_l", "bid_c", "ask_o", "ask_h", "ask_l", "ask_c"))
    end5 = (hm % 5 == 4)                                   # last minute of a 5-minute bar on the New York clock
    flip, cw, pw, pin = L["flip"], L["cw"], L["pw"], L["pin"]
    pos_reg = lambda x: (x > flip) if np.isfinite(flip) else (L["net0"] > 0)
    trades, pos, losses = [], None, 0
    cw_dead = pw_dead = False; did = set(); pins = 0
    h5 = -np.inf; l5 = np.inf; prev5 = None; csum = 0.0
    n = len(b)
    for i in range(n):
        if pos is not None:                                    # manage the open trade on this minute
            s = pos["side"]; ex = None
            if s > 0:
                if bl[i] <= pos["stop"]: ex, why = min(pos["stop"], bo[i]), "stop"
                elif bh[i] >= pos["target"]: ex, why = pos["target"], "target"
                elif mins[i] <= 6: ex, why = bc[i], "time"
            else:
                if ah[i] >= pos["stop"]: ex, why = max(pos["stop"], ao[i]), "stop"
                elif al[i] <= pos["target"]: ex, why = pos["target"], "target"
                elif mins[i] <= 6: ex, why = ac[i], "time"
            if ex is not None:
                pnl = s * (ex - pos["entry"]) - extra_spread * (ao[pos["i"]] - bo[pos["i"]])
                pos.update(exit=float(ex), why=why, t_exit=t[i], R=pnl / pos["risk"], pnl_em=pnl / em)
                del pos["i"]; trades.append(pos); losses += pos["R"] < 0; pos = None
        csum += c[i]; h5 = max(h5, h[i]); l5 = min(l5, l[i])
        if not end5[i]:
            continue
        cl, hi, lo = c[i], h5, l5; h5 = -np.inf; l5 = np.inf; p5, prev5 = prev5, cl
        if np.isfinite(cw) and cl > cw: cw_dead_now = True
        else: cw_dead_now = False
        if np.isfinite(pw) and cl < pw: pw_dead_now = True
        else: pw_dead_now = False
        sig = None
        if pos is None and losses < MAXLOSS and i + 1 < n and mins[i + 1] > 30 and not black[i + 1] and p5 is not None:      # A1: tested on the entry minute
            twap = csum / (i + 1)
            def tgt(side, entry, cands, fallback=None):
                ok = [x for x in cands if np.isfinite(x) and side * (x - entry) >= MINT * em]
                return min(ok, key=lambda x: abs(x - entry)) if ok else fallback
            if np.isfinite(flip) and "B1" not in did and p5 > flip and cl < flip:
                sig = ("B1", -1, flip, flip + STOP * em, tgt(-1, cl, [pw, r.p - em], cl - 0.5 * em))
            elif np.isfinite(pw) and "B2" not in did and not pos_reg(cl) and p5 >= pw and cl < pw:
                sig = ("B2", -1, pw, pw + STOP * em, tgt(-1, cl, [r.p - em], cl - 0.5 * em))
            elif np.isfinite(cw) and not cw_dead and pos_reg(cl) and hi >= cw and cl < cw:
                sig = ("A", -1, cw, cw + STOP * em, tgt(-1, cl, [twap, pin]))
            elif np.isfinite(pw) and not pw_dead and pos_reg(cl) and lo <= pw and cl > pw:
                sig = ("A", 1, pw, pw - STOP * em, tgt(1, cl, [twap, pin]))
            elif np.isfinite(pin) and mins[i] <= 120 and pins < 2 and PIN_IN * em <= abs(cl - pin) <= PIN_OUT * em:
                sd = 1 if cl < pin else -1
                sig = ("C", sd, pin, None, pin)
            if sig and sig[4] is not None and not (vol_filter and sig[1] == r.vol):       # long needs volatility not rising, short not falling
                kind, sd, lvl, stop, target = sig
                entry = ao[i + 1] if sd > 0 else bo[i + 1]
                if stop is None: stop = entry - sd * STOP * em
                if sd * (entry - stop) > 0.02 * em and sd * (target - entry) > 0:
                    pos = dict(fk=r.fk, date=r.date, kind=kind, side=sd, level=float(lvl), t_signal=t[i], t_entry=t[i + 1], entry=float(entry), stop=float(stop), target=float(target),
                               risk=float(sd * (entry - stop)), em=float(em), i=i + 1)
                    did.add(kind); pins += kind == "C"
        cw_dead |= cw_dead_now; pw_dead |= pw_dead_now
    if pos is not None:                                        # A1: the bars ran out (a half day): closed on the last bar's close
        s = pos["side"]; ex = bc[-1] if s > 0 else ac[-1]; pnl = s * (ex - pos["entry"]) - extra_spread * (ao[pos["i"]] - bo[pos["i"]])
        pos.update(exit=float(ex), why="time", t_exit=t[-1], R=pnl / pos["risk"], pnl_em=pnl / em); del pos["i"]; trades.append(pos)
    return trades
