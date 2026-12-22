"""Local audio checks on a voiced podcast take (owner, 2026-12-22, after the 21 Dec episode).

Two faults got through to the published 21 Dec episode and neither existing check could see them:

  A SCREAM at 10m37s. A ~0.8 s burst 5.3x louder than the surrounding speech, followed by a dropout. The AudioSet noise
    score is recorded but deliberately never acted on (podcast_vv.NOISE_P: it could not pick a chapter to re-voice).
    Worse, that part had been re-voiced to fix a transcript error, and the transcript-only re-voice path threw the audio
    analysis away, so the take that shipped was never scanned at all.
  A VOICE CHANGE at about 6m01s. One host's lines came out in a different voice for ~11 s. The speaker mapping was
    RIGHT - the male/female order matched the script exactly - so this is VibeVoice losing the reference timbre inside a
    correct slot. Nothing in the pipeline compared a voice against itself, so nothing could have caught it.

Both checks here run on the laptop, on wav files that already exist, with numpy only: no GPU, no Modal call, no cost.
That matters, because the episode budget is at most two voicing calls and two transcription calls (podcast_vv docstring).

Neither check ever fails an episode on its own. They mark a part as worth re-voicing, and podcast_vv folds that into the
single re-voice call it already makes, keeping the new take only when it is better.
"""
from __future__ import annotations

import wave
from pathlib import Path

import numpy as np

BURST_X = 4.6           # a window this many times the take's median speech level is a burst.
                        # CALIBRATED 2026-12-22 on the published 21 Dec episode, 3,283 windows: the seven CLEAN parts peak at
                        # 3.0-4.4x (normal emphasis) and the part with the scream peaks at 5.34x. 4.6 sits in that gap. The first
                        # cut used 3.5x, which the episode survived only because a burst must also last BURST_MIN - but the same
                        # 3.5x flagged three ordinary emphatic moments in an 80 s bake-off excerpt. A false positive spends a paid
                        # re-voice, so the bar sits above the loudest clean moment seen rather than at the edge of it.
BURST_WIN = 0.25        # seconds per window
BURST_MIN = 0.5         # a burst must last at least this long to count (one window is a consonant, three is a scream)
DRIFT_LOW = 0.970       # cosine similarity below this, against the same pitch band pooled over the episode, is RECORDED.
                        # Calibrated on 21 Dec, 90 chunks: median 0.992, 5th pct 0.974, and the stretch the owner heard
                        # as a different voice was the worst of all at 0.959. The next chunk down is 0.963 though, so
                        # this separates poorly - it is a pointer for a human ear, never a reason to re-voice.
DRIFT_MIN_FRAMES = 60   # a band needs this many voiced frames before it is judged
DRIFT_CHUNK = 250       # voiced frames per window, about 5 s of speech: short enough to see an 11 s drift inside a 131 s part
PITCH_SPLIT = 155.0     # Hz: below is the low band, above the high band (the cast is two male, two female)


def read_wav(path) -> tuple[np.ndarray, int]:
    with wave.open(str(path)) as w:
        sr, n, ch = w.getframerate(), w.getnframes(), w.getnchannels()
        a = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    if ch == 2:
        a = a.reshape(-1, 2).mean(1)
    return a, sr


def bursts(path, x: float = BURST_X, win: float = BURST_WIN, min_len: float = BURST_MIN) -> list:
    """[[start_s, times_median], ...] for stretches far louder than the take's own speech. Empty when the take is clean."""
    a, sr = read_wav(path)
    w = max(1, int(win * sr))
    if len(a) < w * 4:
        return []
    rms = np.sqrt(np.array([(a[i:i + w] ** 2).mean() for i in range(0, len(a) - w, w)]))
    speech = rms[rms > 0.005]
    if speech.size < 10:
        return []
    med = float(np.median(speech))
    if med <= 0:
        return []
    hot = rms > med * x
    out, run = [], []
    for i, h in enumerate(list(hot) + [False]):
        if h:
            run.append(i)
            continue
        if len(run) * win >= min_len:
            peak = float(rms[run].max() / med)
            out.append([round(run[0] * win, 1), round(peak, 2)])
        run = []
    return out


def _band_envelope(seg: np.ndarray, sr: int, nb: int = 24) -> np.ndarray | None:
    """A crude timbre fingerprint: the mean log-mel envelope of the voiced frames, mean-removed and unit length."""
    fl, hop = int(0.04 * sr), int(0.02 * sr)
    if len(seg) < fl * 2:
        return None
    edges = np.linspace(2595 * np.log10(1 + 80 / 700), 2595 * np.log10(1 + 7000 / 700), nb + 2)
    hz = 700 * (10 ** (edges / 2595) - 1)
    bins = np.floor((fl + 1) * hz / sr).astype(int)
    acc = []
    for i in range(0, len(seg) - fl, hop):
        x = seg[i:i + fl]
        if np.sqrt((x ** 2).mean()) < 0.03:
            continue
        X = np.abs(np.fft.rfft(x * np.hanning(fl))) ** 2
        acc.append(np.log(np.array([X[bins[k]:bins[k + 2]].sum() for k in range(nb)]) + 1e-10))
    if len(acc) < 30:
        return None
    v = np.mean(acc, 0)
    v = v - v.mean()
    n = np.linalg.norm(v)
    return v / n if n > 0 else None


def _pitch(x: np.ndarray, sr: int, lo: int = 60, hi: int = 320) -> float | None:
    """Autocorrelation f0 of one frame, or None when it is not clearly voiced."""
    if np.sqrt((x ** 2).mean()) < 0.02:
        return None
    x = x - x.mean()
    c = np.correlate(x, x, 'full')[len(x) - 1:]
    a0, b0 = sr // hi, sr // lo
    if b0 >= len(c) or c[0] <= 0:
        return None
    k = int(np.argmax(c[a0:b0])) + a0
    return sr / k if c[k] > 0.3 * c[0] else None


def _voiced_frames(path):
    """[(t_seconds, frame), ...] per pitch band for one take."""
    a, sr = read_wav(path)
    fl, hop = int(0.04 * sr), int(0.02 * sr)
    out = {'low': [], 'high': []}
    for i in range(0, max(0, len(a) - fl), hop):
        f = _pitch(a[i:i + fl], sr)
        if f is None:
            continue
        out['low' if f < PITCH_SPLIT else 'high'].append((i / sr, a[i:i + fl]))
    return out, sr


def voice_drift(paths: list, low: float = DRIFT_LOW, chunk: int = DRIFT_CHUNK) -> list:
    """[[part_index, band, start_s, similarity], ...]: stretches whose voice does not match that band elsewhere.

    WINDOWED on purpose. A whole-take average cannot see this fault: on 21 Dec the drifted voice was ~11 s inside a
    131 s part, and pooling the part washed it out completely (the part scored normal). The comparison is against the
    episode's pooled reference for that band, so one bad stretch cannot drag the reference with it.

    RECORDED, NOT ACTED ON (2026-12-22). On the 21 Dec episode this ranks the real fault FIRST of 90 chunks (0.959),
    but the next chunk down is 0.963 and the 5th percentile is 0.974 - too thin a gap to re-voice on without risking
    throwing away good takes. It is logged so the owner can see it and so a threshold can be set from more episodes.
    """
    F = [_voiced_frames(p) for p in paths]
    sr = F[0][1] if F else 16000
    out = []
    for band in ('low', 'high'):
        pooled = [x for fr, _ in F for _, x in fr[band]]
        if len(pooled) < DRIFT_MIN_FRAMES * 3:
            continue
        ref = _band_envelope(np.concatenate(pooled), sr)
        if ref is None:
            continue
        for i, (fr, _) in enumerate(F):
            lst = fr[band]
            for s0 in range(0, max(0, len(lst) - chunk), chunk):
                seg = lst[s0:s0 + chunk]
                env = _band_envelope(np.concatenate([x for _, x in seg]), sr)
                if env is None:
                    continue
                sim = float(np.dot(env, ref))
                if sim < low:
                    out.append([i, band, round(seg[0][0], 1), round(sim, 3)])
    return out


def note(paths: list) -> dict:
    """Both checks for a whole episode.

    'parts' is what podcast_vv may re-voice, and it holds BURSTS ONLY: the burst check is calibrated and specific
    (the 21 Dec scream was 5.3x the take's own median against a clean baseline), while drift is still record-only.
    """
    b = {}
    for i, p in enumerate(paths):
        try:
            hit = bursts(p)
        except Exception:
            hit = []
        if hit:
            b[i] = hit
    try:
        d = voice_drift(paths)
    except Exception:
        d = []
    return {'bursts': b, 'drift': d, 'parts': sorted(b)}
