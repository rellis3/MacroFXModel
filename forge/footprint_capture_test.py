"""scripts/footprint/footprint_capture.py: roll dates against the measured volume leaders, incremental reader against the batch builder."""
import importlib.util
import json
import pathlib
import tempfile
from datetime import date, timedelta

import numpy as np
import pandas as pd

HERE = pathlib.Path(__file__).resolve().parents[1] / "scripts" / "footprint"


def _load(name):
    spec = importlib.util.spec_from_file_location(name, HERE / f"{name}.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


fc = _load("footprint_capture")
HDR = "﻿time,exch_time,type,price,volume,bid,ask\r\n"
NONE = "-1.7976931348623157E+308"


def _row(t, kind, px, vol, bid, ask):
    return f"2026-11-09T{t}.000Z,2026-11-09T{t}.000Z,{kind},{px},{vol},{bid},{ask}\r\n"


def _write(path, text, mode="w"):
    with open(path, mode, encoding="utf-8", newline="") as w:
        w.write(text)


# Switch dates from analysis/output/nt8/continuous/<ROOT>_rolls.csv, 2025-26: the date that file changes to this contract.
MEASURED = {
    "NQ": [("2025-06-16", "NQ 09-25"), ("2025-09-16", "NQ 12-25"), ("2025-12-15", "NQ 03-26"), ("2026-03-16", "NQ 06-26"), ("2026-06-15", "NQ 09-26"), ("2026-09-14", "NQ 12-26")],
    "ES": [("2025-06-16", "ES 09-25"), ("2025-09-15", "ES 12-25"), ("2025-12-15", "ES 03-26"), ("2026-03-16", "ES 06-26"), ("2026-06-15", "ES 09-26"), ("2026-09-14", "ES 12-26")],
    "6E": [("2025-06-15", "6E 09-25"), ("2025-09-14", "6E 12-25"), ("2025-12-14", "6E 03-26"), ("2026-03-15", "6E 06-26"), ("2026-06-15", "6E 09-26"), ("2026-09-14", "6E 12-26")],
    "GC": [("2025-11-25", "GC 02-26"), ("2026-01-28", "GC 04-26"), ("2026-03-29", "GC 06-26"), ("2026-05-27", "GC 08-26")],
    "FDAX": [("2026-06-19", "FDAX 09-26"), ("2026-09-18", "FDAX 12-26")],
    "6B": [("2026-06-15", "6B 09-26"), ("2026-09-14", "6B 12-26")],
    "6N": [("2026-06-15", "6N 09-26"), ("2026-09-14", "6N 12-26")],
    "YM": [("2026-06-15", "YM 09-26"), ("2026-09-14", "YM 12-26")],
    "RTY": [("2026-06-15", "RTY 09-26"), ("2026-09-14", "RTY 12-26")],
    "CL": [("2026-03-17", "CL 05-26"), ("2026-04-16", "CL 06-26"), ("2026-05-17", "CL 07-26"), ("2026-06-17", "CL 08-26"), ("2026-07-19", "CL 09-26"), ("2026-08-18", "CL 10-26"), ("2026-09-20", "CL 11-26")],
}


def test_front_contract_is_within_three_days_of_every_measured_roll():
    for root, rolls in MEASURED.items():
        for day, want in rolls:
            d = date.fromisoformat(day)
            got = fc.front_contract(root, d + timedelta(days=3))
            assert got == want, (root, day, want, got)
            assert fc.front_contract(root, d - timedelta(days=4)) != want, (root, day, "rolled too early")


def test_front_contract_on_known_dates_and_year_end():
    d = date(2026, 11, 7)
    assert [fc.front_contract(r, d) for r in fc.DEFAULT_ROOTS] == ["NQ 12-26", "ES 12-26", "YM 12-26", "RTY 12-26", "FDAX 12-26", "GC 12-26", "CL 12-26", "6E 12-26", "6B 12-26", "6J 12-26", "6A 12-26", "6C 12-26", "6S 12-26", "6N 12-26", "SI 12-26", "HG 12-26", "NG 12-26", "ZN 12-26"]
    assert all(fc.TICK.get(r) for r in fc.DEFAULT_ROOTS)
    assert fc.front_contract("NQ", date(2026, 12, 14)) == "NQ 03-27"
    assert fc.front_contract("CL", date(2026, 11, 20)) == "CL 01-27"
    assert fc.front_contract("CL", date(2026, 12, 20)) == "CL 02-27"
    assert fc.front_contract("GC", date(2026, 12, 1)) == "GC 02-27"
    jan = date(2027, 1, 4)
    assert [fc.front_contract(r, jan) for r in ("SI", "HG", "NG", "ZN")] == ["SI 03-27", "HG 03-27", "NG 02-27", "ZN 03-27"]
    assert fc.front_contract("NG", date(2027, 1, 25)) == "NG 03-27" and fc.front_contract("ZN", date(2027, 2, 27)) == "ZN 06-27" and fc.front_contract("SI", date(2027, 2, 27)) == "SI 05-27"
    # Every calendar day of two years resolves, and a root only ever moves forward.
    for r in fc.DEFAULT_ROOTS:
        last = None
        for i in range(730):
            c = fc.front_contract(r, date(2026, 1, 1) + timedelta(days=i))
            key = (int(c[-2:]), int(c[-5:-3]))
            assert last is None or key >= last, (r, c)
            last = key


def test_quote_rule_tick_fallback_and_partial_lines():
    with tempfile.TemporaryDirectory() as td:
        f = pathlib.Path(td) / "2026-11-09_ticks_v2.csv"
        _write(f, HDR + _row("13:30:00", "Bid", 100, 5, NONE, NONE) + _row("13:30:01", "Last", 100.25, 3, 100, 100.25) + _row("13:30:02", "Last", 100, 2, 100, 100.25))
        t = fc.Tape("NQ 12-26", 0.25)
        assert t.poll(f) == 2
        assert t.poll(f) == 0                                                     # nothing new, nothing counted twice
        _write(f, _row("13:31:00", "Last", 100.5, 4, NONE, NONE) + "2026-11-09T13:31:01.000Z,2026-11-09T13:31:01.000Z,La", "a")   # no quote, then a half-written line
        assert t.poll(f) == 1                                                     # the half line waits
        _write(f, "st,100.25,6,100,100.5\r\n", "a")
        assert t.poll(f) == 1
        d = t.doc("2026-11-09")
        assert d["counts"] == dict(quote=2, tick_fallback=2)
        assert d["bars"][0][:5] == [810, 100.25, 100.25, 100, 100]
        assert d["bars"][0][5] == [[0, 2, 0], [1, 0, 3]]                          # 100 sold at the bid, 100.25 bought at the ask
        assert d["bars"][1][5] == [[0, 6, 0], [1, 0, 4]]                          # 100.5: no quote, price rose, tick rule says buy. 100.25: inside the spread, price fell, sell


def test_incremental_matches_the_batch_builder_on_random_ticks():
    bf = _load("build_footprint")
    rng = np.random.default_rng(20261107)
    n = 4000
    px = 100 + np.cumsum(rng.integers(-1, 2, n)) * 0.25
    sec = np.sort(rng.integers(0, 3600, n))
    vol = rng.integers(1, 9, n)
    with tempfile.TemporaryDirectory() as td:
        f = pathlib.Path(td) / "2026-11-09_ticks_v2.csv"
        _write(f, HDR + "".join(_row(f"13:{s // 60:02d}:{s % 60:02d}", "Last", p, v, NONE, NONE) for s, p, v in zip(sec, px, vol)))
        t = fc.Tape("NQ 12-26", 0.25)
        t.poll(f)
        raw = pd.DataFrame(dict(t=pd.to_datetime([f"2026-11-09T13:{s // 60:02d}:{s % 60:02d}Z" for s in sec]), price=px, volume=vol))
        raw["side"] = bf.tick_rule(px)
        assert t.doc("2026-11-09")["bars"] == bf.build(raw, 0.25, 1)


def test_rebin_keeps_every_contract():
    t = fc.Tape("6E 12-26", 0.00005)
    with tempfile.TemporaryDirectory() as td:
        f = pathlib.Path(td) / "2026-11-09_ticks_v2.csv"
        _write(f, HDR + "".join(_row(f"13:{m:02d}:00", "Last", 1.16 + m * 0.00005, m + 1, 1.0, 1.16) for m in range(9)))
        t.poll(f)
    d = t.doc("2026-11-09")
    r = fc.rebin(d)
    tot = lambda x: sum(s + b for bar in x["bars"] for _, s, b in bar[5])
    assert tot(r) == tot(d) == sum(range(1, 10)) and [b[0] for b in r["bars"]] == [780, 785] and r["base"] == 5
    assert json.dumps(r)


def test_recorder_never_stops_and_one_bad_market_cannot_block_the_rest():
    import types
    today = date(2026, 12, 14)                                                   # NQ has rolled to 03-27; the old contract is still recording
    rec = {"NQ 12-26": {}}
    calls = []

    def fake(req, **_):
        calls.append(req["op"])
        if req["op"] == "record_status":
            return dict(rec)
        assert req["op"] == "record_start", req
        inst = req["instruments"][0]
        if inst == "ES 03-27":
            return {"error": "unknown instrument"}
        if inst == "GC 02-27":
            rec[inst] = {}                                                       # the order-book error: refused, but trades are recording
            return {"error": "There already is a market depth handler subscribed."}
        rec[inst] = {}
        return {"started": inst}

    real, fc.bridge = fc.bridge, fake
    try:
        with tempfile.TemporaryDirectory() as td:
            old, fc.LIVE_DIR = fc.LIVE_DIR, pathlib.Path(td)
            try:
                c = fc.Capture(types.SimpleNamespace(roots=["NQ", "ES", "GC"], levels=10))
                seen = []
                c.log = seen.append
                st = c.recorder(today)
            finally:
                fc.LIVE_DIR = old
    finally:
        fc.bridge = real
    assert "record_stop" not in calls
    assert set(st) == {"NQ 12-26", "NQ 03-27", "GC 02-27"}
    assert any("ES 03-27 IS NOT RECORDING" in x for x in seen) and not any("GC 02-27 IS NOT" in x for x in seen)

def test_stall_warns_once_while_cme_trades_and_stays_quiet_in_the_breaks():
    """2026-11-17: NT8 lost its data feed for 24 h while the bridge answered; the counts froze and nothing warned."""
    import time
    from datetime import datetime, timezone
    fc = _load("footprint_capture")
    c = fc.Capture.__new__(fc.Capture)
    c.ticks_seen, c.ticks_since, c.stalled = None, time.time(), False
    seen = []
    c.log = seen.append
    tue = datetime(2026, 11, 17, 18, 0, tzinfo=timezone.utc)
    c.stall({"NQ 12-26": {"ticks": 5}}, tue)
    c.ticks_since -= 20 * 60
    c.stall({"NQ 12-26": {"ticks": 5}}, tue)
    assert c.stalled and "STALLED" in seen[-1]
    c.stall({"NQ 12-26": {"ticks": 5}}, tue)
    assert sum("STALLED" in x for x in seen) == 1                      # once, not every cycle
    c.stall({"NQ 12-26": {"ticks": 6}}, tue)
    assert not c.stalled and "flowing again" in seen[-1]
    c.ticks_since -= 60 * 60
    for quiet in (datetime(2026, 11, 21, 18, 0, tzinfo=timezone.utc), datetime(2026, 11, 17, 22, 30, tzinfo=timezone.utc),
                  datetime(2026, 11, 22, 20, 0, tzinfo=timezone.utc)):
        c.stall({"NQ 12-26": {"ticks": 6}}, quiet)
        assert not c.stalled


if __name__ == "__main__":
    for k, v in list(globals().items()):
        if k.startswith("test_"):
            v()
            print("ok", k)


def test_a_day_the_site_lost_is_sent_again_even_with_no_new_trade():
    """2026-12-31: a site restart after the close wiped the day, and nothing re-sent it until the next trade."""
    fc = _load("footprint_capture")
    day, sent = date(2026, 12, 31), []
    t = fc.Tape("ES 03-27", 0.25)
    t.days["2026-12-31"] = {600: [1, 1, 1, 1, {4: [1, 2]}]}
    t.last_trade["2026-12-31"] = "x"
    c = fc.Capture.__new__(fc.Capture)
    c.a = type("A", (), {"roots": ["ES"]})
    c.tapes, c.pushed, c.site_at, c.log = {"ES 03-27": t}, {}, 0.0, lambda m: None
    fc.push = lambda doc, **_: sent.append(doc["sym"])
    held = {"ES": "2026-12-31"}
    fc.site_live = lambda: held
    c.push_live(day)
    c.site_at = 0.0
    c.push_live(day)
    assert sent == ["ES"]                       # the site has it: nothing to do
    held.clear()
    c.push_live(day)
    assert sent == ["ES"]                       # checked a moment ago
    c.site_at = 0.0
    c.push_live(day)
    assert sent == ["ES", "ES"]
