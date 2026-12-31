"""THE one command. Capture -> smile -> build -> log -> compare -> verdict.

  python run_daily.py                 capture + build + compare, writes NO KV
  python run_daily.py --write         publish (target decided by the OI modal toggle)
  python run_daily.py --write --live  force the REAL key oi_store, ignoring the toggle
  python run_daily.py --skip-sweep    reuse today's captures, just rebuild + compare
  python run_daily.py --write --no-chain    four views only, skip the IV smile

CAPTURE IS TWO PHASES. Phase 1 pulls the four matrix views for every product;
phase 2 then revisits each product, selects the expiry the walls sit on, and
captures that expiry's per-strike chain (-> charm/vanna/skew). They are separate
sweeps rather than interleaved because selecting an expiry scopes the whole tool
and only a fresh session clears it - see run_sweep.py --chain.

Runs the stages that were separate commands, and ends with one verdict a human
(or a scheduler) can act on without reading the scrollback:

    capture   44/44 tables
    ingest    11/11 entries complete
    freshness vs 2026-08-02: 9/11 product(s) moved, 2/11 identical
    expect    284 level(s) logged for 2026-08-03
    compare   41/44 agree with your pastes
    VERDICT   OK

EXIT CODE IS THE POINT. Non-zero if any stage falls short, because a scheduled
job can only alert on what the process reports, and "captured 3 of 44 but exited
0" is how a broken nightly goes unnoticed for a week. Every stage below already
signals honestly; this only aggregates them.

FRESHNESS IS ADVISORY, DELIBERATELY (see freshness_check.py). Shape checks alone
(right columns, non-zero OI) can pass on a stale/cached QuikStrike session that is
quietly re-serving an old settlement — this stage compares tonight's capture
against the last one on disk to catch exactly that, same night. It never joins
`failed`: it can only see whatever capture happens to still be on THIS machine, so
it has no notion of weekends/holidays and would false-positive every Saturday if
it were fatal. The durable, weekend-aware version of this same check lives
server-side (js/oiRawArchive.js `oiFreshnessStreak`) and alerts through the same
Telegram channel this script's own heartbeat uses — that is the one with real
teeth; this stage exists only so tonight's own log shows the same signal
immediately, not several days later. Do not promote it to `failed` without also
teaching it the trading calendar.

WHERE IT PUBLISHES IS NOT DECIDED HERE. `ingest.mjs` asks the server for the
`oi_auto_target` setting (the toggle in the OI modal), so the feed can be handed
back to manual pasting from a phone without editing the scheduled task on a
machine nobody is sitting at. --live forces the real key for a one-off run.

COMPARE IS ADVISORY WHEN THERE ARE NO FRESH PASTES. It measures the automation
against manually pasted data; if nobody has pasted for days, divergence is the
expected result of comparing today's book with a stale one, not a fault. Left
fatal, an unattended fortnight would report FAILED every single night and the
exit code would stop distinguishing a broken scrape from an idle human.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import urllib.request
from datetime import date, datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
PY = sys.executable
SWEEP_DIR = HERE / 'out' / date.today().isoformat() / 'quikstrike'
BASE = 'https://macrofxmodel-production.up.railway.app'

# How stale the manual pastes may be before `compare` stops being treated as a
# failure. Two days covers a weekend; beyond that nobody is pasting and the
# comparison is measuring the gap between a live book and an abandoned one.
STALE_PASTE_DAYS = 2

# Appended once per run so a fortnight of unattended nights can be read back in
# one go, including the nights that never got as far as writing a log file.
JOURNAL = HERE / 'logs' / 'run_journal.jsonl'


def run(cmd, label):
    """Run a stage, stream nothing, return (rc, output). Each stage already
    prints its own detail to its own log; here we only need the verdict."""
    print(f'  [{label}] running...', flush=True)
    # text=True alone decodes with the console codepage (cp1252 here) while node
    # emits UTF-8, so the '·' in "11 complete · 0 skipped" arrived as 'Â·' and was
    # written that way into the run journal - the file meant to be read after a
    # fortnight away. errors='replace' keeps a stray byte from killing the run.
    r = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True,
                       encoding='utf-8', errors='replace')
    out = (r.stdout or '') + (r.stderr or '')
    return r.returncode, out


def ascii_only(s):
    """Windows consoles here are cp1252 and cannot render the separators node
    prints ('·', '→'), so a summary line quoted verbatim comes out as mojibake in
    both the console and the run journal. Fold to ASCII rather than fight the
    codepage - this tool's own output has been ASCII since the first crash."""
    return (str(s).replace('·', '-').replace('→', '->')
            .replace('—', '-').replace('–', '-')
            .encode('ascii', 'replace').decode('ascii'))


def grab(out, *needles):
    """Pull the summary line a stage prints, so the verdict quotes the stage
    rather than re-deriving (and possibly disagreeing with) it."""
    for line in out.splitlines():
        if all(n in line for n in needles):
            return ascii_only(line.strip())
    return None


def paste_age_days():
    """Days since the most recent MANUAL paste in oi_store.

    Decides whether `compare` is a real check or a formality. Returns None when
    the answer cannot be established - and the caller then keeps compare fatal,
    because "I could not tell" must not be the reason a genuine failure is
    downgraded to a warning.
    """
    try:
        with urllib.request.urlopen(f'{BASE}/api/core/raw?key=oi_store&who=oi-recon-daily', timeout=30) as r:
            store = (json.load(r) or {}).get('data') or {}
    except Exception:
        return None
    newest = None
    for inst in store.values():
        if not isinstance(inst, dict):
            continue
        # savedAt is written by the modal as a locale string ("02/08/2026, 13:37:53"),
        # so parse dd/mm/yyyy explicitly rather than trusting a generic parser to
        # guess - on a US-format read 03/08 would come back as 8 March.
        m = re.match(r'(\d{2})/(\d{2})/(\d{4})', str(inst.get('savedAt') or ''))
        if not m:
            continue
        try:
            d = date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
        except ValueError:
            continue
        if newest is None or d > newest:
            newest = d
    return None if newest is None else (date.today() - newest).days


def journal(entry):
    """Append one line per run. Survives the log file being rotated or a run dying
    before it printed anything useful, so 'which nights actually ran' is answerable
    from a single file rather than by collating fourteen logs."""
    try:
        JOURNAL.parent.mkdir(parents=True, exist_ok=True)
        with JOURNAL.open('a', encoding='utf-8') as f:
            f.write(json.dumps(entry) + '\n')
    except OSError:
        pass          # never let bookkeeping fail the run


def _verdict(stages, key, age, failed, a) -> None:
    """Print the verdict, journal the run, and exit with a code the scheduler reads.

    Its own function because the as-of gate can end the run early (refusing to
    publish a stale book), and an early exit that printed a DIFFERENT summary — or
    none — would be the one night the log cannot explain itself. run_daily.bat greps
    these exact lines into the Telegram heartbeat, so there is only one place they
    are allowed to be produced.
    """
    print(f'\n=== VERDICT ===\n')
    for k, v in stages.items():
        print(f'  {k:<9} {v}')
    print(f'\n  target    {key}{"" if a.write else "  (DRY RUN - nothing published)"}')
    if age is not None:
        print(f'  pastes    newest manual paste is {age}d old'
              + (f'  -> compare is advisory' if age > STALE_PASTE_DAYS else ''))

    ok = not failed
    journal({
        'ts': datetime.now(timezone.utc).isoformat(timespec='seconds'),
        'day': date.today().isoformat(), 'ok': ok, 'target': key,
        'pasteAgeDays': age, 'failed': failed, 'stages': stages,
    })

    if failed:
        print(f'\n  VERDICT   NOT OK - {", ".join(failed)} fell short')
        print(f'  Detail is in {SWEEP_DIR}\\sweep_*.log')
        sys.exit(1)
    print('\n  VERDICT   OK')


def main() -> None:
    ap = argparse.ArgumentParser(description='Daily OI: capture, build, compare.')
    ap.add_argument('--write', action='store_true', help='publish to KV')
    ap.add_argument('--live', action='store_true',
                    help='force oi_store, overriding the oi_auto_target toggle (one-off runs)')
    ap.add_argument('--skip-sweep', action='store_true', help='reuse today\'s captures')
    ap.add_argument('--ingest-stale', action='store_true',
                    help='publish even when the capture is serving an old settlement '
                         '(the as-of gate normally refuses). Deliberate override only: '
                         'the bots read whatever this publishes.')
    # The per-strike IV smile (-> charm/vanna/skew) is ON, as a SECOND PHASE.
    #
    # The first attempt interleaved it per product and had to drop the session
    # after each one (the only way to clear a selected expiry). QuikStrike served
    # about five mints and then refused, taking the matrices with it:
    # 20/44 tables on 2026-08-19. Phase 2 now runs as its own sweep after every
    # four-view capture is done, so it costs ONE mint per night.
    #
    # Ordering matters beyond politeness: phase 1 must never see a scoped view,
    # because a single-expiry OI ladder still looks like a valid ladder and would
    # be written as the full book.
    ap.add_argument('--no-chain', action='store_true',
                    help='skip phase 2 (the per-strike IV smile / charm / vanna)')
    ap.add_argument('--headless', action='store_true', help='off-screen browser')
    ap.add_argument('--late', action='store_true',
                    help='a second pull later in the day (late_book.py): keeps the expectations '
                         'the morning run logged, because they are scored from the morning on')
    ap.add_argument('--dir', help="capture dir to use (default: today's)")
    a = ap.parse_args()

    global SWEEP_DIR
    if a.dir:
        SWEEP_DIR = Path(a.dir) if Path(a.dir).is_absolute() else HERE / a.dir

    print(f'\n=== DAILY OI - {date.today().isoformat()} ===\n')
    stages, failed = {}, []

    # 1. CAPTURE
    if a.skip_sweep:
        n = len(list(SWEEP_DIR.glob('*.tsv'))) if SWEEP_DIR.exists() else 0
        stages['capture'] = f'{n} table(s) reused from {SWEEP_DIR.name}'
        if not n:
            failed.append('capture')
    else:
        cmd = ([PY, 'run_sweep.py']
               + (['--headless'] if a.headless else [])
               + ([] if a.no_chain else ['--chain']))
        rc, out = run(cmd, 'capture')
        stages['capture'] = grab(out, 'tables captured') or 'no summary line'
        # The volume view alone may be missing, as in run_secondary.py: on a thin book (the Dow)
        # its grid can equal the open-interest change grid, and the scraper's duplicate guard
        # refuses it. More than two missing still means a view never switched.
        got = {k: (int(x), int(y)) for k, x, y in re.findall(r'(raw\w+) (\d+)/(\d+)', stages['capture'])}
        core_ok = all(k in got and got[k][0] == got[k][1] for k in ('rawIVTerm', 'rawOI', 'rawChg'))
        short = got['rawVol'][1] - got['rawVol'][0] if 'rawVol' in got else 99
        if rc and core_ok and 0 < short <= 2:
            stages['capture'] += f'  [{short} volume grid(s) missing on a thin product - accepted]'
        elif rc:
            failed.append('capture')

    # 1b. AS-OF — is this capture serving the session it claims to be?
    #
    # BEFORE INGEST, and fatal, unlike every other check here. The rest of the
    # pipeline diagnoses a bad night after the fact; this one has to stop a bad
    # night from reaching `oi_store`, because once a stale book is published the
    # bots trade it within minutes and the archive files it as a real observation.
    #
    # It refuses on the vendor's own evidence: the OI matrices' as-of date against
    # the settles view's, both read from the same session (asof_check.py explains
    # why that comparison needs no holiday calendar and a clock comparison would).
    # 2026-09-09 is the case it exists for — 44/44 captured, 11/11 ingested,
    # VERDICT OK, on a book two business days old, published live, traded on.
    rc, out = run([PY, 'asof_check.py', '--sweep', str(SWEEP_DIR)], 'asof')
    stages['asof'] = grab(out, 'book') or grab(out, 'NOT CHECKED') or 'no summary line'
    asof_stale = bool(rc)
    if asof_stale:
        failed.append('asof')

    # 2. INGEST - always runs, so a partial capture is still diagnosed.
    # No --key unless forced: ingest.mjs reads the oi_auto_target setting itself.
    #
    # ...EXCEPT on a stale book. Diagnosing after publishing is no use when
    # publishing IS the damage: the whole point of the as-of gate is that the
    # capture never becomes the bots' input. Skipping also leaves `savedAt`
    # standing still, which is what makes the OI-chain age gate the bot already has
    # start working correctly — it ages out and blocks instead of reading a fresh
    # save time over a dead book. The capture stays on disk, so a re-ingest after
    # the matrices publish is `run_daily.py --skip-sweep` (or --ingest-stale to
    # override this deliberately).
    if asof_stale and not a.ingest_stale:
        stages['ingest'] = ('SKIPPED - the capture is serving an old settlement; '
                            'refusing to publish it (--ingest-stale overrides)')
        key = '(nothing published)'
        stages['expect'] = 'skipped (ingest refused)'
        stages['compare'] = 'skipped (ingest refused)'
        _verdict(stages, key, None, failed, a)
        return
    cmd = ['node', 'ingest.mjs', '--dir', str(SWEEP_DIR)]
    if a.live:
        cmd += ['--key', 'oi_store']
    if a.write:
        cmd.append('--write')
    rc, out = run(cmd, 'ingest')
    stages['ingest'] = grab(out, 'complete', 'skipped') or 'no summary line'
    # Quote the key ingest actually chose rather than re-deriving it here; the
    # decision lives on the server and this must not print a second opinion.
    key_line = grab(out, 'target:') or ''
    key = (re.search(r'target:\s*(\S+)', key_line).group(1) if key_line else
           ('oi_store' if a.live else '(decided by oi_auto_target)'))
    if rc:
        failed.append('ingest')

    # 2b. FRESHNESS — same-night, advisory: does tonight's capture actually differ
    # from the last one on disk? capture/ingest both validate SHAPE (right columns,
    # non-zero OI) but never asked whether the CONTENT moved — a stale/cached
    # QuikStrike session can pass both while quietly re-serving an old settlement.
    # Never contributes to `failed` (see freshness_check.py's docstring for why the
    # weekend-aware judgement call belongs to the server-side detector instead);
    # this is purely so tonight's own log shows the same signal immediately.
    rc, out = run([PY, 'freshness_check.py', '--sweep', str(SWEEP_DIR)], 'freshness')
    stages['freshness'] = grab(out, 'identical') or grab(out, 'skipping') or 'no summary line'

    # 3. LOG EXPECTATIONS - what every level CLAIMED today, against the key just
    # written. This is the forward record; miss a night and that day is gone for
    # good, because CME serves no history and the spot it was judged against is
    # only true once. Runs only on a --write run: logging claims for entries that
    # were never published would build a record of a store that does not exist.
    if a.late:
        stages['expect'] = "skipped (--late: the morning run's stand)"
    elif a.write and 'ingest' not in failed:
        lcmd = ['node', 'log_expectations.mjs', '--write']
        if key.startswith('oi_'):
            lcmd += ['--key', key]
        rc, out = run(lcmd, 'expect')
        stages['expect'] = grab(out, 'level(s) across') or 'no summary line'
        if rc:
            failed.append('expect')
    else:
        stages['expect'] = 'skipped (no --write)' if not a.write else 'skipped (ingest fell short)'

    # 4. COMPARE against the manual pastes in oi_store. Advisory once those pastes
    # are stale - see the module docstring.
    age = paste_age_days()
    rc, out = run(['node', 'compare_matrix.mjs', '--sweep', str(SWEEP_DIR)], 'compare')
    stages['compare'] = grab(out, 'agree') or 'no summary line'
    if rc:
        if age is not None and age > STALE_PASTE_DAYS:
            stages['compare'] += f'  (ADVISORY - newest manual paste is {age}d old)'
        else:
            failed.append('compare')

    _verdict(stages, key, age, failed, a)


if __name__ == '__main__':
    main()
