"""podcast_vv: the script's lines grouped into VibeVoice parts, speakers numbered per part, the old two-voice names mapped onto the cast."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import podcast_vv as vv  # noqa: E402


def test_seats_and_aliases():
    assert vv.seat('HOST') == 'SOPHIE' and vv.seat('ANALYST') == 'TOM' and vv.seat('graham') == 'GRAHAM'
    assert vv.seat('nobody') == 'SOPHIE'


def test_parts_one_per_chapter_speakers_numbered_in_order():
    segs = [
        {'speaker': 'TOM', 'chapter': 'Intro', 'text': 'Right, gamma.'},
        {'speaker': 'SOPHIE', 'chapter': 'Intro', 'text': 'Go on’ then.'},
        {'speaker': 'TOM', 'chapter': 'Intro', 'text': 'Dealers hedge.'},
        {'speaker': 'GRAHAM', 'chapter': 'Doubts', 'text': 'How do we know?'},
        {'speaker': 'HOST', 'chapter': 'Doubts', 'text': ''},
    ]
    ps = vv.parts(segs)
    assert [p['chapter'] for p in ps] == ['Intro', 'Doubts']
    assert ps[0]['script'] == "Speaker 1: Right, gamma.\nSpeaker 2: Go on' then.\nSpeaker 1: Dealers hedge."
    assert ps[0]['voices'] == [vv.CAST['TOM'], vv.CAST['SOPHIE']] and ps[0]['speaker'] == 'TOM'
    assert ps[1]['script'] == 'Speaker 1: How do we know?' and ps[1]['voices'] == [vv.CAST['GRAHAM']]


def test_long_chapter_split():
    line = ' '.join(['word'] * 700)
    ps = vv.parts([{'speaker': 'TOM', 'chapter': 'A', 'text': line} for _ in range(4)])
    assert len(ps) == 4 and all(p['chapter'] == 'A' for p in ps)      # 2026-12-20: takes of ~550 words; a single turn is never cut, so one line a take


def test_not_ready_without_venv(tmp_path):
    assert vv.ready(tmp_path) is False


def test_hosts_and_describe():
    segs = [{'speaker': 'HOST'}, {'speaker': 'quant'}, {'speaker': 'GUEST'}, {'speaker': 'Sophie'}, {'speaker': 'SCEPTIC'}]
    assert vv.hosts(segs) == ['Sophie', 'Tom', 'Graham']
    assert vv.describe([{'title': 'Why gold pays nothing'}, {'title': 'Where it trades'}, {'title': 'What to watch'}]) == 'In this episode: Why gold pays nothing, Where it trades and What to watch.'
    assert vv.describe([]) == ''


def test_check_ignores_number_format_and_contractions():
    q = vv.check('Dollar Canada jumped 0.33 percent in the first five minutes, that is the Canadian dollar weaker.',
                 [{'text': "Dollar Canada jumped 0.33% in the first 5 minutes, that's the Canadian dollar weaker."}])
    assert q['ok'] and q['ratio'] == 1.0


def test_check_catches_ad_lib_and_babble():
    q = vv.check('The rate was held at 2.75 percent, as most had pencilled in.', [{'text': 'The rate was held at 2.75 percent, shit, as most had pencilled in.'}])
    assert not q['ok'] and any('ad-libbed: shit' in x for x in q['issues'])
    q = vv.check('Gold pays nothing, so it competes with bonds that do.', [{'text': 'Gold pays nothing, all rage you please do for rife, so it competes with bonds that do.'}])
    assert not q['ok']


def _fake_modal(heard_by_round, music_by_round=None):
    """A stand-in for the Modal runs: voicing writes dummy WAVs, transcription returns heard_by_round[n] (n = which transcription call)."""
    import json as _j
    calls = {'voice': [], 'tr': 0}

    def run(tts_dir, args, timeout):
        class R: returncode, stdout, stderr = 0, '', ''
        if args[0].endswith('vibevoice_modal.py'):
            spec, out = Path(args[args.index('--script') + 1]), Path(args[args.index('--out') + 1])
            ps = _j.loads(spec.read_text(encoding='utf-8'))
            calls['voice'].append(ps)
            for i in range(len(ps)):
                (out / f'part_{i:03d}.wav').write_bytes(b'x' * 2000)
            (out / 'done.json').write_text(_j.dumps({'parts': len(ps), 'gen_s': 1, 'attn': 'x'}))
        else:
            out = Path(args[args.index('--out') + 1])
            out.write_text(_j.dumps(heard_by_round[calls['tr']]), encoding='utf-8')
            if '--music' in args and music_by_round is not None:
                out.with_suffix('.music.json').write_text(_j.dumps(music_by_round[calls['tr']]), encoding='utf-8')
            calls['tr'] += 1
        return R()
    return run, calls


SEGS = [{'speaker': 'SOPHIE', 'chapter': 'A', 'text': 'The rate was held at 2.75 percent.'}, {'speaker': 'TOM', 'chapter': 'A', 'text': 'Pretty much what people had pencilled in.'},
        {'speaker': 'HANNAH', 'chapter': 'B', 'text': 'The press conference is at 15:30 London time.'}]
GOOD_A = [{'text': 'The rate was held at 2.75 percent. Pretty much what people had pencilled in.'}]
GOOD_B = [{'text': 'The press conference is at 15:30 London time.'}]
BAD_B = [{'text': 'The press conference, bloody hell, is at 15:30 London time.'}]


def test_render_revoices_only_the_failed_chapter(tmp_path, monkeypatch):
    run, calls = _fake_modal([[GOOD_A, BAD_B], [GOOD_B]])
    monkeypatch.setattr(vv, '_modal', run)
    clips, segs = vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: None)
    assert len(calls['voice']) == 2 and len(calls['voice'][1]) == 1 and calls['voice'][1][0][2] == 1.6   # one chapter re-voiced, with its own cfg
    assert clips[0].parent.name == 'vv' and clips[1].parent.name == 'vv_redo'
    assert [s['chapter'] for s in segs] == ['A', 'B']


def test_render_raises_when_the_revoice_still_fails(tmp_path, monkeypatch):
    run, calls = _fake_modal([[GOOD_A, BAD_B], [BAD_B]])
    monkeypatch.setattr(vv, '_modal', run)
    try:                                                                                                 # pytest.raises without pytest (CI's runner has none)
        vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: None)
    except RuntimeError as e:
        assert 'still not as written' in str(e), str(e)
    else:
        raise AssertionError('render did not raise when the re-voice still failed')
    assert len(calls['voice']) == 2                                                                      # never a third paid call


def test_render_clean_episode_voices_once(tmp_path, monkeypatch):
    run, calls = _fake_modal([[GOOD_A, GOOD_B]])
    monkeypatch.setattr(vv, '_modal', run)
    vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: None)
    assert len(calls['voice']) == 1 and calls['tr'] == 1


def test_check_reads_spelled_out_names_as_one_word():
    # 9 Dec 2026: the FOMC flash fell back to the free voices because "H.E.L.I.X." was five words against Whisper's one
    s = 'That is the H.E.L.I.X. podcast for Wednesday 9 December. Everything in this programme was description and education.'
    for heard in ('HLX', 'hlax', 'Helix'):
        assert vv.check(s, [{'text': f'That is the {heard} podcast for Wednesday 9 December. Everything in this programme was description and education.'}])['ok']


# THE MUSIC CHECK (2026-12-14): scores are [[t, p_music, p_speech], ...] one a second
QUIET = [[t, 0.02, 0.9] for t in range(8)]
SONG = [[0, 0.02, 0.9], [1, 0.5, 0.6], [2, 0.6, 0.6], [3, 0.4, 0.7], [4, 0.02, 0.9]]

def test_music_spans_needs_a_run():
    assert vv.music_spans(SONG) == [[1.0, 6.0]]
    assert vv.music_spans([[0, 0.9, 0], [1, 0.9, 0], [2, 0.1, 0], [3, 0.9, 0]]) == []      # two windows is not a run
    assert vv.music_spans(QUIET) == [] and vv.music_spans(None) == []


def test_render_revoices_a_chapter_with_made_up_music(tmp_path, monkeypatch):
    run, calls = _fake_modal([[GOOD_A, GOOD_B], [GOOD_B]], [[QUIET, SONG], [QUIET]])
    monkeypatch.setattr(vv, '_modal', run)
    clips, _ = vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: None)
    assert len(calls['voice']) == 2 and len(calls['voice'][1]) == 1
    assert clips[0].parent.name == 'vv' and clips[1].parent.name == 'vv_redo'


def test_render_keeps_the_first_take_when_the_music_stays(tmp_path, monkeypatch):
    run, calls = _fake_modal([[GOOD_A, GOOD_B], [GOOD_B]], [[QUIET, SONG], [SONG]])
    monkeypatch.setattr(vv, '_modal', run)
    clips, _ = vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: None)                            # music alone never fails the episode
    assert len(calls['voice']) == 2 and clips[1].parent.name == 'vv'


def test_render_one_revoice_call_for_words_and_music(tmp_path, monkeypatch):
    bad_a = [{'text': 'The rate, bloody hell, was held at 2.75 percent. Pretty much what people had pencilled in.'}]
    run, calls = _fake_modal([[bad_a, GOOD_B], [GOOD_A, GOOD_B]], [[QUIET, SONG], [QUIET, QUIET]])
    monkeypatch.setattr(vv, '_modal', run)
    clips, _ = vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: None)
    assert len(calls['voice']) == 2 and len(calls['voice'][1]) == 2                                # both chapters in the one re-voice
    assert clips[0].parent.name == 'vv_redo' and clips[1].parent.name == 'vv_redo'


def test_render_goes_on_when_the_music_check_cannot_run(tmp_path, monkeypatch):
    run, calls = _fake_modal([[GOOD_A, GOOD_B]])                                                    # no music file written
    monkeypatch.setattr(vv, '_modal', run)
    vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: None)
    assert len(calls['voice']) == 1


def test_clean_says_helix_as_a_word():
    # owner 2026-12-14: VibeVoice read the dotted / capital name as letters; it gets the plain word, sentence stops kept
    assert vv.clean("Welcome to H.E.L.I.X. It's Monday") == "Welcome to Helix. It's Monday"
    assert vv.clean('That is the H.E.L.I.X. podcast') == 'That is the Helix podcast'
    assert vv.clean('this is H.E.L.I.X., the weekly') == 'this is Helix, the weekly'
    assert vv.clean('This is HELIX The Weekly') == 'This is Helix The Weekly'
    assert vv.parts([{'speaker': 'SOPHIE', 'chapter': 'x', 'text': 'Thanks for listening to H.E.L.I.X.'}])[0]['script'].endswith('listening to Helix.')


def test_long_chapter_split_evenly_at_turns():
    # owner 2026-12-20: takes of about 3 minutes at most; a long chapter is split evenly, only between speaker turns
    line = ' '.join(['word'] * 100)
    segs = [{'speaker': 'TOM' if i % 2 else 'SOPHIE', 'chapter': 'Lesson', 'text': line} for i in range(14)] + [{'speaker': 'TOM', 'chapter': 'Bye', 'text': 'Bye now.'}]
    ps = vv.parts(segs)
    lesson = [p for p in ps if p['chapter'] == 'Lesson']
    assert len(lesson) == 3 and [len(p['text'].split()) for p in lesson] == [500, 500, 400]
    assert all(len(p['text'].split()) <= vv.MAX_PART_WORDS for p in lesson)
    assert ps[-1]['chapter'] == 'Bye' and len(ps) == 4
    assert vv.parts([{'speaker': 'TOM', 'chapter': 'A', 'text': line}])[0]['text'] == line      # a short chapter stays one take


def test_noise_note_records_only_high_windows():
    assert vv.noise_note([[0.0, 0.01, 0.9, 0.02, 5], [1.0, 0.01, 0.9, 0.31, 6], [2.0, 0.0, 0.9, 0.16, 9]]) == {'windows': 2, 'top': [[1.0, 0.31], [2.0, 0.16]]}
    assert vv.noise_note([[0.0, 0.01, 0.9]]) == {'windows': 0, 'top': []}        # older rows without the noise score



# ── the 21 Dec episode: a scream shipped because the take that replaced a transcript failure was never scanned ──

def test_a_burst_joins_the_single_revoice_call_and_the_budget_holds(tmp_path, monkeypatch):
    run, calls = _fake_modal([[GOOD_A, GOOD_B], [GOOD_B]])
    monkeypatch.setattr(vv, '_modal', run)
    # every word is right; chapter B merely screams
    monkeypatch.setattr(vv.PA, 'note', lambda clips: {'bursts': {1: [[23.5, 5.3]]}, 'drift': [], 'parts': [1]})
    monkeypatch.setattr(vv.PA, 'bursts', lambda p: [] if 'redo' in str(p) else [[23.5, 5.3]])
    said = []
    clips, segs = vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: said.append(' '.join(str(x) for x in a)))
    assert len(calls['voice']) == 2, 'a burst must ride the re-voice call that already exists'
    assert clips[1].parent.name == 'vv_redo', 'the quieter take should have been kept'
    assert any('burst check' in s for s in said)
    assert any('kept the new take' in s for s in said)


def test_a_transcript_revoice_scans_the_take_that_replaces_it(tmp_path, monkeypatch):
    """THE 21 DEC HOLE: the words were fixed, and nothing looked at the audio that came back."""
    run, calls = _fake_modal([[GOOD_A, BAD_B], [GOOD_B]])
    monkeypatch.setattr(vv, '_modal', run)
    monkeypatch.setattr(vv.PA, 'note', lambda clips: {'bursts': {}, 'drift': [], 'parts': []})
    seen = []

    def _bursts(p):
        seen.append(str(p))
        return [[23.5, 5.3]] if 'redo' in str(p) else []
    monkeypatch.setattr(vv.PA, 'bursts', _bursts)
    said = []
    vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: said.append(' '.join(str(x) for x in a)))
    assert any('redo' in s for s in seen), 'the replacement take was never scanned'
    assert any('still has 1 burst' in s for s in said), f'the burst in the replacement take was not reported: {said}'
    assert len(calls['voice']) == 2


def test_drift_is_recorded_but_never_revoiced(tmp_path, monkeypatch):
    run, calls = _fake_modal([[GOOD_A, GOOD_B]])
    monkeypatch.setattr(vv, '_modal', run)
    monkeypatch.setattr(vv.PA, 'note', lambda clips: {'bursts': {}, 'drift': [[1, 'low', 0.3, 0.959]], 'parts': []})
    said = []
    vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: said.append(' '.join(str(x) for x in a)))
    assert len(calls['voice']) == 1, 'drift must not spend a paid voicing call'
    assert any('voice drift (recorded, not acted on)' in s for s in said)


def test_a_broken_local_check_never_stops_an_episode(tmp_path, monkeypatch):
    run, calls = _fake_modal([[GOOD_A, GOOD_B]])
    monkeypatch.setattr(vv, '_modal', run)

    def boom(clips):
        raise OSError('no numpy today')
    monkeypatch.setattr(vv.PA, 'note', boom)
    said = []
    clips, segs = vv.render(SEGS, tmp_path, tmp_path, log=lambda *a: said.append(' '.join(str(x) for x in a)))
    assert len(clips) == 2 and len(calls['voice']) == 1
    assert any('could not run' in s for s in said)
