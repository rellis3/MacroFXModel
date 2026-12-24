"""Index option chains from IBKR for the IV smile and the dealer-hedging map: SPX, NDX and RUT (and their ETFs SPY, QQQ,
IWM, which /api/cboe-contracts?etf=1 and the hedging summary add to the index book), pushed to the server as one KV key
per symbol (index_book_ibkr_<sym>_v1). The server reads Cboe's delayed chain first and serves these only when Cboe fails
(it has answered 403 since Nov 2026; js/indexBookSource.js), marked source 'ibkr' with its age. Owner, 2026-11-29:
"pull from IBKR, the Cboe data is dead".

Laptop: TWS or IB Gateway open and logged in, API on port 4002 (override with env IB_PORT). Market data: live where the
account subscribes (OPRA for the options, the index feeds for SPX/NDX/RUT), else IBKR's delayed data, frozen outside the
session (reqMarketDataType 4), labelled per book; open interest comes from generic tick 101 where IBKR sends it (null
when it does not: the smile reads IV only, the hedging maths counts an unknown OI as none).

    python scripts/ibkr/refresh_index_smile.py                    # print what it would push
    python scripts/ibkr/refresh_index_smile.py --push             # ... and POST each book to {base}/api/kv/set
    python scripts/ibkr/refresh_index_smile.py --only SPX,NDX     # a subset (SPX NDX RUT SPY QQQ IWM)

Per symbol: the underlying's price; every listed expiry from reqSecDefOptParams (SMART), reduced to at most
--max-expiries (the three nearest, then the one nearest each of 1w 2w 3w 1m 6w 2m 3m 4m 6m 9m 1y), none past 400 days;
per expiry at most --max-strikes strikes within +-25% of spot (denser near the money, round strikes preferred), calls and puts; IBKR's model greeks (implied vol, delta, gamma) and open interest for each. Written in
the shape js/cboeChain.js parseCboeChain returns, which the server's per-contract path reads unchanged:
    { spot, asOfMs, contracts: [{ root, exp, expMs, dte, T, cp, K, oi, vol, iv, gamma, delta }], source: 'ibkr', ... }
dte is in trading days (weekdays) and T in calendar years from the pull time, with Cboe's settlement hours (PM classes
SPXW/NDXP/RUTW and the ETFs at 16:00 New York, the AM monthlies at 09:30).

Pacing: at most --lines market-data lines open at once (default 90, under IBKR's 100-line default), each batch cancelled
before the next; ib_insync throttles the request rate (under 50 messages a second). NO contract-details lookups for the
options (rebuilt 24 Dec 2026): asking for a whole expiry's strip at once is what IBKR throttles, and it left the Gateway answering
nobody. Each option is named in full (symbol, expiry, strike, right, class) and quoted directly; a strike IBKR does not list for that
expiry simply returns nothing. One historical request per symbol only when no quote comes back for the underlying. About
1-2 minutes a symbol with the defaults.

Idempotent: each run overwrites the same keys with the latest pull; a symbol with fewer than --min-contracts contracts
carrying an IV is not pushed, so a bad run never overwrites a good book. Scheduled with the options skew pull
(scripts/rates_line/run_cb_expectations.bat, 07:30 and 17:30 UK; plans/LAPTOP_TASKS.md). If TWS is not reachable it
says so and exits 2 without touching anything; with --push and nothing pushed it exits 1."""
from __future__ import annotations

import argparse
import asyncio
import json
import logging
import math
import os
import sys
import time
import urllib.request
from datetime import date, datetime, timedelta, timezone

BASE = 'https://macrofxmodel-production.up.railway.app'
IB_PORT = int(os.environ.get('IB_PORT', 4002))
CLIENT_ID = 27
# key: (kind, IBKR symbol, underlying exchange, KV key, the trading class that holds the AM monthlies, '' = none)
UNDER = {
    'SPX': ('IND', 'SPX', 'CBOE', 'index_book_ibkr_spx_v1', 'SPX'),
    'NDX': ('IND', 'NDX', 'NASDAQ', 'index_book_ibkr_ndx_v1', 'NDX'),
    'RUT': ('IND', 'RUT', 'RUSSELL', 'index_book_ibkr_rut_v1', 'RUT'),
    'SPY': ('STK', 'SPY', 'SMART', 'index_book_ibkr_spy_v1', ''),
    'QQQ': ('STK', 'QQQ', 'SMART', 'index_book_ibkr_qqq_v1', ''),
    'IWM': ('STK', 'IWM', 'SMART', 'index_book_ibkr_iwm_v1', ''),
}
# js/cboeChain.js PM_ROOTS: settle at the 16:00 New York close; the rest (SPX, NDX, RUT monthlies) at the 09:30 open
PM_ROOTS = {'SPXW', 'NDXP', 'RUTW', 'SPY', 'QQQ', 'IWM'}
TARGET_DAYS = (7, 14, 21, 30, 45, 60, 91, 121, 182, 273, 365)
DAY_MS, YEAR_MS = 864e5, 365 * 864e5
MDT = {1: 'live', 2: 'frozen', 3: 'delayed', 4: 'delayed-frozen'}


def _push_auth(headers: dict) -> dict:
    """PUSH-SECRET READINESS: add X-Auth-Token from env KV_WRITE_SECRET, else from a git-ignored push_secret.txt (the repo root or jarvis_broadcast/), when one exists.
    With neither the headers go out unchanged, so today's pushes behave exactly as before."""
    from pathlib import Path as _P
    s = os.environ.get('KV_WRITE_SECRET', '').strip()
    if not s:
        for d in _P(__file__).resolve().parents:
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


# ── pure helpers (tested by scripts/ibkr/test_refresh_index_smile.py) ──────────────────────────────────────────────
def _num(v):
    """A finite float, else None (IBKR sends nan and -1 for 'no value')."""
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if math.isfinite(f) else None


def pick_expiries(expiries, today: date, max_n: int = 14, max_days: int = 400):
    """'YYYYMMDD' strings -> the ones to pull, sorted: the three nearest, then the nearest to each TARGET_DAYS tenor."""
    ds = sorted({e[:8] for e in expiries if len(e) >= 8})
    days = {e: (date(int(e[:4]), int(e[4:6]), int(e[6:8])) - today).days for e in ds}
    live = [e for e in ds if 0 <= days[e] <= max_days]
    out = live[:3]
    for t in TARGET_DAYS:
        if len(out) >= max_n:
            break
        rest = [e for e in live if e not in out]
        if not rest:
            break
        best = min(rest, key=lambda e: abs(days[e] - t))
        if abs(days[best] - t) <= max(3, t * 0.25):
            out.append(best)
    return sorted(out[:max_n])


def roundness(k: float) -> int:
    """How round a strike is: the rounder of two neighbours is the one more expiries list."""
    return next((n for n, step in ((6, 100), (5, 50), (4, 25), (3, 10), (2, 5), (1, 1)) if abs(k / step - round(k / step)) < 1e-9), 0)


def pick_strikes(strikes, spot: float, window: float = 0.25, max_n: int = 50, slack: float = 0.0):
    """Listed strikes -> at most max_n within +-window of spot, denser near the money (targets spaced as |u|**1.6). The list covers every
    expiry of a class together, so near each target the roundest strike is taken: within half the gap to the next target, or `slack` x spot."""
    ks = sorted({float(k) for k in strikes if _num(k) and spot * (1 - window) <= float(k) <= spot * (1 + window)})
    if len(ks) <= max_n:
        return ks
    half = max(1, (max_n - 1) // 2)   # spot plus `half` targets either side: never more than max_n
    gap = [window * (i / half) ** 1.6 for i in range(half + 1)]
    out = set()
    for n in range(half + 1):
        tol = spot * max(slack, (gap[n] - gap[n - 1]) / 2 if n else 0.0)
        for t in {spot * (1 + gap[n]), spot * (1 - gap[n])}:
            near = [k for k in ks if abs(k - t) <= tol] or [min(ks, key=lambda k: abs(k - t))]
            out.add(min(near, key=lambda k: (-roundness(k), abs(k - t))))
    return sorted(out)


def trading_days_between(d0: date, d1: date) -> int:
    """Weekdays after d0 up to and including d1 (js/cboeChain.js tradingDaysBetween: Friday's view of Monday is 1)."""
    n, d = 0, d0
    while d < d1:
        d += timedelta(days=1)
        if d.weekday() < 5:
            n += 1
    return n


def contract_row(root: str, exp: str, cp: str, K: float, as_of_ms: float, iv, oi=None, vol=None, gamma=None, delta=None):
    """One contract in the parseCboeChain shape, or None when it has expired or carries no usable IV."""
    iv = _num(iv)
    if iv is None or not (0 < iv < 5):
        return None
    y, m, d = int(exp[:4]), int(exp[4:6]), int(exp[6:8])
    pm = root in PM_ROOTS
    exp_ms = datetime(y, m, d, 20 if pm else 13, 0 if pm else 30, tzinfo=timezone.utc).timestamp() * 1000
    if exp_ms <= as_of_ms:
        return None
    as_of_day = datetime.fromtimestamp(as_of_ms / 1000, tz=timezone.utc).date()
    oi, vol = _num(oi), _num(vol)
    return {
        'root': root, 'exp': f'{y:04d}-{m:02d}-{d:02d}', 'expMs': int(exp_ms),
        'dte': trading_days_between(as_of_day, date(y, m, d)),
        'T': round(max(exp_ms - as_of_ms, 30 * 60e3) / YEAR_MS, 6),
        'cp': cp, 'K': float(K), 'oi': int(oi) if oi is not None and oi >= 0 else None, 'vol': int(vol) if vol and vol > 0 else 0,
        'iv': round(iv, 5), 'gamma': round(_num(gamma) or 0.0, 8), 'delta': round(_num(delta) or 0.0, 5),
    }


def build_book(key: str, spot: float, as_of_ms: float, contracts, data: str, errors: dict):
    """The KV value for one symbol."""
    return {'spot': round(float(spot), 4), 'asOfMs': int(as_of_ms), 'contracts': contracts, 'source': 'ibkr',
            'underlying': key, 'data': data, 'n': len(contracts),
            'script': 'scripts/ibkr/refresh_index_smile.py', 'errors': errors}


# ── IBKR ───────────────────────────────────────────────────────────────────────────────────────────────────────────
def _ib_types():
    from ib_insync import Index, Option, Stock
    return Index, Stock, Option


def underlying_price(ib, c):
    """The underlying's price: a live/delayed/frozen quote, else the last daily close. (price, data label)."""
    t = ib.reqMktData(c, '', False, False)
    for _ in range(24):
        ib.sleep(0.25)
        p = _num(t.marketPrice())
        if p and p > 0:
            break
    ib.cancelMktData(c)
    p = _num(t.marketPrice()) or _num(getattr(t, 'close', None))
    if p and p > 0:
        return p, MDT.get(getattr(t, 'marketDataType', None), 'unknown')
    bars = ib.reqHistoricalData(c, endDateTime='', durationStr='5 D', barSizeSetting='1 day', whatToShow='TRADES', useRTH=True, formatDate=2, timeout=60)
    b = [x for x in bars or [] if _num(x.close) and x.close > 0]
    return (float(b[-1].close), 'close') if b else (None, None)


def option_quotes(ib, contracts, lines: int = 90, wait: float = 6.0):
    """{(right, strike): dict(iv, delta, gamma, oi, vol, mdt)} for many options of one expiry, at most `lines` market-data lines open at once."""
    out = {}
    for i in range(0, len(contracts), lines):
        batch = contracts[i:i + lines]
        tickers = [(c, ib.reqMktData(c, '101', False, False)) for c in batch]   # 101 = option open interest
        end = time.time() + wait
        while time.time() < end:
            ib.sleep(0.5)
            if all(t.modelGreeks and _num(t.modelGreeks.impliedVol) for _, t in tickers):
                break
        for c, t in tickers:
            g = t.modelGreeks
            oi = getattr(t, 'callOpenInterest' if c.right == 'C' else 'putOpenInterest', None)
            out[(c.right, c.strike)] = {'iv': _num(g.impliedVol) if g else None, 'delta': _num(g.delta) if g else None, 'gamma': _num(g.gamma) if g else None,
                            'oi': _num(oi), 'vol': _num(getattr(t, 'volume', None)), 'mdt': getattr(t, 'marketDataType', None)}
            ib.cancelMktData(c)
        ib.sleep(0.2)
    return out


# A request the Gateway never answers used to hang the pull until the Gateway's 06:00 restart (14, 15 and 24 Dec 2026).
LOOKUP_LIMIT, MAX_DRY, ROUND_LIMIT = 45, 3, 40 * 60   # seconds per request; expiries in a row with no IV before a symbol stops; seconds for the whole round


def pull_symbol(ib, key: str, now: datetime, opts, errors: dict, types=None):
    """One symbol's book (build_book shape), or None. `types` = (Index, Stock, Option) constructors (ib_insync's by default)."""
    Index, Stock, Option = types or _ib_types()
    kind, sym, uexch, _kv, am_class = UNDER[key]
    u = Index(sym, uexch, 'USD') if kind == 'IND' else Stock(sym, 'SMART', 'USD')
    q = ib.qualifyContracts(u)
    if not q or not getattr(q[0], 'conId', 0):
        errors[key] = f'IBKR does not know {sym} on {uexch}'
        return None
    u = q[0]
    spot, data = underlying_price(ib, u)
    if not spot:
        errors[key] = f'no price for {sym} (no index or stock data in the account?)'
        return None
    chains = [ch for ch in ib.reqSecDefOptParams(sym, '', kind, u.conId) if ch.exchange == 'SMART']
    if not chains:
        errors[key] = 'no option chains on SMART (no options permission?)'
        return None
    by_exp, listed = {}, {}   # expiry -> trading classes that list it; class -> its strikes
    for ch in chains:
        listed.setdefault(ch.tradingClass, set()).update(ch.strikes)
        for e in ch.expirations:
            by_exp.setdefault(e[:8], set()).add(ch.tradingClass)
    exps = pick_expiries(by_exp, now.date(), opts.max_expiries)
    print(f'  {sym} {spot:.2f} ({data}): {len(by_exp)} expiries listed, pulling {len(exps)}')
    as_of_ms = now.timestamp() * 1000
    rows, mdts, dry = [], [], 0
    for exp in exps:
        if dry >= MAX_DRY or time.time() > getattr(opts, 'deadline', float('inf')):
            errors[f'{key} stopped'] = f'stopped before {exp}: ' + (f'{dry} expiries in a row with no IV (market shut, or the Gateway not answering)' if dry >= MAX_DRY else 'round time limit')
            break
        classes = by_exp[exp]
        tc = am_class if am_class in classes else sorted(classes)[0]   # one class per expiry: the AM monthly where both list it
        days = (date(int(exp[:4]), int(exp[4:6]), int(exp[6:8])) - now.date()).days
        ks = pick_strikes(listed[tc], spot, 0.25, opts.max_strikes, slack=0.002 if days > 45 else 0.0)   # far expiries list fewer strikes
        want = [Option(sym, exp, k, cp, exchange='SMART', currency='USD', tradingClass=tc) for k in ks for cp in ('C', 'P')]
        if not want:
            errors[f'{key} {exp}'] = 'no strikes within 25% of spot'
            continue
        got = option_quotes(ib, want, opts.lines, opts.wait)
        n0 = len(rows)
        for c in want:
            g = got.get((c.right, c.strike))
            if not g:
                continue
            r = contract_row(tc, exp, c.right, c.strike, as_of_ms, g['iv'], g['oi'], g['vol'], g['gamma'], g['delta'])
            if r:
                rows.append(r)
                mdts.append(g['mdt'])
        print(f'    {exp} {tc}: {len(rows) - n0} of {len(want)} contracts with an IV')
        dry = 0 if len(rows) > n0 else dry + 1
        if len(rows) == n0:
            errors[f'{key} {exp}'] = f'{len(want)} contracts, none with model greeks (no options data?)'
    if len(rows) < opts.min_contracts:
        errors[key] = f'only {len(rows)} contracts with an IV (needs {opts.min_contracts}): not pushed, the stored book is kept'
        return None
    common = max(set(mdts), key=mdts.count) if mdts else None
    label = f'{data} underlying, {MDT.get(common, "unknown")} options'
    if not any(r['oi'] is not None for r in rows):
        errors[f'{key} oi'] = 'IBKR sent no open interest (generic tick 101): the smile is unaffected, the hedging map counts no OI'
    return build_book(key, spot, as_of_ms, rows, label, {k: v for k, v in errors.items() if k.startswith(key)})


def push(key: str, book: dict, base: str = BASE):
    kv_key = UNDER[key][3]
    body = json.dumps({'key': kv_key, 'data': book, 'timestamp': int(time.time() * 1000)}, separators=(',', ':')).encode()
    req = urllib.request.Request(f'{base}/api/kv/set', data=body, headers=_push_auth({'Content-Type': 'application/json'}), method='POST')
    with urllib.request.urlopen(req, timeout=60) as r:
        print(f'POST /api/kv/set {kv_key} ({len(body) // 1024} KB) -> HTTP {r.status}')
        return r.status


def main(argv=None):
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(line_buffering=True)   # the log shows how far a slow round has got
    ap = argparse.ArgumentParser()
    ap.add_argument('--push', action='store_true')
    ap.add_argument('--only', default='', help='comma-separated, e.g. SPX,NDX,RUT (default: all of ' + ','.join(UNDER) + ')')
    ap.add_argument('--max-expiries', type=int, default=14)
    ap.add_argument('--max-strikes', type=int, default=50, help='per expiry; calls and puts at each')
    ap.add_argument('--lines', type=int, default=90, help='market-data lines open at once (IBKR default limit 100)')
    ap.add_argument('--wait', type=float, default=6.0, help='seconds to wait for each batch of greeks')
    ap.add_argument('--min-contracts', type=int, default=40)
    a = ap.parse_args(argv)
    asyncio.set_event_loop(asyncio.new_event_loop())
    from ib_insync import IB
    ib = IB()
    try:
        ib.connect('127.0.0.1', IB_PORT, clientId=CLIENT_ID, timeout=20, readonly=True)
    except Exception:
        try:   # "client id already in use": an earlier run still holds it; try a fresh one
            ib.disconnect()
            ib.connect('127.0.0.1', IB_PORT, clientId=175 + int(time.time()) % 50, timeout=20, readonly=True)
        except Exception as e:
            print(f'Could not connect to IB Gateway on port {IB_PORT} ({type(e).__name__}). Open and log in, then run again. Nothing was changed.')
            sys.exit(2)
    ib.RequestTimeout = LOOKUP_LIMIT
    a.deadline = time.time() + ROUND_LIMIT
    ib.reqMarketDataType(4)   # live where subscribed, delayed otherwise, frozen (last values) outside the session
    # delayed-data notices (10090/10167) and absent strikes (200) arrive as errors; expected here, so not printed one by one
    logging.getLogger('ib_insync.wrapper').setLevel(logging.CRITICAL)
    logging.getLogger('ib_insync.ib').setLevel(logging.CRITICAL)
    now = datetime.now(timezone.utc)
    only = {x.strip().upper() for x in a.only.split(',') if x.strip()}
    books, errors, sent = {}, {}, []
    for key in UNDER:
        if only and key not in only:
            continue
        if time.time() > a.deadline:
            errors[key] = 'not pulled: the round was stopped (Gateway not answering, or the time limit)'
            continue
        print(f'{key}:')
        try:
            b = pull_symbol(ib, key, now, a, errors)
            if not b and any(k == f'{key} stopped' for k in errors):
                a.deadline = 0   # nothing came back at all: do not repeat it on the other symbols
            if b:
                books[key] = b
                if a.push:   # sent as soon as it is ready, so a later symbol failing cannot hold it back
                    push(key, b)
                    sent.append(key)
        except Exception as e:  # noqa: BLE001
            errors[key] = f'{type(e).__name__}: {e}'
            if isinstance(e, TimeoutError):
                a.deadline = 0
            print(f'  -> {errors[key]}')
    ib.disconnect()
    print(json.dumps({k: {'spot': b['spot'], 'contracts': b['n'], 'data': b['data']} for k, b in books.items()}, indent=1))
    if errors:
        print('errors:', json.dumps(errors, indent=1))
    if a.push:
        if not sent:
            print('nothing pushed')
            sys.exit(1)
        if len(sent) < len(books):
            sys.exit(1)


if __name__ == '__main__':
    main()
