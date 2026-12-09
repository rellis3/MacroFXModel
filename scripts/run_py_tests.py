#!/usr/bin/env python3
"""Run the Python test functions in forge/, roe/ and jarvis_broadcast/ (no pytest needed).

    python scripts/run_py_tests.py

Each test_* function in forge/*_test.py, forge/test_*.py, roe/tests/test_*.py and jarvis_broadcast/test_*.py runs once. A failure fails the
job unless "<module>::<test>" is in tests/KNOWN_FAILING.json with a reason (e.g. it needs M1 data that is not in the
repo). Known failures still run and are printed every time; one that starts passing is reported so it can be removed.
Added 2026-10-31: before that, CI ran none of these (REPO_REVIEW_2026-10-31).
"""
from __future__ import annotations

import glob
import importlib
import inspect
import pathlib
import tempfile
import json
import os
import sys
import time
import unittest
import traceback

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.chdir(ROOT)

files = sorted(glob.glob("forge/*_test.py") + glob.glob("forge/test_*.py")
               + glob.glob("roe/tests/test_*.py") + glob.glob("jarvis_broadcast/test_*.py"))
known = json.load(open("tests/KNOWN_FAILING.json")) if os.path.exists("tests/KNOWN_FAILING.json") else {}

ran = passed = 0
unexpected, still_known, now_passing = [], [], []
class _MonkeyPatch:
    """The part of pytest's monkeypatch fixture this repo's tests use: setattr (object + name), undone after the test."""
    _MISSING = object()
    def __init__(self):
        self._saved = []
    def setattr(self, target, name, value):
        self._saved.append((target, name, getattr(target, name, self._MISSING)))
        setattr(target, name, value)
    def undo(self):
        for target, name, old in reversed(self._saved):
            if old is self._MISSING:
                delattr(target, name)
            else:
                setattr(target, name, old)
        self._saved.clear()


for f in files:
    mod_name = f[:-3].replace("\\", "/").replace("/", ".")
    try:
        mod = importlib.import_module(mod_name)
    except Exception as e:  # noqa: BLE001 — an import error is a failure of every test in the file
        key = f"{mod_name}::<import>"
        (still_known if key in known else unexpected).append((key, f"{type(e).__name__}: {e}"))
        continue
    for name, fn in sorted(vars(mod).items()):
        if not (name.startswith("test_") and callable(fn)):
            continue
        key = f"{mod_name}::{name}"
        ran += 1
        t0 = time.time()
        try:
            # pytest-style fixtures this repo's tests use: tmp_path and monkeypatch
            params = inspect.signature(fn).parameters
            mp = _MonkeyPatch() if "monkeypatch" in params else None
            kw = {"monkeypatch": mp} if mp else {}
            try:
                if "tmp_path" in params:
                    with tempfile.TemporaryDirectory() as d:
                        fn(tmp_path=pathlib.Path(d), **kw)
                else:
                    fn(**kw)
            finally:
                if mp:
                    mp.undo()
            passed += 1
            if key in known:
                now_passing.append(key)
        except Exception as e:  # noqa: BLE001
            msg = f"{type(e).__name__}: {str(e)[:300]}\n{traceback.format_exc(limit=3)}"
            (still_known if key in known else unexpected).append((key, msg))
        dt = time.time() - t0
        if dt > 30:
            print(f"  slow: {key} {dt:.0f}s")
    # unittest.TestCase classes in the same module (roe/tests/test_push.py and others use them): each test method runs once, like a function test
    def _each(suite):
        for t in suite:
            if isinstance(t, unittest.TestSuite):
                yield from _each(t)
            else:
                yield t
    for case in _each(unittest.defaultTestLoader.loadTestsFromModule(mod)):
        key = f"{mod_name}::{case.id().split('.', 1)[-1] if case.id().startswith(mod_name + '.') else case.id()}"
        ran += 1
        res = unittest.TestResult()
        case.run(res)
        if res.wasSuccessful():
            passed += 1
            if key in known:
                now_passing.append(key)
        else:
            msg = "\n".join(tb for _, tb in (res.failures + res.errors))[:600]
            (still_known if key in known else unexpected).append((key, msg))

for key, msg in unexpected:
    print(f"\n✗ {key}\n{msg}")
# On GitHub Actions: one annotation per failing test, so the failing test and its first error line show on the run page and in the public
# annotations API (the full log needs a login).
if os.environ.get("GITHUB_ACTIONS"):
    for key, msg in unexpected[:10]:
        first = next((ln.strip() for ln in str(msg).splitlines() if ln.strip()), "")
        print(f"::error title=Test failed: {key}::" + first[:400].replace("%", "%25"))
print(f"\n{ran} Python tests: {passed} passed, {ran - passed} failed")
if still_known:
    print(f"\nKnown failing on main ({len(still_known)}), not counted — fix and remove from tests/KNOWN_FAILING.json:")
    for key, _ in still_known:
        print(f"  - {key}: {known[key]}")
if now_passing:
    print("\nNow passing — remove from tests/KNOWN_FAILING.json:")
    for key in now_passing:
        print(f"  + {key}")
if unexpected:
    print(f"\nFAILED: {len(unexpected)} test(s) not in the known-failing list.")
    sys.exit(1)
print("\nOK")
