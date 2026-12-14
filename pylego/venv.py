"""Run MT5 bots under the project venv, whatever `python` the terminal found.

Only `.venv` has the MetaTrader5 package. A bot started with a bare `python`
(C:\\Python314 on the laptop) could not import it and quietly fell back to
PAPER even with --live (oi_bot, 2026-12-14). Call `ensure_mt5_python()` first
thing in a bot's main(): if MetaTrader5 is missing here but `.venv` exists, it
re-runs the same command under `.venv` and exits with that run's exit code.
"""
from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VENV_PY = ROOT / ".venv" / "Scripts" / "python.exe"
_GUARD = "PYLEGO_VENV_REEXEC"


def _same(a: Path, b: Path) -> bool:
    try:
        return os.path.samefile(a, b)
    except OSError:
        return False


def ensure_mt5_python(log=None) -> None:
    if importlib.util.find_spec("MetaTrader5") is not None:
        return
    if os.environ.get(_GUARD) or not VENV_PY.exists() or _same(Path(sys.executable), VENV_PY):
        return   # nothing better to switch to; the bot's own paper fallback applies
    msg = f"MetaTrader5 is not installed for {sys.executable} -- restarting under {VENV_PY}"
    (log.warning if log else print)(msg)
    env = {**os.environ, _GUARD: "1"}
    try:
        rc = subprocess.call([str(VENV_PY), *sys.orig_argv[1:]], env=env)
    except KeyboardInterrupt:
        rc = 130
    sys.exit(rc)
