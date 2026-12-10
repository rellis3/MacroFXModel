"""python -m pytest jarvis_broadcast/test_broadcast_core.py  (or: python scripts/run_py_tests.py)"""
import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from broadcast_core import concat_list, max_volume, is_silent, title_for, description_for, short_warning, part_of_day  # noqa: E402


def test_concat_holds_each_frame_until_the_next_and_cuts_to_the_window():
    frames = [('c.jpg', 12.0), ('a.jpg', 9.0), ('b.jpg', 10.5), ('d.jpg', 30.0)]
    text, total = concat_list(frames, t_start=10.0, t_end=13.0)
    lines = text.strip().split('\n')
    assert lines[0] == 'ffconcat version 1.0'
    # a.jpg was on screen at the start (10.0), b from 10.5, c from 12.0 to the end (13.0); d is after the end
    assert lines[1:7] == ["file 'a.jpg'", 'duration 0.500000', "file 'b.jpg'", 'duration 1.500000', "file 'c.jpg'", 'duration 1.000000']
    assert lines[-1] == "file 'c.jpg'"
    assert abs(total - 3.0) < 1e-9


def test_concat_without_an_earlier_frame_starts_at_the_first_frame_in_the_window():
    text, total = concat_list([('x.jpg', 11.0), ('y.jpg', 12.0)], 10.0, 12.5)
    assert "file 'x.jpg'" in text and abs(total - 1.5) < 1e-9


def test_concat_rejects_an_empty_window_and_a_bad_range():
    for args in (([('x.jpg', 20.0)], 10.0, 12.0), ([], 1.0, 2.0), ([('x.jpg', 1.0)], 5.0, 5.0)):
        try:
            concat_list(*args)
        except ValueError:
            continue
        raise AssertionError(f'expected ValueError for {args}')


def test_concat_never_writes_a_zero_duration():
    text, _ = concat_list([('a.jpg', 10.0), ('b.jpg', 10.0), ('c.jpg', 10.2)], 10.0, 10.4)
    assert 'duration 0.000000' not in text


def test_max_volume_and_silence():
    err = '[Parsed_volumedetect_0 @ 0x1] mean_volume: -24.1 dB\n[Parsed_volumedetect_0 @ 0x1] max_volume: -3.2 dB\n'
    assert max_volume(err) == -3.2 and not is_silent(-3.2)
    assert max_volume('max_volume: -inf dB') == float('-inf') and is_silent(float('-inf'))
    assert max_volume('nothing here') is None and is_silent(None)
    assert is_silent(-60.0)


def test_titles_and_text_say_description_only():
    d = date(2026, 11, 23)
    t = title_for(d)
    assert t == 'H.E.L.I.X. Morning Briefing · Mon 23 Nov 2026 #Shorts' and len(t) <= 100
    desc = description_for(d, voice='server voice', seconds=131.4)
    assert 'Not financial advice' in desc and 'The author may hold positions' in desc and '131 s' not in desc and 'voice:' not in desc and '#Shorts' in desc      # 4.5: no "N s · voice:" line
    assert 'will' not in desc.lower().split('narrated')[0]
    assert title_for(d, 'evening') == 'H.E.L.I.X. Evening Briefing · Mon 23 Nov 2026 #Shorts'
    ev = description_for(d, part='evening')
    assert "evening briefing" in ev and 'releases' in ev and 'Not financial advice' in ev
    assert [part_of_day(h) for h in (7, 12, 17, 18, 21)] == ['morning', 'afternoon', 'afternoon', 'evening', 'evening']


def test_short_warning():
    assert short_warning(150) is None
    assert 'Shorts limit' in short_warning(200)


def test_content_problem_holds_a_special_without_its_release_figure_or_reaction():
    from broadcast_core import content_problem
    rel = {'name': 'Federal Funds Rate', 'ccy': 'USD'}
    good = [{'text': 'The Fed raised rates to 4.25 percent, as priced.'}, {'text': 'Gold dropped, about four times its usual half hour.'}]
    assert content_problem('special', good, rel) is None
    assert 'never talks about' in content_problem('special', [{'text': 'Swiss inflation came in at 0.3 percent and the franc rose.'}], rel)
    assert 'figure' in content_problem('special', [{'text': 'The Fed hiked and the dollar rose.'}], rel)
    assert 'how markets' in content_problem('special', [{'text': 'The Fed hiked to 4.25 percent.'}], rel)
    assert content_problem('special', [{'text': 'US inflation printed 0.3 percent; the dollar jumped.'}], {'name': 'CPI m/m', 'ccy': 'USD'}) is None
    assert content_problem('special', [], rel) == 'the script is empty'
    # the broken 9 Dec FOMC special: the Fed only in the opening line, then New Zealand's and Canada's decisions
    broken = [{'text': 'Good evening. This is Helix, with a release special on US Federal Funds Rate and FOMC Statement, out at 19:00 London time.'},
              {'text': 'At 01:00, New Zealand rate decision came in at 3 percent. The New Zealand dollar surged 0.3 percent, about 3 times the usual.'}]
    assert 'never talks about' in content_problem('special', broken, rel)


def test_content_problem_evening_must_mention_the_days_top_release():
    from broadcast_core import content_problem, day_top_release
    from datetime import datetime, timezone
    ms = datetime(2026, 12, 9, 19, 0, tzinfo=timezone.utc).timestamp() * 1000
    ev = [{'country': 'US', 'event': 'Federal Funds Rate', 'impact': 'high', 'ms': ms, 'actual': '4.25%'},
          {'country': 'CA', 'event': 'Overnight Rate', 'impact': 'high', 'ms': ms - 4 * 3600e3, 'actual': '2.75%'},
          {'country': 'US', 'event': 'CPI m/m', 'impact': 'high', 'ms': ms + 3600e3, 'actual': None}]
    top = day_top_release(ev, '2026-12-09', ms + 2 * 3600e3)
    assert top == {'name': 'Federal Funds Rate', 'ccy': 'USD'}
    assert 'never mentions' in content_problem('evening', [{'text': 'Risk-on, led by gold.'}], None, top)
    assert content_problem('evening', [{'text': 'The FOMC hiked, and gold fell.'}], None, top) is None
    assert day_top_release([], '2026-12-09', ms) is None


def test_desk_catchup_due_only_when_the_launcher_never_ran_after_0720_before_noon():
    from broadcast_core import desk_catchup_due
    assert desk_catchup_due('none', (8, 50)) is True
    assert desk_catchup_due('none', (7, 5)) is False          # the 06:30 launcher may still start
    assert desk_catchup_due('pending', (8, 50)) is False
    assert desk_catchup_due('done', (8, 50)) is False
    assert desk_catchup_due('none', (12, 30)) is False
