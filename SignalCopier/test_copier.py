"""End-to-end Copier test: real messages → book → PaperBroker → KV, no network.

Run: python3 SignalCopier/test_copier.py
"""
from datetime import datetime, timedelta, timezone

import signal_copier as sc
from test_parser import CANCEL, CLOSES, DAILY, SINGLE


class FakeKV:
    base = "http://fake"

    def __init__(self, data=None):
        self.data = dict(data or {})

    def get_json(self, k):
        return self.data.get(k)

    def put_json(self, k, v, **_):
        self.data[k] = v

    put_status = put_json


PRICES = {"USDJPY": 157.70, "EURJPY": 176.30, "BTCUSD": 78600, "GBPJPY": 211.21, "SP500": 7661.0,
          "NAS100": 28862, "US30": 52380}


def make(cfg=None, kv=None):
    # the older tests trade BTCUSD, so they run with crypto on; test_ignore_crypto covers the default
    kv = kv or FakeKV({"signal_copier_config": {"ignore_crypto": False, **(cfg or {})}})
    cp = sc.Copier(kv, sc._deep_merge(sc.DEFAULT_CFG, kv.get_json("signal_copier_config") or {}), False)
    assert cp.connect() and cp.paper and cp.data is None
    cp.quotes = None
    cp.prices = dict(PRICES)
    cp.price = lambda p: cp.prices.get(p.upper())
    cp.alerts = []
    cp.alert = lambda text, reply_to=None: cp.alerts.append((text, reply_to)) or len(cp.alerts)
    return cp, kv


def statuses(cp):
    return {e["id"]: e["status"] for e in cp.execs.values()}


def test_day_flow_on_paper():
    cp, kv = make()
    now = datetime.now(timezone.utc)
    cp.on_message(101, DAILY, now)
    st = statuses(cp)
    # BTCUSD has no registry spread/pip so sizing still works; every swing enters at market
    assert [st[f"101:{i}"] for i in range(7)] == ["open"] * 7, (st, cp.decisions)
    assert st["101:7"] == "pending" and st["101:8"] == "pending"
    assert len(cp.broker.pending_orders()) == 2 and len(cp.broker.serialize_open_positions()) == 7
    assert all("SC[101-" in p["comment"] for p in cp.broker.serialize_open_positions())

    # channel cancels the NAS100 limit (never filled)
    cp.on_message(102, CANCEL, now + timedelta(minutes=1))
    assert statuses(cp)["101:7"] == "cancelled" and len(cp.broker.pending_orders()) == 1

    # US30 limit fills when price trades up to 52,445
    cp.prices["US30"] = 52446
    cp.tick()
    assert statuses(cp)["101:8"] == "open"

    # a duplicate delivery of the same message does nothing
    cp.on_message(101, DAILY, now)
    assert len(cp.broker.serialize_open_positions()) == 8

    # SP500 single: market, closes at 21:00 UK via the book
    cp.prices["SP500"] = 7641.0
    cp.on_message(103, SINGLE, now + timedelta(minutes=2))
    assert statuses(cp)["103:0"] == "open"

    # channel closes the swings
    cp.on_message(104, CLOSES, now + timedelta(minutes=3))
    st = statuses(cp)
    assert [st[f"101:{i}"] for i in range(7)] == ["closed"] * 7
    assert st["103:0"] == "open" and st["101:8"] == "open"
    assert len(cp.broker.serialize_closed_trades()) == 7

    # state + records reach KV, and a restart picks the book back up
    cp.flush(force=True)
    assert kv.data["signal_copier_state"]["execs"]["101:0"]["status"] == "closed"
    recs = {r["id"]: r for r in kv.data["signal_copier_signals"]["records"]}
    assert recs["101:0"]["close_reason"] == "channel close" or recs["101:0"]["close_reason"].startswith("flat")
    assert recs["101:7"]["cancel_ts"] is not None
    cp2, _ = make(kv=kv)
    assert statuses(cp2) == statuses(cp) and "101" in cp2.book.seen


def test_skips():
    cp, _ = make({"copy_day": False, "skip_symbols": ["BTCUSD"], "max_open": 3})
    now = datetime.now(timezone.utc)
    cp.on_message(101, DAILY, now)
    reasons = {d["id"]: d["reason"] for d in cp.decisions if d["status"] == "skipped"}
    assert "symbol on skip list" in reasons["101:2"]
    assert "day signals switched off" in reasons["101:7"]
    assert any("max_open" in r for r in reasons.values())


def test_stale_market_and_drift_are_skipped():
    cp, _ = make()
    cp.on_message(101, DAILY, datetime.now(timezone.utc) - timedelta(hours=1))
    st = statuses(cp)
    assert st["101:0"] == "skipped" and st["101:7"] == "pending"      # limits stay valid until their cancel time
    cp, _ = make()
    cp.prices["USDJPY"] = 157.60       # selling 0.33R LOWER than his short entry — worse, skipped
    cp.prices["EURJPY"] = 176.45       # selling higher than his 176.31 — better, taken
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    st = statuses(cp)
    assert st["101:0"] == "skipped" and st["101:1"] == "open"


def test_limit_through_takes_market_or_skips():
    cp, _ = make()
    cp.prices["NAS100"] = 28970        # already above his 28,965 sell limit
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    assert statuses(cp)["101:7"] == "open"
    cp, _ = make({"limit_through": "skip"})
    cp.prices["NAS100"] = 28970
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    assert statuses(cp)["101:7"] == "skipped"


def test_kill_switch():
    cp, _ = make({"kill_switch": True})
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    assert set(statuses(cp).values()) == {"skipped"} and not cp.broker.serialize_open_positions()


def test_status_shape():
    cp, _ = make()
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    s = cp.status()
    for k in ("mt5_positions", "today_closed_trades", "pending_orders", "pushed_at", "mode", "balance", "telegram", "book"):
        assert k in s, k
    assert s["mode"] == "paper" and len(s["mt5_positions"]) == 7 and len(s["pending_orders"]) == 2


def test_risk_guard_daily_lockout_blocks_new_entries():
    cp, _ = make({"ddlimit": 2.0})
    cp.guard.update_balance(10_000)
    cp.broker._bal = 9_700                       # -3% on the day
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    d = [e for e in cp.decisions if e["id"] == "101:0"][0]
    assert d["status"] == "pair_blocked" and d["reason"].startswith("risk_guard: Daily DD")
    assert cp.status()["risk_guard"]["locked"] is True


def test_reject_is_retried_then_succeeds():
    cp, _ = make()
    real = cp.broker.enter
    calls = {"n": 0}

    def flaky(*a, **k):
        calls["n"] += 1
        if calls["n"] == 1:
            cp.broker.last_reject_reason = "market_not_tradable (retcode=10018)"
            return None
        return real(*a, **k)
    cp.broker.enter = flaky
    cp.on_message(103, SINGLE.replace("SP500(normal, NOT futures) now at 7,640.6", "USDJPY now at 157.69")
                  .replace("SL 7,651.5, TP 7,567.7", "SL 157.96, TP 157.0"), datetime.now(timezone.utc))
    assert statuses(cp)["103:0"] == "rejected" and cp.retries["103:0"]["n"] == 1
    cp.retries["103:0"]["at"] = 0
    cp.tick()
    assert statuses(cp)["103:0"] == "open" and "103:0" not in cp.retries
    assert sum("REJECTED" in a for a, _ in cp.alerts) == 1


def test_non_retryable_reject_is_final():
    cp, _ = make()
    def bad(*a, **k):
        cp.broker.last_reject_reason = "invalid_stops_side (x)"
        return None
    cp.broker.enter = bad
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    assert statuses(cp)["101:0"] == "rejected" and "101:0" not in cp.retries


def test_close_alert_once_and_threaded_onto_entry():
    cp, _ = make()
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    ticket = cp.execs["101:0"]["ticket"]
    entry_mid = cp.tg_entry_msgid[str(ticket)]
    cp.prices["USDJPY"] = 158.10                # through the 157.96 stop
    cp.tick(); cp.tick()
    closes = [(a, r) for a, r in cp.alerts if "SL HIT" in a]
    assert len(closes) == 1 and closes[0][1] == entry_mid
    assert statuses(cp)["101:0"] == "closed"


def test_master_switch_and_decision_shape():
    cp, _ = make()
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    ev = cp.decisions[0]
    assert ev["pair"] == "usdjpy" and ev["symbol"] == "USDJPY" and isinstance(ev["t"], int)
    cp.refresh_life()
    s = cp.status()
    assert s["life"]["decisions_today"]["entered"] == 7 and s["open_used"] == 9 and s["max_open"] == 12
    assert s["tg_master_on"] is True and "risk_guard" in s


def test_replay_history_parse_report():
    cp, _ = make()
    t0 = datetime(2026, 10, 30, 7, 1, tzinfo=timezone.utc)
    msgs = [(101, DAILY, t0), (102, CANCEL, t0 + timedelta(hours=6)), (103, SINGLE, t0 + timedelta(hours=6.5)),
            (104, "Move the NAS100 SL to breakeven", t0 + timedelta(hours=7)),
            (105, "CLOSE the EURUSD BUY from 1.0850, done", t0 + timedelta(hours=8)),
            (106, "Group and team has never been stronger", t0 + timedelta(hours=9)),
            (107, CLOSES, t0 + timedelta(hours=13))]
    rep = sc.replay_history(cp, msgs, record=False)
    assert (rep["messages"], rep["opens"], rep["cancels"], rep["closes"]) == (7, 10, 1, 8)
    assert rep["with_instructions"] == 6
    assert rep["by_symbol"]["NAS100"] == 2 and rep["by_style"] == {"swing": 7, "day": 2, "single": 1}
    assert [u["msg_id"] for u in rep["unparsed"]] == [104]
    assert [u["msg_id"] for u in rep["unmatched"]] == [105]
    assert not cp.signals and not cp.execs and not cp.broker.serialize_open_positions()   # parse-only: nothing recorded or traded
    rep = sc.replay_history(cp, msgs, record=True)
    assert len(cp.signals) == 10 and not cp.execs                                   # recorded, still no orders
    assert cp.signals["101:0"]["close_reason"] == "flat for the weekend"


def test_ignore_crypto_live_record_and_replay():
    assert sc.is_crypto("BTCUSD") and sc.is_crypto("ETHUSDT") and sc.is_crypto("btc/usd")
    assert not sc.is_crypto("NAS100") and not sc.is_crypto("USDJPY") and not sc.is_crypto("XAUUSD")
    assert sc.DEFAULT_CFG["ignore_crypto"] is True
    cp, kv = make({"ignore_crypto": True})
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    st = statuses(cp)
    assert st["101:2"] == "skipped" and st["101:0"] == "open"
    d = [e for e in cp.decisions if e["id"] == "101:2"][0]
    assert d["reason"].startswith("crypto ignored")
    assert not any("BTCUSD" in a for a, _ in cp.alerts)                      # no alert noise
    assert "101:2" not in cp.signals and "101:0" in cp.signals                # not in the outcome record
    assert not [p for p in cp.broker.serialize_open_positions() if p["symbol"] == "BTCUSD"]
    # a crypto record stored before the flag: hidden, not deleted, and not re-scored
    cp.signals["999:0"] = {**cp.signals["101:0"], "id": "999:0", "symbol": "BTCUSD", "final": False}
    cp.resolve_open()
    assert cp.signals["999:0"]["ignored"] == "crypto" and cp.signals["999:0"]["out"] is None
    assert cp.signals["101:0"].get("ignored") is None
    # replay: BTCUSD parsed, counted as ignored, its close not counted or unmatched
    cp2, _ = make({"ignore_crypto": True})
    t0 = datetime(2026, 10, 30, 7, 1, tzinfo=timezone.utc)
    rep = sc.replay_history(cp2, [(101, DAILY, t0), (107, CLOSES, t0 + timedelta(hours=13))], record=True)
    assert (rep["opens"], rep["ignored_crypto"], rep["closes"]) == (8, 1, 6)
    assert "BTCUSD" not in rep["by_symbol"] and not rep["unmatched"]
    assert not [r for r in cp2.signals.values() if r["symbol"] == "BTCUSD"]


def test_no_price_market_entry_and_crypto_names():
    assert sc.is_crypto("ETHEREUM") and sc.is_crypto("Bitcoin") and not sc.is_crypto("GOLD")
    cp, _ = make()
    cp.prices["XAUUSD"] = 3995.0
    cp.on_message(201, "XAUUSD buy\n\n⛔ SL: 3980\n✅ Targets:\n1) 4018\n2) 4038", datetime.now(timezone.utc))
    assert statuses(cp)["201:0"] == "open"
    pos = [p for p in cp.broker.serialize_open_positions() if p["symbol"] == "XAUUSD"][0]
    assert pos["direction"] == "BUY"
    r = cp.signals["201:0"]
    assert r["entry"] is None and r["recv_px"] == 3995.0 and r["tp"] == 4018
    # his result message closes it
    cp.on_message(202, "✅ Target hit on the XAUUSD BUY from 3,995", datetime.now(timezone.utc))
    assert statuses(cp)["201:0"] == "closed"


def test_cancel_on_the_cancel_at_minute_is_not_unmatched():
    cp, _ = make()
    t0 = datetime(2026, 10, 30, 7, 1, tzinfo=timezone.utc)
    rep = sc.replay_history(cp, [(101, DAILY, t0), (102, CANCEL, datetime(2026, 10, 30, 13, 0, tzinfo=timezone.utc))], record=False)
    assert rep["cancels"] == 1 and not rep["unmatched"]


def test_limit_cancel_never_hits_the_swing_and_his_close_still_lands():
    # 2026-10-31 manual-log check: the 13:00 "Cancel the NAS100 limit" landed on the
    # minute its cancel-at had expired it, and the old lone-candidate rule cancelled
    # the NAS100 swing short instead -- so his 20:06 CLOSE found nothing.
    cp, _ = make()
    t0 = datetime(2026, 10, 30, 7, 1, tzinfo=timezone.utc)
    sc.replay_history(cp, [(101, DAILY, t0), (102, CANCEL, datetime(2026, 10, 30, 13, 0, tzinfo=timezone.utc)),
                           (107, CLOSES, datetime(2026, 10, 30, 20, 6, tzinfo=timezone.utc))], record=True)
    nas_swing = cp.signals["101:5"]
    assert nas_swing["close_reason"] == "flat for the weekend" and nas_swing.get("cancel_ts") is None


def test_close_matches_the_older_market_trade_not_a_newer_limit():
    # 27 Oct NAS100 BUY at market 29,169; 28 Oct NAS100 BUY limit 29,720 cancelled at 13:00;
    # 29 Oct "CLOSE the NAS100 BUY from 29,169" must close the 27 Oct trade.
    cp, _ = make()
    d = lambda day, h, m=0: datetime(2026, 10, day, h, m, tzinfo=timezone.utc)
    sc.replay_history(cp, [
        (201, "🟢 BUY NAS100 now at 29,169\nStop loss (SL) 28,866", d(27, 7, 1)),
        (202, "🟢 Limit BUY NAS100 at 29,720\nSL 29,591, TP 29,976\nCancel at 13:00 UK if not filled", d(28, 7, 1)),
        (203, "Cancel the NAS100 limit BUY at 29,720, not filled", d(28, 13, 0)),
        (204, "CLOSE the NAS100 BUY from 29,169, the bias has changed", d(29, 7, 0)),
    ], record=True)
    assert cp.signals["201:0"]["close_reason"] == "the bias has changed" and cp.signals["201:0"].get("cancel_ts") is None
    assert cp.signals["202:0"].get("close_reason") in (None, "close-at")


class FakeData:
    """Broker on UTC+2 with the market closed (weekend): no live offset."""
    OFF = 7200

    class mt5:
        TIMEFRAME_H1 = 16385

    def server_offset_sec(self):
        return None

    def session_bars(self, pair, since, tf=None):
        from datetime import datetime as D
        if tf == self.mt5.TIMEFRAME_H1:          # EURUSD H1: weeks closing Fri 23:00 broker, then next Sunday open
            closes = [D(2026, 10, 23, 23, tzinfo=timezone.utc), D(2026, 10, 30, 23, tzinfo=timezone.utc)]
            out = []
            for c in closes:
                ce = int(c.timestamp())
                out += [{"time": ce - 3600 * k} for k in range(110)][::-1]
            out.append({"time": int(D(2026, 11, 1, 23, tzinfo=timezone.utc).timestamp())})
            return out
        # USDJPY M1: 157.30 until 07:00 UTC, 157.69 from then (broker clock = UTC+2)
        t0 = int(datetime(2026, 10, 30, 4, tzinfo=timezone.utc).timestamp())
        bars = []
        for k in range(600):
            utc = t0 + 60 * k
            px = 157.69 if utc >= int(datetime(2026, 10, 30, 7, tzinfo=timezone.utc).timestamp()) else 157.30
            bars.append({"time": utc + self.OFF, "open": px, "high": px + 0.01, "low": px - 0.01, "close": px})
        return bars


def test_weekend_backfill_uses_the_weekly_broker_offset():
    cp, _ = make()
    cp.data = FakeData()
    bars = cp.bars("USDJPY", int(datetime(2026, 10, 30, 7, 1, tzinfo=timezone.utc).timestamp()))
    first_after = next(b for b in bars if b["time"] >= int(datetime(2026, 10, 30, 7, 1, tzinfo=timezone.utc).timestamp()))
    assert first_after["open"] == 157.69          # with offset 0 this was the 05:01 UTC price, 157.30


def _req(kv, *pairs):
    import time as _t
    kv.data["signal_copier_manual_override"] = {"requests": [{"req": r, "id": i, "t": int(_t.time() * 1000)} for r, i in pairs]}


def test_manual_send_takes_a_stale_signal_but_keeps_safety_checks():
    cp, kv = make()
    cp.on_message(101, DAILY, datetime.now(timezone.utc) - timedelta(minutes=30))     # every market signal too old
    assert statuses(cp)["101:0"] == "skipped"
    _req(kv, ("r1", "101:0"))
    cp.check_manual()
    assert statuses(cp)["101:0"] == "open" and cp.manual_results[-1]["ok"] is True
    assert any(d["id"] == "101:0" and d["reason"] == "manual send from the bot page" for d in cp.decisions)
    assert any("MANUAL ENTERED" in a for a, _ in cp.alerts)
    # the same request again is ignored; a second request for an open trade is refused
    cp.check_manual()
    assert len(cp.manual_results) == 1
    _req(kv, ("r1", "101:0"), ("r2", "101:0"))
    cp.check_manual()
    assert cp.manual_results[-1] == {**cp.manual_results[-1], "ok": False, "reason": "already open"}
    # kill switch still wins
    cp.cfg["kill_switch"] = True
    _req(kv, ("r3", "101:1"))
    cp.check_manual()
    assert cp.manual_results[-1]["ok"] is False and cp.manual_results[-1]["reason"] == "kill switch on"


def test_manual_send_ignores_old_clicks_and_unknown_ids_and_late_limits():
    import time as _t
    cp, kv = make()
    cp.on_message(101, DAILY, datetime.now(timezone.utc) - timedelta(hours=1))
    kv.data["signal_copier_manual_override"] = {"requests": [{"req": "old", "id": "101:0", "t": int((_t.time() - 3600) * 1000)}]}
    cp.check_manual()
    assert cp.manual_results == []                                   # a click from an hour ago is not replayed
    _req(kv, ("x", "999:0"))
    cp.check_manual()
    assert cp.manual_results[-1]["reason"] == "unknown signal id"
    o = cp.book.orders["101:7"]                                      # a limit whose cancel time has passed
    o["cancel_at_utc"] = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
    cp.execs.pop("101:7", None)
    _req(kv, ("x", "999:0"), ("lim", "101:7"))
    cp.check_manual()
    assert cp.manual_results[-1]["ok"] is False and cp.manual_results[-1]["reason"].startswith("past his cancel time")


def test_today_lists_his_signals_with_detail_and_bot_action():
    cp, _ = make()
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    t = cp.status()["today"]
    rows = {r["id"]: r for r in t["rows"]}
    assert len(rows) == 9 and t["since"] <= int(datetime.now(timezone.utc).timestamp())
    nas = rows["101:7"]
    assert (nas["order"], nas["entry"], nas["sl"], nas["tp"], nas["cancel_at"], nas["close_at"], nas["risk_usd"]) == \
        ("limit", 28965, 29096, 28703, "13:00", "21:00", 1.31)
    assert nas["exec"] == "pending" and nas["price_now"] == 28862 and nas["drift_r"] is None   # limits: no drift
    assert rows["101:5"]["drift_r"] is not None                                                   # market: drift in R
    assert rows["101:0"]["exec"] == "open" and rows["101:0"]["style"] == "swing"


def test_dji30_is_us30():
    """2026-11-10: he posted a DJI30 signal; the map only had US30 -> DJ30, so it was skipped
    and MT5 was asked for "DJI30" on every status push."""
    from parser import canonical
    assert canonical("DJI30") == canonical("dj30") == canonical("DOW") == "US30" and canonical("GOLD") == "XAUUSD"
    cp, kv = make({"symbol_map": {"US30": "DJ30"}})
    assert cp.bsym("DJI30") == "DJ30" and cp.bsym("US30") == "DJ30"
    cp2, _ = make({"symbol_map": {"DJI30": "WALLST30", "US30": "DJ30"}})
    assert cp2.bsym("DJI30") == "WALLST30"          # an exact entry still wins
    cp.prices["DJI30"] = 52380
    now = datetime.now(timezone.utc)
    cp.on_message(301, "SELL DJI30 now at 52,385\nStop loss (SL) 52,520", now)
    assert statuses(cp)["301:0"] == "open", cp.decisions
    cp.on_message(302, "CLOSE the US30 SELL from 52,385, flat for the weekend", now + timedelta(minutes=5))
    assert statuses(cp)["301:0"] == "closed" and not [a for a in cp.alerts if "no matching" in a[0]]


class _Msg:
    def __init__(self, mid, text, when):
        self.id, self.message, self.date = mid, text, when


class _Client:
    def __init__(self, msgs):
        self.msgs, self.calls = msgs, []

    async def iter_messages(self, chat, reverse=False, offset_date=None, limit=None, **kw):
        self.calls.append((offset_date, kw))
        if limit:                                    # newest first, like Telethon
            for m in sorted(self.msgs, key=lambda m: m.date, reverse=True)[:limit]:
                yield m
            return
        for m in sorted(self.msgs, key=lambda m: m.date):
            if m.date >= offset_date:
                yield m


def test_catch_up_applies_missed_messages_once():
    """11 Nov 2026: the bot was off overnight and missed the 07:00 message."""
    import asyncio
    cp, kv = make({"tg_topic": 6319})
    cp.push_status = lambda: None
    now = datetime.now(timezone.utc)
    cp.on_message(400, "SELL USDJPY now at 157.70\nStop loss (SL) 157.96", now - timedelta(seconds=20))  # seen live
    later = (now + timedelta(hours=2)).astimezone(sc.ZoneInfo("Europe/London")).strftime("%H:%M")
    msgs = [_Msg(400, "SELL USDJPY now at 157.70\nStop loss (SL) 157.96", now - timedelta(seconds=20)),
            _Msg(401, "SELL GBPJPY now at 211.20\nStop loss (SL) 211.60", now - timedelta(hours=2)),
            _Msg(402, f"Limit SELL NAS100 at 28,965\nSL 29,096, TP 28,703\nCancel at {later} UK if not filled",
                 now - timedelta(hours=2)),
            _Msg(403, "SELL SP500 now at 7,661\nSL 7,700, TP 7,600", now - timedelta(seconds=60)),
            _Msg(404, "CLOSE the USDJPY SELL from 157.70, flat", now - timedelta(seconds=10))]
    client = _Client(msgs)
    since = now - timedelta(hours=4)
    asyncio.run(sc.catch_up(cp, client, 0, lambda m: True, since.timestamp(), "start"))
    st = statuses(cp)
    assert st["401:0"] == "skipped" and "missed while the bot was off" in cp.execs["401:0"]["reason"]
    assert st["402:0"] == "pending" and st["403:0"] == "open" and st["400:0"] == "closed", st
    assert client.calls[0][1] == {"reply_to": 6319}
    c = cp.catchup_last
    assert (c["scanned"], c["new_messages"], c["signals"], c["placed"], c["missed"]) == (5, 4, 3, 2, 1), c
    assert sum("Caught up" in a[0] for a in cp.alerts) == 1 and not any("SKIPPED" in a[0] for a in cp.alerts)
    # the missed one can still be sent by hand, and a second catch-up changes nothing
    assert cp.send_manual("401:0")["ok"]
    asyncio.run(sc.catch_up(cp, client, 0, lambda m: True, since.timestamp(), "start"))
    assert cp.catchup_last["new_messages"] == 0 and statuses(cp)["401:0"] == "open"


def test_catch_up_button_request_is_read_once():
    import time as _t
    cp, kv = make()
    kv.data["signal_copier_manual_override"] = {"requests": [], "catchup": [
        {"req": "c1", "t": int(_t.time() * 1000), "hours": 24},
        {"req": "old", "t": int((_t.time() - 3600) * 1000)}]}
    cp.check_manual()
    cp.check_manual()
    assert cp.catchup_pending == [{"req": "c1", "hours": 24}]


def test_set_and_forget_tp_is_an_option():
    msg = ("SELL GBPJPY now at 211.20\nStop loss (SL) 211.60\n"
           "Hold option (recommended): no TP set, hold until I post the close\n"
           "Set and forget option: TP 210.80 (1:1)")
    now = datetime.now(timezone.utc)
    cp, _ = make()
    cp.on_message(501, msg, now)
    (p,) = [p for p in cp.broker._pos.values() if p["pair"] == "GBPJPY"]
    assert not p["tp"], p
    cp2, _ = make({"use_set_and_forget_tp": True})
    cp2.on_message(501, msg, now)
    (p,) = [p for p in cp2.broker._pos.values() if p["pair"] == "GBPJPY"]
    assert abs(p["tp"] - 210.80) < 1e-9, p


def test_poll_picks_up_messages_telegram_did_not_push():
    """18 Nov 2026: Telethon's live push went quiet after ~2 days; the 07:00 message never arrived."""
    import asyncio
    cp, kv = make({"tg_topic": 6319})
    cp.push_status = lambda: None
    now = datetime.now(timezone.utc)
    cp.on_message(600, "SELL USDJPY now at 157.70\nStop loss (SL) 157.96", now - timedelta(minutes=3))   # pushed live
    msgs = [_Msg(600, "SELL USDJPY now at 157.70\nStop loss (SL) 157.96", now - timedelta(minutes=3)),
            _Msg(601, "SELL GBPJPY now at 211.20\nStop loss (SL) 211.60", now - timedelta(seconds=40)),
            _Msg(602, "SELL SP500 now at 7,661\nSL 7,700", now - timedelta(seconds=30))]
    client = _Client(msgs)
    asyncio.run(sc.catch_up(cp, client, 0, lambda m: True, None, "poll", limit=30))
    st = statuses(cp)
    assert st["601:0"] == "open" and st["602:0"] == "open", (st, cp.decisions)
    assert cp.tg["poll_recovered"] == 2 and sum("didn't deliver live" in a[0] for a in cp.alerts) == 1
    assert cp.catchup_last["why"] == "poll" and cp.catchup_last["new_messages"] == 2
    # a quiet poll changes nothing and says nothing
    n = len(cp.alerts)
    asyncio.run(sc.catch_up(cp, client, 0, lambda m: True, None, "poll", limit=30))
    assert len(cp.alerts) == n and cp.catchup_last["new_messages"] == 2 and cp.tg["last_poll_at"]


def test_catch_up_rereads_a_message_the_old_parser_missed():
    """25 Nov 2026: three "SELL X again now at …" trades went to "Unparsed"; only the first trade was taken."""
    import asyncio
    from test_parser import AGAIN
    cp, kv = make({"tg_topic": 6319})
    cp.push_status = lambda: None
    cp.prices.update({"BTCUSD": 49990, "NAS100": 19995, "SP500": 6000.0, "USDJPY": 150.08})
    posted = datetime.now(timezone.utc) - timedelta(minutes=20)
    # what the old parser stored: USDJPY placed, the rest review
    cp.book.seen["11140"] = repr([{"kind": "review", "text": "SELL BTCUSD again now at 50,000"}])
    cp.book._add({"kind": "open", "symbol": "USDJPY", "side": "SELL", "order": "market", "entry": 150.10,
                  "sl": 150.4, "tp": None}, "11140:0", 11140, posted)
    asyncio.run(sc.catch_up(cp, _Client([_Msg(11140, AGAIN, posted)]), 0, lambda m: True, None, "button", limit=30))
    ids = sorted(o["id"] for o in cp.book.orders.values() if o["msg_id"] == 11140)
    assert ids == ["11140:0", "11140:1", "11140:2", "11140:3"], ids
    st = statuses(cp)
    assert [st[f"11140:{n}"] for n in (1, 2, 3)] == ["skipped"] * 3 and "11140:0" not in st
    assert "missed while the bot was off" in cp.execs["11140:1"]["reason"]
    assert cp.catchup_last["reparsed"] == 1 and cp.catchup_last["missed"] == 3
    assert cp.send_manual("11140:2")["ok"]          # Send to MT5 still works on them
    # a second catch-up does nothing more
    asyncio.run(sc.catch_up(cp, _Client([_Msg(11140, AGAIN, posted)]), 0, lambda m: True, None, "button", limit=30))
    assert len([o for o in cp.book.orders.values() if o["msg_id"] == 11140]) == 4


HOLD_MSG = ("SELL GBPJPY now at 211.20\nStop loss (SL) 211.60\n"
            "Hold option (recommended): no TP set, hold until I post the close\n"
            "Set and forget option: TP 210.80 (1:1)")


def test_target_hit_is_ignored_on_the_hold_option():
    """3 Dec 2026: with Set-and-forget TP off, his "Target hit" (meant for the 1:1 TP followers)
    closed our hold-option trades. Now we hold for his CLOSE; Signal Outcomes score the hold too."""
    now = datetime.now(timezone.utc)
    cp, _ = make()
    cp.on_message(701, HOLD_MSG, now)
    cp.on_message(702, "\u2705 Target hit on the GBPJPY SELL from 211.20", now + timedelta(minutes=30))
    assert statuses(cp)["701:0"] == "open" and cp.book.orders["701:0"]["status"] == "open"
    assert cp.broker.serialize_open_positions(), "position must stay open"
    assert cp.decisions[-1]["status"] == "kept" and "holding for his CLOSE" in cp.decisions[-1]["reason"]
    assert not cp.signals["701:0"].get("close_ts")
    cp.on_message(703, "CLOSE the GBPJPY SELL from 211.20, done for the day", now + timedelta(hours=2))
    assert statuses(cp)["701:0"] == "closed" and not cp.broker.serialize_open_positions()
    # with Set-and-forget TP on, his target hit closes it as before
    cp2, _ = make({"use_set_and_forget_tp": True})
    cp2.on_message(701, HOLD_MSG, now)
    cp2.on_message(702, "\u2705 Target hit on the GBPJPY SELL from 211.20", now + timedelta(minutes=30))
    assert statuses(cp2)["701:0"] == "closed"
    # "stopped out" still closes a hold-option trade
    cp3, _ = make()
    cp3.on_message(701, HOLD_MSG, now)
    cp3.on_message(702, "\u274c GBPJPY SELL from 211.20 stopped out", now + timedelta(minutes=30))
    assert statuses(cp3)["701:0"] == "closed"


class _Info:
    trade_tick_value, trade_tick_size, volume_min = 50.0, 1.0, 0.01


class _SizeData:
    class mt5:
        @staticmethod
        def symbol_info(sym):
            return _Info()


def test_allow_min_lot_takes_the_minimum_on_a_small_account():
    """Risk 0.25% of 10,000 = 25; 0.01 lot over a 100-point stop at 50/point risks 50 (2x)."""
    cp, _ = make({"risk_pct": 0.25})
    cp.data = _SizeData()
    lots, why = cp._size("NAS100", 100.0)
    assert lots == 0 and "account too small" in why
    cp.cfg["allow_min_lot"] = True
    lots, why = cp._size("NAS100", 100.0)
    assert lots == 0.01 and "2.0× the 25.00 target" in why and "Allow min lot" in why


def test_time_slot_reads_uk_wall_clock_winter_and_summer():
    cfg = sc.DEFAULT_CFG
    uk = sc.ZoneInfo("Europe/London")
    at = lambda y, mo, d, h, mi: datetime(y, mo, d, h, mi, tzinfo=uk).timestamp()
    assert sc.time_slot(at(2026, 12, 18, 7, 0), cfg)[0] == "morning"
    assert sc.time_slot(at(2026, 12, 18, 14, 30), cfg)[0] == "ny_open"
    assert sc.time_slot(at(2026, 7, 1, 14, 30), cfg)[0] == "ny_open"          # BST: 13:30 UTC is still 14:30 UK
    assert sc.time_slot(at(2026, 12, 18, 16, 30), cfg)[0] == "afternoon"
    assert sc.time_slot(at(2026, 12, 18, 12, 0), cfg)[0] == "other"


def _slot_around_now(**slot):
    m = datetime.now(sc.ZoneInfo("Europe/London"))
    m = m.hour * 60 + m.minute
    hm = lambda x: f"{x // 60:02d}:{x % 60:02d}"
    return {"time_slots": {"ny_open": {"from": hm(max(0, m - 5)), "to": hm(min(1439, m + 5)), **slot}}}


def test_switched_off_time_slot_skips_new_signals_but_not_by_hand():
    cp, _ = make(_slot_around_now(on=False))
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    assert statuses(cp)["101:0"] == "skipped"
    assert "New York open slot, which is switched off" in cp.execs["101:0"]["reason"]
    assert cp.send_manual("101:0")["ok"] and statuses(cp)["101:0"] == "open"
    cp, _ = make()                                         # defaults: every slot on, as before
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    assert statuses(cp)["101:0"] == "open"


def test_time_slot_has_its_own_entry_drift():
    cp, _ = make(_slot_around_now(on=True, drift_r=0.5))
    cp.prices["USDJPY"] = 157.60                           # 0.33R worse: over the global 0.25, under the slot's 0.5
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    assert statuses(cp)["101:0"] == "open"
    cp, _ = make(_slot_around_now(on=True, drift_r=0.1))
    cp.prices["EURJPY"] = 176.45 + 0.0                     # better than his entry: never a drift skip
    cp.prices["USDJPY"] = 157.60
    cp.on_message(101, DAILY, datetime.now(timezone.utc))
    st = statuses(cp)
    assert st["101:0"] == "skipped" and "max 0.1R (New York open limit)" in cp.execs["101:0"]["reason"], cp.execs["101:0"]
    assert st["101:1"] == "open"


class _DroppingClient(_Client):
    def __init__(self, msgs):
        super().__init__(msgs)
        self.up, self.connects = False, 0

    def is_connected(self):
        return self.up

    async def connect(self):
        self.connects += 1
        self.up = self.connects >= 2                           # first attempt fails, second works


def test_watchdog_reconnects_and_reads_back_what_was_missed():
    """17-18 Dec 2026: the client dropped at 21:00 UTC and never came back; a whole day of signals was missed."""
    import asyncio
    cp, kv = make({"tg_topic": 6319})
    cp.push_status = lambda: None
    now = datetime.now(timezone.utc)
    cp.tg["last_ok_at"] = int((now - timedelta(hours=10)).timestamp())
    msgs = [_Msg(700, "SELL GBPJPY now at 211.20\nStop loss (SL) 211.60", now - timedelta(hours=8)),
            _Msg(701, "SELL USDJPY now at 157.70\nStop loss (SL) 157.96", now - timedelta(seconds=30))]
    client = _DroppingClient(msgs)
    ok = lambda m: True
    assert asyncio.run(sc.ensure_connected(cp, client, 0, ok)) is False
    assert cp.tg["state"] == "reconnecting" and sum("lost its Telegram" in a[0] for a in cp.alerts) == 1
    assert asyncio.run(sc.ensure_connected(cp, client, 0, ok)) is True
    assert cp.tg["state"] == "connected" and "down_since" not in cp.tg
    st = statuses(cp)
    assert st["700:0"] == "skipped" and "missed while the bot was off" in cp.execs["700:0"]["reason"]
    assert st["701:0"] == "open", st
    assert sum("lost its Telegram" in a[0] for a in cp.alerts) == 1
    assert any("reconnected" in a[0] for a in cp.alerts) and cp.catchup_last["why"] == "reconnect"
    assert asyncio.run(sc.ensure_connected(cp, client, 0, ok)) is True and client.connects == 2


def _window_now():
    m = datetime.now(sc.ZoneInfo("Europe/London"))
    m = m.hour * 60 + m.minute
    hm = lambda x: f"{x // 60:02d}:{x % 60:02d}"
    return {"price_offset": {"on": True, "symbols": ["SP500", "NAS100", "DJI30", "US30"],
                             "window": [hm(max(0, m - 5)), hm(min(1439, m + 5))], "max_age_days": 4}}


def _pos(cp, pair):
    (p,) = [p for p in cp.broker._pos.values() if p["pair"] == pair]
    return p


def test_index_market_order_keeps_his_stop_distance_from_our_price():
    """21 Dec 2026: he bought SP500 at 7337.9 SL 7294.7 (43.2); we filled 7326.1 but kept his 7294.7 (31.4)."""
    now = datetime.now(timezone.utc)
    cp, _ = make(_window_now())
    cp.prices["SP500"] = 7326.1
    cp.on_message(801, "BUY SP500 now at 7,337.9\nStop loss (SL) 7,294.7", now)
    p = _pos(cp, "SP500")
    assert abs(p["sl"] - 7282.9) < 1e-6, p
    assert abs(cp.offsets["SP500"]["value"] + 11.8) < 1e-6 and cp.offsets["SP500"]["n"] == 1
    assert any("his stop distance 43.2 kept" in (e.get("reason") or "") for e in cp.decisions)
    # FX is untouched: his levels as posted
    cp.on_message(802, "SELL USDJPY now at 157.70\nStop loss (SL) 157.96", now)
    assert abs(_pos(cp, "USDJPY")["sl"] - 157.96) < 1e-9
    # switched off: his stop as posted, as before
    cp, _ = make({**_window_now(), "price_offset": {"on": False}})
    cp.prices["SP500"] = 7326.1
    cp.on_message(801, "BUY SP500 now at 7,337.9\nStop loss (SL) 7,294.7", now)
    assert abs(_pos(cp, "SP500")["sl"] - 7294.7) < 1e-9 and not cp.offsets


def test_index_limit_is_shifted_by_the_morning_gap():
    now = datetime.now(timezone.utc)
    later = (now + timedelta(hours=3)).astimezone(sc.ZoneInfo("Europe/London")).strftime("%H:%M")
    cp, _ = make(_window_now())
    cp.prices["NAS100"] = 28005.6
    cp.on_message(811, "BUY NAS100 now at 28,043\nStop loss (SL) 27,782\n\n"
                       f"Limit BUY NAS100 at 27,900\nSL 27,700, TP 28,300\nCancel at {later} UK if not filled", now)
    (o,) = cp.broker._orders.values()
    assert abs(o["price"] - (27900 - 37.4)) < 1e-6 and abs(o["sl"] - (27700 - 37.4)) < 1e-6, o
    assert abs(o["tp"] - (28300 - 37.4)) < 1e-6


def test_drift_is_judged_on_our_prices_and_an_old_gap_is_not_used():
    now = datetime.now(timezone.utc)
    cp, _ = make(_window_now())
    cp.offsets["SP500"] = {"value": -12.0, "day": "x", "at": int(now.timestamp()) - 3600, "n": 1, "samples": [-12.0]}
    cp.prices["SP500"] = 7019.4                      # his 7031.8 sell, our price sits 12.4 below: 0.4 of real move
    cp.on_message(821, "SELL SP500 now at 7,031.8\nStop loss (SL) 7,052.5", now)
    assert statuses(cp)["821:0"] == "open", cp.decisions[-3:]
    cp, _ = make(_window_now())
    cp.offsets["SP500"] = {"value": -12.0, "day": "x", "at": int(now.timestamp()) - 6 * 86400, "n": 1}
    assert cp.gap_for("SP500")[0] is None and "days old" in cp.gap_for("SP500")[1]


if __name__ == "__main__":
    fns = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    for f in fns:
        f()
        print("ok ", f.__name__)
    print(f"{len(fns)} passed")
