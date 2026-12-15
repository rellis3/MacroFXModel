"""BE8 (book section 46): the A1, A2 run 3, A3 build for DOW and US2000 (same code and order as section 33), below-normal."""
import subprocess
import sys
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
names = sys.argv[1:] or ["DOW", "US2000"]
for step in (["a1_surface.py"], ["a2_seasonal.py", "--run", "3"], ["a3_state_vars.py"]):
    for n in names:
        cmd = [sys.executable, step[0], n] + step[1:]
        print(" ".join(cmd), flush=True)
        r = subprocess.run(cmd)
        if r.returncode:
            sys.exit(f"failed: {cmd}")
print("BUILD DONE", flush=True)
