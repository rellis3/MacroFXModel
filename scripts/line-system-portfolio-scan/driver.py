"""Unattended driver for line-system-portfolio-scan, line-system-cfd-scan and line-poke-size-nq-6e (laptop, below-normal
priority). Launch it detached so it survives the Claude session ending:

    Start-Process python -ArgumentList 'scripts/line-system-portfolio-scan/driver.py' -WindowStyle Hidden

Stages (each skipped when already done; safe to re-launch):
  1. listing passes (real trades only, no tick fetch) for markets without a missing_hours list; a prefetch of the hours
     listed so far runs alongside;
  2. prefetch of every listed hour (8 threads, waits out feed outages);
  3. full runs (20 fake line sets) per market and window, with no fetching; a window whose tick coverage is < 97% gets
     its new missing hours prefetched and is re-run (up to 3 rounds);
  4. poke-size runs on NQ and 6E (same coverage loop);
  5. summaries. Status in analysis/output/line-system-portfolio-scan/driver_status.txt.
"""
import os, sys, subprocess, time, threading
from pathlib import Path
import pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:  # noqa: BLE001
    pass

ROOT = Path(__file__).resolve().parents[2]
PY = sys.executable
FUT = ROOT / "analysis/output/line-system-portfolio-scan"
CFD = ROOT / "analysis/output/line-system-cfd-scan"
POKE = ROOT / "analysis/output/line-poke-size-nq-6e"
STATUS = FUT / "driver_status.txt"
FUT_SYMS = ["GOLD", "NQ", "EURUSD", "SPX500", "US30", "US2000", "GBPUSD", "AUDUSD", "NZDUSD", "USDCAD", "USDCHF", "USDJPY"]
CFD_SYMS = ["GOLD", "NQ", "EURUSD", "EURJPY", "SPX500", "US30", "US2000", "UK100", "DE30",
            "GBPUSD", "AUDUSD", "NZDUSD", "USDCAD", "USDCHF", "USDJPY"]
WINS = ["1m", "2m", "3m"]
ENV = {**os.environ, "LS_EXT_TO": "2026-12-02", "PYTHONIOENCODING": "utf-8", "LS_NOFETCH": "1"}
SCRIPT = {"F": "scripts/line-system-portfolio-scan/run.py", "C": "scripts/line-system-cfd-scan/run.py"}
OUTD = {"F": FUT, "C": CFD}


def say(s):
    line = f"{time.strftime('%Y-%m-%d %H:%M')} {s}"
    print(line, flush=True)
    with open(STATUS, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def sh(args, log, extra=None):
    env = dict(ENV, **(extra or {}))
    with open(log, "a", encoding="utf-8") as f:
        r = subprocess.run([PY] + args, cwd=ROOT, env=env, stdout=f, stderr=subprocess.STDOUT)
    return r.returncode


def prefetch(tag):
    return sh(["scripts/line-system-portfolio-scan/prefetch.py", str(FUT.relative_to(ROOT)), str(CFD.relative_to(ROOT)),
               str(POKE.relative_to(ROOT))], FUT / f"prefetch_{tag}.log")


def listed(track, sym):
    return all((OUTD[track] / sym / w / "missing_hours.txt").exists() for w in WINS)


def coverage(track, sym, w):
    f = OUTD[track] / sym / w / f"trades_{sym}_base.parquet"
    fk = OUTD[track] / sym / w / "fakes.parquet"
    if not (f.exists() and fk.exists()): return None, False
    X = pd.read_parquet(f, columns=["cov"]); n = len(pd.read_parquet(fk, columns=["perm"]))
    return float(X["cov"].mean() * 100) if len(X) else 0.0, n > 0


def main():
    say("driver start")
    # 1. listing passes, with a prefetch of what is listed already running alongside
    pf = threading.Thread(target=prefetch, args=("a",)); pf.start()
    for track, syms in (("F", FUT_SYMS), ("C", CFD_SYMS)):
        for s in syms:
            if listed(track, s): continue
            say(f"list {track} {s}")
            rc = sh([SCRIPT[track], s], OUTD[track] / f"list_{s}.log", {"LS_LIST_ONLY": "1"})
            if rc: say(f"  list {track} {s} exit {rc}")
    pf.join()
    # 2. prefetch everything listed
    say("prefetch all listed hours"); prefetch("b"); say("prefetch done")
    # 3. full runs with the coverage loop
    for track, syms in (("F", FUT_SYMS), ("C", CFD_SYMS)):
        for s in syms:
            for rnd in range(3):
                todo = [w for w in WINS if not ((c := coverage(track, s, w))[0] is not None and c[1] and c[0] >= 97)]
                if not todo: break
                say(f"run {track} {s} {todo} (round {rnd + 1})")
                rc = sh([SCRIPT[track], s] + todo, OUTD[track] / f"run_{s}.log")
                if rc: say(f"  run {track} {s} exit {rc}")
                low = [w for w in todo if (coverage(track, s, w)[0] or 0) < 97]
                if not low: break
                say(f"  {track} {s} coverage < 97% on {low}: prefetch and re-run"); prefetch(f"{track}_{s}_{rnd}")
            say(f"done {track} {s}: " + ", ".join(f"{w} {coverage(track, s, w)[0]}" for w in WINS))
    # 4. poke runs (one arm per run dir; a low-coverage arm dir is removed and re-run after a prefetch)
    for s in ("NQ", "EURUSD"):
        for rnd in range(3):
            say(f"poke {s} round {rnd + 1}")
            rc = sh(["scripts/line-poke-size-nq-6e/run.py", s], POKE / f"run_{s}.log")
            if rc: say(f"  poke {s} exit {rc}")
            low = []
            for d in sorted((POKE / s).glob("*")):
                f = d / f"trades_{s}_base.parquet"
                if f.exists() and pd.read_parquet(f, columns=["cov"])["cov"].mean() * 100 < 97: low.append(d)
            if not low: break
            say(f"  poke {s} low coverage {[d.name for d in low]}: prefetch, re-run")
            prefetch(f"poke_{s}_{rnd}")
            for d in low:
                (d / f"trades_{s}_base.parquet").unlink()
    # 5. summaries
    say("summaries")
    sh([SCRIPT["F"], "summary"], FUT / "summary.log")
    sh([SCRIPT["C"], "summary"], CFD / "summary.log")
    sh(["scripts/line-poke-size-nq-6e/run.py", "summary"], POKE / "summary.log")
    say("driver finished")


if __name__ == "__main__":
    FUT.mkdir(parents=True, exist_ok=True); CFD.mkdir(parents=True, exist_ok=True); POKE.mkdir(parents=True, exist_ok=True)
    main()
