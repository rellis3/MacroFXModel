"""Shorten over-long pauses INSIDE a voiced take (owner, 2026-12-22).

Why this exists. A line-by-line engine (Chatterbox) leaves pauses in the middle of its own lines: on the 21 Dec
episode 90.8 s of the 876 s was silence inside lines, against 15.6 s between them. Joining logic cannot reach that -
by the time the lines are being joined, the pause is already in the middle of a clip. The published VibeVoice episode
has a median pause of 0.15 s and nothing over 0.25 s, so this brings any take to the same shape.

It only ever SHORTENS silence. It never cuts speech, never changes pitch or speed, and leaves pauses already at or
under the cap exactly as they are, so a deliberate beat survives.
"""
from __future__ import annotations

import numpy as np

CAP_S = 0.22        # the longest pause kept, just under the 0.25 s maximum of the published episode
FLOOR_S = 0.12      # anything shorter than this is not heard as a pause and is left alone
WIN_S = 0.02        # resolution of the silence scan
REL = 0.08          # a window under this share of the take's median speech level counts as silence


def pace(a: np.ndarray, sr: int, cap_s: float = CAP_S, floor_s: float = FLOOR_S) -> tuple[np.ndarray, dict]:
    """Return (audio with long pauses shortened to cap_s, stats)."""
    a = np.asarray(a, dtype=np.float32).reshape(-1)
    w = max(1, int(WIN_S * sr))
    if len(a) < w * 10:
        return a, {'cut_s': 0.0, 'pauses': 0}
    rms = np.sqrt(np.array([(a[i:i + w] ** 2).mean() for i in range(0, len(a) - w, w)]))
    speech = rms[rms > 0.005]
    if speech.size < 10:
        return a, {'cut_s': 0.0, 'pauses': 0}
    quiet = rms < (float(np.median(speech)) * REL)

    runs, start = [], None
    for i, q in enumerate(list(quiet) + [False]):
        if q and start is None:
            start = i
        elif not q and start is not None:
            runs.append((start, i)); start = None

    keep, cut, n, prev = [], 0.0, 0, 0
    for s0, s1 in runs:
        dur = (s1 - s0) * WIN_S
        if dur <= max(floor_s, cap_s):
            continue                                     # short enough to leave exactly as it is
        # keep the pause's first cap_s, drop the rest; the cut is inside silence, so nothing is clipped
        keep.append(a[prev:int((s0 * WIN_S + cap_s) * sr)])
        prev = int(s1 * WIN_S * sr)
        cut += dur - cap_s
        n += 1
    keep.append(a[prev:])
    return (np.concatenate(keep) if n else a), {'cut_s': round(cut, 1), 'pauses': n}
