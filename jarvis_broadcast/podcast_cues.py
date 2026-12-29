"""The podcast's TRANSCRIPT WITH SPEAKERS (owner, 2026-12-29: "subtitles ... a transcription which shows who is talking like Spotify does").

Nothing new is voiced or transcribed for this. The script already names who says each line, and the transcript check (Whisper, in
podcast_cb.render) already hears every take, so the times are there: this module lines the script up with what was heard and gives
each sentence the moment it starts in the finished MP3.

  part_cues(lines, transcript)      one take: [[speaker, text], ...] as written + Whisper's segments -> [{t, s, x}], t from the take's start
  even_cues(lines, dur)             the fallback when a take was never heard: sentences spread over the take by their length
  lead_trim(wav)                    how much silence the mix cuts from the front of a take (podcast_core.TRIM_AF), so the times stay true
  episode_cues(items, segs, leads)  every take's cues moved onto the episode's own clock (the running order from podcast_core.timeline)

A cue is {t: seconds from the start of the MP3, s: who is speaking, x: the sentence as written}. The text is the SCRIPT's, never
Whisper's: Whisper only supplies the times. Pure, except lead_trim which reads a WAV.
"""
from __future__ import annotations

import difflib
import re

import podcast_vv as V

NAMES = {'CLIP': 'Helix', 'HELIX': 'Helix', 'GUEST': 'Guest'}
TRIM_KEEP_S, TRIM_DB = 0.02, -45.0        # podcast_core.TRIM_AF: silence below -45 dB is cut from the front, 0.02 s of it kept


def name(speaker: str) -> str:
    s = str(speaker or '').strip().upper()
    return NAMES.get(s) or (s.title() if s else 'Host')


def sentences(text: str) -> list[str]:
    """The text in sentences, split after . ! ? (and their closing quote) before a capital, a digit or a quote. Short texts stay whole."""
    t = ' '.join(str(text or '').split())
    if not t:
        return []
    out = [x.strip() for x in re.split(r'(?:(?<=[.!?])|(?<=[.!?]["\')\]]))\s+(?=["\'(\[]?[A-Z0-9])', t) if x and x.strip()]
    merged = []
    for s in out:                              # "No." / "Right." ride with what follows only when they are a fragment of one or two letters
        if merged and len(merged[-1]) < 3:
            merged[-1] = f'{merged[-1]} {s}'
        else:
            merged.append(s)
    return merged


def heard_tokens(transcript: list) -> list[tuple[str, float, float]]:
    """[(word, start, end)] from Whisper's segments: its own word times when the segment carries them, else the segment's words spread evenly."""
    out = []
    for seg in transcript or []:
        ws = seg.get('words') if isinstance(seg, dict) else None
        if ws:
            for w in ws:
                try:
                    a, b, txt = float(w[0]), float(w[1]), str(w[2])
                except (TypeError, ValueError, IndexError):
                    continue
                for tok in V.words(txt):
                    out.append((tok, a, max(a, b)))
            continue
        toks = V.words(seg.get('text', '')) if isinstance(seg, dict) else []
        try:
            a, b = float(seg.get('start', 0)), float(seg.get('end', 0))
        except (TypeError, ValueError, AttributeError):
            continue
        n = len(toks)
        for i, tok in enumerate(toks):
            out.append((tok, a + (b - a) * i / n, a + (b - a) * (i + 1) / n))
    return out


def _fill(times: list, lo: float, hi: float) -> list[float]:
    """The unmatched positions take a time on the straight line between their matched neighbours; the ends lean on lo and hi. Never runs backwards."""
    n = len(times)
    known = [i for i, t in enumerate(times) if t is not None]
    out = list(times)
    if not known:
        return [lo + (hi - lo) * i / max(1, n) for i in range(n)]
    for i in range(known[0]):
        out[i] = lo + (times[known[0]] - lo) * i / max(1, known[0])
    for a, b in zip(known, known[1:]):
        for i in range(a + 1, b):
            out[i] = times[a] + (times[b] - times[a]) * (i - a) / (b - a)
    last = known[-1]
    for i in range(last + 1, n):
        out[i] = times[last] + (hi - times[last]) * (i - last) / max(1, n - last)
    run = lo
    for i in range(n):
        run = max(run, out[i])
        out[i] = run
    return out


def part_cues(lines: list, transcript: list) -> list[dict]:
    """One take's cues, times from the start of the take. lines: [[speaker, text as written], ...] in the order they are said."""
    sents = [(who, s) for who, txt in lines or [] for s in sentences(txt)]
    if not sents:
        return []
    heard = heard_tokens(transcript)
    if not heard:
        return []
    a, first = [], []                          # the script's words, and where each sentence's first word sits among them
    for _, s in sents:
        first.append(len(a))
        a += V.words(s) or ['']
    b = [h[0] for h in heard]
    times = [None] * len(a)
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            times[blk.a + k] = heard[blk.b + k][1]
    t = _fill(times, min(heard[0][1], 0.0) if heard else 0.0, heard[-1][2])
    return [{'t': round(t[first[i]], 2), 's': name(who), 'x': s} for i, (who, s) in enumerate(sents)]


def even_cues(lines: list, dur: float) -> list[dict]:
    """No times were heard for this take: its sentences are spread over it by their length. Right about who, roughly right about when."""
    sents = [(who, s) for who, txt in lines or [] for s in sentences(txt)]
    total = sum(len(s) for _, s in sents)
    if not sents or total <= 0:
        return []
    out, run = [], 0
    for who, s in sents:
        out.append({'t': round(max(0.0, float(dur)) * run / total, 2), 's': name(who), 'x': s})
        run += len(s)
    return out


def lead_trim(path) -> float:
    """Seconds the mix cuts from the front of this take (silence under -45 dB, all but 0.02 s of it). 0.0 when the file cannot be read."""
    try:
        import numpy as np
        import podcast_audio as PA
        a, sr = PA.read_wav(path)
        loud = np.flatnonzero(np.abs(a) > 10 ** (TRIM_DB / 20))
        return round(max(0.0, (int(loud[0]) / sr if len(loud) else 0.0) - TRIM_KEEP_S), 3)
    except Exception:
        return 0.0


def episode_cues(items: list[dict], segs: list[dict], leads: list[float] | None = None) -> list[dict]:
    """Every take's cues on the episode's clock. items: podcast_core.timeline's running order ({kind: 'line', index, start, dur});
    segs[index] carries 'cues' (heard) or 'lines' (as written) or just speaker and text; leads[index] is that take's front trim."""
    out = []
    for it in items or []:
        if it.get('kind') != 'line':
            continue
        i, start, dur = it['index'], float(it['start']), float(it['dur'])
        seg = segs[i] if i < len(segs) else {}
        lines = seg.get('lines') or [[seg.get('speaker'), seg.get('text')]]
        lead = float(leads[i]) if leads and i < len(leads) else 0.0
        cues = seg.get('cues') or None
        if cues:
            rel = [{**c, 't': float(c['t']) - lead} for c in cues]
            if rel[-1]['t'] > dur + 2.0 or rel[-1]['t'] < 0:      # the heard times do not fit this take (a swapped clip): fall back, never show wrong times
                rel = None
        else:
            rel = None
        if rel is None:
            rel = even_cues(lines, dur)
        for c in rel:
            out.append({'t': round(start + min(max(0.0, c['t']), max(0.0, dur - 0.05)), 2), 's': c['s'], 'x': c['x']})
    out.sort(key=lambda c: c['t'])
    return out


def speakers(cues: list[dict]) -> list[str]:
    seen = []
    for c in cues or []:
        if c['s'] not in seen:
            seen.append(c['s'])
    return seen
