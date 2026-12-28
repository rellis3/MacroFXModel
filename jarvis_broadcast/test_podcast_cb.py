"""The podcast's voice engine (owner, 2026-12-22: Chatterbox for all podcasts; 2026-12-28: when it cannot run, HOLD the episode,
never publish on VibeVoice or Edge in its place). No GPU here: the Modal run and Whisper are faked."""
import json
import os
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import podcast_build as pb  # noqa: E402
import podcast_cb as cb  # noqa: E402
import podcast_vv as V  # noqa: E402


def test_chatterbox_is_the_default_and_a_missing_setup_holds():
    assert pb.voice_engine({}, cb_ready=True, vv_ready=True) == 'chatterbox'
    # VibeVoice set up and Chatterbox not: still never VibeVoice by default; the episode is held
    assert pb.voice_engine({}, cb_ready=False, vv_ready=True) == 'hold'
    assert pb.voice_engine({'HELIX_PODCAST_ENGINE': 'chatterbox'}, cb_ready=False, vv_ready=False) == 'hold'


def test_other_voices_only_when_chosen_by_hand():
    assert pb.voice_engine({'HELIX_PODCAST_ENGINE': 'vibevoice'}, cb_ready=True, vv_ready=True) == 'vibevoice'
    assert pb.voice_engine({'HELIX_PODCAST_ENGINE': 'vibevoice'}, cb_ready=True, vv_ready=False) == 'hold'
    assert pb.voice_engine({'HELIX_PODCAST_ENGINE': 'edge'}, cb_ready=True, vv_ready=True) == 'edge'
    assert pb.voice_engine({'HELIX_PODCAST_EDGE': '1'}, cb_ready=True, vv_ready=True) == 'edge'


def test_the_builder_never_falls_back_to_edge_on_its_own():
    src = Path(pb.__file__).read_text(encoding='utf-8')
    i = src.index("if eng == 'chatterbox':")
    block = src[i:src.index('segs = mix_segs', i)]
    # a Chatterbox failure raises (held, failure note), it does not leave clips None for the Edge branch
    assert "raise RuntimeError(f'HELD, not published: Chatterbox could not voice" in block


def test_parts_carry_speakable_lines_and_the_written_text():
    segs = [{'speaker': 'HOST', 'chapter': 'Welcome', 'text': 'Welcome to H.E.L.I.X. The verdict was NULL.'},
            {'speaker': 'GRAHAM', 'chapter': 'Welcome', 'text': 'It ran 2819 days.'},
            {'speaker': 'TOM', 'chapter': 'Next', 'text': 'Monday 21 December.'}]
    ps = cb.parts(segs)
    assert [p['chapter'] for p in ps] == ['Welcome', 'Next']
    assert ps[0]['lines'][0] == ['SOPHIE', 'Welcome to Helix. The verdict was null.']
    assert 'two thousand eight hundred and nineteen' in ps[0]['lines'][1][1]
    assert ps[0]['text'].startswith('Welcome to Helix.') and '2819' in ps[0]['text']     # the check compares with the script as written
    j = cb.job(ps, 3)
    assert j['refs'] == {'SOPHIE': V.CAST['SOPHIE'], 'GRAHAM': V.CAST['GRAHAM'], 'TOM': V.CAST['TOM']}
    assert all(p['seed'] == 3 for p in j['parts'])


def test_pick_keeps_the_better_take():
    ok, bad = {'ok': True, 'ratio': 0.9, 'bursts': []}, {'ok': False, 'ratio': 0.95, 'bursts': []}
    assert cb.pick(bad, ok) == 'second' and cb.pick(ok, bad) == 'first'
    assert cb.pick({'ok': True, 'bursts': [1], 'ratio': 0.9}, {'ok': True, 'bursts': [], 'ratio': 0.8}) == 'second'
    assert cb.pick({'ok': False, 'ratio': 0.7}, {'ok': False, 'ratio': 0.6}) == 'first'


def _tone(path, secs=1.0, sr=24000):
    t = np.arange(int(secs * sr)) / sr
    a = (0.2 * np.sin(2 * np.pi * 220 * t) * 32767).astype(np.int16)
    with wave.open(str(path), 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(a.tobytes())


def _fake_modal(calls):
    def run(tts_dir, args, timeout):
        calls.append(args)
        out = Path(args[args.index('--out') + 1])
        if '--spec' in args:
            n = len(json.loads(Path(args[args.index('--spec') + 1]).read_text(encoding='utf-8'))['parts'])
            for i in range(n):
                _tone(out / f'part_{i:03d}.wav')
            (out / 'done.json').write_text(json.dumps({'parts': n, 'gen_s': 1}))
        else:                                             # whisper: say the second chapter wrong on every take
            clips = json.loads(Path(args[args.index('--audio') + 1]).read_text(encoding='utf-8'))
            res = Path(args[args.index('--out') + 1])
            res.write_text(json.dumps([[{'text': 'something else entirely was said here instead'}] if 'redo' in c or i == 1 else [{'text': TEXT[i]}]
                                       for i, c in enumerate(clips)]))
        return type('R', (), {'returncode': 0, 'stdout': '', 'stderr': ''})()
    return run


TEXT = ['Welcome to the show today.', 'The second chapter is here.']


def test_a_chapter_that_fails_twice_stays_on_chatterbox():
    calls, logs = [], []
    orig = V._modal
    V._modal = _fake_modal(calls)
    try:
        with tempfile.TemporaryDirectory() as d:
            segs = [{'speaker': 'HOST', 'chapter': 'A', 'text': TEXT[0]}, {'speaker': 'TOM', 'chapter': 'B', 'text': TEXT[1]}]
            clips, out_segs, summ = cb.render(segs, Path(d), Path(d), log=logs.append)
            assert len(clips) == 2 and all(Path(c).exists() for c in clips)
            assert summ == {'engine': 'chatterbox', 'checked': True, 'still': ['B']}
            assert [s['chapter'] for s in out_segs] == ['A', 'B']
            voiced = [a for a in calls if '--spec' in a]
            assert len(voiced) == 2                         # the episode, then ONE re-voice of the failing chapter
            redo = json.loads(Path(voiced[1][voiced[1].index('--spec') + 1]).read_text(encoding='utf-8'))
            assert len(redo['parts']) == 1 and redo['parts'][0]['seed'] == cb.RETRY_SEED
    finally:
        V._modal = orig


def test_a_modal_failure_raises_so_the_builder_holds():
    orig = V._modal
    V._modal = lambda *a, **k: type('R', (), {'returncode': 1, 'stdout': '', 'stderr': 'no GPU'})()
    try:
        with tempfile.TemporaryDirectory() as d:
            try:
                cb.render([{'speaker': 'HOST', 'chapter': 'A', 'text': 'Hello there.'}], Path(d), Path(d), log=lambda m: None)
                raise AssertionError('should have raised')
            except RuntimeError as e:
                assert 'Chatterbox Modal run failed' in str(e)
    finally:
        V._modal = orig


def test_the_clip_is_introduced_by_a_host_then_plays_then_the_hosts_carry_on():
    import podcast_core as pc
    segs = [{'speaker': 'SOPHIE', 'chapter': 'Welcome', 'text': 'hi'},
            {'speaker': 'TOM', 'chapter': "The week's argument", 'text': 'On Wednesday morning the story was'},
            {'speaker': 'SOPHIE', 'chapter': "The week's argument", 'text': 'What would have shown it wrong'}]
    k = pc.argument_index(segs)
    assert k == 1 and pc.intro_speaker(segs, k) == 'SOPHIE'          # the second voice introduces, the first line's host carries on
    line = pc.clip_intro('2026-12-23')
    assert line == "Here's how Helix put it on Wednesday's morning video."
    c2, s2 = pc.splice_clip(['l0', 'l1', 'l2'], segs, 'clip.wav', 'the story', intro={'clip': 'intro.wav', 'text': line, 'speaker': 'SOPHIE'})
    assert c2 == ['l0', 'intro.wav', 'clip.wav', 'l1', 'l2']
    assert [s['speaker'] for s in s2] == ['SOPHIE', 'SOPHIE', 'CLIP', 'TOM', 'SOPHIE']
    assert all(s['chapter'] == "The week's argument" for s in s2[1:4])   # after the stinger, inside the chapter
    one = [{'speaker': 'TOM', 'chapter': "The week's argument", 'text': 'x'}]
    assert pc.intro_speaker(one, 0) == 'TOM'


def test_a_stock_market_record_is_never_the_weeks_clip():
    import podcast_core as pc
    from broadcast_core import is_stock_story
    assert is_stock_story("Measured against each market's own typical day, the largest move was in Hang Seng. This is the plain record of what moved and when.")
    assert not is_stock_story('Credit spreads have widened to a one-year high while equities are sold.')
    names = ['morning-thesis-2026-12-23.wav', 'morning-thesis-2026-12-24.wav']
    from datetime import date
    assert pc.thesis_clip_for(names, date(2026, 12, 27), skip={'2026-12-23'}) == '2026-12-24'
    assert pc.thesis_clip_for(names, date(2026, 12, 27), skip={'2026-12-23', '2026-12-24'}) is None


def test_the_builder_drops_a_clip_it_cannot_introduce():
    with tempfile.TemporaryDirectory() as d:
        cdir = Path(d) / 'clips'; cdir.mkdir()
        _tone(cdir / 'morning-thesis-2026-12-23.wav')
        (cdir / 'morning-thesis-2026-12-23.json').write_text(json.dumps({'text': 'Credit spreads widened.'}))
        segs = [{'speaker': 'TOM', 'chapter': "The week's argument", 'text': 'x'}, {'speaker': 'SOPHIE', 'chapter': "The week's argument", 'text': 'y'}]
        orig = pb.OUT
        pb.OUT = Path(d)
        try:
            from datetime import date
            assert pb.with_thesis_clip(['a', 'b'], segs, date(2026, 12, 27)) == (['a', 'b'], segs)            # no intro voice: no clip
            c2, s2 = pb.with_thesis_clip(['a', 'b'], segs, date(2026, 12, 27), voice_intro=lambda t, w: f'intro-{w}.wav')
            assert c2[:2] == ['intro-SOPHIE.wav', cdir / 'morning-thesis-2026-12-23.wav'] and s2[0]['text'].startswith("Here's how Helix put it on Wednesday")
            (cdir / 'morning-thesis-2026-12-23.json').write_text(json.dumps({'text': 'Largest move. This is the plain record of what moved and when.'}))
            assert pb.with_thesis_clip(['a', 'b'], segs, date(2026, 12, 27), voice_intro=lambda t, w: 'i.wav') == (['a', 'b'], segs)   # stock story: no clip
        finally:
            pb.OUT = orig


def test_takes_voiced_from_the_same_job_are_reused():
    with tempfile.TemporaryDirectory() as d:
        out = Path(d)
        spec = json.dumps({'parts': [{'lines': [['SOPHIE', 'hi']], 'seed': 1}]})
        assert not cb.takes_reusable(out, spec, 1)
        (out / 'cb_parts.json').write_text(spec, encoding='utf-8'); (out / 'done.json').write_text(json.dumps({'parts': 1}))
        _tone(out / 'part_000.wav')
        assert cb.takes_reusable(out, spec, 1)
        assert not cb.takes_reusable(out, spec.replace('hi', 'hello'), 1)    # another script: voiced afresh
