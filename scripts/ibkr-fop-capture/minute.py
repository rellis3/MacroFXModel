"""
ONE-MINUTE S&P OPTIONS CAPTURE (owner, 2026-12-29: "let's do the free now"): the E-mini S&P options expiring TODAY, the 17 strikes nearest the price,
once a minute through the New York session, free, from IB Gateway's delayed feed (10-15 minutes late; paper account).

Per contract per minute: bid, ask, last, the day's cumulative volume, open interest (published once a day, so it does not move), implied vol, gamma, and the
volume traded that minute split into buyer-led / seller-led / unknown. The split is an ESTIMATE (minute_core.Flow says how). The future's price comes from
the same delayed feed, so the two line up with each other, not with the wall clock.

SHARING THE LINES. The account allows about 100 live quotes across every program. This one holds 35 all session and writes a heartbeat file; the
15-minute capture (capture.py) reads it and drops from 90 to 60 while it is fresh. Nothing else changes for that job.

One process per session. Task Scheduler starts it every 15 minutes: a start finds the fresh heartbeat and leaves at once, so a crash or a Gateway
restart costs at most 15 minutes. Exit 0 = session done, outside the session, or already running; 2 = Gateway closed or lost; 3 = nothing expires today or no quotes.
Local: %LOCALAPPDATA%/MacroFX/fop_minute/ES/<date>.jsonl. R2: fop_minute/ES/<date>.json (the whole day, rewritten every minute since 2026-12-31, for the terminal's Order flow panel).
Read it back: GET /api/fop-intraday?sym=ES&date=YYYY-MM-DD&view=minute. Analysis only: no bot reads it.

Nasdaq (--root NQ, or MINUTE_ROOT=NQ) is its own process, connection, heartbeat, file and task since 2027-01-04: minute_core.MARKETS.

    python minute.py              (run_minute.bat does this; run_minute_nq.bat for Nasdaq)
    python minute.py --test 3     three minutes now, whatever the time, kept local: checks the Gateway answers
"""
import base64, gzip, json, os, sys, threading, time
from datetime import datetime, timezone

import capture as C                       # its connection settings, R2 client, number cleaning; also sets below-normal priority
from ib_insync import FuturesOption
import minute_core as M

ROOT = (sys.argv[sys.argv.index('--root') + 1] if '--root' in sys.argv else os.environ.get('MINUTE_ROOT') or 'ES').upper()
MKT = M.MARKETS[ROOT]
LOCK = C.LOCAL.parent / MKT['lock']
SETTLE = 40
OUT = C.LOCAL.parent / 'fop_minute'
FIELDS = ['option', 'bid', 'ask', 'last', 'volume', 'open_interest', 'iv', 'gamma', 'buy_est', 'sell_est', 'unknown']


def write_day(day_file, day, quiet=False):
    s3 = C.r2_client()
    if not s3 or not day_file.exists():
        C.log('R2: no credentials, the day is kept locally' if not s3 else 'nothing to upload'); return
    lines = [json.loads(x) for x in day_file.read_text().splitlines() if x.strip()]
    body = {'v': 1, 'src': 'ibkr-delayed', 'sym': ROOT, 'date': day, 'fields': FIELDS, 'minutes': len(lines), 'enc': 'gzip+base64:json-rows',
            'rows': base64.b64encode(gzip.compress(json.dumps(lines, separators=(',', ':')).encode(), 9)).decode()}
    try:
        s3.put_object(Bucket=os.environ.get('R2_BUCKET', 'r2-storage'), Key=f'fop_minute/{ROOT}/{day}.json', Body=json.dumps(body).encode(), ContentType='application/json')
        if not quiet or len(lines) % 15 == 0:
            C.log(f'R2: {len(lines)} minute(s) uploaded')
    except Exception as e:                # the file is whole on disk; the next upload carries everything
        C.log('R2 upload failed, will try again:', e)


def main():
    test = int(sys.argv[sys.argv.index('--test') + 1]) if '--test' in sys.argv else 0
    now = datetime.now(timezone.utc)
    day = M.session(now) or (now.astimezone(M.NY).strftime('%Y%m%d') if test else None)
    if not day:
        C.log('outside the New York session: nothing to do'); return 0
    if LOCK.exists() and time.time() - LOCK.stat().st_mtime < M.LOCK_FRESH:
        C.log('already running'); return 0
    iso = f'{day[:4]}-{day[4:6]}-{day[6:]}'
    day_file = OUT / ROOT / (f'{iso}_test.jsonl' if test else f'{iso}.jsonl')
    day_file.parent.mkdir(parents=True, exist_ok=True)
    LOCK.write_text(str(os.getpid()))
    ib, up = C.IB(), None
    try:
        try:
            ib.connect('127.0.0.1', int(os.environ.get('IB_PORT', 4002)), clientId=MKT['client'], timeout=20)
        except Exception as e:
            C.log('Gateway not reachable:', e); return 2
        ib.sleep(SETTLE)                 # a 15-minute round may be mid-batch with 90 lines: let that batch end, its next one sees the heartbeat and takes 60
        ib.RequestTimeout = C.LOOKUP_LIMIT
        ib.reqMarketDataType(3)
        fut = ch = None
        for f in C.futures_for(ib, ROOT, ROOT, 'CME', None):
            ch = M.pick_class(ib.reqSecDefOptParams(ROOT, 'CME', 'FUT', f.conId), day, ROOT)
            if ch:
                fut = f; break
        if not ch:
            C.log(f'no {ROOT} option expires today'); return 3
        C.log(f'{ch.tradingClass} expiring {day} on {fut.localSymbol}')
        ft = ib.reqMktData(fut, '', False, False)
        live, bad, strikes, done, saved = {}, set(), [], 0, 0

        def on_tick(ts):
            for t in ts:
                e = live.get(t.contract.conId)
                if e:
                    e['flow'].update(t.volume, t.last, t.bid, t.ask)
        ib.pendingTickersEvent += on_tick
        while (done < test) if test else M.session(datetime.now(timezone.utc)) == day:
            if not ib.isConnected():
                C.log('Gateway connection lost'); return 2
            LOCK.touch()
            px = next((float(x) for x in (ft.last, (ft.bid + ft.ask) / 2, ft.close) if M.ok(x) and x > 0), None)
            want = M.window([k for k in ch.strikes if k not in bad and not (MKT['step'] and k % MKT['step'])], px, strikes, MKT['n'])
            if want != strikes:
                for cid in [c for c, e in live.items() if e['k'] not in want]:      # let go first, so the total never passes 35
                    ib.cancelMktData(live.pop(cid)['c'])
                held = {e['k'] for e in live.values()}
                new = [FuturesOption(ROOT, day, k, cp, exchange='CME', tradingClass=ch.tradingClass, multiplier=ch.multiplier, currency='USD')
                       for k in want if k not in held for cp in ('C', 'P')]
                got = ib.qualifyContracts(*new) if new else []
                bad |= {c.strike for c in new if not c.conId}
                for c in got:
                    live[c.conId] = {'c': c, 'k': c.strike, 't': ib.reqMktData(c, '100,101,106', False, False), 'flow': M.Flow()}
                strikes = want
            ib.sleep(60 - time.time() % 60)
            done += 1
            rows = []
            for e in live.values():
                c, t, b = e['c'], e['t'], e['flow'].take()
                g = t.modelGreeks or t.lastGreeks
                rows.append([C.occ(ROOT, day, c.right[0], c.strike), C.num(t.bid), C.num(t.ask), C.num(t.last), C.num(t.volume),
                             C.num(t.callOpenInterest if c.right[0] == 'C' else t.putOpenInterest), round(C.num(g.impliedVol if g else None), 5),
                             round(C.num(g.gamma if g else None), 8), *b])
            fpx = next((float(x) for x in (ft.last, ft.close) if M.ok(x) and x > 0), None)
            if fpx and any(r[1] or r[2] or r[4] for r in rows):
                saved += 1
                with day_file.open('a') as fh:
                    fh.write(json.dumps({'t': datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z'), 'spot': fpx,
                                         'rows': rows}, separators=(',', ':')) + '\n')
            if test or done % 15 == 0:
                C.log(f'{done} min, {saved} saved, {len(rows)} contracts, {fut.localSymbol} {fpx}, traded this minute {sum(sum(r[8:]) for r in rows):.0f}')
            if not test and not (up and up.is_alive()):      # every minute, off the quote loop: a slow upload must not hold up the next minute
                up = threading.Thread(target=write_day, args=(day_file, iso, True), daemon=True); up.start()
        return 0 if saved else 3
    finally:
        ib.disconnect()
        LOCK.unlink(missing_ok=True)
        if not test:
            if up:
                up.join(60)                  # an older upload must not land after the last one
            write_day(day_file, iso)


if __name__ == '__main__':
    sys.exit(main())
