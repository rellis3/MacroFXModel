"""podcast_audio: the local burst and voice-drift checks added after the 21 Dec episode shipped a scream and a voice change."""
import sys
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import podcast_audio as PA  # noqa: E402

SR = 22050


def _write(path, a):
    with wave.open(str(path), 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())
    return path


def _voice(secs, f0=110.0, bright=1.0, level=0.08, seed=0):
    """A crude voiced tone with harmonics: f0 sets the pitch band, `bright` the timbre."""
    rng = np.random.default_rng(seed)
    t = np.arange(int(secs * SR)) / SR
    a = np.zeros_like(t)
    for k in range(1, 9):
        a += (bright ** k) / k * np.sin(2 * np.pi * f0 * k * t + rng.random())
    a = a / (np.abs(a).max() + 1e-9) * level
    return a * (0.8 + 0.2 * np.sin(2 * np.pi * 3 * t))      # a little amplitude movement so frames differ


def test_a_clean_take_has_no_bursts(tmp_path):
    p = _write(tmp_path / 'clean.wav', _voice(12))
    assert PA.bursts(p) == []


def test_a_scream_is_found_with_its_time_and_size(tmp_path):
    a = _voice(12)
    i = int(6 * SR)
    a[i:i + int(0.8 * SR)] *= 6.0                            # the 21 Dec scream was 5.3x, 0.8 s
    p = _write(tmp_path / 'scream.wav', a)
    hits = PA.bursts(p)
    assert len(hits) == 1, hits
    t, x = hits[0]
    assert 5.4 <= t <= 6.6, f'burst reported at {t}s, expected about 6s'
    assert x > PA.BURST_X, f'burst size {x} should exceed the threshold'


def test_one_loud_syllable_is_not_a_burst(tmp_path):
    a = _voice(12)
    i = int(6 * SR)
    a[i:i + int(0.2 * SR)] *= 6.0                            # shorter than BURST_MIN: a consonant, not a scream
    p = _write(tmp_path / 'blip.wav', a)
    assert PA.bursts(p) == []


def test_bursts_cope_with_silence_and_tiny_files(tmp_path):
    assert PA.bursts(_write(tmp_path / 'sil.wav', np.zeros(SR * 3))) == []
    assert PA.bursts(_write(tmp_path / 'tiny.wav', _voice(0.05))) == []


def test_drift_is_found_against_the_rest_of_the_episode(tmp_path):
    # five takes of the same voice, one of which changes timbre half way through
    paths = []
    for i in range(5):
        a = _voice(14, f0=110, bright=1.0, seed=i)
        if i == 3:
            half = len(a) // 2
            a[half:] = _voice(7, f0=110, bright=0.45, seed=99)   # same pitch, different timbre
        paths.append(_write(tmp_path / f'p{i}.wav', a))
    hits = PA.voice_drift(paths, low=0.99)
    assert hits, 'the drifted take was not found at all'
    assert any(h[0] == 3 for h in hits), f'expected part index 3, got {hits}'


def test_drift_is_quiet_when_every_take_matches(tmp_path):
    paths = [_write(tmp_path / f'q{i}.wav', _voice(14, f0=110, seed=i)) for i in range(5)]
    assert PA.voice_drift(paths) == []


def test_note_acts_on_bursts_only(tmp_path):
    a = _voice(14)
    a[int(6 * SR):int(6.8 * SR)] *= 6.0
    bad = _write(tmp_path / 'b.wav', a)
    ok = [_write(tmp_path / f'o{i}.wav', _voice(14, seed=i + 1)) for i in range(3)]
    n = PA.note([ok[0], bad, ok[1], ok[2]])
    assert 1 in n['bursts']
    assert n['parts'] == [1], 'only bursts may trigger a re-voice; drift is recorded only'
    assert isinstance(n['drift'], list)


def test_note_never_raises_on_a_broken_file(tmp_path):
    bad = tmp_path / 'notawav.wav'
    bad.write_bytes(b'not a wav at all')
    n = PA.note([bad])
    assert n == {'bursts': {}, 'drift': [], 'parts': []}
