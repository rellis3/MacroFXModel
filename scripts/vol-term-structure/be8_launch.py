"""BE8 launcher: every (row set, market) as its own process, 4 at a time, below-normal (book section 46)."""
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
names = sys.argv[1:]
jobs = [(m, n) for n in names for m in ("touch", "cp")]


def run(job):
    m, n = job
    t0 = time.time()
    r = subprocess.run([sys.executable, "be8_replicate.py", m, n], capture_output=True, text=True)
    tail = (r.stdout.strip().splitlines() or [""])[-1] if r.returncode == 0 else r.stderr.strip()[-600:]
    print(f"[{time.time() - t0:.0f}s] {m} {n} rc={r.returncode} {tail}", flush=True)


with ThreadPoolExecutor(4) as ex:
    list(ex.map(run, jobs))
print("ALL DONE", flush=True)
