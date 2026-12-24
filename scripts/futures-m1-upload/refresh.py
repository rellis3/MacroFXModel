#!/usr/bin/env python3
"""Daily refresh of the futures 1-minute bars the OI Replay "Futures" candles read (R2 fut_m1/, js/futM1.js).

Owner, 2026-12-22: the bars on the server stopped at 7 Dec, because upload.py had only ever been run by hand. This is
the whole refresh in one job, for Task Scheduler task "MacroFX futures bars" (run_refresh.bat):

  1. NinjaTrader bridge up?  No -> read NT8's stored files instead (nt8_bridge/nt8_files.py, 2026-12-24): whatever it had
     downloaded when it was last open. This job never starts NT8.
  2. nt8_backfill.py for this year: makes the file of any contract that has started trading since the last run.
  3. Pull the live contracts forward, one week at a time (DATA_SPEC #24: longer requests come back short), from the week
     of each file's last bar to today. A week is replaced only when the new pull holds more bars than the file had.
  4. nt8_stitch.py: the continuous files (it drops NT8's merged-contract days itself).
  4b. nt8_holefill.py: short days of the last two weeks are asked for again, from ticks if the minutes are missing.
  5. upload.py: months whose bytes changed go to R2 (unchanged months are skipped by MD5; first R2 failure stops).

    python scripts/futures-m1-upload/refresh.py --dry-run             # what would be pulled; no NT8 call, no write
    railway run python scripts/futures-m1-upload/refresh.py           # the real thing (R2 credentials for step 5)
    railway run python scripts/futures-m1-upload/refresh.py --roots NQ,GC,ES

Read-only on NinjaTrader. Writes analysis/output/nt8/ (gitignored) and R2 fut_m1/. The last line is the verdict the
laptop job report reads (scripts/laptop_jobs/report_jobs.py).
"""
import argparse, datetime as dt, subprocess, sys, time
from pathlib import Path

import pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)   # CLAUDE.md: the recorder comes first; children inherit
except Exception:
    pass

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / 'nt8_bridge'))
import nt8_backfill as nb  # noqa: E402
import nt8_files  # noqa: E402

CONTRACTS = REPO / 'analysis/output/nt8/contracts'
CONT = REPO / 'analysis/output/nt8/continuous'
LIVE_BACK_DAYS = 35      # a contract is "live" until 35 days into its delivery month (backfill's POST_DAYS is 28)
PY = sys.executable


def log(msg):
    print(dt.datetime.now().strftime('%H:%M:%S'), msg, flush=True)


def nt8_up():
    try:
        nb.call({'op': 'get_quote', 'instrument': 'NQ 03-27'}, timeout_ms=5000)   # any reply means the bridge is up
        return True
    except Exception:
        return False


def live_contracts(root, today):
    """[(path, 'ROOT MM-YY', window start)] for the contracts of `root` that can still be printing."""
    out = []
    for f in sorted((CONTRACTS / root).glob(f'{root}_*.parquet')):
        mm, yy = f.stem.split('_')[1].split('-')
        first = dt.date(2000 + int(yy), int(mm), 1)
        start = first - dt.timedelta(days=nb.pre_days(root, int(mm)))
        if start <= today and first >= today - dt.timedelta(days=LIVE_BACK_DAYS):
            out.append((f, f'{root} {mm}-{yy}', start))
    return out


def weeks_to_pull(last_day, start, today):
    """Sunday-to-Sunday weeks from the week of the last bar (or the contract's start) to today."""
    d = last_day or start
    sun = d - dt.timedelta(days=(d.weekday() + 1) % 7)
    out = []
    while sun <= today:
        out.append((sun, sun + dt.timedelta(days=7)))
        sun += dt.timedelta(days=7)
    return out


def pull_forward(f, name, start, today, dry, pull=nb.pull):
    df = pd.read_parquet(f)
    df['timestamp'] = pd.to_datetime(df['timestamp'], utc=True)
    last_day = df.timestamp.max().date() if len(df) else None
    weeks = weeks_to_pull(last_day, start, today)
    if dry:
        log(f'  {name}: last bar {last_day}, would pull {len(weeks)} week(s) from {weeks[0][0]}')
        return 0
    added = 0
    for sun, nxt in weeks:
        lo, hi = pd.Timestamp(sun, tz='UTC'), pd.Timestamp(nxt, tz='UTC')
        have = int(((df.timestamp >= lo) & (df.timestamp < hi)).sum())
        new = None
        for _ in range(3):
            try:
                new = pull(name, sun, nxt); break
            except Exception as ex:                                  # noqa: BLE001
                if 'unknown instrument' in str(ex):
                    break
                time.sleep(5)
        if new is None or not len(new):
            continue
        new['timestamp'] = pd.to_datetime(new['timestamp'], utc=True)
        new = new[(new.timestamp >= lo) & (new.timestamp < hi)]
        if len(new) > have:
            df = pd.concat([df[(df.timestamp < lo) | (df.timestamp >= hi)], new])
            added += len(new) - have
    if added:
        df = df.drop_duplicates('timestamp').sort_values('timestamp').reset_index(drop=True)
        df.to_parquet(f, index=False)
    log(f'  {name}: +{added:,} bars')
    return added


def run(cmd):
    log('$ ' + ' '.join(str(c) for c in cmd[1:]))
    return subprocess.run(cmd, cwd=REPO).returncode


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--roots', default='', help='comma list; default every root that has a continuous file')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--files', action='store_true', help="read NT8's stored files even if it is open")
    a = ap.parse_args()
    roots = [r.strip().upper() for r in a.roots.split(',') if r.strip()] or \
        sorted(p.name.split('_1m_unadj')[0] for p in CONT.glob('*_1m_unadj.parquet'))
    roots = [r for r in roots if r in nb.ROOTS]
    today = dt.date.today()

    if a.dry_run:
        for root in roots:
            for f, name, start in live_contracts(root, today):
                pull_forward(f, name, start, today, True)
        print('VERDICT DRY RUN: nothing pulled, nothing written'); return 0

    live = nt8_up() and not a.files
    nb.keep_awake()
    if live:
        rc = run([PY, 'nt8_bridge/nt8_backfill.py', '--roots', *roots, '--from-year', str(today.year)])
        if rc:
            log(f'backfill exit {rc} (carrying on: the live contracts are pulled below)')
    else:
        log("NinjaTrader is not answering: reading its stored files")
    pull = nb.pull if live else nt8_files.pull
    added, touched = 0, []
    for root in roots:
        nb.keep_awake()
        n = sum(pull_forward(f, name, start, today, False, pull) for f, name, start in live_contracts(root, today))
        added += n
        if n:
            touched.append(root)
    if not touched:
        if not live and today.weekday() in (1, 2, 3, 4):
            print('VERDICT NOT OK NinjaTrader is closed and its stored files hold no new bars: open it to download'); return 2
        print('VERDICT OK no new bars since the last run (weekend or holiday?)'); return 0

    rc = run([PY, 'nt8_bridge/nt8_stitch.py', *touched])
    if rc:
        print(f'VERDICT NOT OK stitch exit {rc}: {added:,} new bars pulled but the continuous files are not rebuilt'); return 1
    rc = run([PY, 'nt8_bridge/nt8_holefill.py', '--since', str(today - dt.timedelta(days=14)), '--roots', *touched, *([] if live else ['--files'])])
    if rc:
        log(f'holefill exit {rc} (carrying on: the bars pulled above are uploaded)')
    rc = run([PY, 'scripts/futures-m1-upload/upload.py', '--roots', ','.join(touched)])
    if rc:
        print(f'VERDICT NOT OK upload exit {rc}: {added:,} new bars are on the laptop but not on the server'); return 1
    last = {}
    for r in touched[:4]:
        try:
            last[r] = str(pd.read_parquet(CONT / f'{r}_1m_unadj.parquet', columns=['timestamp']).timestamp.max())[:16]
        except Exception:                                            # noqa: BLE001
            pass
    print(f'VERDICT OK {"" if live else "(NT8 closed, from its stored files) "}+{added:,} bars, {len(touched)} roots uploaded; last bar ' + ', '.join(f'{k} {v}' for k, v in last.items()))
    return 0


if __name__ == '__main__':
    sys.exit(main())
