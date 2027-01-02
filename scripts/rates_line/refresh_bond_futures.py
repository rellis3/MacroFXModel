"""Bond futures, 15-minute bars, from IBKR to the server (KV bond_fut_m15_v1). Owner yes, 2026-12-28.

WHY. OANDA stopped printing its bond CFDs on 2026-12-04 (US 2/5/10/30-year, Bund, Gilt). Every panel that read them froze there: the rates-vs-Nasdaq
regime, the yield coupling, the release reactions, the Bund and Gilt legs. Those CFDs were priced off the exchange futures, and the laptop's IB Gateway
serves the futures themselves. This job pulls them and the server hands them to the readers in the CFDs' place (js/bondFutures.js).

WHAT. For each root the most active unexpired contract (the one with the most volume over the last five sessions: near a roll that is the next month, not
the expiring one), its 15-minute TRADES bars over the last 60 days. The whole window is pushed every run and replaces the last push, so the stored series is
always ONE contract and has no roll seam inside it.

    CBOT   ZT 2-year   ZF 5-year   ZN 10-year   ZB 30-year
    EUREX  GBL Bund (10-year)   GBS Schatz (2-year)
    ICEEU  R Long Gilt

    python scripts/rates_line/refresh_bond_futures.py            # print what it would push
    python scripts/rates_line/refresh_bond_futures.py --push     # ... and POST it to {base}/api/kv/set

Laptop: IB Gateway open and logged in, API on port 4002 (env IB_PORT). Read-only. If the Gateway is not reachable it says so, exits 2 and changes nothing.
A root that fails is left out of the push and named; the server keeps its last good bars for that root (the push carries `keep`).
Task Scheduler: every 15 minutes, Monday to Friday (run_bond_futures.bat)."""
import argparse
import asyncio
import json
import os
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

asyncio.set_event_loop(asyncio.new_event_loop())

BASE = 'https://macrofxmodel-production.up.railway.app'
KV_KEY = 'bond_fut_m15_v1'
KV_KEY5 = 'bond_fut_m5_v1'   # the same contracts at 5 minutes over the last 10 days, for the readers that work at 5 minutes (yield coupling, the yield legs)
DAYS5 = 10
IB_PORT = int(os.environ.get('IB_PORT', 4002))
DAYS = 60
# root -> (IB symbol, exchange, currency, what it is)
ROOTS = {
    'ZT': ('ZT', 'CBOT', 'USD', 'US 2-year note'), 'ZF': ('ZF', 'CBOT', 'USD', 'US 5-year note'),
    'ZN': ('ZN', 'CBOT', 'USD', 'US 10-year note'), 'ZB': ('ZB', 'CBOT', 'USD', 'US 30-year bond'),
    'FGBL': ('GBL', 'EUREX', 'EUR', 'Bund (German 10-year)'), 'FGBS': ('GBS', 'EUREX', 'EUR', 'Schatz (German 2-year)'),
    'R': ('R', 'ICEEU', 'GBP', 'Long Gilt (UK 10-year)'),
}


def _push_auth(headers: dict) -> dict:
    """X-Auth-Token from env KV_WRITE_SECRET, else from a git-ignored push_secret.txt (the repo root or jarvis_broadcast/), when one exists."""
    s = os.environ.get('KV_WRITE_SECRET', '').strip()
    if not s:
        for d in Path(__file__).resolve().parents:
            for f in (d / 'push_secret.txt', d / 'jarvis_broadcast' / 'push_secret.txt'):
                try:
                    if f.is_file():
                        s = f.read_text(encoding='utf-8').strip()
                        break
                except OSError:
                    pass
            if s or (d / '.git').exists():
                break
    return {**headers, 'X-Auth-Token': s} if s else dict(headers)


def active_contract(ib, sym, exch, ccy):
    """The unexpired contract with the most volume over the last five sessions, among the first five listed. (contract, {localSymbol: volume})."""
    from ib_insync import Future
    today = time.strftime('%Y%m%d')
    det = [d for d in ib.reqContractDetails(Future(symbol=sym, exchange=exch, currency=ccy)) if d.contract.lastTradeDateOrContractMonth[:8] >= today]
    det.sort(key=lambda d: d.contract.lastTradeDateOrContractMonth)
    best, vols = None, {}
    for d in det[:5]:   # the Gilt lists serial months with no trade before its quarterly
        c = d.contract
        c.lastTradeDateOrContractMonth = c.lastTradeDateOrContractMonth[:8]   # ICE returns '20261229 11:00:00 GB', which the history request refuses
        try:
            bars = ib.reqHistoricalData(c, endDateTime='', durationStr='5 D', barSizeSetting='1 day', whatToShow='TRADES', useRTH=False, formatDate=2, timeout=40)
        except Exception:
            bars = []
        v = sum((b.volume or 0) for b in bars if (b.volume or 0) > 0)
        vols[c.localSymbol] = int(v)
        if v > 0 and (best is None or v > best[1]):
            best = (c, v)
    return (best[0] if best else None), vols


def pull(ib, root):
    sym, exch, ccy, what = ROOTS[root]
    c, vols = active_contract(ib, sym, exch, ccy)
    if c is None:
        raise RuntimeError(f'no contract with volume ({vols})')
    bars = ib.reqHistoricalData(c, endDateTime='', durationStr=f'{DAYS} D', barSizeSetting='15 mins', whatToShow='TRADES', useRTH=False, formatDate=2, timeout=120)
    rows = []
    for b in bars:
        t = b.date if isinstance(b.date, datetime) else datetime.fromisoformat(str(b.date))
        if t.tzinfo is None:
            t = t.replace(tzinfo=timezone.utc)
        if b.close and b.close > 0:
            rows.append([int(t.timestamp()), b.open, b.high, b.low, b.close, int(b.volume or 0)])
    if len(rows) < 200:
        raise RuntimeError(f'only {len(rows)} bars for {c.localSymbol}')
    rows5 = []
    try:
        for b in ib.reqHistoricalData(c, endDateTime='', durationStr=f'{DAYS5} D', barSizeSetting='5 mins', whatToShow='TRADES', useRTH=False, formatDate=2, timeout=120):
            t = b.date if isinstance(b.date, datetime) else datetime.fromisoformat(str(b.date))
            if t.tzinfo is None:
                t = t.replace(tzinfo=timezone.utc)
            if b.close and b.close > 0:
                rows5.append([int(t.timestamp()), b.open, b.high, b.low, b.close, int(b.volume or 0)])
    except Exception as e:
        print(f'  {root}: 5-minute bars failed ({str(e)[:80]}); the 15-minute bars stand')
    return {'bars5': rows5, 'contract': c.localSymbol, 'expiry': c.lastTradeDateOrContractMonth[:8], 'exchange': exch, 'what': what, 'considered': vols, 'bars': rows}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--push', action='store_true')
    ap.add_argument('--base', default=BASE)
    ap.add_argument('--roots', default='')
    a = ap.parse_args()
    from ib_insync import IB
    ib = IB()
    try:
        ib.connect('127.0.0.1', IB_PORT, clientId=640 + int(time.time()) % 50, timeout=20, readonly=True)
    except Exception as e:
        print(f'Could not connect to IB Gateway on port {IB_PORT} ({type(e).__name__}). Open and log in, then run again. Nothing was changed.')
        return 2
    roots, errors = {}, {}
    try:
        for root in ([r.strip().upper() for r in a.roots.split(',') if r.strip()] or list(ROOTS)):
            try:
                roots[root] = pull(ib, root)
                r = roots[root]
                last = datetime.fromtimestamp(r['bars'][-1][0], timezone.utc).strftime('%Y-%m-%d %H:%M')
                print(f"{root:5s} {r['contract']:8s} {len(r['bars']):5d} bars, last {last} UTC close {r['bars'][-1][4]}  (volume by contract: {r['considered']})")
            except Exception as e:
                errors[root] = str(e)[:200]
                print(f'{root:5s} FAILED: {errors[root]}')
    finally:
        ib.disconnect()
    if not roots:
        print('No root answered. Nothing was changed.')
        return 1
    at = datetime.now(timezone.utc).isoformat(timespec='seconds')
    five = {k: {**{x: v for x, v in r.items() if x not in ('bars', 'bars5')}, 'bars': r['bars5']} for k, r in roots.items() if r.get('bars5')}
    for r in roots.values():
        r.pop('bars5', None)
    payload = {'v': 1, 'at': at, 'granularity': 'M15', 'source': 'IBKR historical TRADES bars, the most active contract', 'roots': roots, 'errors': errors}
    payload5 = {'v': 1, 'at': at, 'granularity': 'M5', 'source': payload['source'], 'roots': five, 'errors': errors}
    if a.push:
        # a root that failed this run keeps the server's last good bars: read what is held and carry it over
        if errors:
            try:
                with urllib.request.urlopen(f"{a.base}/api/bond-futures?full=1", timeout=60) as r:
                    held = (json.loads(r.read().decode('utf-8')).get('store') or {}).get('roots') or {}
                # Just after a restart the server can answer before it has read its own store. Pushing then wiped the last session's US bars (1 Jan 2027, with IBKR refusing US futures),
                # and every page lost the day's yield move. Nothing held is not proof that nothing is stored: leave the store as it is and try again at the next run.
                if not held:
                    print('the server showed no held bars, so nothing was pushed: a push now would drop ' + ', '.join(errors))
                    return 3
                for root in errors:
                    if root in held:
                        payload['roots'][root] = {**held[root], 'carried': True}
            except Exception as e:
                print(f'could not read the held bars to carry over ({e}), so nothing was pushed: a push now would drop ' + ', '.join(errors))
                return 3
        body = json.dumps({'key': KV_KEY, 'data': payload}).encode('utf-8')
        req = urllib.request.Request(f'{a.base}/api/kv/set', data=body, headers=_push_auth({'Content-Type': 'application/json'}), method='POST')
        with urllib.request.urlopen(req, timeout=120) as r:
            print(f'POST /api/kv/set {KV_KEY} ({len(body) // 1024} KB) -> HTTP {r.status}')
        if five:
            body5 = json.dumps({'key': KV_KEY5, 'data': payload5}).encode('utf-8')
            req5 = urllib.request.Request(f'{a.base}/api/kv/set', data=body5, headers=_push_auth({'Content-Type': 'application/json'}), method='POST')
            with urllib.request.urlopen(req5, timeout=120) as r:
                print(f'POST /api/kv/set {KV_KEY5} ({len(body5) // 1024} KB) -> HTTP {r.status}')
    else:
        print(f'(dry run: {sum(len(r["bars"]) for r in roots.values())} bars in {len(roots)} roots; add --push to send)')
    print(f"VERDICT {'OK' if not errors else 'PARTIAL'}: {len(roots)} of {len(ROOTS)} roots" + (f"; failed {', '.join(errors)}" if errors else ''))
    return 0 if not errors else 3


if __name__ == '__main__':
    sys.exit(main())
