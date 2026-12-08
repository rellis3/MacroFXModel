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
    assert len(ps) == 2 and all(p['chapter'] == 'A' for p in ps)


def test_not_ready_without_venv(tmp_path):
    assert vv.ready(tmp_path) is False


def test_hosts_and_describe():
    segs = [{'speaker': 'HOST'}, {'speaker': 'quant'}, {'speaker': 'GUEST'}, {'speaker': 'Sophie'}, {'speaker': 'SCEPTIC'}]
    assert vv.hosts(segs) == ['Sophie', 'Tom', 'Graham']
    assert vv.describe([{'title': 'Why gold pays nothing'}, {'title': 'Where it trades'}, {'title': 'What to watch'}]) == 'In this episode: Why gold pays nothing, Where it trades and What to watch.'
    assert vv.describe([]) == ''
