"""ladder-v2-fair-rerun driver (forge/LADDER_V2_FAIR_RERUN_PREREG.md): rebuild + re-score every ladder-v2 sigma-race
cell with LADDER_LOCK=2026-08-21 and LADDER_REGIME=neutral, into analysis/output/ladder-v2-fair-rerun/<sym>/.
The banked folders analysis/output/ladder-v2-<sym>/ are never written.

    python scripts/ladder-v2-fair-rerun/run_all.py [--workers 4] [SYM ...]     (no SYM = every instrument)

Runs itself at below-normal priority (children inherit it). Resumable: a step whose output exists is skipped, so a
re-launch after a stop carries on. Logs: analysis/output/ladder-v2-fair-rerun/logs/<SYM>.log; status.json after each step.
Then: python scripts/ladder-v2-fair-rerun/summarise.py
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/ladder-v2-fair-rerun"
PY = sys.executable
LOCK_DATE = "2026-08-21"
ENV = {**os.environ, "LADDER_LOCK": LOCK_DATE, "LADDER_REGIME": "neutral", "PYTHONIOENCODING": "utf-8"}
os.environ.update({"LADDER_LOCK": LOCK_DATE, "LADDER_REGIME": "neutral"})
sys.path.insert(0, str(ROOT / "scripts/ladder-v2"))
import ladder as L  # noqa: E402

GUARD = threading.Lock()
STATUS: dict = {}


def below_normal():
    """CLAUDE.md: long research runs at below-normal priority so the broadcast recorder comes first."""
    try:
        import psutil
        p = psutil.Process()
        p.nice(psutil.BELOW_NORMAL_PRIORITY_CLASS if os.name == "nt" else 10)
    except Exception as e:                            # psutil missing: the .ps1 launcher already set the class
        try:
            os.nice(10)
        except Exception:
            print(f"note: could not lower priority ({e}); launch via run_all.ps1", flush=True)


def save():
    with GUARD:
        (OUT / "status.json").write_text(json.dumps(STATUS, indent=1))


def steps(sym):
    d = OUT / sym.lower()
    s = [("build", [PY, "scripts/ladder-v2/ladder.py", "build", sym], d / "build.json"),
         ("score", [PY, "scripts/ladder-v2/ladder.py", "score", sym], d / "results.json")]
    if sym == "EURUSD":                               # the 2021+ settlement-IV race (ladder-v2-eurusd-iv)
        s.append(("score_iv", [PY, "scripts/ladder-v2/ladder.py", "score", sym, "iv"], d / "results_iv.json"))
    return s


def run(sym):
    if not L.tracks_for(sym):
        STATUS[sym] = {"state": "no data"}
        save()
        return
    d = OUT / sym.lower(); d.mkdir(parents=True, exist_ok=True)
    env = {**ENV, "LADDER_OUT": str(d.relative_to(ROOT)).replace("\\", "/")}
    STATUS[sym] = {"state": "running", "tracks": L.tracks_for(sym), "steps": {}}
    save()
    for name, cmd, done in steps(sym):
        if done.exists():
            STATUS[sym]["steps"][name] = "exists"
            continue
        t0 = time.time(); STATUS[sym]["steps"][name] = "running"; save()
        with open(OUT / "logs" / f"{sym}.log", "a", encoding="utf-8") as f:
            f.write(f"\n=== {name}: {' '.join(cmd[1:])} ({time.strftime('%H:%M:%S')}) LOCK={LOCK_DATE} REGIME=neutral\n")
            f.flush()
            rc = subprocess.run(cmd, cwd=ROOT, stdout=f, stderr=subprocess.STDOUT, env=env).returncode
        STATUS[sym]["steps"][name] = f"ok {time.time() - t0:.0f}s" if rc == 0 else f"FAILED rc={rc}"
        save()
        if rc != 0:
            STATUS[sym]["state"] = f"failed at {name}"; save()
            return
    STATUS[sym]["state"] = "done"; save()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("syms", nargs="*")
    a = ap.parse_args()
    below_normal()
    assert str(L.LOCK.date()) == LOCK_DATE, L.LOCK
    (OUT / "logs").mkdir(parents=True, exist_ok=True)
    if (OUT / "status.json").exists():
        STATUS.update(json.loads((OUT / "status.json").read_text()))
    syms = [s.upper() for s in a.syms] or list(L.SYMS)
    t0 = time.time()
    with ThreadPoolExecutor(a.workers) as ex:
        list(ex.map(run, syms))
    print(json.dumps({k: v["state"] for k, v in STATUS.items()}, indent=1))
    print(f"wall time {(time.time() - t0) / 3600:.1f} h. Next: python scripts/ladder-v2-fair-rerun/summarise.py")


if __name__ == "__main__":
    main()
