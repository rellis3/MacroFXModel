"""OANDA overnight financing, rebuilt back to 2004 for the bias backtests (holds of 1 to 20 days pay or earn it daily).

OANDA publishes only today's rates. The server has stored them daily since 2026-09-20 (/api/financing/history,
server.js _captureFinancingSnapshot); before that nothing exists anywhere. So the history is MODELLED:

    mid carry   c(t) = r_base(t) - r_quote(t) + basis_k        (annual %, long base)
    broker cut  s    = s_k                                       (per side, annual %)
    long rate  = c - s          short rate = -c - s              (OANDA's own convention, js/carryDrift.js)

r = each currency's overnight market rate (below). basis_k and s_k are fitted per instrument on the captured days
(median of observed minus differential). Non-FX instruments (indices, metals, energy) have no base-currency rate: their
base is 0 and basis_k absorbs the dividend / lease / storage part, taken as constant - a rough assumption, flagged.

Overnight rates (all free, fetched and cached to data/costs/overnight/):
    USD  fed funds effective (FRED DFF)
    EUR  EONIA to 2019-09-30, then EuroSTR (ECB data portal)
    GBP  SONIA (BoE IADB IUDSOIA)
    JPY  TONA (BoJ FM01 STRDCLUCON)
    CHF  SARON (SNB) from 2009-06; before: the BIS policy rate (SNB target mid-point)
    CAD, AUD, NZD  BIS central-bank policy rates (target overnight rates)

Run:  python scripts/costs/financing_model.py            (no key; reads the server's public financing history)
Out:  data/costs/financing_daily.parquet   instrument, date, long_pct, short_pct, source ('observed' | 'model')
      data/costs/financing_calibration.json   per instrument: basis, cut, days, fit RMSE of c (in-sample), notes
Caveat, stated in the calibration file: the cut and basis are fitted on ~3 months and held fixed back to 2004. A broker's
markup changes over the years; this is the best free estimate, not the history itself.
"""
import csv, io, json, statistics, subprocess, sys, time, urllib.error, urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data" / "costs"
CACHE = OUT / "overnight"
CACHE.mkdir(parents=True, exist_ok=True)
START = "2004-01-01"
SERVER = "https://macrofxmodel-production.up.railway.app"
UA = {"User-Agent": "Mozilla/5.0"}

def get(url, timeout=180, headers=None):
    """urllib first; on a reset or refusal, curl."""
    # FRED drops requests carrying a bare 'Mozilla/5.0' user agent (2026-12-22): it gets the client's own default
    h = {**({} if "stlouisfed.org" in url else UA), **(headers or {})}
    last = None
    for attempt in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout) as r:
                return r.read().decode("utf-8-sig", errors="replace")
        except urllib.error.HTTPError as e:
            if e.code == 404: raise RuntimeError(f"{url[:80]}: HTTP 404")
            last = e
        except Exception as e:
            last = e
        time.sleep(5 * (attempt + 1))
    args = ["curl", "-sS", "-L", "--fail", "-m", str(timeout)] + sum((["-H", f"{k}: {v}"] for k, v in h.items()), []) + [url]
    p = subprocess.run(args, capture_output=True, timeout=timeout + 30)
    if p.returncode == 0:
        return p.stdout.decode("utf-8-sig", errors="replace")
    raise RuntimeError(f"{url[:80]}: {last}; curl: {p.stderr.decode(errors='replace')[:120]}")

def cached(name, fetch):
    f = CACHE / f"{name}.csv"
    if f.exists() and time.time() - f.stat().st_mtime < 86400:
        return pd.read_csv(f, parse_dates=["date"]).set_index("date")["value"]
    s = fetch().dropna().sort_index()
    s = s[~s.index.duplicated(keep="last")]
    s.rename("value").to_frame().rename_axis("date").to_csv(f)
    return s

def ser(rows):
    return pd.Series({pd.Timestamp(d): v for d, v in rows})

def num(v):
    try:
        x = float(str(v).strip()); return x if x == x else None
    except ValueError:
        return None

# ── Sources ─────────────────────────────────────────────────────────────────────────────────────────────────────────
def fred(sid):
    t = get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}&cosd={START}")
    return ser((r[0], num(r[1])) for r in csv.reader(io.StringIO(t)) if r and r[0][:2] in ("19", "20") and num(r[1]) is not None)

def ecb(key):
    t = get(f"https://data-api.ecb.europa.eu/service/data/{key}?format=csvdata&startPeriod={START}")
    return ser((r["TIME_PERIOD"], num(r["OBS_VALUE"])) for r in csv.DictReader(io.StringIO(t)) if num(r["OBS_VALUE"]) is not None)

def boe(code):
    t = get("https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=01/Jan/2004"
            f"&Dateto=now&SeriesCodes={code}&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N", headers={"Accept": "text/csv"})
    rows = []
    for r in csv.reader(io.StringIO(t)):
        if len(r) >= 2 and num(r[1]) is not None:
            try: rows.append((datetime.strptime(r[0].strip(), "%d %b %Y").date().isoformat(), num(r[1])))
            except ValueError: pass
    return ser(rows)

def boj_tona():
    rows = []
    for y0 in range(2004, date.today().year + 1, 10):     # the API pages long requests; one decade per call
        j = json.loads(get(f"https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=FM01&code=STRDCLUCON"
                           f"&startDate={y0}01&endDate={min(y0 + 9, date.today().year)}12"))
        for s in (j.get("RESULTSET") or []):
            d = s.get("VALUES", {})
            for k, v in zip(d.get("SURVEY_DATES", []), d.get("VALUES", [])):
                k = str(k)
                if num(v) is not None and len(k) == 8:
                    rows.append((f"{k[:4]}-{k[4:6]}-{k[6:]}", num(v)))
    return ser(rows)

def snb_saron():
    t = get("https://data.snb.ch/api/cube/snbgwdzid/data/csv/en")
    rows = []
    for r in csv.reader(io.StringIO(t), delimiter=";"):
        if len(r) >= 3 and r[1].strip().strip('"') == "SARON" and num(r[2]) is not None:
            rows.append((r[0].strip().strip('"'), num(r[2])))
    return ser(rows)

EUR_NOTE = {}
def eur_overnight_pre2019():
    """EONIA (ECB FM business-daily). If the ECB portal will not serve it, a stand-in from the ECB's own rates: the main
    refinancing rate before 15 Oct 2008 (EONIA traded at it), the deposit rate + 8bp after (excess liquidity pinned EONIA
    near the floor; 2011 is the known weak spot). The calibration file says which was used."""
    try:
        s = ecb("FM/B.U2.EUR.4F.MM.EONIA.HSTA"); EUR_NOTE["eur"] = "EONIA (ECB FM)"; return s
    except Exception as e:
        # the MRO was a variable-rate tender with a minimum bid until 15 Oct 2008 (MRR_MBR), fixed-rate after (MRR_FR)
        mro, dfr = pd.concat([ecb("FM/D.U2.EUR.4F.KR.MRR_MBR.LEV"), ecb("FM/D.U2.EUR.4F.KR.MRR_FR.LEV")]), ecb("FM/D.U2.EUR.4F.KR.DFR.LEV")
        mro = mro[~mro.index.duplicated(keep="last")]
        days = pd.date_range(START, "2019-09-30", freq="D")
        mro, dfr = mro.sort_index().reindex(days, method="ffill"), dfr.sort_index().reindex(days, method="ffill")
        EUR_NOTE["eur"] = f"EONIA unavailable ({str(e)[:60]}): MRO minimum bid to 2008-10-14, deposit rate + 0.08 after"
        return pd.concat([mro[mro.index < "2008-10-15"], dfr[dfr.index >= "2008-10-15"] + 0.08])

_BIS = None
def bis(area):
    global _BIS
    if _BIS is None:
        t = get(f"https://stats.bis.org/api/v2/data/dataflow/BIS/WS_CBPOL/1.0/D.CA+AU+NZ+CH?format=csv&startPeriod={START}", timeout=300)
        _BIS = {}
        for r in csv.DictReader(io.StringIO(t)):
            if num(r["OBS_VALUE"]) is not None:
                _BIS.setdefault(r["REF_AREA"], []).append((r["TIME_PERIOD"], num(r["OBS_VALUE"])))
    return ser(_BIS.get(area, []))

def overnight():
    eonia = cached("EUR_EONIA", eur_overnight_pre2019)
    estr = cached("EUR_ESTR", lambda: ecb("EST/B.EU000A2X2A25.WT"))
    saron = cached("CHF_SARON", snb_saron)
    ch_pol = cached("CHF_BIS", lambda: bis("CH"))
    r = {
        "USD": cached("USD_DFF", lambda: fred("DFF")),
        "EUR": pd.concat([eonia[eonia.index < "2019-10-01"], estr[estr.index >= "2019-10-01"]]),
        "GBP": cached("GBP_SONIA", lambda: boe("IUDSOIA")),
        "JPY": cached("JPY_TONA", boj_tona),
        "CHF": pd.concat([ch_pol[ch_pol.index < saron.index.min()], saron]) if len(saron) else ch_pol,
        "CAD": cached("CAD_BIS", lambda: bis("CA")),
        "AUD": cached("AUD_BIS", lambda: bis("AU")),
        "NZD": cached("NZD_BIS", lambda: bis("NZ")),
    }
    days = pd.date_range(START, date.today(), freq="D")
    return pd.DataFrame({k: v.sort_index().reindex(days, method="ffill") for k, v in r.items()}), {k: str(v.index.min().date()) for k, v in r.items()}

# ── Calibration and the model ───────────────────────────────────────────────────────────────────────────────────────
def legs(inst):
    b, q = inst.split("_", 1)
    return (b if len(b) == 3 and b.isalpha() and b not in ("XAU", "XAG", "XPT", "XPD", "XCU", "BCO") else None), q

def main():
    rates, starts = overnight()
    hist = json.loads(get(f"{SERVER}/api/financing/history?full=1", timeout=120)).get("days", [])
    obs = {}
    for d in hist:
        for inst, x in (d.get("rates") or {}).items():
            lr, sr = x.get("longRate"), x.get("shortRate")
            # both rates 0 = OANDA's placeholder on some days (mostly weekends), not a real zero carry: dropped
            if isinstance(lr, (int, float)) and isinstance(sr, (int, float)) and not (lr == 0 and sr == 0):
                obs.setdefault(inst, {})[d["date"]] = (lr * 100, sr * 100)     # OANDA gives decimals; percent here
    cal, frames = {}, []
    days = rates.index
    for inst, by in sorted(obs.items()):
        b, q = legs(inst)
        if q not in rates.columns or (b is not None and b not in rates.columns):
            continue
        diff = (rates[b] if b else 0) - rates[q]
        cs, ss, resid = [], [], []
        for d, (lp, sp) in by.items():
            c, s = (lp - sp) / 2, -(lp + sp) / 2
            dv = diff.get(pd.Timestamp(d))
            if dv is None or dv != dv:
                continue
            cs.append(c - dv); ss.append(s)
        if len(cs) < 10:
            continue
        basis, cut = statistics.median(cs), statistics.median(ss)
        resid = [x - basis for x in cs]
        cal[inst] = {"base": b, "quote": q, "days": len(cs), "basis_pct": round(float(basis), 4), "cut_pct": round(float(cut), 4),
                     "fit_rmse_pct": round(float((sum(x * x for x in resid) / len(resid)) ** 0.5), 4),
                     "fit_mad_pct": round(float(statistics.median(abs(x) for x in resid)), 4),
                     "note": "FX: basis should be near 0" if b else "non-FX: basis = dividend / lease / storage, held constant (rough)"}
        c = diff + basis
        df = pd.DataFrame({"instrument": inst, "date": days, "long_pct": (c - cut).values, "short_pct": (-c - cut).values, "source": "model"})
        o = pd.DataFrame([(pd.Timestamp(d), lp, sp) for d, (lp, sp) in by.items()], columns=["date", "long_obs", "short_obs"]).set_index("date")
        df = df.set_index("date").join(o)
        m = df["long_obs"].notna()
        df.loc[m, "long_pct"], df.loc[m, "short_pct"], df.loc[m, "source"] = df.loc[m, "long_obs"], df.loc[m, "short_obs"], "observed"
        frames.append(df.drop(columns=["long_obs", "short_obs"]).reset_index())
    if not frames:
        sys.exit("no instruments calibrated")
    out = pd.concat(frames, ignore_index=True)
    out["date"] = out["date"].dt.date.astype(str)
    out.to_parquet(OUT / "financing_daily.parquet", index=False)
    (OUT / "financing_calibration.json").write_text(json.dumps({
        "built": datetime.now(timezone.utc).isoformat(timespec="seconds"), "observedDays": len(hist),
        "observedFrom": hist[0]["date"] if hist else None, "overnightFrom": starts,
        "eurOvernight": EUR_NOTE.get("eur", "cached (see data/costs/overnight/EUR_EONIA.csv)"),
        "caveat": "cut and basis fitted on the observed days only and held fixed back to 2004; a broker's markup changes over years",
        "instruments": cal}, indent=1))
    fx = {k: v for k, v in cal.items() if v["base"]}
    print(f"{len(cal)} instruments, {len(out)} rows; overnight from {starts}")
    print(f"FX |basis| median {statistics.median(abs(v['basis_pct']) for v in fx.values()):.3f}%, cut median {statistics.median(v['cut_pct'] for v in fx.values()):.3f}%, fit RMSE median {statistics.median(v['fit_rmse_pct'] for v in fx.values()):.3f}%, worst {max(fx, key=lambda k: fx[k]['fit_rmse_pct'])} {max(v['fit_rmse_pct'] for v in fx.values()):.3f}%")
    for k in ("EUR_USD", "USD_JPY", "AUD_JPY", "GBP_USD", "USD_CHF", "NZD_USD", "XAU_USD", "SPX500_USD", "DE30_EUR"):
        if k in cal: print(k, cal[k])

if __name__ == "__main__":
    main()
