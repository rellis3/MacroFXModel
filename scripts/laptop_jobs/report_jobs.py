"""The laptop's job report (core brain, layer 0; 2026-12-12).

WHY: the server only ever saw the STORES the laptop jobs write, judged by their write time, and one session behind still counted
as fresh. A job that failed (IB Gateway logged out, 8-10 Dec: the index option chains failed three days running and still showed
"fresh"), never ran (the laptop asleep) or finished with its own NOT OK verdict was invisible. This script is the laptop's side of
the fix: every 15 minutes (scheduled task "MacroFX job report", hidden via scripts/run_hidden.vbs) it reads Windows Task Scheduler
for every MacroFX / Helix job (last run, exit code, next run, triggers), the verdict lines the jobs write in their own logs, and
whether IB Gateway answers on port 4002, and posts one snapshot to KV laptop_jobs_v1. The server's core dataset laptop-jobs
(js/core/laptopJobs.js, /api/core/laptop-jobs) judges it; a snapshot that stops arriving is itself the alarm (laptop off or asleep).

Read only on the laptop: it starts nothing, stops nothing and changes no job. Run by hand:  python scripts/laptop_jobs/report_jobs.py --print
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import socket
import subprocess
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, REPO)
BASE = 'https://macrofxmodel-production.up.railway.app'
KEY = 'laptop_jobs_v1'
VERSION = 'laptop-jobs-1'
# a job is ours when its action runs from the repo, the scheduler copy or the Helix runtime copy
OURS = re.compile(r'MacroFXModel|macrofx_sched|JarvisBroadcast', re.I)

PS = r"""
$ErrorActionPreference = 'SilentlyContinue'
$out = foreach ($t in Get-ScheduledTask) {
  $act = ($t.Actions | ForEach-Object { "$($_.Execute) $($_.Arguments)" }) -join ' ; '
  $i = $t | Get-ScheduledTaskInfo
  $trig = foreach ($g in $t.Triggers) { [pscustomobject]@{ type = $g.CimClass.CimClassName; enabled = $g.Enabled; start = $g.StartBoundary;
    rep = $g.Repetition.Interval; repFor = $g.Repetition.Duration; days = $g.DaysInterval; weeks = $g.WeeksInterval; dow = $g.DaysOfWeek } }
  [pscustomobject]@{ name = $t.TaskName; path = $t.TaskPath; state = [string]$t.State; enabled = $t.Settings.Enabled; action = $act;
    last = if ($i.LastRunTime -and $i.LastRunTime.Year -gt 2000) { $i.LastRunTime.ToUniversalTime().ToString('o') } else { $null };
    next = if ($i.NextRunTime -and $i.NextRunTime.Year -gt 2000) { $i.NextRunTime.ToUniversalTime().ToString('o') } else { $null };
    result = $i.LastTaskResult; missed = $i.NumberOfMissedRuns; triggers = @($trig) }
}
$out | ConvertTo-Json -Depth 5 -Compress
"""

# verdict lines the jobs write in their own logs (the newest log of the job's last-run day); name -> (log path pattern, regex, ok test)
VERDICTS = {
    'MacroFX futures bars': ('scripts/futures-m1-upload/logs/refresh_{d}.log', re.compile(r'VERDICT\s+(.+)'), lambda m: m.group(1).strip().startswith('OK')),
    'Download OI data': ('oi_recon/logs/daily_{d}.log', re.compile(r'VERDICT\s+(.+)'), lambda m: m.group(1).strip().startswith('OK')),
    'Downlaod 2nd oi data package': ('oi_recon/logs/secondary_{d}.log', re.compile(r'VERDICT\s+(.+)'), lambda m: m.group(1).strip().startswith('OK')),
    'MacroFX CB expectations 0730': ('scripts/rates_line/logs/cb_expectations_{d}.log', re.compile(r'(basis exit \d+, skew exit \d+, index chains exit \d+)'),
                                     lambda m: all(x == '0' for x in re.findall(r'exit (\d+)', m.group(1)))),
    'MacroFX CB expectations 1730': ('scripts/rates_line/logs/cb_expectations_{d}.log', re.compile(r'(basis exit \d+, skew exit \d+, index chains exit \d+)'),
                                     lambda m: all(x == '0' for x in re.findall(r'exit (\d+)', m.group(1)))),
}


def _iso_dur_h(s):
    """'PT30M' / 'P1D' / 'PT1H30M' -> hours (None when absent)."""
    if not s:
        return None
    m = re.fullmatch(r'P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?', s)
    if not m:
        return None
    d, h, mi, se = (int(x or 0) for x in m.groups())
    return d * 24 + h + mi / 60 + se / 3600


def expected_gap_h(triggers):
    """The longest normal gap between two runs, in hours, from the task's triggers (None: not on a schedule)."""
    gaps = []
    for g in triggers or []:
        if g.get('enabled') is False:
            continue
        typ = g.get('type') or ''
        rep, rep_for = _iso_dur_h(g.get('rep')), _iso_dur_h(g.get('repFor'))
        if 'Daily' in typ:
            base = 24 * (g.get('days') or 1)
        elif 'Weekly' in typ:
            bits = [i for i in range(7) if (g.get('dow') or 0) >> i & 1]
            if len(bits) > 1:
                base = 24 * max(((bits[(k + 1) % len(bits)] - b) % 7 or 7) for k, b in enumerate(bits)) * (g.get('weeks') or 1)
            else:
                base = 168 * (g.get('weeks') or 1)
        elif 'Time' in typ:
            base = None   # once, unless it repeats
        else:
            continue      # logon / boot / event triggers: no clock
        if rep and (not rep_for or (base and rep_for >= base)):
            gaps.append(rep)            # repeats all day
        elif base:
            gaps.append(base)           # repeats inside a window, or not at all: the daily / weekly cycle is the gap
        elif rep and rep_for:
            continue                    # a one-off window
    return min(gaps) if gaps else None


def prev_slot(triggers, now=None):
    """The latest scheduled start at or before now (UTC ISO), from daily / weekly triggers that do not repeat within the day.
    None when the task repeats, runs once, or has no clock trigger: the gap rule judges those."""
    now = now or dt.datetime.now(dt.timezone.utc)
    best = None
    for g in triggers or []:
        if g.get('enabled') is False or not g.get('start'):
            continue
        typ = g.get('type') or ''
        if g.get('rep') or not ('Daily' in typ or 'Weekly' in typ):
            if 'Daily' in typ or 'Weekly' in typ or 'Time' in typ:
                return None          # a repeating clock: leave it to the gap rule
            continue
        try:
            st = dt.datetime.fromisoformat(g['start'])
        except ValueError:
            continue
        naive = st.tzinfo is None     # no offset: the laptop's local wall clock, whatever its offset that day (BST / GMT)
        if naive:
            st = st.astimezone()
        loc = now.astimezone() if naive else now.astimezone(st.tzinfo)
        for k in range(15):
            d = (loc - dt.timedelta(days=k)).date()
            c = dt.datetime.combine(d, st.time()).astimezone() if naive else dt.datetime.combine(d, st.timetz())
            if c > loc or c < st:
                continue
            if 'Daily' in typ:
                if (d - st.date()).days % (g.get('days') or 1):
                    continue
            else:
                if not ((g.get('dow') or 0) >> ((d.weekday() + 1) % 7) & 1):   # bit 0 = Sunday
                    continue
            cu = c.astimezone(dt.timezone.utc)
            best = cu if best is None or cu > best else best
            break
    return best.isoformat(timespec='seconds').replace('+00:00', 'Z') if best else None


def read_verdict(name, last_iso):
    spec = VERDICTS.get(name)
    if not spec or not last_iso:
        return None
    pat, rx, ok = spec
    day = dt.datetime.fromisoformat(last_iso.replace('Z', '+00:00')).astimezone().strftime('%Y-%m-%d')
    path = os.path.join(REPO, pat.format(d=day))
    try:
        with open(path, encoding='utf-8', errors='replace') as f:
            hits = [m for m in (rx.search(line) for line in f) if m]
    except OSError:
        return {'ok': None, 'text': f'no log {os.path.basename(path)}'}
    if not hits:
        return {'ok': None, 'text': f'no verdict line in {os.path.basename(path)}'}
    m = hits[-1]
    return {'ok': bool(ok(m)), 'text': m.group(1).strip()[:160]}


def port_open(port, host='127.0.0.1', timeout=2.0):
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


def gateway_running():
    try:
        out = subprocess.run(['tasklist', '/FI', 'IMAGENAME eq ibgateway.exe', '/NH'], capture_output=True, text=True, timeout=20).stdout
        return 'ibgateway.exe' in out.lower()
    except Exception:   # noqa: BLE001
        return None


def snapshot():
    raw = subprocess.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', PS], capture_output=True, text=True, timeout=120).stdout.strip()
    tasks = json.loads(raw) if raw else []
    if isinstance(tasks, dict):
        tasks = [tasks]
    jobs = []
    for t in tasks:
        if not OURS.search(t.get('action') or ''):
            continue
        trig = t.get('triggers') or []
        if isinstance(trig, dict):
            trig = [trig]
        jobs.append({'name': t['name'], 'state': t.get('state'), 'enabled': t.get('enabled'), 'last': t.get('last'), 'next': t.get('next'),
                     'result': t.get('result'), 'missed': t.get('missed'), 'gapH': expected_gap_h(trig), 'prevSlot': prev_slot(trig),
                     'action': re.sub(r'C:\\Users\\[^\\]+\\', '~\\\\', (t.get('action') or ''))[:200],
                     'verdict': read_verdict(t['name'], t.get('last'))})
    jobs.sort(key=lambda j: j['name'].lower())
    return {'version': VERSION, 'at': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z'),
            'host': socket.gethostname(), 'ibGateway': {'port4002': port_open(4002), 'process': gateway_running()}, 'jobs': jobs}


def main():
    snap = snapshot()
    if '--print' in sys.argv:
        print(json.dumps(snap, indent=1))
        return 0
    from pylego.kv import KvClient
    KvClient(BASE, timeout=30).put_json(KEY, snap)
    print(f"{snap['at']} posted {len(snap['jobs'])} jobs; IB Gateway port 4002 {'open' if snap['ibGateway']['port4002'] else 'CLOSED'}")
    return 0


if __name__ == '__main__':
    sys.exit(main())
