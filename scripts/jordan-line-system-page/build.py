"""Builds the data behind jordan-line-system.html: one page for all of Jordan's line-system work across assets.

Reads only banked or finished outputs. Never reads a study's per-window files before its summary has run
(listing passes run without fakes and with non-tick fills, so they are not results).

  python scripts/jordan-line-system-page/build.py

Writes analysis/output/jordan-line-system/page.json and trades_<F|C>_<SYM>.json (one per market shown).
Re-run after any of the studies below finishes; the page picks the new files up with no code change.
"""
import json, re, datetime as dt
from pathlib import Path
from zoneinfo import ZoneInfo
import numpy as np, pandas as pd

ROOT = Path(__file__).resolve().parents[2]
A = ROOT / "analysis/output"
OUT = A / "jordan-line-system"
LON = ZoneInfo("Europe/London")
FAMS = ("oh", "ol", "cup", "cdn", "hlH", "hlL")
SHORT = {"oh": True, "cup": True, "hlH": True, "ol": False, "cdn": False, "hlL": False}
NAME = {"cup": "Close+", "cdn": "Close−", "hlH": "HL up", "hlL": "HL down", "oh": "OH", "ol": "OL"}
TIERS = (50, 75, 90)
OC = {0: "target", 1: "stop", 2: "break-even", 3: "22:00 exit"}
LABEL = {"GOLD": "Gold", "NQ": "Nasdaq 100", "EURUSD": "EUR/USD", "SPX500": "S&P 500", "US30": "Dow",
         "US2000": "Russell 2000", "GBPUSD": "GBP/USD", "AUDUSD": "AUD/USD", "NZDUSD": "NZD/USD",
         "USDCAD": "USD/CAD", "USDCHF": "USD/CHF", "USDJPY": "USD/JPY", "EURJPY": "EUR/JPY", "UK100": "FTSE 100",
         "DE30": "DAX"}
FUT = {"GOLD": "GC", "NQ": "NQ", "EURUSD": "6E", "SPX500": "ES", "US30": "YM", "US2000": "RTY", "GBPUSD": "6B",
       "AUDUSD": "6A", "NZDUSD": "6N", "USDCAD": "6C", "USDCHF": "6S", "USDJPY": "6J"}


def f(x, n=4):
    try:
        x = float(x)
    except (TypeError, ValueError):
        return None
    return None if not np.isfinite(x) else round(x, n)


def line_of(k):
    k = int(k); fam, tier = FAMS[k // 3], TIERS[k % 3]
    return f"{NAME[fam]} P{tier}", ("short" if SHORT[fam] else "long")


def lon(u):
    return dt.datetime.fromtimestamp(int(u) * 60, dt.timezone.utc).astimezone(LON).strftime("%H:%M")


def trades_json(X, kind, sym):
    """Compact trade list. R and gross R only (no money: public repo)."""
    X = X.sort_values(["date", "fill_u"])
    rows = []
    for r in X.itertuples(index=False):
        ln, side = line_of(r.k)
        stop = r.entry + r.S if side == "short" else r.entry - r.S
        rows.append([pd.Timestamp(r.date).strftime("%Y-%m-%d"), lon(r.fill_u), lon(r.exit_u), ln, side,
                     f(r.entry, 5), f(stop, 5), f(r.tp, 5), f(r.exit, 5), f(r.R, 3), f(r.gR, 3),
                     OC.get(int(r.oc), str(r.oc)), bool(getattr(r, "cov", True))])
    name = f"trades_{kind}_{sym}.json"
    json.dump({"cols": ["date", "fill", "exit_t", "line", "side", "entry", "stop", "target", "exit", "R", "gR",
                        "outcome", "tick"], "rows": rows}, open(OUT / name, "w", encoding="utf-8"), separators=(",", ":"))
    return name


def daily(X):
    g = X.groupby(pd.to_datetime(X.date).dt.strftime("%Y-%m-%d")).R.sum()
    return [[d, f(v, 3)] for d, v in g.items()]


def banked():
    """line-edge-gold-vs-eur: futures, data to 2026-12-02, our lines (Q) and Jordan's recipe lines (J)."""
    base = A / "line-edge-gold-vs-eur"
    out = {}
    for sym in ("GOLD", "NQ", "EURUSD"):
        R = json.load(open(base / f"results_{sym}.json"))["sets"]
        X = pd.read_parquet(base / "Q" / f"trades_{sym}_base.parquet")
        win = {"GOLD": "2m", "NQ": "2m", "EURUSD": "1m"}[sym]
        q, j = R["Q"], R["J"]
        out[sym] = dict(
            sym=sym, label=LABEL[sym], fut=FUT[sym], kind="F", study="line-edge-gold-vs-eur", win=win,
            IS_n=q["IS_n"], IS_R=f(q["IS_R"]), OOS_n=q["OOS_n"], OOS_R=f(q["OOS_R"]), OOS_ci=[f(v) for v in q["OOS_ci"]],
            OOS_gross=f(q["OOS_gross"]), gross_ci=[f(v) for v in q["gross_ci"]], cost_R=f(q["cost_R"]),
            fake_R=f(q["fake_R"]), fake_p95=f(q["fake_R_p95"]), cov=f(X["cov"].mean() * 100, 1),
            by_year=[[int(y), int(n), f(g), f(r)] for y, n, g, r in q["by_year"]],
            by_session={k: dict(n=v["n"], gross=f(v["gross"]), net=f(v["net"])) for k, v in q["by_session"].items()},
            recipe=dict(OOS_n=j["OOS_n"], OOS_R=f(j["OOS_R"]), OOS_gross=f(j["OOS_gross"]),
                        gross_ci=[f(v) for v in j["gross_ci"]], cost_R=f(j["cost_R"])),
            trades=trades_json(X, "F", sym), daily=daily(X))
    return out


def scan(dirname, kind):
    """A finished scan's results.json (written by its summary stage) plus the picked window's trades."""
    d = A / dirname
    res = d / "results.json"
    status = None
    st = A / "line-system-portfolio-scan" / "driver_status.txt"
    if st.exists():
        status = "driver: " + [s for s in st.read_text().splitlines() if s.strip()][-1]
    pf = sorted((A / "line-system-portfolio-scan").glob("prefetch_*.log"), key=lambda p: p.stat().st_mtime)
    if pf:
        prog = [s for s in pf[-1].read_text(errors="ignore").splitlines() if " left" in s and "feed down" not in s]
        if prog: status = (status + " · " if status else "") + "tick download: " + prog[-1]
    if not res.exists():
        return dict(done=False, status=status)
    R = json.load(open(res))
    markets = []
    for p in R["per_market"]:
        sym, w = p["sym"], p["win"]
        X = pd.read_parquet(d / sym / w / f"trades_{sym}_base.parquet")
        X = X[pd.to_datetime(X.date) <= "2026-12-02"]
        markets.append(dict(
            sym=sym, label=LABEL.get(sym, sym), fut=FUT.get(sym), kind=kind, win=w, seen=p.get("seen"),
            IS_n=p["IS_n"], IS_R=f(p["IS_R"]), OOS_n=p["OOS_n"], OOS_R=f(p["OOS_R"]),
            OOS_ci=[f(v) for v in p["OOS_ci"]], OOS_gross=f(p["OOS_gross"]), gross_ci=[f(v) for v in p["gross_ci"]],
            cost_R=f(p["cost_R"]), fake_R=f(p["fake_mean"]), fake_p95=f(p["fake_p95"]), cov=f(p["cov"], 1),
            longs=f(p["longs"]), shorts=f(p["shorts"]), in_sel=p["in_sel"], bh=p.get("bh"),
            by_year=[[int(y), int(n), None, f(r)] for y, n, r in p["by_year"]],
            trades=trades_json(X, kind, sym), daily=daily(X)))
    ports = []
    for key in ("H1", "H2", "all13", "hindsight"):
        if key in R: ports.append(R[key])
    ports += R.get("extra", [])
    clean = lambda r: {k: (f(v) if isinstance(v, float) else v) for k, v in r.items()}
    return dict(done=True, verdict=R["verdict"], picks=R["picks"], markets=markets,
                portfolios=[clean(p) for p in ports], grid=[clean(g) for g in R["grid"]])


def steps():
    t = (ROOT / "plans/JORDAN_STEPS.md").read_text(encoding="utf-8")
    rows = []
    for ln in t.splitlines():
        m = re.match(r"\|\s*(\d+)\s*\|(.*)\|\s*$", ln)
        if m:
            c = [x.strip() for x in m.group(2).split("|")]
            rows.append(dict(n=int(m.group(1)), date=c[0], said=c[1], did=c[2], verdict=c[3], status=c[4]))
    opens = [dict(id=m.group(1), title=m.group(2).strip(), status=m.group(3))
             for m in re.finditer(r"\*\*([A-F])\. (.+?) \((\w+)[^)]*\)\.?\*\*", t)]
    return rows, opens


def poke():
    out = dict(gold=dict(verdict="NULL", study="gold-line-poke-size", note="10 arms; no poke size beat the 10%-of-stop base on 2023–26"))
    r = A / "line-poke-size-nq-6e" / "results.json"
    if r.exists():
        out["nq_6e"] = json.load(open(r))
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rows, opens = steps()
    ex = sorted(p.name for p in (A / "line-system-trade-examples").glob("GOLD_*.png"))
    page = dict(
        built=dt.datetime.now(LON).strftime("%Y-%m-%d %H:%M"),
        steps=rows, open_steps=opens, banked=banked(),
        fut_scan=scan("line-system-portfolio-scan", "F"), cfd_scan=scan("line-system-cfd-scan", "C"),
        poke=poke(), examples=ex,
        forward=dict(study="line-system-forward-record", window="sessions 2026-12-03 to 2027-06-01",
                     look="one look on or after 2027-06-02",
                     arms=["F1 gold, our lines, 2m stop", "B1 6E on Jordan's recipe lines, 1m stop",
                           "P1 the futures portfolio picked on 2021–22"]))
    json.dump(page, open(OUT / "page.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("wrote", OUT / "page.json", "fut done:", page["fut_scan"]["done"], "cfd done:", page["cfd_scan"]["done"])


if __name__ == "__main__":
    main()
