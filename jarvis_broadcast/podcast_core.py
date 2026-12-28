"""The pure half of the H.E.L.I.X. PODCAST builder (podcast_build.py): episode ids and titles, the time windows, the timeline and chapters, and every ffmpeg command line.
No subprocess, no network, no files: tested in test_podcast_build.py.

The sound is made here from scratch with ffmpeg's own generators (sine tones, pink noise): an intro sting, a short stinger between chapters and a quiet pad under the
speech that ducks while anyone talks (sidechain compression). No copyrighted audio. The mix is loudness-normalised in two passes to -16 LUFS integrated, -1 dBTP
(the podcast standard; the video soundtrack keeps -14 for YouTube) and written as a 96 kbit/s mono MP3 with ID3v2 chapters (CHAP frames from an ffmetadata file).
"""
from __future__ import annotations

import re
from datetime import date, datetime

PARTS = {'daily': 'podcast-daily', 'weekly': 'podcast-weekly', 'flash': 'podcast-flash',
         # the themed shows (scheduled 2026-12-12; fact packs in js/jarvis/helixPodcastShows.js). diary is PRIVATE: the server never lists it on the public feed
         'profile': 'podcast-profile', 'howitworks': 'podcast-howitworks', 'teardown': 'podcast-teardown', 'lesson': 'podcast-lesson', 'preview': 'podcast-preview', 'diary': 'podcast-diary'}
LABEL = {'daily': 'Daily', 'weekly': 'Weekly', 'flash': 'Release flash', 'profile': 'Market Profiles', 'howitworks': 'How It Works', 'teardown': 'Paper Teardown',
         'lesson': 'Lesson companion', 'preview': 'Release preview', 'diary': 'Research diary'}
# the weekly slot of each show: (weekday Mon=0, first minute of the London day it may start); the window runs to midnight, so a 22:00 catch-up still builds
SHOW_SLOT = {'profile': (0, 19 * 60 + 30), 'howitworks': (1, 18 * 60 + 30), 'diary': (2, 19 * 60 + 30), 'teardown': (3, 18 * 60 + 30), 'lesson': (5, 10 * 60)}
PREVIEW_DAYS, PREVIEW_FROM = (6, 0, 1, 2, 3), 17 * 60     # Sunday to Thursday evenings, for a big release the next day
SR = 44100
INTRO_S = 4.0                # the intro sting
STING_S = 1.6                # the stinger between chapters
GAP_S = 0.26                 # silence after a line when the same voice carries on (2026-11-28: 0.42 felt stilted)
TURN_S = 0.18                # handover to the other voice: a natural conversational gap (0.55 plus the clips' own silence felt like a pause)
# 2026-12-02 (owner: "very stop and start"): one fixed gap everywhere sounded mechanical. The gap now follows the conversation: a quick reaction ("Right.") is
# picked up almost at once, a long explanation gets a breath after it, and the rest vary a little line to line (fixed per position, so a rebuild sounds the same).
QUICK_S = 0.08               # either side of a short reaction line (under QUICK_LINE_S long)
QUICK_LINE_S = 1.3
BREATH_S = 0.32              # after a long explanation (over LONG_LINE_S) handed to the other voice
LONG_LINE_S = 14.0


def gap_after(i: int, durations: list[float], speakers: list[str]) -> float:
    """The silence after line i: varied like a conversation, never random (the same script always gets the same gaps)."""
    if i + 1 >= len(durations):
        return GAP_S
    jitter = ((i * 7919) % 7) / 100          # 0 to 0.06 s, fixed per position
    d, dn = float(durations[i]), float(durations[i + 1])
    if speakers[i + 1] == speakers[i]:
        return round(GAP_S + jitter, 3)
    if d < QUICK_LINE_S or dn < QUICK_LINE_S:
        return QUICK_S
    if d > LONG_LINE_S:
        return BREATH_S
    return round(TURN_S - 0.03 + jitter, 3)
CHAPTER_END_S = 0.6          # extra air before a stinger
LOUD_I, LOUD_TP, LOUD_LRA = -16.0, -1.0, 11.0
BED_GAIN = 0.16              # the pad's level before ducking (about -16 dB)
LOW_PRIORITY = 0x00004000    # Windows BELOW_NORMAL_PRIORITY_CLASS: the laptop also records videos


def episode_id(d: date, kind: str, release_key: str | None = None) -> str:
    """'2026-11-28-podcast-daily' (a flash adds its release key), the same shape as broadcast_core.podcast_id."""
    tail = f"-{re.sub(r'[^A-Za-z0-9]+', '-', release_key).strip('-').lower()}" if release_key else ''
    return f'{d.isoformat()}-{PARTS[kind]}{tail}'[:64]


def episode_title(kind: str, d: date, release_name: str | None = None, show_title: str | None = None) -> str:
    day = f"{d.strftime('%a')} {d.day} {d.strftime('%b')}"
    if show_title:      # a themed show: the server names the episode ("Market Profiles: the euro against the dollar")
        return f'H.E.L.I.X. {show_title[:90]} · {day}'
    if kind == 'flash':
        return f"H.E.L.I.X. Release flash · {(release_name or 'the release')[:60]} · {day}"
    return f'H.E.L.I.X. {LABEL[kind]} · {day}'


def in_window(kind: str, now: datetime) -> tuple[bool, str | None]:
    """Is a scheduled run on time? daily: weekdays 07:30-12:00 (after the 07:00 video); weekly: Sundays 18:30-23:59 (after the 18:00 week ahead); flash: any time."""
    m = now.hour * 60 + now.minute
    if kind == 'daily':
        if now.weekday() >= 5:
            return False, 'the daily podcast is weekdays only'
        return (7 * 60 + 30 <= m <= 12 * 60), None if 7 * 60 + 30 <= m <= 12 * 60 else 'outside 07:30-12:00'
    if kind == 'weekly':
        if now.weekday() != 6:
            return False, 'the weekly podcast is Sundays only'
        return (18 * 60 + 30 <= m), None if 18 * 60 + 30 <= m else 'before 18:30'
    if kind in SHOW_SLOT:
        wd, start = SHOW_SLOT[kind]
        if now.weekday() != wd:
            return False, f"{LABEL[kind]} is a {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][wd]} show"
        return (start <= m), None if start <= m else f'before {start // 60:02d}:{start % 60:02d}'
    if kind == 'preview':
        if now.weekday() not in PREVIEW_DAYS:
            return False, 'the release preview runs Sunday to Thursday evenings'
        return (PREVIEW_FROM <= m), None if PREVIEW_FROM <= m else 'before 17:00'
    return True, None


def timeline(durations: list[float], speakers: list[str], chapters: list[str]) -> dict:
    """The running order: the intro sting, then each line with its gap, a stinger before every new chapter after the first.
    Returns {'items': [{'kind': 'intro'|'sting'|'line', 'index'?, 'start', 'dur', 'pad'}], 'chapters': [{'title', 'start', 'end'}], 'total'}. Times in seconds."""
    items, chs, t = [{'kind': 'intro', 'start': 0.0, 'dur': INTRO_S, 'pad': 0.0}], [], INTRO_S
    for i, d in enumerate(durations):
        ch = chapters[i] if i < len(chapters) else ''
        if i == 0 or ch != chapters[i - 1]:
            if i > 0:
                items[-1]['pad'] += CHAPTER_END_S
                t += CHAPTER_END_S
                items.append({'kind': 'sting', 'start': round(t, 3), 'dur': STING_S, 'pad': 0.0})
                t += STING_S
            if chs:
                chs[-1]['end'] = round(t, 3)
            chs.append({'title': ch or 'Episode', 'start': round(0.0 if i == 0 else t, 3), 'end': None})
        pad = gap_after(i, durations, speakers)
        items.append({'kind': 'line', 'index': i, 'start': round(t, 3), 'dur': round(float(d), 3), 'pad': pad})
        t += float(d) + pad
    t = round(t + 1.5, 3)                     # the bed's tail
    if chs:
        chs[-1]['end'] = t
    return {'items': items, 'chapters': chs, 'total': t}


def _meta_esc(s: str) -> str:
    return re.sub(r'([=;#\\\n])', r'\\\1', str(s))


def ffmetadata(chapters: list[dict], title: str, artist: str = 'H.E.L.I.X.') -> str:
    """The ffmetadata file that carries the chapters into the MP3's ID3v2 tag (milliseconds)."""
    out = [';FFMETADATA1', f'title={_meta_esc(title)}', f'artist={_meta_esc(artist)}', 'album=H.E.L.I.X. Podcast', 'genre=Podcast',
           'comment=Educational market commentary, description only. Not financial advice, not a forecast, no recommendation to buy or sell. The author may hold positions in markets discussed.']
    for c in chapters:
        out += ['[CHAPTER]', 'TIMEBASE=1/1000', f"START={int(round(c['start'] * 1000))}", f"END={int(round((c['end'] or c['start']) * 1000))}", f"title={_meta_esc(c['title'])}"]
    return '\n'.join(out) + '\n'


def concat_text(paths: list[str]) -> str:
    """An ffmpeg concat-demuxer list (forward slashes, single quotes escaped)."""
    return ''.join("file '" + str(p).replace('\\', '/').replace("'", "'\\''") + "'\n" for p in paths)


def _tone(freq: float, dur: float) -> list[str]:
    return ['-f', 'lavfi', '-i', f'sine=frequency={freq}:duration={dur}:sample_rate={SR}']


def cmd_intro(ff: str, out: str) -> list[str]:
    """An original four-note rising chord (A minor add 9 shape) with a soft echo, 4 s."""
    notes = [(220.0, 0), (261.63, 280), (329.63, 560), (493.88, 840)]
    args = [ff, '-y', '-loglevel', 'error']
    for f, _ in notes:
        args += _tone(f, INTRO_S)
    parts = []
    for i, (f, ms) in enumerate(notes):
        st = ms / 1000
        parts.append(f'[{i}:a]adelay={ms}:all=1,volume={0.30 - i * 0.04:.2f},afade=t=in:st={st:.2f}:d=0.03,afade=t=out:st={st + 0.6:.2f}:d={INTRO_S - st - 0.7:.2f}[n{i}]')
    graph = ';'.join(parts) + f";{''.join(f'[n{i}]' for i in range(len(notes)))}amix=inputs={len(notes)}:normalize=0,aecho=0.8:0.6:140:0.25,atrim=0:{INTRO_S},aformat=sample_fmts=s16:sample_rates={SR}:channel_layouts=mono[o]"
    return args + ['-filter_complex', graph, '-map', '[o]', out]


def cmd_sting(ff: str, out: str) -> list[str]:
    """Two quiet notes, a fifth apart, 1.6 s: the chapter stinger."""
    args = [ff, '-y', '-loglevel', 'error'] + _tone(392.0, STING_S) + _tone(587.33, STING_S)
    graph = (f'[0:a]volume=0.20,afade=t=in:d=0.02,afade=t=out:st=0.3:d=1.2[a];[1:a]adelay=180:all=1,volume=0.16,afade=t=in:st=0.18:d=0.02,afade=t=out:st=0.5:d=1.0[b];'
             f'[a][b]amix=inputs=2:normalize=0,aecho=0.8:0.5:110:0.2,atrim=0:{STING_S},aformat=sample_fmts=s16:sample_rates={SR}:channel_layouts=mono[o]')
    return args + ['-filter_complex', graph, '-map', '[o]', out]


def cmd_bed(ff: str, out: str, seconds: float) -> list[str]:
    """The music bed: a slow two-note pad (A2 and E3) with a breath of filtered pink noise, a gentle tremolo, faded in and out."""
    s = max(5.0, float(seconds))
    args = [ff, '-y', '-loglevel', 'error'] + _tone(110.0, s) + _tone(164.81, s) + ['-f', 'lavfi', '-i', f'anoisesrc=color=pink:amplitude=0.05:duration={s}:sample_rate={SR}']
    graph = (f'[0:a]volume=0.5[a];[1:a]volume=0.35[b];[2:a]lowpass=f=500,volume=0.6[c];[a][b][c]amix=inputs=3:normalize=0,tremolo=f=0.12:d=0.35,'
             f'afade=t=in:d=2.5,afade=t=out:st={s - 3:.2f}:d=3,volume={BED_GAIN},aformat=sample_fmts=s16:sample_rates={SR}:channel_layouts=mono[o]')
    return args + ['-filter_complex', graph, '-map', '[o]', out]


def cmd_line_wav(ff: str, src: str, dst: str) -> list[str]:
    """One voiced line (Edge MP3, 24 kHz) as 44.1 kHz mono 16-bit WAV, so every piece of the concat has one format and its length can be read exactly."""
    return [ff, '-y', '-loglevel', 'error', '-i', src, '-af', TRIM_AF, '-ar', str(SR), '-ac', '1', '-sample_fmt', 's16', dst]


# the voice clips carry their own lead-in and tail silence (~0.2-0.5 s each); trimmed so the gaps above are the real gaps between speakers
TRIM_AF = ('silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,'
           'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse')


# SOFT EDGES (owner, 2026-12-20). VibeVoice's takes sometimes drop to exact digital silence and come back at full level within a sample: an audible
# click (19 Dec lesson: 7 in its 8-minute take; the "huff" at 3:09 and the garbled word at 1:53 sit on two of them). Every edge of a stretch of
# digital silence, and the take's own start and end, gets a short raised-cosine fade. Pure; samples is an array('h') of mono 16-bit audio.
FADE_MS = 8
SILENT_MS = 10
_SILENT = 3          # |sample| at or below this is digital silence


def soften_cuts(samples, sr: int = SR, fade_ms: int = FADE_MS, silent_ms: int = SILENT_MS) -> int:
    """Fades in place every edge where digital silence (silent_ms or longer) meets sound, and the clip's first and last fade_ms.
    Returns how many edges were faded. Scans in 64-sample blocks, so a run is found to within one block, then refined to the sample."""
    import math
    n, B = len(samples), 64
    N = max(1, int(sr * fade_ms / 1000))
    ramp = [0.5 - 0.5 * math.cos(math.pi * k / N) for k in range(N)]

    def fade_in(a):
        for k in range(min(N, n - a)):
            samples[a + k] = int(samples[a + k] * ramp[k])

    def fade_out(b):
        for k in range(min(N, b)):
            samples[b - 1 - k] = int(samples[b - 1 - k] * ramp[k])

    need = max(1, int(sr * silent_ms / 1000) // B - 1)      # a run of silent_ms always holds this many whole blocks, wherever it starts
    edges, i, nb = 0, 0, n // B
    while i < nb:
        blk = samples[i * B:(i + 1) * B]
        if max(blk) <= _SILENT and min(blk) >= -_SILENT:
            j = i
            while j + 1 < nb and max(samples[(j + 1) * B:(j + 2) * B]) <= _SILENT and min(samples[(j + 1) * B:(j + 2) * B]) >= -_SILENT:
                j += 1
            if j - i + 1 >= need:
                a, b = i * B, (j + 1) * B
                while a > 0 and abs(samples[a - 1]) <= _SILENT:
                    a -= 1
                while b < n and abs(samples[b]) <= _SILENT:
                    b += 1
                if a > 0:
                    fade_out(a); edges += 1
                if b < n:
                    fade_in(b); edges += 1
            i = j + 1
        else:
            i += 1
    fade_in(0)
    fade_out(n)
    return edges


def soften_wav(path) -> int:
    """soften_cuts on a mono 16-bit WAV, rewritten in place. Returns the edges faded."""
    import wave
    from array import array
    with wave.open(str(path), 'rb') as w:
        params, raw = w.getparams(), w.readframes(w.getnframes())
    if params.sampwidth != 2 or params.nchannels != 1:
        return 0
    x = array('h'); x.frombytes(raw)
    edges = soften_cuts(x, params.framerate)
    with wave.open(str(path), 'wb') as w:
        w.setparams(params)
        w.writeframes(x.tobytes())
    return edges


def cmd_silence(ff: str, dst: str, seconds: float) -> list[str]:
    return [ff, '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', f'anullsrc=r={SR}:cl=mono', '-t', f'{seconds:.3f}', '-sample_fmt', 's16', dst]


def silence_name(work: str, seconds: float) -> str:
    return f"{work.rstrip('/')}/sil_{int(round(seconds * 1000))}.wav"


def concat_order(plan: dict, work: str) -> tuple[list[str], list[float]]:
    """The files the speech track is joined from, in order (intro, stingers, lines, each followed by its silence), and the silence lengths to make."""
    w, order, sil = work.rstrip('/'), [], []
    for it in plan['items']:
        order.append(f'{w}/intro.wav' if it['kind'] == 'intro' else f'{w}/sting.wav' if it['kind'] == 'sting' else f"{w}/l_{it['index']:03d}.wav")
        if it['pad'] > 0:
            order.append(silence_name(w, it['pad']))
            if round(it['pad'], 3) not in sil:
                sil.append(round(it['pad'], 3))
    return order, sil


def cmd_concat(ff: str, list_file: str, dst: str) -> list[str]:
    return [ff, '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list_file, '-c', 'copy', dst]


def cmd_mix(ff: str, speech: str, bed: str, dst: str) -> list[str]:
    """The speech over the bed; the bed ducks under the voices (sidechain keyed on the speech) and comes back up in the gaps and stingers."""
    graph = ('[0:a]asplit=2[s][k];[1:a]volume=1.0[b];[b][k]sidechaincompress=threshold=0.012:ratio=12:attack=20:release=650:makeup=1[bd];'
             '[s][bd]amix=inputs=2:duration=first:normalize=0[o]')
    return [ff, '-y', '-loglevel', 'error', '-i', speech, '-i', bed, '-filter_complex', graph, '-map', '[o]', '-ar', str(SR), '-ac', '1', dst]


def loud_first() -> str:
    return f'loudnorm=I={LOUD_I}:TP={LOUD_TP}:LRA={LOUD_LRA}:print_format=json'


def loud_second(m: dict | None) -> str:
    if not m:
        return f'loudnorm=I={LOUD_I}:TP={LOUD_TP}:LRA={LOUD_LRA}'
    return (f"loudnorm=I={LOUD_I}:TP={LOUD_TP}:LRA={LOUD_LRA}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
            f":measured_thresh={m['input_thresh']}:offset={m.get('target_offset', 0)}:linear=true")


def cmd_measure(ff: str, src: str) -> list[str]:
    return [ff, '-hide_banner', '-nostats', '-i', src, '-af', loud_first(), '-f', 'null', '-']


def cmd_final(ff: str, src: str, meta: str, dst: str, measured: dict | None) -> list[str]:
    """The second loudness pass, the chapters and the MP3 in one step."""
    return [ff, '-y', '-loglevel', 'error', '-i', src, '-i', meta, '-map', '0:a', '-map_metadata', '1', '-map_chapters', '1', '-af', loud_second(measured),
            '-ar', str(SR), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', '-id3v2_version', '3', '-write_xing', '1', dst]


def wav_seconds(nframes: int, rate: int) -> float:
    return round(nframes / float(rate or SR), 3)


def voice_provider(info: dict | None, chars: int) -> str | None:
    """Which provider to ask for the whole episode: 'edge' when ElevenLabs is on but its day budget cannot cover the script (never one voice switching mid-episode)."""
    if not info or info.get('provider') != 'eleven':
        return None
    left = ((info.get('eleven') or {}).get('left')) or 0
    return None if chars <= left else 'edge'


# ───────── THE WEEK'S ARGUMENT opens on Helix's own voice (owner 2026-12-10: "Helix replays its own words"): Monday's thesis clip from the morning video ─────────
def thesis_clip_for(names: list[str], build_day, skip=()) -> str | None:
    """The clip to play for the week that ends on build_day (the Sunday): Monday's, else the earliest weekday of that week we kept. names: files in the clips folder.
    skip: dates whose clip is not a desk story (broadcast_core.is_stock_story), passed over."""
    from datetime import timedelta
    monday = build_day - timedelta(days=build_day.weekday())          # the Monday of that week (a Sunday build: six days back)
    week = [(monday + timedelta(days=k)).isoformat() for k in range(5)]
    for d in week:
        if f'morning-thesis-{d}.wav' in names and d not in skip:
            return d
    return None


def argument_index(segs: list[dict], chapter_word: str = 'argument'):
    return next((i for i, s in enumerate(segs) if chapter_word in str(s.get('chapter') or '').lower()), None)


def splice_clip(clips: list, segs: list[dict], clip_path, text: str, chapter_word: str = 'argument', intro: dict | None = None) -> tuple[list, list[dict]]:
    """Put the clip before the first line of the chapter whose title has chapter_word, in that chapter: the stinger, then (intro) a host saying it is a clip,
    then Helix's voice, then the hosts carry on (owner, 2026-12-28: the clip alone sounded like a bad reader). intro: {'clip': path, 'text', 'speaker'}.
    Unchanged when no such chapter. speaker 'CLIP' so the gaps treat it as its own voice."""
    k = argument_index(segs, chapter_word)
    if k is None:
        return clips, segs
    ch = segs[k].get('chapter')
    seg = {'speaker': 'CLIP', 'text': text, 'chapter': ch, 'clip': str(clip_path)}
    pre_c, pre_s = ([intro['clip']], [{'speaker': intro['speaker'], 'text': intro['text'], 'chapter': ch}]) if intro else ([], [])
    return clips[:k] + pre_c + [clip_path] + clips[k:], segs[:k] + pre_s + [seg] + segs[k:]


def clip_intro(day_iso: str) -> str:
    """What a host says just before Helix's clip plays: "Here's how Helix put it on Wednesday's morning video." """
    from datetime import date as _d
    return f"Here's how Helix put it on {_d.fromisoformat(day_iso).strftime('%A')}'s morning video."


def intro_speaker(segs: list[dict], k: int) -> str:
    """The host who introduces the clip: the chapter's second voice, so the first line's host carries on after it; the first host if only one speaks."""
    ch, first = segs[k].get('chapter'), segs[k].get('speaker')
    for s in segs[k:]:
        if s.get('chapter') != ch:
            break
        if s.get('speaker') not in (first, 'CLIP'):
            return s.get('speaker')
    return first
