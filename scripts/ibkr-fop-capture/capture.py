"""
IBKR FUTURES-OPTIONS INTRADAY CAPTURE: the real CME options (gold GC and silver SI on COMEX; NQ, ES, RTY and 6E on CME) every 15 minutes, free.

Why: the daily CME capture (QuikStrike) is one end-of-day book. The owner asked for intraday options movement without paid data
(2026-12-10). IB Gateway's delayed feed (paper account, market data type 3, about 10-15 min behind) gives, per contract, bid, ask,
last, the day's cumulative volume, open interest, implied vol and model gamma. Two snapshots give the volume traded in between,
per strike: where trading happened. It does NOT say who bought or sold.

What it does on each run:
  - exits at once outside 07:00-21:30 London on weekdays, or if the Gateway is closed (exit 2), changing nothing
  - per market: the next two futures, their option chains, the nearest MAX_EXPIRIES expiries within MAX_DAYS calendar days (weeklies included),
    the strikes within WINDOW of that future's price (at most MAX_STRIKES per expiry, nearest first), calls and puts
  - gives up on a Gateway request after LOOKUP_LIMIT seconds and on the whole round after ROUND_LIMIT
  - exits 0 only if every market was saved: 2 = Gateway closed, 3 = one or more markets failed (the rest are saved and uploaded), 4 = round limit hit.
    `railway run` may turn these into 1; any non-zero shows the job as failed (js/core/laptopJobs.js), and the log says which
  - streams delayed quotes in batches of BATCH lines (the paper account's limit is about 100), WAIT seconds each
  - writes one snapshot per market to %LOCALAPPDATA%/MacroFX/fop_intraday/<ROOT>/<date>/<hhmmss>.json, then uploads every
    snapshot not yet in R2 to fop_intraday/<ROOT>/<date>/<hhmmss>.json (so a run without R2 is caught up by the next one)

Snapshot rows use the Cboe intraday log's columns (js/cboeIntraday.js INTRADAY_FIELDS), with an OCC-style id
(ROOT YYMMDD C/P strike*1000 in 8 digits, ROOT = GC / NQ / ES / RTY / SI / EUR, the euro's 6E stored as EUR), so the server reuses volumeBetween / flowByStrike unchanged.
The euro's strikes sit on a 0.0025 grid, finer than the id's three decimals (1.1625 is stored as 1162): readers put them back on the grid (parseOcc in
js/cboeIntraday.js), which is exact. A euro strike off that grid would be misread, so it is skipped and logged.
last_ms is 0: the delayed feed does not give the last trade's time. Two option classes expiring the same day are merged per strike
(volume and open interest summed).

Runs hidden from Task Scheduler (run_capture.bat through scripts/run_hidden.vbs) at below-normal priority. Analysis only: no bot reads it.
"""
import asyncio, base64, gzip, json, math, os, sys, threading, time
from datetime import datetime, timedelta, timezone
from pathlib import Path

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

asyncio.set_event_loop(asyncio.new_event_loop())
from ib_insync import IB, Future, FuturesOption  # noqa: E402
import logging  # noqa: E402
logging.getLogger('ib_insync.wrapper').setLevel(logging.CRITICAL)   # one 'delayed data' notice per contract otherwise floods the log

FIELDS = ['option', 'bid', 'ask', 'volume', 'open_interest', 'iv', 'gamma', 'last_px', 'last_ms']
MARKETS = [  # root (our id: letters only, the OCC-style ids need it), IB symbol, the future's trading class, exchange, future months (None = all)
    ('GC', 'GC', 'GC', 'COMEX', {'G', 'J', 'M', 'Q', 'V', 'Z'}),   # gold's active months; the options on them include the serial months
    ('NQ', 'NQ', 'NQ', 'CME', None),
    ('ES', 'ES', 'ES', 'CME', None),
    ('RTY', 'RTY', 'RTY', 'CME', None),                             # Russell 2000 (2026-12-10: replaces the Cboe IWM proxy)
    ('SI', 'SI', 'SI', 'COMEX', {'H', 'K', 'N', 'U', 'Z'}),        # silver: options sit on these futures only (replaces SLV)
    ('EUR', 'EUR', '6E', 'CME', {'H', 'M', 'U', 'Z'}),              # euro: options (serials and weeklies too) sit on the quarterlies (replaces FXE)
]
MONTH_CODE = {1: 'F', 2: 'G', 3: 'H', 4: 'J', 5: 'K', 6: 'M', 7: 'N', 8: 'Q', 9: 'U', 10: 'V', 11: 'X', 12: 'Z'}
WINDOW = 0.03
MAX_DAYS = 35
MAX_EXPIRIES = 8      # nearest expiries per market (gold and NQ list one almost every day); keeps a run to about 1-2 min a market
MAX_STRIKES = 40
BATCH = 90
WAIT = 7
LOOKUP_LIMIT = 45     # seconds for one Gateway request; normal is under 5. Without it ib_insync waits forever (2026-12-23: one unanswered lookup lost 16:15-19:45)
ROUND_LIMIT = 13 * 60 # seconds for the whole round, so it is always gone before the next one starts. Snapshots already saved are uploaded by the next round
PREFIX = 'fop_intraday/'
LOCAL = Path(os.environ.get('LOCALAPPDATA', str(Path.home()))) / 'MacroFX' / 'fop_intraday'
R2_ENDPOINT = os.environ.get('R2_ENDPOINT') or 'https://3e867110ae519cd24afc877c72e5026e.r2.cloudflarestorage.com'


def log(*a):
    print(datetime.now().strftime('%H:%M:%S'), *a, flush=True)


def in_window(now_utc):
    from zoneinfo import ZoneInfo
    ldn = now_utc.astimezone(ZoneInfo('Europe/London'))
    if ldn.weekday() >= 5:
        return False
    m = ldn.hour * 60 + ldn.minute
    return 7 * 60 <= m <= 21 * 60 + 30


def num(v):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return 0.0
    return v if math.isfinite(v) and v > -1 else 0.0


def occ(root, exp, cp, k):
    return f'{root}{exp[2:8]}{cp}{int(round(k * 1000)):08d}'


def futures_for(ib, cls, sym, exch, months):
    det = ib.reqContractDetails(Future(sym, exchange=exch))
    today = datetime.now(timezone.utc).strftime('%Y%m%d')
    fut = sorted((d.contract for d in det if d.contract.lastTradeDateOrContractMonth >= today and d.contract.tradingClass == cls),
                 key=lambda c: c.lastTradeDateOrContractMonth)
    if months:
        fut = [c for c in fut if MONTH_CODE[int(c.lastTradeDateOrContractMonth[4:6])] in months]
    return fut[:2]


def price_of(ib, contracts):
    ts = [ib.reqMktData(c, '', False, False) for c in contracts]
    ib.sleep(4)
    out = {}
    for c, t in zip(contracts, ts):
        v = next((x for x in [t.last, t.close, (t.bid + t.ask) / 2 if t.bid and t.ask and t.bid > 0 else None]
                  if x is not None and not math.isnan(x) and x > 0), None)
        out[c.conId] = v
        ib.cancelMktData(c)
    return out


def contracts_for(ib, root, sym, cls, exch, months):
    """Every option contract to quote for one market, and each expiry's underlying price."""
    futs = futures_for(ib, cls, sym, exch, months)
    if not futs:
        return [], {}
    px = price_of(ib, futs)
    now = datetime.now(timezone.utc)
    last = (now + timedelta(days=MAX_DAYS)).strftime('%Y%m%d')
    today = now.strftime('%Y%m%d')
    picks, und = [], {}
    seen = set()
    cand = []                                  # (exp, future, price, chain) for every class and expiry in range
    for f in futs:
        p = px.get(f.conId)
        if not p:
            log(root, 'no price for', f.localSymbol)
            continue
        for ch in ib.reqSecDefOptParams(f.symbol, exch, 'FUT', f.conId):
            for exp in ch.expirations:
                if today <= exp <= last:
                    cand.append((exp, f, p, ch))
    keep = set(sorted({c[0] for c in cand})[:MAX_EXPIRIES])
    for exp, f, p, ch in sorted(cand, key=lambda c: c[0]):
                if exp not in keep or (ch.tradingClass, exp) in seen:
                    continue
                seen.add((ch.tradingClass, exp))
                ks = sorted((k for k in ch.strikes if abs(k / p - 1) <= WINDOW), key=lambda k: abs(k - p))[:MAX_STRIKES]
                if root == 'EUR':
                    off = [k for k in ks if abs(k * 400 - round(k * 400)) > 1e-6]
                    if off:
                        log(root, exp, 'strikes off the 0.0025 grid skipped:', off)
                        ks = [k for k in ks if k not in off]
                if not ks:
                    continue
                und.setdefault(exp, {'fut': f.localSymbol, 'px': p})
                for k in ks:
                    for cp in ('C', 'P'):
                        picks.append((FuturesOption(f.symbol, exp, k, cp, exchange=exch, tradingClass=ch.tradingClass,
                                                    multiplier=ch.multiplier, currency='USD'), exp, cp, k))
    return picks, und


def batch_size():
    """BATCH, or the smaller share while one-minute recorders (minute.py) are running."""
    import minute_core as M
    on = minute_running()
    return M.shared_batch(on) if on else BATCH


def minute_running():
    """The markets whose one-minute recorder has a fresh heartbeat."""
    import minute_core as M
    out = []
    for root, m in M.MARKETS.items():
        try:
            if time.time() - (LOCAL.parent / m['lock']).stat().st_mtime < M.LOCK_FRESH:
                out.append(root)
        except OSError:
            pass
    return out


def quote_all(ib, root, picks):
    rows = {}
    i = 0
    while i < len(picks):
        n = batch_size()
        part = picks[i:i + n]
        i += n
        q = ib.qualifyContracts(*[p[0] for p in part])
        ok = {id(c) for c in q}
        live = [(p, ib.reqMktData(p[0], '100,101,106', False, False)) for p in part if id(p[0]) in ok and p[0].conId]
        ib.sleep(WAIT)
        for (c, exp, cp, k), t in live:
            g = t.modelGreeks or t.lastGreeks
            vol = num(t.volume)
            oi = num(t.callOpenInterest if cp == 'C' else t.putOpenInterest)
            iv = num(getattr(t, 'impliedVolatility', None)) or num(g.impliedVol if g else None)
            gm = num(g.gamma if g else None)
            r = [occ(root, exp, cp, k), num(t.bid), num(t.ask), vol, oi, round(iv, 5), round(gm, 8), num(t.last), 0]
            prev = rows.get(r[0])
            if prev:  # two classes expiring the same day: one strike, volumes and open interest summed
                prev[3] += vol; prev[4] += oi
            else:
                rows[r[0]] = r
            ib.cancelMktData(c)
    return [r for r in rows.values() if r[3] > 0 or r[4] > 0]


def r2_client():
    if not (os.environ.get('R2_ACCESS_KEY') and os.environ.get('R2_SECRET_KEY')):
        return None
    import boto3
    from botocore.config import Config
    return boto3.client('s3', endpoint_url=R2_ENDPOINT, aws_access_key_id=os.environ['R2_ACCESS_KEY'],
                        aws_secret_access_key=os.environ['R2_SECRET_KEY'], region_name='auto',
                        config=Config(retries={'max_attempts': 5}, connect_timeout=10, read_timeout=30))   # a dead connection is given up on: one held the recorder for 37 minutes on 2026-12-31


def upload_pending():
    s3 = r2_client()
    if not s3:
        log('R2: no credentials, snapshots kept locally for the next run')
        return
    bucket = os.environ.get('R2_BUCKET', 'r2-storage')
    sent_file = LOCAL / 'uploaded.txt'
    sent = set(sent_file.read_text().split()) if sent_file.exists() else set()
    n = 0
    for f in sorted(LOCAL.glob('*/*/*.json')):
        key = PREFIX + f.relative_to(LOCAL).as_posix()
        if key in sent:
            continue
        assert key.startswith(PREFIX)
        for attempt in range(5):
            try:
                s3.put_object(Bucket=bucket, Key=key, Body=f.read_bytes(), ContentType='application/json')
                break
            except Exception:
                if attempt == 4:
                    raise
                time.sleep(2 ** attempt)
        sent.add(key); n += 1
        with sent_file.open('a') as fh:
            fh.write(key + '\n')
    log(f'R2: {n} snapshot(s) uploaded')


def give_up():
    log(f'ROUND LIMIT: still running after {ROUND_LIMIT / 60:.0f} min, stopped so the next round can start')
    os._exit(4)


def main():
    guard = threading.Timer(ROUND_LIMIT, give_up)
    guard.daemon = True
    guard.start()
    now = datetime.now(timezone.utc)
    force = '--force' in sys.argv
    if not force and not in_window(now):
        log('outside 07:00-21:30 London weekdays: nothing to do')
        upload_pending()
        return 0
    ib = IB()
    try:
        ib.connect('127.0.0.1', int(os.environ.get('IB_PORT', 4002)), clientId=931, timeout=20)
    except Exception as e:
        log('Gateway not reachable:', e)
        return 2
    ib.RequestTimeout = LOOKUP_LIMIT
    ib.reqMarketDataType(3)
    failed = []
    import minute_core as M
    due = M.roots_due(now, minute_running(), [m[0] for m in MARKETS])
    if len(due) < len(MARKETS):
        log('both one-minute recorders are running: this round takes', ', '.join(due))
    try:
        for root, sym, cls, exch, months in MARKETS:
            if root not in due:
                continue
            t0 = time.time()
            try:
                picks, und = contracts_for(ib, root, sym, cls, exch, months)
                rows = quote_all(ib, root, picks) if picks else []
            except Exception as e:
                log(root, 'failed:', f'no answer from the Gateway in {LOOKUP_LIMIT}s' if isinstance(e, asyncio.TimeoutError) else e or repr(e))
                failed.append(root)
                continue
            if not rows:
                log(root, 'no rows')
                failed.append(root)
                continue
            t = datetime.now(timezone.utc)
            front = und[min(und)]
            rec = {'v': 1, 'src': 'ibkr-delayed', 'sym': root, 't': t.isoformat(timespec='seconds').replace('+00:00', 'Z'),
                   'spot': front['px'], 'und': und, 'fetchedAt': int(t.timestamp() * 1000), 'fields': FIELDS, 'n': len(rows),
                   'enc': 'gzip+base64:json-rows',
                   'rows': base64.b64encode(gzip.compress(json.dumps(rows, separators=(',', ':')).encode(), 9)).decode()}
            out = LOCAL / root / t.strftime('%Y-%m-%d') / (t.strftime('%H%M%S') + '.json')
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(json.dumps(rec, separators=(',', ':')))
            log(f'{root}: {len(rows)} contracts from {len(picks)} quoted, {len(und)} expiries, front {front["fut"]} {front["px"]}, {time.time() - t0:.0f}s')
    finally:
        ib.disconnect()
    upload_pending()
    if failed:
        log('FAILED markets this round:', ', '.join(failed))
        return 3
    return 0


if __name__ == '__main__':
    sys.exit(main())
