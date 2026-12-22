"""Score a bake-off take: faults, voice steadiness, and prosody proxies (owner, 2026-12-22).

WHAT THIS CAN AND CANNOT MEASURE. It measures FAULTS objectively (bursts, a host's voice wandering) and reports
prosody proxies (pitch range, pace, pause spread) that correlate loosely with liveliness. It CANNOT measure
"lifelike" - that is the owner's ears. The numbers rank reliability; the listening page settles the rest.

  bursts            podcast_audio.bursts: a stretch far louder than the take's own speech (the 21 Dec scream).
  voice steadiness  with a per-line manifest, every line of ONE speaker is fingerprinted and compared with that
                    speaker's own median. A low worst-line score is a host changing voice mid-episode, which is the
                    fault the owner heard at 6m01s and which no engine should have.
  prosody           pitch range in semitones and words per minute: flat delivery shows up as a narrow pitch range.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import podcast_audio as PA  # noqa: E402


def _seg(a, sr, t0, t1):
    return a[int(t0 * sr):int(t1 * sr)]


def voice_steadiness(wav_path, manifest) -> dict:
    """Per speaker: how alike that speaker's own lines are. {'SOPHIE': {'worst': .., 'median': .., 'lines': n}}"""
    a, sr = PA.read_wav(wav_path)
    by = {}
    for m in manifest:
        env = PA._band_envelope(_seg(a, sr, m["start"], m["end"]), sr)
        if env is not None:
            by.setdefault(m["speaker"], []).append(env)
    out = {}
    for seat, envs in by.items():
        if len(envs) < 2:
            out[seat] = {"lines": len(envs), "worst": None, "median": None}
            continue
        ref = np.median(np.stack(envs), axis=0)
        ref = ref / (np.linalg.norm(ref) + 1e-9)
        sims = sorted(float(np.dot(e, ref)) for e in envs)
        out[seat] = {"lines": len(envs), "worst": round(sims[0], 3), "median": round(sims[len(sims) // 2], 3)}
    return out


def prosody(wav_path, manifest, words: int) -> dict:
    a, sr = PA.read_wav(wav_path)
    fl, hop = int(0.04 * sr), int(0.02 * sr)
    f0 = [p for i in range(0, max(0, len(a) - fl), hop) if (p := PA._pitch(a[i:i + fl], sr))]
    if len(f0) < 50:
        return {"pitch_semitones": None, "wpm": None}
    f0 = np.array(f0)
    lo, hi = np.percentile(f0, 10), np.percentile(f0, 90)
    speech = sum(m["end"] - m["start"] for m in manifest) or (len(a) / sr)
    return {"pitch_semitones": round(float(12 * np.log2(hi / lo)), 1),
            "wpm": round(words / (speech / 60.0)) if speech else None,
            "speech_s": round(speech, 1)}


def within_file(wav_path, chunk: int = 250) -> dict:
    """Manifest-free steadiness, so an engine that voices a whole conversation at once (VibeVoice) is judged the same
    way as one that voices line by line. Each pitch band is cut into windows and compared with that FILE's own band
    reference: the worst window is how far a voice wandered inside the take."""
    a, sr = PA.read_wav(wav_path)
    fl, hop = int(0.04 * sr), int(0.02 * sr)
    bands = {'low': [], 'high': []}
    for i in range(0, max(0, len(a) - fl), hop):
        f = PA._pitch(a[i:i + fl], sr)
        if f is None:
            continue
        bands['low' if f < PA.PITCH_SPLIT else 'high'].append((i / sr, a[i:i + fl]))
    out = {}
    for band, lst in bands.items():
        if len(lst) < chunk * 2:
            out[band] = None
            continue
        ref = PA._band_envelope(np.concatenate([x for _, x in lst]), sr)
        if ref is None:
            out[band] = None
            continue
        rows = []
        for s0 in range(0, len(lst) - chunk, chunk):
            seg = lst[s0:s0 + chunk]
            env = PA._band_envelope(np.concatenate([x for _, x in seg]), sr)
            if env is not None:
                rows.append((round(float(np.dot(env, ref)), 3), round(seg[0][0], 1)))
        out[band] = {'worst': min(rows)[0], 'at_s': min(rows)[1], 'windows': len(rows)} if rows else None
    return out


def score(wav_path, manifest, words: int) -> dict:
    b = PA.bursts(wav_path)
    st = voice_steadiness(wav_path, manifest)
    worst = [v["worst"] for v in st.values() if v["worst"] is not None]
    return {"bursts": b, "steadiness": st, "within": within_file(wav_path),
            "worst_line": round(min(worst), 3) if worst else None,
            "prosody": prosody(wav_path, manifest, words)}


if __name__ == "__main__":
    spec = json.load(open(sys.argv[1], encoding="utf-8"))
    rows = []
    for name, wav, man in [tuple(x.split("=", 2)) for x in sys.argv[2:]]:
        m = json.load(open(man, encoding="utf-8"))["manifest"] if man.endswith(".json") else json.load(open(man, encoding="utf-8"))
        rows.append((name, score(wav, m, spec["words"])))
    print(json.dumps(dict(rows), indent=1))
