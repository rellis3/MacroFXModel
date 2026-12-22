"""podcast_pace: long pauses inside a take are shortened, speech is never touched."""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import podcast_pace as PP  # noqa: E402

SR = 22050


def tone(secs, f=140.0, level=0.09):
    t = np.arange(int(secs * SR)) / SR
    a = sum((0.8 ** k) / k * np.sin(2 * np.pi * f * k * t) for k in range(1, 7))
    return (a / (np.abs(a).max() + 1e-9) * level).astype(np.float32)


def sil(secs):
    return np.zeros(int(secs * SR), dtype=np.float32)


def test_a_long_pause_is_capped():
    a = np.concatenate([tone(2), sil(1.5), tone(2)])
    b, st = PP.pace(a, SR)
    assert st['pauses'] == 1
    assert 1.2 < st['cut_s'] < 1.4, st
    assert abs(len(b) / SR - (4 + PP.CAP_S)) < 0.1, len(b) / SR


def test_a_short_pause_is_left_exactly_alone():
    a = np.concatenate([tone(2), sil(0.18), tone(2)])
    b, st = PP.pace(a, SR)
    assert st['pauses'] == 0 and st['cut_s'] == 0.0
    assert len(b) == len(a)


def test_speech_is_never_shortened():
    a = np.concatenate([tone(3), sil(2.0), tone(3)])
    b, _ = PP.pace(a, SR)
    speech_before = float((np.abs(a) > 0.01).sum())
    speech_after = float((np.abs(b) > 0.01).sum())
    assert speech_after >= speech_before * 0.999, (speech_before, speech_after)


def test_many_pauses_all_capped():
    parts = []
    for _ in range(5):
        parts += [tone(1.0), sil(0.9)]
    parts.append(tone(1.0))
    b, st = PP.pace(np.concatenate(parts), SR)
    assert st['pauses'] == 5
    assert abs(st['cut_s'] - 5 * (0.9 - PP.CAP_S)) < 0.3, st


def test_a_take_with_no_pause_is_returned_unchanged():
    a = tone(4)
    b, st = PP.pace(a, SR)
    assert st == {'cut_s': 0.0, 'pauses': 0}
    assert len(b) == len(a)


def test_silence_only_and_tiny_inputs_do_not_raise():
    for a in (sil(3), tone(0.05), np.zeros(10, dtype=np.float32)):
        b, st = PP.pace(a, SR)
        assert isinstance(st['pauses'], int) and len(b) >= 1


def test_the_cap_is_under_the_published_episode_maximum():
    # the shipped VibeVoice episode has no pause over 0.25 s; this must not reintroduce one
    assert PP.CAP_S < 0.25
