"""A SECOND LOOK for yesterday's open interest, later in the morning.

On 31 Dec 2026 the exchange's site was still showing the 29 Dec book at 06:25, 07:00 and 07:09
for every market, and nothing went back for the 30 Dec one, so the Options tab stood a day further
behind than it needed to (owner: "why is the book 2 days old?"). Every other December morning had it.

This is started by scripts/ibkr-fop-capture/run_capture.bat every 15 minutes and nearly always
does nothing: it leaves at once when this morning's book is already the last trading day's.
Otherwise it opens ONE market's change matrix and reads the date in its heading. Only when that
date is newer does it run the full pull (run_daily.bat --late, then run_secondary.bat).

--late leaves the day's logged expectations as the morning run wrote them: they are a forward
record, and a level written at 11:00 must not be scored on a move made at 09:00.

  python late_book.py            decide, probe, pull
  python late_book.py --plan     print the decision, open nothing
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROBE, PROBE_SUB = 'NAS100_USD', 'quikstrike_probe'
MAX_TRIES, GAP_MIN = 4, 90
SHUT = {(12, 25), (1, 1)}            # other holidays only cost a few probes that find nothing


def last_trading_day(today: date) -> date:
    d = today - timedelta(days=1)
    while d.weekday() >= 5 or (d.month, d.day) in SHUT:
        d -= timedelta(days=1)
    return d


def oldest_book(asof: dict) -> date | None:
    ds = sorted(v for v in (asof.get('asOf') or {}).values() if v)
    return date.fromisoformat(ds[0]) if ds else None


def decide(now: datetime, held: date | None, state: dict) -> tuple[bool, str]:
    """(look?, why). `now` is London wall time (this laptop's clock)."""
    if now.weekday() >= 5:
        return False, 'weekend'
    m = now.hour * 60 + now.minute
    if not (8 * 60 + 15 <= m <= 20 * 60):      # clear of the morning pulls and of both broadcasts
        return False, 'outside 08:15 to 20:00'
    if held is None:
        return False, "no morning pull on disk: that is run_daily's own fault to report"
    want = last_trading_day(now.date())
    if held >= want:
        return False, f'the {held} book is the newest there is'
    if state.get('tries', 0) >= MAX_TRIES:
        return False, f'{MAX_TRIES} looks already today'
    last = state.get('last')
    if last and (now - datetime.fromisoformat(last)).total_seconds() < GAP_MIN * 60:
        return False, f'last look under {GAP_MIN} minutes ago'
    return True, f'holding {held}, want {want}'


def read(p: Path) -> dict:
    try:
        return json.loads(p.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {}


def main() -> None:
    now, day = datetime.now(), HERE / 'out' / date.today().isoformat()
    sf = HERE / 'logs' / f'late_book_{date.today().isoformat()}.json'
    held, state = oldest_book(read(day / 'quikstrike' / 'asof.json')), read(sf)
    go, why = decide(now, held, state)
    if '--plan' in sys.argv or not go:
        print(f'{now:%H:%M} {"look" if go else "nothing to do"}: {why}')
        return
    if (HERE / '.chrome-profile' / 'SingletonLock').exists():
        print(f'{now:%H:%M} another pull has the browser: next time')
        return
    sf.parent.mkdir(exist_ok=True)
    sf.write_text(json.dumps({'tries': state.get('tries', 0) + 1, 'last': now.isoformat(timespec='seconds')}), encoding='utf-8')
    print(f'{now:%H:%M} look: {why}', flush=True)
    subprocess.run([sys.executable, 'run_sweep.py', '--headless', '--products', PROBE, '--views', 'chg'], cwd=HERE,
                   env={**os.environ, 'OI_SWEEP_SUB': PROBE_SUB}, capture_output=True, timeout=600)
    # the probe file is merged day-long, so only this market's date counts
    there = (read(day / PROBE_SUB / 'asof.json').get('asOf') or {}).get(PROBE)
    print(f'  {PROBE}: the site shows {there or "no date"}', flush=True)
    if not there or date.fromisoformat(there) <= held:
        return
    for bat, args in (('run_daily.bat', ['--late']), ('run_secondary.bat', [])):
        rc = subprocess.run(['cmd', '/c', str(HERE / bat), *args], cwd=HERE).returncode
        print(f'  {bat} exit {rc}', flush=True)


if __name__ == '__main__':
    main()
