"""The pure half of the daily Jarvis broadcast job (record_broadcast.py): no browser, no network, no ffmpeg calls.

- concat_list():   Chrome's screencast frames (each with its wall-clock timestamp) -> an ffmpeg concat list that holds each frame for exactly as long as
                   it was on screen, cut to the broadcast's own start/end, so picture and sound line up.
- max_volume():    reads ffmpeg's volumedetect output; the job refuses to upload a silent video (the voice must be on the recording).
- voiced_problem(): every spoken line must have been voiced (a fallback browser voice is never in the recording).
- resolve_part():  which programme a run records, and the time-window guard (a late or missed run is skipped, never recorded under the wrong name).
- title_for() / description_for() / tags_for() / chapters_text() / srt_text(): the YouTube text. Unlisted, description only, never a forecast.
- loudnorm_*():    the two-pass loudness chain (-14 LUFS, -1 dBTP).  detect_problem(): freezedetect / blackdetect before upload.
- short_window():  the 45-60 s Short cut from the wide video.  desk_run_state(): is the 06:30 desk-run launcher still holding the browser profile.
- queue_*():       the upload retry queue.
Tested in test_broadcast_core.py and test_helix_extras.py.
"""
from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta, timezone

MAX_SHORT_SECONDS = 180          # YouTube treats a vertical video up to 3 minutes as a Short
SILENT_DB = -50.0                # a recording whose loudest moment is quieter than this has no voice on it


def concat_list(frames: list[tuple[str, float]], t_start: float, t_end: float, min_dur: float = 1 / 120) -> tuple[str, float]:
    """frames = [(filename, wall-clock seconds), ...] in any order. Returns (ffconcat text, seconds covered).

    Frames before t_start are dropped except the last one (it is what was on screen at t_start); frames after t_end are dropped.
    Each kept frame lasts until the next one (or t_end). Raises ValueError when nothing usable is left.
    """
    if not (t_end > t_start):
        raise ValueError('the broadcast end is not after its start')
    fr = sorted(((f, t) for f, t in frames if t is not None), key=lambda x: x[1])
    before = [x for x in fr if x[1] <= t_start]
    keep = ([before[-1]] if before else []) + [x for x in fr if t_start < x[1] < t_end]
    if not keep:
        raise ValueError('no screencast frames fell inside the broadcast')
    lines, total = ['ffconcat version 1.0'], 0.0
    for i, (f, t) in enumerate(keep):
        a = max(t, t_start)
        b = keep[i + 1][1] if i + 1 < len(keep) else t_end
        d = max(min_dur, b - a)
        lines.append(f"file '{f}'")
        lines.append(f'duration {d:.6f}')
        total += d
    lines.append(f"file '{keep[-1][0]}'")          # ffconcat needs the last file repeated for its duration to count
    return '\n'.join(lines) + '\n', total


def max_volume(volumedetect_stderr: str) -> float | None:
    """'[Parsed_volumedetect_0 ...] max_volume: -3.2 dB' -> -3.2. None when absent."""
    m = re.findall(r'max_volume:\s*(-?(?:inf|\d+(?:\.\d+)?))\s*dB', volumedetect_stderr or '')
    if not m:
        return None
    v = m[-1]
    return float('-inf') if v.endswith('inf') else float(v)


def is_silent(db: float | None) -> bool:
    return db is None or db < SILENT_DB


def voiced_problem(res: dict) -> str | None:
    """0.11: the page reports how many spoken lines there were and how many were voiced. Anything under 100% is refused (the drone alone passes the -50 dB check).
    None = fine. A page too old to report the counts (no 'lines') passes, so an un-deployed site never blocks the run."""
    n, v = res.get('lines'), res.get('voiced')
    if n is None or v is None:
        return None
    if n <= 0:
        return 'the broadcast spoke no lines at all'
    if v < n:
        miss = [x.get('text', '')[:70] for x in (res.get('script') or []) if not x.get('voiced')]
        return f"only {v} of {n} lines were voiced (first missing: \"{miss[0] if miss else '?'}\"): not uploading a video with silent lines"
    return None


def part_of_day(hour: int) -> str:
    """'morning' before noon, 'afternoon' before six, else 'evening' (the programme's own rule, js/terminal/broadcastCore.js partOfDay; the laptop clock is London)."""
    return 'morning' if hour < 12 else 'afternoon' if hour < 18 else 'evening'


# ── which programme, and the time-window guard (0.15) ──
PART_TITLES = {'morning': 'Morning Briefing', 'afternoon': 'Afternoon Briefing', 'evening': 'Evening Briefing', 'weekly': 'Week in Review', 'weekahead': 'Week Ahead', 'special': 'Release Special', 'short': 'Short', 'guide': 'Visual Guide'}
WINDOWS = {'morning': ((6, 45), (11, 30)), 'evening': ((18, 0), (23, 59)), 'weekly': ((7, 0), (23, 59)), 'weekahead': ((16, 0), (23, 59)), 'special': ((7, 0), (22, 30))}
# the weekly window is day-aware: Saturday 07:00-23:59 (WINDOWS) or Sunday 00:00-12:00 (a Saturday run that slipped overnight); the week ahead is Sundays only
WEEKLY_SUNDAY_UNTIL = (12, 0)
PAGE_PROGRAMME = {'morning': ('briefing', None), 'evening': ('briefing', 'evening'), 'afternoon': ('briefing', 'morning'), 'weekly': ('weekly', None), 'weekahead': ('weekahead', None), 'special': ('special', 'evening')}


def resolve_part(now: datetime, requested: str | None = None, force: bool = False) -> tuple[str | None, str | None]:
    """(part, None) to record, or (None, why) to skip. With no --part the clock decides (morning / evening); a 07:00 run that only starts at 13:05 is NOT recorded as an
    'afternoon briefing', and a missed 21:00 run that Task Scheduler fires the next morning carries --part evening and is skipped. --force records anyway."""
    part = requested or part_of_day(now.hour)
    if force:
        return part, None
    hm = (now.hour, now.minute)
    if part not in WINDOWS:
        return None, f'{now:%H:%M} is outside the morning and evening windows (a late run is not recorded as an {part} briefing): --part and --force record anyway'
    a, b = WINDOWS[part]
    if part == 'weekly':
        wd = now.weekday()
        if wd == 5 and a <= hm <= b or wd == 6 and hm <= WEEKLY_SUNDAY_UNTIL:
            return part, None
        return None, f'the week in review is recorded Saturday 07:00 to Sunday 12:00 (this run started {now:%a %H:%M}): --force records anyway'
    if part == 'weekahead' and now.weekday() != 6:
        return None, f'the week ahead is recorded on Sundays 16:00-23:59 (this run started {now:%a %H:%M}): --force records anyway'
    if not a <= hm <= b:
        return None, f'the {part} run started at {now:%H:%M}, outside its window {a[0]:02d}:{a[1]:02d}-{b[0]:02d}:{b[1]:02d} (a missed run is skipped, not recorded late): --force records anyway'
    return part, None


def week_to_friday(d: date) -> date:
    """The Friday the week in review covers: the Friday on or before d (a Saturday or Sunday recording reviews the Friday just gone)."""
    return d - timedelta(days=(d.weekday() - 4) % 7)


def week_ahead_span(d: date) -> tuple[date, date]:
    """The Monday-Friday the week ahead covers: the next Monday after d (d itself when d is a Monday)."""
    mon = d + timedelta(days=(7 - d.weekday()) % 7)
    return mon, mon + timedelta(days=4)


def span_text(a: date, b: date) -> str:
    """'30 Nov – 4 Dec'; the month on both ends always (the spec's form), so '28 Dec – 1 Jan' reads the same way."""
    return f"{a.day} {a.strftime('%b')} – {b.day} {b.strftime('%b')}"


def week_label(d: date, part: str) -> str | None:
    """'week to Fri 27 Nov' (weekly) or '30 Nov – 4 Dec' (weekahead); None for the other parts."""
    if part == 'weekly':
        f = week_to_friday(d)
        return f"week to {f.strftime('%a')} {f.day} {f.strftime('%b')}"
    if part == 'weekahead':
        return span_text(*week_ahead_span(d))
    return None


def title_for(d: date, part: str = 'morning', headline: str | None = None) -> str:
    """'H.E.L.I.X. Morning Briefing · Mon 23 Nov 2026 #Shorts' (YouTube titles are capped at 100 characters).
    With a headline (4.6): 'H.E.L.I.X. Morning · Gold runs 2.4 times its usual · Mon 23 Nov #Shorts', the headline cut to fit."""
    name = PART_TITLES.get(part, f'{part.capitalize()} Briefing')
    if part in ('weekly', 'weekahead'):          # the week programmes have fixed titles (no headline): 'H.E.L.I.X. Week in Review · week to Fri 27 Nov'
        return f'H.E.L.I.X. {name} · {week_label(d, part)} #Shorts'[:100]
    if not headline:
        return f"H.E.L.I.X. {name} · {d.strftime('%a')} {d.day} {d.strftime('%b %Y')} #Shorts"[:100]
    head = re.sub(r'\s+', ' ', str(headline)).strip().rstrip('.')
    short = name.replace(' Briefing', '')
    pre, post = f'H.E.L.I.X. {short} · ', f" · {d.strftime('%a')} {d.day} {d.strftime('%b')} #Shorts"
    room = 100 - len(pre) - len(post)
    if len(head) > room:
        head = head[:max(0, room - 1)].rsplit(' ', 1)[0].rstrip(',;:') + '…'
    return f'{pre}{head}{post}'


WHAT = {
    'evening': "The day looked back on: the move of the day, the releases and what followed them, the markets, and tomorrow's calendar.",
    'weekly': "The week looked back on: each market's move and range against its usual week, the releases and what followed them, central banks, rates and credit, positioning, the chain's breaks and heals, and a look at next week.",
    'weekahead': "The week ahead: the calendar ranked by impact, the central-bank meetings and what is priced, holidays, positioning, the volatility regime and the desk's validated base rates. No directional calls.",
    'special': 'A short special after a major release: what printed against what was expected, and what the markets did in the half hour after.',
}


# Every published description carries this (owner, 4 Dec 2026, after C.OG's advice to cross-check the videos against basic financial-advice rules).
DISCLAIMER = ('Educational market commentary: description only. Not financial advice and not a forecast; no recommendation to buy or sell anything. '
              'The author may hold positions in markets discussed.')


def description_for(d: date, voice: str | None = None, seconds: float | None = None, part: str = 'morning', chapters: str = '', headline: str | None = None,
                    release: str | None = None, guide_url: str | None = None) -> str:
    """The description. 4.5: chapters from the bumper times, and no "N s · voice:" line (voice and seconds are kept as arguments for the callers, not printed)."""
    what = WHAT.get(part, 'What markets did and how things stand.')
    kind = {'weekly': 'week in review', 'weekahead': 'week ahead', 'special': 'release special'}.get(part, f'{part} briefing')
    parts = []
    if guide_url:
        parts += [f'New to the pictures? The visual guide explains each one: {guide_url}', '']
    wk = week_ahead_span(d) if part == 'weekahead' else None
    when = (f"the {week_label(d, part)}" if part == 'weekly' else f"the week of Mon {wk[0].day} {wk[0].strftime('%b')} to Fri {wk[1].day} {wk[1].strftime('%b %Y')}" if wk
            else f"{d.strftime('%A')} {d.day} {d.strftime('%B %Y')}")
    parts += [f"The desk's {kind} for {when}{f' on {release}' if release else ''}, narrated by H.E.L.I.X. (Holistic Economic Links & Intermarket Xplorer) over the desk's own hologram views."]
    if headline:
        parts += ['', f'The headline: {headline}']
    parts += ['', what, '', DISCLAIMER]
    if chapters:
        parts += ['', chapters]
    parts += ['', '#Shorts']
    return '\n'.join(parts)[:4900]


def short_warning(seconds: float) -> str | None:
    if seconds > MAX_SHORT_SECONDS:
        return f'the video is {seconds:.0f} s, over the {MAX_SHORT_SECONDS} s Shorts limit: YouTube will file it as a normal video (it still uploads)'
    return None


# ── tags, chapters, captions ──
TAG_NAMES = {'NQ': 'Nasdaq', 'SPX500': 'S&P 500', 'DE30': 'DAX', 'GOLD': 'gold', 'XAUUSD': 'gold', 'WTI': 'oil', 'BRENT': 'oil', 'BTCUSD': 'bitcoin', 'EURUSD': 'EURUSD', 'GBPUSD': 'GBPUSD',
             'USDJPY': 'USDJPY', 'AUDUSD': 'AUDUSD', 'USDCAD': 'USDCAD', 'USDCHF': 'USDCHF', 'NZDUSD': 'NZDUSD', 'US10Y': 'Treasuries', 'VIX': 'VIX', 'DXY': 'dollar index'}


def tags_for(keys, part: str = 'morning', short: bool = False) -> list[str]:
    """4.6: the base tags plus the markets the programme named (lead and headline keys), deduped, within YouTube's 500-character budget."""
    out = ['HELIX', 'macro', 'markets', {'weekly': 'week in review', 'weekahead': 'week ahead', 'special': 'economic data'}.get(part, f'{part} briefing')]
    for k in keys or []:
        t = TAG_NAMES.get(str(k).upper(), str(k) if re.fullmatch(r'[A-Z0-9]{3,8}', str(k)) else None)
        if t and t not in out:
            out.append(t)
    if short:
        out.append('Shorts')
    while sum(len(t) + 3 for t in out) > 480:
        out.pop()
    return out


def clock(sec: float) -> str:
    s = int(max(0, sec))
    return f'{s // 3600}:{s // 60 % 60:02d}:{s % 60:02d}' if s >= 3600 else f'{s // 60}:{s % 60:02d}'


def chapters_text(marks, total: float, min_len: float = 10.0, open_title: str = 'Title') -> str:
    """4.5: YouTube chapters from the programme's marks ([{t, kind, title}], seconds from the start): the title, the headline, the lead, each segment's bumper, the sign-off.
    YouTube needs the first at 0:00, at least three, each at least 10 s long; marks closer than that are merged. '' when fewer than three survive."""
    want = []
    lead_done = False
    for m in marks or []:
        k, t = m.get('kind'), float(m.get('t') or 0)
        if k == 'open':
            name = open_title
        elif k == 'headline':
            name = 'The Headline'
        elif k == 'lead' and not lead_done:
            name, lead_done = 'The Lead', True
        elif k == 'bumper':
            name = str(m.get('title') or 'Segment')
        elif k == 'close':
            name = 'Sign-off'
        else:
            continue
        want.append((t, name))
    if not want:
        return ''
    want[0] = (0.0, want[0][1])
    keep = [want[0]]
    for t, name in want[1:]:
        if t - keep[-1][0] >= min_len:
            keep.append((t, name))
    while len(keep) > 1 and total - keep[-1][0] < min_len:
        keep.pop()
    if len(keep) < 3:
        return ''
    return '\n'.join(f'{clock(t)} {name}' for t, name in keep)


def _srt_time(s: float) -> str:
    ms = int(round(max(0.0, s) * 1000))
    return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'


def srt_text(script, max_words: int = 12) -> str:
    """4.4: captions from the script timings ([{a, b, text}] seconds): each line cut into chunks of at most max_words at sentence ends, timed by word share."""
    cues = []
    for x in script or []:
        a, b, text = float(x.get('a') or 0), float(x.get('b') or 0), re.sub(r'\s+', ' ', str(x.get('text') or '')).strip()
        if not text or b <= a:
            continue
        chunks = []
        for sen in re.split(r'(?<=[.!?])\s+', text):
            w = sen.split()
            for i in range(0, len(w), max_words):
                chunks.append(' '.join(w[i:i + max_words]))
        n = sum(len(c.split()) for c in chunks) or 1
        t = a
        for c in chunks:
            d = (b - a) * len(c.split()) / n
            cues.append((t, t + d, c))
            t += d
    return ''.join(f'{i}\n{_srt_time(s)} --> {_srt_time(e)}\n{c}\n\n' for i, (s, e, c) in enumerate(cues, 1))


# ── loudness (4.2): two-pass loudnorm to -14 LUFS integrated, -1 dBTP ──
LOUD_I, LOUD_TP, LOUD_LRA = -14.0, -1.0, 11.0


def loudnorm_first() -> str:
    return f'loudnorm=I={LOUD_I}:TP={LOUD_TP}:LRA={LOUD_LRA}:print_format=json'


def loudnorm_measured(stderr: str) -> dict | None:
    """The JSON block loudnorm prints on the first pass, or None."""
    m = re.findall(r'\{[^{}]*"input_i"[^{}]*\}', stderr or '', re.S)
    if not m:
        return None
    try:
        j = json.loads(m[-1])
        if any(str(j.get(k, '')).lstrip('-').replace('.', '', 1).isdigit() is False for k in ('input_i', 'input_tp', 'input_lra', 'input_thresh')):
            return None
        return j
    except Exception:
        return None


def loudnorm_second(m: dict | None) -> str:
    """The second pass with the measured values (linear), or a one-pass loudnorm when the first pass gave nothing usable."""
    if not m:
        return f'loudnorm=I={LOUD_I}:TP={LOUD_TP}:LRA={LOUD_LRA}'
    return (f"loudnorm=I={LOUD_I}:TP={LOUD_TP}:LRA={LOUD_LRA}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
            f":measured_thresh={m['input_thresh']}:offset={m.get('target_offset', 0)}:linear=true")


# ── freeze / black detection before upload (4.11) ──
FREEZE_MAX_S = 20.0              # a picture stuck this long is a stall (the ticker crawls all the time, so a healthy frame never repeats for long)
BLACK_MAX_SHARE = 0.25


def detect_problem(stderr: str, seconds: float) -> str | None:
    freezes = [float(x) for x in re.findall(r'freeze_duration:\s*([\d.]+)', stderr or '')]
    blacks = [float(x) for x in re.findall(r'black_duration:\s*([\d.]+)', stderr or '')]
    if freezes and max(freezes) >= FREEZE_MAX_S:
        return f'the picture froze for {max(freezes):.0f} s: not uploading. Record again.'
    if seconds > 0 and sum(blacks) / seconds >= BLACK_MAX_SHARE:
        return f'{sum(blacks) / seconds:.0%} of the video is black: not uploading. Record again.'
    return None


# ── the Short cut (4.13) ──
def short_window(marks, total: float, lo: float = 45.0, hi: float = 60.0) -> tuple[float, float] | None:
    """The 45-60 s Short from the wide video's start: the title, the headline and the lead, ending at the first segment bumper that falls in [lo, hi], else at hi.
    None when the video is shorter than lo."""
    if total < lo:
        return None
    for m in marks or []:
        t = float(m.get('t') or 0)
        if m.get('kind') == 'bumper' and lo <= t <= hi:
            return 0.0, t
    return 0.0, min(hi, total)


# ── the 06:30 desk-run launcher (4.12) ──
def desk_run_state(log_text: str, today: str) -> str:
    """'pending' while today's desk_run.py has started waiting but not yet said how it ended (it holds the browser profile for a moment once the OI pull ends),
    'done' once it has, 'none' when it has not run today."""
    lines = [x for x in (log_text or '').splitlines() if x.startswith(today)]
    if not lines:
        return 'none'
    ended = re.compile(r'\b(started|not started|FAILED)\b')
    last_wait = max((i for i, x in enumerate(lines) if 'waiting for the OI pull' in x), default=-1)
    return 'done' if any(ended.search(x) for x in lines[last_wait + 1:]) else 'pending'


def desk_catchup_due(state: str, hm: tuple[int, int], latest: tuple[int, int] = (12, 0)) -> bool:
    """The morning recorder starts the desk run itself when today's 06:30 launcher never ran (10 Dec 2026: the laptop rebooted overnight, the 'Jarvis Desk Run'
    task neither wakes the laptop nor catches up, and the 07:00 brief went out without the desk until the owner noticed). Only after 07:20 (the launcher's own
    last start) and before noon; desk_run.py still asks the server first, so a run already made today is never paid for twice."""
    return state == 'none' and (7, 20) <= hm <= latest


# ── the upload retry queue (4.11) ──
QUEUE_MAX_TRIES = 8


def queue_push(queue: list, entry: dict, now: float) -> list:
    """Add (or refresh) a failed upload: {dir, ...}. One entry per folder."""
    q = [e for e in queue if e.get('dir') != entry.get('dir')]
    q.append({**entry, 'tries': int(entry.get('tries', 0)), 'next_at': now})
    return q


def queue_due(queue: list, now: float) -> list:
    return [e for e in queue if e.get('next_at', 0) <= now and e.get('tries', 0) < QUEUE_MAX_TRIES]


def queue_after_fail(queue: list, entry: dict, now: float) -> list:
    """Back off 15 min, 30, 1 h ... up to 6 h; dropped after QUEUE_MAX_TRIES."""
    tries = int(entry.get('tries', 0)) + 1
    q = [e for e in queue if e.get('dir') != entry.get('dir')]
    if tries < QUEUE_MAX_TRIES:
        q.append({**entry, 'tries': tries, 'next_at': now + min(6 * 3600, 900 * 2 ** (tries - 1))})
    return q


def queue_done(queue: list, entry: dict) -> list:
    return [e for e in queue if e.get('dir') != entry.get('dir')]


def podcast_id(d: date, part: str, release_key: str | None = None) -> str:
    tail = f"-{re.sub(r'[^A-Za-z0-9]+', '-', release_key).strip('-').lower()}" if release_key else ''
    return f'{d.isoformat()}-{part}{tail}'[:64]


# ── recorder robustness (27 Nov 2026: the 21:00 run failed with Page.wait_for_function timeouts while the laptop was overloaded) ──
MIN_FREE_MB = 1500               # under this much free RAM the 3D views and the frame capture starve (NinjaTrader's leak took ~18.5 GB on 26 Nov)
MAX_CPU_PCT = 85.0               # over this the page cannot load its feeds and the HUD hook in time


def machine_busy(free_mb: float | None, cpu_pct: float | None, min_free_mb: float = MIN_FREE_MB, max_cpu: float = MAX_CPU_PCT) -> str | None:
    """Why the laptop is too busy to start a recording, or None. A reading that could not be taken (None) never blocks the run."""
    why = []
    if free_mb is not None and free_mb < min_free_mb:
        why.append(f'{free_mb:,.0f} MB of RAM free (needs {min_free_mb:,.0f})')
    if cpu_pct is not None and cpu_pct > max_cpu:
        why.append(f'CPU at {cpu_pct:.0f}% (over {max_cpu:.0f}%)')
    return ' and '.join(why) or None


def backoff_s(attempt: int, base: float = 20.0, cap: float = 120.0) -> float:
    """The wait before page-load retry number `attempt` (1, 2, ...): 20 s, 40 s, 80 s, then 120 s."""
    return float(min(cap, base * 2 ** max(0, attempt - 1)))


def is_page_load_error(err: BaseException | str) -> bool:
    """A page or HUD hook that did not appear in time (worth a retry), as opposed to a logged-out profile or a voice gap (retrying would not help)."""
    s = str(err)
    if 'logged out' in s or 'VOICE_GAP' in s or 'lines were voiced' in s:
        return False
    return any(k in s for k in ('Timeout', 'timeout', 'wait_for_function', 'net::ERR', 'Navigation', 'Target closed', 'Target page, context or browser has been closed'))


# ── the content check before publishing (owner 2026-12-10) ─────────────────────────────────────────────────────────────────────────────────────────
# On 9 Dec 2026 the FOMC special went out without the Fed in it, and the evening brief gave the Fed one passing line. Every guard so far checked the
# recording (silence, freezes, voiced lines), none what was said. A special must name its release, say a figure and say how markets took it; an evening
# brief must name the day's top release. A programme that fails is held (not uploaded) and the owner gets the failure note with the reason.
_DECISION = re.compile(r'\b(funds rate|cash rate|policy rate|bank rate|overnight rate|deposit (facility )?rate|main refinancing rate|interest rate decision|rate decision)\b', re.I)
_BANK_WORDS = {'USD': r'fed\b|federal reserve|fomc|powell', 'EUR': r'\becb\b|european central bank|lagarde', 'GBP': r'bank of england|\bboe\b|bailey',
               'JPY': r'bank of japan|\bboj\b|ueda', 'CHF': r'\bsnb\b|swiss national bank', 'CAD': r'bank of canada|\bboc\b|macklem',
               'AUD': r'\brba\b|reserve bank of australia', 'NZD': r'\brbnz\b|reserve bank of new zealand'}
_FAMILY_WORDS = [(re.compile(r'\bcpi\b|consumer price|inflation', re.I), r'\bcpi\b|inflation|consumer price|prices'),
                 (re.compile(r'non-?farm|payroll|employment change', re.I), r'payroll|jobs|employment|hiring'),
                 (re.compile(r'unemployment|claimant', re.I), r'unemployment|jobless|claimant'),
                 (re.compile(r'\bgdp\b', re.I), r'\bgdp\b|growth|economy grew|economy shrank'),
                 (re.compile(r'retail sales', re.I), r'retail|spending|sales'),
                 (re.compile(r'\bpce\b', re.I), r'\bpce\b|inflation'),
                 (re.compile(r'\bpmi\b', re.I), r'\bpmi\b|purchasing managers|business survey')]
_FIGURE = re.compile(r'\d+(\.\d+)?\s*(%|percent|per cent|basis points?|bp\b|thousand|million|billion|k\b)|\b(minus|plus) \d', re.I)
_REACTION = re.compile(r'times (its|the) usual|\b(moved|moves|jumped|dropped|fell|rose|slid|sank|rallied|climbed|surged|slumped|gained|lost|spiked|reacted|reaction|barely|shrugged|unmoved|held steady|whipsaw)', re.I)


def release_words(name: str | None, ccy: str | None) -> str:
    """The words a listener would hear for this release: its bank for a decision, its family words, else the name's own longer words."""
    n = str(name or '')
    if _DECISION.search(n) and (ccy or '').upper() in _BANK_WORDS:
        return _BANK_WORDS[(ccy or '').upper()] + (r'|federal funds' if (ccy or '').upper() == 'USD' else '')   # the bank's own name: 'rate decision' alone matched New Zealand's (9 Dec)
    for rx, words in _FAMILY_WORDS:
        if rx.search(n):
            return words
    own = [re.escape(w.lower()) for w in re.findall(r'[A-Za-z]{4,}', n) if w.lower() not in ('rate', 'change', 'index', 'final', 'flash', 'prelim', 'preliminary')]
    return '|'.join(own) or re.escape(n.lower())


def script_text(script) -> str:
    return ' '.join(str((x or {}).get('text', '') if isinstance(x, dict) else x) for x in (script or []))


def content_problem(part: str, script, rel: dict | None = None, top: dict | None = None) -> str | None:
    """None when the programme says what it must; else the reason it is held. rel: the special's release {name, ccy}; top: the evening's top release {name, ccy} or None."""
    text = script_text(script)
    if not text.strip():
        return 'the script is empty'
    if part == 'special' and rel:
        # sentence by sentence, the opening ("a release special on X, out at 19:00") left out: the broken 9 Dec FOMC special named the Fed only there,
        # then read New Zealand and Canada. The release must be named with its figure (same or next sentence), and a reaction must follow within three.
        name = rel.get('name') or 'the release'
        sents = [x for x in re.split(r'(?<=[.!?])\s+', text) if x.strip()]
        body = [x for x in sents if not re.search(r'release special on|this is helix|good (morning|evening|afternoon)', x, re.I)]
        rx = re.compile(release_words(name, rel.get('ccy')), re.I)
        named = [i for i, x in enumerate(body) if rx.search(x)]
        if not named:
            return f'the special never talks about its release ({name}) after the opening line'
        with_fig = [i for i in named if _FIGURE.search(' '.join(body[i:i + 2]))]
        if not with_fig:
            return f'the special never says the figure for {name}'
        if not any(_REACTION.search(' '.join(body[i:i + 4])) for i in with_fig):
            return f'the special never says how markets took {name}'
    if part == 'evening' and top and top.get('name'):
        if not re.search(release_words(top['name'], top.get('ccy')), text, re.I):
            return f"the evening brief never mentions the day's top release ({top['name']})"
    return None


_TOP_FAMILY = [re.compile(r'non-?farm employment change', re.I), re.compile(r'^(core )?cpi (m/m|y/y)$', re.I), re.compile(r'\bgdp\b', re.I), re.compile(r'core pce', re.I)]


def day_top_release(events: list, day_iso: str, now_ms: float) -> dict | None:
    """The day's top PRINTED release from the core calendar rows ({country, event, impact, ms, actual}): a major bank's rate decision first (the
    latest), then payrolls, CPI, GDP, core PCE. Only rows with a figure count. None on a day with none of them. The rows' country is ForexFactory's
    calendar code (US, EU, GB, JP, CH, CA, AU, NZ)."""
    cc = {'US': 'USD', 'EU': 'EUR', 'GB': 'GBP', 'UK': 'GBP', 'JP': 'JPY', 'CH': 'CHF', 'CA': 'CAD', 'AU': 'AUD', 'NZ': 'NZD'}
    rows = []
    for e in events or []:
        ms = e.get('ms')
        if not isinstance(ms, (int, float)) or ms > now_ms or e.get('actual') in (None, '') or e.get('impact') != 'high':
            continue
        if datetime.fromtimestamp(ms / 1000, tz=timezone.utc).date().isoformat() != day_iso:
            continue
        rows.append({**e, 'ccy': cc.get(str(e.get('country', '')).upper())})
    dec = [r for r in rows if r['ccy'] and _DECISION.search(str(r.get('event', '')))]
    if dec:
        r = max(dec, key=lambda r: r['ms'])
        return {'name': r['event'], 'ccy': r['ccy']}
    for rx in _TOP_FAMILY:
        hit = [r for r in rows if r['ccy'] in ('USD', 'GBP', 'EUR') and rx.search(str(r.get('event', '')))]
        if hit:
            r = max(hit, key=lambda r: (r['ccy'] == 'USD', r['ms']))
            return {'name': r['event'], 'ccy': r['ccy']}
    return None


# ───────── THE MORNING THESIS CLIP (owner 2026-12-10: "Helix replays its own words"): the morning video's own voice reading the desk's story, kept for the weekly podcast ─────────
def parse_srt(text: str) -> list[dict]:
    """SRT -> [{'start': s, 'end': s, 'text': str}] in order. Malformed blocks are skipped."""
    out = []
    ts = lambda h, m, s, ms: int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000
    for block in re.split(r'\r?\n\s*\r?\n', (text or '').strip()):
        m = re.search(r'(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)', block)
        if not m:
            continue
        body = block[m.end():].strip()
        out.append({'start': ts(*m.groups()[:4]), 'end': ts(*m.groups()[4:]), 'text': ' '.join(body.split())})
    return out


def _norm_words(s: str) -> str:
    return ' '.join(re.sub(r"[^a-z0-9' ]+", ' ', (s or '').lower().replace('’', "'")).split())


def thesis_span(cues: list[dict], say: str, opener: str = 'the story this morning', cap_s: float = 30.0, max_cues: int = 14) -> tuple[float, float] | None:
    """The seconds of the morning video that read the story: from the cue that says the opener to the cue that finishes `say` (its last five words), at most cap_s long.
    None when the opener or the end of the story is not found (the clip is then not kept: never a cut mid-sentence)."""
    on = _norm_words(opener)
    i0 = next((i for i, c in enumerate(cues) if on in _norm_words(c['text'])), None)
    words = _norm_words(say).split()
    if i0 is None or len(words) < 3:
        return None
    tail, joined = ' '.join(words[-5:]), ''
    for c in cues[i0:i0 + max_cues]:
        joined = f"{joined} {_norm_words(c['text'])}".strip()
        if tail in joined:
            start = cues[i0]['start']
            return (round(start, 3), round(min(c['end'], start + cap_s), 3))
    return None


STOCK_STORY = 'this is the plain record of what moved and when'


def is_stock_story(say: str) -> bool:
    """The story Helix falls back to on a day with no desk story (js/jarvis/helixStoryCore.js: "Measured against each market's own typical
    day, the largest move ... This is the plain record of what moved and when."). It is not an argument, so it is never kept as the weekly's
    clip (owner, 2026-12-28: the 23 Dec clip of it played in the weekly and sounded like a bad reader)."""
    return STOCK_STORY in ' '.join(str(say or '').lower().split())


def clips_to_prune(names: list[str], today: date, keep_days: int = 28) -> list[str]:
    """Thesis clips older than keep_days (morning-thesis-YYYY-MM-DD.wav / .json)."""
    out = []
    for n in names:
        m = re.match(r'morning-thesis-(\d{4}-\d{2}-\d{2})\.(wav|json)$', n)
        if m and (today - date.fromisoformat(m.group(1))).days > keep_days:
            out.append(n)
    return out
